import { describe, expect, it } from "vitest";
import {
  deleteTaskSchema,
  queryTasksSchema,
  rescheduleTaskSchema,
  scheduleTasksSchema,
} from "../tools/schemas";

describe("NL command Zod schemas", () => {
  it("query_tasks accepts overdue filter", () => {
    expect(queryTasksSchema.safeParse({ overdue: true }).success).toBe(true);
  });

  it("delete_task requires id or taskQuery", () => {
    expect(deleteTaskSchema.safeParse({ id: "x" }).success).toBe(true);
    expect(deleteTaskSchema.safeParse({}).success).toBe(false);
  });

  it("reschedule_task requires new time", () => {
    expect(rescheduleTaskSchema.safeParse({ id: "a", hour: 17 }).success).toBe(true);
    expect(rescheduleTaskSchema.safeParse({ taskQuery: "meet", hour: 17 }).success).toBe(true);
    expect(rescheduleTaskSchema.safeParse({ id: "a" }).success).toBe(false);
  });

  it("schedule_tasks caps batch size", () => {
    const tasks = Array.from({ length: 22 }, (_, i) => ({
      date: "2026-12-20",
      hour: 8,
      title: `T${i}`,
      duration: 30,
    }));
    expect(scheduleTasksSchema.safeParse({ tasks }).success).toBe(false);
    expect(scheduleTasksSchema.safeParse({ tasks: tasks.slice(0, 2) }).success).toBe(true);
  });
});