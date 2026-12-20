import { beforeEach, describe, expect, it } from "vitest";
import { addTask, deleteTask } from "./actions";
import { createEmptyState } from "./empty";
import {
  finalizeLifeStateV3,
  isLifeStateV3,
  migrateV2ToV3,
  normalizeToLifeStateV3,
} from "./migrate";
import { initStore, replaceLifeState, resetToEmpty, getState } from "./store";
import { TEST_SYNC_META } from "./test-sync-meta";
import type { LifeStateV2 } from "./types";
import { resetDeviceIdCacheForTests, getDeviceId } from "./sync/device-id";
import { isTombstoned } from "./sync/active-entities";
import { createMemorySyncAdapter } from "./sync/memory-adapter";
import {
  enqueueOutbox,
  flushOutbox,
  pendingOutboxCount,
  readOutbox,
  setSyncStorageAdapterForTests,
} from "./sync/outbox";
import { nextClientSequence, resetClientSequenceForTests } from "./sync/record-mutation";
import { CLIENT_SEQUENCE_STORAGE_KEY } from "./sync/types";
import type { OutboxEntry } from "./sync/types";

describe("v2 → v3 migration", () => {
  it("adds sync metadata without overwriting note createdAt", () => {
    const v2: LifeStateV2 = {
      version: 2,
      workspaceMode: "own",
      categories: [],
      schedulePrefs: { focusStartHour: 6, focusEndHour: 23 },
      tasks: [
        {
          id: "t1",
          date: "2026-12-19",
          startMinute: 600,
          duration: 60,
          categoryId: "projects",
          title: "Legacy",
          done: false,
          priority: "medium",
          recurrence: "none",
        } as LifeStateV2["tasks"][number],
      ],
      habits: [],
      projects: [],
      cards: [],
      notes: [{ id: "n1", text: "x", createdAt: 1_600_000_000_000 } as LifeStateV2["notes"][number]],
      focusByDate: {},
      reviews: {},
      weeklyReports: {},
      pomodoro: { mode: "focus", endsAt: null, remaining: 1500 },
      pomodorosByDate: {},
      sidebarCollapsed: false,
      onboardingCompleted: true,
    };
    const v3 = migrateV2ToV3(v2, { migrationAt: 1_700_000_100_000 });
    expect(v3.version).toBe(3);
    expect(v3.tasks[0]!.createdAt).toBe(1_700_000_100_000);
    expect(v3.notes[0]!.createdAt).toBe(1_600_000_000_000);
    expect(v3.syncFoundation.migratedAt).toBe(1_700_000_100_000);
  });

  it("is idempotent when finalizing v3", () => {
    const base = normalizeToLifeStateV3(createEmptyState(new Date()));
    const again = finalizeLifeStateV3(base);
    expect(again.tasks).toEqual(base.tasks);
    expect(isLifeStateV3(again)).toBe(true);
  });
});

describe("client sequence floor", () => {
  beforeEach(() => {
    resetClientSequenceForTests(0);
    localStorage.clear();
  });

  it("raises sequence from localStorage across reloads", () => {
    localStorage.setItem(CLIENT_SEQUENCE_STORAGE_KEY, "42");
    resetClientSequenceForTests(0);
    expect(nextClientSequence()).toBe(43);
  });
});

describe("device identity", () => {
  beforeEach(() => {
    resetDeviceIdCacheForTests();
    localStorage.clear();
  });

  it("persists a stable device id", () => {
    const a = getDeviceId();
    resetDeviceIdCacheForTests();
    const b = getDeviceId();
    expect(a).toBe(b);
  });
});

describe("outbox and IndexedDB adapter (memory)", () => {
  beforeEach(() => {
    resetClientSequenceForTests(0);
    setSyncStorageAdapterForTests(createMemorySyncAdapter());
  });

  it("re-queues batch when persist fails", async () => {
    const failing: ReturnType<typeof createMemorySyncAdapter> = {
      kind: "memory",
      async open() {
        return true;
      },
      async putOutboxEntries() {},
      async persistOutboxBatch() {
        throw new Error("disk full");
      },
      async listOutbox() {
        return [];
      },
      async clearOutboxIds() {},
      async getMeta() {
        return { lastClientSequence: 0 };
      },
      async setMeta() {},
    };
    setSyncStorageAdapterForTests(failing);
    enqueueOutbox({
      id: "op-fail",
      idempotencyKey: "task:t-fail:create:1",
      entityKind: "task",
      entityId: "t-fail",
      operation: "create",
      deviceId: "dev",
      clientSequence: 1,
      recordedAt: 1,
      payload: {},
    });
    expect(pendingOutboxCount()).toBe(1);
    const r = await flushOutbox();
    expect(r.ok).toBe(false);
    expect(pendingOutboxCount()).toBe(1);
  });

  it("flushes queued mutations with idempotency keys", async () => {
    const entry: OutboxEntry = {
      id: "op-1",
      idempotencyKey: "task:t1:create:100",
      entityKind: "task",
      entityId: "t1",
      operation: "create",
      deviceId: "dev-test",
      clientSequence: 1,
      recordedAt: 100,
      payload: {},
    };
    enqueueOutbox(entry);
    expect(pendingOutboxCount()).toBe(1);
    const flush = await flushOutbox();
    expect(flush.ok).toBe(true);
    const rows = await readOutbox();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.idempotencyKey).toBe("task:t1:create:100");
  });
});

describe("actions + tombstones + export", () => {
  beforeEach(() => {
    initStore();
    resetToEmpty();
    resetClientSequenceForTests(0);
    setSyncStorageAdapterForTests(createMemorySyncAdapter());
  });

  it("soft-deletes tasks and keeps export valid", () => {
    const id = addTask({
      date: "2026-12-19",
      startMinute: 600,
      title: "Remove",
      duration: 30,
      categoryId: "projects",
    });
    deleteTask(id);
    const row = getState()!.tasks.find((t) => t.id === id)!;
    expect(isTombstoned(row)).toBe(true);
    const exported = normalizeToLifeStateV3(getState());
    expect(isLifeStateV3(exported)).toBe(true);
  });

  it("import normalizes legacy v2 export to v3", () => {
    const v2: LifeStateV2 = {
      version: 2,
      workspaceMode: "own",
      categories: createEmptyState(new Date()).categories,
      schedulePrefs: { focusStartHour: 6, focusEndHour: 23 },
      tasks: [],
      habits: [],
      projects: [],
      cards: [],
      notes: [],
      focusByDate: {},
      reviews: {},
      weeklyReports: {},
      pomodoro: { mode: "focus", endsAt: null, remaining: 1500 },
      pomodorosByDate: {},
      sidebarCollapsed: false,
      onboardingCompleted: false,
    };
    replaceLifeState(v2);
    expect(getState()!.version).toBe(3);
  });
});