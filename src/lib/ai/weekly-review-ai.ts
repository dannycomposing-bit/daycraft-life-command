import { z } from "zod";
import { AiRequestError, createChatCompletion } from "./client";
import type { ChatCompletionMessage } from "./api-types";
import {
  GENERATE_WEEKLY_REVIEW_TOOL,
  weeklyReviewNarrativeSchema,
  type WeeklyReviewNarrative,
} from "./weekly-review-schema";
import type { WeeklyMetrics } from "@/lib/lifeos/weekly-metrics";
import type { WeeklyReport } from "@/lib/lifeos/types";
import { snapshotMetrics } from "@/lib/lifeos/weekly-metrics";

export const WEEKLY_REVIEW_SYSTEM = `You are the Life OS weekly review coach. You interpret VERIFIED metrics supplied in JSON.

Rules:
- Never invent counts, percentages, hours, or dates not present in the metrics.
- If insufficientData is true, say conclusions are tentative and encourage more tracking next week.
- Distinguish interpretation from raw metrics (refer to numbers exactly as given).
- Be specific and actionable in nextWeek recommendations.
- Reply ONLY by calling generate_weekly_review_narrative.`;

export type GenerateWeeklyReviewResult =
  | { ok: true; report: WeeklyReport; narrative: WeeklyReviewNarrative }
  | { ok: false; error: string; code?: string };

function parseToolArgs(argsJson: string) {
  try {
    const json = JSON.parse(argsJson) as unknown;
    const parsed = weeklyReviewNarrativeSchema.safeParse(json);
    if (!parsed.success) return { ok: false as const, error: parsed.error.flatten().formErrors.join("; ") };
    return { ok: true as const, data: parsed.data };
  } catch {
    return { ok: false as const, error: "Invalid JSON from model" };
  }
}

export async function generateWeeklyReviewNarrative(opts: {
  metrics: WeeklyMetrics;
  baseUrl: string;
  apiKey: string;
  model: string;
  signal?: AbortSignal;
}): Promise<GenerateWeeklyReviewResult> {
  const messages: ChatCompletionMessage[] = [
    { role: "system", content: WEEKLY_REVIEW_SYSTEM },
    {
      role: "user",
      content: `Interpret this week (${opts.metrics.weekKey}). Metrics JSON (authoritative):\n${JSON.stringify(opts.metrics, null, 2)}`,
    },
  ];

  try {
    const response = await createChatCompletion({
      baseUrl: opts.baseUrl,
      apiKey: opts.apiKey,
      model: opts.model,
      messages,
      maxTokens: 4096,
      signal: opts.signal,
      tools: [GENERATE_WEEKLY_REVIEW_TOOL],
      toolChoice: { type: "function", function: { name: "generate_weekly_review_narrative" } },
    });

    const call = response.choices?.[0]?.message?.tool_calls?.[0];
    if (!call || call.function.name !== "generate_weekly_review_narrative") {
      return { ok: false, error: "Model did not return generate_weekly_review_narrative", code: "no_tool" };
    }

    const parsed = parseToolArgs(call.function.arguments ?? "{}");
    if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation" };

    const narrative = parsed.data;
    const report: WeeklyReport = {
      weekKey: opts.metrics.weekKey,
      generatedAt: Date.now(),
      overview: narrative.overview,
      accomplishments: narrative.accomplishments,
      incomplete: narrative.incomplete,
      patterns: narrative.patterns,
      categoryDistribution: narrative.categoryDistribution,
      habits: narrative.habits,
      projects: narrative.projects,
      risks: narrative.risks,
      nextWeek: narrative.nextWeek,
      sourceStats: snapshotMetrics(opts.metrics),
    };

    return { ok: true, report, narrative };
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    return { ok: false, error: e instanceof AiRequestError ? e.message : "Weekly review failed", code: "network" };
  }
}