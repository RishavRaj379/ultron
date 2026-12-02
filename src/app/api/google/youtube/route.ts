import { NextResponse } from "next/server";
import { generateYouTubeSuggestions } from "@/lib/server/gemini";
import { fetchYouTubeOverview } from "@/lib/server/googleApis";
import {
  getValidGoogleSession,
  GOOGLE_SESSION_COOKIE,
} from "@/lib/server/googleAuth";

export async function GET() {
  try {
    const { session, refreshedCookieValue } = await getValidGoogleSession();
    if (!session) {
      return NextResponse.json({ error: "Not connected to Google." }, { status: 401 });
    }

    const overview = await fetchYouTubeOverview(session.access_token);
    const res = NextResponse.json(overview);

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
    const msg = err instanceof Error ? err.message : "Failed to fetch YouTube data";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST() {
  try {
    const { session } = await getValidGoogleSession();
    if (!session) {
      return NextResponse.json({ error: "Not connected to Google." }, { status: 401 });
    }

    const overview = await fetchYouTubeOverview(session.access_token);
    if (!overview.channel) {
      return NextResponse.json(
        { error: "No YouTube channel found on this account." },
        { status: 404 }
      );
    }

    const suggestions = await generateYouTubeSuggestions({
      channel: overview.channel,
      videos: overview.videos,
      comments: overview.comments,
    });

    return NextResponse.json({
      ...overview,
      ...suggestions,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to generate YouTube drafts";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
