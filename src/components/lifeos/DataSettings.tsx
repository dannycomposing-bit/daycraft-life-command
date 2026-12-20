import { useRef, useState } from "react";
import { Download, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "./Panel";
import {
  addCategory,
  addHabit,
  addProject,
  copyDaySchedule,
  deleteCategory,
  deleteHabit,
  deleteProject,
  updateCategory,
  updateHabit,
  updateProject,
} from "@/lib/lifeos/actions";
import { categoryList } from "@/lib/lifeos/categories";
import { shiftDateKey, toDateKey } from "@/lib/lifeos/logic";
import { exportLifeState, isLifeState, replaceLifeState, resetToEmpty, resetToSample } from "@/lib/lifeos/store";
import type { HabitIcon } from "@/lib/lifeos/types";
import { activeHabits, activeProjects, activeTasks } from "@/lib/lifeos/sync/active-entities";
import { useLife } from "@/lib/lifeos/store";
import { cn } from "@/lib/utils";

const HABIT_ICONS: { id: HabitIcon; label: string }[] = [
  { id: "languages", label: "Language" },
  { id: "guitar", label: "Music" },
  { id: "dumbbell", label: "Fitness" },
  { id: "book", label: "Reading" },
];

export function DataSettings() {
  const state = useLife();
  const fileRef = useRef<HTMLInputElement>(null);
  const today = toDateKey(new Date());
  const yesterday = shiftDateKey(today, -1);

  const [habitName, setHabitName] = useState("");
  const [habitIcon, setHabitIcon] = useState<HabitIcon>("languages");
  const [projectName, setProjectName] = useState("");
  const cats = categoryList(state);
  const [projectCat, setProjectCat] = useState("projects");
  const [projectDesc, setProjectDesc] = useState("");
  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState("#6366f1");

  const exportJson = () => {
    const data = exportLifeState();
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `life-os-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Backup downloaded");
  };

  const importJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as unknown;
        if (!isLifeState(parsed)) throw new Error("Invalid format");
        replaceLifeState(parsed);
        toast.success("Data imported");
      } catch {
        toast.error("Import failed", { description: "Expected a Life OS v2 JSON backup." });
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <Panel title="Backup & workspace">
        <p className="text-sm text-muted-foreground">
          داده‌ها فقط روی این مرورگر ذخیره می‌شوند. قبل از پاک کردن cache، حتماً export بگیرید.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"
          >
            <Download className="size-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-xs text-foreground hover:bg-accent"
          >
            <Upload className="size-3.5" />
            Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importJson(f);
              e.target.value = "";
            }}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Copy yesterday's schedule to today? Existing tasks today will stay.")) {
                copyDaySchedule(yesterday, today);
                toast.success("Schedule copied from yesterday");
              }
            }}
            className="h-8 rounded-md border border-border px-3 text-xs hover:bg-accent"
          >
            Copy yesterday → today
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Replace all data with empty workspace?")) resetToEmpty();
            }}
            className="h-8 rounded-md border border-border px-3 text-xs text-muted-foreground hover:bg-accent"
          >
            Empty workspace
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Load demo sample data? Current data will be replaced.")) resetToSample();
            }}
            className="h-8 rounded-md border border-border px-3 text-xs text-muted-foreground hover:bg-accent"
          >
            Load demo sample
          </button>
        </div>
      </Panel>

      <Panel title="Task categories">
        <p className="text-sm text-muted-foreground">Customize colors and names. Built-in categories can be renamed; deletion reassigns tasks to another category.</p>
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const id = addCategory({ name: newCatName, color: newCatColor, icon: "tag" });
            if (id) {
              setNewCatName("");
              toast.success("Category added");
            }
          }}
        >
          <input
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="New category name"
            className="h-9 min-w-[10rem] flex-1 rounded-md border border-input bg-surface px-3 text-sm"
          />
          <input
            type="color"
            value={newCatColor}
            onChange={(e) => setNewCatColor(e.target.value)}
            aria-label="Category color"
            className="h-9 w-12 cursor-pointer rounded-md border border-input bg-surface"
          />
          <button type="submit" disabled={!newCatName.trim()} className="h-9 rounded-md bg-secondary px-3 text-xs">
            Add category
          </button>
        </form>
        <ul className="mt-4 space-y-2">
          {cats.map((c) => {
            const raw = state.categories.find((x) => x.id === c.id);
            const inUse =
              activeTasks(state.tasks).some((t) => t.categoryId === c.id) ||
              activeProjects(state.projects).some((p) => p.categoryId === c.id);
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2">
                <span className="size-3 rounded-sm" style={c.dotStyle} />
                <input
                  defaultValue={c.label}
                  onBlur={(e) => updateCategory(c.id, { name: e.target.value })}
                  className="min-w-[8rem] flex-1 bg-transparent text-sm focus:outline-none"
                />
                <input
                  type="color"
                  defaultValue={raw?.color ?? c.color}
                  onChange={(e) => updateCategory(c.id, { color: e.target.value })}
                  aria-label={`Color for ${c.label}`}
                  className="h-8 w-10 cursor-pointer rounded border border-input"
                />
                {!raw?.builtIn && (
                  <button
                    type="button"
                    disabled={inUse && cats.length < 2}
                    title={inUse ? "Reassigns tasks to Other" : "Delete category"}
                    onClick={() => {
                      if (inUse && !window.confirm(`Delete "${c.label}"? Tasks will move to Other.`)) return;
                      deleteCategory(c.id, "other");
                      toast.success("Category removed");
                    }}
                    className="text-subtle hover:text-destructive disabled:opacity-30"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel title="Habits">
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addHabit({ name: habitName, icon: habitIcon });
            setHabitName("");
            toast.success("Habit added");
          }}
        >
          <input
            value={habitName}
            onChange={(e) => setHabitName(e.target.value)}
            placeholder="New habit name"
            dir="auto"
            className="h-9 min-w-[12rem] flex-1 rounded-md border border-input bg-surface px-3 text-sm"
          />
          <select
            value={habitIcon}
            onChange={(e) => setHabitIcon(e.target.value as HabitIcon)}
            className="h-9 rounded-md border border-input bg-surface px-2 text-sm"
          >
            {HABIT_ICONS.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
          <button type="submit" disabled={!habitName.trim()} className="inline-flex h-9 items-center gap-1 rounded-md bg-secondary px-3 text-xs">
            <Plus className="size-3.5" />
            Add
          </button>
        </form>
        {activeHabits(state.habits).length === 0 ? (
          <p className="mt-4 text-xs text-subtle">No habits yet — add one or load demo data.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {activeHabits(state.habits).map((h) => (
              <li key={h.id} className="flex items-center gap-2 rounded-lg border border-border px-2 py-1.5">
                <input
                  defaultValue={h.name}
                  dir="auto"
                  onBlur={(e) => updateHabit(h.id, { name: e.target.value })}
                  className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none"
                />
                <select
                  defaultValue={h.icon}
                  onChange={(e) => updateHabit(h.id, { icon: e.target.value as HabitIcon })}
                  className="h-7 rounded border border-input bg-surface px-1 text-[11px]"
                >
                  {HABIT_ICONS.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => deleteHabit(h.id)}
                  className="rounded p-1 text-subtle hover:text-destructive"
                  aria-label="Delete habit"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Projects">
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            addProject({ name: projectName, categoryId: projectCat, description: projectDesc });
            setProjectName("");
            setProjectDesc("");
            toast.success("Project added");
          }}
        >
          <input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="Project name"
            dir="auto"
            className="h-9 w-full rounded-md border border-input bg-surface px-3 text-sm"
          />
          <textarea
            value={projectDesc}
            onChange={(e) => setProjectDesc(e.target.value)}
            placeholder="Short description"
            dir="auto"
            rows={2}
            className="w-full rounded-md border border-input bg-surface px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <select
              value={projectCat}
              onChange={(e) => setProjectCat(e.target.value)}
              className="h-9 rounded-md border border-input bg-surface px-2 text-sm"
            >
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <button type="submit" disabled={!projectName.trim()} className="h-9 rounded-md bg-secondary px-3 text-xs">
              Add project
            </button>
          </div>
        </form>
        {activeProjects(state.projects).length === 0 ? (
          <p className="mt-4 text-xs text-subtle">No projects — Kanban needs at least one project.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {activeProjects(state.projects).map((p) => {
              const cat = cats.find((c) => c.id === p.categoryId);
              return (
                <li key={p.id} className="rounded-lg border border-border p-3" style={cat?.softStyle}>
                  <div className="flex gap-2">
                    <input
                      defaultValue={p.name}
                      dir="auto"
                      onBlur={(e) => updateProject(p.id, { name: e.target.value })}
                      className="min-w-0 flex-1 bg-transparent text-sm font-medium focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete "${p.name}" and its pipeline cards?`)) deleteProject(p.id);
                      }}
                      className="text-subtle hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                  <textarea
                    defaultValue={p.description}
                    dir="auto"
                    rows={2}
                    onBlur={(e) => updateProject(p.id, { description: e.target.value })}
                    className="mt-2 w-full bg-transparent text-xs text-muted-foreground focus:outline-none"
                  />
                  <select
                    defaultValue={p.categoryId}
                    onChange={(e) => updateProject(p.id, { categoryId: e.target.value })}
                    className="mt-2 h-7 rounded border border-input bg-surface px-2 text-[11px]"
                  >
                    {cats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}