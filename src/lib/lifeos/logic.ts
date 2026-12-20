import { addDays, format, parseISO } from "date-fns";
import { activeTasks } from "./sync/active-entities";
import type { PomodoroState, Task } from "./types";

export const POMODORO_SECONDS = { focus: 25 * 60, break: 5 * 60 } as const;

export const MINUTES_PER_DAY = 1440;
export const DAY_START_HOUR = 0;
export const DAY_END_HOUR = 23;
export const HOURS: number[] = Array.from({ length: 24 }, (_, i) => i);

/** @deprecated use startMinute */
export const LEGACY_DAY_START = 6;

export const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120, 180, 240] as const;

export const toDateKey = (d: Date): string => format(d, "yyyy-MM-dd");

export const shiftDateKey = (key: string, days: number): string =>
  toDateKey(addDays(parseISO(key), days));

export function minuteToHour(minute: number): number {
  return Math.floor(minute / 60) % 24;
}

export function formatMinute(minute: number): string {
  const m = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export const hourLabel = (h: number): string => `${String(h).padStart(2, "0")}:00`;

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function taskEndMinute(task: Task): number {
  return task.startMinute + task.duration;
}

export function taskSpansMidnight(task: Task): boolean {
  return taskEndMinute(task) > MINUTES_PER_DAY || !!task.endDate;
}

/** Absolute start/end instants as minute offsets from task.date midnight (can exceed 1440). */
export function taskAbsoluteRange(task: Task): { start: number; end: number } {
  const start = task.startMinute;
  const end = task.endDate && task.endDate !== task.date ? start + task.duration : Math.min(start + task.duration, MINUTES_PER_DAY);
  const crosses = start + task.duration > MINUTES_PER_DAY;
  return { start, end: crosses ? start + task.duration : end };
}

export function tasksOverlap(a: Task, b: Task): boolean {
  if (a.date !== b.date && a.endDate !== b.date && b.date !== a.date) {
    if (a.date === b.date || a.endDate === b.date || b.endDate === a.date) {
      // simplified cross-day: same calendar day overlap only for now
    } else return false;
  }
  if (a.date !== b.date && !a.endDate && !b.endDate) return false;
  const day = a.date;
  if (b.date !== day && b.endDate !== day && a.date !== b.date) return false;
  const ar = taskAbsoluteRange(a);
  const br = taskAbsoluteRange(b);
  return ar.start < br.end && br.start < ar.end;
}

export function computeStreak(completed: readonly string[], today: string): number {
  const set = new Set(completed);
  let cursor = set.has(today) ? today : shiftDateKey(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export function lastNDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shiftDateKey(today, i - (n - 1)));
}

export function weekKey(d: Date): string {
  return format(d, "yyyy-'W'II");
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export interface DayHours {
  date: string;
  label: string;
  planned: number;
  completed: number;
}

export function weeklyHours(tasks: readonly Task[], today: string): DayHours[] {
  const live = activeTasks(tasks);
  return lastNDays(today, 7).map((date) => {
    const day = live.filter((t) => t.date === date || t.endDate === date);
    const planned = day.reduce((sum, t) => sum + t.duration, 0) / 60;
    const completed = day.filter((t) => t.done).reduce((sum, t) => sum + t.duration, 0) / 60;
    return {
      date,
      label: format(parseISO(date), "EEE"),
      planned: round1(planned),
      completed: round1(completed),
    };
  });
}

export function categoryHours(
  tasks: readonly Task[],
  dates: readonly string[],
  categoryId?: string,
): Record<string, number> {
  const set = new Set(dates);
  const out: Record<string, number> = {};
  for (const t of activeTasks(tasks)) {
    if (!set.has(t.date) && !(t.endDate && set.has(t.endDate))) continue;
    if (categoryId && t.categoryId !== categoryId) continue;
    out[t.categoryId] = (out[t.categoryId] ?? 0) + t.duration / 60;
  }
  Object.keys(out).forEach((k) => (out[k] = round1(out[k]!)));
  return out;
}

export function dayStats(tasks: readonly Task[], date: string) {
  const day = activeTasks(tasks).filter((t) => t.date === date || t.endDate === date);
  const done = day.filter((t) => t.done);
  const plannedMin = day.reduce((s, t) => s + t.duration, 0);
  const doneMin = done.reduce((s, t) => s + t.duration, 0);
  return {
    total: day.length,
    done: done.length,
    plannedMin,
    doneMin,
    pct: plannedMin ? Math.round((doneMin / plannedMin) * 100) : 0,
  };
}

export function pomodoroRemaining(p: PomodoroState, now: number): number {
  if (p.endsAt === null) return p.remaining;
  return Math.max(0, Math.ceil((p.endsAt - now) / 1000));
}

export function clampProgress(n: number): number {
  return Math.min(100, Math.max(0, Math.round(n)));
}

export function clampStartMinute(n: number): number {
  return Math.min(MINUTES_PER_DAY - 1, Math.max(0, Math.round(n)));
}

export function minuteFromHourMinute(hour: number, minute = 0): number {
  return clampStartMinute(hour * 60 + minute);
}