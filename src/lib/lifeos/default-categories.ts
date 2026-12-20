import type { UserCategory } from "./types";

/** Default taxonomy — users can edit; builtIn prevents accidental delete without reassignment. */
export const DEFAULT_USER_CATEGORIES: UserCategory[] = [
  { id: "personal", name: "Personal", color: "#a78bfa", icon: "user", builtIn: true },
  { id: "work", name: "Work", color: "#60a5fa", icon: "briefcase", builtIn: true },
  { id: "music", name: "Music & Creativity", color: "#c084fc", icon: "music", builtIn: true },
  { id: "learning", name: "Learning & Education", color: "#fbbf24", icon: "book", builtIn: true },
  { id: "health", name: "Health & Fitness", color: "#4ade80", icon: "heart", builtIn: true },
  { id: "projects", name: "Projects", color: "#38bdf8", icon: "folder", builtIn: true },
  { id: "admin", name: "Administration", color: "#94a3b8", icon: "clipboard", builtIn: true },
  { id: "social", name: "Social & Relationships", color: "#fb7185", icon: "users", builtIn: true },
  { id: "financial", name: "Financial", color: "#34d399", icon: "wallet", builtIn: true },
  { id: "other", name: "Other", color: "#9ca3af", icon: "tag", builtIn: true },
];

const LEGACY_MAP: Record<string, string> = {
  content: "music",
  dev: "projects",
  skill: "learning",
  health: "health",
};

export function migrateLegacyCategoryId(old: string): string {
  return LEGACY_MAP[old] ?? (DEFAULT_USER_CATEGORIES.some((c) => c.id === old) ? old : "other");
}