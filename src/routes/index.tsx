import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/lifeos/Panel";
import { TodayCard } from "@/components/lifeos/TodayCard";
import { FocusBanner } from "@/components/lifeos/FocusBanner";
import { Pomodoro } from "@/components/lifeos/Pomodoro";
import { HourSchedule } from "@/components/lifeos/HourSchedule";
import { HabitsCard } from "@/components/lifeos/HabitsCard";
import { ProjectsProgressCard } from "@/components/lifeos/ProjectsProgressCard";
import { BrainDump } from "@/components/lifeos/BrainDump";
import { PlanMyDayButton } from "@/components/lifeos/DayPlannerDialog";
import { toDateKey } from "@/lib/lifeos/logic";
import { useNow } from "@/lib/lifeos/use-now";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Command Center — Life OS" },
      { name: "description", content: "Today at a glance: main focus, Pomodoro, hour-by-hour schedule, habits, projects and brain-dump." },
      { property: "og:title", content: "Command Center — Life OS" },
      { property: "og:description", content: "Today at a glance: main focus, Pomodoro, hour-by-hour schedule, habits, projects and brain-dump." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CommandCenter,
});

function greeting(h: number) {
  if (h < 5) return "Burning the midnight oil";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function CommandCenter() {
  const now = useNow(60_000);
  const today = toDateKey(now);
  return (
    <div className="space-y-6">
      <PageHeader title="Command Center" description={`${greeting(now.getHours())} — here's your day.`}>
        <PlanMyDayButton />
        <span className="hidden items-center gap-1.5 text-xs text-subtle md:flex">
          Jump <span className="kbd">1</span>–<span className="kbd">6</span> · sidebar <span className="kbd">[</span>
        </span>
      </PageHeader>

      <div className="flex flex-col gap-4 xl:flex-row">
        <TodayCard />
        <FocusBanner date={today} />
        <div className="xl:w-80 xl:shrink-0">
          <Pomodoro />
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <HourSchedule date={today} />
        </div>
        <div className="space-y-6 lg:col-span-2">
          <HabitsCard today={today} />
          <ProjectsProgressCard />
          <BrainDump />
        </div>
      </div>
    </div>
  );
}
