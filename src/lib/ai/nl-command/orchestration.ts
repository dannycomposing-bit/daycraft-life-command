/**
 * Natural-language command orchestration — bridges LLM tool calls to validated Life OS actions.
 * Mutations always flow through prepareWriteTool → user confirmation → executeWriteTool → actions.ts.
 */
export { prepareWriteTool, type PreparedWrite } from "./prepare-write";
export { commandRiskForTool, requiresWriteConfirmation, riskLabel, type CommandRisk } from "./risk";
export { resolveTask, resolveProject, resolveHabit, ambiguousResult } from "./entity-resolution";
export { findScheduleConflict } from "./scheduling";