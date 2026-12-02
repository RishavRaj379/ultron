"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Copy,
  Loader2,
  Lock,
  Plug,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Video,
} from "lucide-react";
import { loadSettings } from "@/lib/storage";
import {
  CalendarEvent,
  YouTubeChannelStats,
  YouTubeCommentItem,
  YouTubeVideoItem,
} from "@/lib/types";

interface GoogleStatus {
  configured: boolean;
  connected: boolean;
  hasCalendarWrite: boolean;
  scopes: string[];
}

interface YouTubeDrafts {
  videoIdeas: { title: string; hook: string }[];
  commentDrafts: {
    commentId: string;
    author: string;
    original: string;
    draftReply: string;
  }[];
}

export default function IntegrationsPage() {
  const [status, setStatus] = useState<GoogleStatus | null>(null);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [channel, setChannel] = useState<YouTubeChannelStats | null>(null);
  const [videos, setVideos] = useState<YouTubeVideoItem[]>([]);
  const [comments, setComments] = useState<YouTubeCommentItem[]>([]);
  const [drafts, setDrafts] = useState<YouTubeDrafts | null>(null);
  const [approvedIds, setApprovedIds] = useState<Record<string, boolean>>({});
  const [loadingData, setLoadingData] = useState(false);
  const [generatingDrafts, setGeneratingDrafts] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStatusAndData = useCallback(async () => {
    setLoadingData(true);
    setError(null);
    try {
      const stRes = await fetch("/api/google/status");
      const stData = (await stRes.json()) as GoogleStatus;
      setStatus(stData);

      if (stData.connected) {
        const tz = loadSettings().userTimezone;
        const [calRes, ytRes] = await Promise.all([
          fetch(`/api/google/calendar?timeZone=${encodeURIComponent(tz)}`),
          fetch("/api/google/youtube"),
        ]);
        if (calRes.ok) {
          const cal = await calRes.json();
          setEvents(cal.events || []);
        }
        if (ytRes.ok) {
          const yt = await ytRes.json();
          setChannel(yt.channel || null);
          setVideos(yt.videos || []);
          setComments(yt.comments || []);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Google status.");
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetchStatusAndData();
  }, [fetchStatusAndData]);

  const disconnectGoogle = async () => {
    await fetch("/api/google/status", { method: "DELETE" });
    setChannel(null);
    setVideos([]);
    setComments([]);
    setEvents([]);
    setDrafts(null);
    fetchStatusAndData();
  };

  const generateDrafts = async () => {
    setGeneratingDrafts(true);
    setError(null);
    try {
      const res = await fetch("/api/google/youtube", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate drafts.");
      setDrafts({
        videoIdeas: data.videoIdeas || [],
        commentDrafts: data.commentDrafts || [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Draft generation failed.");
    } finally {
      setGeneratingDrafts(false);
    }
  };

  const copyText = (txt: string) => {
    navigator.clipboard?.writeText(txt).catch(() => {});
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-bold tracking-wide text-white">
            <Plug className="h-5 w-5 text-[#ff3046]" />
            <span>GOOGLE INTEGRATIONS</span>
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            Least-privilege OAuth: starts with read-only YouTube & Calendar scopes.
          </p>
        </div>

        <button
          onClick={fetchStatusAndData}
          disabled={loadingData}
          className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs text-zinc-300 hover:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[#ff3046]/50 bg-[#ff3046]/15 p-3 text-xs text-[#ff9aa4]">
          {error}
        </div>
      )}

      {/* Connection Card */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {status?.connected ? (
                <ShieldCheck className="h-5 w-5 text-cyan-400" />
              ) : (
                <Lock className="h-5 w-5 text-zinc-500" />
              )}
              <span className="text-sm font-semibold text-white">
                {status?.connected
                  ? "Google Account Connected"
                  : "Google Account Disconnected"}
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              {!status?.configured
                ? "Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env.local or Vercel env vars."
                : status.connected
                ? status.hasCalendarWrite
                  ? "Scopes: YouTube (Read-Only) + Calendar (Read & Create Events)"
                  : "Scopes: YouTube (Read-Only) + Calendar (Read-Only)"
                : "Sign in with read-only scopes first to inspect Calendar & YouTube."}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {!status?.connected ? (
              <a
                href="/api/google/auth"
                className="rounded-full bg-[#ff3046] px-4 py-2 text-xs font-semibold text-white hover:bg-[#ff475b] transition-colors"
              >
                Sign in with Google (Read-Only)
              </a>
            ) : (
              <>
                {!status.hasCalendarWrite && (
                  <a
                    href="/api/google/auth?mode=write"
                    className="rounded-full border border-cyan-400/50 bg-cyan-400/15 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-400/25 transition-colors"
                  >
                    Enable Calendar Event Creation
                  </a>
                )}
                <button
                  onClick={disconnectGoogle}
                  className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs text-zinc-300 hover:border-[#ff3046]/50 hover:text-[#ff8a96]"
                >
                  Disconnect
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Calendar Section */}
      {status?.connected && (
        <div className="rounded-2xl border border-white/10 bg-black/40 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
              <Calendar className="h-4 w-4" />
              <span>Today&apos;s Meetings ({events.length})</span>
            </h2>
            <span className="text-[11px] text-zinc-500">
              Voice command: &ldquo;meeting kal 4 baje set karo&rdquo;
            </span>
          </div>
          {events.length === 0 ? (
            <p className="text-xs text-zinc-500">No meetings scheduled for today, Boss.</p>
          ) : (
            <div className="space-y-2">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2.5 text-xs"
                >
                  <span className="font-medium text-white">{ev.summary}</span>
                  <span className="font-mono text-zinc-400">
                    {ev.start.includes("T")
                      ? new Date(ev.start).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "All Day"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* YouTube Studio Assistant */}
      {status?.connected && (
        <div className="rounded-2xl border border-white/10 bg-black/40 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#ff8a96]">
              <Video className="h-4 w-4" />
              <span>YouTube Data API v3</span>
            </h2>
            <button
              onClick={generateDrafts}
              disabled={generatingDrafts || !channel}
              className="flex items-center gap-1.5 rounded-full bg-cyan-500/20 border border-cyan-400/50 px-3.5 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50"
            >
              {generatingDrafts ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>Suggest Ideas & Draft Comment Replies</span>
            </button>
          </div>

          {channel ? (
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <p className="text-lg font-bold text-white">
                  {Number(channel.subscriberCount).toLocaleString()}
                </p>
                <p className="text-[11px] text-zinc-400">Subscribers</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <p className="text-lg font-bold text-white">
                  {Number(channel.viewCount).toLocaleString()}
                </p>
                <p className="text-[11px] text-zinc-400">Total Views</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <p className="text-lg font-bold text-white">
                  {Number(channel.videoCount).toLocaleString()}
                </p>
                <p className="text-[11px] text-zinc-400">Videos</p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-zinc-500">No YouTube channel found on this account.</p>
          )}

          {videos.length > 0 && (
            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Latest Videos
              </p>
              {videos.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-xs"
                >
                  <span className="truncate text-zinc-200">{v.title}</span>
                  <span className="shrink-0 font-mono text-zinc-400">
                    {Number(v.viewCount).toLocaleString()} views
                  </span>
                </div>
              ))}
            </div>
          )}

          {comments.length > 0 && !drafts && (
            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Top Comments ({comments.length})
              </p>
              {comments.slice(0, 4).map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs space-y-1"
                >
                  <p className="font-semibold text-cyan-300">{c.author}</p>
                  <p className="text-zinc-300">{c.text}</p>
                </div>
              ))}
            </div>
          )}

          {/* AI Video Ideas & Human-Approved Comment Drafts */}
          {drafts && (
            <div className="space-y-4 border-t border-white/10 pt-4">
              <div className="space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
                  Suggested Video Ideas & Titles
                </p>
                {drafts.videoIdeas.map((idea, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-cyan-400/25 bg-cyan-400/5 p-3 text-xs space-y-1"
                  >
                    <p className="font-semibold text-white">{idea.title}</p>
                    <p className="text-zinc-400">{idea.hook}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#ff8a96]">
                  Draft Comment Replies (Approval Required — Never Auto-Posted)
                </p>
                {drafts.commentDrafts.map((d) => (
                  <div
                    key={d.commentId}
                    className="rounded-xl border border-white/10 bg-white/[0.025] p-3 text-xs space-y-2"
                  >
                    <p className="text-zinc-400">
                      <span className="text-zinc-200 font-medium">{d.author}:</span>{" "}
                      {d.original}
                    </p>
                    <p className="rounded-lg bg-black/50 p-2.5 text-cyan-100 border border-cyan-400/20">
                      {d.draftReply}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          setApprovedIds((prev) => ({
                            ...prev,
                            [d.commentId]: !prev[d.commentId],
                          }))
                        }
                        className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                          approvedIds[d.commentId]
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                            : "bg-[#ff3046]/20 text-[#ff8a96] border border-[#ff3046]/40 hover:bg-[#ff3046]/30"
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        <span>
                          {approvedIds[d.commentId] ? "Approved (Ready to Copy)" : "Approve Draft"}
                        </span>
                      </button>
                      <button
                        onClick={() => copyText(d.draftReply)}
                        className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-zinc-300 hover:text-white"
                      >
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
