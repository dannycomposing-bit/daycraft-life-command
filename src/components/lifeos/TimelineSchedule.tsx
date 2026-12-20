import { useEffect, useMemo, useRef, useState } from "react";
import { TaskCheck } from "./TaskCheck";
import { TaskDialog, type TaskDialogTarget } from "./TaskDialog";
import { getCategoryStyle } from "@/lib/lifeos/category-ui";
import {
  formatDuration,
  formatMinute,
  HOURS,
  hourLabel,
  minuteFromHourMinute,
  toDateKey,
} from "@/lib/lifeos/logic";
import { toggleTask } from "@/lib/lifeos/actions";
import { activeTasks } from "@/lib/lifeos/sync/active-entities";
import { useLife } from "@/lib/lifeos/store";
import { useNow } from "@/lib/lifeos/use-now";
import type { Task } from "@/lib/lifeos/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const ROW = 52;

interface Placed {
  task: Task;
  lane: number;
  lanes: number;
}

function layout(tasks: Task[]): Placed[] {
  const sorted = [...tasks].sort((a, b) => a.startMinute - b.startMinute || b.duration - a.duration);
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
    const start = task.startMinute;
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

/** Scrollable 24-hour timeline; blocks sized by duration. */
export function TimelineSchedule({ date }: { date: string }) {
  const state = useLife();
  const { tasks, schedulePrefs } = state;
  const now = useNow();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<TaskDialogTarget | null>(null);
  const [jumpHour, setJumpHour] = useState(() => Math.min(Math.max(now.getHours(), schedulePrefs.focusStartHour), schedulePrefs.focusEndHour));

  const dayTasks = useMemo(
    () => activeTasks(tasks).filter((t) => t.date === date),
    [tasks, date],
  );
  const placed = useMemo(() => layout(dayTasks), [dayTasks]);
  const isToday = date === toDateKey(now);
  const nowMinute = now.getHours() * 60 + now.getMinutes();
  const nowOffset = (nowMinute / 60) * ROW;
  const showNow = isToday;

  useEffect(() => {
    if (!isToday || !scrollRef.current) return;
    const focusTop = schedulePrefs.focusStartHour * ROW;
    scrollRef.current.scrollTop = focusTop;
  }, [date, isToday, schedulePrefs.focusStartHour]);

  const scrollToHour = (h: number) => {
    setJumpHour(h);
    scrollRef.current?.scrollTo({ top: h * ROW, behavior: "smooth" });
  };

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <p className="text-xs text-muted-foreground">00:00–23:59 · scroll or jump to an hour</p>
        <p className="flex items-center gap-2 text-xs">
          <label htmlFor="jump-hour" className="text-muted-foreground">
            Jump
          </label>
          <select
            id="jump-hour"
            value={jumpHour}
            onChange={(e) => scrollToHour(Number(e.target.value))}
            className="h-8 rounded-md border border-input bg-surface px-2 font-mono text-xs"
          >
            {HOURS.map((h) => (
              <option key={h} value={h}>
                {hourLabel(h)}
              </option>
            ))}
          </select>
          {isToday && (
            <Button type="button" variant="secondary" size="sm" className="h-8 text-xs" onClick={() => scrollToHour(now.getHours())}>
              Now
            </Button>
          )}
        </p>
      </div>

      <div ref={scrollRef} className="max-h-[min(70vh,880px)] overflow-y-auto">
        <div className="relative flex">
          <div className="sticky left-0 z-20 w-16 shrink-0 border-r border-border bg-card">
            {HOURS.map((h) => (
              <div
                key={h}
                style={{ height: ROW }}
                className={cn(
                  "relative px-3 pt-1.5 text-right font-mono text-[11px] text-muted-foreground",
                  (h < schedulePrefs.focusStartHour || h > schedulePrefs.focusEndHour) && "opacity-50",
                )}
              >
                {hourLabel(h)}
              </div>
            ))}
          </div>

          <div className="relative flex-1" style={{ height: HOURS.length * ROW }}>
            {HOURS.map((h, i) => (
              <button
                key={h}
                type="button"
                onClick={() => setTarget({ mode: "new", date, startMinute: minuteFromHourMinute(h) })}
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
              const c = getCategoryStyle(state, t.categoryId);
              const top = (t.startMinute / 60) * ROW + 2;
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
                    borderLeftColor: c.color,
                  }}
                  className={cn(
                    "absolute z-10 flex cursor-pointer gap-2 overflow-hidden rounded-md border border-l-[3px] bg-card px-2.5 transition-all hover:z-20 hover:shadow-pop animate-rise",
                    compact ? "items-center py-1" : "items-start py-2",
                    t.done && "opacity-60",
                  )}
                >
                  <span className="pointer-events-none absolute inset-0" style={c.softStyle} />
                  <span className={cn("relative", !compact && "pt-0.5")}>
                    <TaskCheck
                      done={t.done}
                      categoryId={t.categoryId}
                      state={state}
                      onToggle={() => toggleTask(t.id)}
                      label={`Mark ${t.title} done`}
                    />
                  </span>
                  <div className="relative min-w-0 flex-1">
                    <div dir="auto" className={cn("truncate text-sm font-medium text-foreground", t.done && "line-through decoration-subtle")}>
                      {t.title}
                    </div>
                    {!compact && (
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="font-mono">
                          {formatMinute(t.startMinute)} · {formatDuration(t.duration)}
                        </span>
                        <span style={c.textStyle}>{c.short}</span>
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
      </div>
      <TaskDialog target={target} onClose={() => setTarget(null)} />
    </div>
  );
}