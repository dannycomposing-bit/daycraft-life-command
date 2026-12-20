import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/lifeos/Panel";
import { ProjectSlider } from "@/components/lifeos/ProjectSlider";
import { KanbanBoard, COLUMNS } from "@/components/lifeos/KanbanBoard";
import { getCategoryStyle } from "@/lib/lifeos/category-ui";
import { activeCards, activeProjects } from "@/lib/lifeos/sync/active-entities";
import { useLife } from "@/lib/lifeos/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/projects")({
  head: () => ({
    meta: [
      { title: "Projects & Pipelines — Life OS" },
      { name: "description", content: "Kanban pipelines and progress tracking for every active project." },
      { property: "og:title", content: "Projects & Pipelines — Life OS" },
      { property: "og:description", content: "Kanban pipelines and progress tracking for every active project." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProjectsPage,
});

function ProjectsPage() {
  const state = useLife();
  const projects = activeProjects(state.projects);
  const cards = activeCards(state.cards);
  const [filter, setFilter] = useState<string | null>(null);

  return (
    <div className="space-y-8">
      <PageHeader title="Projects & Pipelines" description="Drag cards between columns. Slide to update overall progress." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {projects.map((p) => {
          const c = getCategoryStyle(state, p.categoryId);
          const own = cards.filter((x) => x.projectId === p.id);
          const active = filter === p.id;
          return (
            <div key={p.id} className={cn("panel relative overflow-hidden p-4 transition-all", active && "ring-1 ring-ring")}>
              <span className="absolute inset-x-0 top-0 h-0.5" style={{ backgroundColor: c.color }} />
              <button type="button" onClick={() => setFilter(active ? null : p.id)} className="block w-full text-left">
                <div className="flex items-center gap-2">
                  <span className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider" style={{ ...c.softStyle, ...c.textStyle }}>
                    {c.short}
                  </span>
                  <span className="ml-auto text-[11px] text-muted-foreground">{active ? "Filtering ✓" : "Filter board"}</span>
                </div>
                <h3 className="mt-3 text-sm font-semibold text-foreground">{p.name}</h3>
                <p className="mt-1 line-clamp-2 min-h-8 text-xs text-muted-foreground">{p.description}</p>
              </button>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-semibold" style={c.textStyle}>
                  {p.progress}%
                </span>
                <span className="flex gap-2 font-mono text-[11px] text-muted-foreground">
                  {COLUMNS.map((col) => (
                    <span key={col.id} title={col.label} className="flex items-center gap-1">
                      <span className={cn("size-1.5 rounded-full", col.dot)} />
                      {own.filter((x) => x.status === col.id).length}
                    </span>
                  ))}
                </span>
              </div>
              <div className="mt-2">
                <ProjectSlider project={p} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-sm font-medium text-foreground">Pipeline</span>
          <button
            type="button"
            onClick={() => setFilter(null)}
            className={cn("h-7 rounded-full border px-3 text-xs transition-colors", filter === null ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground")}
          >
            All projects
          </button>
          {projects.map((p) => {
            const c = getCategoryStyle(state, p.categoryId);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setFilter(filter === p.id ? null : p.id)}
                className={cn(
                  "flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors",
                  filter === p.id ? "border-primary bg-accent/40 text-foreground" : "border-border text-muted-foreground hover:text-foreground",
                )}
                style={filter === p.id ? c.borderStyle : undefined}
              >
                <span className="size-1.5 rounded-full" style={c.dotStyle} />
                {p.name}
              </button>
            );
          })}
        </div>
        <KanbanBoard projectFilter={filter} />
      </div>
    </div>
  );
}