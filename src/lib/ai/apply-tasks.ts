import { addTask } from "@/lib/lifeos/actions";
import { migrateLegacyCategoryId } from "@/lib/lifeos/default-categories";
import { clampStartMinute, minuteFromHourMinute } from "@/lib/lifeos/logic";

export function applySuggestedTasks(
  date: string,
  tasks: {
    hour?: number;
    startMinute?: number;
    title: string;
    duration: number;
    category?: string;
    categoryId?: string;
  }[],
): number {
  let n = 0;
  for (const t of tasks) {
    const startMinute =
      t.startMinute !== undefined ? clampStartMinute(t.startMinute) : minuteFromHourMinute(Math.min(23, Math.max(0, Math.round(t.hour ?? 9))));
    const categoryId = t.categoryId ?? migrateLegacyCategoryId(t.category ?? "other");
    addTask({
      date,
      startMinute,
      title: t.title.trim(),
      duration: Math.min(480, Math.max(15, Math.round(t.duration) || 60)),
      categoryId,
    });
    n += 1;
  }
  return n;
}