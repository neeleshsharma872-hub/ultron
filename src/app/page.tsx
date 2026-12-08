"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Brain,
  CalendarPlus,
  Mic,
  MicOff,
  Radio,
  Send,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  Video,
} from "lucide-react";
import UltronCore, { CoreState } from "@/components/UltronCore";
import MorningBriefModal from "@/components/MorningBriefModal";
import MeetingModeModal from "@/components/MeetingModeModal";
import GoogleDrawer from "@/components/GoogleDrawer";
import {
  addMemories,
  loadChatHistory,
  loadMemories,
  loadSettings,
  saveChatHistory,
  saveSettings,
  selectRelevantMemories,
} from "@/lib/storage";
import { CalendarIntent, ChatMessage, GoogleAuthStatus, MemoryCategory } from "@/types/ultron";

interface SpeechRec {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

export default function UltronHome() {
  const [coreState, setCoreState] = useState<CoreState>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [liveTranscript, setLiveTranscript] = useState("");
  const [memoryCount, setMemoryCount] = useState(0);
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [briefOpen, setBriefOpen] = useState(false);
  const [meetingOpen, setMeetingOpen] = useState(false);
  const [googleOpen, setGoogleOpen] = useState(false);
  const [authStatus, setAuthStatus] = useState<GoogleAuthStatus>({
    connected: false,
    hasCalendarWrite: false,
    configured: false,
  });

  const activeRecRef = useRef<SpeechRec | null>(null);
  const wakeRecRef = useRef<SpeechRec | null>(null);
  const wakeActiveRef = useRef(false);
  const wakeArmedCommandRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }, []);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/status");
      if (res.ok) {
        const data = (await res.json()) as GoogleAuthStatus;
        setAuthStatus(data);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    setMessages(loadChatHistory());
    setMemoryCount(loadMemories().length);
    const s = loadSettings();
    setWakeWordEnabled(s.wakeWordEnabled);
    setVoiceOutputEnabled(s.voiceOutputEnabled);
    refreshAuthStatus();
  }, [refreshAuthStatus]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setAudioLevel(0);
    setCoreState((prev) => (prev === "speaking" ? "idle" : prev));
  }, []);

  const speakWithFallback = useCallback((text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setCoreState("idle");
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-IN";
    utter.rate = 1.03;
    utter.pitch = 0.88;
    let pulseInterval: ReturnType<typeof setInterval> | null = null;

    utter.onstart = () => {
      setCoreState("speaking");
      pulseInterval = setInterval(() => {
        setAudioLevel(0.25 + Math.random() * 0.55);
      }, 90);
    };
    utter.onend = () => {
      if (pulseInterval) clearInterval(pulseInterval);
      setAudioLevel(0);
      setCoreState("idle");
    };
    utter.onerror = () => {
      if (pulseInterval) clearInterval(pulseInterval);
      setAudioLevel(0);
      setCoreState("idle");
    };
    window.speechSynthesis.speak(utter);
  }, []);

  const speakReply = useCallback(
    async (text: string) => {
      if (!voiceOutputEnabled || !text.trim()) return;
      stopSpeaking();
      setCoreState("speaking");

      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });

        if (!res.ok) {
          speakWithFallback(text);
          return;
        }

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audioRef.current = audio;

        // Web Audio analyser for real-time Core reactivity
        try {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = new AudioCtx();
          const source = ctx.createMediaElementSource(audio);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          analyser.connect(ctx.destination);

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            if (!audioRef.current || audioRef.current.paused) return;
            analyser.getByteFrequencyData(dataArray);
            const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
            setAudioLevel(Math.min(1, avg / 140));
            animFrameRef.current = requestAnimationFrame(tick);
          };
          audio.onplay = () => {
            if (ctx.state === "suspended") ctx.resume();
            tick();
          };
        } catch {
          // If AudioContext fails on mobile, still play audio cleanly
        }

        audio.onended = () => {
          URL.revokeObjectURL(url);
          if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
          setAudioLevel(0);
          setCoreState("idle");
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          setAudioLevel(0);
          setCoreState("idle");
        };

        await audio.play();
      } catch {
        speakWithFallback(text);
      }
    },
    [voiceOutputEnabled, stopSpeaking, speakWithFallback]
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;

      stopSpeaking();
      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: text,
        timestamp: new Date().toISOString(),
      };

      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      saveChatHistory(nextHistory);
      setInputText("");
      setCoreState("thinking");

      try {
        const allMemories = loadMemories();
        const relevantMemories = selectRelevantMemories(text, allMemories, 15);
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";

        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            history: nextHistory.slice(-10).map((m) => ({ role: m.role, content: m.content })),
            memories: relevantMemories,
            timezone: tz,
          }),
        });

        const data = (await res.json()) as {
          reply?: string;
          newMemories?: { category: MemoryCategory; content: string }[];
          calendarEventCreated?: { summary: string; start: string; htmlLink?: string };
          calendarNeedsAuth?: CalendarIntent;
          error?: string;
        };

        if (!res.ok) {
          throw new Error(data.error || "Failed to reach Ultron core");
        }

        let addedTexts: string[] = [];
        if (data.newMemories && data.newMemories.length > 0) {
          const added = addMemories(
            data.newMemories.map((m) => ({ ...m, source: "auto" as const }))
          );
          addedTexts = added.map((a) => a.content);
          setMemoryCount(loadMemories().length);
        }

        const assistantMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.reply || "Systems online, Boss.",
          timestamp: new Date().toISOString(),
          calendarEventCreated: data.calendarEventCreated,
          calendarNeedsAuth: data.calendarNeedsAuth,
          memoriesAdded: addedTexts.length > 0 ? addedTexts : undefined,
        };

        const updated = [...nextHistory, assistantMsg];
        setMessages(updated);
        saveChatHistory(updated);

        if (voiceOutputEnabled) {
          await speakReply(assistantMsg.content);
        } else {
          setCoreState("idle");
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : "Error contacting Ultron.";
        const failMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: `Core fault, Boss: ${errMsg}`,
          timestamp: new Date().toISOString(),
        };
        const updated = [...nextHistory, failMsg];
        setMessages(updated);
        saveChatHistory(updated);
        setCoreState("idle");
      }
    },
    [messages, stopSpeaking, voiceOutputEnabled, speakReply]
  );

  // Manual Mic push-to-talk
  const toggleMic = () => {
    if (coreState === "listening") {
      try {
        activeRecRef.current?.stop();
      } catch {
        // ignore
      }
      setCoreState("idle");
      setLiveTranscript("");
      return;
    }

    stopSpeaking();
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    const SpeechRecCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRecCtor) {
      showToast("Voice input not supported in this browser. Type below, Boss.");
      return;
    }

    // Pause wake listener briefly while manual mic is active
    try {
      wakeRecRef.current?.stop();
    } catch {
      // ignore
    }

    const rec = new SpeechRecCtor();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = "en-IN";

    let finalSpoken = "";

    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalSpoken += t + " ";
        } else {
          interim += t;
        }
      }
      setLiveTranscript((finalSpoken + interim).trim());
    };

    rec.onerror = (ev) => {
      setCoreState("idle");
      setLiveTranscript("");
      if (ev.error !== "aborted" && ev.error !== "no-speech") {
        showToast(`Mic error: ${ev.error}`);
      }
    };

    rec.onend = () => {
      const cleaned = finalSpoken.trim();
      setLiveTranscript("");
      if (cleaned) {
        sendMessage(cleaned);
      } else {
        setCoreState("idle");
      }
    };

    activeRecRef.current = rec;
    setCoreState("listening");
    rec.start();
  };

  // Wake phrase "Hey Ultron" continuous listener
  useEffect(() => {
    wakeActiveRef.current = wakeWordEnabled;
    if (!wakeWordEnabled) {
      try {
        wakeRecRef.current?.stop();
      } catch {
        // ignore
      }
      wakeRecRef.current = null;
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    const SpeechRecCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRecCtor) {
      showToast("Wake phrase requires Web Speech API (Chrome / Edge / Safari).");
      setWakeWordEnabled(false);
      return;
    }

    const rec = new SpeechRecCtor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = "en-IN";

    rec.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (!event.results[i].isFinal) continue;
        const phrase = event.results[i][0].transcript.trim();
        const lower = phrase.toLowerCase();

        if (wakeArmedCommandRef.current) {
          wakeArmedCommandRef.current = false;
          sendMessage(phrase);
          return;
        }

        const wakeMatch = lower.match(/hey\s+ultron[\s,]*(.*)/i);
        if (wakeMatch) {
          const remainder = wakeMatch[1]?.trim();
          if (remainder && remainder.length > 2) {
            sendMessage(remainder);
          } else {
            wakeArmedCommandRef.current = true;
            setCoreState("listening");
            showToast('Ultron listening... speak your command, Boss.');
          }
        }
      }
    };

    rec.onerror = () => {
      // ignore transient errors in background wake loop
    };

    rec.onend = () => {
      if (wakeActiveRef.current) {
        try {
          rec.start();
        } catch {
          // ignore
        }
      }
    };

    wakeRecRef.current = rec;
    try {
      rec.start();
    } catch {
      // ignore
    }

    return () => {
      wakeActiveRef.current = false;
      try {
        rec.stop();
      } catch {
        // ignore
      }
    };
  }, [wakeWordEnabled, sendMessage, showToast]);

  const toggleWakeWord = () => {
    const next = !wakeWordEnabled;
    setWakeWordEnabled(next);
    saveSettings({ wakeWordEnabled: next, voiceOutputEnabled });
    showToast(next ? 'Wake phrase "Hey Ultron" armed.' : "Wake phrase disabled.");
  };

  const toggleVoiceOutput = () => {
    const next = !voiceOutputEnabled;
    if (!next) stopSpeaking();
    setVoiceOutputEnabled(next);
    saveSettings({ wakeWordEnabled, voiceOutputEnabled: next });
  };

  const createPendingCalendarEvent = async (intent: CalendarIntent, msgId: string) => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent, timezone: tz }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        needsWriteScope?: boolean;
        event?: { summary: string; start: string; htmlLink?: string };
        error?: string;
      };
      if (res.status === 401 || json.needsWriteScope) {
        window.location.href = "/api/auth/google?write=1";
        return;
      }
      if (!res.ok) throw new Error(json.error || "Failed to create event");

      const updated = messages.map((m) =>
        m.id === msgId
          ? { ...m, calendarNeedsAuth: undefined, calendarEventCreated: json.event }
          : m
      );
      setMessages(updated);
      saveChatHistory(updated);
      showToast("Calendar event created, Boss.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not create event");
    }
  };

  const clearHistory = () => {
    setMessages([]);
    saveChatHistory([]);
    showToast("Chat history cleared.");
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top HUD Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#040407]/85 px-4 py-3 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-3 w-3 rounded-full bg-[#ff3046] shadow-[0_0_12px_#ff3046]" />
            <span className="font-mono text-base font-bold tracking-[0.25em] text-white">
              ULTRON
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setBriefOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-3 py-1.5 text-xs font-medium text-[#00e5ff] transition hover:bg-[#00e5ff]/20"
            >
              <Sun className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Morning Brief</span>
            </button>

            <button
              onClick={() => setMeetingOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#ff3046]/35 bg-[#ff3046]/10 px-3 py-1.5 text-xs font-medium text-[#ff7080] transition hover:bg-[#ff3046]/20"
            >
              <Radio className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Meeting Mode</span>
            </button>

            <Link
              href="/memory"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-[#00e5ff]/40 hover:text-white"
            >
              <Brain className="h-3.5 w-3.5 text-[#00e5ff]" />
              <span>Memory</span>
              <span className="rounded-full bg-white/10 px-1.5 py-0.2 font-mono text-[10px]">
                {memoryCount}
              </span>
            </Link>

            <button
              onClick={() => setGoogleOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                authStatus.connected
                  ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-300"
                  : "border-white/15 bg-white/5 text-zinc-300 hover:border-white/30"
              }`}
            >
              <Video className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {authStatus.connected ? "Google Linked" : "Connect Google"}
              </span>
            </button>

            <button
              onClick={toggleWakeWord}
              className={`rounded-xl border px-2.5 py-1.5 font-mono text-[11px] transition ${
                wakeWordEnabled
                  ? "border-[#ff3046] bg-[#ff3046]/20 text-white shadow-[0_0_12px_rgba(255,48,70,0.4)]"
                  : "border-white/10 bg-white/5 text-zinc-400 hover:text-white"
              }`}
              title='Toggle "Hey Ultron" wake phrase'
            >
              HEY ULTRON
            </button>

            <button
              onClick={toggleVoiceOutput}
              className="rounded-xl border border-white/10 bg-white/5 p-1.5 text-zinc-300 hover:text-white"
              title={voiceOutputEnabled ? "Mute Ultron voice" : "Enable Ultron voice"}
            >
              {voiceOutputEnabled ? (
                <Volume2 className="h-4 w-4 text-[#00e5ff]" />
              ) : (
                <VolumeX className="h-4 w-4 text-zinc-500" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className="fixed top-16 left-1/2 z-40 -translate-x-1/2 rounded-full border border-[#00e5ff]/40 bg-black/90 px-4 py-1.5 font-mono text-xs text-[#00e5ff] shadow-lg backdrop-blur-md">
          {toast}
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-6 pt-2">
        {/* Centre Core + Big Mic */}
        <section className="flex flex-col items-center justify-center py-4">
          <UltronCore
            state={meetingOpen ? "meeting" : coreState}
            audioLevel={audioLevel}
            wakeListening={wakeWordEnabled}
          />

          {liveTranscript && (
            <p className="mt-2 max-w-md text-center font-mono text-xs text-[#00e5ff]">
              &ldquo;{liveTranscript}&rdquo;
            </p>
          )}

          {/* Big Mic Button */}
          <div className="mt-4 flex items-center gap-4">
            <button
              onClick={toggleMic}
              aria-label="Talk to Ultron"
              className={`group relative flex h-20 w-20 items-center justify-center rounded-full border-2 transition-all duration-200 ${
                coreState === "listening"
                  ? "scale-110 border-[#ff3046] bg-[#ff3046] text-white shadow-[0_0_40px_rgba(255,48,70,0.9)]"
                  : "border-[#ff3046]/60 bg-black/70 text-[#ff3046] shadow-[0_0_25px_rgba(255,48,70,0.3)] hover:scale-105 hover:border-[#ff3046] hover:bg-[#ff3046]/15"
              }`}
            >
              {coreState === "listening" ? (
                <MicOff className="h-8 w-8" />
              ) : (
                <Mic className="h-8 w-8" />
              )}
            </button>
          </div>
          <span className="mt-2 font-mono text-[10px] tracking-[0.2em] text-zinc-500">
            {coreState === "listening" ? "TAP TO STOP" : "TAP MIC · ENGLISH OR HINGLISH"}
          </span>
        </section>

        {/* Text Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(inputText);
          }}
          className="mb-4 flex items-center gap-2 rounded-2xl border border-white/15 bg-black/70 p-2 backdrop-blur-md focus-within:border-[#00e5ff]/60"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder='Command Ultron (e.g. "Meeting kal 4 baje set karo")...'
            className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || coreState === "thinking"}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ff3046] text-white shadow-[0_0_15px_rgba(255,48,70,0.45)] transition hover:bg-[#ff4559] disabled:opacity-40"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>

        {/* Chat History */}
        <section className="flex flex-1 flex-col rounded-3xl border border-white/10 bg-black/55 p-4 backdrop-blur-md">
          <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
            <span className="font-mono text-[11px] uppercase tracking-widest text-zinc-400">
              Transmission Log
            </span>
            {messages.length > 0 && (
              <button
                onClick={clearHistory}
                className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-[#ff3046]"
              >
                <Trash2 className="h-3 w-3" /> Clear
              </button>
            )}
          </div>

          {messages.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <Sparkles className="mb-2 h-6 w-6 text-[#ff3046]/70" />
              <p className="text-sm text-zinc-300">All systems nominal, Boss.</p>
              <p className="mt-1 text-xs text-zinc-500">
                Tap the mic or type below. Try &ldquo;Meeting kal 4 baje set karo&rdquo; or open Morning Brief.
              </p>
            </div>
          ) : (
            <div className="max-h-[340px] space-y-3 overflow-y-auto pr-1">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      m.role === "user"
                        ? "border border-[#00e5ff]/30 bg-[#00e5ff]/10 text-zinc-100"
                        : "border border-[#ff3046]/30 bg-[#ff3046]/10 text-zinc-100"
                    }`}
                  >
                    {m.content}
                  </div>

                  {/* Auto-saved memories indicator */}
                  {m.memoriesAdded && m.memoriesAdded.length > 0 && (
                    <span className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] text-[#00e5ff]">
                      <Brain className="h-3 w-3" /> Saved to Memory: {m.memoriesAdded.join(" · ")}
                    </span>
                  )}

                  {/* Calendar Event Created */}
                  {m.calendarEventCreated && (
                    <a
                      href={m.calendarEventCreated.htmlLink || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-300"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Scheduled: {m.calendarEventCreated.summary}
                    </a>
                  )}

                  {/* Calendar Needs Write Scope / Auth */}
                  {m.calendarNeedsAuth && (
                    <button
                      onClick={() => createPendingCalendarEvent(m.calendarNeedsAuth!, m.id)}
                      className="mt-1.5 inline-flex items-center gap-1.5 rounded-xl border border-[#00e5ff]/40 bg-[#00e5ff]/15 px-3 py-1.5 text-xs font-medium text-[#00e5ff] hover:bg-[#00e5ff]/25"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Approve & Add &ldquo;{m.calendarNeedsAuth.summary}&rdquo; to Calendar
                    </button>
                  )}
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
          )}
        </section>
      </main>

      {/* Modals & Drawers */}
      <MorningBriefModal
        open={briefOpen}
        onClose={() => setBriefOpen(false)}
        onSpeakBrief={(text) => speakReply(text)}
      />

      <MeetingModeModal
        open={meetingOpen}
        onClose={() => setMeetingOpen(false)}
        onSavedToMemory={(count) => {
          setMemoryCount(loadMemories().length);
          showToast(`Meeting saved (${count} memory item${count === 1 ? "" : "s"}).`);
        }}
      />

      <GoogleDrawer
        open={googleOpen}
        onClose={() => setGoogleOpen(false)}
        authStatus={authStatus}
        onAuthChanged={refreshAuthStatus}
      />
    </div>
  );
}
