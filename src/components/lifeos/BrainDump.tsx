import { useState } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { Brain, CornerDownLeft, X } from "lucide-react";
import { Panel } from "./Panel";
import { useLife } from "@/lib/lifeos/store";
import { addNote, deleteNote } from "@/lib/lifeos/actions";

export function BrainDump() {
  const { notes } = useLife();
  const [draft, setDraft] = useState("");

  const submit = () => {
    addNote(draft);
    setDraft("");
  };

  return (
    <Panel title="Quick Brain-Dump" icon={<Brain className="size-4" />} bodyClassName="flex flex-col gap-3">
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
          rows={2}
          placeholder="Dump a thought… / هر فکری داری اینجا بنویس"
          className="w-full resize-none rounded-lg border border-input bg-surface px-3 py-2 pr-10 text-sm leading-relaxed text-foreground placeholder:text-subtle focus:border-ring focus:outline-none"
        />
        <button
          type="button"
          onClick={submit}
          disabled={!draft.trim()}
          aria-label="Save note"
          className="absolute bottom-3 right-2 grid size-6 place-items-center rounded-md bg-primary text-primary-foreground transition-opacity disabled:opacity-25"
        >
          <CornerDownLeft className="size-3.5" />
        </button>
      </div>

      <ul className="scrollbar-thin max-h-64 space-y-1.5 overflow-y-auto">
        {notes.length === 0 && <li className="py-4 text-center text-xs text-subtle">Mind clear. Nothing captured yet.</li>}
        {notes.map((n) => (
          <li key={n.id} className="group flex items-start gap-2 rounded-lg border border-border/70 bg-surface px-3 py-2 animate-rise">
            <div className="min-w-0 flex-1">
              <p dir="auto" className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                {n.text}
              </p>
              <span className="text-[10px] text-subtle">{formatDistanceToNowStrict(n.createdAt, { addSuffix: true })}</span>
            </div>
            <button
              type="button"
              onClick={() => deleteNote(n.id)}
              aria-label="Delete note"
              className="mt-0.5 shrink-0 rounded p-0.5 text-subtle opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100 focus:opacity-100"
            >
              <X className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
