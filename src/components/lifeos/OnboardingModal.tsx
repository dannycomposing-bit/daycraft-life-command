import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { setOnboardingCompleted } from "@/lib/lifeos/actions";
import { exitDemoMode, resetToDemo } from "@/lib/lifeos/store";

export function OnboardingModal({ open }: { open: boolean }) {
  return (
    <Dialog open={open}>
      <DialogContent className="border-border bg-popover sm:max-w-lg" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Welcome to Life OS</DialogTitle>
          <DialogDescription>
            Your personal command center for focus, time blocks, habits, and projects. Choose how you want to start.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border p-4">
            <h3 className="text-sm font-medium text-foreground">Explore demo workspace</h3>
            <p className="mt-2 text-xs text-muted-foreground">
              Sample schedule, habits, and a project — clearly marked as demo. Your real data stays separate until you exit demo.
            </p>
            <Button
              type="button"
              className="mt-4 w-full"
              onClick={() => {
                resetToDemo();
                setOnboardingCompleted(true);
              }}
            >
              Explore demo
            </Button>
          </div>
          <div className="rounded-lg border border-border p-4">
            <h3 className="text-sm font-medium text-foreground">Start with my workspace</h3>
            <p className="mt-2 text-xs text-muted-foreground">Empty calendar and default categories. Add your first block, habit, or project when you are ready.</p>
            <Button
              type="button"
              variant="secondary"
              className="mt-4 w-full"
              onClick={() => {
                exitDemoMode();
                setOnboardingCompleted(true);
              }}
            >
              Use my own data
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}