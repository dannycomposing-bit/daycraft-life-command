import { getCategoryStyle } from "@/lib/lifeos/category-ui";
import type { LifeState } from "@/lib/lifeos/types";
import { cn } from "@/lib/utils";

export function CategoryDot({
  state,
  categoryId,
  className,
}: {
  state: LifeState;
  categoryId: string;
  className?: string;
}) {
  const s = getCategoryStyle(state, categoryId);
  return <span className={cn("size-2 shrink-0 rounded-sm", className)} style={s.dotStyle} />;
}