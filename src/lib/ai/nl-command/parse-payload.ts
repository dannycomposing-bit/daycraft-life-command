import { z } from "zod";
import type { LifeOsToolName } from "../tools/definitions";
import type { ToolResult } from "../tools/schemas";
import {
  completeTaskSchema,
  createHabitSchema,
  createNoteSchema,
  createProjectSchema,
  createTaskSchema,
  deleteTaskSchema,
  rescheduleTaskSchema,
  scheduleTasksSchema,
  updateHabitSchema,
  updateProjectSchema,
  updateTaskSchema,
} from "../tools/schemas";

function parseWith<T extends z.ZodTypeAny>(
  schema: T,
  argsJson: string,
): { ok: true; data: z.infer<T> } | { ok: false; result: ToolResult } {
  let json: unknown;
  try {
    json = argsJson ? JSON.parse(argsJson) : {};
  } catch {
    return { ok: false, result: { ok: false, error: "Tool arguments must be valid JSON", code: "validation_error" } };
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      result: {
        ok: false,
        error: parsed.error.flatten().formErrors.join("; ") || "Invalid arguments",
        code: "validation_error",
      },
    };
  }
  return { ok: true, data: parsed.data };
}

const WRITE_SCHEMAS: Partial<Record<LifeOsToolName, z.ZodTypeAny>> = {
  create_task: createTaskSchema,
  schedule_task: createTaskSchema,
  schedule_tasks: scheduleTasksSchema,
  update_task: updateTaskSchema,
  reschedule_task: rescheduleTaskSchema,
  complete_task: completeTaskSchema,
  delete_task: deleteTaskSchema,
  create_project: createProjectSchema,
  update_project: updateProjectSchema,
  create_habit: createHabitSchema,
  update_habit: updateHabitSchema,
  create_note: createNoteSchema,
};

export function parseToolPayload(
  name: LifeOsToolName,
  argsJson: string,
): { ok: true; data: Record<string, unknown>; normalizedJson: string } | { ok: false; result: ToolResult } {
  const schema = WRITE_SCHEMAS[name];
  if (!schema) {
    return { ok: false, result: { ok: false, error: `Not a write payload: ${name}` } };
  }
  const p = parseWith(schema, argsJson);
  if (!p.ok) return p;
  const data = p.data as Record<string, unknown>;
  return { ok: true, data, normalizedJson: JSON.stringify(data) };
}