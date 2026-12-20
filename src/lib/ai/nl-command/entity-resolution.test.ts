import { describe, expect, it } from "vitest";
import { createEmptyState } from "@/lib/lifeos/empty";
import { TEST_SYNC_META } from "@/lib/lifeos/test-sync-meta";
import { resolveProject, resolveTask } from "./entity-resolution";

describe("entity resolution", () => {
  const state = createEmptyState(new Date("2026-12-19"));
  state.tasks = [
    {
      id: "a",
      date: "2026-12-19",
      startMinute: 600,
      duration: 60,
      categoryId: "projects",
      title: "Design review",
      done: false,
      priority: "medium",
      recurrence: "none",
      ...TEST_SYNC_META,
    },
    {
      id: "b",
      date: "2026-12-19",
      startMinute: 700,
      duration: 30,
      categoryId: "projects",
      title: "Design task",
      done: false,
      priority: "low",
      recurrence: "none",
      ...TEST_SYNC_META,
    },
  ];
  state.projects = [
    { id: "p1", name: "Music album", categoryId: "skill", progress: 10, description: "", ...TEST_SYNC_META },
    { id: "p2", name: "Music video", categoryId: "skill", progress: 0, description: "", ...TEST_SYNC_META },
  ];

  it("resolves exact task title", () => {
    const r = resolveTask(state, { taskQuery: "Design review" });
    expect(r.status).toBe("resolved");
    if (r.status === "resolved") expect(r.entity.id).toBe("a");
  });

  it("returns ambiguous when multiple tasks match", () => {
    const r = resolveTask(state, { taskQuery: "design" });
    expect(r.status).toBe("ambiguous");
    if (r.status === "ambiguous") expect(r.candidates.length).toBeGreaterThan(1);
  });

  it("resolves project by query", () => {
    const r = resolveProject(state, { projectQuery: "Music album" });
    expect(r.status).toBe("resolved");
    if (r.status === "resolved") expect(r.entity.id).toBe("p1");
  });
});