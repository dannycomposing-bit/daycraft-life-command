import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarClock, Loader2, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { generateDayPlan, regeneratePlannerBlock } from "@/lib/ai/day-planner";
import type { DayPlanDraft } from "@/lib/ai/day-planner-schema";
import { isAiConfigured } from "@/lib/ai/local-policy";
import { useAiSettings } from "@/lib/ai/settings-store";
import { applyPlannerPlan } from "@/lib/lifeos/actions";
import { getCategoryStyle } from "@/lib/lifeos/category-ui";
import { formatDuration, formatMinute, toDateKey } from "@/lib/lifeos/logic";
import type { DayPlannerMode } from "@/lib/lifeos/planner";
import { formatEndTime, validatePlannerBlocks, type PlannerBlock } from "@/lib/lifeos/planner";
import { openDayPlanner, registerDayPlannerOpener } from "@/lib/lifeos/planner-bridge";
import { activeTasks } from "@/lib/lifeos/sync/active-entities";
import { useLife } from "@/lib/lifeos/store";
import { useNow } from "@/lib/lifeos/use-now";
import { cn } from "@/lib/utils";

const MODES: { id: DayPlannerMode; label: string; hint: string }[] = [
  { id: "full_day", label: "Full day", hint: "00:00–23:59 with breaks" },
  { id: "remaining", label: "Remaining hours", hint: "From now until midnight" },
  { id: "optimize", label: "Optimize", hint: "Fill gaps only" },
  { id: "reschedule_unfinished", label: "Reschedule unfinished", hint: "Move open blocks" },
  { id: "lighter", label: "Lighter day", hint: "Fewer blocks & breaks" },
  { id: "intensive", label: "Intensive", hint: "Denser focus" },
];

export function DayPlannerHost() {
  const [open, setOpen] = useState(false);
  useEffect(() => registerDayPlannerOpener(() => setOpen(true)), []);
  return <DayPlannerDialog open={open} onOpenChange={setOpen} />;
}

export function DayPlannerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const state = useLife();
  const settings = useAiSettings();
  const now = useNow(30_000);
  const today = toDateKey(now);
  const nowMinute = now.getHours() * 60 + now.getMinutes();

  const [planDate] = useState(today);
  const [mode, setMode] = useState<DayPlannerMode>("remaining");
  const [loading, setLoading] = useState(false);
  const [regenId, setRegenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DayPlanDraft | null>(null);
  const [blocks, setBlocks] = useState<PlannerBlock[]>([]);

  const existingOnDay = useMemo(
    () =>
      activeTasks(state.tasks).filter((t) => t.date === planDate || t.endDate === planDate),
    [state.tasks, planDate],
  );

  const validation = useMemo(
    () => validatePlannerBlocks(planDate, state.tasks, blocks),
    [planDate, state.tasks, blocks],
  );

  const reset = useCallback(() => {
    setDraft(null);
    setBlocks([]);
    setError(null);
  }, []);

  const generate = async () => {
    if (!isAiConfigured(settings)) {
      setError("Configure Ollama in Assistant → Ollama (local).");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await generateDayPlan({
        state,
        planDate,
        mode,
        nowMinute,
        baseUrl: settings.baseUrl,
        apiKey: settings.apiKey,
        model: settings.model,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDraft(result.draft);
      setBlocks(result.draft.blocks);
    } finally {
      setLoading(false);
    }
  };

  const approve = () => {
    if (!validation.ok) {
      toast.error("Fix conflicts before applying");
      return;
    }
    if (blocks.length === 0) {
      toast.error("No blocks to apply");
      return;
    }
    const result = applyPlannerPlan(planDate, blocks);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(`Plan applied (${result.createdIds.length} new, ${result.updatedIds.length} updated)`);
    reset();
    onOpenChange(false);
  };

  const updateBlock = (id: string, patch: Partial<PlannerBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.clientId === id ? { ...b, ...patch } : b)));
  };

  const removeBlock = (id: string) => setBlocks((prev) => prev.filter((b) => b.clientId !== id));

  const regenOne = async (block: PlannerBlock) => {
    if (!isAiConfigured(settings)) return;
    setRegenId(block.clientId);
    try {
      const result = await regeneratePlannerBlock({
        state,
        planDate,
        mode,
        nowMinute,
        existingBlocks: blocks,
        blockToReplace: block,
        baseUrl: settings.baseUrl,
        apiKey: settings.apiKey,
        model: settings.model,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setBlocks((prev) => prev.map((b) => (b.clientId === block.clientId ? result.block : b)));
    } finally {
      setRegenId(null);
    }
  };

  const conflictByBlock = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const c of validation.conflicts) {
      map.set(c.blockId, [...(map.get(c.blockId) ?? []), c.message]);
    }
    return map;
  }, [validation]);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="flex max-h-[min(90vh,720px)] flex-col gap-0 overflow-hidden border-border bg-popover p-0 shadow-pop sm:max-w-2xl">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-signal" />
            AI Day Planner
          </DialogTitle>
          <DialogDescription>Generate a preview, edit times, then apply — existing blocks are never removed.</DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="flex flex-wrap gap-2">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={cn(
                  "rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                  mode === m.id ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-accent",
                )}
              >
                <div className="font-medium">{m.label}</div>
                <div className="text-[10px] opacity-80">{m.hint}</div>
              </button>
            ))}
          </div>

          <span className="hidden">{planDate}</span>

          {error && <p className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

          {!draft && !loading && (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              Uses your focus, schedule, projects, habits, and priorities. Requires AI settings configured.
            </p>
          )}

          {draft && (
            <div className="mt-4 space-y-4">
              <div className="rounded-lg border border-border bg-card/50 p-3 text-sm">
                <p className="text-foreground">{draft.summary}</p>
                {draft.overload && (
                  <p className="mt-2 text-xs font-medium text-amber-500">Day looks overloaded — consider postponing items below.</p>
                )}
                {draft.decisions.length > 0 && (
                  <ul className="mt-2 list-inside list-disc text-xs text-muted-foreground">
                    {draft.decisions.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                )}
              </div>

              {existingOnDay.length > 0 && (
                <motionSection title="Existing commitments (locked)">
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {existingOnDay.map((t) => (
                      <li key={t.id} className="flex gap-2">
                        <span className="font-mono">{formatMinute(t.startMinute)}</span>
                        <span className={cn(t.done && "line-through opacity-60")}>{t.title}</span>
                      </li>
                    ))}
                  </ul>
                </motionSection>
              )}

              <motionSection title="Proposed timeline" icon={<CalendarClock className="size-3.5" />}>
                {blocks.length === 0 ? (
                  <p className="text-xs text-subtle">No proposed blocks.</p>
                ) : (
                  <ul className="space-y-3">
                    {[...blocks].sort((a, b) => a.startMinute - b.startMinute).map((b) => {
                      const cat = getCategoryStyle(state, b.categoryId);
                      const end = formatEndTime(b.startMinute, b.duration);
                      const conflicts = conflictByBlock.get(b.clientId);
                      return (
                        <li
                          key={b.clientId}
                          className={cn(
                            "rounded-lg border p-3",
                            conflicts?.length ? "border-destructive/50 bg-destructive/5" : "border-border bg-surface/40",
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <input
                                value={b.title}
                                onChange={(e) => updateBlock(b.clientId, { title: e.target.value })}
                                className="w-full bg-transparent text-sm font-medium focus:outline-none"
                                dir="auto"
                              />
                              <motionMeta className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                <span className="size-2 rounded-sm" style={cat.dotStyle} />
                                <span style={cat.textStyle}>{cat.label}</span>
                                <span className="capitalize">{b.priority}</span>
                                {b.sourceTaskId && <span className="text-signal">reschedule</span>}
                              </motionMeta>
                            </div>
                            <div className="flex shrink-0 gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-8"
                                disabled={regenId === b.clientId}
                                onClick={() => regenOne(b)}
                                aria-label="Regenerate block"
                              >
                                {regenId === b.clientId ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
                              </Button>
                              <Button type="button" variant="ghost" size="icon" className="size-8 text-destructive" onClick={() => removeBlock(b.clientId)} aria-label="Remove">
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </div>
                          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                            <label className="text-[10px] text-muted-foreground">
                              Start
                              <input
                                type="time"
                                value={minuteToTimeInput(b.startMinute)}
                                onChange={(e) => updateBlock(b.clientId, { startMinute: timeInputToMinute(e.target.value) })}
                                className="mt-0.5 h-8 w-full rounded border border-input bg-surface px-2 font-mono text-xs"
                              />
                            </label>
                            <label className="text-[10px] text-muted-foreground">
                              Duration (min)
                              <input
                                type="number"
                                min={15}
                                max={480}
                                step={15}
                                value={b.duration}
                                onChange={(e) => updateBlock(b.clientId, { duration: Number(e.target.value) })}
                                className="mt-0.5 h-8 w-full rounded border border-input bg-surface px-2 font-mono text-xs"
                              />
                            </label>
                            <motionMeta className="col-span-2 flex flex-col justify-end text-[11px]">
                              <span className="text-muted-foreground">Ends {formatMinute(end.endMinute)}{end.crossesMidnight ? " (+1 day)" : ""}</span>
                              <span>{formatDuration(b.duration)}</span>
                            </motionMeta>
                          </div>
                          {conflicts?.map((msg, i) => (
                            <p key={i} className="mt-2 text-[11px] text-destructive">
                              {msg}
                            </p>
                          ))}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </motionSection>

              {draft.unscheduled.length > 0 && (
                <motionSection title="Could not schedule">
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {draft.unscheduled.map((u, i) => (
                      <li key={i}>
                        <span className="text-foreground">{u.title}</span> — {u.reason}
                      </li>
                    ))}
                  </ul>
                </motionSection>
              )}

              {draft.postponeSuggestions.length > 0 && (
                <motionSection title="Suggested postponements">
                  <ul className="list-inside list-disc text-xs text-muted-foreground">
                    {draft.postponeSuggestions.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </motionSection>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 border-t border-border px-5 py-3 sm:justify-between">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" disabled={loading} onClick={generate}>
              {loading ? <Loader2 className="size-4 animate-spin" /> : draft ? "Regenerate" : "Generate plan"}
            </Button>
            <Button type="button" disabled={!draft || !validation.ok || blocks.length === 0} onClick={approve}>
              Apply plan
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function minuteToTimeInput(minute: number): string {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function timeInputToMinute(value: string): number {
  const [h, m] = value.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return Math.min(1439, Math.max(0, h * 60 + m));
}

function motionSection({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

function motionMeta({ className, children }: { className?: string; children: React.ReactNode }) {
  return <h4 className={className}>{children}</h4>;
}

export function PlanMyDayButton({ className }: { className?: string }) {
  return (
    <Button type="button" variant="secondary" size="sm" className={cn("gap-1.5", className)} onClick={() => openDayPlanner()}>
      <Sparkles className="size-3.5" />
      Plan my day
    </Button>
  );
}