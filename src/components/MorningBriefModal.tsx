"use client";

import React, { useEffect, useState } from "react";
import {
  Calendar,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Sun,
  TrendingUp,
  X,
  Video,
  AlertTriangle,
} from "lucide-react";
import { loadWatchlist, saveWatchlist } from "@/lib/storage";
import { MorningBriefData } from "@/types/ultron";

interface MorningBriefModalProps {
  open: boolean;
  onClose: () => void;
  onSpeakBrief?: (text: string) => void;
}

export default function MorningBriefModal({
  open,
  onClose,
  onSpeakBrief,
}: MorningBriefModalProps) {
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [newTicker, setNewTicker] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<MorningBriefData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchBrief = async (list: string[]) => {
    setLoading(true);
    setError(null);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
      const res = await fetch("/api/morning-brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ watchlist: list, timezone: tz }),
      });
      const json = (await res.json()) as MorningBriefData & { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to load Morning Brief");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Morning Brief");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const list = loadWatchlist();
    setWatchlist(list);
    fetchBrief(list);
  }, [open]);

  if (!open) return null;

  const addTicker = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTicker.trim().toUpperCase();
    if (!clean || watchlist.includes(clean)) return;
    const next = [...watchlist, clean];
    setWatchlist(next);
    saveWatchlist(next);
    setNewTicker("");
  };

  const removeTicker = (ticker: string) => {
    const next = watchlist.filter((t) => t !== ticker);
    if (next.length === 0) return;
    setWatchlist(next);
    saveWatchlist(next);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#ff3046]/35 bg-[#07080d] shadow-[0_0_60px_rgba(255,48,70,0.22)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sun className="h-5 w-5 text-[#ff3046]" />
            <div>
              <h2 className="font-mono text-sm font-semibold tracking-wider text-white">
                PRE-MARKET MORNING BRIEF
              </h2>
              <p className="text-[11px] text-zinc-400">
                Calendar · YouTube · Gemini Search-Grounded Watchlist
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchBrief(watchlist)}
              disabled={loading}
              className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-300 transition hover:border-[#00e5ff]/50 hover:text-white disabled:opacity-40"
              title="Refresh Brief"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-300 transition hover:border-[#ff3046]/50 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Watchlist Editor */}
          <div className="rounded-2xl border border-white/10 bg-black/50 p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                Watchlist
              </span>
              <form onSubmit={addTicker} className="flex gap-2">
                <input
                  type="text"
                  value={newTicker}
                  onChange={(e) => setNewTicker(e.target.value)}
                  placeholder="Add ticker..."
                  className="w-28 rounded-lg border border-white/15 bg-zinc-950 px-2.5 py-1 text-xs text-white placeholder-zinc-500 focus:border-[#00e5ff] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#00e5ff]/15 border border-[#00e5ff]/40 px-2.5 py-1 text-xs text-[#00e5ff] hover:bg-[#00e5ff]/25"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </form>
            </div>
            <div className="flex flex-wrap gap-2">
              {watchlist.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-xs text-zinc-200"
                >
                  {t}
                  {watchlist.length > 1 && (
                    <button
                      onClick={() => removeTicker(t)}
                      className="text-zinc-500 hover:text-[#ff3046]"
                      aria-label={`Remove ${t}`}
                    >
                      ×
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Loader2 className="mb-3 h-8 w-8 animate-spin text-[#ff3046]" />
              <p className="font-mono text-xs tracking-wider text-zinc-400">
                SCANNING MARKETS, CALENDAR & YOUTUBE...
              </p>
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-[#ff3046]/40 bg-[#ff3046]/10 p-4 text-sm text-[#ff8895]">
              {error}
            </div>
          ) : data ? (
            <>
              {/* Disclaimer Banner */}
              <div className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-xs text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                <span className="font-medium">{data.disclaimer}</span>
              </div>

              {/* Market Brief */}
              <section className="rounded-2xl border border-[#00e5ff]/25 bg-black/50 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-[#00e5ff]" />
                    <h3 className="font-mono text-xs uppercase tracking-wider text-[#00e5ff]">
                      Market & Watchlist Brief
                    </h3>
                  </div>
                  {onSpeakBrief && (
                    <button
                      onClick={() => onSpeakBrief(data.marketBrief)}
                      className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-zinc-300 hover:border-[#ff3046]/50 hover:text-white"
                    >
                      Read Aloud
                    </button>
                  )}
                </div>
                <div className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">
                  {data.marketBrief}
                </div>
                {data.groundedSources.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                    {data.groundedSources.map((s) => (
                      <a
                        key={s.url}
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-400 hover:border-[#00e5ff]/40 hover:text-[#00e5ff]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span className="max-w-[180px] truncate">{s.title}</span>
                      </a>
                    ))}
                  </div>
                )}
              </section>

              {/* Today's Calendar */}
              <section className="rounded-2xl border border-white/10 bg-black/50 p-4">
                <div className="mb-2.5 flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#ff3046]" />
                  <h3 className="font-mono text-xs uppercase tracking-wider text-zinc-300">
                    Today&apos;s Calendar
                  </h3>
                </div>
                {!data.calendarConnected ? (
                  <p className="text-xs text-zinc-500">
                    Connect Google in the top bar to see today&apos;s meetings here.
                  </p>
                ) : data.calendarEvents.length === 0 ? (
                  <p className="text-xs text-zinc-400">Clear schedule today, Boss.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.calendarEvents.map((ev) => (
                      <li
                        key={ev.id}
                        className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-white">{ev.summary}</span>
                        <span className="font-mono text-zinc-400">
                          {ev.start ? new Date(ev.start).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "All day"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* YouTube Snapshot */}
              <section className="rounded-2xl border border-white/10 bg-black/50 p-4">
                <div className="mb-2.5 flex items-center gap-2">
                  <Video className="h-4 w-4 text-[#ff3046]" />
                  <h3 className="font-mono text-xs uppercase tracking-wider text-zinc-300">
                    YouTube Pulse
                  </h3>
                </div>
                {!data.youtubeConnected ? (
                  <p className="text-xs text-zinc-500">
                    Connect Google in the top bar to see your channel stats.
                  </p>
                ) : !data.youtube ? (
                  <p className="text-xs text-zinc-400">No YouTube channel found on this account.</p>
                ) : (
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-xl border border-white/5 bg-white/5 p-2.5">
                      <div className="font-mono text-lg font-bold text-white">
                        {data.youtube.subscribers.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-zinc-400">Subscribers</div>
                    </div>
                    <div className="rounded-xl border border-white/5 bg-white/5 p-2.5">
                      <div className="font-mono text-lg font-bold text-[#00e5ff]">
                        {data.youtube.views.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-zinc-400">Total Views</div>
                    </div>
                    <div className="rounded-xl border border-white/5 bg-white/5 p-2.5">
                      <div className="font-mono text-lg font-bold text-[#ff3046]">
                        {data.youtube.videoCount.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-zinc-400">Videos</div>
                    </div>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
