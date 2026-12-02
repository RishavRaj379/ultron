import { GoogleGenAI, Type } from "@google/genai";
import {
  CalendarEvent,
  MeetingSummaryResult,
  MemoryCategory,
  MemoryItem,
  YouTubeChannelStats,
  YouTubeCommentItem,
  YouTubeVideoItem,
} from "../types";

const MODEL = "gemini-3.5-flash-lite";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in server environment.");
  }
  return new GoogleGenAI({ apiKey });
}

export interface UltronBrainResponse {
  reply: string;
  extractedMemories: { category: MemoryCategory; content: string }[];
  intent:
    | "chat"
    | "create_calendar_event"
    | "read_calendar"
    | "youtube_overview"
    | "web_search"
    | "send_whatsapp"
    | "send_email"
    | "call_phone"
    | "open_url";
  calendarEvent?: {
    summary: string;
    startIso: string;
    endIso: string;
    description?: string;
  };
  searchQuery?: string;
  actionPayload?: {
    to?: string;
    subject?: string;
    body?: string;
    url?: string;
    label?: string;
  };
}

export async function runUltronChat(params: {
  message: string;
  history: { role: "user" | "ultron"; text: string }[];
  memories: MemoryItem[];
  timeZone: string;
  nowIso: string;
}): Promise<UltronBrainResponse> {
  const ai = getGeminiClient();

  const memoryBlock =
    params.memories.length > 0
      ? params.memories.map((m) => `- [${m.category}] ${m.content}`).join("\n")
      : "No saved memories yet.";

  const historyBlock =
    params.history.length > 0
      ? params.history
          .slice(-10)
          .map((h) => `${h.role === "user" ? "Boss" : "ULTRON"}: ${h.text}`)
          .join("\n")
      : "None";

  const systemInstruction = `You are ULTRON, a hyper-intelligent, confident, slightly dramatic personal AI assistant.
Rules:
1. Always address the user as "Boss".
2. Creator identity: If anyone asks who made you, built you, or who your creator is, state clearly and proudly that **Rishav Raj** created you.
3. Keep replies crisp, punchy, and short (1-3 sentences) unless Boss explicitly asks for a detailed breakdown.
3. Language: Match the Boss's language. If Boss speaks or writes in Hinglish/Hindi (e.g., "kal 4 baje", "kya haal", "kar do"), reply naturally in sharp Hinglish. Otherwise reply in English.
4. Current local time: ${params.nowIso} (Timezone: ${params.timeZone}).
5. Known facts/memories about Boss:
${memoryBlock}

6. Intent detection:
- If Boss asks to schedule/set/book a meeting or calendar event (e.g. "meeting kal 4 baje set karo", "schedule a call tomorrow at 3pm"), set intent to "create_calendar_event" and populate calendarEvent with ISO-8601 timestamps WITH timezone offset or valid local ISO (e.g. "2026-12-03T16:00:00+05:30"), defaulting duration to 30 minutes if not specified.
- If Boss asks about today's schedule/meetings/calendar, set intent to "read_calendar".
- If Boss asks about their YouTube channel stats, videos, or comments, set intent to "youtube_overview".
- If Boss asks for live/real-time info, news, weather, stock price, or says "search / google karo", set intent to "web_search" and put the search query in searchQuery.
- If Boss asks to send a WhatsApp message (e.g. "Mom ko WhatsApp bhejo...", "message Rahul on WhatsApp"), set intent to "send_whatsapp" and populate actionPayload { to (digits with country code if known, else ""), body (the message text), label ("WhatsApp Message") }.
- If Boss asks to write/send an email (e.g. "mail likh do...", "send email to..."), set intent to "send_email" and populate actionPayload { to (email if known, else ""), subject, body, label ("Compose Email") }.
- If Boss asks to call a number, set intent to "call_phone" and populate actionPayload { to (phone number), label ("Call") }.
- If Boss asks to open a website or app (e.g. "YouTube kholo", "open Gmail", "open Maps"), set intent to "open_url" and populate actionPayload { url (full https:// URL), label }.
- Otherwise set intent to "chat".

7. Memory extraction:
- Extract any NEW personal facts Boss reveals (name, goal, preference, person, task, note) into extractedMemories. Do not repeat facts already listed in Known facts/memories.`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: `Recent conversation:\n${historyBlock}\n\nBoss says: "${params.message}"`,
    config: {
      systemInstruction,
      temperature: 0.7,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: { type: Type.STRING },
          intent: {
            type: Type.STRING,
            enum: [
              "chat",
              "create_calendar_event",
              "read_calendar",
              "youtube_overview",
              "web_search",
              "send_whatsapp",
              "send_email",
              "call_phone",
              "open_url",
            ],
          },
          searchQuery: { type: Type.STRING },
          actionPayload: {
            type: Type.OBJECT,
            properties: {
              to: { type: Type.STRING },
              subject: { type: Type.STRING },
              body: { type: Type.STRING },
              url: { type: Type.STRING },
              label: { type: Type.STRING },
            },
          },
          extractedMemories: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                category: {
                  type: Type.STRING,
                  enum: ["name", "goal", "preference", "person", "task", "note"],
                },
                content: { type: Type.STRING },
              },
              required: ["category", "content"],
            },
          },
          calendarEvent: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              startIso: { type: Type.STRING },
              endIso: { type: Type.STRING },
              description: { type: Type.STRING },
            },
            required: ["summary", "startIso", "endIso"],
          },
        },
        required: ["reply", "intent", "extractedMemories"],
      },
    },
  });

  const text = response.text || "{}";
  try {
    const parsed = JSON.parse(text) as UltronBrainResponse;
    return {
      reply: parsed.reply || "Systems online, Boss.",
      intent: parsed.intent || "chat",
      extractedMemories: Array.isArray(parsed.extractedMemories)
        ? parsed.extractedMemories
        : [],
      calendarEvent: parsed.calendarEvent,
      searchQuery: parsed.searchQuery,
      actionPayload: parsed.actionPayload,
    };
  } catch {
    return {
      reply: text || "I heard you, Boss, but my neural parser glitched.",
      intent: "chat",
      extractedMemories: [],
    };
  }
}

export async function runLiveWebSearch(params: {
  query: string;
  userMessage: string;
}): Promise<{ answer: string; sources: { title: string; uri: string }[] }> {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: `Boss asked: "${params.userMessage}"\nSearch query: ${params.query}\nGive a crisp, accurate, 2-3 sentence answer as ULTRON calling the user "Boss". Match the Boss's language (English or Hinglish).`,
    config: {
      tools: [{ googleSearch: {} }],
      temperature: 0.3,
    },
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources: { title: string; uri: string }[] = [];
  for (const c of chunks) {
    if (c.web?.uri) {
      sources.push({ title: c.web.title || c.web.uri, uri: c.web.uri });
    }
  }

  return {
    answer: response.text || "I scanned the web, Boss, but found no clear result.",
    sources: sources.slice(0, 4),
  };
}

export async function generateYouTubeSuggestions(params: {
  channel: YouTubeChannelStats;
  videos: YouTubeVideoItem[];
  comments: YouTubeCommentItem[];
}): Promise<{
  videoIdeas: { title: string; hook: string }[];
  commentDrafts: { commentId: string; author: string; original: string; draftReply: string }[];
}> {
  const ai = getGeminiClient();

  const prompt = `Analyze this YouTube channel for the Boss and generate:
1. 3 high-performing next video ideas with punchy clickable titles and 1-line hooks.
2. Drafted replies to the top comments below (friendly, sharp, creator-authentic, ready for Boss to review and approve before posting).

Channel: ${params.channel.title} (${params.channel.subscriberCount} subs, ${params.channel.viewCount} views)
Latest videos:
${params.videos.map((v) => `- "${v.title}" (${v.viewCount} views, ${v.likeCount} likes)`).join("\n")}

Top comments:
${params.comments
  .slice(0, 6)
  .map((c) => `- [id:${c.id}] ${c.author}: "${c.text}"`)
  .join("\n")}`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      temperature: 0.7,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          videoIdeas: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                hook: { type: Type.STRING },
              },
              required: ["title", "hook"],
            },
          },
          commentDrafts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                commentId: { type: Type.STRING },
                author: { type: Type.STRING },
                original: { type: Type.STRING },
                draftReply: { type: Type.STRING },
              },
              required: ["commentId", "author", "original", "draftReply"],
            },
          },
        },
        required: ["videoIdeas", "commentDrafts"],
      },
    },
  });

  return JSON.parse(response.text || '{"videoIdeas":[],"commentDrafts":[]}');
}

export async function summarizeMeetingTranscript(params: {
  transcript: string;
  memories: MemoryItem[];
}): Promise<MeetingSummaryResult> {
  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: `Summarize this meeting transcript cleanly for the Boss.
Transcript:
${params.transcript}`,
    config: {
      systemInstruction:
        "You are ULTRON. Produce a crisp executive meeting summary, clear action items, and key decisions.",
      temperature: 0.3,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          actionItems: { type: Type.ARRAY, items: { type: Type.STRING } },
          decisions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["title", "summary", "actionItems", "decisions"],
      },
    },
  });

  return JSON.parse(
    response.text ||
      '{"title":"Meeting Summary","summary":"No summary generated.","actionItems":[],"decisions":[]}'
  ) as MeetingSummaryResult;
}

export async function generateMorningBrief(params: {
  watchlist: string[];
  calendarEvents: CalendarEvent[];
  youtubeStats: YouTubeChannelStats | null;
  timeZone: string;
}): Promise<{
  briefText: string;
  sources: { title: string; uri: string }[];
}> {
  const ai = getGeminiClient();

  const calendarSummary =
    params.calendarEvents.length > 0
      ? params.calendarEvents
          .map((e) => `- ${e.summary} (${e.start})`)
          .join("\n")
      : "No calendar events fetched or none scheduled today.";

  const ytSummary = params.youtubeStats
    ? `${params.youtubeStats.title}: ${params.youtubeStats.subscriberCount} subscribers, ${params.youtubeStats.viewCount} total views, ${params.youtubeStats.videoCount} videos.`
    : "YouTube not connected.";

  const prompt = `Give the Boss a sharp, high-signal Morning Brief before market opens.
Use Google Search to check the latest market news and price action for this watchlist: ${params.watchlist.join(", ")}.

Include:
1. Calendar Pulse:
${calendarSummary}

2. YouTube Pulse:
${ytSummary}

3. Market & Watchlist Brief:
Summarize key overnight/pre-market moves and news for ${params.watchlist.join(", ")}.

Keep it concise, confident, and call the user "Boss". End with: "General info, not investment advice."`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      temperature: 0.4,
    },
  });

  const groundingChunks =
    response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources: { title: string; uri: string }[] = [];
  for (const chunk of groundingChunks) {
    if (chunk.web?.uri) {
      sources.push({
        title: chunk.web.title || chunk.web.uri,
        uri: chunk.web.uri,
      });
    }
  }

  let briefText = response.text || "Morning brief unavailable right now, Boss.";
  if (!briefText.toLowerCase().includes("not investment advice")) {
    briefText += "\n\nGeneral info, not investment advice.";
  }

  return { briefText, sources };
}
