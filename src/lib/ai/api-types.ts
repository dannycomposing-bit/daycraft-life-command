/** OpenAI-compatible chat message shapes for the agent loop. */

export interface ToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export type ChatCompletionMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export interface AssistantCompletionMessage {
  role: "assistant";
  content: string | null;
  tool_calls?: ToolCall[];
}

export interface ChatCompletionChoice {
  index: number;
  message: AssistantCompletionMessage;
  finish_reason?: string | null;
}

export interface ChatCompletionResponse {
  choices: ChatCompletionChoice[];
  error?: { message?: string; type?: string; code?: string };
}

export type ToolChoice = "auto" | "none" | { type: "function"; function: { name: string } };

export interface OpenAiToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}