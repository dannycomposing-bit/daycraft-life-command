import { beforeEach, describe, expect, it } from "vitest";
import { format, parseISO } from "date-fns";
import { createEmptyState } from "./empty";
import { emptyWeeklyReport } from "./migrate";
import { weekKey } from "./logic";
import { deleteWeeklyReport, hasWeeklyReport, saveWeeklyReport } from "./actions";
import { initStore, resetToEmpty, getState } from "./store";
import {
  collectWeeklyMetrics,
  compareWeekMetrics,
  datesInWeekKey,
  parseWeekKey,
  shiftWeekKey,
  snapshotMetrics,
  weekKeyFromDate,
} from "./weekly-metrics";
import type { LifeState } from "./types";
import { TEST_SYNC_META } from "./test-sync-meta";

const WEEK = "2026-W51";
const MON = "2026-12-14";
const WED = "2026-12-16";
const FRI = "2026-12-19";
const SAT = "2026-12-20";

function stateWith(partial: Partial<LifeState>): LifeState {
  const base = createEmptyState(parseISO(WED));
  return { ...base, ...partial, tasks: partial.tasks ?? base.tasks, habits: partial.habits ?? base.habits };
}

describe("weekly metrics — boundaries", () => {
  it("parses ISO week keys and lists 7 dates", () => {
    const start = parseWeekKey(WEEK);
    expect(format(start, "yyyy-MM-dd")).toBe(MON);
    const dates = datesInWeekKey(WEEK);
    expect(dates).toHaveLength(7);
    expect(dates[0]).toBe(MON);
    expect(dates[6]).toBe(SAT);
  });

  it("shifts weeks with weekKeyFromDate", () => {
    expect(shiftWeekKey(WEEK, 1)).toBe(weekKeyFromDate(parseISO("2026-12-21")));
    expect(weekKey(parseISO(WED))).toBe(WEEK);
  });
});

describe("weekly metrics — tasks", () => {
  it("excludes future tasks from incomplete commitments", () => {
    const state = stateWith({
      tasks: [
        {
          id: "1",
          date: FRI,
          title: "Future",
          duration: 60,
          startMinute: 540,
          categoryId: "projects",
          done: false,
          priority: "medium",
          recurrence: "none",
          ...TEST_SYNC_META,
        },
        {
          id: "2",
          date: WED,
          title: "Done",
          duration: 30,
          startMinute: 600,
          categoryId: "projects",
          done: true,
          priority: "low",
          recurrence: "none",
          ...TEST_SYNC_META,
        },
        {
          id: "3",
          date: WED,
          title: "Open",
          duration: 45,
          startMinute: 700,
          categoryId: "personal",
          done: false,
          priority: "high",
          recurrence: "none",
          ...TEST_SYNC_META,
        },
      ],
    });
    const m = collectWeeklyMetrics(state, WEEK, WED);
    expect(m.completedTasks).toBe(1);
    expect(m.incompleteTasks).toBe(1);
    expect(m.futureScheduledTasks).toBe(1);
    expect(m.scheduledTasks).toBe(3);
    expect(m.completionPct).toBe(50);
  });

  it("counts overdue only for undone tasks with due before today in week", () => {
    const state = stateWith({
      tasks: [
        {
          id: "o1",
          date: WED,
          title: "Late",
          duration: 30,
          startMinute: 500,
          categoryId: "projects",
          done: false,
          priority: "medium",
          dueDate: "2026-12-15",
          recurrence: "none",
          ...TEST_SYNC_META,
        },
        {
          id: "o2",
          date: WED,
          title: "Ok due",
          duration: 30,
          startMinute: 500,
          categoryId: "projects",
          done: false,
          priority: "medium",
          dueDate: FRI,
          recurrence: "none",
          ...TEST_SYNC_META,
        },
      ],
    });
    const m = collectWeeklyMetrics(state, WEEK, WED);
    expect(m.overdueTasks).toBe(1);
  });

  it("aggregates focus minutes for elapsed commitment tasks", () => {
    const state = stateWith({
      tasks: [
        {
          id: "f1",
          date: WED,
          title: "A",
          duration: 120,
          startMinute: 0,
          categoryId: "projects",
          done: true,
          priority: "medium",
          recurrence: "none",
          ...TEST_SYNC_META,
        },
        {
          id: "f2",
          date: WED,
          title: "B",
          duration: 60,
          startMinute: 0,
          categoryId: "projects",
          done: false,
          priority: "medium",
          recurrence: "none",
          ...TEST_SYNC_META,
        },
      ],
    });
    const m = collectWeeklyMetrics(state, WEEK, WED);
    expect(m.focusMinutesPlanned).toBe(180);
    expect(m.focusMinutesCompleted).toBe(120);
    expect(m.focusHoursCompleted).toBe(2);
  });

  it("sums pomodoros on elapsed days in the week", () => {
    const state = stateWith({
      pomodorosByDate: { [MON]: 2, [WED]: 1, [SAT]: 5 },
    });
    const m = collectWeeklyMetrics(state, WEEK, WED);
    expect(m.pomodoros).toBe(3);
  });

  it("flags insufficient data for sparse weeks", () => {
    const state = stateWith({ tasks: [] });
    const m = collectWeeklyMetrics(state, WEEK, WED);
    expect(m.insufficientData).toBe(true);
    expect(m.productivityScore).toBeGreaterThanOrEqual(0);
  });
});

describe("weekly metrics — habits and categories", () => {
  it("habit consistency uses elapsed days in week only", () => {
    const state = stateWith({
      habits: [
        {
          id: "h1",
          name: "Run",
          icon: "dumbbell",
          completedDates: [MON, WED],
        },
      ],
    });
    const m = collectWeeklyMetrics(state, WEEK, WED);
    expect(m.habitPossible).toBe(3);
    expect(m.habitChecks).toBe(2);
    expect(m.habitConsistencyPct).toBe(67);
  });

  it("category hours match week task dates", () => {
    const state = stateWith({
      tasks: [
        {
          id: "c1",
          date: WED,
          title: "Work",
          duration: 120,
          startMinute: 0,
          categoryId: "projects",
          done: true,
          priority: "medium",
          recurrence: "none",
          ...TEST_SYNC_META,
        },
        {
          id: "c2",
          date: MON,
          title: "Life",
          duration: 60,
          startMinute: 0,
          categoryId: "personal",
          done: true,
          priority: "low",
          recurrence: "none",
          ...TEST_SYNC_META,
        },
      ],
    });
    const m = collectWeeklyMetrics(state, WEEK, WED);
    expect(m.categoryHours.projects).toBe(2);
    expect(m.categoryHours.personal).toBe(1);
  });

  it("detects repeatedly postponed titles", () => {
    const state = stateWith({
      tasks: [
        {
          id: "p1",
          date: MON,
          title: "Report",
          duration: 30,
          startMinute: 0,
          categoryId: "projects",
          done: false,
          priority: "medium",
          recurrence: "none",
          ...TEST_SYNC_META,
        },
        {
          id: "p2",
          date: WED,
          title: "Report",
          duration: 30,
          startMinute: 0,
          categoryId: "projects",
          done: false,
          priority: "medium",
          recurrence: "none",
          ...TEST_SYNC_META,
        },
      ],
    });
    const m = collectWeeklyMetrics(state, WEEK, WED);
    expect(m.postponedTitles).toContain("report");
  });
});

describe("weekly metrics — compare and snapshot", () => {
  it("compares week-over-week deltas", () => {
    const a = collectWeeklyMetrics(stateWith({ tasks: [] }), WEEK, WED);
    const prev = collectWeeklyMetrics(stateWith({ tasks: [] }), shiftWeekKey(WEEK, -1), WED);
    const c = compareWeekMetrics(a, prev);
    expect(c).not.toBeNull();
    expect(c!.productivityScoreDelta).toBe(0);
  });

  it("snapshots metrics for report storage", () => {
    const m = collectWeeklyMetrics(stateWith({ tasks: [] }), WEEK, WED);
    const snap = snapshotMetrics(m);
    expect(snap.weekKey).toBe(WEEK);
    expect((snap as typeof m).datesInWeek).toHaveLength(7);
  });
});

describe("weekly report persistence", () => {
  beforeEach(() => {
    initStore();
    resetToEmpty();
  });

  it("prevents duplicate save without overwrite", () => {
    const report = emptyWeeklyReport(WEEK, Date.now());
    expect(saveWeeklyReport(WEEK, report)).toBe(true);
    expect(hasWeeklyReport(WEEK)).toBe(true);
    const dup = { ...report, overview: "second" };
    expect(saveWeeklyReport(WEEK, dup)).toBe(false);
    expect(getState()!.weeklyReports[WEEK]!.overview).toBe("");
  });

  it("regenerates with allowOverwrite", () => {
    const report = emptyWeeklyReport(WEEK, 1);
    saveWeeklyReport(WEEK, report);
    const next = { ...report, overview: "updated", generatedAt: 2 };
    expect(saveWeeklyReport(WEEK, next, { allowOverwrite: true })).toBe(true);
    expect(getState()!.weeklyReports[WEEK]!.overview).toBe("updated");
  });

  it("deletes saved reports", () => {
    saveWeeklyReport(WEEK, emptyWeeklyReport(WEEK, 1));
    deleteWeeklyReport(WEEK);
    expect(hasWeeklyReport(WEEK)).toBe(false);
  });
});