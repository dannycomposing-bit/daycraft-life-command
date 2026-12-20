import { formatMinute } from "@/lib/lifeos/logic";
import type { LifeOsToolName } from "../tools/definitions";
import { formatStartForUser, resolveStartMinute } from "../tools/task-args";

export function describePreparedAction(name: LifeOsToolName, data: Record<string, unknown>): string[] {
  switch (name) {
    case "create_task":
    case "schedule_task": {
      const start = resolveStartMinute(data as Parameters<typeof resolveStartMinute>[0]);
      return [
        `Create task "${String(data.title)}" on ${String(data.date)} at ${formatStartForUser(start)} (${String(data.duration ?? 60)}m)`,
      ];
    }
    case "schedule_tasks": {
      const tasks = (data.tasks as { title: string; date: string }[]) ?? [];
      return [`Schedule ${tasks.length} tasks`, ...tasks.slice(0, 8).map((t) => `· ${t.date} — ${t.title}`)];
    }
    case "update_task": {
      const parts = [`Update task ${String(data.id)}`];
      if (data.title) parts.push(`title → "${String(data.title)}"`);
      if (data.duration) parts.push(`duration → ${String(data.duration)}m`);
      if (data.startMinute !== undefined || data.hour !== undefined) {
        parts.push(`time → ${formatStartForUser(resolveStartMinute(data as Parameters<typeof resolveStartMinute>[0]))}`);
      }
      if (data.date) parts.push(`date → ${String(data.date)}`);
      return parts;
    }
    case "reschedule_task": {
      const start = resolveStartMinute(data as Parameters<typeof resolveStartMinute>[0]);
      return [`Reschedule task ${String(data.id)} to ${String(data.date ?? "(same day)")} at ${formatStartForUser(start)}`];
    }
    case "complete_task":
      return [`Mark task ${String(data.id)} as completed`];
    case "delete_task":
      return [`Delete task ${String(data.id)} permanently`];
    case "create_project":
      return [`Create project "${String(data.name)}"`];
    case "update_project": {
      const parts = [`Update project ${String(data.id)}`];
      if (data.name) parts.push(`name → "${String(data.name)}"`);
      if (data.progress !== undefined) parts.push(`progress → ${String(data.progress)}%`);
      return parts;
    }
    case "create_habit":
      return [`Create habit "${String(data.name)}"`];
    case "update_habit":
      return [`Update habit ${String(data.id)}`];
    case "create_note":
      return [`Capture note (${String((data.text as string)?.length ?? 0)} chars)`];
    default:
      return [name];
  }
}

export function formatTaskListLine(title: string, date: string, startMinute: number): string {
  return `${date} ${formatMinute(startMinute)} — ${title}`;
}