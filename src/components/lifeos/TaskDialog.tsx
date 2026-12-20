import { useEffect, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { categoryList } from "@/lib/lifeos/categories";
import {
  DURATION_OPTIONS,
  formatDuration,
  formatMinute,
  HOURS,
  minuteFromHourMinute,
} from "@/lib/lifeos/logic";
import { addTask, deleteTask, updateTask } from "@/lib/lifeos/actions";
import { useLife } from "@/lib/lifeos/store";
import type { Task, TaskPriority } from "@/lib/lifeos/types";
import { cn } from "@/lib/utils";

export type TaskDialogTarget =
  | { mode: "new"; date: string; startMinute: number }
  | { mode: "edit"; task: Task };

const PRIORITIES: TaskPriority[] = ["low", "medium", "high", "urgent"];
const MINUTE_STEPS = [0, 15, 30, 45];

export function TaskDialog({
  target,
  onClose,
}: {
  target: TaskDialogTarget | null;
  onClose: () => void;
}) {
  const state = useLife();
  const cats = useMemo(() => categoryList(state), [state]);
  const [title, setTitle] = useState("");
  const [hour, setHour] = useState(9);
  const [minute, setMinute] = useState(0);
  const [duration, setDuration] = useState(60);
  const [categoryId, setCategoryId] = useState("projects");
  const [priority, setPriority] = useState<TaskPriority>("medium");

  useEffect(() => {
    if (!target) return;
    if (target.mode === "edit") {
      const t = target.task;
      setTitle(t.title);
      setHour(Math.floor(t.startMinute / 60));
      setMinute(t.startMinute % 60);
      setDuration(t.duration);
      setCategoryId(t.categoryId);
      setPriority(t.priority);
    } else {
      setTitle("");
      const sm = target.startMinute;
      setHour(Math.floor(sm / 60));
      setMinute(sm % 60);
      setDuration(60);
      setCategoryId(cats[0]?.id ?? "projects");
      setPriority("medium");
    }
  }, [target, cats]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t || !target) return;
    const startMinute = minuteFromHourMinute(hour, minute);
    const payload = { title: t, startMinute, duration, categoryId, priority };
    if (target.mode === "edit") updateTask(target.task.id, payload);
    else addTask({ date: target.date, ...payload });
    onClose();
  };

  const startLabel = formatMinute(minuteFromHourMinute(hour, minute));

  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="border-border bg-popover shadow-pop sm:max-w-md">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{target?.mode === "edit" ? "Edit block" : `New block at ${startLabel}`}</DialogTitle>
            <DialogDescription>Name it, set start time, duration, category, and priority.</DialogDescription>
          </DialogHeader>

          <Input
            dir="auto"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Edit SciFiCheckpoint intro"
            className="h-10 bg-surface"
          />

          <div className="grid grid-cols-[auto_1fr] items-start gap-x-4 gap-y-4 text-sm">
            <span className="pt-1.5 text-muted-foreground">Start</span>
            <div className="flex flex-wrap gap-2">
              <select
                value={hour}
                onChange={(e) => setHour(Number(e.target.value))}
                aria-label="Start hour"
                className="h-8 w-20 rounded-md border border-input bg-surface px-2 font-mono text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, "0")}
                  </option>
                ))}
              </select>
              <select
                value={minute}
                onChange={(e) => setMinute(Number(e.target.value))}
                aria-label="Start minute"
                className="h-8 w-20 rounded-md border border-input bg-surface px-2 font-mono text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {MINUTE_STEPS.map((m) => (
                  <option key={m} value={m}>
                    {String(m).padStart(2, "0")}
                  </option>
                ))}
              </select>
            </div>

            <span className="pt-1.5 text-muted-foreground">Duration</span>
            <div className="flex flex-wrap gap-1.5">
              {DURATION_OPTIONS.map((d) => (
                <button
                  type="button"
                  key={d}
                  onClick={() => setDuration(d)}
                  className={cn(
                    "h-8 rounded-md border px-2.5 font-mono text-xs transition-colors",
                    duration === d
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-surface text-muted-foreground hover:text-foreground",
                  )}
                >
                  {formatDuration(d)}
                </button>
              ))}
            </div>

            <span className="pt-1.5 text-muted-foreground">Priority</span>
            <LabelRow options={PRIORITIES} value={priority} onChange={setPriority} />

            <span className="pt-1.5 text-muted-foreground">Category</span>
            <div className="grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto">
              {cats.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => setCategoryId(c.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition-colors",
                    categoryId === c.id
                      ? "border-primary bg-accent/40 text-foreground"
                      : "border-border bg-surface text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="size-2 shrink-0 rounded-full" style={c.dotStyle} />
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            {target?.mode === "edit" ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => {
                  deleteTask(target.task.id);
                  onClose();
                }}
              >
                <Trash2 className="size-4" /> Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={!title.trim()}>
                {target?.mode === "edit" ? "Save" : "Add block"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LabelRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((p) => (
        <button
          type="button"
          key={p}
          onClick={() => onChange(p)}
          className={cn(
            "h-8 rounded-md border px-2.5 text-xs capitalize transition-colors",
            value === p
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-surface text-muted-foreground hover:text-foreground",
          )}
        >
          {p}
        </button>
      ))}
    </div>
  );
}