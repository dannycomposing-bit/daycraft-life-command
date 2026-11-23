import { useState } from "react";
import { CalendarClock, Plus } from "lucide-react";
import { Panel, ProgressBar } from "./Panel";
import { TaskCheck } from "./TaskCheck";
import { TaskDialog, type TaskDialogTarget } from "./TaskDialog";
import { CATEGORIES } from "@/lib/lifeos/categories";
import { dayStats, formatDuration, HOURS, hourLabel, toDateKey } from "@/lib/lifeos/logic";
import { toggleTask } from "@/lib/lifeos/actions";
import { useLife } from "@/lib/lifeos/store";
import { useNow } from "@/lib/lifeos/use-now";
import { cn } from "@/lib/utils";

/** Compact hour-by-hour list for a single day (used on the Command Center). */
export function HourSchedule({ date }: { date: string }) {
  const { tasks } = useLife();
  const now = useNow();
  const [target, setTarget] = useState<TaskDialogTarget | null>(null);
  const isToday = date === toDateKey(now);
  const currentHour = now.getHours();
  const stats = dayStats(tasks, date);
  const dayTasks = tasks.filter((t) => t.date === date);

  return (
    <Panel
      title="Hour-by-Hour Schedule"
      icon={<CalendarClock className="size-4" />}
      action={
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="font-mono">
            {stats.done}/{stats.total} done · {formatDuration(stats.plannedMin)}
          </span>
          <ProgressBar value={stats.pct} className="w-20" fillClassName="bg-cat-health" />
        </div>
      }
      bodyClassName="p-0"
    >
      <ol className="divide-y divide-border/60">
        {HOURS.map((h) => {
          const items = dayTasks.filter((t) => t.hour === h);
          const isNow = isToday && h === currentHour;
          const isPast = isToday && h < currentHour;
          return (
            <li
              key={h}
              className={cn(
                "group relative flex min-h-12 items-stretch gap-3 px-4 transition-colors hover:bg-accent/40",
                isNow && "bg-signal/[0.06]",
              )}
            >
              {isNow && <span className="absolute inset-y-0 left-0 w-0.5 bg-signal" />}
              <div className="flex w-14 shrink-0 items-center gap-1.5 py-3">
                <span
                  className={cn(
                    "font-mono text-xs tabular-nums",
                    isNow ? "font-semibold text-signal" : isPast ? "text-subtle" : "text-muted-foreground",
                  )}
                >
                  {hourLabel(h)}
                </span>
                {isNow && <span className="size-1.5 animate-pulse-ring rounded-full bg-signal" />}
              </div>

              <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 py-2">
                {items.map((t) => {
                  const c = CATEGORIES[t.category];
                  return (
                    <div
                      key={t.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setTarget({ mode: "edit", task: t })}
                      onKeyDown={(e) => e.key === "Enter" && setTarget({ mode: "edit", task: t })}
                      className={cn(
                        "flex cursor-pointer items-center gap-2.5 rounded-md border-l-2 px-2.5 py-1.5 transition-colors animate-rise",
                        c.border,
                        c.soft,
                        "hover:brightness-125",
                      )}
                    >
                      <TaskCheck
                        done={t.done}
                        category={t.category}
                        onToggle={() => toggleTask(t.id)}
                        label={`Mark ${t.title} done`}
                      />
                      <span
                        dir="auto"
                        className={cn(
                          "min-w-0 flex-1 truncate text-sm",
                          t.done ? "text-muted-foreground line-through decoration-subtle" : "text-foreground",
                        )}
                      >
                        {t.title}
                      </span>
                      <span className={cn("hidden text-[11px] sm:inline", c.text)}>{c.short}</span>
                      <span className="font-mono text-[11px] text-muted-foreground">{formatDuration(t.duration)}</span>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setTarget({ mode: "new", date, hour: h })}
                aria-label={`Add task at ${hourLabel(h)}`}
                className={cn(
                  "my-2 flex shrink-0 items-center gap-1 self-center rounded-md px-2 py-1 text-xs text-muted-foreground transition-all hover:bg-accent hover:text-foreground",
                  items.length ? "opacity-0 group-hover:opacity-100 focus:opacity-100" : "opacity-60 group-hover:opacity-100",
                )}
              >
                <Plus className="size-3.5" />
                {!items.length && <span>Add</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <TaskDialog target={target} onClose={() => setTarget(null)} />
    </Panel>
  );
}
