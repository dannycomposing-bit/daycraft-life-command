import * as SliderPrimitive from "@radix-ui/react-slider";
import { getCategoryStyle } from "@/lib/lifeos/category-ui";
import { setProjectProgress } from "@/lib/lifeos/actions";
import { useLife } from "@/lib/lifeos/store";
import type { Project } from "@/lib/lifeos/types";

export function ProjectSlider({ project }: { project: Project }) {
  const state = useLife();
  const c = getCategoryStyle(state, project.categoryId);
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
        <SliderPrimitive.Range className="absolute h-full rounded-full" style={{ backgroundColor: c.color }} />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        className="block size-3.5 rounded-full border-2 bg-background shadow transition-transform hover:scale-125 focus-visible:scale-125 focus-visible:outline-none"
        style={{ borderColor: c.color }}
      />
    </SliderPrimitive.Root>
  );
}