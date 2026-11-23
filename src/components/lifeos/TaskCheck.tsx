import { Check } from "lucide-react";
import { CATEGORIES } from "@/lib/lifeos/categories";
import type { CategoryId } from "@/lib/lifeos/types";
import { cn } from "@/lib/utils";

export function TaskCheck({
  done,
  category,
  onToggle,
  label,
}: {
  done: boolean;
  category: CategoryId;
  onToggle: () => void;
  label: string;
}) {
  const c = CATEGORIES[category];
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
        c.border,
        done ? cn(c.fill, "text-background") : "bg-transparent hover:scale-110",
      )}
    >
      {done && <Check className="size-2.5" strokeWidth={3.5} />}
    </button>
  );
}
