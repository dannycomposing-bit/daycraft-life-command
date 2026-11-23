import { useEffect, useRef, useState } from "react";
import { Crosshair, Pencil } from "lucide-react";
import { useLife } from "@/lib/lifeos/store";
import { setFocus } from "@/lib/lifeos/actions";

export function FocusBanner({ date }: { date: string }) {
  const { focusByDate } = useLife();
  const value = focusByDate[date] ?? "";
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const commit = () => {
    setFocus(date, draft.trim());
    setEditing(false);
  };

  return (
    <div className="panel bg-focus-gradient relative flex min-w-0 flex-1 items-center gap-4 overflow-hidden px-5 py-4">
      <div className="grid size-10 shrink-0 place-items-center rounded-lg border border-signal/30 bg-signal/10 text-signal">
        <Crosshair className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-signal">Daily Main Focus</div>
        {editing ? (
          <input
            ref={inputRef}
            dir="auto"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
              if (e.key === "Escape") {
                setDraft(value);
                setEditing(false);
              }
            }}
            placeholder="What's the one thing that makes today a win?"
            className="mt-0.5 w-full bg-transparent text-lg font-semibold tracking-tight text-foreground placeholder:text-subtle focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(value);
              setEditing(true);
            }}
            className="group mt-0.5 flex w-full items-center gap-2 text-left"
          >
            <span
              dir="auto"
              className={value ? "truncate text-lg font-semibold tracking-tight text-foreground" : "text-lg text-subtle"}
            >
              {value || "Click to set today's main focus…"}
            </span>
            <Pencil className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
          </button>
        )}
      </div>
    </div>
  );
}
