"use client";

export type CoreState = "idle" | "listening" | "thinking" | "speaking" | "meeting";

interface UltronCoreProps {
  state: CoreState;
  audioLevel?: number;
  statusLabel?: string;
}

export function UltronCore({
  state,
  audioLevel = 0,
  statusLabel,
}: UltronCoreProps) {
  const dynamicScale =
    state === "speaking" ? 1 + Math.min(0.28, audioLevel * 0.36) : 1;
  const glowBoost =
    state === "speaking" ? 0.55 + Math.min(0.45, audioLevel * 0.65) : 0.45;

  const label =
    statusLabel ||
    (state === "listening"
      ? "VOICE CAPTURE ACTIVE"
      : state === "thinking"
      ? "SYNTHESIZING RESPONSE"
      : state === "speaking"
      ? "AUDIO STREAMING"
      : state === "meeting"
      ? "MEETING SURVEILLANCE"
      : "STANDBY // SAY 'HEY ULTRON'");

  return (
    <div className="relative flex flex-col items-center justify-center select-none py-3">
      <div className="relative flex h-56 w-56 sm:h-64 sm:w-64 items-center justify-center">
        {/* Ambient radial energy field */}
        <div
          className="absolute inset-0 rounded-full blur-3xl transition-all duration-150"
          style={{
            background:
              state === "thinking"
                ? "radial-gradient(circle, rgba(0,229,255,0.42) 0%, rgba(255,48,70,0.22) 52%, transparent 75%)"
                : `radial-gradient(circle, rgba(255,48,70,${glowBoost}) 0%, rgba(0,229,255,0.2) 54%, transparent 75%)`,
            transform: `scale(${dynamicScale * 1.08})`,
          }}
        />

        {/* Precision SVG Telemetry Ring */}
        <svg
          viewBox="0 0 200 200"
          className={`absolute inset-0 h-full w-full ${
            state === "thinking"
              ? "animate-[ultronSpin_6s_linear_infinite]"
              : "animate-ultron-spin"
          }`}
        >
          <circle
            cx="100"
            cy="100"
            r="94"
            fill="none"
            stroke="rgba(0, 229, 255, 0.22)"
            strokeWidth="1"
            strokeDasharray="3 7"
          />
          <circle
            cx="100"
            cy="100"
            r="84"
            fill="none"
            stroke="rgba(255, 48, 70, 0.45)"
            strokeWidth="1.5"
            strokeDasharray="42 22 10 22"
            strokeLinecap="round"
          />
        </svg>

        {/* Counter-rotating inner HUD arc */}
        <svg
          viewBox="0 0 200 200"
          className={`absolute inset-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)] ${
            state === "thinking"
              ? "animate-[ultronSpinReverse_4s_linear_infinite]"
              : "animate-ultron-spin-reverse"
          }`}
        >
          <circle
            cx="100"
            cy="100"
            r="88"
            fill="none"
            stroke="rgba(0, 229, 255, 0.55)"
            strokeWidth="1.75"
            strokeDasharray="55 45 18 45"
            strokeLinecap="round"
          />
        </svg>

        {/* Outer glass containment ring */}
        <div className="absolute inset-10 rounded-full border border-white/10 bg-black/35 backdrop-blur-md shadow-[inset_0_0_25px_rgba(0,229,255,0.12)]" />

        {/* Inner reactive plasma core */}
        <div
          className={`relative flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-full transition-transform duration-75 ${
            state === "listening"
              ? "animate-ultron-listen"
              : state === "idle" || state === "meeting"
              ? "animate-ultron-breathe"
              : ""
          }`}
          style={{
            transform: state === "speaking" ? `scale(${dynamicScale})` : undefined,
            background:
              "radial-gradient(circle at 36% 32%, #ff9aa5 0%, #ff3046 42%, #7e0918 82%, #190205 100%)",
            boxShadow:
              state === "thinking"
                ? "0 0 44px rgba(0,229,255,0.75), inset 0 0 26px rgba(255,48,70,0.9)"
                : state === "speaking"
                ? `0 0 ${48 + audioLevel * 58}px rgba(255,48,70,0.95), 0 0 ${
                    26 + audioLevel * 48
                  }px rgba(0,229,255,0.55)`
                : "0 0 42px rgba(255,48,70,0.65), 0 0 84px rgba(0,229,255,0.22)",
          }}
        >
          {/* Core Aperture */}
          <div className="h-11 w-11 rounded-full border border-cyan-300/65 bg-black/55 backdrop-blur-sm flex items-center justify-center shadow-[inset_0_0_16px_rgba(255,48,70,0.85)]">
            <div
              className={`h-3.5 w-3.5 rounded-full transition-colors ${
                state === "thinking"
                  ? "bg-cyan-300 shadow-[0_0_16px_#00e5ff]"
                  : "bg-[#ff3046] shadow-[0_0_16px_#ff3046]"
              }`}
            />
          </div>
        </div>
      </div>

      {/* Telemetry Status Pill */}
      <div className="mt-2 flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 backdrop-blur-xl shadow-[0_4px_20px_rgba(0,0,0,0.4)]">
        <span
          className={`h-2 w-2 rounded-full ${
            state === "listening" || state === "meeting"
              ? "bg-[#ff3046] animate-ping"
              : state === "thinking"
              ? "bg-cyan-400 animate-pulse"
              : state === "speaking"
              ? "bg-[#ff3046]"
              : "bg-cyan-400/80"
          }`}
        />
        <span className="font-mono text-[11px] font-medium tracking-[0.22em] text-zinc-200">
          {label}
        </span>
      </div>
    </div>
  );
}
