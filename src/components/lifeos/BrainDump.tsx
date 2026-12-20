import { useMemo, useState } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { Brain, CornerDownLeft, Loader2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "./Panel";
import { BrainDumpReviewDialog } from "./BrainDumpReviewDialog";
import { analyzeBrainDumpEntries } from "@/lib/ai/brain-dump-ai";
import { isAiConfigured } from "@/lib/ai/local-policy";
import { useAiSettings } from "@/lib/ai/settings-store";
import { captureBrainDump, deleteNote, setNotesAnalyzing, updateNote } from "@/lib/lifeos/actions";
import type { BrainDumpStatus, Note } from "@/lib/lifeos/types";
import { activeNotes } from "@/lib/lifeos/sync/active-entities";
import { useLife } from "@/lib/lifeos/store";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<BrainDumpStatus, string> = {
  captured: "Unprocessed",
  analyzing: "Analyzing",
  ready: "Ready for review",
  saved: "Saved",
  partial: "Partially saved",
  failed: "Failed",
  dismissed: "Dismissed",
};

export function BrainDump() {
  const life = useLife();
  const notes = activeNotes(life.notes);
  const settings = useAiSettings();
  const [draft, setDraft] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const captured = useMemo(
    () => notes.filter((n) => n.status === "captured" || (!n.status && !n.suggestion)),
    [notes],
  );
  const readyCount = useMemo(() => notes.filter((n) => n.status === "ready").length, [notes]);

  const submit = () => {
    const ids = captureBrainDump(draft);
    if (ids.length === 0) return;
    setDraft("");
    toast.success(ids.length > 1 ? `${ids.length} captures added` : "Captured");
  };

  const analyzeIds = async (ids: string[]) => {
    if (!isAiConfigured(settings)) {
      toast.error("Configure local Ollama in AI Assistant settings");
      return;
    }
    if (ids.length === 0) return;
    setAnalyzing(true);
    setNotesAnalyzing(ids);
    try {
      const result = await analyzeBrainDumpEntries({
        state: life,
        noteIds: ids,
        baseUrl: settings.baseUrl,
        apiKey: settings.apiKey,
        model: settings.model,
      });
      if (!result.ok) {
        for (const id of ids) updateNote(id, { status: "failed", analysisError: result.error });
        toast.error(result.error);
        return;
      }
      for (const r of result.results) {
        updateNote(r.noteId, { status: "ready", suggestion: r.suggestion, analysisError: undefined });
      }
      toast.success("Ready for review");
      setReviewOpen(true);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <Panel title="Brain Dump" icon={<Brain className="size-4" />} bodyClassName="flex flex-col gap-3">
      <p className="text-[11px] text-muted-foreground">
        Capture fast — separate multiple thoughts with a blank line. Then analyze with AI and approve what to save.
      </p>

      <div className="relative">
        <textarea
          dir="auto"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          rows={3}
          placeholder="Dump thoughts… / چند خط با خط خالی = چند ورودی"
          className="w-full resize-y rounded-lg border border-input bg-surface px-3 py-2 pr-10 text-sm leading-relaxed text-foreground placeholder:text-subtle focus:border-ring focus:outline-none"
        />
        <button
          type="button"
          onClick={submit}
          disabled={!draft.trim()}
          aria-label="Save capture"
          className="absolute bottom-3 right-2 grid size-6 place-items-center rounded-md bg-primary text-primary-foreground transition-opacity disabled:opacity-25"
        >
          <CornerDownLeft className="size-3.5" />
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={analyzing || captured.length === 0}
          onClick={() => void analyzeIds(captured.map((n) => n.id))}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-secondary px-3 text-xs font-medium text-foreground disabled:opacity-40"
        >
          {analyzing ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5 text-signal" />}
          Analyze ({captured.length})
        </button>
        {readyCount > 0 && (
          <button
            type="button"
            onClick={() => setReviewOpen(true)}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-primary/50 px-3 text-xs text-primary"
          >
            Review ({readyCount})
          </button>
        )}
      </div>

      <ul className="scrollbar-thin max-h-64 space-y-1.5 overflow-y-auto">
        {notes.length === 0 && (
          <li className="py-4 text-center text-xs text-subtle">Mind clear. Capture a thought or idea to get started.</li>
        )}
        {notes.map((n) => (
          <NoteRow key={n.id} note={n} onDelete={() => deleteNote(n.id)} />
        ))}
      </ul>

      <BrainDumpReviewDialog open={reviewOpen} onOpenChange={setReviewOpen} />
    </Panel>
  );
}

function NoteRow({ note, onDelete }: { note: Note; onDelete: () => void }) {
  const status: BrainDumpStatus =
    note.status ?? (note.suggestion && !note.acceptedAt ? "ready" : note.acceptedAt ? "saved" : "captured");
  return (
    <li className="group flex items-start gap-2 rounded-lg border border-border/70 bg-surface px-3 py-2 animate-rise">
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <StatusPill status={status} />
          {note.suggestion?.kind && note.status === "ready" && (
            <span className="text-[10px] capitalize text-muted-foreground">→ {note.suggestion.kind}</span>
          )}
        </div>
        <p dir="auto" className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
          {note.text}
        </p>
        {note.analysisError && <p className="mt-1 text-[10px] text-destructive">{note.analysisError}</p>}
        <span className="text-[10px] text-subtle">{formatDistanceToNowStrict(note.createdAt, { addSuffix: true })}</span>
      </div>
      <button
        type="button"
        onClick={onDelete}
        aria-label="Delete capture"
        className="mt-0.5 shrink-0 rounded p-0.5 text-subtle opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100 focus:opacity-100"
      >
        <X className="size-3.5" />
      </button>
    </li>
  );
}

function StatusPill({ status }: { status: BrainDumpStatus }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[10px] font-medium",
        status === "ready" && "bg-signal/15 text-signal",
        status === "saved" && "bg-cat-health/20 text-foreground",
        status === "failed" && "bg-destructive/15 text-destructive",
        status === "analyzing" && "bg-muted text-muted-foreground",
        status === "captured" && "bg-muted/80 text-muted-foreground",
        status === "dismissed" && "text-subtle line-through",
        status === "partial" && "bg-amber-500/15 text-amber-600",
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}