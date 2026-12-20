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

/** Local Ollama only; custom = alternate local base URL (still blocked from cloud in client). */
export type AiPresetId = "ollama" | "custom";

export interface AiSettings {
  version: 2;
  preset: AiPresetId;
  /** Optional; Ollama uses a placeholder when empty. */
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
    id: "ollama",
    label: "Ollama (local)",
    baseUrl: "http://127.0.0.1:11434/v1",
    model: "qwen2.5:7b-instruct",
    hint: "Run ollama pull qwen2.5:7b-instruct — data stays on your machine.",
  },
  {
    id: "custom",
    label: "Custom local URL",
    baseUrl: "http://127.0.0.1:11434/v1",
    model: "qwen2.5:7b-instruct",
    hint: "Another loopback/LAN Ollama URL only. Cloud APIs are blocked.",
  },
];