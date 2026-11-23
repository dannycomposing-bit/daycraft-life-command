import { useEffect, useState } from "react";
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
import { CATEGORY_LIST } from "@/lib/lifeos/categories";
import { DURATION_OPTIONS, formatDuration, HOURS, hourLabel } from "@/lib/lifeos/logic";
import { addTask, deleteTask, updateTask } from "@/lib/lifeos/actions";
import type { CategoryId, Task } from "@/lib/lifeos/types";
import { cn } from "@/lib/utils";

export type TaskDialogTarget = { mode: "new"; date: string; hour: number } | { mode: "edit"; task: Task };

export function TaskDialog({
  target,
  onClose,
}: {
  target: TaskDialogTarget | null;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [hour, setHour] = useState(9);
  const [duration, setDuration] = useState(60);
  const [category, setCategory] = useState<CategoryId>("dev");

  useEffect(() => {
    if (!target) return;
    if (target.mode === "edit") {
      setTitle(target.task.title);
      setHour(target.task.hour);
      setDuration(target.task.duration);
      setCategory(target.task.category);
    } else {
      setTitle("");
      setHour(target.hour);
      setDuration(60);
    }
  }, [target]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t || !target) return;
    if (target.mode === "edit") updateTask(target.task.id, { title: t, hour, duration, category });
    else addTask({ date: target.date, hour, title: t, duration, category });
    onClose();
  };

  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="border-border bg-popover shadow-pop sm:max-w-md">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{target?.mode === "edit" ? "Edit block" : `New block at ${hourLabel(hour)}`}</DialogTitle>
            <DialogDescription>Name it, pick how long, and tag a category.</DialogDescription>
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
            <select
              value={hour}
              onChange={(e) => setHour(Number(e.target.value))}
              className="h-8 w-28 rounded-md border border-input bg-surface px-2 font-mono text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {HOURS.map((h) => (
                <option key={h} value={h}>
                  {hourLabel(h)}
                </option>
              ))}
            </select>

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

            <span className="pt-1.5 text-muted-foreground">Category</span>
            <div className="grid grid-cols-2 gap-1.5">
              {CATEGORY_LIST.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition-colors",
                    category === c.id
                      ? cn(c.border, c.soft, "text-foreground")
                      : "border-border bg-surface text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className={cn("size-2 shrink-0 rounded-full", c.dot)} />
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
