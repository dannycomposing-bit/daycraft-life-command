import { z } from "zod";

export const weeklyReviewNarrativeSchema = z.object({
  overview: z.string(),
  accomplishments: z.string(),
  incomplete: z.string(),
  patterns: z.string(),
  categoryDistribution: z.string(),
  habits: z.string(),
  projects: z.string(),
  risks: z.string(),
  nextWeek: z.string(),
});

export type WeeklyReviewNarrative = z.infer<typeof weeklyReviewNarrativeSchema>;

export const GENERATE_WEEKLY_REVIEW_TOOL = {
  type: "function" as const,
  function: {
    name: "generate_weekly_review_narrative",
    description:
      "Produce narrative interpretation of a weekly review. Use ONLY the verified metrics JSON provided; do not invent numbers.",
    parameters: {
      type: "object",
      properties: {
        overview: { type: "string", description: "Weekly overview" },
        accomplishments: { type: "string", description: "Achievements and meaningful progress" },
        incomplete: { type: "string", description: "Unfinished work and challenges" },
        patterns: { type: "string", description: "Productivity patterns in focus and scheduling" },
        categoryDistribution: { type: "string", description: "Category time analysis" },
        habits: { type: "string", description: "Habit consistency analysis" },
        projects: { type: "string", description: "Project progress and stalls" },
        risks: { type: "string", description: "Overload, overdue, repeated postponements" },
        nextWeek: { type: "string", description: "Specific actionable recommendations" },
      },
      required: [
        "overview",
        "accomplishments",
        "incomplete",
        "patterns",
        "categoryDistribution",
        "habits",
        "projects",
        "risks",
        "nextWeek",
      ],
      additionalProperties: false,
    },
  },
};