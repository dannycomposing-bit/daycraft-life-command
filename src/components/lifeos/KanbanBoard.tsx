import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { activeCards, activeProjects } from "@/lib/lifeos/sync/active-entities";
import { useLife } from "@/lib/lifeos/store";
import { addCard, deleteCard, moveCard } from "@/lib/lifeos/actions";
import { getCategoryStyle } from "@/lib/lifeos/category-ui";
import type { CardStatus, PipelineCard, Priority } from "@/lib/lifeos/types";
import { cn } from "@/lib/utils";

export const COLUMNS: { id: CardStatus; label: string; dot: string }[] = [
  { id: "backlog", label: "Backlog", dot: "bg-subtle" },
  { id: "todo", label: "Up Next", dot: "bg-muted-foreground" },
  { id: "doing", label: "In Progress", dot: "bg-signal" },
  { id: "done", label: "Done", dot: "bg-cat-health" },
];

const PRIORITY: Record<Priority, { label: string; bars: number; cls: string }> = {
  low: { label: "Low", bars: 1, cls: "bg-muted-foreground" },
  medium: { label: "Medium", bars: 2, cls: "bg-cat-skill" },
  high: { label: "High", bars: 3, cls: "bg-destructive" },
};

function PriorityIcon({ p }: { p: Priority }) {
  const meta = PRIORITY[p];
  return (
    <span className="flex items-end gap-[2px]" title={`${meta.label} priority`}>
      {[1, 2, 3].map((b) => (
        <span key={b} className={cn("w-[3px] rounded-sm", b <= meta.bars ? meta.cls : "bg-muted")} style={{ height: 3 + b * 3 }} />
      ))}
    </span>
  );
}

export function KanbanBoard({ projectFilter }: { projectFilter: string | null }) {
  const state = useLife();
  const cards = activeCards(state.cards);
  const projects = activeProjects(state.projects);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<CardStatus | null>(null);
  const [adding, setAdding] = useState<CardStatus | null>(null);
  const [draft, setDraft] = useState("");
  const [draftProject, setDraftProject] = useState(projectFilter ?? projects[0]?.id ?? "");
  const [draftPriority, setDraftPriority] = useState<Priority>("medium");

  const visible = projectFilter ? cards.filter((c) => c.projectId === projectFilter) : cards;
  const projectById = new Map(projects.map((p) => [p.id, p]));

  if (projects.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
        Add a project in Settings before using the pipeline.
      </div>
    );
  }

  const submit = (status: CardStatus) => {
    const title = draft.trim();
    const projectId = projectFilter ?? draftProject;
    if (title && projectId) addCard({ title, projectId, status, priority: draftPriority });
    setDraft("");
    setAdding(null);
  };

  const shift = (card: PipelineCard, dir: -1 | 1) => {
    const idx = COLUMNS.findIndex((c) => c.id === card.status);
    const next = COLUMNS[idx + dir];
    if (next) moveCard(card.id, next.id);
  };

  return (
    <div className="scrollbar-thin -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
      {COLUMNS.map((col, colIdx) => {
        const items = visible.filter((c) => c.status === col.id);
        return (
          <div
            key={col.id}
            onDragOver={(e) => {
              e.preventDefault();
              setOverCol(col.id);
            }}
            onDragLeave={() => setOverCol((c) => (c === col.id ? null : c))}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData("text/plain") || dragId;
              if (id) moveCard(id, col.id);
              setDragId(null);
              setOverCol(null);
            }}
            className={cn(
              "flex min-w-[15rem] flex-1 basis-0 flex-col rounded-xl border bg-surface/60 transition-colors",
              overCol === col.id ? "border-ring bg-accent/30" : "border-border",
            )}
          >
            <div className="flex items-center gap-2 px-3 py-2.5">
              <span className={cn("size-2 rounded-full", col.dot)} />
              <span className="text-sm font-medium text-foreground">{col.label}</span>
              <span className="font-mono text-xs text-muted-foreground">{items.length}</span>
              <button
                type="button"
                onClick={() => {
                  setAdding(col.id);
                  setDraft("");
                }}
                aria-label={`Add card to ${col.label}`}
                className="ml-auto rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Plus className="size-3.5" />
              </button>
            </div>

            <div className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">
              {items.map((card) => {
                const project = projectById.get(card.projectId);
                const cat = project ? getCategoryStyle(state, project.categoryId) : null;
                return (
                  <div
                    key={card.id}
                    draggable
                    onDragStart={(e) => {
                      setDragId(card.id);
                      e.dataTransfer.setData("text/plain", card.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverCol(null);
                    }}
                    className={cn(
                      "group cursor-grab rounded-lg border border-border bg-card p-3 shadow-sm transition-all hover:border-input active:cursor-grabbing animate-rise",
                      dragId === card.id && "opacity-40",
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <p dir="auto" className={cn("min-w-0 flex-1 text-sm leading-snug text-foreground", card.status === "done" && "text-muted-foreground line-through decoration-subtle")}>
                        {card.title}
                      </p>
                      <button
                        type="button"
                        onClick={() => deleteCard(card.id)}
                        aria-label="Delete card"
                        className="shrink-0 rounded p-0.5 text-subtle opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100 focus:opacity-100"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                    <div className="mt-2.5 flex items-center gap-2">
                      <PriorityIcon p={card.priority} />
                      {project && cat && (
                        <span className="flex min-w-0 items-center gap-1.5 rounded px-1.5 py-0.5 text-[11px]" style={cat.softStyle}>
                          <span className="size-1.5 shrink-0 rounded-full" style={cat.dotStyle} />
                          <span className="truncate" style={cat.textStyle}>
                            {project.name}
                          </span>
                        </span>
                      )}
                      <span className="ml-auto flex opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          disabled={colIdx === 0}
                          onClick={() => shift(card, -1)}
                          aria-label="Move left"
                          className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-20"
                        >
                          <ChevronLeft className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={colIdx === COLUMNS.length - 1}
                          onClick={() => shift(card, 1)}
                          aria-label="Move right"
                          className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-20"
                        >
                          <ChevronRight className="size-3.5" />
                        </button>
                      </span>
                    </div>
                  </div>
                );
              })}

              {adding === col.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submit(col.id);
                  }}
                  className="space-y-2 rounded-lg border border-ring bg-card p-2.5"
                >
                  <input
                    autoFocus
                    dir="auto"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && setAdding(null)}
                    placeholder="Card title…"
                    className="w-full bg-transparent text-sm text-foreground placeholder:text-subtle focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!projectFilter && (
                      <select
                        value={draftProject}
                        onChange={(e) => setDraftProject(e.target.value)}
                        className="h-7 max-w-[9.5rem] rounded-md border border-input bg-surface px-1.5 text-xs text-foreground focus:outline-none"
                      >
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <select
                      value={draftPriority}
                      onChange={(e) => setDraftPriority(e.target.value as Priority)}
                      className="h-7 rounded-md border border-input bg-surface px-1.5 text-xs text-foreground focus:outline-none"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                    <div className="ml-auto flex gap-1">
                      <button type="button" onClick={() => setAdding(null)} className="h-7 rounded-md px-2 text-xs text-muted-foreground hover:text-foreground">
                        Cancel
                      </button>
                      <button type="submit" disabled={!draft.trim()} className="h-7 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground disabled:opacity-40">
                        Add
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
                items.length === 0 && (
                  <div className="grid flex-1 place-items-center rounded-lg border border-dashed border-border py-6 text-xs text-subtle">
                    Drop cards here
                  </div>
                )
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
