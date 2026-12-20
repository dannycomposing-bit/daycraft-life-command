import { z } from "zod";
import { sanitizePlannerBlock, type PlannerBlock } from "@/lib/lifeos/planner";
import type { DayPlannerMode } from "@/lib/lifeos/planner";

export const plannerBlockSchema = z.object({
  title: z.string().min(1).max(500),
  startMinute: z.number().int().min(0).max(1439),
  duration: z.number().int().min(15).max(480),
  categoryId: z.string().min(1),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  sourceTaskId: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

export const proposeDayPlanSchema = z.object({
  summary: z.string(),
  decisions: z.array(z.string()),
  blocks: z.array(plannerBlockSchema),
  unscheduled: z
    .array(
      z.object({
        title: z.string(),
        reason: z.string(),
      }),
    )
    .default([]),
  overload: z.boolean().default(false),
  postponeSuggestions: z.array(z.string()).default([]),
});

export type ProposeDayPlanPayload = z.infer<typeof proposeDayPlanSchema>;

export interface DayPlanDraft {
  mode: DayPlannerMode;
  planDate: string;
  summary: string;
  decisions: string[];
  blocks: PlannerBlock[];
  unscheduled: { title: string; reason: string }[];
  overload: boolean;
  postponeSuggestions: string[];
}

export function mapAiPlanToDraft(
  mode: DayPlannerMode,
  planDate: string,
  raw: ProposeDayPlanPayload,
): DayPlanDraft {
  const blocks = raw.blocks.map((b, i) =>
    sanitizePlannerBlock({
      clientId: `ai-${i}-${Date.now().toString(36)}`,
      title: b.title,
      startMinute: b.startMinute,
      duration: b.duration,
      categoryId: b.categoryId,
      priority: b.priority ?? "medium",
      sourceTaskId: b.sourceTaskId,
      notes: b.notes,
    }),
  );
  return {
    mode,
    planDate,
    summary: raw.summary,
    decisions: raw.decisions,
    blocks,
    unscheduled: raw.unscheduled,
    overload: raw.overload,
    postponeSuggestions: raw.postponeSuggestions,
  };
}

export const PROPOSE_DAY_PLAN_TOOL = {
  type: "function" as const,
  function: {
    name: "propose_day_plan",
    description:
      "Return a complete proposed schedule for the user to preview. Never claim tasks were created. Respect locked existing blocks.",
    parameters: {
      type: "object",
      properties: {
        summary: { type: "string", description: "Short overview of the plan" },
        decisions: { type: "array", items: { type: "string" }, description: "Key scheduling decisions" },
        blocks: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              startMinute: { type: "integer", minimum: 0, maximum: 1439 },
              duration: { type: "integer", minimum: 15, maximum: 480 },
              categoryId: { type: "string" },
              priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
              sourceTaskId: { type: "string", description: "When rescheduling an existing task" },
              notes: { type: "string" },
            },
            required: ["title", "startMinute", "duration", "categoryId"],
            additionalProperties: false,
          },
        },
        unscheduled: {
          type: "array",
          items: {
            type: "object",
            properties: { title: { type: "string" }, reason: { type: "string" } },
            required: ["title", "reason"],
          },
        },
        overload: { type: "boolean" },
        postponeSuggestions: { type: "array", items: { type: "string" } },
      },
      required: ["summary", "decisions", "blocks"],
      additionalProperties: false,
    },
  },
};

export const REGENERATE_BLOCK_TOOL = {
  type: "function" as const,
  function: {
    name: "propose_single_block",
    description: "Replace one proposed block with an improved time/title/duration.",
    parameters: {
      type: "object",
      properties: {
        block: plannerBlockSchema,
        note: { type: "string" },
      },
      required: ["block"],
      additionalProperties: false,
    },
  },
};