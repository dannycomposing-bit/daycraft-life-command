import {
  addWeeks,
  eachDayOfInterval,
  endOfISOWeek,
  format,
  parseISO,
  setISOWeek,
  setISOWeekYear,
  startOfISOWeek,
} from "date-fns";
import { categoryHours, shiftDateKey, toDateKey, weekKey } from "./logic";
import { activeHabits, activeProjects, activeTasks } from "./sync/active-entities";
import type { LifeState, Task } from "./types";

const round1 = (n: number) => Math.round(n * 10) / 10;

export interface WeeklyMetrics {
  weekKey: string;
  startDate: string;
  endDate: string;
  datesInWeek: string[];
  asOfDate: string;
  scheduledTasks: number;
  completedTasks: number;
  incompleteTasks: number;
  futureScheduledTasks: number;
  overdueTasks: number;
  completionPct: number;
  focusMinutesCompleted: number;
  focusMinutesPlanned: number;
  focusHoursCompleted: number;
  focusHoursPlanned: number;
  pomodoros: number;
  habitConsistencyPct: number;
  habitChecks: number;
  habitPossible: number;
  habitByHabit: { id: string; name: string; completed: number; possible: number; pct: number }[];
  projectProgress: { id: string; name: string; progress: number; categoryId: string }[];
  categoryHours: Record<string, number>;
  dailyWorkload: { date: string; label: string; plannedMin: number; completedMin: number; scheduled: number; completed: number }[];
  mostProductiveDay: string | null;
  mostOverloadedDay: string | null;
  postponedTitles: string[];
  productivityScore: number;
  insufficientData: boolean;
}

export function parseWeekKey(key: string): Date {
  const m = /^(\d{4})-W(\d{2})$/.exec(key);
  if (!m) throw new Error(`Invalid week key: ${key}`);
  const year = Number(m[1]);
  const week = Number(m[2]);
  let d = setISOWeekYear(new Date(year, 0, 4), year);
  d = setISOWeek(d, week);
  return startOfISOWeek(d);
}

export function weekKeyFromDate(d: Date): string {
  return weekKey(d);
}

export function shiftWeekKey(key: string, deltaWeeks: number): string {
  const start = parseWeekKey(key);
  return weekKeyFromDate(addWeeks(start, deltaWeeks));
}

export function datesInWeekKey(key: string): string[] {
  const start = parseWeekKey(key);
  const end = endOfISOWeek(start);
  return eachDayOfInterval({ start, end }).map((d) => toDateKey(d));
}

function taskInWeek(t: Task, dates: Set<string>): boolean {
  return dates.has(t.date) || (t.endDate != null && dates.has(t.endDate));
}

function normalizeTitle(t: string): string {
  return t.trim().toLowerCase();
}

export function collectWeeklyMetrics(
  state: Pick<LifeState, "tasks" | "habits" | "projects" | "pomodorosByDate">,
  targetWeekKey: string,
  today: string,
): WeeklyMetrics {
  const datesInWeek = datesInWeekKey(targetWeekKey);
  const dateSet = new Set(datesInWeek);
  const startDate = datesInWeek[0]!;
  const endDate = datesInWeek[datesInWeek.length - 1]!;
  const asOfDate = today < startDate ? startDate : today > endDate ? endDate : today;
  const elapsedDates = datesInWeek.filter((d) => d <= asOfDate);

  const weekTasks = activeTasks(state.tasks).filter((t) => taskInWeek(t, dateSet));

  const commitmentTasks = weekTasks.filter((t) => t.date <= asOfDate);
  const scheduledTasks = weekTasks.length;
  const completedTasks = commitmentTasks.filter((t) => t.done).length;
  const incompleteTasks = commitmentTasks.filter((t) => !t.done).length;
  const futureScheduledTasks = weekTasks.filter((t) => !t.done && t.date > asOfDate).length;

  const overdueTasks = activeTasks(state.tasks).filter(
    (t) => !t.done && t.dueDate && t.dueDate < today && dateSet.has(t.date),
  ).length;

  const plannedMin = commitmentTasks.reduce((s, t) => s + t.duration, 0);
  const completedMin = commitmentTasks.filter((t) => t.done).reduce((s, t) => s + t.duration, 0);
  const completionPct = commitmentTasks.length ? Math.round((completedTasks / commitmentTasks.length) * 100) : 0;

  const pomodoros = elapsedDates.reduce((s, d) => s + (state.pomodorosByDate[d] ?? 0), 0);

  const habitByHabit = activeHabits(state.habits).map((h) => {
    const completed = elapsedDates.filter((d) => h.completedDates.includes(d)).length;
    const possible = elapsedDates.length;
    return {
      id: h.id,
      name: h.name,
      completed,
      possible,
      pct: possible ? Math.round((completed / possible) * 100) : 0,
    };
  });
  const habitChecks = habitByHabit.reduce((s, h) => s + h.completed, 0);
  const habitPossible = habitByHabit.reduce((s, h) => s + h.possible, 0);
  const habitConsistencyPct = habitPossible ? Math.round((habitChecks / habitPossible) * 100) : 0;

  const cats = categoryHours(state.tasks, datesInWeek);
  const dailyWorkload = datesInWeek.map((date) => {
    const day = weekTasks.filter((t) => t.date === date || t.endDate === date);
    const elapsed = date <= asOfDate;
    const commitmentDay = day.filter((t) => t.date === date && t.date <= asOfDate);
    const plannedMinD = elapsed ? commitmentDay.reduce((s, t) => s + t.duration, 0) : day.reduce((s, t) => s + t.duration, 0);
    const completedMinD = day.filter((t) => t.done).reduce((s, t) => s + t.duration, 0);
    return {
      date,
      label: format(parseISO(date), "EEE"),
      plannedMin: plannedMinD,
      completedMin: completedMinD,
      scheduled: day.length,
      completed: day.filter((t) => t.done).length,
    };
  });

  let mostProductiveDay: string | null = null;
  let bestCompleted = -1;
  let mostOverloadedDay: string | null = null;
  let worstPlanned = -1;
  for (const d of dailyWorkload) {
    if (d.date > asOfDate) continue;
    if (d.completedMin > bestCompleted) {
      bestCompleted = d.completedMin;
      mostProductiveDay = d.date;
    }
    if (d.plannedMin > worstPlanned) {
      worstPlanned = d.plannedMin;
      mostOverloadedDay = d.date;
    }
  }

  const incompleteByTitle = new Map<string, number>();
  for (const t of commitmentTasks.filter((t) => !t.done)) {
    const k = normalizeTitle(t.title);
    incompleteByTitle.set(k, (incompleteByTitle.get(k) ?? 0) + 1);
  }
  for (const t of weekTasks.filter((t) => !t.done && t.date < asOfDate)) {
    const k = normalizeTitle(t.title);
    incompleteByTitle.set(k, (incompleteByTitle.get(k) ?? 0) + 1);
  }
  const postponedTitles = [...incompleteByTitle.entries()]
    .filter(([, c]) => c >= 2)
    .map(([title]) => title)
    .slice(0, 8);

  const focusFollowThrough = plannedMin ? completedMin / plannedMin : 0;
  const pomScore = Math.min(1, pomodoros / Math.max(1, elapsedDates.length * 2));
  const productivityScore = Math.round(
    completionPct * 0.4 +
      habitConsistencyPct * 0.25 +
      focusFollowThrough * 100 * 0.2 +
      pomScore * 100 * 0.15,
  );

  const daysWithData = dailyWorkload.filter((d) => d.date <= asOfDate && d.scheduled > 0).length;
  const insufficientData = commitmentTasks.length < 3 && daysWithData < 2;

  return {
    weekKey: targetWeekKey,
    startDate,
    endDate,
    datesInWeek,
    asOfDate,
    scheduledTasks,
    completedTasks,
    incompleteTasks,
    futureScheduledTasks,
    overdueTasks,
    completionPct,
    focusMinutesCompleted: completedMin,
    focusMinutesPlanned: plannedMin,
    focusHoursCompleted: round1(completedMin / 60),
    focusHoursPlanned: round1(plannedMin / 60),
    pomodoros,
    habitConsistencyPct,
    habitChecks,
    habitPossible,
    habitByHabit,
    projectProgress: activeProjects(state.projects).map((p) => ({
      id: p.id,
      name: p.name,
      progress: p.progress,
      categoryId: p.categoryId,
    })),
    categoryHours: cats,
    dailyWorkload,
    mostProductiveDay,
    mostOverloadedDay,
    postponedTitles,
    productivityScore,
    insufficientData,
  };
}

/** Metrics for chart components (hours per day). */
export function metricsToDayHours(metrics: WeeklyMetrics) {
  return metrics.dailyWorkload.map((d) => ({
    date: d.date,
    label: d.label,
    planned: round1(d.plannedMin / 60),
    completed: round1(d.completedMin / 60),
  }));
}

export function compareWeekMetrics(current: WeeklyMetrics, previous: WeeklyMetrics | null) {
  if (!previous) return null;
  return {
    completionPctDelta: current.completionPct - previous.completionPct,
    focusHoursDelta: round1(current.focusHoursCompleted - previous.focusHoursCompleted),
    habitDelta: current.habitConsistencyPct - previous.habitConsistencyPct,
    productivityScoreDelta: current.productivityScore - previous.productivityScore,
  };
}

export function metricsFromStoredReport(source: Record<string, unknown> | null): WeeklyMetrics | null {
  if (!source || typeof source !== "object") return null;
  return source as WeeklyMetrics;
}

export function snapshotMetrics(metrics: WeeklyMetrics): Record<string, unknown> {
  return JSON.parse(JSON.stringify(metrics)) as Record<string, unknown>;
}