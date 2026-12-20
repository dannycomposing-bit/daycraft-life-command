import { z } from "zod";
import { createChatCompletion, AiRequestError } from "./client";
import type { ChatCompletionMessage } from "./api-types";
import { BRAIN_DUMP_SYSTEM_PROMPT, buildBrainDumpContext } from "./brain-dump-context";
import {
  CLASSIFY_BRAIN_ENTRIES_TOOL,
  classifyBrainEntriesSchema,
  mapEntryToSuggestion,
  type ClassifyBrainEntriesPayload,
} from "./brain-dump-schema";
import type { BrainDumpSuggestion, LifeState } from "@/lib/lifeos/types";

export type AnalyzeBrainDumpResult =
  | { ok: true; results: { noteId: string; suggestion: BrainDumpSuggestion }[] }
  | { ok: false; error: string; code?: string };

function parseToolArgs<T>(schema: z.ZodType<T>, argsJson: string): { ok: true; data: T } | { ok: false; error: string } {
  try {
    const json = JSON.parse(argsJson) as unknown;
    const parsed = schema.safeParse(json);
    if (!parsed.success) return { ok: false, error: parsed.error.flatten().formErrors.join("; ") || "Invalid shape" };
    return { ok: true, data: parsed.data };
  } catch {
    return { ok: false, error: "Invalid JSON in model tool output" };
  }
}

export async function analyzeBrainDumpEntries(opts: {
  state: LifeState;
  noteIds: string[];
  baseUrl: string;
  apiKey: string;
  model: string;
  now?: Date;
  signal?: AbortSignal;
}): Promise<AnalyzeBrainDumpResult> {
  if (opts.noteIds.length === 0) return { ok: false, error: "No entries to analyze", code: "empty" };

  const now = opts.now ?? new Date();
  const ctx = buildBrainDumpContext(opts.state, now, opts.noteIds);
  const messages: ChatCompletionMessage[] = [
    { role: "system", content: BRAIN_DUMP_SYSTEM_PROMPT },
    { role: "user", content: `Classify each capture below.\n\n${ctx}` },
  ];

  try {
    const response = await createChatCompletion({
      baseUrl: opts.baseUrl,
      apiKey: opts.apiKey,
      model: opts.model,
      messages,
      maxTokens: 4096,
      signal: opts.signal,
      tools: [CLASSIFY_BRAIN_ENTRIES_TOOL],
      toolChoice: { type: "function", function: { name: "classify_brain_entries" } },
    });

    const call = response.choices?.[0]?.message?.tool_calls?.[0];
    if (!call || call.function.name !== "classify_brain_entries") {
      return { ok: false, error: "Model did not return classify_brain_entries", code: "no_tool" };
    }

    const parsed = parseToolArgs(classifyBrainEntriesSchema, call.function.arguments ?? "{}");
    if (!parsed.ok) return { ok: false, error: parsed.error, code: "validation" };

    return mapPayloadToResults(opts.state, opts.noteIds, parsed.data);
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    return { ok: false, error: e instanceof AiRequestError ? e.message : "Analysis failed", code: "network" };
  }
}

export function mapPayloadToResults(
  state: LifeState,
  requestedIds: string[],
  payload: ClassifyBrainEntriesPayload,
): AnalyzeBrainDumpResult {
  const requested = new Set(requestedIds);
  const results: { noteId: string; suggestion: BrainDumpSuggestion }[] = [];

  for (const entry of payload.entries) {
    if (!requested.has(entry.noteId)) continue;
    results.push({ noteId: entry.noteId, suggestion: mapEntryToSuggestion(state, entry) });
  }

  for (const id of requestedIds) {
    if (!results.some((r) => r.noteId === id)) {
      return { ok: false, error: `Model omitted classification for note ${id}`, code: "incomplete" };
    }
  }

  return { ok: true, results };
}