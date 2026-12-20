import { blocksOverlapOnDate, taskToSchedulable } from "@/lib/lifeos/planner";
import { MINUTES_PER_DAY, shiftDateKey } from "@/lib/lifeos/logic";
import { activeTasks } from "@/lib/lifeos/sync/active-entities";
import type { LifeState, Task } from "@/lib/lifeos/types";

export function schedulableFromTaskFields(
  date: string,
  startMinute: number,
  duration: number,
): { date: string; startMinute: number; duration: number; endDate?: string } {
  const endDate = startMinute + duration > MINUTES_PER_DAY ? shiftDateKey(date, 1) : undefined;
  return { date, startMinute, duration, endDate };
}

/** Returns conflict message if the slot overlaps another task on the same plan date. */
export function findScheduleConflict(
  state: Pick<LifeState, "tasks">,
  planDate: string,
  startMinute: number,
  duration: number,
  excludeTaskId?: string,
): string | null {
  const candidate = schedulableFromTaskFields(planDate, startMinute, duration);
  for (const t of activeTasks(state.tasks)) {
    if (excludeTaskId && t.id === excludeTaskId) continue;
    if (t.date !== planDate && t.endDate !== planDate) continue;
    if (blocksOverlapOnDate(planDate, candidate, taskToSchedulable(t))) {
      return `Overlaps with "${t.title}" (${t.date})`;
    }
  }
  return null;
}

export function taskScheduleSummary(t: Task): string {
  return `"${t.title}" on ${t.date}`;
}