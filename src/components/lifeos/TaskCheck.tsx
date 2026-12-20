import { Check } from "lucide-react";
import { getCategoryStyle } from "@/lib/lifeos/category-ui";
import type { LifeState } from "@/lib/lifeos/types";
import { cn } from "@/lib/utils";

export function TaskCheck({
  done,
  categoryId,
  state,
  onToggle,
  label,
}: {
  done: boolean;
  categoryId: string;
  state: Pick<LifeState, "categories">;
  onToggle: () => void;
  label: string;
}) {
  const c = getCategoryStyle(state, categoryId);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={cn(
        "grid size-4 shrink-0 place-items-center rounded-full border-[1.5px] transition-all",
        done ? "text-background" : "bg-transparent hover:scale-110",
      )}
      style={done ? { backgroundColor: c.color, borderColor: c.color } : { borderColor: c.color }}
    >
      {done && <Check className="size-2.5" strokeWidth={3.5} />}
    </button>
  );
}