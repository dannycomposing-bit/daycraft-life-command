import {
  activeHabits,
  activeProjects,
  activeTasks,
  findActiveHabit,
  findActiveProject,
  findActiveTask,
} from "@/lib/lifeos/sync/active-entities";
import type { Habit, LifeState, Project, Task } from "@/lib/lifeos/types";

export interface EntityCandidate {
  id: string;
  label: string;
  meta?: string;
}

export type EntityResolution<T> =
  | { status: "resolved"; entity: T }
  | { status: "not_found"; message: string }
  | { status: "ambiguous"; candidates: EntityCandidate[] };

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

function scoreMatch(haystack: string, needle: string): number {
  const h = norm(haystack);
  const n = norm(needle);
  if (!n) return 0;
  if (h === n) return 100;
  if (h.startsWith(n)) return 80;
  if (h.includes(n)) return 60;
  const words = n.split(" ").filter(Boolean);
  if (words.length > 1 && words.every((w) => h.includes(w))) return 50;
  return 0;
}

export function resolveTask(
  state: Pick<LifeState, "tasks">,
  ref: { id?: string; taskQuery?: string; date?: string },
): EntityResolution<Task> {
  if (ref.id) {
    const t = findActiveTask(state.tasks, ref.id);
    return t ? { status: "resolved", entity: t } : { status: "not_found", message: "Task not found for id" };
  }
  if (!ref.taskQuery?.trim()) {
    return { status: "not_found", message: "Provide task id or taskQuery" };
  }
  let pool = activeTasks(state.tasks);
  if (ref.date) pool = pool.filter((t) => t.date === ref.date || t.endDate === ref.date);

  const scored = pool
    .map((t) => ({ t, score: scoreMatch(t.title, ref.taskQuery!) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return { status: "not_found", message: `No task matching "${ref.taskQuery}"` };
  }
  const best = scored[0]!.score;
  const top = scored.filter((x) => x.score >= best - 5);
  if (top.length > 1) {
    return {
      status: "ambiguous",
      candidates: top.map(({ t }) => ({
        id: t.id,
        label: t.title,
        meta: `${t.date} · ${t.done ? "done" : "open"}`,
      })),
    };
  }
  return { status: "resolved", entity: top[0]!.t };
}

export function resolveProject(
  state: Pick<LifeState, "projects">,
  ref: { id?: string; projectQuery?: string },
): EntityResolution<Project> {
  if (ref.id) {
    const p = findActiveProject(state.projects, ref.id);
    return p ? { status: "resolved", entity: p } : { status: "not_found", message: "Project not found for id" };
  }
  if (!ref.projectQuery?.trim()) {
    return { status: "not_found", message: "Provide project id or projectQuery" };
  }
  const scored = activeProjects(state.projects)
    .map((p) => ({ p, score: scoreMatch(p.name, ref.projectQuery!) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return { status: "not_found", message: `No project matching "${ref.projectQuery}"` };
  }
  const best = scored[0]!.score;
  const top = scored.filter((x) => x.score >= best - 5);
  if (top.length > 1) {
    return {
      status: "ambiguous",
      candidates: top.map(({ p }) => ({
        id: p.id,
        label: p.name,
        meta: `${p.progress}%`,
      })),
    };
  }
  return { status: "resolved", entity: top[0]!.p };
}

export function resolveHabit(
  state: Pick<LifeState, "habits">,
  ref: { id?: string; habitQuery?: string },
): EntityResolution<Habit> {
  if (ref.id) {
    const h = findActiveHabit(state.habits, ref.id);
    return h ? { status: "resolved", entity: h } : { status: "not_found", message: "Habit not found for id" };
  }
  if (!ref.habitQuery?.trim()) {
    return { status: "not_found", message: "Provide habit id or habitQuery" };
  }
  const scored = activeHabits(state.habits)
    .map((h) => ({ h, score: scoreMatch(h.name, ref.habitQuery!) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return { status: "not_found", message: `No habit matching "${ref.habitQuery}"` };
  }
  const best = scored[0]!.score;
  const top = scored.filter((x) => x.score >= best - 5);
  if (top.length > 1) {
    return {
      status: "ambiguous",
      candidates: top.map(({ h }) => ({ id: h.id, label: h.name })),
    };
  }
  return { status: "resolved", entity: top[0]!.h };
}

export function ambiguousResult(candidates: EntityCandidate[]): import("../tools/schemas").ToolResult {
  return {
    ok: false,
    error: "Multiple matches — ask the user which item they mean (include ids in your reply).",
    code: "ambiguous_entity",
    data: { candidates },
  };
}