import { addDays, format, parseISO } from "date-fns";
import type { CategoryId, PomodoroState, Task } from "./types";

export const POMODORO_SECONDS = { focus: 25 * 60, break: 5 * 60 } as const;

export const DAY_START_HOUR = 6;
export const DAY_END_HOUR = 23;
export const HOURS: number[] = Array.from(
  { length: DAY_END_HOUR - DAY_START_HOUR + 1 },
  (_, i) => DAY_START_HOUR + i,
);

export const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120, 180] as const;

export const toDateKey = (d: Date): string => format(d, "yyyy-MM-dd");

export const shiftDateKey = (key: string, days: number): string =>
  toDateKey(addDays(parseISO(key), days));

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

/** Consecutive days ending today (or yesterday, if today isn't checked yet). */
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

/** Date keys for the last n days, oldest first, ending with `today`. */
export function lastNDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shiftDateKey(today, i - (n - 1)));
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export interface DayHours {
  date: string;
  label: string;
  planned: number;
  completed: number;
}

export function weeklyHours(tasks: readonly Task[], today: string): DayHours[] {
  return lastNDays(today, 7).map((date) => {
    const day = tasks.filter((t) => t.date === date);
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
): Record<CategoryId, number> {
  const set = new Set(dates);
  const out: Record<CategoryId, number> = { content: 0, dev: 0, skill: 0, health: 0 };
  for (const t of tasks) {
    if (set.has(t.date)) out[t.category] += t.duration / 60;
  }
  (Object.keys(out) as CategoryId[]).forEach((k) => (out[k] = round1(out[k])));
  return out;
}

export function dayStats(tasks: readonly Task[], date: string) {
  const day = tasks.filter((t) => t.date === date);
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
