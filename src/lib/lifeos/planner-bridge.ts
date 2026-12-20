/** Lightweight opener so Command Center & Assistant can launch the day planner dialog. */

let openFn: (() => void) | null = null;

export function registerDayPlannerOpener(fn: () => void) {
  openFn = fn;
  return () => {
    if (openFn === fn) openFn = null;
  };
}

export function openDayPlanner() {
  openFn?.();
}