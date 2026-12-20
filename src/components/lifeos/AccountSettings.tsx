import { useState, type ReactNode } from "react";
import { Cloud, CloudOff, Loader2, LogOut, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "./Panel";
import { AuthDialog } from "./AuthDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  authSignOut,
  dismissAccountSwitchWarning,
  useAuth,
} from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function AccountSettings() {
  const auth = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"sign-in" | "sign-up">("sign-in");
  const configured = isSupabaseConfigured();

  const openAuth = (mode: "sign-in" | "sign-up") => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  const onSignOut = async () => {
    const result = await authSignOut();
    if (result.ok) toast.success("Signed out");
    else toast.error(result.error);
  };

  const displayName =
    auth.user?.user_metadata?.full_name ??
    auth.user?.user_metadata?.name ??
    auth.user?.email?.split("@")[0] ??
    "User";
  const avatarUrl = (auth.user?.user_metadata?.avatar_url as string | undefined) ?? auth.user?.user_metadata?.picture;

  return (
    <>
      <Panel title="Account & cloud">
        <div className="space-y-4 text-sm">
          <StatusRow configured={configured} phase={auth.phase} />

          {auth.accountSwitchWarning && (
            <ToolingBanner
              title="Different account signed in"
              body="Your local Life OS data on this browser was not changed or uploaded. Cloud sync is not active yet (Phase 6.3). Review that you are using the intended account before syncing later."
              onDismiss={dismissAccountSwitchWarning}
            />
          )}

          {auth.phase === "loading" ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Checking session…
            </div>
          ) : auth.phase === "authenticated" && auth.user ? (
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-border p-4">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar className="size-11">
                  {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
                  <AvatarFallback>
                    <UserRound className="size-5" />
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <div className="truncate font-medium text-foreground">{displayName}</div>
                  <div className="truncate text-xs text-muted-foreground">{auth.user.email}</div>
                  <motionMuted>Local data on this device is not tied to your account yet (Phase 6.3). Cloud sync not activated.</motionMuted>
                </div>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => void onSignOut()} disabled={auth.action === "pending"}>
                <LogOut className="size-3.5" />
                Sign out
              </Button>
            </div>
          ) : (
            <div className="space-y-3 rounded-lg border border-dashed border-border p-4">
              <p className="text-muted-foreground">
                Guest mode: Life OS runs fully on this device. Signing in does not upload or replace your local data. Account-linked
                storage arrives in a later sync phase.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={() => openAuth("sign-in")} disabled={!configured}>
                  Sign in
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={() => openAuth("sign-up")} disabled={!configured}>
                  Create account
                </Button>
              </div>
            </div>
          )}

          {!configured && (
            <p className="text-xs text-subtle">
              Build lacks VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY — local-only deployment.
            </p>
          )}
        </div>
      </Panel>

      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} initialMode={authMode} />
    </>
  );
}

function StatusRow({ configured, phase }: { configured: boolean; phase: string }) {
  const localOnly = !configured || phase !== "authenticated";
  const Icon = localOnly ? CloudOff : Cloud;
  const label = !configured
    ? "Local-only (cloud not configured)"
    : phase === "authenticated"
      ? "Signed in — sync not enabled"
      : "Local-only (guest)";
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <Icon className="size-3.5 shrink-0" />
      <span>{label}</span>
    </div>
  );
}

function ToolingBanner({ title, body, onDismiss }: { title: string; body: string; onDismiss: () => void }) {
  return (
    <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-foreground">
      <div className="font-medium">{title}</div>
      <p className="mt-1 text-muted-foreground">{body}</p>
      <button type="button" className="mt-2 text-signal hover:underline" onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
}

function motionMuted({ children }: { children: ReactNode }) {
  return <div className="mt-0.5 text-[11px] text-subtle">{children}</div>;
}