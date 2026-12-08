export type MemoryCategory =
  | "identity"
  | "goal"
  | "preference"
  | "person"
  | "task"
  | "meeting"
  | "other";

export interface MemoryItem {
  id: string;
  category: MemoryCategory;
  content: string;
  source: "auto" | "manual" | "meeting";
  createdAt: string;
  updatedAt: string;
}

export interface CalendarIntent {
  summary: string;
  startIso: string;
  endIso: string;
  description?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  calendarEventCreated?: {
    summary: string;
    start: string;
    htmlLink?: string;
  };
  calendarNeedsAuth?: CalendarIntent;
  memoriesAdded?: string[];
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  start: string;
  end: string;
  location?: string;
  htmlLink?: string;
  status?: string;
}

export interface VideoSummary {
  id: string;
  title: string;
  publishedAt: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  thumbnail?: string;
}

export interface CommentItem {
  id: string;
  videoId: string;
  videoTitle: string;
  author: string;
  text: string;
  likeCount: number;
  publishedAt: string;
}

export interface YouTubeOverview {
  channelId: string;
  channelTitle: string;
  subscribers: number;
  views: number;
  videoCount: number;
  latestVideos: VideoSummary[];
  topComments: CommentItem[];
}

export interface YouTubeIdea {
  title: string;
  hook: string;
  reason: string;
}

export interface CommentDraft {
  commentId: string;
  author: string;
  videoTitle: string;
  originalComment: string;
  suggestedReply: string;
}

export interface MeetingSummaryResult {
  title: string;
  summary: string;
  actionItems: string[];
  memoryFacts: { category: MemoryCategory; content: string }[];
}

export interface GroundedSource {
  title: string;
  url: string;
}

export interface MorningBriefData {
  generatedAt: string;
  calendarEvents: CalendarEventItem[];
  calendarConnected: boolean;
  youtube: YouTubeOverview | null;
  youtubeConnected: boolean;
  marketBrief: string;
  groundedSources: GroundedSource[];
  disclaimer: "General info, not investment advice";
}

export interface GoogleAuthStatus {
  connected: boolean;
  email?: string;
  name?: string;
  hasCalendarWrite: boolean;
  configured: boolean;
}
