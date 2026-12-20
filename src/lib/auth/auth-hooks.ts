import { useSyncExternalStore } from "react";
import { getAuthSnapshot, subscribeAuth } from "./auth-store";

export function useAuth() {
  const snap = useSyncExternalStore(subscribeAuth, getAuthSnapshot, () => ({
    phase: "loading" as const,
    user: null,
    session: null,
    cloudConfigured: false,
    action: "idle" as const,
    actionError: null,
    pendingVerificationEmail: null,
    accountSwitchWarning: false,
  }));
  return snap;
}

export function useIsAuthenticated(): boolean {
  const { phase } = useAuth();
  return phase === "authenticated";
}