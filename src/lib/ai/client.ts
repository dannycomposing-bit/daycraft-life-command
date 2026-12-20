import type {
  ChatCompletionMessage,
  ChatCompletionResponse,
  OpenAiToolDefinition,
  ToolChoice,
} from "./api-types";
import type { ChatMessage } from "./types";
import { assertLocalAiBaseUrl, resolveAiApiKey } from "./local-policy";

export class AiRequestError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "AiRequestError";
    this.status = status;
  }
}

export class ToolsNotSupportedError extends AiRequestError {
  constructor(message: string, status?: number) {
    super(message, status);
    this.name = "ToolsNotSupportedError";
  }
}

export function isToolsNotSupportedError(e: unknown): e is ToolsNotSupportedError {
  return e instanceof ToolsNotSupportedError || (e instanceof Error && e.name === "ToolsNotSupportedError");
}

export function trimBaseUrl(url: string) {
  return url.replace(/\/+$/, "");
}

export function isToolsUnsupportedMessage(message: string, status: number): boolean {
  const m = message.toLowerCase();
  if (status === 404 && m.includes("tools")) return true;
  if (m.includes("tool") && (m.includes("not support") || m.includes("unsupported") || m.includes("unknown"))) {
    return true;
  }
  if (m.includes("function calling") && m.includes("not")) return true;
  if (m.includes("does not support tools")) return true;
  return false;
}

export interface CreateChatCompletionOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: ChatCompletionMessage[];
  maxTokens?: number;
  signal?: AbortSignal;
  tools?: OpenAiToolDefinition[];
  toolChoice?: ToolChoice;
}

export async function createChatCompletion(opts: CreateChatCompletionOptions): Promise<ChatCompletionResponse> {
  assertLocalAiBaseUrl(opts.baseUrl);
  const key = resolveAiApiKey(opts.apiKey);

  const url = `${trimBaseUrl(opts.baseUrl)}/chat/completions`;
  const body: Record<string, unknown> = {
    model: opts.model,
    messages: opts.messages,
    max_tokens: opts.maxTokens ?? 2048,
    temperature: 0.6,
  };
  if (opts.tools?.length) {
    body.tools = opts.tools;
    body.tool_choice = opts.toolChoice ?? "auto";
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(body),
      signal: opts.signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new AiRequestError(
      "Network error — is Ollama running? Check base URL, WSL port forwarding, and CORS (OLLAMA_ORIGINS) or use the dev proxy.",
    );
  }

  const text = await res.text();
  let data: ChatCompletionResponse;
  try {
    data = JSON.parse(text) as ChatCompletionResponse;
  } catch {
    throw new AiRequestError(res.ok ? "Invalid JSON from API" : text.slice(0, 200), res.status);
  }

  if (!res.ok) {
    const errMsg = data.error?.message ?? text.slice(0, 200) ?? res.statusText;
    if (opts.tools?.length && isToolsUnsupportedMessage(errMsg, res.status)) {
      throw new ToolsNotSupportedError(errMsg, res.status);
    }
    throw new AiRequestError(errMsg, res.status);
  }

  return data;
}

/** Text-only helper (connection test, legacy path). */
export async function chatCompletion(opts: {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: Pick<ChatMessage, "role" | "content">[];
  maxTokens?: number;
  signal?: AbortSignal;
}): Promise<string> {
  const data = await createChatCompletion({
    ...opts,
    messages: opts.messages as ChatCompletionMessage[],
  });
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    const msg = data.choices?.[0]?.message;
    if (msg?.tool_calls?.length) {
      throw new AiRequestError("Model returned tool calls instead of text (try the agent or another model).");
    }
    throw new AiRequestError("No content in API response.");
  }
  return content;
}

/** Parse optional ```lifeos_tasks``` block from assistant reply. */
export function parseSuggestedTasks(text: string): {
  displayText: string;
  tasks: { hour?: number; startMinute?: number; title: string; duration: number; category?: string; categoryId?: string }[];
} {
  const match = text.match(/```lifeos_tasks\s*([\s\S]*?)```/i);
  if (!match) return { displayText: text, tasks: [] };
  const displayText = text.replace(match[0], "").trim();
  try {
    const raw = JSON.parse(match[1]!) as unknown;
    if (!Array.isArray(raw)) return { displayText, tasks: [] };
    const tasks = raw
      .filter((t): t is Record<string, unknown> => !!t && typeof t === "object")
      .map((t) => {
        const startMinute = t.startMinute !== undefined ? Number(t.startMinute) : undefined;
        const hour = t.hour !== undefined ? Number(t.hour) : undefined;
        return {
          startMinute,
          hour,
          title: String(t.title ?? ""),
          duration: Number(t.duration ?? 60),
          category: t.category !== undefined ? String(t.category) : undefined,
          categoryId: t.categoryId !== undefined ? String(t.categoryId) : undefined,
        };
      })
      .filter((t) => {
        if (!t.title) return false;
        if (t.startMinute !== undefined && !Number.isNaN(t.startMinute)) return t.startMinute >= 0 && t.startMinute < 1440;
        if (t.hour !== undefined && !Number.isNaN(t.hour)) return t.hour >= 0 && t.hour <= 23;
        return false;
      });
    return { displayText, tasks };
  } catch {
    return { displayText, tasks: [] };
  }
}