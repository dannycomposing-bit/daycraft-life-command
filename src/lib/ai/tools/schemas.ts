import { z } from "zod";

export const legacyCategorySchema = z.enum(["content", "dev", "skill", "health"]);
const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const habitIconSchema = z.enum(["languages", "guitar", "dumbbell", "book"]);

export const taskRefSchema = z
  .object({
    id: z.string().min(1).optional(),
    taskQuery: z.string().min(1).max(300).optional(),
    date: dateKey.optional(),
  })
  .refine((v) => Boolean(v.id || v.taskQuery), { message: "Provide id or taskQuery" });

export const projectRefSchema = z
  .object({
    id: z.string().min(1).optional(),
    projectQuery: z.string().min(1).max(200).optional(),
  })
  .refine((v) => Boolean(v.id || v.projectQuery), { message: "Provide id or projectQuery" });

export const habitRefSchema = z
  .object({
    id: z.string().min(1).optional(),
    habitQuery: z.string().min(1).max(200).optional(),
  })
  .refine((v) => Boolean(v.id || v.habitQuery), { message: "Provide id or habitQuery" });

/** @deprecated use queryTasksSchema */
export const getTasksSchema = z.object({
  date: dateKey.optional(),
  done: z.boolean().optional(),
  categoryId: z.string().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
});

export const queryTasksSchema = getTasksSchema.extend({
  overdue: z.boolean().optional(),
  titleContains: z.string().min(1).max(200).optional(),
  weekKey: z.string().regex(/^\d{4}-W\d{2}$/).optional(),
});

/** @deprecated use queryScheduleSchema */
export const getDailyScheduleSchema = z.object({
  date: dateKey.optional(),
});

export const queryScheduleSchema = getDailyScheduleSchema;

export const getProductivityStatsSchema = z.object({
  date: dateKey.optional(),
});

export const queryProjectsSchema = z.object({}).strict().optional();

export const queryHabitsSchema = z.object({}).strict().optional();

export const queryWeeklyMetricsSchema = z.object({
  weekKey: z.string().regex(/^\d{4}-W\d{2}$/).optional(),
  date: dateKey.optional(),
});

export const getProjectsSchema = queryProjectsSchema;

export const createTaskSchema = z
  .object({
    date: dateKey,
    title: z.string().min(1).max(500),
    duration: z.number().int().min(15).max(480).default(60),
    categoryId: z.string().min(1).optional(),
    category: legacyCategorySchema.optional(),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
    startMinute: z.number().int().min(0).max(1439).optional(),
    hour: z.number().int().min(0).max(23).optional(),
    minute: z.number().int().min(0).max(59).optional(),
    projectId: z.string().optional(),
  })
  .refine((v) => v.startMinute !== undefined || v.hour !== undefined, {
    message: "Provide startMinute or hour for scheduling",
  });

export const scheduleTasksSchema = z.object({
  tasks: z.array(createTaskSchema).min(1).max(21),
});

export const updateTaskSchema = taskRefSchema.and(
  z.object({
    title: z.string().min(1).max(500).optional(),
    date: dateKey.optional(),
    duration: z.number().int().min(15).max(480).optional(),
    categoryId: z.string().min(1).optional(),
    category: legacyCategorySchema.optional(),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
    startMinute: z.number().int().min(0).max(1439).optional(),
    hour: z.number().int().min(0).max(23).optional(),
    minute: z.number().int().min(0).max(59).optional(),
    done: z.boolean().optional(),
  }),
);

export const rescheduleTaskSchema = taskRefSchema
  .and(
    z.object({
      date: dateKey.optional(),
      duration: z.number().int().min(15).max(480).optional(),
      startMinute: z.number().int().min(0).max(1439).optional(),
      hour: z.number().int().min(0).max(23).optional(),
      minute: z.number().int().min(0).max(59).optional(),
    }),
  )
  .refine((v) => v.startMinute !== undefined || v.hour !== undefined, {
    message: "Provide new startMinute or hour for reschedule",
  });

export const completeTaskSchema = taskRefSchema;

export const deleteTaskSchema = taskRefSchema;

export const createProjectSchema = z.object({
  name: z.string().min(1).max(200),
  categoryId: z.string().min(1).optional(),
  category: legacyCategorySchema.optional(),
  description: z.string().max(2000).default(""),
  progress: z.number().int().min(0).max(100).optional(),
});

export const updateProjectSchema = projectRefSchema.and(
  z.object({
    name: z.string().min(1).max(200).optional(),
    categoryId: z.string().min(1).optional(),
    category: legacyCategorySchema.optional(),
    description: z.string().max(2000).optional(),
    progress: z.number().int().min(0).max(100).optional(),
  }),
);

export const createHabitSchema = z.object({
  name: z.string().min(1).max(120),
  icon: habitIconSchema.optional(),
});

export const updateHabitSchema = habitRefSchema.and(
  z.object({
    name: z.string().min(1).max(120).optional(),
    icon: habitIconSchema.optional(),
  }),
);

export const createNoteSchema = z.object({
  text: z.string().min(1).max(8000),
});

export type ToolResult =
  | { ok: true; data: unknown }
  | { ok: false; error: string; code?: string; data?: unknown };

export function toolResultContent(result: ToolResult): string {
  return JSON.stringify(result);
}