import { useEffect, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  BarChart3,
  Bot,
  CalendarClock,
  KanbanSquare,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { useLifeOrNull, resetToSample } from "@/lib/lifeos/store";
import { toggleSidebar } from "@/lib/lifeos/actions";
import { dayStats, toDateKey } from "@/lib/lifeos/logic";
import { DayPlannerHost } from "./DayPlannerDialog";
import { DemoBanner } from "./DemoBanner";
import { OnboardingModal } from "./OnboardingModal";
import { ProgressBar } from "./Panel";
import { cn } from "@/lib/utils";

type NavPath = "/" | "/schedule" | "/projects" | "/analytics" | "/assistant" | "/settings";

const NAV: { to: NavPath; label: string; icon: LucideIcon; key: string }[] = [
  { to: "/", label: "Command Center", icon: LayoutDashboard, key: "1" },
  { to: "/schedule", label: "Daily Schedule", icon: CalendarClock, key: "2" },
  { to: "/projects", label: "Projects & Pipelines", icon: KanbanSquare, key: "3" },
  { to: "/analytics", label: "Analytics & Review", icon: BarChart3, key: "4" },
  { to: "/assistant", label: "AI Assistant", icon: Bot, key: "5" },
  { to: "/settings", label: "Settings", icon: Settings, key: "6" },
];

function isTyping(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

function Logo({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div className="bg-brand-gradient grid size-7 shrink-0 place-items-center rounded-lg text-[13px] font-bold text-background">
        L
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-semibold text-foreground">Life OS</div>
          <div className="truncate text-[11px] text-muted-foreground">Growth CRM</div>
        </div>
      )}
    </div>
  );
}

function SidebarFooter() {
  const state = useLifeOrNull();
  if (!state) return null;
  const today = toDateKey(new Date());
  const stats = dayStats(state.tasks, today);
  return (
    <div className="space-y-3 rounded-lg border border-sidebar-border bg-sidebar-accent/40 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Today</span>
        <span className="font-mono text-foreground">{stats.pct}%</span>
      </div>
      <ProgressBar value={stats.pct} fillClassName="bg-brand-gradient" />
      <div className="text-[11px] text-muted-foreground">
        {stats.done} of {stats.total} blocks done
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const state = useLifeOrNull();
  const collapsed = state?.sidebarCollapsed ?? false;
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector("[role=dialog]")) return;
      const item = NAV.find((n) => n.key === e.key);
      if (item) {
        e.preventDefault();
        void navigate({ to: item.to });
      } else if (e.key === "[") {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  return (
    <div className="flex min-h-screen bg-background">
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-out md:flex",
          collapsed ? "w-[60px]" : "w-60",
        )}
      >
        <div className={cn("flex h-14 items-center gap-2 px-3", collapsed ? "justify-center" : "justify-between")}>
          {!collapsed && <Logo collapsed={false} />}
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand  [" : "Collapse  ["}
            className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        </div>

        <nav className="mt-2 flex flex-col gap-0.5 px-2">
          {!collapsed && <div className="px-2 pb-1.5 pt-1 text-[11px] font-medium text-subtle">Workspace</div>}
          {NAV.map(({ to, label, icon: Icon, key }) => (
            <Link
              key={to}
              to={to}
              title={collapsed ? label : undefined}
              activeOptions={{ exact: to === "/" }}
              className={cn(
                "group flex h-8 items-center gap-2.5 rounded-md text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                collapsed ? "justify-center px-0" : "px-2",
              )}
              activeProps={{ className: "bg-sidebar-accent !text-sidebar-accent-foreground font-medium" }}
            >
              <Icon className="size-4 shrink-0" />
              {!collapsed && (
                <>
                  <span className="flex-1 truncate">{label}</span>
                  <span className="kbd opacity-0 transition-opacity group-hover:opacity-100">{key}</span>
                </>
              )}
            </Link>
          ))}
        </nav>

        <div className="mt-auto space-y-2 p-3">
          {!collapsed && <SidebarFooter />}
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Reset everything to the sample data? Your changes will be lost.")) resetToSample();
            }}
            title="Reset to sample data"
            className={cn(
              "flex h-8 w-full items-center gap-2 rounded-md text-xs text-subtle transition-colors hover:bg-sidebar-accent hover:text-foreground",
              collapsed ? "justify-center" : "px-2",
            )}
          >
            <RotateCcw className="size-3.5" />
            {!collapsed && "Reset sample data"}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-12 items-center justify-between border-b border-border bg-background/85 px-3 backdrop-blur md:hidden">
          <Logo collapsed={false} />
          <nav className="flex gap-1">
            {NAV.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                aria-label={label}
                activeOptions={{ exact: to === "/" }}
                className="grid size-8 place-items-center rounded-md text-muted-foreground"
                activeProps={{ className: "bg-accent !text-foreground" }}
              >
                <Icon className="size-4" />
              </Link>
            ))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 md:px-8 md:py-8">
          {state ? (
            <>
              <OnboardingModal open={!state.onboardingCompleted} />
              <DemoBanner />
              <DayPlannerHost />
              {children}
            </>
          ) : (
            <ShellSkeleton />
          )}
        </main>
      </div>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading your dashboard">
      <div className="h-7 w-56 rounded-md bg-muted" />
      <div className="flex gap-4">
        <div className="h-20 w-48 rounded-xl bg-muted/70" />
        <div className="h-20 flex-1 rounded-xl bg-muted/70" />
        <div className="h-20 w-72 rounded-xl bg-muted/70" />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="h-[600px] rounded-xl bg-muted/50 lg:col-span-3" />
        <div className="h-[600px] rounded-xl bg-muted/50 lg:col-span-2" />
      </div>
    </div>
  );
}
