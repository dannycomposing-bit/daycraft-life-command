import type {
  ChatCompletionMessage,
  ChatCompletionResponse,
  OpenAiToolDefinition,
  ToolChoice,
} from "./api-types";
import type { ChatMessage } from "./types";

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

function trimBaseUrl(url: string) {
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
  const key = opts.apiKey.trim();
  if (!key) throw new AiRequestError("API key is empty. Add your key in AI settings.");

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
      "Network error — check base URL, CORS (some providers block browser calls), or try OpenRouter.",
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
  tasks: { hour: number; title: string; duration: number; category: string }[];
} {
  const match = text.match(/```lifeos_tasks\s*([\s\S]*?)```/i);
  if (!match) return { displayText: text, tasks: [] };
  const displayText = text.replace(match[0], "").trim();
  try {
    const raw = JSON.parse(match[1]!) as unknown;
    if (!Array.isArray(raw)) return { displayText, tasks: [] };
    const tasks = raw
      .filter((t): t is Record<string, unknown> => !!t && typeof t === "object")
      .map((t) => ({
        hour: Number(t.hour),
        title: String(t.title ?? ""),
        duration: Number(t.duration ?? 60),
        category: String(t.category ?? "dev"),
      }))
      .filter((t) => t.title && t.hour >= 6 && t.hour <= 23);
    return { displayText, tasks };
  } catch {
    return { displayText, tasks: [] };
  }
}