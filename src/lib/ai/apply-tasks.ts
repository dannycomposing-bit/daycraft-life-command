import { addTask } from "@/lib/lifeos/actions";
import type { CategoryId } from "@/lib/lifeos/types";

const CATS = new Set<CategoryId>(["content", "dev", "skill", "health"]);

export function applySuggestedTasks(
  date: string,
  tasks: { hour: number; title: string; duration: number; category: string }[],
): number {
  let n = 0;
  for (const t of tasks) {
    const category = CATS.has(t.category as CategoryId) ? (t.category as CategoryId) : "dev";
    addTask({
      date,
      hour: Math.min(23, Math.max(6, Math.round(t.hour))),
      title: t.title.trim(),
      duration: Math.min(180, Math.max(15, Math.round(t.duration) || 60)),
      category,
    });
    n += 1;
  }
  return n;
}