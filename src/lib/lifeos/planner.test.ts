import { beforeEach, describe, expect, it } from "vitest";
import { applyPlannerPlan, addTask } from "./actions";
import { initStore, resetToEmpty, getState } from "./store";
import {
  availableMinutesInWindow,
  blockToSchedulable,
  blocksOverlapOnDate,
  sanitizePlannerBlock,
  validatePlannerBlocks,
  type PlannerBlock,
} from "./planner";
import type { Task } from "./types";

const DATE = "2026-12-19";

function block(partial: Partial<PlannerBlock> & Pick<PlannerBlock, "title" | "startMinute" | "duration">): PlannerBlock {
  return sanitizePlannerBlock({
    clientId: partial.clientId ?? `c-${Math.random().toString(36).slice(2, 6)}`,
    categoryId: partial.categoryId ?? "projects",
    priority: partial.priority ?? "medium",
    ...partial,
  });
}

describe("Day planner validation", () => {
  beforeEach(() => {
    initStore();
    resetToEmpty();
  });

  it("allows non-overlapping full-day proposals", () => {
    const existing: Task[] = [];
    const proposals = [
      block({ title: "Morning", startMinute: 7 * 60, duration: 60 }),
      block({ title: "Deep work", startMinute: 9 * 60, duration: 120 }),
    ];
    expect(validatePlannerBlocks(DATE, existing, proposals).ok).toBe(true);
  });

  it("detects overlap with existing commitment", () => {
    addTask({ date: DATE, startMinute: 9 * 60, title: "Meeting", duration: 60, categoryId: "personal" });
    const tasks = getState()!.tasks;
    const proposals = [block({ title: "New", startMinute: 9 * 60 + 30, duration: 60 })];
    const v = validatePlannerBlocks(DATE, tasks, proposals);
    expect(v.ok).toBe(false);
    expect(v.conflicts.some((c) => c.kind === "existing")).toBe(true);
  });

  it("detects overlap between proposals", () => {
    const proposals = [
      block({ title: "A", startMinute: 10 * 60, duration: 90 }),
      block({ title: "B", startMinute: 10 * 60 + 60, duration: 60 }),
    ];
    expect(validatePlannerBlocks(DATE, [], proposals).ok).toBe(false);
  });

  it("allows reschedule update that clears overlap when replacing source", () => {
    const id = addTask({ date: DATE, startMinute: 10 * 60, title: "Move me", duration: 60, categoryId: "projects" });
    const tasks = getState()!.tasks;
    const proposals = [
      block({ title: "Move me", startMinute: 14 * 60, duration: 60, sourceTaskId: id }),
    ];
    expect(validatePlannerBlocks(DATE, tasks, proposals).ok).toBe(true);
  });

  it("detects duplicate new block at same time and title", () => {
    addTask({ date: DATE, startMinute: 8 * 60, title: "Focus", duration: 45, categoryId: "projects" });
    const proposals = [block({ title: "Focus", startMinute: 8 * 60, duration: 45 })];
    const v = validatePlannerBlocks(DATE, getState()!.tasks, proposals);
    expect(v.ok).toBe(false);
    expect(v.conflicts.some((c) => c.kind === "duplicate")).toBe(true);
  });

  it("handles cross-midnight block segment on start day", () => {
    const a = blockToSchedulable(DATE, block({ title: "Late", startMinute: 23 * 60, duration: 120 }));
    const b = blockToSchedulable(DATE, block({ title: "Before", startMinute: 22 * 60, duration: 60 }));
    expect(blocksOverlapOnDate(DATE, a, b)).toBe(false);
    const c = blockToSchedulable(DATE, block({ title: "Overlap", startMinute: 23 * 60 + 30, duration: 60 }));
    expect(blocksOverlapOnDate(DATE, a, c)).toBe(true);
  });

  it("computes free minutes in window", () => {
    addTask({ date: DATE, startMinute: 9 * 60, title: "Busy", duration: 120, categoryId: "projects" });
    const free = availableMinutesInWindow(DATE, getState()!.tasks, 8 * 60, 22 * 60);
    expect(free).toBe(14 * 60 - 120);
  });

  it("rejects batch apply on conflict", () => {
    addTask({ date: DATE, startMinute: 12 * 60, title: "Lunch", duration: 60, categoryId: "health" });
    const result = applyPlannerPlan(DATE, [block({ title: "Call", startMinute: 12 * 60 + 15, duration: 30 })]);
    expect(result.ok).toBe(false);
    expect(getState()!.tasks).toHaveLength(1);
  });

  it("applies valid batch without removing existing", () => {
    addTask({ date: DATE, startMinute: 8 * 60, title: "Keep", duration: 60, categoryId: "projects" });
    const result = applyPlannerPlan(DATE, [block({ title: "Add", startMinute: 10 * 60, duration: 45 })]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.createdIds).toHaveLength(1);
      expect(getState()!.tasks).toHaveLength(2);
    }
  });

  it("applies reschedule updates in place", () => {
    const id = addTask({ date: DATE, startMinute: 9 * 60, title: "Task", duration: 60, categoryId: "projects" });
    const result = applyPlannerPlan(DATE, [
      block({ title: "Task", startMinute: 15 * 60, duration: 45, sourceTaskId: id }),
    ]);
    expect(result.ok).toBe(true);
    const t = getState()!.tasks.find((x) => x.id === id);
    expect(t?.startMinute).toBe(15 * 60);
    expect(t?.duration).toBe(45);
  });

  it("sets endDate when applying cross-midnight block", () => {
    const result = applyPlannerPlan(DATE, [block({ title: "Night owl", startMinute: 23 * 60, duration: 90 })]);
    expect(result.ok).toBe(true);
    const t = getState()!.tasks.find((x) => x.title === "Night owl");
    expect(t?.endDate).toBe("2026-12-20");
  });

  it("preview edit re-validates after time change", () => {
    const proposals = [
      block({ clientId: "p1", title: "A", startMinute: 9 * 60, duration: 60 }),
      block({ clientId: "p2", title: "B", startMinute: 11 * 60, duration: 60 }),
    ];
    expect(validatePlannerBlocks(DATE, [], proposals).ok).toBe(true);
    const edited = proposals.map((b) => (b.clientId === "p2" ? { ...b, startMinute: 9 * 60 + 30 } : b));
    expect(validatePlannerBlocks(DATE, [], edited).ok).toBe(false);
  });
});