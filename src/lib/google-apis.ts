import { CalendarEventItem, CalendarIntent, CommentItem, VideoSummary, YouTubeOverview } from "@/types/ultron";

export async function fetchTodayCalendarEvents(
  accessToken: string,
  timeZone = "Asia/Kolkata"
): Promise<CalendarEventItem[]> {
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);

  const url = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
  url.searchParams.set("timeMin", startOfDay.toISOString());
  url.searchParams.set("timeMax", endOfDay.toISOString());
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("orderBy", "startTime");
  url.searchParams.set("timeZone", timeZone);
  url.searchParams.set("maxResults", "15");

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Calendar API error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      summary?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
      location?: string;
      htmlLink?: string;
      status?: string;
    }>;
  };

  return (data.items || []).map((item) => ({
    id: item.id,
    summary: item.summary || "(Untitled Event)",
    start: item.start?.dateTime || item.start?.date || "",
    end: item.end?.dateTime || item.end?.date || "",
    location: item.location,
    htmlLink: item.htmlLink,
    status: item.status,
  }));
}

export async function createCalendarEvent(
  accessToken: string,
  intent: CalendarIntent,
  timeZone = "Asia/Kolkata"
): Promise<{ id: string; summary: string; start: string; htmlLink?: string }> {
  const res = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      summary: intent.summary,
      description: intent.description || "Scheduled by ULTRON",
      start: { dateTime: intent.startIso, timeZone },
      end: { dateTime: intent.endIso, timeZone },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    const err = new Error(`Calendar create error (${res.status}): ${errText}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }

  const created = (await res.json()) as {
    id: string;
    summary: string;
    start?: { dateTime?: string };
    htmlLink?: string;
  };

  return {
    id: created.id,
    summary: created.summary,
    start: created.start?.dateTime || intent.startIso,
    htmlLink: created.htmlLink,
  };
}

export async function fetchYouTubeOverview(accessToken: string): Promise<YouTubeOverview | null> {
  const chRes = await fetch(
    "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!chRes.ok) {
    const errText = await chRes.text();
    throw new Error(`YouTube channels error (${chRes.status}): ${errText}`);
  }

  const chData = (await chRes.json()) as {
    items?: Array<{
      id: string;
      snippet?: { title?: string };
      statistics?: { subscriberCount?: string; viewCount?: string; videoCount?: string };
      contentDetails?: { relatedPlaylists?: { uploads?: string } };
    }>;
  };

  const channel = chData.items?.[0];
  if (!channel) return null;

  const uploadsPlaylistId = channel.contentDetails?.relatedPlaylists?.uploads;
  let latestVideos: VideoSummary[] = [];
  const topComments: CommentItem[] = [];

  if (uploadsPlaylistId) {
    const plRes = await fetch(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(
        uploadsPlaylistId
      )}&maxResults=5`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    if (plRes.ok) {
      const plData = (await plRes.json()) as {
        items?: Array<{
          contentDetails?: { videoId?: string };
          snippet?: { title?: string; publishedAt?: string; thumbnails?: { medium?: { url?: string } } };
        }>;
      };

      const videoIds = (plData.items || [])
        .map((i) => i.contentDetails?.videoId)
        .filter((id): id is string => Boolean(id));

      if (videoIds.length > 0) {
        const vRes = await fetch(
          `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${encodeURIComponent(
            videoIds.join(",")
          )}`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );

        if (vRes.ok) {
          const vData = (await vRes.json()) as {
            items?: Array<{
              id: string;
              snippet?: {
                title?: string;
                publishedAt?: string;
                thumbnails?: { medium?: { url?: string } };
              };
              statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
            }>;
          };

          latestVideos = (vData.items || []).map((v) => ({
            id: v.id,
            title: v.snippet?.title || "Untitled",
            publishedAt: v.snippet?.publishedAt || "",
            viewCount: Number(v.statistics?.viewCount || 0),
            likeCount: Number(v.statistics?.likeCount || 0),
            commentCount: Number(v.statistics?.commentCount || 0),
            thumbnail: v.snippet?.thumbnails?.medium?.url,
          }));

          // Fetch top comments for the top 2 latest videos
          for (const vid of latestVideos.slice(0, 2)) {
            try {
              const cRes = await fetch(
                `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${encodeURIComponent(
                  vid.id
                )}&order=relevance&maxResults=4`,
                { headers: { Authorization: `Bearer ${accessToken}` } }
              );
              if (cRes.ok) {
                const cData = (await cRes.json()) as {
                  items?: Array<{
                    id: string;
                    snippet?: {
                      topLevelComment?: {
                        snippet?: {
                          authorDisplayName?: string;
                          textDisplay?: string;
                          textOriginal?: string;
                          likeCount?: number;
                          publishedAt?: string;
                        };
                      };
                    };
                  }>;
                };
                for (const thread of cData.items || []) {
                  const s = thread.snippet?.topLevelComment?.snippet;
                  if (s) {
                    topComments.push({
                      id: thread.id,
                      videoId: vid.id,
                      videoTitle: vid.title,
                      author: s.authorDisplayName || "Viewer",
                      text: s.textOriginal || s.textDisplay || "",
                      likeCount: s.likeCount || 0,
                      publishedAt: s.publishedAt || "",
                    });
                  }
                }
              }
            } catch {
              // Comments might be disabled on a video; ignore gracefully
            }
          }
        }
      }
    }
  }

  return {
    channelId: channel.id,
    channelTitle: channel.snippet?.title || "My Channel",
    subscribers: Number(channel.statistics?.subscriberCount || 0),
    views: Number(channel.statistics?.viewCount || 0),
    videoCount: Number(channel.statistics?.videoCount || 0),
    latestVideos,
    topComments: topComments.slice(0, 6),
  };
}
