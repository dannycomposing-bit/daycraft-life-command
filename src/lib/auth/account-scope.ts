const LAST_AUTH_USER_KEY = "life-os:last-auth-user-id";

/** Record the last authenticated user (persists across sign-out for switch warnings). */
export function recordAuthenticatedUserId(userId: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LAST_AUTH_USER_KEY, userId);
  } catch {
    // ignore
  }
}

/** @internal tests */
export function clearRememberedAuthUserIdForTests() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(LAST_AUTH_USER_KEY);
  } catch {
    // ignore
  }
}

export function getRememberedAuthUserId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(LAST_AUTH_USER_KEY);
  } catch {
    return null;
  }
}

export function authUserDiffersFromRemembered(userId: string): boolean {
  const prev = getRememberedAuthUserId();
  return !!prev && prev !== userId;
}