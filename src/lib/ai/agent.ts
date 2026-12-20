import {
  AiRequestError,
  createChatCompletion,
  isToolsNotSupportedError,
  isToolsUnsupportedMessage,
  type CreateChatCompletionOptions,
} from "./client";
import type { ChatCompletionMessage, ToolCall } from "./api-types";
import { LIFE_OS_OPENAI_TOOLS } from "./tools/definitions";
import { normalizeToolName, WRITE_TOOL_NAMES, type LifeOsToolName } from "./tools/definitions";
import {
  executeReadTool,
  executeWriteTool,
  isKnownToolName,
  validateToolArgs,
} from "./tools/execute";
import { prepareWriteTool } from "./nl-command/prepare-write";
import { riskLabel } from "./nl-command/risk";
import { toolResultContent, type ToolResult } from "./tools/schemas";

export const DEFAULT_MAX_AGENT_ITERATIONS = 12;

export interface AgentToolEvent {
  phase: "start" | "result" | "confirm";
  toolCallId: string;
  name: string;
  argsJson: string;
  result?: ToolResult;
  summary?: string;
  risk?: string;
  detailLines?: string[];
}

export interface RunAgentOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: ChatCompletionMessage[];
  signal?: AbortSignal;
  maxIterations?: number;
  /** When a write tool is requested, return true to execute. */
  confirmWrite: (payload: {
    toolCallId: string;
    name: LifeOsToolName;
    argsJson: string;
    summary: string;
    risk: string;
    detailLines: string[];
  }) => Promise<{ approved: boolean; argsJson?: string }>;
  onEvent?: (event: AgentToolEvent) => void;
}

export type AgentRunResult =
  | {
      ok: true;
      finalContent: string;
      messages: ChatCompletionMessage[];
      toolEvents: AgentToolEvent[];
      usedTools: boolean;
    }
  | {
      ok: false;
      error: string;
      code?: string;
      toolsUnsupported?: boolean;
      messages?: ChatCompletionMessage[];
      toolEvents: AgentToolEvent[];
    };

async function runOneTool(
  call: ToolCall,
  confirmWrite: RunAgentOptions["confirmWrite"],
  onEvent?: RunAgentOptions["onEvent"],
): Promise<{ toolMessage: ChatCompletionMessage; event: AgentToolEvent[] }> {
  const events: AgentToolEvent[] = [];
  const rawName = call.function.name;
  const argsJson = call.function.arguments ?? "{}";
  const name = normalizeToolName(rawName);

  if (!name || !isKnownToolName(rawName)) {
    const result: ToolResult = { ok: false, error: `Unknown tool: ${rawName}` };
    events.push({ phase: "result", toolCallId: call.id, name: rawName, argsJson, result });
    onEvent?.(events[events.length - 1]!);
    return {
      toolMessage: { role: "tool", tool_call_id: call.id, content: toolResultContent(result) },
      event: events,
    };
  }

  const validationError = validateToolArgs(rawName, argsJson);
  if (validationError) {
    events.push({ phase: "result", toolCallId: call.id, name, argsJson, result: validationError });
    onEvent?.(events[events.length - 1]!);
    return {
      toolMessage: { role: "tool", tool_call_id: call.id, content: toolResultContent(validationError) },
      event: events,
    };
  }

  events.push({ phase: "start", toolCallId: call.id, name, argsJson });
  onEvent?.(events[events.length - 1]!);

  let result: ToolResult;

  if (WRITE_TOOL_NAMES.has(name)) {
    const prepared = prepareWriteTool(rawName, argsJson);
    if (!prepared.ok) {
      result = prepared.result;
    } else {
      const { summary, argsJson: resolvedJson, detailLines, risk } = prepared.prepared;
      const riskText = riskLabel(risk);
      events.push({
        phase: "confirm",
        toolCallId: call.id,
        name,
        argsJson: resolvedJson,
        summary,
        risk: riskText,
        detailLines,
      });
      onEvent?.(events[events.length - 1]!);

      const decision = await confirmWrite({
        toolCallId: call.id,
        name,
        argsJson: resolvedJson,
        summary,
        risk: riskText,
        detailLines,
      });
      if (!decision.approved) {
        result = { ok: false, error: "User declined this change", code: "user_rejected" };
      } else {
        const finalArgs = decision.argsJson ?? resolvedJson;
        const reprepared = prepareWriteTool(name, finalArgs);
        if (!reprepared.ok) {
          result = reprepared.result;
        } else {
          result = executeWriteTool(name, reprepared.prepared.argsJson);
        }
      }
    }
  } else {
    result = executeReadTool(rawName, argsJson);
  }

  events.push({ phase: "result", toolCallId: call.id, name, argsJson, result });
  onEvent?.(events[events.length - 1]!);

  return {
    toolMessage: { role: "tool", tool_call_id: call.id, content: toolResultContent(result) },
    event: events,
  };
}

export async function runAgentWithTools(opts: RunAgentOptions): Promise<AgentRunResult> {
  const maxIterations = opts.maxIterations ?? DEFAULT_MAX_AGENT_ITERATIONS;
  const thread = [...opts.messages];
  const toolEvents: AgentToolEvent[] = [];
  let usedTools = false;

  const requestBase: Omit<CreateChatCompletionOptions, "messages"> = {
    baseUrl: opts.baseUrl,
    apiKey: opts.apiKey,
    model: opts.model,
    signal: opts.signal,
    tools: LIFE_OS_OPENAI_TOOLS,
    toolChoice: "auto",
  };

  try {
    for (let i = 0; i < maxIterations; i += 1) {
      const completion = await createChatCompletion({ ...requestBase, messages: thread });
      const choice = completion.choices[0];
      if (!choice) {
        return { ok: false, error: "Empty completion response", toolEvents };
      }

      const msg = choice.message;
      const toolCalls = msg.tool_calls;

      if (toolCalls && toolCalls.length > 0) {
        usedTools = true;
        thread.push({
          role: "assistant",
          content: msg.content ?? null,
          tool_calls: toolCalls,
        });

        for (const call of toolCalls) {
          const { toolMessage, event } = await runOneTool(call, opts.confirmWrite, opts.onEvent);
          toolEvents.push(...event);
          thread.push(toolMessage);
        }
        continue;
      }

      const text = msg.content?.trim();
      if (text) {
        return {
          ok: true,
          finalContent: text,
          messages: thread,
          toolEvents,
          usedTools,
        };
      }

      return {
        ok: false,
        error: "Assistant returned no message and no tool calls",
        code: "empty_assistant",
        messages: thread,
        toolEvents,
      };
    }

    return {
      ok: false,
      error: `Stopped after ${maxIterations} tool rounds (safety limit)`,
      code: "max_iterations",
      messages: thread,
      toolEvents,
    };
  } catch (e) {
    if (
      isToolsNotSupportedError(e) ||
      (e instanceof AiRequestError &&
        isToolsUnsupportedMessage(e.message, e.status ?? 400))
    ) {
      const message = e instanceof Error ? e.message : "Tools not supported";
      return {
        ok: false,
        error: message,
        code: "tools_unsupported",
        toolsUnsupported: true,
        toolEvents,
      };
    }
    if (e instanceof DOMException && e.name === "AbortError") {
      return { ok: false, error: "Request aborted", code: "aborted", toolEvents };
    }
    const message = e instanceof Error ? e.message : "Agent failed";
    return { ok: false, error: message, toolEvents };
  }
}