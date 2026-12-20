import { describe, expect, it } from "vitest";
import { weeklyReviewNarrativeSchema } from "./weekly-review-schema";

describe("weekly review narrative schema", () => {
  it("accepts a full narrative payload", () => {
    const result = weeklyReviewNarrativeSchema.safeParse({
      overview: "Solid week.",
      accomplishments: "Shipped feature.",
      incomplete: "Two tasks rolled.",
      patterns: "Morning focus.",
      categoryDistribution: "Most time in projects.",
      habits: "Good except weekends.",
      projects: "Alpha at 60%.",
      risks: "Overload Wednesday.",
      nextWeek: "Block deep work Tuesday.",
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing required fields", () => {
    const result = weeklyReviewNarrativeSchema.safeParse({ overview: "Only one field" });
    expect(result.success).toBe(false);
  });
});