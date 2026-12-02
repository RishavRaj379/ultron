"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Calendar,
  Ear,
  Mic,
  MicOff,
  Radio,
  Send,
  Sparkles,
  Square,
  Sunrise,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { CoreState, UltronCore } from "./UltronCore";
import {
  addMemoryItem,
  loadChatHistory,
  loadMemories,
  loadSettings,
  mergeNewMemories,
  saveChatHistory,
  saveSettings,
  selectRelevantMemories,
} from "@/lib/storage";
import { ChatMessage, MeetingSummaryResult, UltronSettings } from "@/lib/types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function VoiceAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [settings, setSettings] = useState<UltronSettings>(() => loadSettings());
  const [coreState, setCoreState] = useState<CoreState>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [interimText, setInterimText] = useState("");
  const [inputText, setInputText] = useState("");
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [needsGoogleAuth, setNeedsGoogleAuth] = useState(false);
  const [needsWriteScope, setNeedsWriteScope] = useState(false);

  // Meeting mode state
  const [meetingActive, setMeetingActive] = useState(false);
  const [meetingTranscript, setMeetingTranscript] = useState("");
  const [meetingSeconds, setMeetingSeconds] = useState(0);
  const [meetingBusy, setMeetingBusy] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const meetingRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const meetingTranscriptRef = useRef("");

  useEffect(() => {
    setMessages(loadChatHistory());
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Meeting timer
  useEffect(() => {
    if (!meetingActive) return;
    const id = setInterval(() => setMeetingSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [meetingActive]);

  const stopAudio = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setAudioLevel(0);
  }, []);

  const speakText = useCallback(
    async (text: string) => {
      if (!settings.autoSpeak || !text.trim()) {
        setCoreState("idle");
        return;
      }
      stopAudio();
      setCoreState("speaking");

      let pulsePhase = 0;
      const startPulse = () => {
        const loop = () => {
          pulsePhase = (pulsePhase + 0.14) % (Math.PI * 2);
          setAudioLevel(0.28 + Math.abs(Math.sin(pulsePhase)) * 0.58);
          animFrameRef.current = requestAnimationFrame(loop);
        };
        animFrameRef.current = requestAnimationFrame(loop);
      };

      const finishSpeak = () => {
        if (animFrameRef.current) {
          cancelAnimationFrame(animFrameRef.current);
          animFrameRef.current = null;
        }
        setAudioLevel(0);
        setCoreState("idle");
      };

      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });

        if (!res.ok) {
          throw new Error("TTS fallback");
        }

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audioRef.current = audio;

        const safetyTimeout = setTimeout(() => {
          URL.revokeObjectURL(url);
          finishSpeak();
        }, 30000);

        audio.onplay = () => {
          startPulse();
        };

        audio.onended = () => {
          clearTimeout(safetyTimeout);
          URL.revokeObjectURL(url);
          finishSpeak();
        };

        audio.onerror = () => {
          clearTimeout(safetyTimeout);
          URL.revokeObjectURL(url);
          finishSpeak();
        };

        await audio.play();
      } catch {
        // Fallback to browser speechSynthesis if ElevenLabs or autoplay fails
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          try {
            const utter = new SpeechSynthesisUtterance(text);
            utter.lang = settings.speechLang;
            startPulse();
            const fallbackTimer = setTimeout(finishSpeak, 15000);
            utter.onend = () => {
              clearTimeout(fallbackTimer);
              finishSpeak();
            };
            utter.onerror = () => {
              clearTimeout(fallbackTimer);
              finishSpeak();
            };
            window.speechSynthesis.speak(utter);
          } catch {
            finishSpeak();
          }
        } else {
          finishSpeak();
        }
      }
    },
    [settings.autoSpeak, settings.speechLang, stopAudio]
  );

  const sendMessageToUltron = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;

      setInterimText("");
      setStatusBanner(null);
      setNeedsGoogleAuth(false);
      setNeedsWriteScope(false);

      const userMsg: ChatMessage = {
        id: `u_${Date.now()}`,
        role: "user",
        text,
        timestamp: new Date().toISOString(),
      };

      const nextMessages = [...messages, userMsg];
      setMessages(nextMessages);
      saveChatHistory(nextMessages);
      setCoreState("thinking");

      try {
        const allMemories = loadMemories();
        const relevant = selectRelevantMemories(text, allMemories, 15);

        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            history: nextMessages.slice(-10).map((m) => ({
              role: m.role,
              text: m.text,
            })),
            memories: relevant,
            timeZone: settings.userTimezone,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to reach Ultron core.");
        }

        if (Array.isArray(data.extractedMemories) && data.extractedMemories.length > 0) {
          mergeNewMemories(data.extractedMemories);
          setStatusBanner(
            `Saved ${data.extractedMemories.length} new fact${
              data.extractedMemories.length > 1 ? "s" : ""
            } to Memory`
          );
        }

        if (data.needsGoogleAuth) setNeedsGoogleAuth(true);
        if (data.needsCalendarWriteScope) setNeedsWriteScope(true);

        const ultronMsg: ChatMessage = {
          id: `a_${Date.now()}`,
          role: "ultron",
          text: data.reply,
          timestamp: new Date().toISOString(),
          action: data.action,
        };

        const updated = [...nextMessages, ultronMsg];
        setMessages(updated);
        saveChatHistory(updated);

        // Execute actionable intents (WhatsApp, Email, Phone, Open URL)
        if (data.action?.url) {
          const targetUrl = String(data.action.url);
          if (targetUrl.startsWith("mailto:") || targetUrl.startsWith("tel:")) {
            window.location.href = targetUrl;
          } else {
            window.open(targetUrl, "_blank", "noopener,noreferrer");
          }
        }

        if (settings.autoSpeak) {
          await speakText(data.reply);
        } else {
          setCoreState("idle");
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : "Neural link error.";
        setStatusBanner(errMsg);
        setCoreState("idle");
      }
    },
    [messages, settings.autoSpeak, settings.userTimezone, speakText]
  );

  // One-shot Mic Listening
  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setStatusBanner("Speech recognition is not supported in this browser. Use Chrome or Edge.");
      return;
    }

    stopAudio();
    try {
      wakeRecognitionRef.current?.stop();
    } catch {}
    try {
      recognitionRef.current?.abort();
    } catch {}
    recognitionRef.current = null;

    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = settings.speechLang;

    let finalTranscript = "";

    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += chunk + " ";
        } else {
          interim += chunk;
        }
      }
      setInterimText((finalTranscript + interim).trim());
    };

    rec.onerror = (ev) => {
      recognitionRef.current = null;
      if (ev.error !== "no-speech" && ev.error !== "aborted") {
        setStatusBanner(`Mic error: ${ev.error}`);
      }
      setCoreState("idle");
    };

    rec.onend = () => {
      recognitionRef.current = null;
      const cleaned = finalTranscript.trim();
      if (cleaned) {
        sendMessageToUltron(cleaned);
      } else {
        setInterimText("");
        setCoreState("idle");
      }
    };

    recognitionRef.current = rec;
    setCoreState("listening");
    try {
      rec.start();
    } catch {
      recognitionRef.current = null;
      setCoreState("idle");
    }
  }, [sendMessageToUltron, settings.speechLang, stopAudio]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  // Wake phrase "Hey Ultron" listener
  useEffect(() => {
    if (!settings.wakeWordEnabled || coreState !== "idle" || meetingActive) {
      try {
        wakeRecognitionRef.current?.stop();
      } catch {}
      wakeRecognitionRef.current = null;
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = settings.speechLang;

    rec.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript.toLowerCase();
        const match = transcript.match(/\b(?:hey\s+)?ultron\b[,\s]*(.*)/i);
        if (match && event.results[i].isFinal) {
          const command = (match[1] || "").trim();
          rec.stop();
          if (command.length > 2) {
            sendMessageToUltron(command);
          } else {
            startListening();
          }
          break;
        }
      }
    };

    let cancelled = false;
    let restartTimer: ReturnType<typeof setTimeout> | null = null;

    rec.onerror = (ev) => {
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
        cancelled = true;
      }
    };

    rec.onend = () => {
      // Restart wake listener with a 1.5s backoff to prevent rapid beep loops on Android
      if (!cancelled && settings.wakeWordEnabled && coreState === "idle" && !meetingActive) {
        restartTimer = setTimeout(() => {
          if (!cancelled) {
            try {
              rec.start();
            } catch {}
          }
        }, 1500);
      }
    };

    wakeRecognitionRef.current = rec;
    try {
      rec.start();
    } catch {}

    return () => {
      cancelled = true;
      if (restartTimer) clearTimeout(restartTimer);
      rec.onend = null;
      rec.onerror = null;
      try {
        rec.stop();
      } catch {}
    };
  }, [
    coreState,
    meetingActive,
    sendMessageToUltron,
    settings.speechLang,
    settings.wakeWordEnabled,
    startListening,
  ]);

  // Meeting Mode
  const startMeetingMode = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setStatusBanner("Speech recognition requires Chrome/Edge for Meeting Mode.");
      return;
    }
    stopAudio();
    meetingTranscriptRef.current = "";
    setMeetingTranscript("");
    setMeetingSeconds(0);
    setMeetingActive(true);
    setCoreState("meeting");

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = settings.speechLang;

    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const txt = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          meetingTranscriptRef.current += txt + " ";
        } else {
          interim += txt;
        }
      }
      setMeetingTranscript((meetingTranscriptRef.current + interim).trim());
    };

    rec.onend = () => {
      if (meetingActive) {
        try {
          rec.start();
        } catch {}
      }
    };

    meetingRecognitionRef.current = rec;
    rec.start();
  };

  const stopAndSummarizeMeeting = async () => {
    setMeetingActive(false);
    if (meetingRecognitionRef.current) {
      meetingRecognitionRef.current.onend = null;
      meetingRecognitionRef.current.stop();
      meetingRecognitionRef.current = null;
    }
    setCoreState("thinking");

    const fullText = (meetingTranscriptRef.current || meetingTranscript).trim();
    if (fullText.length < 15) {
      setStatusBanner("Meeting transcript was too short to summarize.");
      setCoreState("idle");
      return;
    }

    setMeetingBusy(true);
    try {
      const res = await fetch("/api/meeting/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: fullText,
          memories: loadMemories(),
        }),
      });
      const data = (await res.json()) as MeetingSummaryResult & { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to summarize meeting.");

      const formatted = `**${data.title}**\n${data.summary}\n\nAction Items:\n${
        data.actionItems.length > 0
          ? data.actionItems.map((a) => `• ${a}`).join("\n")
          : "• None"
      }`;

      addMemoryItem(
        "meeting",
        `${data.title}: ${data.summary} | Actions: ${data.actionItems.join("; ")}`
      );

      const ultronMsg: ChatMessage = {
        id: `m_${Date.now()}`,
        role: "ultron",
        text: formatted,
        timestamp: new Date().toISOString(),
        action: {
          type: "meeting_saved",
          summary: "Meeting summary saved to Memory",
        },
      };
      const updated = [...messages, ultronMsg];
      setMessages(updated);
      saveChatHistory(updated);
      setStatusBanner("Meeting summary & action items saved to Memory.");

      if (settings.autoSpeak) {
        await speakText(`Meeting wrapped, Boss. ${data.summary}`);
      } else {
        setCoreState("idle");
      }
    } catch (err) {
      setStatusBanner(err instanceof Error ? err.message : "Meeting summary error.");
      setCoreState("idle");
    } finally {
      setMeetingBusy(false);
    }
  };

  const toggleSetting = <K extends keyof UltronSettings>(
    key: K,
    value: UltronSettings[K]
  ) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    saveSettings(next);
  };

  const clearHistory = () => {
    setMessages([]);
    saveChatHistory([]);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pb-8 pt-2">
      {/* Top Telemetry Bar */}
      <div className="hud-glass rounded-2xl px-3.5 py-2.5 mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={() => toggleSetting("wakeWordEnabled", !settings.wakeWordEnabled)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all ${
              settings.wakeWordEnabled
                ? "border-cyan-400/60 bg-cyan-400/15 text-cyan-300 shadow-[0_0_15px_rgba(0,229,255,0.2)]"
                : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white"
            }`}
          >
            <Ear className="h-3.5 w-3.5" />
            <span>Hey Ultron: {settings.wakeWordEnabled ? "ON" : "OFF"}</span>
          </button>

          <button
            onClick={() => toggleSetting("autoSpeak", !settings.autoSpeak)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all ${
              settings.autoSpeak
                ? "border-[#ff3046]/50 bg-[#ff3046]/15 text-[#ff8a96]"
                : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white"
            }`}
          >
            {settings.autoSpeak ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span>Voice {settings.autoSpeak ? "ON" : "OFF"}</span>
          </button>
        </div>

        <select
          aria-label="Speech language"
          value={settings.speechLang}
          onChange={(e) =>
            toggleSetting(
              "speechLang",
              e.target.value as UltronSettings["speechLang"]
            )
          }
          className="rounded-full border border-white/10 bg-[#070a11] px-3 py-1 text-xs text-zinc-300 outline-none focus:border-cyan-400/60"
        >
          <option value="en-IN">English + Hinglish (IN)</option>
          <option value="hi-IN">Hindi / Hinglish</option>
          <option value="en-US">English (US)</option>
        </select>
      </div>

      {/* Center Ultron Core */}
      <div className="my-2 flex flex-col items-center">
        <UltronCore state={coreState} audioLevel={audioLevel} />

        <div className="mt-2 min-h-[22px] flex items-center justify-center">
          {interimText && (
            <p className="max-w-lg text-center font-mono text-xs text-cyan-300/90 truncate">
              &ldquo;{interimText}&rdquo;
            </p>
          )}
        </div>

        {/* Big Mic Button + Meeting Mode + Morning Brief */}
        <div className="mt-4 flex items-center gap-4">
          <Link
            href="/brief"
            className="flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-400/10 px-4 py-2.5 text-xs font-medium text-cyan-300 hover:bg-cyan-400/20 transition-all"
          >
            <Sunrise className="h-4 w-4" />
            <span>Morning Brief</span>
          </Link>

          <button
            onClick={() => {
              if (coreState === "listening") {
                stopListening();
              } else if (coreState === "speaking") {
                stopAudio();
                setCoreState("idle");
              } else if (!meetingActive) {
                startListening();
              }
            }}
            disabled={coreState === "thinking" || meetingActive}
            aria-label={coreState === "listening" ? "Stop listening" : "Talk to Ultron"}
            className={`relative flex h-16 w-16 items-center justify-center rounded-full border-2 transition-all active:scale-95 disabled:opacity-50 ${
              coreState === "listening"
                ? "border-[#ff3046] bg-[#ff3046] text-white shadow-[0_0_35px_rgba(255,48,70,0.85)]"
                : "border-[#ff3046]/70 bg-[#12060a] text-[#ff3046] hover:bg-[#ff3046]/20 shadow-[0_0_25px_rgba(255,48,70,0.35)]"
            }`}
          >
            {coreState === "listening" ? (
              <MicOff className="h-7 w-7" />
            ) : (
              <Mic className="h-7 w-7" />
            )}
          </button>

          <button
            onClick={() => {
              if (meetingActive) {
                stopAndSummarizeMeeting();
              } else {
                startMeetingMode();
              }
            }}
            disabled={meetingBusy}
            className={`flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-medium transition-all ${
              meetingActive
                ? "border-[#ff3046] bg-[#ff3046]/20 text-[#ff8a96] animate-pulse"
                : "border-white/15 bg-white/[0.04] text-zinc-200 hover:border-[#ff3046]/50 hover:text-white"
            }`}
          >
            {meetingActive ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>End ({formatTimer(meetingSeconds)})</span>
              </>
            ) : (
              <>
                <Radio className="h-4 w-4 text-[#ff3046]" />
                <span>Meeting Mode</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Meeting Transcript Drawer */}
      {meetingActive && (
        <div className="mb-4 rounded-2xl border border-[#ff3046]/40 bg-[#12060a]/80 p-4 backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-mono text-[#ff8a96] flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#ff3046] animate-ping" />
              MEETING CAPTURE ACTIVE — {formatTimer(meetingSeconds)}
            </span>
            <span className="text-zinc-400">Speaker audio listening</span>
          </div>
          <p className="max-h-28 overflow-y-auto text-xs text-zinc-200 leading-relaxed">
            {meetingTranscript || "Listening to meeting audio..."}
          </p>
        </div>
      )}

      {/* Status / Google Action Banners */}
      {statusBanner && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-2 text-xs text-cyan-200">
          <span className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            {statusBanner}
          </span>
          <button
            onClick={() => setStatusBanner(null)}
            className="text-cyan-300/70 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {(needsGoogleAuth || needsWriteScope) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ff3046]/40 bg-[#ff3046]/10 px-4 py-2.5 text-xs">
          <span className="text-zinc-200">
            {needsGoogleAuth
              ? "Connect Google to unlock Calendar & YouTube."
              : "Calendar write permission needed to create events."}
          </span>
          <a
            href={needsWriteScope ? "/api/google/auth?mode=write" : "/api/google/auth"}
            className="rounded-full bg-[#ff3046] px-3.5 py-1 font-medium text-white hover:bg-[#ff475b] transition-colors"
          >
            {needsWriteScope ? "Grant Calendar Write" : "Connect Google"}
          </a>
        </div>
      )}

      {/* Quick Action Chips */}
      <div className="mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { label: "Search Web", prompt: "Search latest AI news today" },
          { label: "WhatsApp", prompt: "WhatsApp message bhejo: Hey, reaching in 10 mins" },
          { label: "Draft Email", prompt: "Send an email about project update" },
          { label: "Schedule", prompt: "Aaj ki meetings batao" },
        ].map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => setInputText(chip.prompt)}
            className="shrink-0 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] text-zinc-300 hover:border-cyan-400/50 hover:text-cyan-200 transition-colors"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Text Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!inputText.trim() || coreState === "thinking") return;
          const val = inputText;
          setInputText("");
          sendMessageToUltron(val);
        }}
        className="hud-glass mb-4 flex items-center gap-2 rounded-2xl px-3.5 py-2.5 focus-within:border-[#ff3046]/60 transition-colors"
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder='Command Ultron... (e.g. "meeting kal 4 baje set karo")'
          className="flex-1 bg-transparent text-sm text-white placeholder:text-zinc-500 outline-none"
        />
        <button
          type="submit"
          disabled={!inputText.trim() || coreState === "thinking"}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff3046] to-[#cc1428] text-white shadow-[0_0_16px_rgba(255,48,70,0.4)] hover:brightness-110 disabled:opacity-40 transition-all"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {/* Chat History */}
      <div className="flex items-center justify-between mb-2 px-1">
        <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-400">
          Neural Transcript ({messages.length})
        </span>
        {messages.length > 0 && (
          <button
            onClick={clearHistory}
            className="flex items-center gap-1 text-[11px] text-zinc-500 hover:text-[#ff3046] transition-colors"
          >
            <Trash2 className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      <div className="hud-glass flex-1 space-y-3 overflow-y-auto rounded-2xl p-4 min-h-[200px] max-h-[380px]">
        {messages.length === 0 ? (
          <div className="flex h-full min-h-[160px] flex-col items-center justify-center text-center text-zinc-500">
            <p className="text-sm text-zinc-400">
              All systems nominal, Boss. Tap the mic or say{" "}
              <span className="text-[#ff3046] font-medium">&ldquo;Hey Ultron&rdquo;</span>.
            </p>
            <p className="mt-1 text-xs text-zinc-600">
              Try: &ldquo;Aaj ki meetings batao&rdquo; or &ldquo;My goal is to hit 100k on YouTube&rdquo;
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${
                m.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === "user"
                    ? "bg-cyan-500/15 border border-cyan-400/30 text-cyan-50"
                    : "bg-[#ff3046]/10 border border-[#ff3046]/30 text-zinc-100"
                }`}
              >
                <div className="mb-1 flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider opacity-60">
                  <span>{m.role === "user" ? "Boss" : "ULTRON"}</span>
                  <span>
                    {new Date(m.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p>{m.text}</p>
                {m.action && (
                  <div className="mt-2 space-y-1.5">
                    {m.action.url ? (
                      <a
                        href={m.action.url}
                        target={m.action.url.startsWith("http") ? "_blank" : undefined}
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/50 bg-cyan-400/15 px-3 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-400/25"
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>{m.action.summary}</span>
                      </a>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-400/10 px-2.5 py-0.5 text-[11px] text-cyan-300">
                        <Calendar className="h-3 w-3" />
                        <span>{m.action.summary}</span>
                      </div>
                    )}
                    {m.action.sources && m.action.sources.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {m.action.sources.map((s, idx) => (
                          <a
                            key={idx}
                            href={s.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-cyan-300 hover:border-cyan-400/40 max-w-[180px] truncate"
                          >
                            {s.title}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={chatEndRef} />
      </div>
    </div>
  );
}
