import { cookies } from "next/headers";
import { decryptJson, encryptJson } from "@/lib/crypto";

export const GOOGLE_COOKIE_NAME = "ultron_google_session";

export const READ_ONLY_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/calendar.readonly",
];

export const CALENDAR_WRITE_SCOPE = "https://www.googleapis.com/auth/calendar.events";

export interface GoogleSessionData {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  scope: string;
  email?: string;
  name?: string;
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function getRedirectUri(origin: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || origin;
  return `${base}/api/auth/google/callback`;
}

export async function getGoogleSession(): Promise<GoogleSessionData | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(GOOGLE_COOKIE_NAME)?.value;
  if (!raw) return null;
  return decryptJson<GoogleSessionData>(raw);
}

export async function setGoogleSessionCookie(session: GoogleSessionData): Promise<void> {
  const cookieStore = await cookies();
  const sealed = encryptJson(session);
  cookieStore.set(GOOGLE_COOKIE_NAME, sealed, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export async function clearGoogleSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(GOOGLE_COOKIE_NAME);
}

export async function getValidGoogleAccessToken(): Promise<{
  accessToken: string;
  session: GoogleSessionData;
} | null> {
  const session = await getGoogleSession();
  if (!session) return null;

  // Refresh if within 60s of expiry
  if (Date.now() < session.expiresAt - 60_000) {
    return { accessToken: session.accessToken, session };
  }

  if (!session.refreshToken || !isGoogleOAuthConfigured()) {
    return null;
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: session.refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as {
    access_token: string;
    expires_in: number;
    scope?: string;
  };

  const updated: GoogleSessionData = {
    ...session,
    accessToken: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
    scope: data.scope || session.scope,
  };

  await setGoogleSessionCookie(updated);
  return { accessToken: updated.accessToken, session: updated };
}
