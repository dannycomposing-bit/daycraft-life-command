import type { CategoryId } from "./types";

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  short: string;
  cssVar: string;
  dot: string;
  text: string;
  soft: string;
  border: string;
  fill: string;
}

// Literal class strings so Tailwind can see every category utility.
export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  content: {
    id: "content",
    label: "Content & YouTube",
    short: "Content",
    cssVar: "var(--cat-content)",
    dot: "bg-cat-content",
    text: "text-cat-content",
    soft: "bg-cat-content/12",
    border: "border-cat-content",
    fill: "bg-cat-content",
  },
  dev: {
    id: "dev",
    label: "Web & Dev Projects",
    short: "Web & Dev",
    cssVar: "var(--cat-dev)",
    dot: "bg-cat-dev",
    text: "text-cat-dev",
    soft: "bg-cat-dev/12",
    border: "border-cat-dev",
    fill: "bg-cat-dev",
  },
  skill: {
    id: "skill",
    label: "Skill Practice",
    short: "Skills",
    cssVar: "var(--cat-skill)",
    dot: "bg-cat-skill",
    text: "text-cat-skill",
    soft: "bg-cat-skill/12",
    border: "border-cat-skill",
    fill: "bg-cat-skill",
  },
  health: {
    id: "health",
    label: "Health & Rest",
    short: "Health",
    cssVar: "var(--cat-health)",
    dot: "bg-cat-health",
    text: "text-cat-health",
    soft: "bg-cat-health/12",
    border: "border-cat-health",
    fill: "bg-cat-health",
  },
};

export const CATEGORY_LIST: CategoryMeta[] = [
  CATEGORIES.content,
  CATEGORIES.dev,
  CATEGORIES.skill,
  CATEGORIES.health,
];
