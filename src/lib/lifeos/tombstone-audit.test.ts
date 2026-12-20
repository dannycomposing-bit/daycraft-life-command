import { describe, expect, it } from "vitest";
import { buildBrainDumpContext } from "@/lib/ai/brain-dump-context";
import { buildLifeContext } from "@/lib/ai/life-context";
import { buildPlannerContext } from "@/lib/ai/planner-context";
import { resolveTask } from "@/lib/ai/nl-command/entity-resolution";
import { createEmptyState } from "./empty";
import { TEST_SYNC_META } from "./test-sync-meta";
import type { Task } from "./types";

function deletedTask(partial: Partial<Task> & Pick<Task, "id" | "title">): Task {
  const now = 1_700_000_000_000;
  return {
    date: "2026-12-19",
    startMinute: 600,
    duration: 60,
    categoryId: "projects",
    done: false,
    priority: "medium",
    recurrence: "none",
    createdAt: now,
    updatedAt: now,
    deletedAt: now,
    deviceId: "test",
    ...partial,
  };
}

describe("tombstone visibility audit", () => {
  const base = createEmptyState(new Date("2026-12-19T12:00:00"));
  const tomb = deletedTask({ id: "gone", title: "Deleted block" });
  const active: Task = {
    ...tomb,
    id: "live",
    title: "Live block",
    deletedAt: null,
  };
  base.tasks = [tomb, active];

  it("excludes tombstoned tasks from life AI context schedule", () => {
    const ctx = JSON.parse(buildLifeContext(base, new Date("2026-12-19T12:00:00"))) as {
      scheduleToday: { id: string }[];
    };
    expect(ctx.scheduleToday.map((t) => t.id)).toEqual(["live"]);
  });

  it("excludes tombstoned tasks from planner locked schedule", () => {
    const ctx = JSON.parse(buildPlannerContext(base, "2026-12-19", "full_day", 720)) as {
      lockedSchedule: { id: string }[];
    };
    expect(ctx.lockedSchedule.map((t) => t.id)).toEqual(["live"]);
  });

  it("resolves by id only for active tasks", () => {
    expect(resolveTask(base, { id: "gone" }).status).toBe("not_found");
    expect(resolveTask(base, { id: "live" }).status).toBe("resolved");
  });

  it("omits tombstoned notes from brain dump analyze context", () => {
    const state = { ...base, notes: [{ id: "n1", text: "x", status: "captured" as const, ...TEST_SYNC_META, deletedAt: Date.now() }] };
    const ctx = JSON.parse(buildBrainDumpContext(state, new Date(), ["n1"]));
    expect(ctx.entries).toHaveLength(0);
  });
});