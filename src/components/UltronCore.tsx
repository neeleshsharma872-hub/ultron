"use client";

import React from "react";

export type CoreState = "idle" | "listening" | "thinking" | "speaking" | "meeting";

interface UltronCoreProps {
  state: CoreState;
  audioLevel?: number; // 0..1 when speaking
  wakeListening?: boolean;
}

export default function UltronCore({
  state,
  audioLevel = 0,
  wakeListening = false,
}: UltronCoreProps) {
  const speakScale = state === "speaking" ? 1 + Math.min(0.32, audioLevel * 0.42) : 1;
  const glowBoost = state === "speaking" ? 0.65 + audioLevel * 0.35 : 0.7;

  const statusLabel =
    state === "listening"
      ? "LISTENING..."
      : state === "thinking"
        ? "PROCESSING..."
        : state === "speaking"
          ? "SPEAKING"
          : state === "meeting"
            ? "MEETING SURVEILLANCE"
            : wakeListening
              ? 'ARMED · SAY "HEY ULTRON"'
              : "CORE ONLINE";

  return (
    <div className="relative flex flex-col items-center justify-center select-none py-4">
      {/* Ambient outer aura */}
      <div
        className="pointer-events-none absolute h-72 w-72 rounded-full blur-3xl transition-all duration-300"
        style={{
          background:
            state === "thinking"
              ? "radial-gradient(circle, rgba(0,229,255,0.28) 0%, rgba(255,48,70,0.22) 45%, transparent 72%)"
              : `radial-gradient(circle, rgba(255,48,70,${
                  state === "listening" ? 0.48 : 0.32 * glowBoost
                }) 0%, rgba(0,229,255,0.12) 55%, transparent 75%)`,
          transform: `scale(${state === "speaking" ? 1 + audioLevel * 0.3 : 1})`,
        }}
      />

      {/* Core HUD container */}
      <div className="relative flex h-56 w-56 sm:h-64 sm:w-64 items-center justify-center">
        {/* Listening / Speaking sonar ripples */}
        {(state === "listening" || state === "speaking" || state === "meeting") && (
          <>
            <span className="absolute inset-4 rounded-full border border-[#ff3046]/60 animate-ripple" />
            <span
              className="absolute inset-4 rounded-full border border-[#00e5ff]/45 animate-ripple"
              style={{ animationDelay: "0.75s" }}
            />
          </>
        )}

        {/* Outer cyan dashed telemetry ring */}
        <div
          className={`absolute inset-1 rounded-full border border-dashed ${
            state === "thinking"
              ? "border-[#00e5ff]/75 animate-spin-fast"
              : "border-[#00e5ff]/35 animate-spin-slow"
          }`}
        />

        {/* Middle segmented crimson ring */}
        <div
          className={`absolute inset-5 rounded-full border-2 border-transparent border-t-[#ff3046] border-b-[#ff3046]/60 ${
            state === "thinking" ? "animate-spin-fast" : "animate-spin-reverse"
          }`}
          style={{
            filter: "drop-shadow(0 0 10px rgba(255, 48, 70, 0.7))",
          }}
        />

        {/* Inner cyan arc */}
        <div className="absolute inset-10 rounded-full border border-[#00e5ff]/40 border-l-[#00e5ff] animate-spin-slow" />

        {/* The glowing red Ultron Core */}
        <div
          className={`relative flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-full transition-transform duration-75 ${
            state === "listening" || state === "meeting"
              ? "animate-core-listen"
              : state === "idle"
                ? "animate-core-breathe"
                : ""
          }`}
          style={{
            background:
              "radial-gradient(circle at 38% 35%, #ff9aa5 0%, #ff3046 42%, #8c0b1b 78%, #290207 100%)",
            transform: state === "speaking" ? `scale(${speakScale})` : undefined,
            boxShadow:
              state === "speaking"
                ? `0 0 ${45 + audioLevel * 55}px rgba(255,48,70,${0.75 + audioLevel * 0.25}), 0 0 ${
                    80 + audioLevel * 80
                  }px rgba(0,229,255,${0.2 + audioLevel * 0.3}), inset 0 0 32px rgba(255,210,215,0.75)`
                : state === "thinking"
                  ? "0 0 50px rgba(0,229,255,0.65), 0 0 85px rgba(255,48,70,0.45), inset 0 0 28px rgba(0,229,255,0.5)"
                  : undefined,
          }}
        >
          {/* Core inner iris */}
          <div className="h-10 w-10 rounded-full bg-white/20 backdrop-blur-sm border border-white/40 flex items-center justify-center">
            <div className="h-4 w-4 rounded-full bg-white shadow-[0_0_16px_#fff]" />
          </div>
        </div>
      </div>

      {/* Status pill */}
      <div className="mt-2 flex items-center gap-2 rounded-full border border-white/10 bg-black/60 px-3.5 py-1 backdrop-blur-md">
        <span
          className={`h-2 w-2 rounded-full ${
            state === "listening" || state === "meeting"
              ? "bg-[#ff3046] animate-ping"
              : state === "thinking"
                ? "bg-[#00e5ff] animate-pulse"
                : state === "speaking"
                  ? "bg-[#ff3046] shadow-[0_0_8px_#ff3046]"
                  : "bg-[#00e5ff] shadow-[0_0_8px_#00e5ff]"
          }`}
        />
        <span className="font-mono text-[11px] tracking-[0.2em] text-zinc-300">
          {statusLabel}
        </span>
      </div>
    </div>
  );
}
