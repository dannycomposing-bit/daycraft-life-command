import * as SliderPrimitive from "@radix-ui/react-slider";
import { CATEGORIES } from "@/lib/lifeos/categories";
import { setProjectProgress } from "@/lib/lifeos/actions";
import type { Project } from "@/lib/lifeos/types";
import { cn } from "@/lib/utils";

export function ProjectSlider({ project }: { project: Project }) {
  const c = CATEGORIES[project.category];
  return (
    <SliderPrimitive.Root
      value={[project.progress]}
      onValueChange={([v]) => v !== undefined && setProjectProgress(project.id, v)}
      max={100}
      step={1}
      aria-label={`${project.name} progress`}
      className="relative flex h-4 w-full touch-none select-none items-center"
    >
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-muted">
        <SliderPrimitive.Range className={cn("absolute h-full rounded-full", c.fill)} />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        className={cn(
          "block size-3.5 rounded-full border-2 bg-background shadow transition-transform hover:scale-125 focus-visible:scale-125 focus-visible:outline-none",
          c.border,
        )}
      />
    </SliderPrimitive.Root>
  );
}
