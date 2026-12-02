import { NextRequest, NextResponse } from "next/server";
import {
  encryptSession,
  getGoogleRedirectUri,
  GOOGLE_SESSION_COOKIE,
  GOOGLE_STATE_COOKIE,
  GoogleTokenSession,
} from "@/lib/server/googleAuth";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const error = req.nextUrl.searchParams.get("error");

  if (error) {
    return NextResponse.redirect(
      new URL(`/integrations?error=${encodeURIComponent(error)}`, req.nextUrl.origin)
    );
  }

  const storedState = req.cookies.get(GOOGLE_STATE_COOKIE)?.value;
  if (!code || !state || !storedState || state !== storedState) {
    return NextResponse.redirect(
      new URL("/integrations?error=invalid_oauth_state", req.nextUrl.origin)
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/integrations?error=missing_google_env", req.nextUrl.origin)
    );
  }

  const redirectUri = getGoogleRedirectUri(req.nextUrl.origin);

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(
      new URL("/integrations?error=token_exchange_failed", req.nextUrl.origin)
    );
  }

  const data = await tokenRes.json();
  const session: GoogleTokenSession = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000,
    scope: data.scope || "",
  };

  const encryptedSession = encryptSession(session);

  if (state.endsWith(":apk")) {
    const appDeepLink = `ultron://auth?token=${encodeURIComponent(encryptedSession)}`;
    const res = NextResponse.redirect(appDeepLink);
    res.cookies.delete(GOOGLE_STATE_COOKIE);
    return res;
  }

  const res = NextResponse.redirect(
    new URL("/integrations?connected=1", req.nextUrl.origin)
  );
  res.cookies.delete(GOOGLE_STATE_COOKIE);
  res.cookies.set(GOOGLE_SESSION_COOKIE, encryptedSession, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return res;
}
