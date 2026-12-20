import type { CSSProperties } from "react";
import { getCategoryStyle, categoryList } from "./category-ui";
import type { LifeState } from "./types";

export type { CategoryStyle } from "./category-ui";
export { getCategoryStyle, categoryList, getCategories } from "./category-ui";

export function catStyle(state: LifeState, categoryId: string) {
  const s = getCategoryStyle(state, categoryId);
  return {
    label: s.label,
    short: s.short,
    color: s.color,
    dotStyle: s.dotStyle as CSSProperties,
    softStyle: s.softStyle as CSSProperties,
    borderStyle: { borderLeftColor: s.color, borderColor: s.color } as CSSProperties,
    textStyle: s.textStyle as CSSProperties,
  };
}