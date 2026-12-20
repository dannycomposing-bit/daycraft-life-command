import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readSupabaseConfig } from "./config";
import type { Database } from "./types";

let browserClient: SupabaseClient<Database> | null = null;

/**
 * Lazy singleton Supabase client (browser only).
 * Returns null when public credentials are missing — app stays in local-only mode.
 */
export function getSupabaseClient(): SupabaseClient<Database> | null {
  if (typeof window === "undefined") return null;
  const config = readSupabaseConfig();
  if (!config) return null;
  if (!browserClient) {
    browserClient = createClient<Database>(config.url, config.publishableKey, {
      auth: {
        flowType: "pkce",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storage: window.localStorage,
      },
    });
  }
  return browserClient;
}

/** @internal tests */
export function resetSupabaseClientForTests() {
  browserClient = null;
}