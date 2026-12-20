import { DEFAULT_USER_CATEGORIES, migrateLegacyCategoryId } from "./default-categories";
import { POMODORO_SECONDS, shiftDateKey, toDateKey } from "./logic";
import { newEntityMeta } from "./sync-bridge";
import type { LifeState, PipelineCard, Task } from "./types";

type Plan = [hour: number, title: string, duration: number, legacyCat: string];

const DEMO_TODAY: Plan[] = [
  [7, "Morning focus — plan the day", 45, "health"],
  [9, "Deep work: main project", 120, "dev"],
  [13, "Lunch + walk", 60, "health"],
  [15, "Music / creative block", 90, "content"],
  [20, "Review & wind down", 45, "skill"],
];

export function createDemoSeed(now: Date): LifeState {
  const today = toDateKey(now);
  const currentMin = now.getHours() * 60 + now.getMinutes();
  const meta = newEntityMeta();
  let n = 0;
  const id = (p: string) => `${p}-${(n++).toString(36)}`;

  const tasks: Task[] = DEMO_TODAY.map(([hour, title, duration, legacy], i) => {
    const startMinute = hour * 60;
    return {
      id: id("t"),
      date: today,
      startMinute,
      title,
      duration,
      categoryId: migrateLegacyCategoryId(legacy),
      done: startMinute + duration <= currentMin && i !== 2,
      priority: i === 1 ? "high" : "medium",
      recurrence: "none",
      ...meta,
    };
  });

  const projects = [
    {
      id: "p-demo",
      name: "Life OS Launch",
      categoryId: "projects",
      progress: 42,
      description: "Demo project — ship your personal command center.",
      ...meta,
    },
  ];

  const cards: PipelineCard[] = [
    {
      id: id("c"),
      title: "Map weekly priorities",
      projectId: "p-demo",
      status: "doing" as const,
      priority: "high" as const,
      ...meta,
    },
  ];

  return {
    version: 3,
    syncFoundation: { migratedAt: null, preMigrationBackupKey: null },
    workspaceMode: "demo",
    categories: DEFAULT_USER_CATEGORIES.map((c) => ({ ...c })),
    schedulePrefs: { focusStartHour: 6, focusEndHour: 23 },
    tasks,
    habits: [
      {
        id: "h-demo-1",
        name: "Morning movement",
        icon: "dumbbell",
        completedDates: [today, shiftDateKey(today, -1)],
        ...meta,
      },
      {
        id: "h-demo-2",
        name: "Deep reading",
        icon: "book",
        completedDates: [shiftDateKey(today, -1)],
        ...meta,
      },
    ],
    projects,
    cards,
    notes: [
      {
        id: id("n"),
        text: "Demo brain dump — replace with your own thoughts.",
        kind: "raw",
        ...meta,
      },
    ],
    focusByDate: { [today]: "Show what a focused day can look like (demo data)" },
    reviews: {},
    weeklyReports: {},
    pomodoro: { mode: "focus", endsAt: null, remaining: POMODORO_SECONDS.focus },
    pomodorosByDate: { [today]: 2 },
    sidebarCollapsed: false,
    onboardingCompleted: true,
  };
}