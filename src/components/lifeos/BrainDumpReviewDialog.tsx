import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, Sparkles, X } from "lucide-react";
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
import { findDuplicateHints, type DuplicateHint } from "@/lib/lifeos/brain-dump-dedupe";
import { categoryList, type CategoryStyle } from "@/lib/lifeos/categories";
import { applyBrainDumpBatch, dismissBrainDumpNote, updateNote } from "@/lib/lifeos/actions";
import { activeNotes, activeProjects, activeTasks } from "@/lib/lifeos/sync/active-entities";
import { useLife } from "@/lib/lifeos/store";
import type { BrainDumpSuggestion, Note, NoteKind, Project } from "@/lib/lifeos/types";
import { cn } from "@/lib/utils";

const KINDS: { id: NoteKind; label: string }[] = [
  { id: "task", label: "Task" },
  { id: "project", label: "Project" },
  { id: "habit", label: "Habit" },
  { id: "idea", label: "Idea" },
  { id: "reminder", label: "Reminder" },
  { id: "journal", label: "Journal" },
  { id: "deferred", label: "Deferred" },
];

const PRIORITIES = ["low", "medium", "high", "urgent"] as const;

type ReviewRow = {
  note: Note;
  suggestion: BrainDumpSuggestion;
  approved: boolean;
};

export function BrainDumpReviewDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const life = useLife();
  const categories = useMemo(() => categoryList(life), [life]);
  const readyNotes = useMemo(
    () => activeNotes(life.notes).filter((n) => n.status === "ready" && n.suggestion),
    [life.notes],
  );

  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRows(
      readyNotes.map((n) => ({
        note: n,
        suggestion: { ...n.suggestion! },
        approved: !n.suggestion?.uncertain,
      })),
    );
  }, [open, readyNotes]);

  const updateSuggestion = (noteId: string, patch: Partial<BrainDumpSuggestion>) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.note.id !== noteId) return r;
        const next = { ...r.suggestion, ...patch };
        updateNote(noteId, { suggestion: next });
        return { ...r, suggestion: next };
      }),
    );
  };

  const toggleApprove = (noteId: string, approved: boolean) => {
    setRows((prev) => prev.map((r) => (r.note.id === noteId ? { ...r, approved } : r)));
  };

  const rejectOne = (noteId: string) => {
    dismissBrainDumpNote(noteId);
    setRows((prev) => prev.filter((r) => r.note.id !== noteId));
    toast.message("Suggestion dismissed");
  };

  const saveApproved = () => {
    const batch = rows.filter((r) => r.approved).map((r) => ({ noteId: r.note.id, suggestion: r.suggestion }));
    if (batch.length === 0) {
      toast.error("Select at least one item to save");
      return;
    }
    setSaving(true);
    const { succeeded, failed } = applyBrainDumpBatch(batch);
    setSaving(false);
    if (failed.length === 0) {
      toast.success(`${succeeded.length} item(s) saved`);
      onOpenChange(false);
      return;
    }
    if (succeeded.length === 0) toast.error(failed[0]?.error ?? "Save failed");
    else toast.warning(`${succeeded.length} saved, ${failed.length} failed`);
    setRows((prev) => prev.filter((r) => failed.some((f) => !f.ok && f.noteId === r.note.id)));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden border-border bg-popover p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-signal" />
            Review &amp; save
          </DialogTitle>
          <DialogDescription>Original capture text is preserved. Only approved rows create or update Life OS records.</DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {rows.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground">No items ready for review.</p>
          ) : (
            rows.map((row) => (
              <ReviewCard
                key={row.note.id}
                row={row}
                categories={categories}
                projects={activeProjects(life.projects)}
                dupes={findDuplicateHints(
                  row.suggestion,
                  activeTasks(life.tasks),
                  activeProjects(life.projects),
                  activeNotes(life.notes),
                )}
                onPatch={(p) => updateSuggestion(row.note.id, p)}
                onApprove={(a) => toggleApprove(row.note.id, a)}
                onReject={() => rejectOne(row.note.id)}
              />
            ))
          )}
        </div>

        <DialogFooter className="gap-2 border-t border-border px-5 py-3 sm:justify-between">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button type="button" disabled={saving || !rows.some((r) => r.approved)} onClick={saveApproved}>
            {saving ? <Loader2 className="mr-1 size-4 animate-spin" /> : null}
            Save approved ({rows.filter((r) => r.approved).length})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReviewCard({
  row,
  categories,
  projects,
  dupes,
  onPatch,
  onApprove,
  onReject,
}: {
  row: ReviewRow;
  categories: CategoryStyle[];
  projects: Project[];
  dupes: DuplicateHint[];
  onPatch: (p: Partial<BrainDumpSuggestion>) => void;
  onApprove: (approved: boolean) => void;
  onReject: () => void;
}) {
  const { note, suggestion, approved } = row;

  return (
    <article className={cn("rounded-lg border p-3", approved ? "border-border bg-card/40" : "border-dashed border-muted-foreground/50")}>
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Original</p>
      <p dir="auto" className="mt-1 whitespace-pre-wrap text-sm text-foreground">
        {note.text}
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Field label="Type">
          <select
            value={suggestion.kind}
            onChange={(e) => onPatch({ kind: e.target.value as NoteKind })}
            className="h-8 w-full rounded-md border border-input bg-surface px-2 text-sm"
          >
            {KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Category">
          <select
            value={suggestion.categoryId ?? "other"}
            onChange={(e) => onPatch({ categoryId: e.target.value })}
            className="h-8 w-full rounded-md border border-input bg-surface px-2 text-sm"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Title" className="sm:col-span-2">
          <input
            value={suggestion.title}
            onChange={(e) => onPatch({ title: e.target.value })}
            dir="auto"
            className="h-8 w-full rounded-md border border-input bg-surface px-2 text-sm"
          />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <textarea
            value={suggestion.description}
            onChange={(e) => onPatch({ description: e.target.value })}
            dir="auto"
            rows={2}
            className="w-full rounded-md border border-input bg-surface px-2 py-1 text-sm"
          />
        </Field>
        {(suggestion.kind === "task" || suggestion.kind === "reminder") && (
          <>
            <Field label="Due date">
              <input
                type="date"
                value={suggestion.dueDate ?? ""}
                onChange={(e) => onPatch({ dueDate: e.target.value || undefined })}
                className="h-8 w-full rounded-md border border-input bg-surface px-2 text-sm"
              />
            </Field>
            <Field label="Start (min)">
              <input
                type="number"
                min={0}
                max={1439}
                value={suggestion.startMinute ?? 9 * 60}
                onChange={(e) => onPatch({ startMinute: Number(e.target.value) })}
                className="h-8 w-full rounded-md border border-input bg-surface px-2 text-sm"
              />
            </Field>
            <Field label="Duration (min)">
              <input
                type="number"
                min={15}
                max={480}
                value={suggestion.duration ?? 60}
                onChange={(e) => onPatch({ duration: Number(e.target.value) })}
                className="h-8 w-full rounded-md border border-input bg-surface px-2 text-sm"
              />
            </Field>
          </>
        )}
        <Field label="Priority">
          <select
            value={suggestion.priority ?? "medium"}
            onChange={(e) => onPatch({ priority: e.target.value as BrainDumpSuggestion["priority"] })}
            className="h-8 w-full rounded-md border border-input bg-surface px-2 text-sm"
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Project">
          <select
            value={suggestion.projectId ?? ""}
            onChange={(e) => onPatch({ projectId: e.target.value || undefined })}
            className="h-8 w-full rounded-md border border-input bg-surface px-2 text-sm"
          >
            <option value="">—</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        {suggestion.nextAction && (
          <p className="sm:col-span-2 text-xs text-muted-foreground">Next: {suggestion.nextAction}</p>
        )}
      </div>

      {suggestion.uncertain && (
        <p className="mt-2 flex items-center gap-1 text-xs text-amber-500">
          <AlertTriangle className="size-3.5" />
          Uncertain classification — confirm before approving.
        </p>
      )}

      {dupes.length > 0 && (
        <p className="mt-2 text-xs text-amber-600">
          Possible duplicate: {dupes.map((d) => `"${d.label}"`).join(", ")}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant={approved ? "default" : "secondary"} onClick={() => onApprove(!approved)}>
          {approved ? "Approved" : "Approve"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onReject}>
          <X className="size-3.5" />
          Reject
        </Button>
      </div>
    </article>
  );
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("text-xs text-muted-foreground", className)}>
      {label}
      <div className="mt-0.5">{children}</div>
    </label>
  );
}