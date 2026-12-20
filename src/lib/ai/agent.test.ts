import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as client from "./client";
import { runAgentWithTools } from "./agent";
import { ToolsNotSupportedError, createChatCompletion } from "./client";
import { addTask } from "@/lib/lifeos/actions";
import { toDateKey } from "@/lib/lifeos/logic";
import { initStore, resetToEmpty } from "@/lib/lifeos/store";

describe("AI agent loop", () => {
  const today = toDateKey(new Date());

  beforeEach(() => {
    initStore();
    resetToEmpty();
    vi.restoreAllMocks();
  });

  it("runs sequential read tool calls until final text", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  role: "assistant",
                  content: null,
                  tool_calls: [
                    {
                      id: "call_1",
                      type: "function",
                      function: { name: "get_projects", arguments: "{}" },
                    },
                  ],
                },
                finish_reason: "tool_calls",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: { role: "assistant", content: "You have no projects yet." },
                finish_reason: "stop",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await runAgentWithTools({
      baseUrl: "http://127.0.0.1:11434/v1",
      apiKey: "sk-test",
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: "test" },
        { role: "user", content: "list projects" },
      ],
      confirmWrite: async () => ({ approved: true }),
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.finalContent).toContain("no projects");
      expect(result.toolEvents.some((e) => e.name === "get_projects" && e.result?.ok)).toBe(true);
    }
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("requires confirmation before write tools run", async () => {
    addTask({ date: today, startMinute: 9 * 60, title: "T", duration: 60, categoryId: "projects" });
    const taskId = addTask({ date: today, startMinute: 10 * 60, title: "Complete me", duration: 30, categoryId: "projects" });

    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                role: "assistant",
                content: null,
                tool_calls: [
                  {
                    id: "call_w",
                    type: "function",
                    function: {
                      name: "complete_task",
                      arguments: JSON.stringify({ id: taskId }),
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { role: "assistant", content: "Marked done." } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    let confirmCalls = 0;
    const result = await runAgentWithTools({
      baseUrl: "http://127.0.0.1:11434/v1",
      apiKey: "sk-test",
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: "test" },
        { role: "user", content: "complete task" },
      ],
      confirmWrite: async () => {
        confirmCalls += 1;
        return { approved: true };
      },
    });

    expect(confirmCalls).toBe(1);
    expect(result.ok).toBe(true);
    const denied = result.toolEvents.find((e) => e.name === "complete_task" && e.phase === "result");
    expect(denied?.result?.ok).toBe(true);
  });

  it("reports user rejection without claiming success", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  role: "assistant",
                  content: null,
                  tool_calls: [
                    {
                      id: "c1",
                      type: "function",
                      function: {
                        name: "create_project",
                        arguments: JSON.stringify({ name: "X", category: "dev" }),
                      },
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { role: "assistant", content: "OK, not created." } }],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await runAgentWithTools({
      baseUrl: "http://127.0.0.1:11434/v1",
      apiKey: "sk-test",
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "add project" }],
      confirmWrite: async () => ({ approved: false }),
    });

    const toolResult = result.toolEvents.find((e) => e.phase === "result" && e.name === "create_project");
    expect(toolResult?.result?.ok).toBe(false);
    if (toolResult?.result && !toolResult.result.ok) {
      expect(toolResult.result.code).toBe("user_rejected");
    }
  });

  it("handles unsupported tool calling from the API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { message: "does not support tools" } }), { status: 400 }),
      ),
    );

    await expect(
      createChatCompletion({
        baseUrl: "http://127.0.0.1:11434/v1",
        apiKey: "sk",
        model: "test",
        messages: [{ role: "user", content: "hi" }],
        tools: [{ type: "function", function: { name: "get_projects", description: "x", parameters: {} } }],
      }),
    ).rejects.toBeInstanceOf(ToolsNotSupportedError);
  });

  it("agent marks tools_unsupported when the completion client fails with tool errors", async () => {
    vi.spyOn(client, "createChatCompletion").mockRejectedValueOnce(
      new ToolsNotSupportedError("does not support tools", 400),
    );

    const agentResult = await runAgentWithTools({
      baseUrl: "http://127.0.0.1:11434/v1",
      apiKey: "sk",
      model: "test",
      messages: [{ role: "user", content: "hi" }],
      confirmWrite: async () => ({ approved: true }),
    });

    expect(agentResult.ok).toBe(false);
    if (!agentResult.ok) {
      expect(agentResult.toolsUnsupported).toBe(true);
      expect(agentResult.code).toBe("tools_unsupported");
    }
  });

  it("returns validation errors to the model for bad tool args", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  role: "assistant",
                  content: null,
                  tool_calls: [
                    {
                      id: "bad",
                      type: "function",
                      function: { name: "create_task", arguments: '{"hour":3}' },
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { role: "assistant", content: "Invalid args noted." } }],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await runAgentWithTools({
      baseUrl: "http://127.0.0.1:11434/v1",
      apiKey: "sk-test",
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "create bad task" }],
      confirmWrite: async () => ({ approved: true }),
    });

    const ev = result.toolEvents.find((e) => e.phase === "result" && e.name === "create_task");
    expect(ev?.result?.ok).toBe(false);
    if (ev?.result && !ev.result.ok) expect(ev.result.code).toBe("validation_error");
    expect(result.toolEvents.some((e) => e.phase === "confirm")).toBe(false);
  });
});