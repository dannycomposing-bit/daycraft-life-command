import { useRef, useState } from "react";
import { Bot, Check, Loader2, Send, Sparkles, Trash2, Wrench, Wifi, X } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "./Panel";
import { applySuggestedTasks } from "@/lib/ai/apply-tasks";
import { runAgentWithTools, type AgentToolEvent } from "@/lib/ai/agent";
import type { ChatCompletionMessage } from "@/lib/ai/api-types";
import { chatCompletion, parseSuggestedTasks, AiRequestError } from "@/lib/ai/client";
import { isAiConfigured, RECOMMENDED_OLLAMA_MODELS } from "@/lib/ai/local-policy";
import { checkOllamaHealth, pingOllamaModel } from "@/lib/ai/ollama";
import { buildLifeContext, SYSTEM_PROMPT } from "@/lib/ai/life-context";
import type { LifeOsToolName } from "@/lib/ai/tools/definitions";
import {
  appendChatMessage,
  applyAiPreset,
  clearChatHistory,
  setAiSettings,
  useAiChat,
  useAiSettings,
} from "@/lib/ai/settings-store";
import { AI_PRESETS, type AiPresetId, type ChatMessage, type ChatToolTraceEntry } from "@/lib/ai/types";
import { useLife } from "@/lib/lifeos/store";
import { formatMinute, minuteFromHourMinute, toDateKey } from "@/lib/lifeos/logic";
import { PlanMyDayButton } from "./DayPlannerDialog";
import { cn } from "@/lib/utils";

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}`;

const MAX_CHAT_HISTORY = 24;

const PRESETS: { label: string; prompt: string }[] = [
  {
    label: "برنامه امروز",
    prompt: "با query_schedule برنامه امروز را بخوان و برای بقیه روز بلوک پیشنهاد بده (بعد از تأیید من ایجاد کن).",
  },
  {
    label: "Overdue",
    prompt: "query_tasks with overdue:true — list my overdue tasks and suggest what to tackle first.",
  },
  {
    label: "مرور هفته",
    prompt: "query_weekly_metrics را صدا بزن و هفته من را خلاصه کن (اعداد از ابزار).",
  },
  {
    label: "تمرین گیتار",
    prompt: "Schedule guitar practice tomorrow at 10 AM for one hour using schedule_task (ask if anything is missing).",
  },
];

type PendingWriteConfirm = {
  toolCallId: string;
  name: LifeOsToolName;
  argsJson: string;
  summary: string;
  risk: string;
  detailLines: string[];
  editableArgs: string;
};

function toTrace(events: AgentToolEvent[]): ChatToolTraceEntry[] {
  return events.map((e) => ({
    toolCallId: e.toolCallId,
    name: e.name,
    phase: e.phase,
    summary: e.summary,
    ok: e.result?.ok,
    error: e.result?.ok === false ? e.result.error : undefined,
  }));
}

export function AiAssistant() {
  const life = useLife();
  const settings = useAiSettings();
  const history = useAiChat();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [liveEvents, setLiveEvents] = useState<AgentToolEvent[]>([]);
  const [pendingTasks, setPendingTasks] = useState<
    { hour?: number; startMinute?: number; title: string; duration: number; category?: string; categoryId?: string }[] | null
  >(null);
  const [writeConfirm, setWriteConfirm] = useState<PendingWriteConfirm | null>(null);
  const confirmResolver = useRef<((decision: { approved: boolean; argsJson?: string }) => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const today = toDateKey(new Date());
  const listRef = useRef<HTMLDivElement>(null);

  const scrollEnd = () =>
    queueMicrotask(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }));

  const buildThread = (prior: ChatMessage[]): ChatCompletionMessage[] => {
    const context = settings.includeLifeContext
      ? `\n\nCurrent Life OS data (JSON):\n${buildLifeContext(life)}`
      : "";
    return [
      { role: "system", content: SYSTEM_PROMPT + context },
      ...prior
        .filter((m) => m.role === "user" || m.role === "assistant")
        .slice(-MAX_CHAT_HISTORY)
        .map((m) => ({ role: m.role, content: m.content }) as ChatCompletionMessage),
    ];
  };

  const resolveWriteConfirm = (approved: boolean) => {
    const editable = writeConfirm?.editableArgs;
    setWriteConfirm(null);
    confirmResolver.current?.(approved ? { approved: true, argsJson: editable } : { approved: false });
    confirmResolver.current = null;
  };

  const runLegacyChat = async (prior: ChatMessage[], signal: AbortSignal) => {
    const reply = await chatCompletion({
      baseUrl: settings.baseUrl,
      apiKey: settings.apiKey,
      model: settings.model,
      messages: buildThread(prior),
      signal,
    });
    const { displayText, tasks } = parseSuggestedTasks(reply);
    appendChatMessage({
      id: uid(),
      role: "assistant",
      content: displayText || reply,
      createdAt: Date.now(),
    });
    if (tasks.length) setPendingTasks(tasks);
  };

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading || writeConfirm) return;
    if (!isAiConfigured(settings)) {
      toast.error("Ollama not configured", { description: "Set a local model name and base URL in the panel." });
      return;
    }

    const userMsg: ChatMessage = { id: uid(), role: "user", content: trimmed, createdAt: Date.now() };
    const prior = [...history, userMsg];
    appendChatMessage(userMsg);
    setInput("");
    setPendingTasks(null);
    setLiveEvents([]);
    setLoading(true);
    abortRef.current = new AbortController();
    const signal = abortRef.current.signal;

    try {
      const agentResult = await runAgentWithTools({
        baseUrl: settings.baseUrl,
        apiKey: settings.apiKey,
        model: settings.model,
        messages: buildThread(prior),
        signal,
        onEvent: (e) => setLiveEvents((prev) => [...prev, e]),
        confirmWrite: (payload) =>
          new Promise<{ approved: boolean; argsJson?: string }>((resolve) => {
            confirmResolver.current = resolve;
            setWriteConfirm({ ...payload, editableArgs: payload.argsJson });
          }),
      });

      setLiveEvents(agentResult.toolEvents);

      if (agentResult.ok) {
        appendChatMessage({
          id: uid(),
          role: "assistant",
          content: agentResult.finalContent,
          createdAt: Date.now(),
          toolTrace: toTrace(agentResult.toolEvents),
        });
        scrollEnd();
        return;
      }

      if (agentResult.code === "aborted") return;

      if (agentResult.toolsUnsupported) {
        toast.message("Tools not supported by this model", {
          description: "Using local text-only fallback for this reply — try qwen2.5:7b-instruct.",
        });
        await runLegacyChat(prior, signal);
        scrollEnd();
        return;
      }

      toast.error("Agent error", { description: agentResult.error });
      appendChatMessage({
        id: uid(),
        role: "assistant",
        content: `Something went wrong: ${agentResult.error}`,
        createdAt: Date.now(),
        toolTrace: toTrace(agentResult.toolEvents),
      });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      const msg = e instanceof AiRequestError ? e.message : "Request failed";
      toast.error("خطای AI", { description: msg });
    } finally {
      setLoading(false);
      setWriteConfirm(null);
      confirmResolver.current = null;
      abortRef.current = null;
    }
  };

  const testConnection = async () => {
    if (!isAiConfigured(settings)) {
      toast.error("Configure Ollama first");
      return;
    }
    setTesting(true);
    try {
      const health = await checkOllamaHealth(settings.baseUrl);
      if (!health.ok) {
        toast.error("Ollama unreachable", { description: health.error });
        return;
      }
      const hasModel = health.models.some(
        (m) => m === settings.model || m.startsWith(`${settings.model}:`),
      );
      if (!hasModel) {
        toast.message("Model not in Ollama list", {
          description: `Run: ollama pull ${settings.model}`,
        });
      }
      const reply = await pingOllamaModel({
        baseUrl: settings.baseUrl,
        apiKey: settings.apiKey,
        model: settings.model,
      });
      toast.success("Ollama connected", { description: reply.slice(0, 80) });
    } catch (e) {
      toast.error("Connection failed", {
        description: e instanceof AiRequestError ? e.message : e instanceof Error ? e.message : "Unknown error",
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Panel
        title="AI Coach"
        icon={<Bot className="size-4" />}
        action={
          history.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Clear chat history?")) clearChatHistory();
              }}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <Trash2 className="size-3" />
              Clear
            </button>
          ) : null
        }
        bodyClassName="flex min-h-[28rem] flex-col p-0"
      >
        <div ref={listRef} className="scrollbar-thin flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {history.length === 0 && (
            <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              <Sparkles className="mx-auto mb-2 size-5 text-signal" />
              Natural-language commands با tool calling به Life OS وصل است. Queries فوری‌اند؛ تغییرات فقط پس از تأیید شما اعمال می‌شوند.
              {settings.includeLifeContext && (
                <p className="mt-2 text-xs text-subtle">خلاصهٔ داده همچنان در system message ارسال می‌شود.</p>
              )}
            </div>
          )}
          {history.map((m) => (
            <div key={m.id} className="space-y-2">
              <div
                className={cn(
                  "max-w-[90%] rounded-xl px-3 py-2.5 text-sm leading-relaxed",
                  m.role === "user"
                    ? "ml-auto bg-primary text-primary-foreground"
                    : "mr-auto border border-border bg-surface text-foreground",
                )}
              >
                <p dir="auto" className="whitespace-pre-wrap">
                  {m.content}
                </p>
              </div>
              {m.toolTrace && m.toolTrace.length > 0 && (
                <ul className="mr-auto max-w-[90%] space-y-1 text-[11px] text-muted-foreground">
                  {m.toolTrace.map((t, i) => (
                    <li key={`${t.toolCallId}-${i}`} className="flex items-start gap-1.5 rounded-md border border-border/60 bg-muted/30 px-2 py-1">
                      <Wrench className="mt-0.5 size-3 shrink-0" />
                      <span>
                        <span className="font-mono text-foreground">{t.name}</span>
                        {t.phase === "confirm" && t.summary && ` — awaiting: ${t.summary}`}
                        {t.phase === "result" &&
                          (t.ok ? " ✓" : ` ✗ ${t.error ?? "failed"}`)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          {loading && liveEvents.length > 0 && (
            <ul className="mr-auto max-w-[90%] space-y-1 text-[11px]">
              {liveEvents.map((e, i) => (
                <li key={`live-${i}`} className="flex items-center gap-1.5 text-muted-foreground">
                  <Wrench className="size-3" />
                  {e.phase === "start" && `Running ${e.name}…`}
                  {e.phase === "confirm" && `Confirm: ${e.summary}`}
                  {e.phase === "result" &&
                    (e.result?.ok ? `${e.name} succeeded` : `${e.name}: ${e.result?.error}`)}
                </li>
              ))}
            </ul>
          )}
          {loading && !writeConfirm && (
            <div className="mr-auto flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              {liveEvents.some((e) => e.phase === "start") ? "Using tools…" : "Thinking…"}
            </div>
          )}
        </div>

        {writeConfirm && (
          <div className="border-t border-signal/40 bg-signal/5 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-medium text-foreground">Confirm action</p>
              <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-foreground">
                {writeConfirm.risk}
              </span>
            </div>
            <ul className="mt-2 space-y-1 text-sm text-foreground" dir="auto">
              {writeConfirm.detailLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
            <p className="mt-2 font-mono text-[10px] text-subtle">{writeConfirm.name}</p>
            <label className="mt-3 block text-[11px] text-muted-foreground">Edit arguments (JSON) before approving</label>
            <textarea
              value={writeConfirm.editableArgs}
              onChange={(e) =>
                setWriteConfirm((prev) => (prev ? { ...prev, editableArgs: e.target.value } : prev))
              }
              rows={4}
              className="mt-1 w-full rounded-md border border-input bg-surface px-2 py-1.5 font-mono text-[11px] focus:border-ring focus:outline-none"
            />
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => resolveWriteConfirm(true)}
                className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"
              >
                <Check className="size-3.5" />
                Approve
              </button>
              <button
                type="button"
                onClick={() => resolveWriteConfirm(false)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-3 text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
                Deny
              </button>
            </div>
          </div>
        )}

        {pendingTasks && pendingTasks.length > 0 && (
          <div className="border-t border-border bg-accent/30 px-4 py-3">
            <p className="text-xs font-medium text-foreground">
              {pendingTasks.length} بلوک برای امروز ({today}) — fallback import
            </p>
            <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs text-muted-foreground">
              {pendingTasks.map((t, i) => (
                <li key={i} dir="auto">
                  {formatMinute(t.startMinute ?? minuteFromHourMinute(t.hour ?? 9))} — {t.title} ({t.duration}m,{" "}
                  {t.categoryId ?? t.category ?? "other"})
                </li>
              ))}
            </ul>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const n = applySuggestedTasks(today, pendingTasks);
                  toast.success(`${n} بلوک به برنامه اضافه شد`);
                  setPendingTasks(null);
                }}
                className="h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"
              >
                Add to today&apos;s schedule
              </button>
              <button
                type="button"
                onClick={() => setPendingTasks(null)}
                className="h-8 rounded-md px-3 text-xs text-muted-foreground hover:text-foreground"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div className="border-t border-border p-3">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                disabled={loading || !!writeConfirm}
                onClick={() => send(p.prompt)}
                className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
              >
                {p.label}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="flex gap-2"
          >
            <textarea
              dir="auto"
              value={input}
              disabled={!!writeConfirm}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              rows={2}
              placeholder="پیام خود را بنویسید…"
              className="min-h-[2.5rem] flex-1 resize-none rounded-lg border border-input bg-surface px-3 py-2 text-sm focus:border-ring focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={loading || !!writeConfirm || !input.trim()}
              className="grid size-10 shrink-0 place-items-center self-end rounded-lg bg-primary text-primary-foreground disabled:opacity-40"
            >
              <Send className="size-4" />
            </button>
          </form>
        </div>
      </Panel>

      <div className="space-y-4">
        <Panel title="Day planner" icon={<Sparkles className="size-4" />}>
          <p className="text-xs text-muted-foreground">Generate a full preview of today&apos;s schedule from your real data, then apply only what you approve.</p>
          <PlanMyDayButton className="mt-3 w-full" />
        </Panel>

        <Panel title="Ollama (local)" icon={<Wifi className="size-4" />}>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Inference runs only on your machine via Ollama. Life OS data never leaves localhost. Chat settings are stored
            in your browser (localStorage). Deployed GitHub Pages builds cannot reach your Ollama — use local dev or a
            self-hosted copy on this PC.
          </p>

          <label className="mt-4 block text-xs font-medium text-foreground">Preset</label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {AI_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyAiPreset(p.id as AiPresetId)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px]",
                  settings.preset === p.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-subtle">{AI_PRESETS.find((p) => p.id === settings.preset)?.hint}</p>

          <label className="mt-3 block text-xs font-medium text-foreground">Base URL</label>
          <input
            value={settings.baseUrl}
            onChange={(e) => setAiSettings({ baseUrl: e.target.value, preset: "custom" })}
            disabled={settings.preset === "ollama"}
            className="mt-1.5 h-9 w-full rounded-md border border-input bg-surface px-3 font-mono text-xs focus:border-ring focus:outline-none disabled:opacity-60"
          />

          <label className="mt-3 block text-xs font-medium text-foreground">Model</label>
          <input
            list="ollama-model-suggestions"
            value={settings.model}
            onChange={(e) => setAiSettings({ model: e.target.value })}
            className="mt-1.5 h-9 w-full rounded-md border border-input bg-surface px-3 font-mono text-xs focus:border-ring focus:outline-none"
          />
          <datalist id="ollama-model-suggestions">
            {RECOMMENDED_OLLAMA_MODELS.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>

          <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-foreground">
            <input
              type="checkbox"
              checked={settings.includeLifeContext}
              onChange={(e) => setAiSettings({ includeLifeContext: e.target.checked })}
              className="size-3.5 rounded border-input"
            />
            Include Life OS context in each message
          </label>

          <button
            type="button"
            onClick={() => void testConnection()}
            disabled={testing}
            className="mt-4 flex h-9 w-full items-center justify-center gap-2 rounded-md border border-border text-xs font-medium text-foreground hover:bg-accent disabled:opacity-50"
          >
            {testing ? <Loader2 className="size-3.5 animate-spin" /> : <Wifi className="size-3.5" />}
            Test connection
          </button>
        </Panel>
      </div>
    </div>
  );
}