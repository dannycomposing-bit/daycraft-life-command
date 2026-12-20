import type { AuthError, Session, User } from "@supabase/supabase-js";
import { resolveAuthCallbackUrl } from "./config";
import { getSupabaseClient } from "./client";

export type AuthResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: string };

function mapAuthError(error: AuthError | null): AuthResult<never> {
  if (!error) return { ok: false, error: "Unknown authentication error" };
  return { ok: false, error: error.message, code: error.code };
}

export async function fetchInitialSession(): Promise<{ session: Session | null; user: User | null }> {
  const client = getSupabaseClient();
  if (!client) return { session: null, user: null };
  const { data, error } = await client.auth.getSession();
  if (error) return { session: null, user: null };
  return { session: data.session, user: data.session?.user ?? null };
}

export async function signInWithEmailPassword(
  email: string,
  password: string,
): Promise<AuthResult<{ user: User; session: Session | null }>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Cloud sign-in is not configured on this deployment." };
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) return mapAuthError(error);
  return { ok: true, data: { user: data.user, session: data.session } };
}

export async function signUpWithEmailPassword(
  email: string,
  password: string,
): Promise<AuthResult<{ user: User | null; session: Session | null; needsEmailVerification: boolean }>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Cloud sign-up is not configured on this deployment." };
  const redirectTo = resolveAuthCallbackUrl();
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: redirectTo },
  });
  if (error) return mapAuthError(error);
  const needsEmailVerification = !data.session && !!data.user && !data.user.email_confirmed_at;
  return { ok: true, data: { user: data.user, session: data.session, needsEmailVerification } };
}

export async function signInWithGoogle(): Promise<AuthResult<void>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Google sign-in is not configured on this deployment." };
  const redirectTo = resolveAuthCallbackUrl();
  const { error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: false,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) return mapAuthError(error);
  return { ok: true, data: undefined };
}

export async function sendPasswordReset(email: string): Promise<AuthResult<void>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Password recovery is not configured on this deployment." };
  const redirectTo = resolveAuthCallbackUrl();
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) return mapAuthError(error);
  return { ok: true, data: undefined };
}

export async function signOut(): Promise<AuthResult<void>> {
  const client = getSupabaseClient();
  if (!client) return { ok: true, data: undefined };
  const { error } = await client.auth.signOut();
  if (error) return mapAuthError(error);
  return { ok: true, data: undefined };
}

/** Exchange PKCE authorization code on the dedicated callback route (call once per redirect). */
export async function completeOAuthCallbackFromUrl(url: string): Promise<AuthResult<{ session: Session | null }>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Cloud auth is not configured." };
  const { data, error } = await client.auth.exchangeCodeForSession(url);
  if (error) return mapAuthError(error);
  return { ok: true, data: { session: data.session } };
}