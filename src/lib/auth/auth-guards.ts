import type { AuthPhase } from "./auth-store";

/** Optional helpers — Life OS remains usable when anonymous (Phase 6.2). */

export function isGuestPhase(phase: AuthPhase): boolean {
  return phase === "anonymous" || phase === "loading";
}

export function cloudSyncAvailable(cloudConfigured: boolean, phase: AuthPhase): boolean {
  return cloudConfigured && phase === "authenticated";
}