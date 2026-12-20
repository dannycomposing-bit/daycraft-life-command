import { describe, expect, it } from "vitest";
import { computeStreak, dayStats, HOURS, POMODORO_SECONDS, pomodoroRemaining, weeklyHours } from "./logic";
import type { Task } from "./types";
import { TEST_SYNC_META } from "./test-sync-meta";

describe("Life OS rules", () => {
  it("Pomodoro is 25 minutes focus and 5 minutes break", () => {
    expect(POMODORO_SECONDS.focus).toBe(1500);
    expect(POMODORO_SECONDS.break).toBe(300);
  });

  it("schedule spans full 24 hours (0–23)", () => {
    expect(HOURS[0]).toBe(0);
    expect(HOURS.at(-1)).toBe(23);
    expect(HOURS).toHaveLength(24);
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
      {
        id: "a",
        date: "2026-11-23",
        startMinute: 8 * 60,
        title: "x",
        duration: 120,
        categoryId: "projects",
        done: true,
        priority: "medium",
        recurrence: "none",
        ...TEST_SYNC_META,
      },
      {
        id: "b",
        date: "2026-11-23",
        startMinute: 10 * 60,
        title: "y",
        duration: 60,
        categoryId: "music",
        done: false,
        priority: "medium",
        recurrence: "none",
        ...TEST_SYNC_META,
      },
    ];
    const week = weeklyHours(tasks, "2026-11-23");
    expect(week).toHaveLength(7);
    expect(week.at(-1)).toMatchObject({ planned: 3, completed: 2 });
    expect(dayStats(tasks, "2026-11-23").pct).toBe(67);
  });
});