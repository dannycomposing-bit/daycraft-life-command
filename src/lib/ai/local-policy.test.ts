import { describe, expect, it } from "vitest";
import { getDefaultOllamaBaseUrl, isLocalAiBaseUrl, resolveAiApiKey } from "./local-policy";

describe("local-policy", () => {
  it("allows loopback and LAN hosts", () => {
    expect(isLocalAiBaseUrl("http://127.0.0.1:11434/v1")).toBe(true);
    expect(isLocalAiBaseUrl("http://localhost:11434/v1")).toBe(true);
    expect(isLocalAiBaseUrl("/api/ollama/v1")).toBe(true);
  });

  it("blocks known cloud providers", () => {
    expect(isLocalAiBaseUrl("https://api.openai.com/v1")).toBe(false);
    expect(isLocalAiBaseUrl("https://openrouter.ai/api/v1")).toBe(false);
  });

  it("uses placeholder API key when empty", () => {
    expect(resolveAiApiKey("")).toBe("ollama");
    expect(resolveAiApiKey("  ")).toBe("ollama");
    expect(resolveAiApiKey("custom")).toBe("custom");
  });

  it("default base URL points at local Ollama or dev proxy", () => {
    const url = getDefaultOllamaBaseUrl();
    expect(url.includes("11434/v1") || url.includes("api/ollama/v1")).toBe(true);
  });
});