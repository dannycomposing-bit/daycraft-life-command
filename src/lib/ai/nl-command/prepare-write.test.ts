import { beforeEach, describe, expect, it } from "vitest";
import { addTask } from "@/lib/lifeos/actions";
import { initStore, resetToEmpty } from "@/lib/lifeos/store";
import { toDateKey } from "@/lib/lifeos/logic";
import { prepareWriteTool } from "./prepare-write";
import { requiresWriteConfirmation, commandRiskForTool } from "./risk";

describe("NL command prepare-write", () => {
  const today = toDateKey(new Date());

  beforeEach(() => {
    initStore();
    resetToEmpty();
  });

  it("classifies delete as high-risk confirmation", () => {
    expect(commandRiskForTool("delete_task")).toBe("delete");
    expect(requiresWriteConfirmation("query_tasks")).toBe(false);
    expect(requiresWriteConfirmation("delete_task")).toBe(true);
  });

  it("rejects schedule conflicts before confirmation", () => {
    addTask({ date: today, startMinute: 10 * 60, title: "Busy", duration: 60, categoryId: "projects" });
    const args = JSON.stringify({
      date: today,
      hour: 10,
      minute: 30,
      title: "Overlap",
      duration: 60,
    });
    const r = prepareWriteTool("create_task", args);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.result.code).toBe("schedule_conflict");
  });

  it("resolves taskQuery to id for complete_task", () => {
    const id = addTask({ date: today, startMinute: 11 * 60, title: "Unique title xyz", duration: 30, categoryId: "health" });
    const r = prepareWriteTool("complete_task", JSON.stringify({ taskQuery: "Unique title" }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      const parsed = JSON.parse(r.prepared.argsJson) as { id: string };
      expect(parsed.id).toBe(id);
    }
  });

  it("returns ambiguous_entity for unclear task reference", () => {
    addTask({ date: today, startMinute: 9 * 60, title: "Meet A", duration: 30, categoryId: "projects" });
    addTask({ date: today, startMinute: 10 * 60, title: "Meet B", duration: 30, categoryId: "projects" });
    const r = prepareWriteTool("complete_task", JSON.stringify({ taskQuery: "Meet" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.result.code).toBe("ambiguous_entity");
  });
});