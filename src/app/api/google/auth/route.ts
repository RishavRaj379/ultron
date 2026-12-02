import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  CALENDAR_WRITE_SCOPE,
  getGoogleRedirectUri,
  GOOGLE_STATE_COOKIE,
  READONLY_SCOPES,
} from "@/lib/server/googleAuth";

export async function GET(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    return NextResponse.json(
      { error: "GOOGLE_CLIENT_ID is not configured on the server." },
      { status: 503 }
    );
  }

  const mode = req.nextUrl.searchParams.get("mode");
  const source = req.nextUrl.searchParams.get("source");
  const scopes =
    mode === "write"
      ? [...READONLY_SCOPES, CALENDAR_WRITE_SCOPE]
      : READONLY_SCOPES;

  const state =
    crypto.randomBytes(16).toString("hex") + (source === "apk" ? ":apk" : "");
  const redirectUri = getGoogleRedirectUri(req.nextUrl.origin);

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", scopes.join(" "));
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");
  authUrl.searchParams.set("include_granted_scopes", "true");
  authUrl.searchParams.set("state", state);

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set(GOOGLE_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  return res;
}
