export interface SupabasePublicConfig {
  url: string;
  publishableKey: string;
}

/** Read public Supabase config from Vite env (build-time). Safe on server; returns null when unset. */
export function readSupabaseConfig(): SupabasePublicConfig | null {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (typeof url !== "string" || typeof publishableKey !== "string") return null;
  const trimmedUrl = url.trim();
  const trimmedKey = publishableKey.trim();
  if (!trimmedUrl || !trimmedKey) return null;
  return { url: trimmedUrl, publishableKey: trimmedKey };
}

export function isSupabaseConfigured(): boolean {
  return readSupabaseConfig() !== null;
}

/**
 * OAuth / email redirect target for this deployment.
 * Uses Vite `BASE_URL` so GitHub Pages project sites work (e.g. /repo-name/auth/callback).
 */
export function resolveAuthCallbackUrl(): string {
  if (typeof window === "undefined") return "";
  const base = import.meta.env.BASE_URL ?? "/";
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  return `${window.location.origin}${normalizedBase}auth/callback`;
}