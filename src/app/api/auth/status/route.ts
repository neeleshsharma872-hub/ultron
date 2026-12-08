import { NextResponse } from "next/server";
import {
  CALENDAR_WRITE_SCOPE,
  clearGoogleSessionCookie,
  getGoogleSession,
  isGoogleOAuthConfigured,
} from "@/lib/google-oauth";

export async function GET() {
  const session = await getGoogleSession();
  return NextResponse.json({
    connected: Boolean(session),
    email: session?.email,
    name: session?.name,
    hasCalendarWrite: Boolean(session?.scope?.includes(CALENDAR_WRITE_SCOPE)),
    configured: isGoogleOAuthConfigured(),
  });
}

export async function DELETE() {
  await clearGoogleSessionCookie();
  return NextResponse.json({ ok: true });
}
