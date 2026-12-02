import { NextResponse } from "next/server";
import {
  getValidGoogleSession,
  GOOGLE_SESSION_COOKIE,
  hasCalendarWriteScope,
} from "@/lib/server/googleAuth";

export async function GET() {
  const configured = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  );
  const { session, refreshedCookieValue } = await getValidGoogleSession();

  const res = NextResponse.json({
    configured,
    connected: Boolean(session),
    hasCalendarWrite: hasCalendarWriteScope(session),
    scopes: session?.scope ? session.scope.split(" ") : [],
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
}

export async function DELETE() {
  const res = NextResponse.json({ disconnected: true });
  res.cookies.delete(GOOGLE_SESSION_COOKIE);
  return res;
}
