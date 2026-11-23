export type CategoryId = "content" | "dev" | "skill" | "health";

export interface Task {
  id: string;
  date: string; // yyyy-MM-dd
  hour: number; // 6..23
  title: string;
  duration: number; // minutes
  category: CategoryId;
  done: boolean;
}

export type HabitIcon = "languages" | "guitar" | "dumbbell" | "book";

export interface Habit {
  id: string;
  name: string;
  icon: HabitIcon;
  completedDates: string[];
}

export interface Project {
  id: string;
  name: string;
  category: CategoryId;
  progress: number; // 0..100
  description: string;
}

export type CardStatus = "backlog" | "todo" | "doing" | "done";
export type Priority = "low" | "medium" | "high";

export interface PipelineCard {
  id: string;
  title: string;
  projectId: string;
  status: CardStatus;
  priority: Priority;
}

export interface Note {
  id: string;
  text: string;
  createdAt: number;
}

export interface Review {
  wins: string;
  bottlenecks: string;
  priority: string;
}

export type PomodoroMode = "focus" | "break";

export interface PomodoroState {
  mode: PomodoroMode;
  endsAt: number | null; // epoch ms while running
  remaining: number; // seconds while paused
}

export interface LifeState {
  version: 1;
  tasks: Task[];
  habits: Habit[];
  projects: Project[];
  cards: PipelineCard[];
  notes: Note[];
  focusByDate: Record<string, string>;
  reviews: Record<string, Review>;
  pomodoro: PomodoroState;
  pomodorosByDate: Record<string, number>;
  sidebarCollapsed: boolean;
}
