import type { AiSettings } from "./types";

/** Ollama ignores the key; kept for OpenAI-compatible client shape. */
export const OLLAMA_PLACEHOLDER_API_KEY = "ollama";

const CLOUD_HOST_DENY = [
  "api.openai.com",
  "openrouter.ai",
  "api.groq.com",
  "anthropic.com",
  "generativelanguage.googleapis.com",
  "api.together.xyz",
  "api.mistral.ai",
  "openai.azure.com",
];

/** Models verified for tool use on ~8GB VRAM (user still pulls via Ollama). */
export const RECOMMENDED_OLLAMA_MODELS = [
  "qwen2.5:7b-instruct",
  "llama3.1:8b-instruct",
  "mistral:7b-instruct",
] as const;

export function getDefaultOllamaBaseUrl(): string {
  const fromEnv = typeof import.meta !== "undefined" ? import.meta.env.VITE_OLLAMA_BASE_URL : undefined;
  if (fromEnv && String(fromEnv).trim()) {
    return String(fromEnv).replace(/\/+$/, "");
  }
  if (typeof window !== "undefined" && import.meta.env.DEV) {
    const base = import.meta.env.BASE_URL ?? "/";
    const path = `${base}api/ollama/v1`.replace(/([^:]\/)\/+/g, "$1");
    return `${window.location.origin}${path.startsWith("/") ? path : `/${path}`}`.replace(/\/+$/, "");
  }
  return "http://127.0.0.1:11434/v1";
}

function hostFromBaseUrl(baseUrl: string): string | null {
  const trimmed = baseUrl.trim();
  if (!trimmed || trimmed.startsWith("/")) return null;
  try {
    return new URL(trimmed).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isLocalAiBaseUrl(baseUrl: string): boolean {
  const trimmed = baseUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") || trimmed.startsWith("http://localhost") || trimmed.startsWith("http://127.0.0.1")) {
    if (trimmed.includes("api/ollama")) return true;
  }
  if (trimmed.startsWith("/")) return false;
  const host = hostFromBaseUrl(trimmed);
  if (!host) return false;
  if (CLOUD_HOST_DENY.some((h) => host === h || host.endsWith(`.${h}`))) return false;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    if (u.protocol === "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(host)) {
      return false;
    }
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "[::1]" ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    );
  } catch {
    return false;
  }
}

export function assertLocalAiBaseUrl(baseUrl: string): void {
  if (!isLocalAiBaseUrl(baseUrl)) {
    throw new Error(
      "Daycraft only allows local AI (Ollama). Use http://127.0.0.1:11434/v1 or the dev proxy path api/ollama/v1 — not cloud APIs.",
    );
  }
}

export function resolveAiApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  return trimmed || OLLAMA_PLACEHOLDER_API_KEY;
}

export function isAiConfigured(settings: Pick<AiSettings, "baseUrl" | "model">): boolean {
  return Boolean(settings.model.trim()) && isLocalAiBaseUrl(settings.baseUrl);
}