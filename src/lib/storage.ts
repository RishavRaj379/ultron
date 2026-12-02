import { ChatMessage, MemoryCategory, MemoryItem, UltronSettings } from "./types";

const MEMORIES_KEY = "ultron_memories_v1";
const CHAT_KEY = "ultron_chat_v1";
const WATCHLIST_KEY = "ultron_watchlist_v1";
const SETTINGS_KEY = "ultron_settings_v1";

export const DEFAULT_WATCHLIST = ["RELIANCE.NS", "TCS.NS", "HDFCBANK.NS", "NVDA", "AAPL"];

export const DEFAULT_SETTINGS: UltronSettings = {
  autoSpeak: true,
  wakeWordEnabled: false,
  speechLang: "en-IN",
  userTimezone:
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata"
      : "Asia/Kolkata",
};

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadMemories(): MemoryItem[] {
  return safeRead<MemoryItem[]>(MEMORIES_KEY, []);
}

export function saveMemories(memories: MemoryItem[]): void {
  safeWrite(MEMORIES_KEY, memories);
}

export function addMemoryItem(
  category: MemoryCategory,
  content: string
): MemoryItem[] {
  const existing = loadMemories();
  const normalized = content.trim().toLowerCase();
  if (!normalized) return existing;

  const duplicate = existing.find(
    (m) => m.category === category && m.content.trim().toLowerCase() === normalized
  );
  if (duplicate) return existing;

  const now = new Date().toISOString();
  const next: MemoryItem[] = [
    {
      id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      category,
      content: content.trim(),
      createdAt: now,
      updatedAt: now,
    },
    ...existing,
  ];
  saveMemories(next);
  return next;
}

export function mergeNewMemories(
  items: { category: MemoryCategory; content: string }[]
): MemoryItem[] {
  let current = loadMemories();
  for (const item of items) {
    current = addMemoryItem(item.category, item.content);
  }
  return current;
}

export function selectRelevantMemories(
  query: string,
  memories: MemoryItem[],
  limit = 15
): MemoryItem[] {
  if (memories.length <= limit) return memories;
  const words = query
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 2);

  const scored = memories.map((m) => {
    let score = 0;
    if (m.category === "name") score += 10;
    if (m.category === "goal" || m.category === "task") score += 3;
    const text = m.content.toLowerCase();
    for (const w of words) {
      if (text.includes(w)) score += 5;
    }
    return { m, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.m);
}

export function loadChatHistory(): ChatMessage[] {
  return safeRead<ChatMessage[]>(CHAT_KEY, []);
}

export function saveChatHistory(messages: ChatMessage[]): void {
  safeWrite(CHAT_KEY, messages.slice(-60));
}

export function loadWatchlist(): string[] {
  return safeRead<string[]>(WATCHLIST_KEY, DEFAULT_WATCHLIST);
}

export function saveWatchlist(symbols: string[]): void {
  safeWrite(WATCHLIST_KEY, symbols);
}

export function loadSettings(): UltronSettings {
  return { ...DEFAULT_SETTINGS, ...safeRead<Partial<UltronSettings>>(SETTINGS_KEY, {}) };
}

export function saveSettings(settings: UltronSettings): void {
  safeWrite(SETTINGS_KEY, settings);
}
