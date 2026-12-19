import { useEffect, useSyncExternalStore } from "react";
import { AI_PRESETS, type AiPresetId, type AiSettings, type ChatMessage } from "./types";

const SETTINGS_KEY = "life-os:ai-settings:v1";
const CHAT_KEY = "life-os:ai-chat:v1";

function defaultSettings(): AiSettings {
  const openai = AI_PRESETS[0]!;
  return {
    version: 1,
    preset: "openai",
    apiKey: "",
    baseUrl: openai.baseUrl,
    model: openai.model,
    includeLifeContext: true,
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
      const parsed = JSON.parse(raw) as Partial<AiSettings>;
      if (parsed.version === 1) settings = { ...defaultSettings(), ...parsed };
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
  settings = { ...settings, ...patch, version: 1 };
  persistSettings();
  emit();
}

export function applyAiPreset(preset: AiPresetId) {
  const meta = AI_PRESETS.find((p) => p.id === preset) ?? AI_PRESETS[0]!;
  setAiSettings({
    preset,
    baseUrl: meta.baseUrl,
    model: preset === "custom" ? settings.model : meta.model,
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