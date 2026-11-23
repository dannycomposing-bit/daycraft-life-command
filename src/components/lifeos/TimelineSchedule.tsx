import { useMemo, useState } from "react";
import { TaskCheck } from "./TaskCheck";
import { TaskDialog, type TaskDialogTarget } from "./TaskDialog";
import { CATEGORIES } from "@/lib/lifeos/categories";
import { DAY_END_HOUR, DAY_START_HOUR, formatDuration, HOURS, hourLabel, toDateKey } from "@/lib/lifeos/logic";
import { toggleTask } from "@/lib/lifeos/actions";
import { useLife } from "@/lib/lifeos/store";
import { useNow } from "@/lib/lifeos/use-now";
import type { Task } from "@/lib/lifeos/types";
import { cn } from "@/lib/utils";

const ROW = 64;

interface Placed {
  task: Task;
  lane: number;
  lanes: number;
}

function layout(tasks: Task[]): Placed[] {
  const sorted = [...tasks].sort((a, b) => a.hour - b.hour || b.duration - a.duration);
  const out: Placed[] = [];
  let cluster: Placed[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = Math.max(1, laneEnds.length);
    cluster.forEach((p) => (p.lanes = lanes));
    out.push(...cluster);
    cluster = [];
    laneEnds = [];
  };
  for (const task of sorted) {
    const start = task.hour * 60;
    const end = start + task.duration;
    if (start >= clusterEnd) flush();
    let lane = laneEnds.findIndex((e) => e <= start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(end);
    } else laneEnds[lane] = end;
    clusterEnd = Math.max(clusterEnd, end);
    cluster.push({ task, lane, lanes: 1 });
  }
  flush();
  return out;
}

/** Full-height time-blocker: blocks sized by duration on a 06:00–24:00 grid. */
export function TimelineSchedule({ date }: { date: string }) {
  const { tasks } = useLife();
  const now = useNow();
  const [target, setTarget] = useState<TaskDialogTarget | null>(null);
  const dayTasks = useMemo(() => tasks.filter((t) => t.date === date), [tasks, date]);
  const placed = useMemo(() => layout(dayTasks), [dayTasks]);
  const isToday = date === toDateKey(now);
  const nowOffset = (now.getHours() + now.getMinutes() / 60 - DAY_START_HOUR) * ROW;
  const showNow = isToday && now.getHours() >= DAY_START_HOUR && now.getHours() <= DAY_END_HOUR;

  return (
    <div className="panel overflow-hidden">
      <div className="relative flex">
        <div className="w-16 shrink-0 border-r border-border">
          {HOURS.map((h) => (
            <div key={h} style={{ height: ROW }} className="relative px-3 pt-1.5 text-right font-mono text-[11px] text-muted-foreground">
              {hourLabel(h)}
            </div>
          ))}
        </div>

        <div className="relative flex-1" style={{ height: HOURS.length * ROW }}>
          {HOURS.map((h, i) => (
            <button
              key={h}
              type="button"
              onClick={() => setTarget({ mode: "new", date, hour: h })}
              aria-label={`Add block at ${hourLabel(h)}`}
              style={{ top: i * ROW, height: ROW }}
              className="group absolute inset-x-0 border-b border-border/60 text-left transition-colors hover:bg-accent/30"
            >
              <span className="absolute inset-x-0 top-1/2 border-t border-dashed border-border/40" />
              <span className="absolute right-3 top-2 text-[11px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                + Add block
              </span>
            </button>
          ))}

          {placed.map(({ task: t, lane, lanes }) => {
            const c = CATEGORIES[t.category];
            const top = (t.hour - DAY_START_HOUR) * ROW + 2;
            const height = Math.max((t.duration / 60) * ROW - 4, 26);
            const compact = height < 52;
            return (
              <div
                key={t.id}
                role="button"
                tabIndex={0}
                onClick={() => setTarget({ mode: "edit", task: t })}
                onKeyDown={(e) => e.key === "Enter" && setTarget({ mode: "edit", task: t })}
                style={{
                  top,
                  height,
                  left: `calc(${(lane / lanes) * 100}% + 6px)`,
                  width: `calc(${100 / lanes}% - 12px)`,
                }}
                className={cn(
                  "absolute z-10 flex cursor-pointer gap-2 overflow-hidden rounded-md border border-l-[3px] bg-card px-2.5 transition-all hover:z-20 hover:shadow-pop animate-rise",
                  c.border,
                  compact ? "items-center py-1" : "items-start py-2",
                  t.done && "opacity-60",
                )}
              >
                <span className={cn("pointer-events-none absolute inset-0", c.soft)} />
                <span className={cn("relative", !compact && "pt-0.5")}>
                  <TaskCheck done={t.done} category={t.category} onToggle={() => toggleTask(t.id)} label={`Mark ${t.title} done`} />
                </span>
                <div className="relative min-w-0 flex-1">
                  <div dir="auto" className={cn("truncate text-sm font-medium text-foreground", t.done && "line-through decoration-subtle")}>
                    {t.title}
                  </div>
                  {!compact && (
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="font-mono">
                        {hourLabel(t.hour)} · {formatDuration(t.duration)}
                      </span>
                      <span className={c.text}>{c.short}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {showNow && (
            <div className="pointer-events-none absolute inset-x-0 z-30 flex items-center" style={{ top: nowOffset }}>
              <span className="-ml-1 size-2 rounded-full bg-signal" />
              <span className="h-px flex-1 bg-signal" />
            </div>
          )}
        </div>
      </div>
      <TaskDialog target={target} onClose={() => setTarget(null)} />
    </div>
  );
}
