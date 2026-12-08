import { ChatMessage, MemoryCategory, MemoryItem } from "@/types/ultron";

const MEMORIES_KEY = "ultron_memories_v1";
const CHAT_KEY = "ultron_chat_history_v1";
const WATCHLIST_KEY = "ultron_watchlist_v1";
const SETTINGS_KEY = "ultron_settings_v1";

export const DEFAULT_WATCHLIST = ["NIFTY 50", "RELIANCE", "TCS", "NVDA", "AAPL"];

export interface UltronSettings {
  wakeWordEnabled: boolean;
  voiceOutputEnabled: boolean;
}

const DEFAULT_SETTINGS: UltronSettings = {
  wakeWordEnabled: false,
  voiceOutputEnabled: true,
};

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadMemories(): MemoryItem[] {
  if (typeof window === "undefined") return [];
  return safeParse<MemoryItem[]>(localStorage.getItem(MEMORIES_KEY), []);
}

export function saveMemories(memories: MemoryItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(MEMORIES_KEY, JSON.stringify(memories));
}

export function addMemories(
  items: { category: MemoryCategory; content: string; source?: "auto" | "manual" | "meeting" }[]
): MemoryItem[] {
  const existing = loadMemories();
  const normalizedSet = new Set(existing.map((m) => m.content.trim().toLowerCase()));
  const now = new Date().toISOString();
  const added: MemoryItem[] = [];

  for (const item of items) {
    const clean = item.content.trim();
    if (!clean || normalizedSet.has(clean.toLowerCase())) continue;
    normalizedSet.add(clean.toLowerCase());
    const entry: MemoryItem = {
      id: crypto.randomUUID(),
      category: item.category || "other",
      content: clean,
      source: item.source || "auto",
      createdAt: now,
      updatedAt: now,
    };
    existing.unshift(entry);
    added.push(entry);
  }

  saveMemories(existing);
  return added;
}

export function selectRelevantMemories(query: string, memories: MemoryItem[], limit = 15): MemoryItem[] {
  if (memories.length <= limit) return memories;
  const tokens = query
    .toLowerCase()
    .split(/\W+/)
    .filter((t) => t.length > 2);

  const scored = memories.map((m) => {
    const text = m.content.toLowerCase();
    let score = 0;
    if (m.category === "identity") score += 4;
    if (m.category === "goal" || m.category === "task") score += 2;
    for (const tok of tokens) {
      if (text.includes(tok)) score += 3;
    }
    return { memory: m, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.memory);
}

export function loadChatHistory(): ChatMessage[] {
  if (typeof window === "undefined") return [];
  return safeParse<ChatMessage[]>(localStorage.getItem(CHAT_KEY), []);
}

export function saveChatHistory(messages: ChatMessage[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-50)));
}

export function loadWatchlist(): string[] {
  if (typeof window === "undefined") return DEFAULT_WATCHLIST;
  const list = safeParse<string[]>(localStorage.getItem(WATCHLIST_KEY), DEFAULT_WATCHLIST);
  return list.length > 0 ? list : DEFAULT_WATCHLIST;
}

export function saveWatchlist(list: string[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(WATCHLIST_KEY, JSON.stringify(list));
}

export function loadSettings(): UltronSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  return { ...DEFAULT_SETTINGS, ...safeParse<Partial<UltronSettings>>(localStorage.getItem(SETTINGS_KEY), {}) };
}

export function saveSettings(settings: UltronSettings): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
