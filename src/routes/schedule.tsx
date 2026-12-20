import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, Clock, Copy } from "lucide-react";
import { toast } from "sonner";
import { copyDaySchedule } from "@/lib/lifeos/actions";
import { PageHeader, Panel, ProgressBar } from "@/components/lifeos/Panel";
import { TimelineSchedule } from "@/components/lifeos/TimelineSchedule";
import { categoryList } from "@/lib/lifeos/categories";
import { useLife } from "@/lib/lifeos/store";
import { categoryHours, dayStats, formatDuration, formatMinute, shiftDateKey, toDateKey } from "@/lib/lifeos/logic";

export const Route = createFileRoute("/schedule")({
  head: () => ({
    meta: [
      { title: "Daily Schedule — Life OS" },
      { name: "description", content: "Plan your full day from midnight to midnight with time blocks and categories." },
      { property: "og:title", content: "Daily Schedule — Life OS" },
      { property: "og:description", content: "Plan your full day from midnight to midnight with time blocks and categories." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SchedulePage,
});

function SchedulePage() {
  const state = useLife();
  const { tasks } = state;
  const cats = categoryList(state);
  const today = toDateKey(new Date());
  const [date, setDate] = useState(today);
  const stats = dayStats(tasks, date);
  const hours = categoryHours(tasks, [date]);
  const maxCat = Math.max(1, ...Object.values(hours));
  const upcoming = tasks
    .filter((t) => t.date === date && !t.done)
    .sort((a, b) => a.startMinute - b.startMinute)
    .slice(0, 5);
  const label = date === today ? "Today" : date === shiftDateKey(today, -1) ? "Yesterday" : date === shiftDateKey(today, 1) ? "Tomorrow" : format(parseISO(date), "EEEE");

  return (
    <div className="space-y-6">
      <PageHeader title="Daily Schedule" description="Full 24-hour planner. Click any slot to block time; blocks scale with duration.">
        <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
          <button type="button" onClick={() => setDate(shiftDateKey(date, -1))} aria-label="Previous day" className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
            <ChevronLeft className="size-4" />
          </button>
          <div className="min-w-40 px-2 text-center">
            <div className="text-sm font-medium text-foreground">{label}</div>
            <div className="font-mono text-[11px] text-muted-foreground">{format(parseISO(date), "MMM d, yyyy")}</div>
          </div>
          <button type="button" onClick={() => setDate(shiftDateKey(date, 1))} aria-label="Next day" className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
            <ChevronRight className="size-4" />
          </button>
          {date !== today && (
            <button type="button" onClick={() => setDate(today)} className="ml-1 h-7 rounded-md bg-secondary px-2.5 text-xs text-foreground hover:bg-accent">
              Today
            </button>
          )}
          <button
            type="button"
            title="Copy previous day's blocks here"
            onClick={() => {
              const from = shiftDateKey(date, -1);
              copyDaySchedule(from, date, { overwrite: false });
              toast.success(`Copied schedule from ${from}`);
            }}
            className="ml-1 inline-flex h-7 items-center gap-1 rounded-md border border-border px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <Copy className="size-3" />
            Copy prev
          </button>
        </div>
      </PageHeader>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_300px]">
        <TimelineSchedule date={date} />

        <div className="space-y-6 lg:sticky lg:top-8">
          <Panel title="Day Summary">
            <div className="flex items-end justify-between">
              <div>
                <div className="font-mono text-3xl font-semibold text-foreground">{stats.pct}%</div>
                <div className="text-xs text-muted-foreground">of planned time completed</div>
              </div>
              <div className="text-right text-xs text-muted-foreground">
                <div>
                  <span className="font-mono text-foreground">{formatDuration(stats.doneMin)}</span> done
                </div>
                <div>
                  <span className="font-mono text-foreground">{formatDuration(stats.plannedMin)}</span> planned
                </div>
              </div>
            </div>
            <ProgressBar value={stats.pct} className="mt-3" fillClassName="bg-brand-gradient" />

            <div className="mt-5 space-y-3">
              {cats.map((c) => {
                const h = hours[c.id] ?? 0;
                return (
                  <div key={c.id}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-foreground">
                        <span className="size-2 rounded-sm" style={c.dotStyle} />
                        {c.label}
                      </span>
                      <span className="font-mono text-muted-foreground">{h}h</span>
                    </div>
                    <ProgressBar value={(h / maxCat) * 100} className="h-1" style={{ ["--progress-fill" as string]: c.color }} fillClassName="bg-[var(--progress-fill)]" />
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel title="Up Next" icon={<Clock className="size-4" />}>
            {upcoming.length === 0 ? (
              <p className="py-2 text-center text-xs text-subtle">Everything's checked off. 🎉</p>
            ) : (
              <ul className="space-y-2.5">
                {upcoming.map((t) => {
                  const c = cats.find((x) => x.id === t.categoryId);
                  return (
                    <li key={t.id} className="flex items-center gap-2.5 text-sm">
                      <span className="w-11 font-mono text-xs text-muted-foreground">{formatMinute(t.startMinute)}</span>
                      <span className="h-4 w-0.5 rounded-full" style={{ backgroundColor: c?.color ?? "var(--muted)" }} />
                      <span dir="auto" className="min-w-0 flex-1 truncate text-foreground">
                        {t.title}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}