import { useEffect, useSyncExternalStore } from "react";
import { getDefaultOllamaBaseUrl, isLocalAiBaseUrl, OLLAMA_PLACEHOLDER_API_KEY } from "./local-policy";
import { AI_PRESETS, type AiPresetId, type AiSettings, type ChatMessage } from "./types";

const SETTINGS_KEY = "life-os:ai-settings:v1";
const CHAT_KEY = "life-os:ai-chat:v1";

function defaultSettings(): AiSettings {
  const ollama = AI_PRESETS[0]!;
  return {
    version: 2,
    preset: "ollama",
    apiKey: OLLAMA_PLACEHOLDER_API_KEY,
    baseUrl:
      typeof window !== "undefined" ? getDefaultOllamaBaseUrl() : ollama.baseUrl,
    model: ollama.model,
    includeLifeContext: true,
  };
}

function migrateStoredSettings(parsed: Partial<AiSettings> & { version?: number }): AiSettings {
  const defaults = defaultSettings();
  if (parsed.version === 2) {
    return { ...defaults, ...parsed, version: 2 };
  }
  const keepModel = typeof parsed.model === "string" && parsed.model.trim() ? parsed.model : defaults.model;
  const keepContext = parsed.includeLifeContext ?? true;
  if (parsed.preset === "custom" && parsed.baseUrl && isLocalAiBaseUrl(parsed.baseUrl)) {
    return {
      ...defaults,
      version: 2,
      preset: "custom",
      baseUrl: parsed.baseUrl,
      model: keepModel,
      includeLifeContext: keepContext,
      apiKey: OLLAMA_PLACEHOLDER_API_KEY,
    };
  }
  return {
    ...defaults,
    version: 2,
    model: keepModel,
    includeLifeContext: keepContext,
  };
}

let settings: AiSettings = defaultSettings();
let messages: ChatMessage[] = [];
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function persistSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

function persistChat() {
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify(messages));
  } catch {
    // ignore
  }
}

function load() {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiSettings> & { version?: number };
      settings = migrateStoredSettings(parsed);
      if (!isLocalAiBaseUrl(settings.baseUrl)) {
        settings = { ...settings, baseUrl: getDefaultOllamaBaseUrl(), preset: "ollama" };
      }
      persistSettings();
    }
  } catch {
    settings = defaultSettings();
  }
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    if (raw) messages = JSON.parse(raw) as ChatMessage[];
  } catch {
    messages = [];
  }
}

let loaded = false;
function ensureLoaded() {
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    load();
  }
}

export function getAiSettings(): AiSettings {
  ensureLoaded();
  return settings;
}

export function getChatMessages(): ChatMessage[] {
  ensureLoaded();
  return messages;
}

export function setAiSettings(patch: Partial<AiSettings>) {
  ensureLoaded();
  settings = { ...settings, ...patch, version: 2 };
  persistSettings();
  emit();
}

export function applyAiPreset(preset: AiPresetId) {
  const meta = AI_PRESETS.find((p) => p.id === preset) ?? AI_PRESETS[0]!;
  const baseUrl = preset === "ollama" ? getDefaultOllamaBaseUrl() : settings.baseUrl || meta.baseUrl;
  setAiSettings({
    preset,
    baseUrl: preset === "ollama" ? baseUrl : settings.baseUrl,
    model: preset === "custom" ? settings.model : meta.model,
    apiKey: OLLAMA_PLACEHOLDER_API_KEY,
  });
}

export function setChatMessages(next: ChatMessage[]) {
  ensureLoaded();
  messages = next;
  persistChat();
  emit();
}

export function appendChatMessage(msg: ChatMessage) {
  setChatMessages([...getChatMessages(), msg]);
}

export function clearChatHistory() {
  setChatMessages([]);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAiSettings(): AiSettings {
  const s = useSyncExternalStore(
    subscribe,
    () => {
      ensureLoaded();
      return settings;
    },
    () => defaultSettings(),
  );
  useEffect(() => ensureLoaded(), []);
  return s;
}

export function useAiChat(): ChatMessage[] {
  const m = useSyncExternalStore(
    subscribe,
    () => {
      ensureLoaded();
      return messages;
    },
    () => [],
  );
  useEffect(() => ensureLoaded(), []);
  return m;
}