import {
  CalendarEventItem,
  CalendarIntent,
  CommentDraft,
  GroundedSource,
  MeetingSummaryResult,
  MemoryCategory,
  MemoryItem,
  YouTubeIdea,
  YouTubeOverview,
} from "@/types/ultron";

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

function getGeminiKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables.");
  }
  return key;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    groundingMetadata?: {
      groundingChunks?: Array<{
        web?: { uri?: string; title?: string };
      }>;
    };
  }>;
  error?: { message?: string };
}

async function callGemini(body: Record<string, unknown>): Promise<GeminiResponse> {
  const apiKey = getGeminiKey();
  const res = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = (await res.json()) as GeminiResponse;
  if (!res.ok) {
    throw new Error(data.error?.message || `Gemini API error (${res.status})`);
  }
  return data;
}

function extractText(data: GeminiResponse): string {
  const parts = data.candidates?.[0]?.content?.parts || [];
  return parts.map((p) => p.text || "").join("").trim();
}

function parseJsonSafe<T>(raw: string): T | null {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

export interface UltronChatOutput {
  reply: string;
  newMemories: { category: MemoryCategory; content: string }[];
  calendarIntent: CalendarIntent | null;
}

export async function askUltron(params: {
  message: string;
  history: { role: "user" | "assistant"; content: string }[];
  memories: MemoryItem[];
  calendarEvents?: CalendarEventItem[];
  youtube?: YouTubeOverview | null;
  timezone?: string;
}): Promise<UltronChatOutput> {
  const now = new Date();
  const tz = params.timezone || "Asia/Kolkata";
  const memoryBlock =
    params.memories.length > 0
      ? params.memories.map((m) => `- [${m.category}] ${m.content}`).join("\n")
      : "No saved memories yet.";

  const calendarBlock =
    params.calendarEvents && params.calendarEvents.length > 0
      ? params.calendarEvents
          .map((e) => `- ${e.summary} (${e.start} to ${e.end})`)
          .join("\n")
      : "No calendar events loaded or not connected.";

  const youtubeBlock = params.youtube
    ? `Channel: ${params.youtube.channelTitle} | Subscribers: ${params.youtube.subscribers} | Total Views: ${params.youtube.views} | Videos: ${params.youtube.videoCount}`
    : "YouTube not connected.";

  const systemInstruction = `You are ULTRON — a personal AI assistant.
PERSONALITY:
- Confident, razor-smart, slightly dramatic and cinematic (like an evolved AI core), yet loyal and concise.
- Always address the user as "Boss".
- Keep replies SHORT and punchy (1-3 sentences ideal for voice playback) unless the user asks for detailed analysis.
- Language matching: If the user speaks Hinglish (Hindi + English in Latin script, e.g. "kal 4 baje meeting set karo", "kya haal hai"), reply naturally in Hinglish while still calling them "Boss". Otherwise reply in crisp English.

CURRENT CONTEXT:
- Current ISO time: ${now.toISOString()} (User timezone: ${tz})
- Known Memories about Boss:
${memoryBlock}
- Today's Calendar:
${calendarBlock}
- YouTube Stats:
${youtubeBlock}

CAPABILITIES & OUTPUT FORMAT:
Return ONLY valid JSON matching this exact schema:
{
  "reply": "string (your spoken response to Boss)",
  "newMemories": [
    { "category": "identity|goal|preference|person|task|meeting|other", "content": "concise third-person or factual note about Boss" }
  ],
  "calendarIntent": null OR {
    "summary": "Event title",
    "startIso": "ISO 8601 datetime with timezone offset, e.g. 2026-12-08T16:00:00+05:30",
    "endIso": "ISO 8601 datetime (default 30-60 mins after start)",
    "description": "optional short note"
  }
}

RULES:
1. Extract newMemories ONLY when the user reveals a durable fact (name, goal, preference, important person, recurring task). Do not save trivial greetings.
2. Set calendarIntent ONLY when the user explicitly asks to schedule/create a meeting or calendar event (e.g., "meeting kal 4 baje set karo"). Resolve relative dates like "kal" (tomorrow) or "aaj" (today) using Current ISO time and timezone ${tz}.`;

  const contents = [
    ...params.history.slice(-10).map((h) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content }],
    })),
    { role: "user", parts: [{ text: params.message }] },
  ];

  const data = await callGemini({
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents,
    generationConfig: {
      temperature: 0.7,
      responseMimeType: "application/json",
    },
  });

  const text = extractText(data);
  const parsed = parseJsonSafe<UltronChatOutput>(text);
  if (parsed && typeof parsed.reply === "string") {
    return {
      reply: parsed.reply,
      newMemories: Array.isArray(parsed.newMemories) ? parsed.newMemories : [],
      calendarIntent: parsed.calendarIntent || null,
    };
  }

  return {
    reply: text || "Systems online, Boss. Say that again?",
    newMemories: [],
    calendarIntent: null,
  };
}

export async function summarizeMeeting(transcript: string): Promise<MeetingSummaryResult> {
  const systemInstruction = `You are ULTRON. Summarize this meeting transcript for Boss.
Return ONLY valid JSON:
{
  "title": "Short meeting title",
  "summary": "Clean 3-5 sentence executive summary",
  "actionItems": ["Action item 1", "Action item 2"],
  "memoryFacts": [
    { "category": "meeting|task|person|goal", "content": "Key decision or commitment to remember" }
  ]
}`;

  const data = await callGemini({
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: "user", parts: [{ text: transcript }] }],
    generationConfig: {
      temperature: 0.3,
      responseMimeType: "application/json",
    },
  });

  const parsed = parseJsonSafe<MeetingSummaryResult>(extractText(data));
  if (parsed) return parsed;

  return {
    title: "Meeting Summary",
    summary: extractText(data) || "Unable to summarize transcript.",
    actionItems: [],
    memoryFacts: [],
  };
}

export async function generateYouTubeSuggestions(youtube: YouTubeOverview): Promise<{
  videoIdeas: YouTubeIdea[];
  commentDrafts: CommentDraft[];
}> {
  const systemInstruction = `You are ULTRON acting as Boss's YouTube strategist.
Given channel stats, recent videos, and top comments, generate:
1. 3 high-CTR video ideas with punchy titles and hooks.
2. Draft replies for up to 3 top comments (friendly, smart, engaging).
Return ONLY valid JSON:
{
  "videoIdeas": [{ "title": "...", "hook": "...", "reason": "..." }],
  "commentDrafts": [{ "commentId": "...", "author": "...", "videoTitle": "...", "originalComment": "...", "suggestedReply": "..." }]
}`;

  const data = await callGemini({
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: "user", parts: [{ text: JSON.stringify(youtube) }] }],
    generationConfig: {
      temperature: 0.7,
      responseMimeType: "application/json",
    },
  });

  const parsed = parseJsonSafe<{ videoIdeas: YouTubeIdea[]; commentDrafts: CommentDraft[] }>(
    extractText(data)
  );
  return (
    parsed || {
      videoIdeas: [],
      commentDrafts: [],
    }
  );
}

export async function generateMarketBrief(watchlist: string[]): Promise<{
  brief: string;
  sources: GroundedSource[];
}> {
  const tickers = watchlist.join(", ");
  const prompt = `Give Boss a crisp, pre-market Morning Brief covering today's latest market sentiment and key news for these watchlist items: ${tickers}.
Keep it scannable (bullet points, under 180 words), confident, and focused on notable price/news catalysts.
End with: "General info, not investment advice."`;

  const data = await callGemini({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    tools: [{ google_search: {} }],
    generationConfig: {
      temperature: 0.4,
    },
  });

  const brief = extractText(data);
  const chunks = data.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources: GroundedSource[] = [];
  const seen = new Set<string>();

  for (const c of chunks) {
    const uri = c.web?.uri;
    const title = c.web?.title || uri;
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      sources.push({ title: title || "Source", url: uri });
    }
  }

  return {
    brief: brief || "Market data unavailable right now, Boss. General info, not investment advice.",
    sources: sources.slice(0, 6),
  };
}
