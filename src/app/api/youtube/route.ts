import { NextResponse } from "next/server";
import { generateYouTubeSuggestions } from "@/lib/gemini";
import { fetchYouTubeOverview } from "@/lib/google-apis";
import { getValidGoogleAccessToken } from "@/lib/google-oauth";

export async function GET() {
  try {
    const auth = await getValidGoogleAccessToken();
    if (!auth) {
      return NextResponse.json({ connected: false, youtube: null });
    }

    const youtube = await fetchYouTubeOverview(auth.accessToken);
    if (!youtube) {
      return NextResponse.json({ connected: true, youtube: null, suggestions: null });
    }

    let suggestions = { videoIdeas: [], commentDrafts: [] } as Awaited<
      ReturnType<typeof generateYouTubeSuggestions>
    >;
    try {
      suggestions = await generateYouTubeSuggestions(youtube);
    } catch {
      // Return raw stats even if Gemini suggestion fails
    }

    return NextResponse.json({ connected: true, youtube, suggestions });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch YouTube data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
