import { NextRequest, NextResponse } from "next/server";
import { decryptSession, GOOGLE_SESSION_COOKIE } from "@/lib/server/googleAuth";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token || !decryptSession(token)) {
    return NextResponse.redirect(
      new URL("/integrations?error=invalid_handoff_token", req.nextUrl.origin)
    );
  }

  const res = NextResponse.redirect(
    new URL("/integrations?connected=1", req.nextUrl.origin)
  );
  res.cookies.set(GOOGLE_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return res;
}
