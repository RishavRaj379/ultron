import { NextRequest, NextResponse } from "next/server";
import { generateMorningBrief } from "@/lib/server/gemini";
import {
  fetchTodayCalendarEvents,
  fetchYouTubeOverview,
} from "@/lib/server/googleApis";
import {
  getValidGoogleSession,
  GOOGLE_SESSION_COOKIE,
} from "@/lib/server/googleAuth";
import { CalendarEvent, YouTubeChannelStats } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const watchlist: string[] = Array.isArray(body.watchlist) && body.watchlist.length > 0
      ? body.watchlist.map(String)
      : ["RELIANCE.NS", "TCS.NS", "NVDA", "AAPL"];
    const timeZone = String(body.timeZone || "Asia/Kolkata");

    let calendarEvents: CalendarEvent[] = [];
    let youtubeStats: YouTubeChannelStats | null = null;

    const { session, refreshedCookieValue } = await getValidGoogleSession();
    if (session) {
      const [calRes, ytRes] = await Promise.allSettled([
        fetchTodayCalendarEvents(session.access_token, timeZone),
        fetchYouTubeOverview(session.access_token),
      ]);
      if (calRes.status === "fulfilled") {
        calendarEvents = calRes.value;
      }
      if (ytRes.status === "fulfilled") {
        youtubeStats = ytRes.value.channel;
      }
    }

    const { briefText, sources } = await generateMorningBrief({
      watchlist,
      calendarEvents,
      youtubeStats,
      timeZone,
    });

    const res = NextResponse.json({
      briefText,
      disclaimer: "General info, not investment advice.",
      calendarEvents,
      youtubeStats,
      sources,
      generatedAt: new Date().toISOString(),
    });

    if (refreshedCookieValue) {
      res.cookies.set(GOOGLE_SESSION_COOKIE, refreshedCookieValue, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Morning brief failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
