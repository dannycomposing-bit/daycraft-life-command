import { z } from "zod";
import { addProject, addTask, updateTask } from "@/lib/lifeos/actions";
import { categoryHours, dayStats, toDateKey, weeklyHours } from "@/lib/lifeos/logic";
import { getState } from "@/lib/lifeos/store";
import type { LifeOsToolName } from "./definitions";
import {
  completeTaskSchema,
  createProjectSchema,
  createTaskSchema,
  getDailyScheduleSchema,
  getProductivityStatsSchema,
  getTasksSchema,
  type ToolResult,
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
  return (
    name === "get_projects" ||
    name === "get_tasks" ||
    name === "get_daily_schedule" ||
    name === "get_productivity_stats" ||
    name === "create_task" ||
    name === "update_task" ||
    name === "complete_task" ||
    name === "create_project"
  );
}

/** Human-readable summary for write confirmation UI. */
export function describeToolCall(name: LifeOsToolName, args: Record<string, unknown>): string {
  switch (name) {
    case "create_task":
      return `Create task "${String(args.title)}" on ${String(args.date)} at ${String(args.hour)}:00`;
    case "update_task":
      return `Update task ${String(args.id)}`;
    case "complete_task":
      return `Complete task ${String(args.id)}`;
    case "create_project":
      return `Create project "${String(args.name)}"`;
    default:
      return name;
  }
}

export function executeReadTool(name: LifeOsToolName, argsJson: string): ToolResult {
  const state = getState();
  if (!state) return noStore();

  const today = toDateKey(new Date());

  switch (name) {
    case "get_projects":
      return { ok: true, data: state.projects };
    case "get_tasks": {
      const parsed = parseArgs(getTasksSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      let list = state.tasks;
      if (parsed.data.date) list = list.filter((t) => t.date === parsed.data.date);
      if (parsed.data.done !== undefined) list = list.filter((t) => t.done === parsed.data.done);
      return { ok: true, data: list };
    }
    case "get_daily_schedule": {
      const parsed = parseArgs(getDailyScheduleSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const date = parsed.data.date ?? today;
      const blocks = state.tasks.filter((t) => t.date === date).sort((a, b) => a.hour - b.hour);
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
    default:
      return { ok: false, error: `Not a read tool: ${name}` };
  }
}

/** Write tools — call only after user confirmation. */
export function executeWriteTool(name: LifeOsToolName, argsJson: string): ToolResult {
  const state = getState();
  if (!state) return noStore();

  switch (name) {
    case "create_task": {
      const parsed = parseArgs(createTaskSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const id = addTask({
        date: parsed.data.date,
        hour: parsed.data.hour,
        title: parsed.data.title,
        duration: parsed.data.duration,
        category: parsed.data.category,
      });
      const task = getState()?.tasks.find((t) => t.id === id);
      return task ? { ok: true, data: { task } } : { ok: false, error: "Task was not created" };
    }
    case "update_task": {
      const parsed = parseArgs(updateTaskSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const exists = state.tasks.some((t) => t.id === parsed.data.id);
      if (!exists) return { ok: false, error: "Task not found", code: "not_found" };
      const { id, ...patch } = parsed.data;
      updateTask(id, patch);
      const task = getState()?.tasks.find((t) => t.id === id);
      return task ? { ok: true, data: { task } } : { ok: false, error: "Update failed" };
    }
    case "complete_task": {
      const parsed = parseArgs(completeTaskSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const exists = state.tasks.find((t) => t.id === parsed.data.id);
      if (!exists) return { ok: false, error: "Task not found", code: "not_found" };
      if (exists.done) return { ok: true, data: { task: exists, alreadyDone: true } };
      updateTask(parsed.data.id, { done: true });
      const task = getState()?.tasks.find((t) => t.id === parsed.data.id);
      return task ? { ok: true, data: { task } } : { ok: false, error: "Complete failed" };
    }
    case "create_project": {
      const parsed = parseArgs(createProjectSchema, argsJson);
      if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation_error" };
      const id = addProject({
        name: parsed.data.name,
        category: parsed.data.category,
        description: parsed.data.description ?? "",
        progress: parsed.data.progress,
      });
      if (!id) return { ok: false, error: "Project name is required" };
      const project = getState()?.projects.find((p) => p.id === id);
      return project ? { ok: true, data: { project } } : { ok: false, error: "Project was not created" };
    }
    default:
      return { ok: false, error: `Not a write tool: ${name}` };
  }
}

export function validateToolArgs(name: LifeOsToolName, argsJson: string): ToolResult | null {
  /** Returns error ToolResult if invalid; null if valid (or read tool validated at execute). */
  switch (name) {
    case "get_projects":
      return null;
    case "get_tasks": {
      const p = parseArgs(getTasksSchema, argsJson);
      return p.ok ? null : { ok: false, error: p.error, code: "validation_error" };
    }
    case "get_daily_schedule": {
      const p = parseArgs(getDailyScheduleSchema, argsJson);
      return p.ok ? null : { ok: false, error: p.error, code: "validation_error" };
    }
    case "get_productivity_stats": {
      const p = parseArgs(getProductivityStatsSchema, argsJson);
      return p.ok ? null : { ok: false, error: p.error, code: "validation_error" };
    }
    case "create_task": {
      const p = parseArgs(createTaskSchema, argsJson);
      return p.ok ? null : { ok: false, error: p.error, code: "validation_error" };
    }
    case "update_task": {
      const p = parseArgs(updateTaskSchema, argsJson);
      return p.ok ? null : { ok: false, error: p.error, code: "validation_error" };
    }
    case "complete_task": {
      const p = parseArgs(completeTaskSchema, argsJson);
      return p.ok ? null : { ok: false, error: p.error, code: "validation_error" };
    }
    case "create_project": {
      const p = parseArgs(createProjectSchema, argsJson);
      return p.ok ? null : { ok: false, error: p.error, code: "validation_error" };
    }
    default:
      return { ok: false, error: `Unknown tool: ${name}` };
  }
}