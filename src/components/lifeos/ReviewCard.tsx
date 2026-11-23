import { NotebookPen, Sparkles, Target, TriangleAlert } from "lucide-react";
import { Panel } from "./Panel";
import { useLife } from "@/lib/lifeos/store";
import { setReview } from "@/lib/lifeos/actions";
import type { Review } from "@/lib/lifeos/types";

const FIELDS: { key: keyof Review; label: string; placeholder: string; icon: typeof Sparkles; tone: string }[] = [
  { key: "wins", label: "Today's Wins", placeholder: "What went well? Big or small…", icon: Sparkles, tone: "text-cat-health" },
  { key: "bottlenecks", label: "Bottlenecks", placeholder: "What slowed you down?", icon: TriangleAlert, tone: "text-cat-skill" },
  { key: "priority", label: "Tomorrow's #1 Priority", placeholder: "The one thing that must happen…", icon: Target, tone: "text-signal" },
];

export function ReviewCard({ date }: { date: string }) {
  const { reviews } = useLife();
  const review = reviews[date] ?? { wins: "", bottlenecks: "", priority: "" };
  const filled = FIELDS.filter((f) => review[f.key].trim()).length;

  return (
    <Panel
      title="End-of-Day Review"
      icon={<NotebookPen className="size-4" />}
      action={
        <span className="text-xs text-muted-foreground">
          {filled === 3 ? "Complete ✓ · saved" : `${filled}/3 · saves as you type`}
        </span>
      }
    >
      <div className="grid gap-4 md:grid-cols-3">
        {FIELDS.map(({ key, label, placeholder, icon: Icon, tone }) => (
          <label key={key} className="flex flex-col gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Icon className={`size-3.5 ${tone}`} />
              {label}
            </span>
            <textarea
              dir="auto"
              value={review[key]}
              onChange={(e) => setReview(date, { [key]: e.target.value })}
              placeholder={placeholder}
              rows={5}
              className="w-full resize-none rounded-lg border border-input bg-surface px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-subtle focus:border-ring focus:outline-none"
            />
          </label>
        ))}
      </div>
    </Panel>
  );
}
