import { getState } from "@/lib/lifeos/store";
import { findActiveTask } from "@/lib/lifeos/sync/active-entities";
import type { LifeOsToolName } from "../tools/definitions";
import { normalizeToolName } from "../tools/definitions";
import type { ToolResult } from "../tools/schemas";
import {
  ambiguousResult,
  resolveHabit,
  resolveProject,
  resolveTask,
} from "./entity-resolution";
import { commandRiskForTool, riskLabel } from "./risk";
import { findScheduleConflict } from "./scheduling";
import { describePreparedAction } from "./describe-action";
import { parseToolPayload } from "./parse-payload";
import { resolveStartMinute } from "../tools/task-args";

export interface PreparedWrite {
  name: LifeOsToolName;
  argsJson: string;
  summary: string;
  risk: ReturnType<typeof commandRiskForTool>;
  detailLines: string[];
}

export function prepareWriteTool(rawName: string, argsJson: string): { ok: true; prepared: PreparedWrite } | { ok: false; result: ToolResult } {
  const name = normalizeToolName(rawName);
  if (!name) return { ok: false, result: { ok: false, error: `Unknown tool: ${rawName}` } };

  const state = getState();
  if (!state) return { ok: false, result: { ok: false, error: "Life OS store not loaded", code: "store_unavailable" } };

  const parsed = parseToolPayload(name, argsJson);
  if (!parsed.ok) return { ok: false, result: parsed.result };

  const { data, normalizedJson } = parsed;

  if (name === "complete_task" || name === "update_task" || name === "delete_task" || name === "reschedule_task") {
    const ref = data as { id?: string; taskQuery?: string; date?: string };
    const resolved = resolveTask(state, ref);
    if (resolved.status === "ambiguous") {
      return { ok: false, result: ambiguousResult(resolved.candidates) };
    }
    if (resolved.status === "not_found") {
      return { ok: false, result: { ok: false, error: resolved.message, code: "not_found" } };
    }
    (data as { id: string }).id = resolved.entity.id;
  }

  if (name === "update_project") {
    const ref = data as { id?: string; projectQuery?: string };
    const resolved = resolveProject(state, ref);
    if (resolved.status === "ambiguous") return { ok: false, result: ambiguousResult(resolved.candidates) };
    if (resolved.status === "not_found") {
      return { ok: false, result: { ok: false, error: resolved.message, code: "not_found" } };
    }
    (data as { id: string }).id = resolved.entity.id;
  }

  if (name === "update_habit") {
    const ref = data as { id?: string; habitQuery?: string };
    const resolved = resolveHabit(state, ref);
    if (resolved.status === "ambiguous") return { ok: false, result: ambiguousResult(resolved.candidates) };
    if (resolved.status === "not_found") {
      return { ok: false, result: { ok: false, error: resolved.message, code: "not_found" } };
    }
    (data as { id: string }).id = resolved.entity.id;
  }

  const conflict = checkSchedulingConflicts(name, data, state);
  if (conflict) return { ok: false, result: conflict };

  const finalJson = JSON.stringify(data);
  const detailLines = describePreparedAction(name, data);
  const risk = commandRiskForTool(name);
  const summary = `[${riskLabel(risk)}] ${detailLines[0] ?? name}`;

  return {
    ok: true,
    prepared: {
      name,
      argsJson: finalJson,
      summary,
      risk,
      detailLines,
    },
  };
}

function checkSchedulingConflicts(name: LifeOsToolName, data: unknown, state: NonNullable<ReturnType<typeof getState>>): ToolResult | null {
  if (name === "create_task" || name === "schedule_task") {
    const d = data as { date: string; startMinute?: number; hour?: number; minute?: number; duration: number };
    const start = resolveStartMinute(d);
    const msg = findScheduleConflict(state, d.date, start, d.duration);
    return msg ? { ok: false, error: msg, code: "schedule_conflict" } : null;
  }
  if (
    name === "reschedule_task" ||
    (name === "update_task" &&
      ((data as { date?: string; startMinute?: number; hour?: number }).date !== undefined ||
        (data as { startMinute?: number; hour?: number }).startMinute !== undefined ||
        (data as { hour?: number }).hour !== undefined))
  ) {
    const d = data as { id: string; date?: string; startMinute?: number; hour?: number; minute?: number; duration?: number };
    const task = findActiveTask(state.tasks, d.id);
    if (!task) return { ok: false, error: "Task not found", code: "not_found" };
    const date = d.date ?? task.date;
    const start = d.startMinute !== undefined || d.hour !== undefined ? resolveStartMinute(d) : task.startMinute;
    const duration = d.duration ?? task.duration;
    const msg = findScheduleConflict(state, date, start, duration, task.id);
    return msg ? { ok: false, error: msg, code: "schedule_conflict" } : null;
  }
  if (name === "schedule_tasks") {
    const d = data as { tasks: { date: string; startMinute?: number; hour?: number; minute?: number; duration: number }[] };
    for (const t of d.tasks) {
      const start = resolveStartMinute(t);
      const msg = findScheduleConflict(state, t.date, start, t.duration);
      if (msg) return { ok: false, error: `${t.date}: ${msg}`, code: "schedule_conflict" };
    }
  }
  return null;
}