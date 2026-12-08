"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, Mic, Radio, Square, X } from "lucide-react";
import { addMemories } from "@/lib/storage";
import { MeetingSummaryResult } from "@/types/ultron";

interface MeetingModeModalProps {
  open: boolean;
  onClose: () => void;
  onSavedToMemory?: (count: number) => void;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

export default function MeetingModeModal({
  open,
  onClose,
  onSavedToMemory,
}: MeetingModeModalProps) {
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [summarizing, setSummarizing] = useState(false);
  const [result, setResult] = useState<MeetingSummaryResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const recordingRef = useRef(false);

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [recording]);

  useEffect(() => {
    if (!open) {
      stopListening();
    }
    return () => stopListening();
  }, [open]);

  const startListening = () => {
    setError(null);
    setResult(null);
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError("Speech recognition is not supported in this browser. You can paste notes below.");
      return;
    }

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-IN";

    rec.onresult = (event) => {
      let finalChunk = "";
      let interimChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const text = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += text + " ";
        } else {
          interimChunk += text;
        }
      }
      if (finalChunk) {
        setTranscript((prev) => (prev ? `${prev} ${finalChunk.trim()}` : finalChunk.trim()));
      }
      setInterim(interimChunk);
    };

    rec.onerror = (ev) => {
      if (ev.error !== "no-speech" && ev.error !== "aborted") {
        setError(`Mic error: ${ev.error}`);
      }
    };

    rec.onend = () => {
      if (recordingRef.current) {
        try {
          rec.start();
        } catch {
          // ignore restart race
        }
      }
    };

    recRef.current = rec;
    recordingRef.current = true;
    setRecording(true);
    setElapsed(0);
    rec.start();
  };

  const stopListening = () => {
    recordingRef.current = false;
    setRecording(false);
    setInterim("");
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    recRef.current = null;
  };

  const handleSummarize = async () => {
    stopListening();
    const fullText = transcript.trim();
    if (fullText.length < 10) {
      setError("Transcript is too short to summarize, Boss.");
      return;
    }

    setSummarizing(true);
    setError(null);
    try {
      const res = await fetch("/api/meeting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: fullText }),
      });
      const json = (await res.json()) as MeetingSummaryResult & { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to summarize");
      setResult(json);

      // Save summary + action items + extracted facts to Memory
      const toSave = [
        {
          category: "meeting" as const,
          content: `${json.title}: ${json.summary}${
            json.actionItems.length > 0 ? ` | Actions: ${json.actionItems.join("; ")}` : ""
          }`,
          source: "meeting" as const,
        },
        ...(json.memoryFacts || []).map((f) => ({
          category: f.category,
          content: f.content,
          source: "meeting" as const,
        })),
      ];
      const added = addMemories(toSave);
      onSavedToMemory?.(added.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to summarize meeting");
    } finally {
      setSummarizing(false);
    }
  };

  if (!open) return null;

  const mins = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const secs = String(elapsed % 60).padStart(2, "0");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#ff3046]/40 bg-[#07080d] shadow-[0_0_60px_rgba(255,48,70,0.25)]">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Radio className={`h-5 w-5 ${recording ? "text-[#ff3046] animate-pulse" : "text-[#00e5ff]"}`} />
            <div>
              <h2 className="font-mono text-sm font-semibold tracking-wider text-white">
                MEETING MODE
              </h2>
              <p className="text-[11px] text-zinc-400">
                Put call on speaker · Ultron transcribes, summarizes, & saves to Memory
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopListening();
              onClose();
            }}
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-300 hover:border-[#ff3046]/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/50 p-4">
            <div className="font-mono text-sm text-zinc-300">
              {recording ? (
                <span className="inline-flex items-center gap-2 text-[#ff3046]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff3046] animate-ping" />
                  RECORDING · {mins}:{secs}
                </span>
              ) : (
                <span className="text-zinc-400">READY · {mins}:{secs}</span>
              )}
            </div>
            <div className="flex gap-2">
              {!recording ? (
                <button
                  onClick={startListening}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#ff3046] px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(255,48,70,0.45)] hover:bg-[#ff4559]"
                >
                  <Mic className="h-4 w-4" /> Start Listening
                </button>
              ) : (
                <button
                  onClick={stopListening}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <Square className="h-3.5 w-3.5 fill-current" /> Pause
                </button>
              )}
              <button
                onClick={handleSummarize}
                disabled={summarizing || transcript.trim().length < 10}
                className="inline-flex items-center gap-2 rounded-xl border border-[#00e5ff]/50 bg-[#00e5ff]/15 px-4 py-2 text-xs font-semibold text-[#00e5ff] hover:bg-[#00e5ff]/25 disabled:opacity-40"
              >
                {summarizing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Summarize & Save
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-[#ff3046]/40 bg-[#ff3046]/10 p-3 text-xs text-[#ff8895]">
              {error}
            </div>
          )}

          {/* Transcript Box (editable so user can also paste/tweak) */}
          <div>
            <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              Live Transcript
            </label>
            <textarea
              value={transcript + (interim ? ` ${interim}` : "")}
              onChange={(e) => setTranscript(e.target.value)}
              rows={6}
              placeholder="Hit 'Start Listening' during your call, or paste meeting notes here..."
              className="w-full rounded-2xl border border-white/10 bg-zinc-950/90 p-3.5 text-sm leading-relaxed text-zinc-200 placeholder-zinc-600 focus:border-[#00e5ff]/50 focus:outline-none"
            />
          </div>

          {/* Result */}
          {result && (
            <div className="space-y-3 rounded-2xl border border-emerald-400/30 bg-emerald-400/5 p-4">
              <div className="flex items-center gap-2 text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span className="font-mono text-xs font-semibold uppercase">
                  Saved to Ultron Memory · {result.title}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-zinc-200">{result.summary}</p>
              {result.actionItems.length > 0 && (
                <div>
                  <h4 className="mb-1 font-mono text-[11px] uppercase text-zinc-400">
                    Action Items
                  </h4>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-zinc-300">
                    {result.actionItems.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
