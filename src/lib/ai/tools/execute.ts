import { z } from "zod";
import {
  addHabit,
  addNote,
  addProject,
  addTask,
  addTasksBatch,
  deleteTask,
  updateHabit,
  updateProject,
  updateTask,
} from "@/lib/lifeos/actions";
import { guessHabitIcon } from "@/lib/lifeos/brain-dump-apply";
import { categoryHours, computeStreak, dayStats, toDateKey, weekKey, weeklyHours } from "@/lib/lifeos/logic";
import { collectWeeklyMetrics, weekKeyFromDate } from "@/lib/lifeos/weekly-metrics";
import { formatStartForUser, resolveCategoryId, resolvePriority, resolveStartMinute } from "./task-args";
import { getState } from "@/lib/lifeos/store";
import {
  activeCards,
  activeHabits,
  activeNotes,
  activeProjects,
  activeTasks,
  findActiveHabit,
  findActiveProject,
  findActiveTask,
} from "@/lib/lifeos/sync/active-entities";
import { normalizeToolName, type LifeOsToolName } from "./definitions";
import {
  completeTaskSchema,
  createHabitSchema,
  createNoteSchema,
  createProjectSchema,
  createTaskSchema,
  deleteTaskSchema,
  getDailyScheduleSchema,
  getProductivityStatsSchema,
  getTasksSchema,
  queryHabitsSchema,
  queryProjectsSchema,
  queryScheduleSchema,
  queryTasksSchema,
  queryWeeklyMetricsSchema,
  rescheduleTaskSchema,
  scheduleTasksSchema,
  type ToolResult,
  updateHabitSchema,
  updateProjectSchema,
  updateTaskSchema,
} from "./schemas";

function noStore(): ToolResult {
  return { ok: false, error: "Life OS store not loaded", code: "store_unavailable" };
}

function parseArgs<T extends z.ZodTypeAny>(
  schema: T,
  raw: string,
): { ok: true; data: z.infer<T> } | { ok: false; error: string } {
  let json: unknown;
  try {
    json = raw ? JSON.parse(raw) : {};
  } catch {
    return { ok: false, error: "Tool arguments must be valid JSON" };
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.flatten().formErrors.join("; ") || "Invalid arguments" };
  }
  return { ok: true, data: parsed.data };
}

export function isKnownToolName(name: string): name is LifeOsToolName {
  return normalizeToolName(name) != null;
}

export function describeToolCall(name: LifeOsToolName, args: Record<string, unknown>): string {
  const start = resolveStartMinute({
    startMinute: args.startMinute as number | undefined,
    hour: args.hour as number | undefined,
    minute: args.minute as number | undefined,
  });
  switch (name) {
    case "create_task":
    case "schedule_task":
      return `Create task "${String(args.title)}" on ${String(args.date)} at ${formatStartForUser(start)}`;
    case "schedule_tasks":
      return `Schedule ${((args.tasks as unknown[]) ?? []).length} tasks`;
    case "update_task":
      return `Update task ${String(args.id ?? args.taskQuery)}`;
    case "reschedule_task":
      return `Reschedule task ${String(args.id ?? args.taskQuery)}`;
    case "complete_task":
      return `Complete task ${String(args.id ?? args.taskQuery)}`;
    case "delete_task":
      return `Delete task ${String(args.id ?? args.taskQuery)}`;
    case "create_project":
      return `Create project "${String(args.name)}"`;
    case "update_project":
      return `Update project ${String(args.id ?? args.projectQuery)}`;
    case "create_habit":
      return `Create habit "${String(args.name)}"`;
    case "update_habit":
      return `Update habit ${String(args.id ?? args.habitQuery)}`;
    case "create_note":
      return "Capture note";
    default:
      return name;
  }
}

function resolveEffectiveName(raw: string): LifeOsToolName | null {
  return normalizeToolName(raw);
}

export function executeReadTool(rawName: string, argsJson: string): ToolResult {
  const name = resolveEffectiveName(rawName);
  if (!name) return { ok: false, error: `Unknown tool: ${rawName}` };

  const state = getState();
  if (!state) return noStore();

  const today = toDateKey(new Date());

  switch (name) {
    case "query_projects":
    case "get_projects": {
      const parsed = parseArgs(queryProjectsSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      return { ok: true, data: activeProjects(state.projects) };
    }
    case "query_tasks":
    case "get_tasks": {
      const schema = name === "get_tasks" ? getTasksSchema : queryTasksSchema;
      const parsed = parseArgs(schema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      let list = activeTasks(state.tasks);
      const q = parsed.data as z.infer<typeof queryTasksSchema>;
      if (q.date) list = list.filter((t) => t.date === q.date || t.endDate === q.date);
      if (q.done !== undefined) list = list.filter((t) => t.done === q.done);
      if (q.categoryId) list = list.filter((t) => t.categoryId === q.categoryId);
      if (q.priority) list = list.filter((t) => t.priority === q.priority);
      if (q.titleContains) {
        const n = q.titleContains.toLowerCase();
        list = list.filter((t) => t.title.toLowerCase().includes(n));
      }
      if (q.overdue) {
        list = list.filter((t) => !t.done && t.dueDate && t.dueDate < today);
      }
      return { ok: true, data: list };
    }
    case "query_schedule":
    case "get_daily_schedule": {
      const parsed = parseArgs(name === "get_daily_schedule" ? getDailyScheduleSchema : queryScheduleSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const date = parsed.data.date ?? today;
      const blocks = activeTasks(state.tasks)
        .filter((t) => t.date === date)
        .sort((a, b) => a.startMinute - b.startMinute);
      return { ok: true, data: { date, blocks } };
    }
    case "get_productivity_stats": {
      const parsed = parseArgs(getProductivityStatsSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const date = parsed.data.date ?? today;
      const stats = dayStats(state.tasks, date);
      const week = weeklyHours(state.tasks, date);
      const categories = categoryHours(state.tasks, [date]);
      return {
        ok: true,
        data: {
          date,
          day: stats,
          categoryHours: categories,
          weekHours: week,
          pomodorosOnDate: state.pomodorosByDate[date] ?? 0,
        },
      };
    }
    case "query_weekly_metrics": {
      const parsed = parseArgs(queryWeeklyMetricsSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const wk =
        parsed.data.weekKey ??
        (parsed.data.date ? weekKeyFromDate(new Date(parsed.data.date + "T12:00:00")) : weekKey(new Date()));
      const metrics = collectWeeklyMetrics(state, wk, today);
      return { ok: true, data: metrics };
    }
    case "query_habits": {
      const parsed = parseArgs(queryHabitsSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      return {
        ok: true,
        data: activeHabits(state.habits).map((h) => ({
          ...h,
          streak: computeStreak(h.completedDates, today),
          doneToday: h.completedDates.includes(today),
        })),
      };
    }
    default:
      return { ok: false, error: `Not a read tool: ${name}` };
  }
}

export function executeWriteTool(rawName: string, argsJson: string): ToolResult {
  const name = resolveEffectiveName(rawName);
  if (!name) return { ok: false, error: `Unknown tool: ${rawName}` };

  const state = getState();
  if (!state) return noStore();

  switch (name) {
    case "create_task":
    case "schedule_task": {
      const parsed = parseArgs(createTaskSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const id = addTask({
        date: parsed.data.date,
        startMinute: resolveStartMinute(parsed.data),
        title: parsed.data.title,
        duration: parsed.data.duration,
        categoryId: resolveCategoryId(parsed.data, state),
        priority: resolvePriority(parsed.data.priority),
        projectId: parsed.data.projectId,
      });
      const task = getState()?.tasks.find((t) => t.id === id);
      return task ? { ok: true, data: { task } } : { ok: false, error: "Task was not created" };
    }
    case "schedule_tasks": {
      const parsed = parseArgs(scheduleTasksSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const inputs = parsed.data.tasks.map((t) => ({
        date: t.date,
        startMinute: resolveStartMinute(t),
        title: t.title,
        duration: t.duration,
        categoryId: resolveCategoryId(t, state),
        priority: resolvePriority(t.priority),
      }));
      const ids = addTasksBatch(inputs);
      const created = getState()?.tasks.filter((t) => ids.includes(t.id)) ?? [];
      return { ok: true, data: { tasks: created, count: created.length } };
    }
    case "update_task": {
      const parsed = parseArgs(updateTaskSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const id = parsed.data.id!;
      const exists = activeTasks(state.tasks).some((t) => t.id === id);
      if (!exists) return { ok: false, error: "Task not found", code: "not_found" };
      const { hour, minute, startMinute, category, categoryId, priority, taskQuery: _q, date, ...rest } = parsed.data;
      const timePatch =
        startMinute !== undefined || hour !== undefined
          ? { startMinute: resolveStartMinute({ startMinute, hour, minute }) }
          : {};
      const catPatch =
        categoryId !== undefined || category !== undefined
          ? { categoryId: resolveCategoryId({ categoryId, category }, state) }
          : {};
      updateTask(id, {
        ...rest,
        ...(date !== undefined ? { date } : {}),
        ...timePatch,
        ...catPatch,
        ...(priority !== undefined ? { priority: resolvePriority(priority) } : {}),
      });
      const task = getState()?.tasks.find((t) => t.id === id);
      return task ? { ok: true, data: { task } } : { ok: false, error: "Update failed" };
    }
    case "reschedule_task": {
      const parsed = parseArgs(rescheduleTaskSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const id = parsed.data.id!;
      const exists = activeTasks(state.tasks).find((t) => t.id === id);
      if (!exists) return { ok: false, error: "Task not found", code: "not_found" };
      const patch: Parameters<typeof updateTask>[1] = {
        startMinute: resolveStartMinute(parsed.data),
      };
      if (parsed.data.date) patch.date = parsed.data.date;
      if (parsed.data.duration) patch.duration = parsed.data.duration;
      updateTask(id, patch);
      const task = getState()?.tasks.find((t) => t.id === id);
      return task ? { ok: true, data: { task } } : { ok: false, error: "Reschedule failed" };
    }
    case "complete_task": {
      const parsed = parseArgs(completeTaskSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const id = parsed.data.id!;
      const exists = activeTasks(state.tasks).find((t) => t.id === id);
      if (!exists) return { ok: false, error: "Task not found", code: "not_found" };
      if (exists.done) return { ok: true, data: { task: exists, alreadyDone: true } };
      updateTask(id, { done: true });
      const task = getState()?.tasks.find((t) => t.id === id);
      return task ? { ok: true, data: { task } } : { ok: false, error: "Complete failed" };
    }
    case "delete_task": {
      const parsed = parseArgs(deleteTaskSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const id = parsed.data.id!;
      const exists = findActiveTask(state.tasks, id);
      if (!exists) return { ok: false, error: "Task not found", code: "not_found" };
      deleteTask(id);
      return { ok: true, data: { deletedId: id, title: exists.title } };
    }
    case "create_project": {
      const parsed = parseArgs(createProjectSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const id = addProject({
        name: parsed.data.name,
        categoryId: resolveCategoryId(parsed.data, state),
        description: parsed.data.description ?? "",
        progress: parsed.data.progress,
      });
      if (!id) return { ok: false, error: "Project name is required" };
      const project = getState()?.projects.find((p) => p.id === id);
      return project ? { ok: true, data: { project } } : { ok: false, error: "Project was not created" };
    }
    case "update_project": {
      const parsed = parseArgs(updateProjectSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const id = parsed.data.id!;
      const exists = findActiveProject(state.projects, id);
      if (!exists) return { ok: false, error: "Project not found", code: "not_found" };
      const { projectQuery: _pq, category, categoryId, ...rest } = parsed.data;
      updateProject(id, {
        ...rest,
        ...(categoryId !== undefined || category !== undefined
          ? { categoryId: resolveCategoryId({ categoryId, category }, state) }
          : {}),
      });
      const project = getState()?.projects.find((p) => p.id === id);
      return project ? { ok: true, data: { project } } : { ok: false, error: "Update failed" };
    }
    case "create_habit": {
      const parsed = parseArgs(createHabitSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const icon = parsed.data.icon ?? guessHabitIcon(parsed.data.name);
      const id = addHabit({ name: parsed.data.name, icon });
      if (!id) return { ok: false, error: "Habit name is required" };
      const habit = getState()?.habits.find((h) => h.id === id);
      return habit ? { ok: true, data: { habit } } : { ok: false, error: "Habit was not created" };
    }
    case "update_habit": {
      const parsed = parseArgs(updateHabitSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const id = parsed.data.id!;
      const exists = findActiveHabit(state.habits, id);
      if (!exists) return { ok: false, error: "Habit not found", code: "not_found" };
      const { habitQuery: _hq, ...patch } = parsed.data;
      updateHabit(id, patch);
      const habit = getState()?.habits.find((h) => h.id === id);
      return habit ? { ok: true, data: { habit } } : { ok: false, error: "Update failed" };
    }
    case "create_note": {
      const parsed = parseArgs(createNoteSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const id = addNote(parsed.data.text);
      const note = id ? getState()?.notes.find((n) => n.id === id) : undefined;
      return note ? { ok: true, data: { note } } : { ok: false, error: "Note was not created" };
    }
    default:
      return { ok: false, error: `Not a write tool: ${name}` };
  }
}

export function validateToolArgs(rawName: string, argsJson: string): ToolResult | null {
  const name = resolveEffectiveName(rawName);
  if (!name) return { ok: false, error: `Unknown tool: ${rawName}` };

  const schemaFor = (): z.ZodTypeAny | null => {
    switch (name) {
      case "query_tasks":
        return queryTasksSchema;
      case "get_tasks":
        return getTasksSchema;
      case "query_schedule":
        return queryScheduleSchema;
      case "get_daily_schedule":
        return getDailyScheduleSchema;
      case "get_productivity_stats":
        return getProductivityStatsSchema;
      case "query_weekly_metrics":
        return queryWeeklyMetricsSchema;
      case "query_habits":
        return queryHabitsSchema;
      case "query_projects":
      case "get_projects":
        return queryProjectsSchema;
      case "create_task":
      case "schedule_task":
        return createTaskSchema;
      case "schedule_tasks":
        return scheduleTasksSchema;
      case "update_task":
        return updateTaskSchema;
      case "reschedule_task":
        return rescheduleTaskSchema;
      case "complete_task":
        return completeTaskSchema;
      case "delete_task":
        return deleteTaskSchema;
      case "create_project":
        return createProjectSchema;
      case "update_project":
        return updateProjectSchema;
      case "create_habit":
        return createHabitSchema;
      case "update_habit":
        return updateHabitSchema;
      case "create_note":
        return createNoteSchema;
      default:
        return null;
    }
  };

  const schema = schemaFor();
  if (!schema) return { ok: false, error: `Unknown tool: ${name}` };
  const p = parseArgs(schema, argsJson);
  return p.ok ? null : { ok: false, error: p.error, code: "validation_error" };
}