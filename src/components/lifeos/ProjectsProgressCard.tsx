import { Link } from "@tanstack/react-router";
import { ArrowUpRight, FolderKanban } from "lucide-react";
import { Panel } from "./Panel";
import { ProjectSlider } from "./ProjectSlider";
import { useLife } from "@/lib/lifeos/store";
import { CATEGORIES } from "@/lib/lifeos/categories";
import { cn } from "@/lib/utils";

export function ProjectsProgressCard() {
  const { projects } = useLife();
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
          const c = CATEGORIES[p.category];
          return (
            <li key={p.id}>
              <div className="mb-1.5 flex items-center gap-2">
                <span className={cn("size-2 rounded-sm", c.dot)} />
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">{p.name}</span>
                <span className={cn("font-mono text-xs tabular-nums", c.text)}>{p.progress}%</span>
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
