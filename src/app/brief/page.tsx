"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  ExternalLink,
  Loader2,
  Plus,
  Sunrise,
  Volume2,
  X,
  Video,
} from "lucide-react";
import { loadSettings, loadWatchlist, saveWatchlist } from "@/lib/storage";
import { MorningBriefResponse } from "@/lib/types";

export default function BriefPage() {
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [tickerInput, setTickerInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [brief, setBrief] = useState<MorningBriefResponse | null>(null);

  useEffect(() => {
    setWatchlist(loadWatchlist());
  }, []);

  const addTicker = (e: React.FormEvent) => {
    e.preventDefault();
    const sym = tickerInput.trim().toUpperCase();
    if (!sym || watchlist.includes(sym)) return;
    const next = [...watchlist, sym];
    setWatchlist(next);
    saveWatchlist(next);
    setTickerInput("");
  };

  const removeTicker = (sym: string) => {
    const next = watchlist.filter((s) => s !== sym);
    setWatchlist(next);
    saveWatchlist(next);
  };

  const generateBrief = async () => {
    setLoading(true);
    setError(null);
    try {
      const settings = loadSettings();
      const res = await fetch("/api/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          watchlist,
          timeZone: settings.userTimezone,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate brief.");
      setBrief(data as MorningBriefResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Brief error.");
    } finally {
      setLoading(false);
    }
  };

  const speakBrief = async () => {
    if (!brief?.briefText) return;
    setSpeaking(true);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: brief.briefText }),
      });
      if (!res.ok) throw new Error("TTS fallback");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => {
        URL.revokeObjectURL(url);
        setSpeaking(false);
      };
      await audio.play();
    } catch {
      if ("speechSynthesis" in window) {
        const u = new SpeechSynthesisUtterance(brief.briefText);
        u.onend = () => setSpeaking(false);
        window.speechSynthesis.speak(u);
      } else {
        setSpeaking(false);
      }
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-bold tracking-wide text-white">
            <Sunrise className="h-5 w-5 text-cyan-400" />
            <span>MORNING BRIEF</span>
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            One-tap pre-market pulse: today&apos;s calendar, YouTube numbers, and live watchlist news.
          </p>
        </div>

        <button
          onClick={generateBrief}
          disabled={loading}
          className="flex items-center gap-2 rounded-full bg-[#ff3046] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_25px_rgba(255,48,70,0.45)] hover:bg-[#ff475b] disabled:opacity-50 transition-all"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Scanning Markets...</span>
            </>
          ) : (
            <>
              <Sunrise className="h-4 w-4" />
              <span>Run Morning Brief</span>
            </>
          )}
        </button>
      </div>

      {/* Watchlist Editor */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-zinc-400">
            Stock Watchlist
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {watchlist.map((sym) => (
            <span
              key={sym}
              className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-400/10 px-3 py-1 font-mono text-xs text-cyan-200"
            >
              {sym}
              <button
                onClick={() => removeTicker(sym)}
                className="text-cyan-400/70 hover:text-white"
                aria-label={`Remove ${sym}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
        <form onSubmit={addTicker} className="flex gap-2 pt-1">
          <input
            type="text"
            value={tickerInput}
            onChange={(e) => setTickerInput(e.target.value)}
            placeholder="Add ticker (e.g. TATAMOTORS.NS, TSLA)"
            className="flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-cyan-400/50"
          />
          <button
            type="submit"
            className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/10"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-[#ff3046]/50 bg-[#ff3046]/15 p-3 text-xs text-[#ff9aa4]">
          {error}
        </div>
      )}

      {brief && (
        <div className="space-y-4">
          {/* Disclaimer Banner */}
          <div className="flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-400/10 px-4 py-2 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
            <span>{brief.disclaimer}</span>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
              <div className="flex items-center gap-2 text-xs font-mono text-cyan-300 mb-2">
                <Calendar className="h-4 w-4" />
                <span>TODAY&apos;S CALENDAR ({brief.calendarEvents.length})</span>
              </div>
              {brief.calendarEvents.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  No events found (or Google not connected).
                </p>
              ) : (
                <ul className="space-y-1 text-xs text-zinc-300">
                  {brief.calendarEvents.map((ev) => (
                    <li key={ev.id}>
                      • {ev.summary}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
              <div className="flex items-center gap-2 text-xs font-mono text-[#ff8a96] mb-2">
                <Video className="h-4 w-4" />
                <span>YOUTUBE PULSE</span>
              </div>
              {brief.youtubeStats ? (
                <div className="text-xs text-zinc-300 space-y-1">
                  <p className="font-semibold text-white">{brief.youtubeStats.title}</p>
                  <p>
                    {Number(brief.youtubeStats.subscriberCount).toLocaleString()} subs •{" "}
                    {Number(brief.youtubeStats.viewCount).toLocaleString()} views
                  </p>
                </div>
              ) : (
                <p className="text-xs text-zinc-500">
                  Connect Google to include live YouTube stats.
                </p>
              )}
            </div>
          </div>

          {/* Main Brief Body */}
          <div className="rounded-2xl border border-[#ff3046]/30 bg-white/[0.025] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-zinc-400">
                GENERATED {new Date(brief.generatedAt).toLocaleTimeString()}
              </span>
              <button
                onClick={speakBrief}
                disabled={speaking}
                className="flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-400/10 px-3 py-1 text-xs text-cyan-300 hover:bg-cyan-400/20 disabled:opacity-50"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>{speaking ? "Speaking..." : "Read Aloud"}</span>
              </button>
            </div>

            <div className="text-sm text-zinc-200 leading-relaxed whitespace-pre-wrap">
              {brief.briefText}
            </div>

            {brief.sources.length > 0 && (
              <div className="border-t border-white/10 pt-3">
                <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-2">
                  Google Search Grounding Sources
                </p>
                <div className="flex flex-wrap gap-2">
                  {brief.sources.slice(0, 6).map((s, idx) => (
                    <a
                      key={idx}
                      href={s.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-cyan-300 hover:border-cyan-400/50"
                    >
                      <span className="max-w-[180px] truncate">{s.title}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
