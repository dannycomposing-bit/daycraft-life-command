import { categoryHours, computeStreak, dayStats, hourLabel, toDateKey, weeklyHours } from "@/lib/lifeos/logic";
import type { LifeState } from "@/lib/lifeos/types";
import { CATEGORIES } from "@/lib/lifeos/categories";

/** Compact snapshot for the model — not shown in UI. */
export function buildLifeContext(state: LifeState, now = new Date()): string {
  const today = toDateKey(now);
  const stats = dayStats(state.tasks, today);
  const focus = state.focusByDate[today] ?? "";
  const dayTasks = state.tasks
    .filter((t) => t.date === today)
    .sort((a, b) => a.hour - b.hour)
    .map((t) => ({
      time: hourLabel(t.hour),
      title: t.title,
      durationMin: t.duration,
      category: CATEGORIES[t.category].label,
      done: t.done,
    }));

  const habits = state.habits.map((h) => ({
    name: h.name,
    doneToday: h.completedDates.includes(today),
    streak: computeStreak(h.completedDates, today),
  }));

  const projects = state.projects.map((p) => ({
    name: p.name,
    progress: p.progress,
    category: CATEGORIES[p.category].label,
    pipeline: state.cards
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
  const notes = state.notes.slice(0, 8).map((n) => n.text);
  const pomos = state.pomodorosByDate[today] ?? 0;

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
      endOfDayReview: review ?? null,
    },
    null,
    2,
  );
}

export const SYSTEM_PROMPT = `You are the embedded coach for "Life OS", a personal daily operating system.
The user manages hour-by-hour schedules, habits, projects/kanban, and end-of-day reviews.

You have tools to read and propose changes to the user's real data:
- Read: get_projects, get_tasks, get_daily_schedule, get_productivity_stats
- Write (requires user approval before they run): create_task, update_task, complete_task, create_project

Always prefer tools over guessing when you need current tasks, projects, or stats.
Never delete data. Do not request tools that are not listed.
After tool results, summarize clearly for the user.

Rules:
- Reply in the same language the user writes in (Persian or English).
- Be concise and actionable. Prefer bullet lists for plans.
- Schedule categories: content, dev, skill, health (hours 06:00–23:00).
- If data is missing, ask one short clarifying question instead of inventing facts.
- If tools are unavailable, you may still suggest a fenced JSON block:

\`\`\`lifeos_tasks
[{"hour":9,"title":"...","duration":60,"category":"dev"}]
\`\`\`

Only use lifeos_tasks when tool calling cannot be used.`;