export type ChatRole = "user" | "assistant" | "system";

export interface ChatToolTraceEntry {
  toolCallId: string;
  name: string;
  phase: "start" | "result" | "confirm";
  summary?: string;
  ok?: boolean;
  error?: string;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
  /** Tool activity for assistant turns using the agent loop. */
  toolTrace?: ChatToolTraceEntry[];
}

export type AiPresetId = "openai" | "openrouter" | "groq" | "custom";

export interface AiSettings {
  version: 1;
  preset: AiPresetId;
  apiKey: string;
  baseUrl: string;
  model: string;
  /** Send today's schedule, habits, projects as context with each chat. */
  includeLifeContext: boolean;
}

export const AI_PRESETS: {
  id: AiPresetId;
  label: string;
  baseUrl: string;
  model: string;
  hint: string;
}[] = [
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    hint: "کلید از platform.openai.com",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openai/gpt-4o-mini",
    hint: "کلید از openrouter.ai — چند مدل در یک API",
  },
  {
    id: "groq",
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "llama-3.3-70b-versatile",
    hint: "کلید از console.groq.com",
  },
  {
    id: "custom",
    label: "Custom (OpenAI-compatible)",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    hint: "هر سرویسی که /chat/completions دارد",
  },
];