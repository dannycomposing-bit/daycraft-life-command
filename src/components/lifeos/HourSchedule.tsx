import { useState } from "react";
import { CalendarClock, Plus } from "lucide-react";
import { Panel, ProgressBar } from "./Panel";
import { TaskCheck } from "./TaskCheck";
import { TaskDialog, type TaskDialogTarget } from "./TaskDialog";
import { getCategoryStyle } from "@/lib/lifeos/category-ui";
import { dayStats, formatDuration, formatMinute, minuteFromHourMinute, toDateKey } from "@/lib/lifeos/logic";
import { toggleTask } from "@/lib/lifeos/actions";
import { activeTasks } from "@/lib/lifeos/sync/active-entities";
import { useLife } from "@/lib/lifeos/store";
import { useNow } from "@/lib/lifeos/use-now";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

/** Compact task list for a single day (Command Center). */
export function HourSchedule({ date }: { date: string }) {
  const state = useLife();
  const { tasks } = state;
  const now = useNow();
  const [target, setTarget] = useState<TaskDialogTarget | null>(null);
  const isToday = date === toDateKey(now);
  const nowMinute = now.getHours() * 60 + now.getMinutes();
  const stats = dayStats(tasks, date);
  const dayTasks = activeTasks(tasks)
    .filter((t) => t.date === date)
    .sort((a, b) => a.startMinute - b.startMinute);

  return (
    <Panel
      title="Today's schedule"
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
      {dayTasks.length === 0 ? (
        <div className="space-y-3 px-4 py-6 text-center">
          <p className="text-sm text-muted-foreground">No blocks yet. Add your first focus window or open the full day planner.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setTarget({ mode: "new", date, startMinute: minuteFromHourMinute(now.getHours()) })}
              className="inline-flex h-9 items-center gap-1 rounded-md bg-primary px-3 text-xs text-primary-foreground"
            >
              <Plus className="size-3.5" />
              Add block
            </button>
            <Link to="/schedule" className="inline-flex h-9 items-center rounded-md border border-border px-3 text-xs text-foreground hover:bg-accent">
              Open 24h schedule
            </Link>
          </div>
        </div>
      ) : (
        <ol className="divide-y divide-border/60">
          {dayTasks.map((t) => {
            const c = getCategoryStyle(state, t.categoryId);
            const isNow = isToday && nowMinute >= t.startMinute && nowMinute < t.startMinute + t.duration;
            return (
              <li
                key={t.id}
                className={cn(
                  "group flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors hover:bg-accent/40",
                  isNow && "bg-signal/[0.06]",
                )}
                role="button"
                tabIndex={0}
                onClick={() => setTarget({ mode: "edit", task: t })}
                onKeyDown={(e) => e.key === "Enter" && setTarget({ mode: "edit", task: t })}
              >
                <span className={cn("w-12 shrink-0 font-mono text-xs tabular-nums", isNow ? "font-semibold text-signal" : "text-muted-foreground")}>
                  {formatMinute(t.startMinute)}
                </span>
                <TaskCheck done={t.done} categoryId={t.categoryId} state={state} onToggle={() => toggleTask(t.id)} label={`Mark ${t.title} done`} />
                <span dir="auto" className={cn("min-w-0 flex-1 truncate text-sm", t.done && "text-muted-foreground line-through")}>
                  {t.title}
                </span>
                <span className="hidden text-[11px] sm:inline" style={c.textStyle}>
                  {c.short}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">{formatDuration(t.duration)}</span>
              </li>
            );
          })}
        </ol>
      )}
      <ScheduleFooter nowMinute={nowMinute} onAdd={(startMinute) => setTarget({ mode: "new", date, startMinute })} />
      <TaskDialog target={target} onClose={() => setTarget(null)} />
    </Panel>
  );
}

function ScheduleFooter({ nowMinute, onAdd }: { nowMinute: number; onAdd: (m: number) => void }) {
  return (
    <div className="flex items-center justify-between border-t border-border px-4 py-2">
      <button
        type="button"
        onClick={() => onAdd(nowMinute)}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <Plus className="size-3.5" />
        Add at current time
      </button>
      <Link to="/schedule" className="text-xs text-primary hover:underline">
        Full 24h view →
      </Link>
    </div>
  );
}