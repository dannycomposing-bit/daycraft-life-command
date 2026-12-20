import { categoryHours, computeStreak, dayStats, formatMinute, toDateKey, weeklyHours } from "@/lib/lifeos/logic";
import { getCategoryStyle as catStyle } from "@/lib/lifeos/category-ui";
import {
  activeCards,
  activeHabits,
  activeNotes,
  activeProjects,
  activeTasks,
} from "@/lib/lifeos/sync/active-entities";
import type { LifeState } from "@/lib/lifeos/types";

/** Compact snapshot for the model — not shown in UI. */
export function buildLifeContext(state: LifeState, now = new Date()): string {
  const today = toDateKey(now);
  const stats = dayStats(state.tasks, today);
  const focus = state.focusByDate[today] ?? "";
  const dayTasks = activeTasks(state.tasks)
    .filter((t) => t.date === today)
    .sort((a, b) => a.startMinute - b.startMinute)
    .map((t) => ({
      id: t.id,
      time: formatMinute(t.startMinute),
      title: t.title,
      durationMin: t.duration,
      category: catStyle(state, t.categoryId).label,
      categoryId: t.categoryId,
      priority: t.priority,
      done: t.done,
    }));

  const habits = activeHabits(state.habits).map((h) => ({
    id: h.id,
    name: h.name,
    doneToday: h.completedDates.includes(today),
    streak: computeStreak(h.completedDates, today),
  }));

  const projects = activeProjects(state.projects).map((p) => ({
    id: p.id,
    name: p.name,
    progress: p.progress,
    category: catStyle(state, p.categoryId).label,
    categoryId: p.categoryId,
    pipeline: activeCards(state.cards)
      .filter((c) => c.projectId === p.id)
      .reduce(
        (acc, c) => {
          acc[c.status] = (acc[c.status] ?? 0) + 1;
          return acc;
        },
        {} as Record<string, number>,
      ),
  }));

  const week = weeklyHours(state.tasks, today);
  const weekPlanned = week.reduce((s, d) => s + d.planned, 0);
  const weekDone = week.reduce((s, d) => s + d.completed, 0);
  const catToday = categoryHours(state.tasks, [today]);
  const review = state.reviews[today];
  const notes = activeNotes(state.notes)
    .slice(0, 8)
    .map((n) => n.text);
  const pomos = state.pomodorosByDate[today] ?? 0;
  const categoryLabels = Object.fromEntries(
    state.categories.map((c) => [c.id, catStyle(state, c.id).label]),
  );

  return JSON.stringify(
    {
      date: today,
      dailyFocus: focus,
      scheduleToday: dayTasks,
      scheduleStats: stats,
      habits,
      projects,
      brainDumpRecent: notes,
      pomodorosToday: pomos,
      weekHours: { planned: weekPlanned, completed: weekDone, byDay: week },
      categoryHoursToday: catToday,
      categoryCatalog: categoryLabels,
      schedulePrefs: state.schedulePrefs,
      endOfDayReview: review ?? null,
    },
    null,
    2,
  );
}

export const SYSTEM_PROMPT = `You are the Life OS natural-language command assistant (coach + operator).
The user controls schedules, tasks, projects, habits, and notes through conversation.

Tool classes:
- Read (run immediately): query_tasks, query_schedule, query_projects, query_habits, query_weekly_metrics
- Write (user must approve in UI before execution): create_task, schedule_task, schedule_tasks, update_task, reschedule_task, complete_task, delete_task, create_project, update_project, create_habit, update_habit, create_note

Rules:
- Prefer tools over guessing. Use query_* before modifying data.
- For tasks/projects/habits, use id when known; otherwise taskQuery / projectQuery / habitQuery. If the tool returns ambiguous_entity, ask the user to pick from the listed candidates — never guess.
- Dates: yyyy-MM-dd. Times: startMinute (0–1439) or hour + minute. Categories: categoryId from categoryCatalog.
- If duration or time is missing for scheduling, ask one short follow-up question (conversation context).
- Deletes always need explicit user approval; never delete without the delete_task tool + confirmation.
- Never invent statistics; use query_weekly_metrics for week numbers.
- Reply in the user's language (Persian or English). Be concise.
- Do not bypass tools to mutate data. No silent changes.

Related features (separate UI): Day Planner (full-day plans), Brain Dump (batch capture), Weekly Review (analytics page).`;