import type { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  fetchInitialSession,
  sendPasswordReset,
  signInWithEmailPassword,
  signInWithGoogle,
  signOut,
  signUpWithEmailPassword,
} from "@/lib/supabase/auth";
import { getSupabaseClient } from "@/lib/supabase/client";
import { authUserDiffersFromRemembered, recordAuthenticatedUserId } from "./account-scope";
import { storeAuthReturnPath } from "./auth-return-path";

export type AuthPhase = "loading" | "anonymous" | "authenticated";

export type AuthActionState = "idle" | "pending" | "success" | "error";

export interface AuthSnapshot {
  phase: AuthPhase;
  user: User | null;
  session: Session | null;
  cloudConfigured: boolean;
  action: AuthActionState;
  actionError: string | null;
  /** Set after sign-up when email confirmation is required. */
  pendingVerificationEmail: string | null;
  /** User signed in with a different account than previously on this browser. */
  accountSwitchWarning: boolean;
}

const initial: AuthSnapshot = {
  phase: "loading",
  user: null,
  session: null,
  cloudConfigured: isSupabaseConfigured(),
  action: "idle",
  actionError: null,
  pendingVerificationEmail: null,
  accountSwitchWarning: false,
};

let snapshot: AuthSnapshot = { ...initial };
const listeners = new Set<() => void>();
let unsubscribeAuth: (() => void) | null = null;
let bootstrapped = false;
let bootstrapPromise: Promise<void> | null = null;

function emit() {
  listeners.forEach((l) => l());
}

function setSnapshot(patch: Partial<AuthSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  emit();
}

export function getAuthSnapshot(): AuthSnapshot {
  return snapshot;
}

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function applySession(session: Session | null, user: User | null) {
  if (user) {
    const switchWarn = authUserDiffersFromRemembered(user.id);
    recordAuthenticatedUserId(user.id);
    setSnapshot({
      phase: "authenticated",
      user,
      session,
      accountSwitchWarning: switchWarn,
      action: "idle",
      actionError: null,
      pendingVerificationEmail: null,
    });
  } else {
    setSnapshot({
      phase: "anonymous",
      user: null,
      session: null,
      accountSwitchWarning: false,
      action: "idle",
      actionError: null,
    });
  }
}

/** Browser-only bootstrap; safe to call from AuthProvider. Idempotent (single subscription). */
export async function bootstrapAuth(): Promise<void> {
  if (typeof window === "undefined") return;
  if (bootstrapPromise) return bootstrapPromise;
  bootstrapPromise = bootstrapAuthOnce();
  return bootstrapPromise;
}

async function bootstrapAuthOnce() {
  if (bootstrapped) return;
  bootstrapped = true;
  setSnapshot({ cloudConfigured: isSupabaseConfigured() });

  if (!isSupabaseConfigured()) {
    setSnapshot({ phase: "anonymous", user: null, session: null });
    return;
  }

  const client = getSupabaseClient();
  if (!client) {
    setSnapshot({ phase: "anonymous", user: null, session: null });
    return;
  }

  try {
    const { session, user } = await fetchInitialSession();
    applySession(session, user);
  } catch {
    setSnapshot({ phase: "anonymous", user: null, session: null });
    return;
  }

  if (unsubscribeAuth) return;
  const { data } = client.auth.onAuthStateChange((_event, nextSession) => {
    applySession(nextSession, nextSession?.user ?? null);
  });
  unsubscribeAuth = () => data.subscription.unsubscribe();
}

export function teardownAuthForTests() {
  unsubscribeAuth?.();
  unsubscribeAuth = null;
  bootstrapped = false;
  bootstrapPromise = null;
  snapshot = { ...initial, cloudConfigured: isSupabaseConfigured() };
  listeners.clear();
}

function beginAction() {
  setSnapshot({ action: "pending", actionError: null });
}

export async function authSignIn(email: string, password: string) {
  beginAction();
  const result = await signInWithEmailPassword(email, password);
  if (!result.ok) {
    setSnapshot({ action: "error", actionError: result.error });
    return result;
  }
  applySession(result.data.session, result.data.user);
  setSnapshot({ action: "success" });
  return result;
}

export async function authSignUp(email: string, password: string) {
  beginAction();
  const result = await signUpWithEmailPassword(email, password);
  if (!result.ok) {
    setSnapshot({ action: "error", actionError: result.error });
    return result;
  }
  if (result.data.needsEmailVerification) {
    setSnapshot({
      action: "success",
      pendingVerificationEmail: email,
      phase: "anonymous",
      user: null,
      session: null,
    });
    return result;
  }
  if (result.data.user && result.data.session) {
    applySession(result.data.session, result.data.user);
  } else if (result.data.user) {
    applySession(null, result.data.user);
  }
  setSnapshot({ action: "success" });
  return result;
}

export async function authGoogleSignIn(returnPath?: string) {
  storeAuthReturnPath(returnPath);
  beginAction();
  const result = await signInWithGoogle();
  if (!result.ok) setSnapshot({ action: "error", actionError: result.error });
  return result;
}

export async function authPasswordReset(email: string) {
  beginAction();
  const result = await sendPasswordReset(email);
  if (!result.ok) setSnapshot({ action: "error", actionError: result.error });
  else setSnapshot({ action: "success" });
  return result;
}

export async function authSignOut() {
  beginAction();
  const result = await signOut();
  if (!result.ok) {
    setSnapshot({ action: "error", actionError: result.error });
    return result;
  }
  applySession(null, null);
  setSnapshot({ action: "success" });
  return result;
}

export function dismissAccountSwitchWarning() {
  setSnapshot({ accountSwitchWarning: false });
}

export function clearAuthActionState() {
  setSnapshot({ action: "idle", actionError: null, pendingVerificationEmail: null });
}