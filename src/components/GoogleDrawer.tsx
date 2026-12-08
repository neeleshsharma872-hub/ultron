"use client";

import React, { useEffect, useState } from "react";
import {
  Calendar,
  Check,
  Copy,
  Loader2,
  LogOut,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  X,
  Video,
} from "lucide-react";
import {
  CalendarEventItem,
  CommentDraft,
  GoogleAuthStatus,
  YouTubeIdea,
  YouTubeOverview,
} from "@/types/ultron";

interface GoogleDrawerProps {
  open: boolean;
  onClose: () => void;
  authStatus: GoogleAuthStatus;
  onAuthChanged: () => void;
}

export default function GoogleDrawer({
  open,
  onClose,
  authStatus,
  onAuthChanged,
}: GoogleDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [youtube, setYoutube] = useState<YouTubeOverview | null>(null);
  const [ideas, setIdeas] = useState<YouTubeIdea[]>([]);
  const [drafts, setDrafts] = useState<CommentDraft[]>([]);
  const [approvedIds, setApprovedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !authStatus.connected) return;
    const load = async () => {
      setLoading(true);
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
        const [calRes, ytRes] = await Promise.all([
          fetch(`/api/calendar?timezone=${encodeURIComponent(tz)}`),
          fetch("/api/youtube"),
        ]);
        if (calRes.ok) {
          const calJson = (await calRes.json()) as { events?: CalendarEventItem[] };
          setEvents(calJson.events || []);
        }
        if (ytRes.ok) {
          const ytJson = (await ytRes.json()) as {
            youtube?: YouTubeOverview | null;
            suggestions?: { videoIdeas?: YouTubeIdea[]; commentDrafts?: CommentDraft[] };
          };
          setYoutube(ytJson.youtube || null);
          setIdeas(ytJson.suggestions?.videoIdeas || []);
          setDrafts(ytJson.suggestions?.commentDrafts || []);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [open, authStatus.connected]);

  if (!open) return null;

  const handleDisconnect = async () => {
    await fetch("/api/auth/status", { method: "DELETE" });
    onAuthChanged();
  };

  const copyDraft = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setApprovedIds((prev) => ({ ...prev, [id]: true }));
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-[#06070b] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-mono text-sm font-semibold tracking-wider text-white">
              GOOGLE HUB · CALENDAR & YOUTUBE
            </h2>
            <p className="text-[11px] text-zinc-400">
              {authStatus.connected
                ? `Connected as ${authStatus.email || authStatus.name || "Boss"}`
                : "Read-only OAuth scopes first"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {!authStatus.configured ? (
            <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-xs text-amber-200">
              Set <code className="font-mono">GOOGLE_CLIENT_ID</code> and{" "}
              <code className="font-mono">GOOGLE_CLIENT_SECRET</code> in{" "}
              <code className="font-mono">.env.local</code> to enable Google OAuth.
            </div>
          ) : !authStatus.connected ? (
            <div className="rounded-2xl border border-white/10 bg-black/50 p-6 text-center">
              <ShieldCheck className="mx-auto mb-3 h-8 w-8 text-[#00e5ff]" />
              <h3 className="text-sm font-semibold text-white">Connect Google (Read-Only)</h3>
              <p className="mt-1 text-xs text-zinc-400">
                Starts with read-only access to your YouTube stats & Calendar. Nothing is ever posted
                without your approval.
              </p>
              <a
                href="/api/auth/google"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#ff3046] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(255,48,70,0.4)] hover:bg-[#ff4559]"
              >
                Sign in with Google
              </a>
            </div>
          ) : (
            <>
              {/* Account Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <div className="text-xs text-zinc-300">
                  {authStatus.hasCalendarWrite ? (
                    <span className="text-emerald-400">Calendar Write Enabled</span>
                  ) : (
                    <a
                      href="/api/auth/google?write=1"
                      className="text-[#00e5ff] underline underline-offset-2 hover:text-white"
                    >
                      Enable Calendar Event Creation
                    </a>
                  )}
                </div>
                <button
                  onClick={handleDisconnect}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-zinc-400 hover:border-[#ff3046]/50 hover:text-[#ff3046]"
                >
                  <LogOut className="h-3.5 w-3.5" /> Disconnect
                </button>
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-[#00e5ff]" />
                </div>
              ) : (
                <>
                  {/* Calendar */}
                  <section className="rounded-2xl border border-white/10 bg-black/50 p-4">
                    <div className="mb-3 flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-[#ff3046]" />
                      <h3 className="font-mono text-xs uppercase tracking-wider text-zinc-200">
                        Today&apos;s Meetings
                      </h3>
                    </div>
                    {events.length === 0 ? (
                      <p className="text-xs text-zinc-500">No meetings scheduled today.</p>
                    ) : (
                      <ul className="space-y-2">
                        {events.map((ev) => (
                          <li
                            key={ev.id}
                            className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-3 py-2 text-xs"
                          >
                            <span className="font-medium text-white">{ev.summary}</span>
                            <span className="font-mono text-zinc-400">
                              {ev.start
                                ? new Date(ev.start).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "All day"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* YouTube */}
                  {youtube && (
                    <section className="space-y-4 rounded-2xl border border-white/10 bg-black/50 p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Video className="h-4 w-4 text-[#ff3046]" />
                          <h3 className="font-mono text-xs uppercase tracking-wider text-zinc-200">
                            {youtube.channelTitle}
                          </h3>
                        </div>
                        <span className="font-mono text-xs text-[#00e5ff]">
                          {youtube.subscribers.toLocaleString()} subs
                        </span>
                      </div>

                      {/* Latest Videos */}
                      {youtube.latestVideos.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="font-mono text-[11px] uppercase text-zinc-400">
                            Latest Videos
                          </h4>
                          {youtube.latestVideos.slice(0, 3).map((v) => (
                            <div
                              key={v.id}
                              className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-3 py-2 text-xs"
                            >
                              <span className="truncate pr-3 text-zinc-200">{v.title}</span>
                              <span className="shrink-0 font-mono text-zinc-400">
                                {v.viewCount.toLocaleString()} views
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Video Ideas */}
                      {ideas.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-[#00e5ff]">
                            <Sparkles className="h-3.5 w-3.5" /> Video Ideas & Titles
                          </h4>
                          {ideas.map((idea, i) => (
                            <div
                              key={i}
                              className="rounded-xl border border-[#00e5ff]/20 bg-[#00e5ff]/5 p-3 text-xs"
                            >
                              <div className="font-semibold text-white">{idea.title}</div>
                              <div className="mt-1 text-zinc-300">Hook: {idea.hook}</div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Draft Comment Replies (Approve before use) */}
                      {drafts.length > 0 && (
                        <div className="space-y-2.5">
                          <h4 className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-[#ff6b7b]">
                            <MessageSquare className="h-3.5 w-3.5" /> Draft Comment Replies (Approve First)
                          </h4>
                          {drafts.map((d) => (
                            <div
                              key={d.commentId}
                              className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-3 text-xs"
                            >
                              <div className="text-zinc-400">
                                <span className="font-semibold text-zinc-200">{d.author}:</span>{" "}
                                &ldquo;{d.originalComment}&rdquo;
                              </div>
                              <div className="rounded-lg bg-black/50 p-2.5 text-zinc-100">
                                {d.suggestedReply}
                              </div>
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => copyDraft(d.commentId, d.suggestedReply)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#00e5ff]/40 bg-[#00e5ff]/15 px-3 py-1 text-[11px] font-medium text-[#00e5ff] hover:bg-[#00e5ff]/25"
                                >
                                  {copiedId === d.commentId ? (
                                    <>
                                      <Check className="h-3 w-3" /> Approved & Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />{" "}
                                      {approvedIds[d.commentId] ? "Approved (Copy)" : "Approve & Copy"}
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
