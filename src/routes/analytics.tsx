import { createFileRoute } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { BarChart3, CheckCircle2, Clock, Flame, PieChart as PieIcon, Timer } from "lucide-react";
import { PageHeader, Panel } from "@/components/lifeos/Panel";
import { CategoryPie, WeeklyHoursChart } from "@/components/lifeos/Charts";
import { ReviewCard } from "@/components/lifeos/ReviewCard";
import { WeeklyReviewPanel } from "@/components/lifeos/WeeklyReviewPanel";
import { categoryList } from "@/lib/lifeos/categories";
import { activeHabits } from "@/lib/lifeos/sync/active-entities";
import { useLife } from "@/lib/lifeos/store";
import { categoryHours, lastNDays, toDateKey, weeklyHours } from "@/lib/lifeos/logic";

export const Route = createFileRoute("/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics & Review — Life OS" },
      { name: "description", content: "Weekly planned vs. completed hours, category time distribution and your end-of-day review." },
      { property: "og:title", content: "Analytics & Review — Life OS" },
      { property: "og:description", content: "Weekly planned vs. completed hours, category time distribution and your end-of-day review." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnalyticsPage,
});

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Clock; label: string; value: string; hint: string }) {
  return (
    <div className="panel p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="size-3.5" />
        {label}
      </div>
      <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground">{value}</div>
      <div className="mt-0.5 text-[11px] text-subtle">{hint}</div>
    </div>
  );
}

function AnalyticsPage() {
  const state = useLife();
  const { tasks, pomodorosByDate, reviews } = state;
  const habits = activeHabits(state.habits);
  const cats = categoryList(state);
  const today = toDateKey(new Date());
  const week = lastNDays(today, 7);
  const daily = weeklyHours(tasks, today);
  const planned = daily.reduce((s, d) => s + d.planned, 0);
  const completed = daily.reduce((s, d) => s + d.completed, 0);
  const rate = planned ? Math.round((completed / planned) * 100) : 0;
  const habitChecks = habits.reduce((s, h) => s + h.completedDates.filter((d) => week.includes(d)).length, 0);
  const habitRate = habits.length ? Math.round((habitChecks / (habits.length * 7)) * 100) : 0;
  const pomos = week.reduce((s, d) => s + (pomodorosByDate[d] ?? 0), 0);
  const pastReviews = Object.entries(reviews)
    .filter(([d, r]) => d !== today && (r.wins || r.bottlenecks || r.priority))
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 3);

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics & Review" description="The last 7 days, and a moment to close out today." />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={Clock} label="Planned hours" value={`${Math.round(planned * 10) / 10}h`} hint="last 7 days" />
        <Stat icon={CheckCircle2} label="Completed" value={`${Math.round(completed * 10) / 10}h`} hint={`${rate}% follow-through`} />
        <Stat icon={Flame} label="Habit consistency" value={`${habitRate}%`} hint={`${habitChecks} check-ins this week`} />
        <Stat icon={Timer} label="Pomodoros" value={String(pomos)} hint={`${pomodorosByDate[today] ?? 0} today`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel
          title="Weekly Planned vs. Completed Hours"
          icon={<BarChart3 className="size-4" />}
          className="lg:col-span-3"
          action={
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-sm border border-input bg-muted" /> Planned
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-signal" /> Completed
              </span>
            </div>
          }
        >
          <WeeklyHoursChart data={daily} />
        </Panel>
        <Panel title="Category Time-Distribution" icon={<PieIcon className="size-4" />} className="lg:col-span-2">
          <CategoryPie hours={categoryHours(tasks, week)} categories={cats} />
        </Panel>
      </div>

      <WeeklyReviewPanel />

      <ReviewCard date={today} />

      {pastReviews.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">Previous reviews</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {pastReviews.map(([d, r]) => (
              <div key={d} className="panel space-y-2 p-4 text-sm">
                <div className="font-mono text-xs text-muted-foreground">{format(parseISO(d), "EEE, MMM d")}</div>
                {r.wins && <p dir="auto"><span className="text-cat-health">Win · </span>{r.wins}</p>}
                {r.bottlenecks && <p dir="auto"><span className="text-cat-skill">Blocker · </span>{r.bottlenecks}</p>}
                {r.priority && <p dir="auto"><span className="text-signal">Next · </span>{r.priority}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
