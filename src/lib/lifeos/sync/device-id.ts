import { DEVICE_ID_STORAGE_KEY } from "./types";

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

let cached: string | null = null;

/** Stable installation id for this browser profile (sync Phase 6.1+). */
export function getDeviceId(): string {
  if (cached) return cached;
  if (typeof window === "undefined") return "ssr";
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing) {
      cached = existing;
      return existing;
    }
    const next = uid();
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, next);
    cached = next;
    return next;
  } catch {
    cached = uid();
    return cached;
  }
}

export function resetDeviceIdCacheForTests() {
  cached = null;
}