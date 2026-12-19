import { z } from "zod";

export const categorySchema = z.enum(["content", "dev", "skill", "health"]);

export const getTasksSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  done: z.boolean().optional(),
});

export const getDailyScheduleSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const getProductivityStatsSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const createTaskSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hour: z.number().int().min(6).max(23),
  title: z.string().min(1).max(500),
  duration: z.number().int().min(15).max(180).default(60),
  category: categorySchema,
});

export const updateTaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(500).optional(),
  hour: z.number().int().min(6).max(23).optional(),
  duration: z.number().int().min(15).max(180).optional(),
  category: categorySchema.optional(),
  done: z.boolean().optional(),
});

export const completeTaskSchema = z.object({
  id: z.string().min(1),
});

export const createProjectSchema = z.object({
  name: z.string().min(1).max(200),
  category: categorySchema,
  description: z.string().max(2000).default(""),
  progress: z.number().int().min(0).max(100).optional(),
});

export const getProjectsSchema = z.object({}).strict().optional();

export type ToolResult =
  | { ok: true; data: unknown }
  | { ok: false; error: string; code?: string };

export function toolResultContent(result: ToolResult): string {
  return JSON.stringify(result);
}