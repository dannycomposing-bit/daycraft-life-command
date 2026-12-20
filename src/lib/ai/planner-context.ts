import { formatMinute } from "@/lib/lifeos/logic";
import { availableMinutesInWindow } from "@/lib/lifeos/planner";
import type { DayPlannerMode } from "@/lib/lifeos/planner";
import {
  activeCards,
  activeHabits,
  activeProjects,
  activeTasks,
} from "@/lib/lifeos/sync/active-entities";
import type { LifeState } from "@/lib/lifeos/types";
import { getCategoryStyle } from "@/lib/lifeos/category-ui";

export function plannerModeInstructions(mode: DayPlannerMode, nowMinute: number): string {
  switch (mode) {
    case "full_day":
      return "Plan the entire calendar day 00:00–23:59. Include sleep/wind-down if the user runs late nights. Add 5–15 minute breaks between deep work blocks.";
    case "remaining":
      return `Plan only from ${formatMinute(nowMinute)} until 23:59. Do not move or duplicate blocks before this time unless reschedule mode.`;
    case "optimize":
      return "Keep ALL existing blocks unchanged. Only suggest NEW blocks to fill gaps ≥30 minutes. Do not duplicate titles already on the schedule.";
    case "reschedule_unfinished":
      return "Only reschedule tasks that are NOT done. Return sourceTaskId for each moved block. Do not add unrelated new tasks.";
    case "lighter":
      return "Shorter blocks, more breaks, fewer total planned minutes (~70% of a normal load). Drop low-priority items to unscheduled with reasons.";
    case "intensive":
      return "Denser schedule with longer focus blocks; still include short breaks. Prioritize high-impact work.";
    default:
      return "";
  }
}

export function buildPlannerContext(
  state: LifeState,
  planDate: string,
  mode: DayPlannerMode,
  nowMinute: number,
): string {
  const focus = state.focusByDate[planDate] ?? "";
  const dayTasks = activeTasks(state.tasks)
    .filter((t) => t.date === planDate || t.endDate === planDate)
    .sort((a, b) => a.startMinute - b.startMinute);
  const locked = dayTasks.map((t) => ({
    id: t.id,
    time: formatMinute(t.startMinute),
    startMinute: t.startMinute,
    duration: t.duration,
    title: t.title,
    done: t.done,
    priority: t.priority,
    categoryId: t.categoryId,
    category: getCategoryStyle(state, t.categoryId).label,
    endDate: t.endDate,
  }));

  const unfinished = dayTasks.filter((t) => !t.done);
  const categories = state.categories.map((c) => ({ id: c.id, name: c.name }));
  const projects = activeProjects(state.projects).map((p) => ({
    id: p.id,
    name: p.name,
    categoryId: p.categoryId,
    progress: p.progress,
    doingCards: activeCards(state.cards)
      .filter((c) => c.projectId === p.id && c.status === "doing")
      .map((c) => c.title),
  }));

  const habits = activeHabits(state.habits).map((h) => ({
    name: h.name,
    doneToday: h.completedDates.includes(planDate),
  }));

  const windowStart = mode === "remaining" ? nowMinute : 0;
  const freeMin = availableMinutesInWindow(planDate, state.tasks, windowStart, MINUTES_PER_DAY_VAL);

  return JSON.stringify(
    {
      planDate,
      mode,
      nowMinute,
      scheduleWindow: { startMinute: windowStart, endMinute: 1439 },
      freeMinutesInWindow: freeMin,
      dailyFocus: focus,
      schedulePrefs: state.schedulePrefs,
      lockedSchedule: locked,
      unfinishedTasks: unfinished.map((t) => ({
        id: t.id,
        title: t.title,
        startMinute: t.startMinute,
        duration: t.duration,
        priority: t.priority,
        categoryId: t.categoryId,
      })),
      categories,
      projects,
      habits,
      pipelineHighPriority: activeCards(state.cards).filter((c) => c.priority === "high").map((c) => ({
        title: c.title,
        projectId: c.projectId,
        status: c.status,
      })),
    },
    null,
    2,
  );
}

const MINUTES_PER_DAY_VAL = 1440;

export const PLANNER_SYSTEM_PROMPT = `You are the Life OS Day Planner. You propose schedules for preview only — the user must approve before anything is saved.

Rules:
- Use startMinute 0–1439 (24h clock). Never schedule overlapping proposed blocks or overlapping locked commitments on the same day.
- Locked schedule entries are fixed unless mode is reschedule_unfinished and the task is unfinished.
- Use categoryId values from the provided category catalog only.
- Respect priorities and daily focus when ordering work.
- If insufficient time, set overload true, list unscheduled items with reasons, and suggest postponements — do not invent impossible packing.
- Include short breaks between long focus blocks (5–15 minutes) as separate blocks or embedded notes.
- Reply ONLY by calling propose_day_plan (or propose_single_block when asked for one block).`;