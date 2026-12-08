import { NextRequest, NextResponse } from "next/server";
import {
  CALENDAR_WRITE_SCOPE,
  READ_ONLY_SCOPES,
  getRedirectUri,
  isGoogleOAuthConfigured,
} from "@/lib/google-oauth";

export async function GET(req: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.json(
      { error: "Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET." },
      { status: 500 }
    );
  }

  const writeMode = req.nextUrl.searchParams.get("write") === "1";
  const scopes = writeMode ? [...READ_ONLY_SCOPES, CALENDAR_WRITE_SCOPE] : READ_ONLY_SCOPES;

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  url.searchParams.set("redirect_uri", getRedirectUri(req.nextUrl.origin));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", scopes.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("prompt", "consent");

  return NextResponse.redirect(url.toString());
}
