import type { AuthResult } from "@/lib/supabase/auth";
import type { AuthReturnPath } from "./auth-return-path";
import { resolveSafeAuthReturnPath } from "./auth-return-path";

export type AuthCallbackDeps = {
  isConfigured: boolean;
  href: string;
  searchParams: URLSearchParams;
  consumeReturnPath: () => AuthReturnPath;
  exchangeCode: (url: string) => Promise<AuthResult<{ session: unknown }>>;
};

export type AuthCallbackOutcome =
  | { status: "success"; next: AuthReturnPath }
  | { status: "error"; message: string };

/**
 * OAuth / email-link callback handler (single code exchange per page load).
 * Does not navigate — caller controls routing.
 */
export async function runAuthCallback(deps: AuthCallbackDeps): Promise<AuthCallbackOutcome> {
  if (!deps.isConfigured) {
    return { status: "error", message: "Cloud authentication is not configured." };
  }

  const oauthError = deps.searchParams.get("error");
  if (oauthError) {
    return {
      status: "error",
      message: deps.searchParams.get("error_description") ?? oauthError ?? "Sign-in cancelled.",
    };
  }

  const code = deps.searchParams.get("code");
  if (!code) {
    return { status: "error", message: "Missing authorization code. Try signing in again from Settings." };
  }

  const result = await deps.exchangeCode(deps.href);
  if (!result.ok) {
    return { status: "error", message: result.error };
  }

  const next = deps.consumeReturnPath();
  return { status: "success", next: resolveSafeAuthReturnPath(next) };
}