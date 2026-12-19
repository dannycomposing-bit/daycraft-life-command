import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addProject, addTask } from "@/lib/lifeos/actions";
import { toDateKey } from "@/lib/lifeos/logic";
import { getState, initStore, resetToEmpty } from "@/lib/lifeos/store";
import { executeReadTool, executeWriteTool, validateToolArgs } from "./execute";

describe("Life OS agent tools", () => {
  const today = toDateKey(new Date());

  beforeEach(() => {
    initStore();
    resetToEmpty();
  });

  it("reads projects from the store", () => {
    addProject({ name: "Test Project", category: "dev", description: "d" });
    const result = executeReadTool("get_projects", "{}");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toHaveLength(1);
      expect((result.data as { name: string }[])[0]!.name).toBe("Test Project");
    }
  });

  it("reads today's tasks", () => {
    addTask({ date: today, hour: 9, title: "Focus work", duration: 60, category: "dev" });
    const result = executeReadTool("get_tasks", JSON.stringify({ date: today }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      const tasks = result.data as { title: string }[];
      expect(tasks).toHaveLength(1);
      expect(tasks[0]!.title).toBe("Focus work");
    }
  });

  it("creates a task after validation (write path)", () => {
    const args = JSON.stringify({
      date: today,
      hour: 10,
      title: "AI block",
      duration: 45,
      category: "skill",
    });
    expect(validateToolArgs("create_task", args)).toBeNull();
    const result = executeWriteTool("create_task", args);
    expect(result.ok).toBe(true);
    const tasks = getState()?.tasks ?? [];
    expect(tasks.some((t) => t.title === "AI block")).toBe(true);
  });

  it("updates an existing task", () => {
    const id = addTask({ date: today, hour: 11, title: "Old", duration: 30, category: "health" });
    const result = executeWriteTool(
      "update_task",
      JSON.stringify({ id, title: "New title", duration: 60 }),
    );
    expect(result.ok).toBe(true);
    expect(getState()?.tasks.find((t) => t.id === id)?.title).toBe("New title");
  });

  it("completes a task", () => {
    const id = addTask({ date: today, hour: 12, title: "Done me", duration: 30, category: "dev" });
    const result = executeWriteTool("complete_task", JSON.stringify({ id }));
    expect(result.ok).toBe(true);
    expect(getState()?.tasks.find((t) => t.id === id)?.done).toBe(true);
  });

  it("rejects invalid arguments", () => {
    const bad = validateToolArgs("create_task", JSON.stringify({ date: today, hour: 99, title: "", category: "dev" }));
    expect(bad?.ok).toBe(false);
    if (bad && !bad.ok) expect(bad.code).toBe("validation_error");
  });

  it("returns not_found when completing unknown task", () => {
    const result = executeWriteTool("complete_task", JSON.stringify({ id: "missing" }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("not_found");
  });
});