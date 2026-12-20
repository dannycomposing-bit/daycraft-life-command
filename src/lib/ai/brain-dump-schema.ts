import { z } from "zod";
import { migrateLegacyCategoryId } from "@/lib/lifeos/default-categories";
import type { BrainDumpSuggestion, LifeState, NoteKind } from "@/lib/lifeos/types";

export const classificationKindSchema = z.enum([
  "task",
  "project",
  "habit",
  "idea",
  "reminder",
  "journal",
  "deferred",
]);

const entrySchema = z.object({
  noteId: z.string().min(1),
  kind: classificationKindSchema,
  title: z.string().min(1).max(500),
  description: z.string().max(4000).default(""),
  categoryId: z.string().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dueMinute: z.number().int().min(0).max(1439).optional(),
  startMinute: z.number().int().min(0).max(1439).optional(),
  duration: z.number().int().min(15).max(480).optional(),
  projectId: z.string().optional(),
  nextAction: z.string().max(1000).optional(),
  uncertain: z.boolean().default(false),
});

export const classifyBrainEntriesSchema = z.object({
  entries: z.array(entrySchema).min(1),
});

export type ClassifyBrainEntriesPayload = z.infer<typeof classifyBrainEntriesSchema>;

export const CLASSIFY_BRAIN_ENTRIES_TOOL = {
  type: "function" as const,
  function: {
    name: "classify_brain_entries",
    description: "Classify brain dump captures into structured suggestions for user review.",
    parameters: {
      type: "object",
      properties: {
        entries: {
          type: "array",
          items: {
            type: "object",
            properties: {
              noteId: { type: "string" },
              kind: {
                type: "string",
                enum: ["task", "project", "habit", "idea", "reminder", "journal", "deferred"],
              },
              title: { type: "string" },
              description: { type: "string" },
              categoryId: { type: "string" },
              priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
              dueDate: { type: "string" },
              dueMinute: { type: "integer", minimum: 0, maximum: 1439 },
              startMinute: { type: "integer", minimum: 0, maximum: 1439 },
              duration: { type: "integer", minimum: 15, maximum: 480 },
              projectId: { type: "string" },
              nextAction: { type: "string" },
              uncertain: { type: "boolean" },
            },
            required: ["noteId", "kind", "title"],
            additionalProperties: false,
          },
        },
      },
      required: ["entries"],
      additionalProperties: false,
    },
  },
};

export function mapEntryToSuggestion(
  state: LifeState,
  entry: z.infer<typeof entrySchema>,
): BrainDumpSuggestion {
  const categoryId = entry.categoryId
    ? state.categories.some((c) => c.id === entry.categoryId)
      ? entry.categoryId
      : migrateLegacyCategoryId(entry.categoryId)
    : undefined;
  const projectId =
    entry.projectId && state.projects.some((p) => p.id === entry.projectId && p.deletedAt == null)
      ? entry.projectId
      : undefined;
  return {
    kind: entry.kind as NoteKind,
    title: entry.title.trim(),
    description: entry.description,
    categoryId,
    priority: entry.priority,
    dueDate: entry.dueDate,
    dueMinute: entry.dueMinute,
    startMinute: entry.startMinute,
    duration: entry.duration,
    projectId,
    nextAction: entry.nextAction,
    uncertain: entry.uncertain,
  };
}