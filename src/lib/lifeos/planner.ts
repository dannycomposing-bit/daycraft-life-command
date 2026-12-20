import { clampStartMinute, MINUTES_PER_DAY, shiftDateKey } from "./logic";
import { activeTasks } from "./sync/active-entities";
import type { NewTaskInput, Task, TaskPriority } from "./types";

export type DayPlannerMode =
  | "full_day"
  | "remaining"
  | "optimize"
  | "reschedule_unfinished"
  | "lighter"
  | "intensive";

export interface PlannerBlock {
  clientId: string;
  title: string;
  startMinute: number;
  duration: number;
  categoryId: string;
  priority: TaskPriority;
  sourceTaskId?: string;
  notes?: string;
}

export interface PlanConflict {
  blockId: string;
  kind: "existing" | "proposal" | "duplicate";
  message: string;
  otherId?: string;
}

export interface PlannerValidation {
  ok: boolean;
  conflicts: PlanConflict[];
  message?: string;
}

export interface TimeSegment {
  start: number;
  end: number;
}

export type Schedulable = {
  date: string;
  startMinute: number;
  duration: number;
  endDate?: string;
};

/** Minute ranges occupied on a calendar date (local midnight to midnight). */
export function segmentsOnPlanDate(planDate: string, block: Schedulable): TimeSegment[] {
  const endAbs = block.startMinute + block.duration;
  const out: TimeSegment[] = [];

  if (block.date === planDate) {
    if (endAbs <= MINUTES_PER_DAY) out.push({ start: block.startMinute, end: endAbs });
    else out.push({ start: block.startMinute, end: MINUTES_PER_DAY });
  }

  if (block.endDate === planDate && block.date !== planDate) {
    const spill = endAbs - MINUTES_PER_DAY;
    if (spill > 0) out.push({ start: 0, end: spill });
  }

  return out;
}

function segmentsOverlap(a: TimeSegment, b: TimeSegment): boolean {
  return a.start < b.end && b.start < a.end;
}

export function blocksOverlapOnDate(planDate: string, a: Schedulable, b: Schedulable): boolean {
  const sa = segmentsOnPlanDate(planDate, a);
  const sb = segmentsOnPlanDate(planDate, b);
  for (const x of sa) {
    for (const y of sb) {
      if (segmentsOverlap(x, y)) return true;
    }
  }
  return false;
}

function normalizeTitle(t: string): string {
  return t.trim().toLowerCase().replace(/\s+/g, " ");
}

export function taskToSchedulable(t: Task): Schedulable {
  return { date: t.date, startMinute: t.startMinute, duration: t.duration, endDate: t.endDate };
}

export function blockToSchedulable(planDate: string, b: PlannerBlock): Schedulable {
  let endDate: string | undefined;
  if (b.startMinute + b.duration > MINUTES_PER_DAY) endDate = shiftDateKey(planDate, 1);
  return { date: planDate, startMinute: b.startMinute, duration: b.duration, endDate };
}

export function plannerBlockToNewTask(planDate: string, b: PlannerBlock): NewTaskInput {
  return {
    date: planDate,
    title: b.title,
    startMinute: b.startMinute,
    duration: b.duration,
    categoryId: b.categoryId,
    priority: b.priority,
    notes: b.notes,
    endDate: b.startMinute + b.duration > MINUTES_PER_DAY ? shiftDateKey(planDate, 1) : undefined,
  };
}

export function validatePlannerBlocks(
  planDate: string,
  existingTasks: readonly Task[],
  proposals: readonly PlannerBlock[],
): PlannerValidation {
  const conflicts: PlanConflict[] = [];
  const updatedIds = new Set(proposals.map((p) => p.sourceTaskId).filter(Boolean));

  const lockedExisting = activeTasks(existingTasks).filter(
    (t) => (t.date === planDate || t.endDate === planDate) && !updatedIds.has(t.id),
  );

  const schedulables: { id: string; s: Schedulable; isProposal: boolean }[] = [
    ...lockedExisting.map((t) => ({ id: t.id, s: taskToSchedulable(t), isProposal: false })),
    ...proposals.map((p) => ({ id: p.clientId, s: blockToSchedulable(planDate, p), isProposal: true })),
  ];

  for (let i = 0; i < schedulables.length; i++) {
    for (let j = i + 1; j < schedulables.length; j++) {
      const a = schedulables[i]!;
      const b = schedulables[j]!;
      if (!blocksOverlapOnDate(planDate, a.s, b.s)) continue;
      if (a.isProposal) {
        conflicts.push({
          blockId: a.id,
          kind: b.isProposal ? "proposal" : "existing",
          message: b.isProposal ? "Overlaps with another proposed block" : "Overlaps with existing commitment",
          otherId: b.id,
        });
      }
      if (b.isProposal) {
        conflicts.push({
          blockId: b.id,
          kind: a.isProposal ? "proposal" : "existing",
          message: a.isProposal ? "Overlaps with another proposed block" : "Overlaps with existing commitment",
          otherId: a.id,
        });
      }
    }
  }

  for (const p of proposals) {
    if (p.sourceTaskId && !activeTasks(existingTasks).some((t) => t.id === p.sourceTaskId)) {
      conflicts.push({ blockId: p.clientId, kind: "proposal", message: "Source task no longer exists" });
    }
    if (!p.sourceTaskId) {
      const dupExisting = activeTasks(existingTasks).find(
        (t) =>
          t.date === planDate &&
          normalizeTitle(t.title) === normalizeTitle(p.title) &&
          t.startMinute === p.startMinute,
      );
      if (dupExisting) {
        conflicts.push({
          blockId: p.clientId,
          kind: "duplicate",
          message: `Duplicate of existing block "${dupExisting.title}"`,
          otherId: dupExisting.id,
        });
      }
    }
  }

  const seen = new Set<string>();
  const unique = conflicts.filter((c) => {
    const k = `${c.blockId}:${c.kind}:${c.otherId ?? ""}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  if (unique.length > 0) {
    return { ok: false, conflicts: unique, message: "Plan has scheduling conflicts" };
  }
  return { ok: true, conflicts: [] };
}

export function formatEndTime(startMinute: number, duration: number): { endMinute: number; crossesMidnight: boolean } {
  const end = startMinute + duration;
  return {
    endMinute: end > MINUTES_PER_DAY ? end - MINUTES_PER_DAY : end,
    crossesMidnight: end > MINUTES_PER_DAY,
  };
}

export function availableMinutesInWindow(
  planDate: string,
  existingTasks: readonly Task[],
  windowStart: number,
  windowEnd: number,
): number {
  const busy: TimeSegment[] = [];
  for (const t of activeTasks(existingTasks)) {
    if (t.date !== planDate && t.endDate !== planDate) continue;
    for (const seg of segmentsOnPlanDate(planDate, taskToSchedulable(t))) busy.push(seg);
  }
  busy.sort((a, b) => a.start - b.start);
  let free = 0;
  let cursor = windowStart;
  for (const seg of busy) {
    if (seg.end <= windowStart) continue;
    if (seg.start >= windowEnd) break;
    if (seg.start > cursor) free += Math.min(seg.start, windowEnd) - cursor;
    cursor = Math.max(cursor, seg.end);
  }
  if (cursor < windowEnd) free += windowEnd - cursor;
  return Math.max(0, free);
}

export function sanitizePlannerBlock(b: Omit<PlannerBlock, "clientId"> & { clientId?: string }): PlannerBlock {
  return {
    clientId: b.clientId ?? `pb-${Math.random().toString(36).slice(2, 9)}`,
    title: b.title.trim(),
    startMinute: clampStartMinute(b.startMinute),
    duration: Math.min(480, Math.max(15, Math.round(b.duration))),
    categoryId: b.categoryId,
    priority: b.priority ?? "medium",
    sourceTaskId: b.sourceTaskId,
    notes: b.notes,
  };
}

/** Conflicts for a single edited block (preview UI). */
export function conflictsForBlock(
  planDate: string,
  existingTasks: readonly Task[],
  allProposals: readonly PlannerBlock[],
  blockId: string,
): PlanConflict[] {
  const block = allProposals.find((b) => b.clientId === blockId);
  if (!block) return [];
  const rest = allProposals.filter((b) => b.clientId !== blockId);
  return validatePlannerBlocks(planDate, existingTasks, [block, ...rest]).conflicts.filter((c) => c.blockId === blockId);
}