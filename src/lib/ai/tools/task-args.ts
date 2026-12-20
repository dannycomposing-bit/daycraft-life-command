import { migrateLegacyCategoryId } from "@/lib/lifeos/default-categories";
import { clampStartMinute, formatMinute, minuteFromHourMinute } from "@/lib/lifeos/logic";
import type { LifeState, TaskPriority } from "@/lib/lifeos/types";

export function resolveStartMinute(args: {
  startMinute?: number;
  hour?: number;
  minute?: number;
}): number {
  if (args.startMinute !== undefined) return clampStartMinute(args.startMinute);
  if (args.hour !== undefined) return minuteFromHourMinute(args.hour, args.minute ?? 0);
  return 9 * 60;
}

export function resolveCategoryId(
  args: { categoryId?: string; category?: string },
  _state: LifeState,
): string {
  if (args.categoryId) return args.categoryId;
  if (args.category) return migrateLegacyCategoryId(args.category);
  return "other";
}

export function formatStartForUser(startMinute: number): string {
  return formatMinute(startMinute);
}

export function resolvePriority(p?: TaskPriority): TaskPriority {
  return p ?? "medium";
}