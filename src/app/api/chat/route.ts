import { NextRequest, NextResponse } from "next/server";
import { runLiveWebSearch, runUltronChat } from "@/lib/server/gemini";
import {
  createCalendarEvent,
  fetchTodayCalendarEvents,
  fetchYouTubeOverview,
} from "@/lib/server/googleApis";
import {
  getValidGoogleSession,
  GOOGLE_SESSION_COOKIE,
  hasCalendarWriteScope,
} from "@/lib/server/googleAuth";
import { MemoryItem, UltronActionResult } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message = String(body.message || "").trim();
    if (!message) {
      return NextResponse.json({ error: "Message is required." }, { status: 400 });
    }

    const history = Array.isArray(body.history) ? body.history : [];
    const memories: MemoryItem[] = Array.isArray(body.memories) ? body.memories : [];
    const timeZone = String(body.timeZone || "Asia/Kolkata");
    const nowIso = new Date().toLocaleString("sv-SE", { timeZone }).replace(" ", "T");

    const brain = await runUltronChat({
      message,
      history,
      memories,
      timeZone,
      nowIso,
    });

    let reply = brain.reply;
    let action: UltronActionResult | undefined;
    let needsGoogleAuth = false;
    let needsCalendarWriteScope = false;

    const { session, refreshedCookieValue } = await getValidGoogleSession();

    if (brain.intent === "create_calendar_event" && brain.calendarEvent) {
      if (!session) {
        needsGoogleAuth = true;
        reply = `${brain.reply} Connect your Google account in Integrations first, Boss, so I can lock it into your Calendar.`;
      } else if (!hasCalendarWriteScope(session)) {
        needsCalendarWriteScope = true;
        reply = `${brain.reply} Grant Calendar write access in Integrations (or click the button below), Boss, and I'll create "${brain.calendarEvent.summary}" immediately.`;
      } else {
        const created = await createCalendarEvent(session.access_token, {
          ...brain.calendarEvent,
          timeZone,
        });
        action = {
          type: "calendar_created",
          summary: `Scheduled "${created.summary}"`,
          data: created,
        };
      }
    } else if (brain.intent === "read_calendar") {
      if (!session) {
        needsGoogleAuth = true;
        reply = "Connect your Google account in Integrations first, Boss, so I can read today's schedule.";
      } else {
        const events = await fetchTodayCalendarEvents(session.access_token, timeZone);
        action = {
          type: "calendar_read",
          summary: `${events.length} event(s) today`,
          data: events,
        };
        if (events.length === 0) {
          reply = "Your calendar is completely clear today, Boss.";
        } else {
          const list = events
            .slice(0, 4)
            .map((e) => {
              const t = e.start.includes("T")
                ? new Date(e.start).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "All day";
              return `${e.summary} at ${t}`;
            })
            .join(", ");
          reply = `You have ${events.length} meeting${events.length > 1 ? "s" : ""} today, Boss: ${list}.`;
        }
      }
    } else if (brain.intent === "youtube_overview") {
      if (!session) {
        needsGoogleAuth = true;
        reply = "Connect your Google account in Integrations first, Boss, so I can pull your YouTube numbers.";
      } else {
        const yt = await fetchYouTubeOverview(session.access_token);
        action = {
          type: "youtube_summary",
          summary: yt.channel
            ? `${yt.channel.title}: ${yt.channel.subscriberCount} subs`
            : "No YouTube channel found",
          data: yt,
        };
        if (yt.channel) {
          reply = `${yt.channel.title} stands at ${Number(
            yt.channel.subscriberCount
          ).toLocaleString()} subscribers and ${Number(
            yt.channel.viewCount
          ).toLocaleString()} total views, Boss. Check Integrations for AI video ideas and comment drafts.`;
        }
      }
    } else if (brain.intent === "web_search") {
      const searchRes = await runLiveWebSearch({
        query: brain.searchQuery || message,
        userMessage: message,
      });
      reply = searchRes.answer;
      action = {
        type: "web_search",
        summary: `Searched: ${brain.searchQuery || message}`,
        sources: searchRes.sources,
      };
    } else if (brain.intent === "send_whatsapp" && brain.actionPayload) {
      const digits = (brain.actionPayload.to || "").replace(/[^\d]/g, "");
      const bodyText = encodeURIComponent(brain.actionPayload.body || "");
      const waUrl = digits
        ? `https://wa.me/${digits}?text=${bodyText}`
        : `https://wa.me/?text=${bodyText}`;
      action = {
        type: "send_whatsapp",
        summary: "Open WhatsApp Message",
        url: waUrl,
      };
    } else if (brain.intent === "send_email" && brain.actionPayload) {
      const to = encodeURIComponent(brain.actionPayload.to || "");
      const subject = encodeURIComponent(brain.actionPayload.subject || "");
      const bodyText = encodeURIComponent(brain.actionPayload.body || "");
      action = {
        type: "send_email",
        summary: `Draft Email${brain.actionPayload.to ? ` to ${brain.actionPayload.to}` : ""}`,
        url: `mailto:${to}?subject=${subject}&body=${bodyText}`,
      };
    } else if (brain.intent === "call_phone" && brain.actionPayload?.to) {
      const num = brain.actionPayload.to.replace(/[^\d+]/g, "");
      action = {
        type: "call_phone",
        summary: `Call ${num}`,
        url: `tel:${num}`,
      };
    } else if (brain.intent === "open_url" && brain.actionPayload?.url) {
      action = {
        type: "open_url",
        summary: `Open ${brain.actionPayload.label || brain.actionPayload.url}`,
        url: brain.actionPayload.url,
      };
    }

    const res = NextResponse.json({
      reply,
      extractedMemories: brain.extractedMemories,
      action,
      needsGoogleAuth,
      needsCalendarWriteScope,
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
    const msg = err instanceof Error ? err.message : "Ultron brain error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
