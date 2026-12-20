import { beforeEach, describe, expect, it } from "vitest";
import { mapPayloadToResults } from "@/lib/ai/brain-dump-ai";
import { classifyBrainEntriesSchema, mapEntryToSuggestion } from "@/lib/ai/brain-dump-schema";
import { createEmptyState } from "./empty";
import {
  applyApprovedBrainDump,
  applyBrainDumpBatch,
  captureBrainDump,
  dismissBrainDumpNote,
  updateNote,
} from "./actions";
import { findDuplicateHints } from "./brain-dump-dedupe";
import { normalizeSuggestion } from "./brain-dump-apply";
import { getState, initStore, replaceLifeState, resetToEmpty } from "./store";
import type { LifeState } from "./types";

function stateWithProjects(): LifeState {
  const s = createEmptyState(new Date("2026-12-19"));
  return {
    ...s,
    projects: [{ id: "p1", name: "Launch App", categoryId: "projects", progress: 0, description: "" }],
    tasks: [
      {
        id: "t1",
        date: "2026-12-19",
        startMinute: 600,
        duration: 60,
        categoryId: "projects",
        title: "Write script",
        done: false,
        priority: "medium",
        recurrence: "none",
        createdAt: 1,
        updatedAt: 1,
        deletedAt: null,
        deviceId: null,
      },
    ],
  };
}

describe("Brain dump", () => {
  beforeEach(() => {
    initStore();
    resetToEmpty();
  });

  it("captures multiline as separate entries preserving text", () => {
    const ids = captureBrainDump("First thought\n\nSecond thought");
    expect(ids).toHaveLength(2);
    const notes = getState()!.notes;
    expect(notes.find((n) => n.id === ids[0])!.text).toBe("First thought");
    expect(notes.find((n) => n.id === ids[1])!.text).toBe("Second thought");
    expect(notes[0]!.status).toBe("captured");
  });

  it("maps each classification kind from structured payload", () => {
    const state = stateWithProjects();
    replaceState(state);
    const noteId = "n-test";
    state.notes = [{ id: noteId, text: "raw", createdAt: 1, status: "captured" }];
    const payload = classifyBrainEntriesSchema.parse({
      entries: [
        {
          noteId,
          kind: "task",
          title: "Deep work",
          description: "desc",
          categoryId: "projects",
          duration: 60,
          startMinute: 540,
        },
      ],
    });
    const result = mapPayloadToResults(state, [noteId], payload);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.results[0]!.suggestion.kind).toBe("task");
  });

  it("rejects invalid structured responses via zod", () => {
    const bad = classifyBrainEntriesSchema.safeParse({ entries: [{ noteId: "x", kind: "bogus", title: "" }] });
    expect(bad.success).toBe(false);
  });

  it("normalizes invalid categoryId to known id", () => {
    const state = createEmptyState(new Date());
    const s = normalizeSuggestion(state, {
      kind: "idea",
      title: "T",
      description: "",
      categoryId: "not-a-real-cat",
    });
    expect(s.categoryId).toBe("other");
  });

  it("strips invalid projectId", () => {
    const state = stateWithProjects();
    const s = mapEntryToSuggestion(state, {
      noteId: "n",
      kind: "task",
      title: "T",
      description: "",
      projectId: "missing",
      uncertain: false,
    });
    expect(s.projectId).toBeUndefined();
  });

  it("detects duplicate tasks", () => {
    const state = stateWithProjects();
    const hints = findDuplicateHints(
      { kind: "task", title: "Write script", description: "" },
      state.tasks,
      state.projects,
      state.notes,
    );
    expect(hints.length).toBeGreaterThan(0);
  });

  it("applies task, project, habit, and journal kinds", () => {
    replaceState(stateWithProjects());
    const base = getState()!;
    const nTask = "n1";
    const nProj = "n2";
    const nHabit = "n3";
    const nJournal = "n4";
    base.notes = [
      { id: nTask, text: "do work", createdAt: 1, status: "ready" },
      { id: nProj, text: "new venture", createdAt: 2, status: "ready" },
      { id: nHabit, text: "daily guitar", createdAt: 3, status: "ready" },
      { id: nJournal, text: "felt good today", createdAt: 4, status: "ready" },
    ];
    replaceState({ ...base });

    expect(
      applyApprovedBrainDump(nTask, {
        kind: "task",
        title: "Ship feature",
        description: "",
        categoryId: "projects",
        duration: 45,
        startMinute: 600,
      }).ok,
    ).toBe(true);

    expect(
      applyApprovedBrainDump(nProj, {
        kind: "project",
        title: "Side SaaS",
        description: "MVP next month",
        categoryId: "projects",
      }).ok,
    ).toBe(true);

    const beforeHabits = getState()!.habits.length;
    expect(
      applyApprovedBrainDump(nHabit, { kind: "habit", title: "Guitar practice", description: "", categoryId: "music" }).ok,
    ).toBe(true);
    expect(getState()!.habits.length).toBe(beforeHabits + 1);

    expect(
      applyApprovedBrainDump(nJournal, { kind: "journal", title: "Reflection", description: "Good day", categoryId: "personal" }).ok,
    ).toBe(true);
    const journalNote = getState()!.notes.find((n) => n.id === nJournal);
    expect(journalNote?.text).toBe("felt good today");
    expect(journalNote?.status).toBe("saved");
    expect(journalNote?.kind).toBe("journal");
  });

  it("supports partial approval in batch", () => {
    replaceState(stateWithProjects());
    const id = captureBrainDump("task one")[0]!;
    updateNote(id, {
      status: "ready",
      suggestion: { kind: "task", title: "A", description: "", categoryId: "projects", duration: 30, startMinute: 480 },
    });
    const { succeeded, failed } = applyBrainDumpBatch([
      { noteId: id, suggestion: getState()!.notes.find((n) => n.id === id)!.suggestion! },
      {
        noteId: "ghost-id",
        suggestion: { kind: "task", title: "B", description: "", categoryId: "projects", duration: 30, startMinute: 500 },
      },
    ]);
    expect(succeeded).toHaveLength(1);
    expect(failed).toHaveLength(1);
    expect(failed[0]?.error).toMatch(/not found/i);
  });

  it("dismisses rejected suggestions without creating records", () => {
    const id = captureBrainDump("maybe later")[0]!;
    dismissBrainDumpNote(id);
    expect(getState()!.notes.find((n) => n.id === id)?.status).toBe("dismissed");
    expect(getState()!.tasks).toHaveLength(0);
  });

  it("returns not ok when persistence preconditions fail", () => {
    const result = applyApprovedBrainDump("missing", { kind: "task", title: "x", description: "", categoryId: "other", duration: 60, startMinute: 0 });
    expect(result.ok).toBe(false);
  });

  it("fails incomplete model payload", () => {
    const state = stateWithProjects();
    const noteId = "only";
    const payload = classifyBrainEntriesSchema.parse({
      entries: [{ noteId, kind: "idea", title: "X", description: "" }],
    });
    const result = mapPayloadToResults(state, [noteId, "other-missing"], payload);
    expect(result.ok).toBe(false);
  });
});

function replaceState(s: LifeState) {
  replaceLifeState(s);
}