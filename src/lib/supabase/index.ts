export { getSupabaseClient, resetSupabaseClientForTests } from "./client";
export { isSupabaseConfigured, readSupabaseConfig, resolveAuthCallbackUrl } from "./config";
export type { Database, LifeDocumentRow, ProfileRow } from "./types";
export * from "./auth";