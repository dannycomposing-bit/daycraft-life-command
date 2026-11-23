import { describe, expect, it } from "vitest";
import { computeStreak, dayStats, HOURS, POMODORO_SECONDS, pomodoroRemaining, weeklyHours } from "./logic";
import type { Task } from "./types";

describe("Life OS rules", () => {
  it("Pomodoro is 25 minutes focus and 5 minutes break", () => {
    expect(POMODORO_SECONDS.focus).toBe(1500);
    expect(POMODORO_SECONDS.break).toBe(300);
  });

  it("schedule runs hour-by-hour from 06:00 to 23:00", () => {
    expect(HOURS[0]).toBe(6);
    expect(HOURS.at(-1)).toBe(23);
    expect(HOURS).toHaveLength(18);
  });

  it("streak counts consecutive days ending today", () => {
    expect(computeStreak(["2026-11-21", "2026-11-22", "2026-11-23"], "2026-11-23")).toBe(3);
  });

  it("streak survives until today is checked, then breaks on a gap", () => {
    expect(computeStreak(["2026-11-21", "2026-11-22"], "2026-11-23")).toBe(2);
    expect(computeStreak(["2026-11-20", "2026-11-21"], "2026-11-23")).toBe(0);
  });

  it("paused Pomodoro keeps its remaining time; running counts down to zero", () => {
    expect(pomodoroRemaining({ mode: "focus", endsAt: null, remaining: 700 }, 0)).toBe(700);
    expect(pomodoroRemaining({ mode: "focus", endsAt: 10_000, remaining: 0 }, 4_000)).toBe(6);
    expect(pomodoroRemaining({ mode: "focus", endsAt: 10_000, remaining: 0 }, 20_000)).toBe(0);
  });

  it("weekly hours split planned vs completed per day", () => {
    const tasks: Task[] = [
      { id: "a", date: "2026-11-23", hour: 8, title: "x", duration: 120, category: "dev", done: true },
      { id: "b", date: "2026-11-23", hour: 10, title: "y", duration: 60, category: "content", done: false },
    ];
    const week = weeklyHours(tasks, "2026-11-23");
    expect(week).toHaveLength(7);
    expect(week.at(-1)).toMatchObject({ planned: 3, completed: 2 });
    expect(dayStats(tasks, "2026-11-23").pct).toBe(67);
  });
});
