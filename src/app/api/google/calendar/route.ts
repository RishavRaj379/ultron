import { NextRequest, NextResponse } from "next/server";
import {
  createCalendarEvent,
  fetchTodayCalendarEvents,
} from "@/lib/server/googleApis";
import {
  getValidGoogleSession,
  GOOGLE_SESSION_COOKIE,
  hasCalendarWriteScope,
} from "@/lib/server/googleAuth";

export async function GET(req: NextRequest) {
  try {
    const timeZone = req.nextUrl.searchParams.get("timeZone") || "Asia/Kolkata";
    const { session, refreshedCookieValue } = await getValidGoogleSession();
    if (!session) {
      return NextResponse.json({ error: "Not connected to Google." }, { status: 401 });
    }

    const events = await fetchTodayCalendarEvents(session.access_token, timeZone);
    const res = NextResponse.json({ events });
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
    const msg = err instanceof Error ? err.message : "Failed to fetch calendar";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { session } = await getValidGoogleSession();
    if (!session) {
      return NextResponse.json({ error: "Not connected to Google." }, { status: 401 });
    }
    if (!hasCalendarWriteScope(session)) {
      return NextResponse.json(
        { error: "Calendar write scope not granted yet.", needsWriteScope: true },
        { status: 403 }
      );
    }

    const body = await req.json();
    const created = await createCalendarEvent(session.access_token, {
      summary: String(body.summary || "Meeting with Boss"),
      startIso: String(body.startIso),
      endIso: String(body.endIso),
      description: body.description ? String(body.description) : undefined,
      timeZone: body.timeZone ? String(body.timeZone) : "Asia/Kolkata",
    });

    return NextResponse.json({ event: created });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create event";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
