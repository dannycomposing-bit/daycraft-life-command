import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  authPasswordReset,
  authSignIn,
  authSignOut,
  authSignUp,
  bootstrapAuth,
  getAuthSnapshot,
  teardownAuthForTests,
} from "./auth-store";

const authApi = vi.hoisted(() => ({
  fetchInitialSession: vi.fn(async () => ({ session: null, user: null })),
  signInWithEmailPassword: vi.fn(),
  signUpWithEmailPassword: vi.fn(),
  signInWithGoogle: vi.fn(),
  sendPasswordReset: vi.fn(),
  signOut: vi.fn(),
}));

const clientApi = vi.hoisted(() => ({
  getSupabaseClient: vi.fn(),
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
}));

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: () => true,
  readSupabaseConfig: () => ({ url: "https://example.supabase.co", publishableKey: "sb_publishable_test" }),
}));

vi.mock("@/lib/supabase/auth", () => authApi);

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseClient: () => clientApi.getSupabaseClient(),
  resetSupabaseClientForTests: vi.fn(),
}));

describe("auth-store", () => {
  beforeEach(() => {
    teardownAuthForTests();
    vi.clearAllMocks();
    clientApi.getSupabaseClient.mockReturnValue({
      auth: { onAuthStateChange: clientApi.onAuthStateChange },
    });
    authApi.fetchInitialSession.mockResolvedValue({ session: null, user: null });
  });

  it("starts loading then becomes anonymous when no session", async () => {
    await bootstrapAuth();
    expect(getAuthSnapshot().phase).toBe("anonymous");
  });

  it("handles sign-in errors", async () => {
    authApi.signInWithEmailPassword.mockResolvedValue({ ok: false, error: "Invalid login" });
    await authSignIn("a@b.com", "secret123");
    expect(getAuthSnapshot().action).toBe("error");
    expect(getAuthSnapshot().actionError).toBe("Invalid login");
  });

  it("handles sign-up verification required", async () => {
    authApi.signUpWithEmailPassword.mockResolvedValue({
      ok: true,
      data: { user: { id: "u1" }, session: null, needsEmailVerification: true },
    });
    await authSignUp("a@b.com", "secret123");
    expect(getAuthSnapshot().pendingVerificationEmail).toBe("a@b.com");
    expect(getAuthSnapshot().phase).toBe("anonymous");
  });

  it("handles password reset errors", async () => {
    authApi.sendPasswordReset.mockResolvedValue({ ok: false, error: "Rate limited" });
    await authPasswordReset("a@b.com");
    expect(getAuthSnapshot().actionError).toBe("Rate limited");
  });

  it("sign-out clears user without touching life os store", async () => {
    authApi.signOut.mockResolvedValue({ ok: true, data: undefined });
    await authSignOut();
    expect(getAuthSnapshot().phase).toBe("anonymous");
  });

  it("bootstrap is idempotent (single auth subscription)", async () => {
    await bootstrapAuth();
    await bootstrapAuth();
    expect(clientApi.onAuthStateChange).toHaveBeenCalledTimes(1);
  });

  it("sets account switch warning when user id changes", async () => {
    const { recordAuthenticatedUserId } = await import("./account-scope");
    recordAuthenticatedUserId("prev-user");
    authApi.fetchInitialSession.mockResolvedValue({
      session: { user: { id: "next-user" } },
      user: { id: "next-user" },
    });
    await bootstrapAuth();
    expect(getAuthSnapshot().accountSwitchWarning).toBe(true);
  });

  it("unsubscribes on teardown", async () => {
    const unsub = vi.fn();
    clientApi.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: unsub } } });
    await bootstrapAuth();
    teardownAuthForTests();
    expect(unsub).toHaveBeenCalled();
  });
});