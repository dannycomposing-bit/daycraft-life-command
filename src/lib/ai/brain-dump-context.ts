import { formatMinute, toDateKey } from "@/lib/lifeos/logic";
import { activeHabits, activeProjects, activeTasks, findActiveNote } from "@/lib/lifeos/sync/active-entities";
import type { LifeState } from "@/lib/lifeos/types";

export function buildBrainDumpContext(state: LifeState, now: Date, noteIds: string[]): string {
  const today = toDateKey(now);
  const nowMinute = now.getHours() * 60 + now.getMinutes();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const entries = noteIds
    .map((id) => findActiveNote(state.notes, id))
    .filter((n): n is NonNullable<typeof n> => !!n)
    .map((n) => ({ noteId: n.id, text: n.text, createdAt: n.createdAt }));

  const categories = state.categories.map((c) => ({ id: c.id, name: c.name }));
  const projects = activeProjects(state.projects).map((p) => ({ id: p.id, name: p.name, categoryId: p.categoryId }));
  const habits = activeHabits(state.habits).map((h) => ({ id: h.id, name: h.name }));
  const upcomingTasks = activeTasks(state.tasks)
    .filter((t) => t.date === today || t.dueDate === today)
    .slice(0, 40)
    .map((t) => ({
      id: t.id,
      title: t.title,
      startMinute: t.startMinute,
      time: formatMinute(t.startMinute),
      done: t.done,
      priority: t.priority,
      categoryId: t.categoryId,
    }));

  return JSON.stringify(
    {
      today,
      timezone: tz,
      nowMinute,
      schedulePrefs: state.schedulePrefs,
      entries,
      categories,
      projects,
      habits,
      upcomingTasks,
    },
    null,
    2,
  );
}

export const BRAIN_DUMP_SYSTEM_PROMPT = `You are the Life OS Brain Dump classifier. Users capture raw thoughts; you structure them for review only — nothing is saved until they approve.

Classify each entry into exactly one of: task, project, habit, idea, reminder, journal, deferred.

Rules:
- Preserve the user's meaning; never discard the original capture text (handled separately).
- Use only categoryId values from the provided categories list.
- Use only projectId values from the projects list when linking a project.
- If unsure of kind, category, or project link, set uncertain true and explain briefly in description.
- Do not convert everything into tasks; journal and deferred are valid for personal notes and "later" items.
- For tasks/reminders suggest realistic duration (minutes) and startMinute or dueDate when implied.
- Respond ONLY by calling classify_brain_entries.`;