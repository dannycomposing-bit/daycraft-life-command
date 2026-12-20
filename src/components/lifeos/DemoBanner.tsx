import { AlertTriangle } from "lucide-react";
import { exitDemoMode } from "@/lib/lifeos/store";
import { useLife } from "@/lib/lifeos/store";
import { Button } from "@/components/ui/button";

export function DemoBanner() {
  const { workspaceMode } = useLife();
  if (workspaceMode !== "demo") return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm">
      <span className="flex items-center gap-2 text-foreground">
        <AlertTriangle className="size-4 text-amber-500" aria-hidden />
        You are viewing <strong className="font-medium">demo data</strong> — not your personal records.
      </span>
      <Button type="button" size="sm" variant="secondary" onClick={() => exitDemoMode()}>
        Exit demo & start fresh
      </Button>
    </div>
  );
}