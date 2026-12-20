import type { CSSProperties } from "react";
import type { LifeState, UserCategory } from "./types";
import { DEFAULT_USER_CATEGORIES } from "./default-categories";

export interface CategoryStyle {
  id: string;
  label: string;
  short: string;
  color: string;
  /** Tailwind-compatible inline styles for dynamic colors */
  dotStyle: CSSProperties;
  softStyle: CSSProperties;
  borderStyle: CSSProperties;
  textStyle: CSSProperties;
}

function styleFrom(cat: UserCategory): CategoryStyle {
  const c = cat.color;
  return {
    id: cat.id,
    label: cat.name,
    short: cat.name.length > 12 ? `${cat.name.slice(0, 10)}…` : cat.name,
    color: c,
    dotStyle: { backgroundColor: c },
    softStyle: { backgroundColor: `${c}22` },
    borderStyle: { borderColor: c },
    textStyle: { color: c },
  };
}

export function getCategories(state: Pick<LifeState, "categories">): UserCategory[] {
  return state.categories.length > 0 ? state.categories : DEFAULT_USER_CATEGORIES;
}

export function getCategoryStyle(
  state: Pick<LifeState, "categories">,
  id: string,
): CategoryStyle {
  const cat = getCategories(state).find((c) => c.id === id);
  if (!cat) {
    return styleFrom({ id, name: "Other", color: "#9ca3af", icon: "tag" });
  }
  return styleFrom(cat);
}

export function categoryList(state: Pick<LifeState, "categories">): CategoryStyle[] {
  return getCategories(state).map((c) => styleFrom(c));
}