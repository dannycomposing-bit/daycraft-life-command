import { Link } from "@tanstack/react-router";
import { ArrowUpRight, FolderKanban } from "lucide-react";
import { Panel } from "./Panel";
import { ProjectSlider } from "./ProjectSlider";
import { getCategoryStyle } from "@/lib/lifeos/category-ui";
import { useLife } from "@/lib/lifeos/store";

export function ProjectsProgressCard() {
  const state = useLife();
  const { projects } = state;
  return (
    <Panel
      title="Active Projects Progress"
      icon={<FolderKanban className="size-4" />}
      action={
        <Link to="/projects" className="flex items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground">
          Pipelines <ArrowUpRight className="size-3" />
        </Link>
      }
    >
      {projects.length === 0 ? (
        <p className="text-center text-xs text-subtle">
          No projects. Create one in{" "}
          <Link to="/settings" className="text-signal hover:underline">
            Settings
          </Link>
          .
        </p>
      ) : (
        <ul className="space-y-4">
          {projects.map((p) => {
            const c = getCategoryStyle(state, p.categoryId);
            return (
              <li key={p.id}>
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="size-2 rounded-sm" style={c.dotStyle} />
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground">{p.name}</span>
                  <span className="font-mono text-xs tabular-nums" style={c.textStyle}>
                    {p.progress}%
                  </span>
                </div>
                <ProjectSlider project={p} />
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}