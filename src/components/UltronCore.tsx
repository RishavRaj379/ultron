"use client";

export type CoreState = "idle" | "listening" | "thinking" | "speaking" | "meeting";

interface UltronCoreProps {
  state: CoreState;
  audioLevel?: number; // 0 to 1
  statusLabel?: string;
}

export function UltronCore({
  state,
  audioLevel = 0,
  statusLabel,
}: UltronCoreProps) {
  const dynamicScale =
    state === "speaking" ? 1 + Math.min(0.28, audioLevel * 0.35) : 1;
  const glowBoost =
    state === "speaking" ? 0.55 + Math.min(0.45, audioLevel * 0.6) : 0.45;

  const label =
    statusLabel ||
    (state === "listening"
      ? "LISTENING..."
      : state === "thinking"
      ? "PROCESSING..."
      : state === "speaking"
      ? "SPEAKING"
      : state === "meeting"
      ? "MEETING MODE"
      : "STANDBY // SAY 'HEY ULTRON'");

  return (
    <div className="relative flex flex-col items-center justify-center select-none py-4">
      <div className="relative flex h-52 w-52 sm:h-60 sm:w-60 items-center justify-center">
        {/* Ambient outer cyan + red halo */}
        <div
          className="absolute inset-0 rounded-full blur-3xl transition-all duration-150"
          style={{
            background:
              state === "thinking"
                ? "radial-gradient(circle, rgba(0,229,255,0.4) 0%, rgba(255,48,70,0.2) 55%, transparent 75%)"
                : `radial-gradient(circle, rgba(255,48,70,${glowBoost}) 0%, rgba(0,229,255,0.18) 55%, transparent 75%)`,
            transform: `scale(${dynamicScale * 1.05})`,
          }}
        />

        {/* Outer dashed cyan orbital ring */}
        <div
          className={`absolute inset-2 rounded-full border border-dashed border-cyan-400/45 ${
            state === "thinking"
              ? "animate-[ultronSpin_4s_linear_infinite]"
              : "animate-ultron-spin"
          }`}
        />

        {/* Middle segmented red ring */}
        <div
          className={`absolute inset-6 rounded-full border-2 border-[#ff3046]/55 border-t-transparent border-b-cyan-400/70 ${
            state === "thinking"
              ? "animate-[ultronSpinReverse_3s_linear_infinite]"
              : "animate-ultron-spin-reverse"
          }`}
        />

        {/* Inner reactive core */}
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
              "radial-gradient(circle at 38% 35%, #ff8a96 0%, #ff3046 42%, #7a0918 82%, #1a0206 100%)",
            boxShadow:
              state === "thinking"
                ? "0 0 40px rgba(0,229,255,0.7), inset 0 0 24px rgba(255,48,70,0.9)"
                : state === "speaking"
                ? `0 0 ${45 + audioLevel * 55}px rgba(255,48,70,0.95), 0 0 ${
                    25 + audioLevel * 45
                  }px rgba(0,229,255,0.5)`
                : "0 0 40px rgba(255,48,70,0.65), 0 0 80px rgba(0,229,255,0.22)",
          }}
        >
          {/* Core inner eye / iris */}
          <div className="h-10 w-10 rounded-full border border-cyan-300/60 bg-black/50 backdrop-blur-sm flex items-center justify-center shadow-[inset_0_0_15px_rgba(255,48,70,0.8)]">
            <div
              className={`h-3.5 w-3.5 rounded-full ${
                state === "thinking"
                  ? "bg-cyan-300 shadow-[0_0_14px_#00e5ff]"
                  : "bg-[#ff3046] shadow-[0_0_14px_#ff3046]"
              }`}
            />
          </div>
        </div>
      </div>

      {/* HUD Status Tag */}
      <div className="mt-2 flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1 backdrop-blur-md">
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            state === "listening" || state === "meeting"
              ? "bg-[#ff3046] animate-ping"
              : state === "thinking"
              ? "bg-cyan-400 animate-pulse"
              : state === "speaking"
              ? "bg-[#ff3046]"
              : "bg-cyan-400/70"
          }`}
        />
        <span className="font-mono text-[11px] tracking-[0.2em] text-zinc-300">
          {label}
        </span>
      </div>
    </div>
  );
}
