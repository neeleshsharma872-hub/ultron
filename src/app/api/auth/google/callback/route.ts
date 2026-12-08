import { NextRequest, NextResponse } from "next/server";
import { getRedirectUri, isGoogleOAuthConfigured, setGoogleSessionCookie } from "@/lib/google-oauth";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const error = req.nextUrl.searchParams.get("error");

  if (error) {
    return NextResponse.redirect(new URL(`/?auth_error=${encodeURIComponent(error)}`, req.nextUrl.origin));
  }

  if (!code || !isGoogleOAuthConfigured()) {
    return NextResponse.redirect(new URL("/?auth_error=missing_code", req.nextUrl.origin));
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: getRedirectUri(req.nextUrl.origin),
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/?auth_error=token_exchange_failed", req.nextUrl.origin));
    }

    const tokenData = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
      scope: string;
    };

    let email: string | undefined;
    let name: string | undefined;

    const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (userRes.ok) {
      const userData = (await userRes.json()) as { email?: string; name?: string };
      email = userData.email;
      name = userData.name;
    }

    await setGoogleSessionCookie({
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresAt: Date.now() + tokenData.expires_in * 1000,
      scope: tokenData.scope || "",
      email,
      name,
    });

    return NextResponse.redirect(new URL("/?google_connected=1", req.nextUrl.origin));
  } catch {
    return NextResponse.redirect(new URL("/?auth_error=oauth_exception", req.nextUrl.origin));
  }
}
