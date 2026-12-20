import { Link } from "@tanstack/react-router";
import { BookOpen, Check, Dumbbell, Flame, Guitar, Languages, type LucideIcon } from "lucide-react";
import { Panel } from "./Panel";
import { activeHabits } from "@/lib/lifeos/sync/active-entities";
import { useLife } from "@/lib/lifeos/store";
import { computeStreak, lastNDays } from "@/lib/lifeos/logic";
import { toggleHabit } from "@/lib/lifeos/actions";
import type { HabitIcon } from "@/lib/lifeos/types";
import { cn } from "@/lib/utils";

const ICONS: Record<HabitIcon, LucideIcon> = {
  languages: Languages,
  guitar: Guitar,
  dumbbell: Dumbbell,
  book: BookOpen,
};

export function HabitsCard({ today }: { today: string }) {
  const habits = activeHabits(useLife().habits);
  const week = lastNDays(today, 7);
  const doneToday = habits.filter((h) => h.completedDates.includes(today)).length;

  return (
    <Panel
      title="Daily Habits & Skill Streaks"
      icon={<Flame className="size-4" />}
      action={<span className="font-mono text-xs text-muted-foreground">{doneToday}/{habits.length}</span>}
      bodyClassName="p-2"
    >
      {habits.length === 0 ? (
        <p className="px-2 py-4 text-center text-xs text-subtle">
          No habits yet. Add them in{" "}
          <Link to="/settings" className="text-signal hover:underline">
            Settings
          </Link>{" "}
          or load demo data.
        </p>
      ) : (
      <ul className="space-y-0.5">
        {habits.map((h) => {
          const Icon = ICONS[h.icon];
          const done = h.completedDates.includes(today);
          const streak = computeStreak(h.completedDates, today);
          return (
            <li key={h.id}>
              <button
                type="button"
                onClick={() => toggleHabit(h.id, today)}
                aria-pressed={done}
                className="group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-accent/50"
              >
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-md border-[1.5px] transition-all",
                    done ? "border-cat-health bg-cat-health text-background" : "border-input group-hover:border-muted-foreground",
                  )}
                >
                  {done && <Check className="size-3" strokeWidth={3.5} />}
                </span>
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-sm", done ? "text-muted-foreground" : "text-foreground")}>
                    {h.name}
                  </span>
                  <span className="mt-1 flex gap-1">
                    {week.map((d) => (
                      <span
                        key={d}
                        className={cn(
                          "h-1 w-3 rounded-full",
                          h.completedDates.includes(d) ? "bg-cat-health/80" : "bg-muted",
                        )}
                      />
                    ))}
                  </span>
                </span>
                <span
                  className={cn(
                    "flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-xs tabular-nums",
                    streak > 0 ? "bg-signal/10 text-signal" : "bg-muted text-subtle",
                  )}
                  title={`${streak}-day streak`}
                >
                  <Flame className="size-3" />
                  {streak}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      )}
    </Panel>
  );
}
