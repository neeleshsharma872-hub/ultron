import { NextRequest, NextResponse } from "next/server";
import { generateMarketBrief } from "@/lib/gemini";
import { fetchTodayCalendarEvents, fetchYouTubeOverview } from "@/lib/google-apis";
import { getValidGoogleAccessToken } from "@/lib/google-oauth";
import { MorningBriefData } from "@/types/ultron";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { watchlist?: string[]; timezone?: string };
    const watchlist =
      body.watchlist && body.watchlist.length > 0
        ? body.watchlist
        : ["NIFTY 50", "RELIANCE", "TCS", "NVDA", "AAPL"];
    const timezone = body.timezone || "Asia/Kolkata";

    const auth = await getValidGoogleAccessToken();

    const [calResult, ytResult, marketResult] = await Promise.allSettled([
      auth ? fetchTodayCalendarEvents(auth.accessToken, timezone) : Promise.resolve([]),
      auth ? fetchYouTubeOverview(auth.accessToken) : Promise.resolve(null),
      generateMarketBrief(watchlist),
    ]);

    const response: MorningBriefData = {
      generatedAt: new Date().toISOString(),
      calendarConnected: Boolean(auth),
      calendarEvents: calResult.status === "fulfilled" ? calResult.value : [],
      youtubeConnected: Boolean(auth),
      youtube: ytResult.status === "fulfilled" ? ytResult.value : null,
      marketBrief:
        marketResult.status === "fulfilled"
          ? marketResult.value.brief
          : "Market brief unavailable right now, Boss. General info, not investment advice.",
      groundedSources: marketResult.status === "fulfilled" ? marketResult.value.sources : [],
      disclaimer: "General info, not investment advice",
    };

    return NextResponse.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate Morning Brief";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
