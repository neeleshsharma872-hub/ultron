import { NextRequest, NextResponse } from "next/server";
import { CALENDAR_WRITE_SCOPE, getValidGoogleAccessToken } from "@/lib/google-oauth";
import { createCalendarEvent, fetchTodayCalendarEvents } from "@/lib/google-apis";
import { CalendarIntent } from "@/types/ultron";

export async function GET(req: NextRequest) {
  try {
    const auth = await getValidGoogleAccessToken();
    if (!auth) {
      return NextResponse.json({ connected: false, events: [] }, { status: 200 });
    }
    const timezone = req.nextUrl.searchParams.get("timezone") || "Asia/Kolkata";
    const events = await fetchTodayCalendarEvents(auth.accessToken, timezone);
    return NextResponse.json({ connected: true, events });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch calendar";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getValidGoogleAccessToken();
    if (!auth) {
      return NextResponse.json({ error: "Google account not connected" }, { status: 401 });
    }
    if (!auth.session.scope?.includes(CALENDAR_WRITE_SCOPE)) {
      return NextResponse.json(
        { error: "Calendar write permission required", needsWriteScope: true },
        { status: 403 }
      );
    }

    const body = (await req.json()) as { intent?: CalendarIntent; timezone?: string };
    if (!body.intent?.summary || !body.intent?.startIso || !body.intent?.endIso) {
      return NextResponse.json({ error: "Invalid calendar intent" }, { status: 400 });
    }

    const created = await createCalendarEvent(
      auth.accessToken,
      body.intent,
      body.timezone || "Asia/Kolkata"
    );
    return NextResponse.json({ ok: true, event: created });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create event";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
