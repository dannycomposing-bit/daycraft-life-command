import { createChatCompletion, AiRequestError } from "./client";
import type { ChatCompletionMessage } from "./api-types";
import {
  mapAiPlanToDraft,
  plannerBlockSchema,
  proposeDayPlanSchema,
  PROPOSE_DAY_PLAN_TOOL,
  REGENERATE_BLOCK_TOOL,
  type DayPlanDraft,
} from "./day-planner-schema";
import { buildPlannerContext, PLANNER_SYSTEM_PROMPT, plannerModeInstructions } from "./planner-context";
import type { DayPlannerMode } from "@/lib/lifeos/planner";
import { sanitizePlannerBlock, type PlannerBlock } from "@/lib/lifeos/planner";
import type { LifeState } from "@/lib/lifeos/types";
import { z } from "zod";

export type GenerateDayPlanResult =
  | { ok: true; draft: DayPlanDraft }
  | { ok: false; error: string; code?: string };

function parseToolArgs<T>(schema: z.ZodType<T>, argsJson: string): { ok: true; data: T } | { ok: false; error: string } {
  try {
    const json = JSON.parse(argsJson) as unknown;
    const parsed = schema.safeParse(json);
    if (!parsed.success) return { ok: false, error: parsed.error.flatten().formErrors.join("; ") };
    return { ok: true, data: parsed.data };
  } catch {
    return { ok: false, error: "Invalid JSON in model tool output" };
  }
}

export async function generateDayPlan(opts: {
  state: LifeState;
  planDate: string;
  mode: DayPlannerMode;
  nowMinute: number;
  baseUrl: string;
  apiKey: string;
  model: string;
  signal?: AbortSignal;
}): Promise<GenerateDayPlanResult> {
  const ctx = buildPlannerContext(opts.state, opts.planDate, opts.mode, opts.nowMinute);
  const messages: ChatCompletionMessage[] = [
    { role: "system", content: PLANNER_SYSTEM_PROMPT },
    {
      role: "user",
      content: `${plannerModeInstructions(opts.mode, opts.nowMinute)}\n\nLife OS data:\n${ctx}`,
    },
  ];

  let response;
  try {
    response = await createChatCompletion({
      baseUrl: opts.baseUrl,
      apiKey: opts.apiKey,
      model: opts.model,
      messages,
      maxTokens: 4096,
      signal: opts.signal,
      tools: [PROPOSE_DAY_PLAN_TOOL],
      toolChoice: { type: "function", function: { name: "propose_day_plan" } },
    });
  } catch (e) {
    const msg = e instanceof AiRequestError ? e.message : "Failed to reach AI provider";
    return { ok: false, error: msg, code: "network" };
  }

  const msg = response.choices?.[0]?.message;
  const call = msg?.tool_calls?.[0];
  if (!call || call.function.name !== "propose_day_plan") {
    return { ok: false, error: "Model did not return propose_day_plan. Try another model or check tool support.", code: "no_tool" };
  }

  const parsed = parseToolArgs(proposeDayPlanSchema, call.function.arguments ?? "{}");
  if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation" };

  const draft = mapAiPlanToDraft(opts.mode, opts.planDate, parsed.data);
  return { ok: true, draft };
}

const singleBlockSchema = z.object({
  block: plannerBlockSchema,
  note: z.string().optional(),
});

export async function regeneratePlannerBlock(opts: {
  state: LifeState;
  planDate: string;
  mode: DayPlannerMode;
  nowMinute: number;
  existingBlocks: PlannerBlock[];
  blockToReplace: PlannerBlock;
  baseUrl: string;
  apiKey: string;
  model: string;
  signal?: AbortSignal;
}): Promise<{ ok: true; block: PlannerBlock } | { ok: false; error: string }> {
  const ctx = buildPlannerContext(opts.state, opts.planDate, opts.mode, opts.nowMinute);
  const messages: ChatCompletionMessage[] = [
    { role: "system", content: PLANNER_SYSTEM_PROMPT },
    {
      role: "user",
      content: `Regenerate ONE block. Keep other proposals stable.\nBlock to replace: ${JSON.stringify(opts.blockToReplace)}\nOther blocks: ${JSON.stringify(opts.existingBlocks.filter((b) => b.clientId !== opts.blockToReplace.clientId))}\n\n${plannerModeInstructions(opts.mode, opts.nowMinute)}\n\nData:\n${ctx}`,
    },
  ];

  try {
    const response = await createChatCompletion({
      baseUrl: opts.baseUrl,
      apiKey: opts.apiKey,
      model: opts.model,
      messages,
      maxTokens: 1024,
      signal: opts.signal,
      tools: [REGENERATE_BLOCK_TOOL],
      toolChoice: { type: "function", function: { name: "propose_single_block" } },
    });
    const call = response.choices?.[0]?.message?.tool_calls?.[0];
    if (!call || call.function.name !== "propose_single_block") {
      return { ok: false, error: "Model did not return propose_single_block" };
    }
    const parsed = parseToolArgs(singleBlockSchema, call.function.arguments ?? "{}");
    if (!parsed.ok) return { ok: false, error: parsed.error };
    const block = sanitizePlannerBlock({
      ...parsed.data.block,
      clientId: opts.blockToReplace.clientId,
      priority: parsed.data.block.priority ?? opts.blockToReplace.priority,
    });
    return { ok: true, block };
  } catch (e) {
    return { ok: false, error: e instanceof AiRequestError ? e.message : "Regenerate failed" };
  }
}