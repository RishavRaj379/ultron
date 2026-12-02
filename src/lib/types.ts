export type MemoryCategory =
  | "name"
  | "goal"
  | "preference"
  | "person"
  | "task"
  | "meeting"
  | "note";

export interface MemoryItem {
  id: string;
  category: MemoryCategory;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  summary: string;
  start: string;
  end: string;
  location?: string;
  htmlLink?: string;
}

export interface YouTubeChannelStats {
  id: string;
  title: string;
  customUrl?: string;
  thumbnail?: string;
  subscriberCount: string;
  viewCount: string;
  videoCount: string;
}

export interface YouTubeVideoItem {
  id: string;
  title: string;
  publishedAt: string;
  thumbnail?: string;
  viewCount: string;
  likeCount: string;
  commentCount: string;
}

export interface YouTubeCommentItem {
  id: string;
  videoId: string;
  videoTitle?: string;
  author: string;
  text: string;
  likeCount: number;
  publishedAt: string;
}

export interface UltronActionResult {
  type:
    | "calendar_created"
    | "calendar_read"
    | "youtube_summary"
    | "meeting_saved"
    | "web_search"
    | "send_whatsapp"
    | "send_email"
    | "call_phone"
    | "open_url";
  summary: string;
  url?: string;
  sources?: { title: string; uri: string }[];
  data?: unknown;
}

export interface ChatMessage {
  id: string;
  role: "user" | "ultron";
  text: string;
  timestamp: string;
  action?: UltronActionResult;
}

export interface UltronSettings {
  autoSpeak: boolean;
  wakeWordEnabled: boolean;
  speechLang: "en-IN" | "en-US" | "hi-IN";
  userTimezone: string;
}

export interface MeetingSummaryResult {
  title: string;
  summary: string;
  actionItems: string[];
  decisions: string[];
}

export interface MorningBriefResponse {
  briefText: string;
  disclaimer: string;
  calendarEvents: CalendarEvent[];
  youtubeStats: YouTubeChannelStats | null;
  sources: { title: string; uri: string }[];
  generatedAt: string;
}
