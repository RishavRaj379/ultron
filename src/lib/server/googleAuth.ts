import crypto from "crypto";
import { cookies } from "next/headers";

export const GOOGLE_SESSION_COOKIE = "ultron_google_session";
export const GOOGLE_STATE_COOKIE = "ultron_google_state";

export const READONLY_SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/calendar.readonly",
];

export const CALENDAR_WRITE_SCOPE = "https://www.googleapis.com/auth/calendar.events";

export interface GoogleTokenSession {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  scope: string;
}

function getSecretKey(): Buffer {
  const raw =
    process.env.SESSION_SECRET ||
    process.env.GOOGLE_CLIENT_SECRET ||
    "ultron-dev-fallback-secret-change-in-prod";
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptSession(payload: GoogleTokenSession): string {
  const key = getSecretKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function decryptSession(token: string): GoogleTokenSession | null {
  try {
    const buf = Buffer.from(token, "base64url");
    if (buf.length < 28) return null;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const encrypted = buf.subarray(28);
    const key = getSecretKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return JSON.parse(decrypted.toString("utf8")) as GoogleTokenSession;
  } catch {
    return null;
  }
}

export function getGoogleRedirectUri(origin: string): string {
  if (process.env.GOOGLE_REDIRECT_URI) {
    return process.env.GOOGLE_REDIRECT_URI;
  }
  return `${origin}/api/google/callback`;
}

export async function getValidGoogleSession(): Promise<{
  session: GoogleTokenSession | null;
  refreshedCookieValue?: string;
}> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(GOOGLE_SESSION_COOKIE)?.value;
  if (!raw) return { session: null };

  const session = decryptSession(raw);
  if (!session) return { session: null };

  // Refresh if within 60s of expiry
  if (Date.now() > session.expires_at - 60_000 && session.refresh_token) {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) return { session: null };

    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: session.refresh_token,
        grant_type: "refresh_token",
      }),
    });

    if (!res.ok) {
      return { session: null };
    }

    const data = await res.json();
    const updated: GoogleTokenSession = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || session.refresh_token,
      expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000,
      scope: data.scope || session.scope,
    };

    return {
      session: updated,
      refreshedCookieValue: encryptSession(updated),
    };
  }

  return { session };
}

export function hasCalendarWriteScope(session: GoogleTokenSession | null): boolean {
  if (!session?.scope) return false;
  return (
    session.scope.includes(CALENDAR_WRITE_SCOPE) ||
    session.scope.includes("https://www.googleapis.com/auth/calendar")
  );
}
