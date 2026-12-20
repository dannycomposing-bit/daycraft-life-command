/** In-app routes safe to use after OAuth (no open redirects). */
export const AUTH_RETURN_PATHS = [
  "/",
  "/schedule",
  "/projects",
  "/analytics",
  "/assistant",
  "/settings",
] as const;

export type AuthReturnPath = (typeof AUTH_RETURN_PATHS)[number];

const ALLOWED = new Set<string>(AUTH_RETURN_PATHS);

/**
 * Validates a post-auth return path. Rejects external URLs, protocol-relative paths, and unknown routes.
 */
export function resolveSafeAuthReturnPath(
  raw: string | null | undefined,
  fallback: AuthReturnPath = "/settings",
): AuthReturnPath {
  if (raw == null || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;
  if (trimmed.includes("://") || trimmed.includes("\\")) return fallback;
  const pathOnly = trimmed.split("?")[0]!.split("#")[0]!;
  if (!ALLOWED.has(pathOnly)) return fallback;
  return pathOnly as AuthReturnPath;
}

export function storeAuthReturnPath(path: string | undefined) {
  if (typeof window === "undefined") return;
  try {
    const safe = resolveSafeAuthReturnPath(path);
    sessionStorage.setItem("life-os:auth-return", safe);
  } catch {
    // ignore
  }
}

export function consumeAuthReturnPath(): AuthReturnPath {
  if (typeof window === "undefined") return "/settings";
  try {
    const raw = sessionStorage.getItem("life-os:auth-return");
    sessionStorage.removeItem("life-os:auth-return");
    return resolveSafeAuthReturnPath(raw);
  } catch {
    return "/settings";
  }
}