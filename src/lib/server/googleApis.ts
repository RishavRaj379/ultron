import {
  CalendarEvent,
  YouTubeChannelStats,
  YouTubeCommentItem,
  YouTubeVideoItem,
} from "../types";

export async function fetchTodayCalendarEvents(
  accessToken: string,
  timeZone = "Asia/Kolkata"
): Promise<CalendarEvent[]> {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const dateStr = formatter.format(now); // YYYY-MM-DD in user's timezone

  const startOfDay = new Date(`${dateStr}T00:00:00`);
  const endOfDay = new Date(`${dateStr}T23:59:59`);

  // Add generous +/- 12h UTC window and filter/order via Google Calendar API
  const timeMin = new Date(startOfDay.getTime() - 12 * 3600 * 1000).toISOString();
  const timeMax = new Date(endOfDay.getTime() + 12 * 3600 * 1000).toISOString();

  const url = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
  url.searchParams.set("timeMin", timeMin);
  url.searchParams.set("timeMax", timeMax);
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("orderBy", "startTime");
  url.searchParams.set("timeZone", timeZone);
  url.searchParams.set("maxResults", "25");

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Calendar API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const items = Array.isArray(data.items) ? data.items : [];

  return items
    .filter((item: Record<string, unknown>) => {
      const startObj = item.start as { dateTime?: string; date?: string } | undefined;
      const startVal = startObj?.dateTime || startObj?.date || "";
      if (!startVal) return false;
      const itemDate = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(startVal));
      return itemDate === dateStr;
    })
    .map((item: Record<string, unknown>) => {
      const startObj = item.start as { dateTime?: string; date?: string } | undefined;
      const endObj = item.end as { dateTime?: string; date?: string } | undefined;
      return {
        id: String(item.id || ""),
        summary: String(item.summary || "Untitled Event"),
        start: String(startObj?.dateTime || startObj?.date || ""),
        end: String(endObj?.dateTime || endObj?.date || ""),
        location: item.location ? String(item.location) : undefined,
        htmlLink: item.htmlLink ? String(item.htmlLink) : undefined,
      };
    });
}

export async function createCalendarEvent(
  accessToken: string,
  input: {
    summary: string;
    startIso: string;
    endIso: string;
    description?: string;
    timeZone?: string;
  }
): Promise<CalendarEvent> {
  const timeZone = input.timeZone || "Asia/Kolkata";
  const res = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: input.summary,
        description: input.description || "Scheduled by ULTRON",
        start: { dateTime: input.startIso, timeZone },
        end: { dateTime: input.endIso, timeZone },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Calendar create error (${res.status}): ${errText}`);
  }

  const item = await res.json();
  return {
    id: String(item.id || ""),
    summary: String(item.summary || input.summary),
    start: String(item.start?.dateTime || input.startIso),
    end: String(item.end?.dateTime || input.endIso),
    htmlLink: item.htmlLink ? String(item.htmlLink) : undefined,
  };
}

export async function fetchYouTubeOverview(accessToken: string): Promise<{
  channel: YouTubeChannelStats | null;
  videos: YouTubeVideoItem[];
  comments: YouTubeCommentItem[];
}> {
  const channelRes = await fetch(
    "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );

  if (!channelRes.ok) {
    const err = await channelRes.text();
    throw new Error(`YouTube channel error (${channelRes.status}): ${err}`);
  }

  const channelData = await channelRes.json();
  const ch = channelData.items?.[0];
  if (!ch) {
    return { channel: null, videos: [], comments: [] };
  }

  const channel: YouTubeChannelStats = {
    id: ch.id,
    title: ch.snippet?.title || "My Channel",
    customUrl: ch.snippet?.customUrl,
    thumbnail: ch.snippet?.thumbnails?.default?.url,
    subscriberCount: ch.statistics?.subscriberCount || "0",
    viewCount: ch.statistics?.viewCount || "0",
    videoCount: ch.statistics?.videoCount || "0",
  };

  // Latest videos
  const searchRes = await fetch(
    "https://www.googleapis.com/youtube/v3/search?part=snippet&forMine=true&type=video&order=date&maxResults=5",
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );

  let videos: YouTubeVideoItem[] = [];
  if (searchRes.ok) {
    const searchData = await searchRes.json();
    const videoIds: string[] = (searchData.items || [])
      .map((item: { id?: { videoId?: string } }) => item.id?.videoId)
      .filter(Boolean);

    if (videoIds.length > 0) {
      const vidsRes = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${videoIds.join(",")}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
        }
      );
      if (vidsRes.ok) {
        const vidsData = await vidsRes.json();
        videos = (vidsData.items || []).map((v: Record<string, unknown>) => {
          const snippet = v.snippet as Record<string, unknown>;
          const stats = v.statistics as Record<string, unknown>;
          const thumbs = snippet?.thumbnails as Record<string, { url?: string }>;
          return {
            id: String(v.id),
            title: String(snippet?.title || "Untitled"),
            publishedAt: String(snippet?.publishedAt || ""),
            thumbnail: thumbs?.medium?.url || thumbs?.default?.url,
            viewCount: String(stats?.viewCount || "0"),
            likeCount: String(stats?.likeCount || "0"),
            commentCount: String(stats?.commentCount || "0"),
          };
        });
      }
    }
  }

  // Top comments across channel
  let comments: YouTubeCommentItem[] = [];
  const commentsRes = await fetch(
    `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&allThreadsRelatedToChannelId=${encodeURIComponent(
      channel.id
    )}&order=relevance&maxResults=10`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );

  if (commentsRes.ok) {
    const cData = await commentsRes.json();
    const titleById = new Map(videos.map((v) => [v.id, v.title]));
    comments = (cData.items || []).map((thread: Record<string, unknown>) => {
      const top = (thread.snippet as Record<string, unknown>)?.topLevelComment as Record<
        string,
        unknown
      >;
      const snip = top?.snippet as Record<string, unknown>;
      const videoId = String(snip?.videoId || "");
      return {
        id: String(thread.id || ""),
        videoId,
        videoTitle: titleById.get(videoId),
        author: String(snip?.authorDisplayName || "Viewer"),
        text: String(snip?.textDisplay || snip?.textOriginal || ""),
        likeCount: Number(snip?.likeCount || 0),
        publishedAt: String(snip?.publishedAt || ""),
      };
    });
  }

  return { channel, videos, comments };
}
