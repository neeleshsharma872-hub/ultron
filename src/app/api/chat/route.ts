import { NextRequest, NextResponse } from "next/server";
import { askUltron } from "@/lib/gemini";
import { CALENDAR_WRITE_SCOPE, getValidGoogleAccessToken } from "@/lib/google-oauth";
import {
  createCalendarEvent,
  fetchTodayCalendarEvents,
  fetchYouTubeOverview,
} from "@/lib/google-apis";
import { MemoryItem } from "@/types/ultron";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      message?: string;
      history?: { role: "user" | "assistant"; content: string }[];
      memories?: MemoryItem[];
      timezone?: string;
    };

    const message = body.message?.trim();
    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const timezone = body.timezone || "Asia/Kolkata";
    const googleAuth = await getValidGoogleAccessToken();

    let calendarEvents = undefined;
    let youtube = null;

    if (googleAuth) {
      const [calRes, ytRes] = await Promise.allSettled([
        fetchTodayCalendarEvents(googleAuth.accessToken, timezone),
        fetchYouTubeOverview(googleAuth.accessToken),
      ]);
      if (calRes.status === "fulfilled") calendarEvents = calRes.value;
      if (ytRes.status === "fulfilled") youtube = ytRes.value;
    }

    const result = await askUltron({
      message,
      history: body.history || [],
      memories: body.memories || [],
      calendarEvents,
      youtube,
      timezone,
    });

    let calendarEventCreated = undefined;
    let calendarNeedsAuth = undefined;

    if (result.calendarIntent) {
      const hasWrite = Boolean(googleAuth?.session.scope?.includes(CALENDAR_WRITE_SCOPE));
      if (googleAuth && hasWrite) {
        try {
          calendarEventCreated = await createCalendarEvent(
            googleAuth.accessToken,
            result.calendarIntent,
            timezone
          );
        } catch {
          calendarNeedsAuth = result.calendarIntent;
        }
      } else {
        calendarNeedsAuth = result.calendarIntent;
      }
    }

    return NextResponse.json({
      reply: result.reply,
      newMemories: result.newMemories,
      calendarEventCreated,
      calendarNeedsAuth,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to process chat";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
