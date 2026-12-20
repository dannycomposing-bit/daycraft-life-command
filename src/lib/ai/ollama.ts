import { trimBaseUrl } from "./client";
import { assertLocalAiBaseUrl, getDefaultOllamaBaseUrl, resolveAiApiKey } from "./local-policy";

export type OllamaHealth = { ok: true; models: string[] } | { ok: false; error: string };

function tagsUrl(baseUrl: string): string {
  const root = trimBaseUrl(baseUrl).replace(/\/v1$/i, "");
  return `${root}/api/tags`;
}

export async function checkOllamaHealth(
  baseUrl: string,
  signal?: AbortSignal,
): Promise<OllamaHealth> {
  try {
    assertLocalAiBaseUrl(baseUrl);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid base URL" };
  }

  try {
    const res = await fetch(tagsUrl(baseUrl), { method: "GET", signal });
    const text = await res.text();
    if (!res.ok) {
      return { ok: false, error: text.slice(0, 200) || `HTTP ${res.status}` };
    }
    const data = JSON.parse(text) as { models?: { name?: string }[] };
    const models = (data.models ?? []).map((m) => m.name).filter((n): n is string => Boolean(n));
    return { ok: true, models };
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    const hint =
      baseUrl.includes("api/ollama") || getDefaultOllamaBaseUrl() === baseUrl
        ? "Is Ollama running? In dev, the Vite proxy expects Ollama at 127.0.0.1:11434."
        : "Is Ollama running? Set OLLAMA_HOST=0.0.0.0 in WSL and allow CORS (OLLAMA_ORIGINS) if needed.";
    return {
      ok: false,
      error: `Cannot reach Ollama — ${hint}`,
    };
  }
}

/** Minimal chat ping (used by connection test). */
export async function pingOllamaModel(opts: {
  baseUrl: string;
  apiKey: string;
  model: string;
  signal?: AbortSignal;
}): Promise<string> {
  const url = `${trimBaseUrl(opts.baseUrl)}/chat/completions`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${resolveAiApiKey(opts.apiKey)}`,
    },
    body: JSON.stringify({
      model: opts.model,
      messages: [
        { role: "system", content: "Reply with exactly: ok" },
        { role: "user", content: "ping" },
      ],
      max_tokens: 16,
      stream: false,
    }),
    signal: opts.signal,
  });
  const text = await res.text();
  let data: { choices?: { message?: { content?: string } }[]; error?: { message?: string } };
  try {
    data = JSON.parse(text) as typeof data;
  } catch {
    throw new Error(res.ok ? "Invalid JSON from Ollama" : text.slice(0, 200));
  }
  if (!res.ok) {
    throw new Error(data.error?.message ?? text.slice(0, 200) ?? `HTTP ${res.status}`);
  }
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("No content in Ollama response.");
  return content;
}