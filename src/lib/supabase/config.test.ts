import { afterEach, describe, expect, it, vi } from "vitest";
import { isSupabaseConfigured, readSupabaseConfig, resolveAuthCallbackUrl } from "./config";

describe("supabase config", () => {
  it("reports unconfigured when env vars are absent", () => {
    const env = import.meta.env as { VITE_SUPABASE_URL?: string; VITE_SUPABASE_PUBLISHABLE_KEY?: string };
    const savedUrl = env.VITE_SUPABASE_URL;
    const savedKey = env.VITE_SUPABASE_PUBLISHABLE_KEY;
    env.VITE_SUPABASE_URL = "";
    env.VITE_SUPABASE_PUBLISHABLE_KEY = "";
    try {
      expect(isSupabaseConfigured()).toBe(false);
      expect(readSupabaseConfig()).toBeNull();
    } finally {
      env.VITE_SUPABASE_URL = savedUrl;
      env.VITE_SUPABASE_PUBLISHABLE_KEY = savedKey;
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds callback URL from origin and Vite base (project site)", () => {
    vi.stubGlobal("window", { location: { origin: "https://user.github.io" } });
    const original = import.meta.env.BASE_URL;
    (import.meta.env as { BASE_URL?: string }).BASE_URL = "/daycraft-life-command/";
    expect(resolveAuthCallbackUrl()).toBe("https://user.github.io/daycraft-life-command/auth/callback");
    (import.meta.env as { BASE_URL?: string }).BASE_URL = original;
  });

  it("builds callback URL for root deployment", () => {
    vi.stubGlobal("window", { location: { origin: "https://example.com" } });
    const original = import.meta.env.BASE_URL;
    (import.meta.env as { BASE_URL?: string }).BASE_URL = "/";
    expect(resolveAuthCallbackUrl()).toBe("https://example.com/auth/callback");
    (import.meta.env as { BASE_URL?: string }).BASE_URL = original;
  });
});