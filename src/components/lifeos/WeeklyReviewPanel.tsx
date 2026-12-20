import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Panel } from "./Panel";
import { CategoryPie, HabitConsistencyChart, WeeklyHoursChart } from "./Charts";
import { categoryList } from "@/lib/lifeos/categories";
import { generateWeeklyReviewNarrative } from "@/lib/ai/weekly-review-ai";
import { isAiConfigured } from "@/lib/ai/local-policy";
import { useAiSettings } from "@/lib/ai/settings-store";
import { deleteWeeklyReport, hasWeeklyReport, saveWeeklyReport } from "@/lib/lifeos/actions";
import {
  collectWeeklyMetrics,
  compareWeekMetrics,
  metricsToDayHours,
  shiftWeekKey,
  weekKeyFromDate,
} from "@/lib/lifeos/weekly-metrics";
import { toDateKey } from "@/lib/lifeos/logic";
import { useLife } from "@/lib/lifeos/store";
import type { WeeklyReport } from "@/lib/lifeos/types";
import { getCategoryStyle } from "@/lib/lifeos/category-ui";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function WeeklyReviewPanel() {
  const state = useLife();
  const settings = useAiSettings();
  const today = toDateKey(new Date());
  const [week, setWeek] = useState(() => weekKeyFromDate(new Date()));
  const [viewReport, setViewReport] = useState<WeeklyReport | null>(null);
  const [generating, setGenerating] = useState(false);
  const [draftNarrative, setDraftNarrative] = useState<WeeklyReport | null>(null);

  const metrics = useMemo(() => collectWeeklyMetrics(state, week, today), [state, week, today]);
  const prevMetrics = useMemo(
    () => collectWeeklyMetrics(state, shiftWeekKey(week, -1), today),
    [state, week, today],
  );
  const compare = useMemo(() => compareWeekMetrics(metrics, prevMetrics), [metrics, prevMetrics]);
  const cats = useMemo(() => categoryList(state), [state]);
  const saved = state.weeklyReports[week];
  const report = viewReport ?? draftNarrative ?? saved;
  const reportKeys = useMemo(
    () => Object.keys(state.weeklyReports).sort((a, b) => b.localeCompare(a)),
    [state.weeklyReports],
  );

  const changeWeek = (key: string) => {
    setWeek(key);
    setViewReport(null);
    setDraftNarrative(null);
  };

  const openSavedReport = (key: string) => {
    setWeek(key);
    setViewReport(state.weeklyReports[key] ?? null);
    setDraftNarrative(null);
  };

  const generate = async () => {
    if (!isAiConfigured(settings)) {
      toast.error("Configure Ollama in Assistant settings");
      return;
    }
    const exists = hasWeeklyReport(week);
    if (exists && !window.confirm("A saved report exists for this week. Regenerate and overwrite it?")) {
      return;
    }
    setGenerating(true);
    try {
      const result = await generateWeeklyReviewNarrative({
        metrics,
        baseUrl: settings.baseUrl,
        apiKey: settings.apiKey,
        model: settings.model,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setDraftNarrative(result.report);
      setViewReport(null);
      const ok = saveWeeklyReport(week, result.report, { allowOverwrite: exists });
      if (!ok) toast.error("Could not save report");
      else toast.success(exists ? "Weekly review regenerated" : "Weekly review generated");
    } finally {
      setGenerating(false);
    }
  };

  const removeReport = (key: string) => {
    if (!window.confirm(`Delete report for ${key}?`)) return;
    deleteWeeklyReport(key);
    if (week === key) {
      setViewReport(null);
      setDraftNarrative(null);
    }
    toast.message("Report deleted");
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Weekly review</h2>
          <p className="text-sm text-muted-foreground">Metrics are computed in-app; AI adds interpretation only.</p>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
          <button type="button" onClick={() => changeWeek(shiftWeekKey(week, -1))} className="grid size-8 place-items-center rounded-md hover:bg-accent" aria-label="Previous week">
            <ChevronLeft className="size-4" />
          </button>
          <div className="min-w-36 px-2 text-center">
            <div className="flex items-center justify-center gap-1 text-sm font-medium">
              <CalendarRange className="size-3.5 text-muted-foreground" />
              {week}
            </div>
            <div className="font-mono text-[10px] text-muted-foreground">
              {format(parseISO(metrics.startDate), "MMM d")} – {format(parseISO(metrics.endDate), "MMM d")}
            </div>
          </div>
          <button type="button" onClick={() => changeWeek(shiftWeekKey(week, 1))} className="grid size-8 place-items-center rounded-md hover:bg-accent" aria-label="Next week">
            <ChevronRight className="size-4" />
          </button>
          {week !== weekKeyFromDate(new Date()) && (
            <button type="button" onClick={() => changeWeek(weekKeyFromDate(new Date()))} className="ml-1 rounded-md px-2 text-xs text-primary hover:bg-accent">
              This week
            </button>
          )}
        </div>
      </div>

      {metrics.insufficientData && (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-700 dark:text-amber-400">
          Limited data this week — scores and AI insights may be less meaningful until you log more tasks and habits.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <MetricCard label="Productivity score" value={`${metrics.productivityScore}`} hint={compare ? `${compare.productivityScoreDelta >= 0 ? "+" : ""}${compare.productivityScoreDelta} vs prior week` : "—"} />
        <MetricCard label="Task completion" value={`${metrics.completionPct}%`} hint={`${metrics.completedTasks}/${metrics.incompleteTasks + metrics.completedTasks} through ${metrics.asOfDate}`} />
        <MetricCard label="Focus completed" value={`${metrics.focusHoursCompleted}h`} hint={`${metrics.focusHoursPlanned}h planned (elapsed days)`} />
        <MetricCard label="Habits" value={`${metrics.habitConsistencyPct}%`} hint={`${metrics.habitChecks}/${metrics.habitPossible} check-ins`} />
        <MetricCard label="Pomodoros" value={String(metrics.pomodoros)} hint={metrics.mostProductiveDay ? `Best day: ${format(parseISO(metrics.mostProductiveDay), "EEE")}` : "—"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel title="Daily productivity" icon={<TrendingUp className="size-4" />} className="lg:col-span-3">
          <WeeklyHoursChart data={metricsToDayHours(metrics)} />
          <p className="mt-2 text-[11px] text-muted-foreground">
            Overloaded day: {metrics.mostOverloadedDay ? format(parseISO(metrics.mostOverloadedDay), "EEEE") : "—"}
            {metrics.overdueTasks > 0 && ` · ${metrics.overdueTasks} overdue in week`}
            {metrics.futureScheduledTasks > 0 && ` · ${metrics.futureScheduledTasks} future (not counted incomplete)`}
          </p>
        </Panel>
        <Panel title="Categories" className="lg:col-span-2">
          <CategoryPie hours={metrics.categoryHours} categories={cats} />
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Habit consistency">
          <HabitConsistencyChart data={metrics.habitByHabit.map((h) => ({ name: h.name, pct: h.pct, completed: h.completed, possible: h.possible }))} />
        </Panel>
        <Panel title="Project progress">
          {metrics.projectProgress.length === 0 ? (
            <p className="text-xs text-subtle">No projects.</p>
          ) : (
            <ul className="space-y-3">
              {metrics.projectProgress.map((p) => {
                const c = getCategoryStyle(state, p.categoryId);
                return (
                  <li key={p.id}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="truncate">{p.name}</span>
                      <span className="font-mono text-xs" style={c.textStyle}>
                        {p.progress}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full" style={{ width: `${p.progress}%`, backgroundColor: c.color }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <Panel
        title="AI weekly summary"
        icon={<Sparkles className="size-4" />}
        action={
          <Button type="button" size="sm" variant="secondary" disabled={generating} onClick={() => void generate()}>
            {generating ? <Loader2 className="size-4 animate-spin" /> : saved ? "Regenerate" : "Generate"}
          </Button>
        }
      >
        {!report ? (
          <p className="text-sm text-muted-foreground">Generate a narrative review from verified metrics. Requires AI settings.</p>
        ) : (
          <div className="space-y-4 text-sm">
            <ReportBlock title="Overview" body={report.overview} />
            <ReportBlock title="Achievements" body={report.accomplishments} />
            <ReportBlock title="Challenges" body={`${report.incomplete}\n\n${report.risks}`} />
            <ReportBlock title="Patterns" body={report.patterns} />
            <ReportBlock title="Habits" body={report.habits} />
            <ReportBlock title="Projects" body={report.projects} />
            <ReportBlock title="Categories" body={report.categoryDistribution} />
            <ReportBlock title="Next week" body={report.nextWeek} highlight />
            <p className="text-[10px] text-subtle">Narrative generated {format(report.generatedAt, "MMM d, h:mm a")}. Numbers above cards are authoritative.</p>
          </div>
        )}
      </Panel>

      {reportKeys.length > 0 && (
        <Panel title="Saved reports">
          <ul className="space-y-2">
            {reportKeys.map((key) => {
              const r = state.weeklyReports[key]!;
              const active = key === week && !viewReport;
              return (
                <li key={key} className={cn("flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm", active && "border-primary/50 bg-accent/30")}>
                  <button type="button" className="text-left font-mono text-xs" onClick={() => openSavedReport(key)}>
                    {key}
                    <span className="ml-2 text-muted-foreground">{format(r.generatedAt, "MMM d")}</span>
                  </button>
                  <button type="button" onClick={() => removeReport(key)} className="text-destructive hover:opacity-80" aria-label="Delete report">
                    <Trash2 className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
    </section>
  );
}

function MetricCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="panel p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-2xl font-semibold text-foreground">{value}</div>
      <p className="mt-0.5 text-[10px] text-subtle">{hint}</p>
    </div>
  );
}

function ReportBlock({ title, body, highlight }: { title: string; body: string; highlight?: boolean }) {
  if (!body.trim()) return null;
  return (
    <div className={cn("rounded-lg border border-border p-3", highlight && "border-signal/40 bg-signal/5")}>
      <h4 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</h4>
      <p dir="auto" className="mt-2 whitespace-pre-wrap text-foreground">
        {body}
      </p>
    </div>
  );
}