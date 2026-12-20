import { activeNotes, activeProjects, activeTasks } from "./sync/active-entities";
import type { Note, Project, Task } from "./types";

function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

function similarity(a: string, b: string): number {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.85;
  const wordsA = new Set(na.split(" "));
  const wordsB = new Set(nb.split(" "));
  let inter = 0;
  for (const w of wordsA) if (wordsB.has(w) && w.length > 2) inter += 1;
  const union = wordsA.size + wordsB.size - inter;
  return union ? inter / union : 0;
}

export interface DuplicateHint {
  type: "task" | "project" | "reminder";
  id: string;
  label: string;
  score: number;
}

const TASK_THRESHOLD = 0.72;
const PROJECT_THRESHOLD = 0.75;

export function findDuplicateHints(
  suggestion: { kind: string; title: string; description?: string },
  tasks: readonly Task[],
  projects: readonly Project[],
  notes: readonly Note[],
): DuplicateHint[] {
  const hints: DuplicateHint[] = [];
  const title = suggestion.title;
  const blob = `${title} ${suggestion.description ?? ""}`;

  if (suggestion.kind === "task" || suggestion.kind === "reminder") {
    for (const t of activeTasks(tasks)) {
      const score = Math.max(similarity(title, t.title), similarity(blob, t.title));
      if (score >= TASK_THRESHOLD) hints.push({ type: t.title === title ? "task" : "reminder", id: t.id, label: t.title, score });
    }
  }

  if (suggestion.kind === "project") {
    for (const p of activeProjects(projects)) {
      const score = similarity(title, p.name);
      if (score >= PROJECT_THRESHOLD) hints.push({ type: "project", id: p.id, label: p.name, score });
    }
  }

  if (suggestion.kind === "reminder") {
    for (const n of activeNotes(notes)) {
      if (n.kind !== "reminder" && n.kind !== "raw") continue;
      const score = similarity(title, n.suggestion?.title ?? n.text.slice(0, 80));
      if (score >= TASK_THRESHOLD) hints.push({ type: "reminder", id: n.id, label: n.suggestion?.title ?? n.text.slice(0, 40), score });
    }
  }

  return hints.sort((a, b) => b.score - a.score).slice(0, 5);
}