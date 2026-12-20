export type CommandRisk = "read" | "create" | "modify" | "delete" | "bulk";

const DELETE_TOOLS = new Set(["delete_task"]);

const BULK_TOOLS = new Set(["schedule_tasks"]);

const CREATE_TOOLS = new Set([
  "create_task",
  "schedule_task",
  "create_project",
  "create_habit",
  "create_note",
]);

const MODIFY_TOOLS = new Set([
  "update_task",
  "reschedule_task",
  "complete_task",
  "update_project",
  "update_habit",
]);

const READ_TOOLS = new Set([
  "query_tasks",
  "query_schedule",
  "query_projects",
  "query_habits",
  "query_weekly_metrics",
  "get_projects",
  "get_tasks",
  "get_daily_schedule",
  "get_productivity_stats",
]);

export const WRITE_TOOL_NAME_LIST = [
  ...CREATE_TOOLS,
  ...MODIFY_TOOLS,
  ...DELETE_TOOLS,
  ...BULK_TOOLS,
] as const;

export function commandRiskForTool(name: string): CommandRisk {
  if (DELETE_TOOLS.has(name)) return "delete";
  if (BULK_TOOLS.has(name)) return "bulk";
  if (CREATE_TOOLS.has(name)) return "create";
  if (MODIFY_TOOLS.has(name)) return "modify";
  return "read";
}

export function requiresWriteConfirmation(name: string): boolean {
  if (READ_TOOLS.has(name)) return false;
  return WRITE_TOOL_NAME_LIST.includes(name as (typeof WRITE_TOOL_NAME_LIST)[number]);
}

export function riskLabel(risk: CommandRisk): string {
  switch (risk) {
    case "read":
      return "Query";
    case "create":
      return "Create";
    case "modify":
      return "Modify";
    case "delete":
      return "Delete — irreversible";
    case "bulk":
      return "Bulk change";
    default:
      return risk;
  }
}