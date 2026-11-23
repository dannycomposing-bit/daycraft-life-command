import { POMODORO_SECONDS, shiftDateKey, toDateKey } from "./logic";
import type { CategoryId, LifeState, PipelineCard, Task } from "./types";

type Plan = [hour: number, title: string, duration: number, category: CategoryId];

const TODAY_PLAN: Plan[] = [
  [6, "Morning walk + sunlight", 45, "health"],
  [7, "IELTS Reading — 2 passages (Target 7.0)", 60, "skill"],
  [8, "Falah Rice — product grid & filters", 120, "dev"],
  [10, "Script SciFiCheckpoint: Interstellar ending", 90, "content"],
  [12, "Lunch & offline break", 60, "health"],
  [13, "Edit 3 gaming shorts", 90, "content"],
  [15, "Blender: low-poly rice sack asset", 90, "dev"],
  [17, "Guitar — chord transitions & a new riff", 45, "skill"],
  [18, "Workout — push day", 60, "health"],
  [20, "Thumbnail design for ep. 14", 60, "content"],
  [21, "Deep reading — Atomic Habits", 45, "skill"],
  [22, "Wind down, plan tomorrow", 30, "health"],
];

const WEEK_TEMPLATE: Plan[] = [
  [6, "Morning walk", 45, "health"],
  [7, "English study — listening & vocab", 60, "skill"],
  [9, "Deep work: client website", 120, "dev"],
  [12, "Lunch & rest", 60, "health"],
  [14, "YouTube scripting / editing", 120, "content"],
  [17, "Guitar practice", 45, "skill"],
  [19, "Gaming shorts batch", 60, "content"],
  [21, "Deep reading", 45, "skill"],
];

export function createSeed(now: Date): LifeState {
  const today = toDateKey(now);
  const currentHour = now.getHours() + now.getMinutes() / 60;
  let n = 0;
  const id = (p: string) => `${p}-${(n++).toString(36)}`;

  const tasks: Task[] = TODAY_PLAN.map(([hour, title, duration, category], i) => ({
    id: id("t"),
    date: today,
    hour,
    title,
    duration,
    category,
    // Finished blocks are done, except one realistic miss.
    done: hour + duration / 60 <= currentHour && i !== 5,
  }));

  for (let d = 1; d <= 6; d++) {
    const date = shiftDateKey(today, -d);
    WEEK_TEMPLATE.forEach(([hour, title, duration, category], i) => {
      if ((d + i) % 7 === 3) return; // some days have fewer blocks
      tasks.push({
        id: id("t"),
        date,
        hour,
        title,
        duration,
        category,
        done: (d * 3 + i) % 5 !== 0,
      });
    });
  }

  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => shiftDateKey(today, -(from + i)));

  const projects = [
    {
      id: "p-scifi",
      name: "SciFiCheckpoint YouTube",
      category: "content" as const,
      progress: 62,
      description: "Long-form sci-fi film breakdowns. Goal: weekly uploads.",
    },
    {
      id: "p-gaming",
      name: "Gaming Shorts Channel",
      category: "content" as const,
      progress: 38,
      description: "Daily vertical clips. Goal: 1k subscribers.",
    },
    {
      id: "p-falah",
      name: "Falah Rice Website",
      category: "dev" as const,
      progress: 74,
      description: "Bilingual storefront for a rice brand, launching soon.",
    },
    {
      id: "p-3d",
      name: "3D Assets & Web Design",
      category: "dev" as const,
      progress: 45,
      description: "Blender asset packs + Three.js portfolio pieces.",
    },
  ];

  const card = (
    title: string,
    projectId: string,
    status: PipelineCard["status"],
    priority: PipelineCard["priority"] = "medium",
  ): PipelineCard => ({ id: id("c"), title, projectId, status, priority });

  const cards: PipelineCard[] = [
    card("Script: Interstellar ending explained", "p-scifi", "doing", "high"),
    card("Record voiceover for ep. 14", "p-scifi", "todo"),
    card("Thumbnail A/B test", "p-scifi", "backlog", "low"),
    card("Publish ep. 13 — Dune timeline", "p-scifi", "done"),
    card("Edit 3 Elden Ring shorts", "p-gaming", "doing"),
    card("Find trending audio for this week", "p-gaming", "todo", "low"),
    card("Batch record 10 clips", "p-gaming", "backlog"),
    card("Product grid & filters", "p-falah", "doing", "high"),
    card("Client brief for product photos", "p-falah", "todo", "high"),
    card("Persian RTL checkout flow", "p-falah", "backlog", "high"),
    card("Homepage hero section", "p-falah", "done"),
    card("Low-poly rice sack asset", "p-3d", "doing"),
    card("Portfolio case study write-up", "p-3d", "todo"),
    card("Three.js product viewer", "p-3d", "backlog"),
  ];

  const minutesAgo = (m: number) => now.getTime() - m * 60_000;

  return {
    version: 1,
    tasks,
    habits: [
      { id: "h-english", name: "English Study (Target 7.0)", icon: "languages", completedDates: range(0, 13) },
      { id: "h-guitar", name: "Guitar & Music Practice", icon: "guitar", completedDates: range(1, 5) },
      { id: "h-workout", name: "Workout / Walk", icon: "dumbbell", completedDates: [...range(0, 2), ...range(4, 9)] },
      { id: "h-reading", name: "Deep Reading", icon: "book", completedDates: range(1, 8) },
    ],
    projects,
    cards,
    notes: [
      { id: id("n"), text: "ایده ویدیو: مقایسه پایان‌بندی Interstellar با کتاب", createdAt: minutesAgo(25) },
      { id: id("n"), text: "Ask Falah client for high-res product photos by Thursday", createdAt: minutesAgo(140) },
      { id: id("n"), text: "خرید سیم گیتار جدید 🎸", createdAt: minutesAgo(300) },
    ],
    focusByDate: {
      [today]: "Ship the Falah Rice product grid & lock the ep. 14 script",
    },
    reviews: {
      [shiftDateKey(today, -1)]: {
        wins: "Finished the homepage hero and published ep. 13.",
        bottlenecks: "Lost an hour to notifications in the afternoon.",
        priority: "Product grid for Falah Rice.",
      },
    },
    pomodoro: { mode: "focus", endsAt: null, remaining: POMODORO_SECONDS.focus },
    pomodorosByDate: { [today]: 3 },
    sidebarCollapsed: false,
  };
}
