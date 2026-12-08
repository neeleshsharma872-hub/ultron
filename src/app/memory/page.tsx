"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Brain, Plus, Save, Trash2, Edit3, X, Sparkles } from "lucide-react";
import { loadMemories, saveMemories } from "@/lib/storage";
import { MemoryCategory, MemoryItem } from "@/types/ultron";

const CATEGORIES: MemoryCategory[] = [
  "identity",
  "goal",
  "preference",
  "person",
  "task",
  "meeting",
  "other",
];

const CATEGORY_COLORS: Record<MemoryCategory, string> = {
  identity: "border-[#00e5ff]/40 bg-[#00e5ff]/10 text-[#00e5ff]",
  goal: "border-[#ff3046]/40 bg-[#ff3046]/10 text-[#ff6b7b]",
  preference: "border-purple-400/40 bg-purple-400/10 text-purple-300",
  person: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  task: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  meeting: "border-sky-400/40 bg-sky-400/10 text-sky-300",
  other: "border-zinc-500/40 bg-zinc-500/10 text-zinc-300",
};

export default function MemoryPage() {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [filter, setFilter] = useState<MemoryCategory | "all">("all");
  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState<MemoryCategory>("identity");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editCategory, setEditCategory] = useState<MemoryCategory>("other");

  useEffect(() => {
    setMemories(loadMemories());
  }, []);

  const persist = (next: MemoryItem[]) => {
    setMemories(next);
    saveMemories(next);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newContent.trim();
    if (!clean) return;
    const now = new Date().toISOString();
    const item: MemoryItem = {
      id: crypto.randomUUID(),
      category: newCategory,
      content: clean,
      source: "manual",
      createdAt: now,
      updatedAt: now,
    };
    persist([item, ...memories]);
    setNewContent("");
  };

  const handleDelete = (id: string) => {
    persist(memories.filter((m) => m.id !== id));
  };

  const startEdit = (m: MemoryItem) => {
    setEditingId(m.id);
    setEditText(m.content);
    setEditCategory(m.category);
  };

  const saveEdit = (id: string) => {
    const clean = editText.trim();
    if (!clean) return;
    const now = new Date().toISOString();
    persist(
      memories.map((m) =>
        m.id === id ? { ...m, content: clean, category: editCategory, updatedAt: now } : m
      )
    );
    setEditingId(null);
  };

  const filtered =
    filter === "all" ? memories : memories.filter((m) => m.category === filter);

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col px-4 py-6 sm:px-6">
      {/* Header */}
      <header className="mb-6 flex items-center justify-between border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-300 transition hover:border-[#00e5ff]/50 hover:text-white"
            aria-label="Back to Ultron"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-[#ff3046]" />
              <h1 className="font-mono text-lg font-semibold tracking-wider text-white">
                ULTRON MEMORY BANK
              </h1>
            </div>
            <p className="text-xs text-zinc-400">
              Facts saved automatically from chats & meetings. Relevant memories are sent with every request.
            </p>
          </div>
        </div>
        <span className="rounded-full border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-3 py-1 font-mono text-xs text-[#00e5ff]">
          {memories.length} STORED
        </span>
      </header>

      {/* Add Memory Form */}
      <form
        onSubmit={handleAdd}
        className="mb-6 rounded-2xl border border-white/10 bg-black/60 p-4 backdrop-blur-md shadow-[0_0_25px_rgba(255,48,70,0.08)]"
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as MemoryCategory)}
            className="rounded-xl border border-white/15 bg-zinc-950 px-3 py-2.5 font-mono text-xs uppercase text-zinc-200 focus:border-[#00e5ff] focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="Add a fact for Ultron to remember (e.g., My name is Kabir, I trade NIFTY options)..."
            className="flex-1 rounded-xl border border-white/15 bg-zinc-950 px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#ff3046] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ff3046] px-5 py-2.5 text-sm font-medium text-white shadow-[0_0_20px_rgba(255,48,70,0.45)] transition hover:bg-[#ff4559]"
          >
            <Plus className="h-4 w-4" />
            Save
          </button>
        </div>
      </form>

      {/* Filter pills */}
      <div className="mb-5 flex flex-wrap gap-2">
        <button
          onClick={() => setFilter("all")}
          className={`rounded-full px-3 py-1 font-mono text-xs uppercase transition ${
            filter === "all"
              ? "bg-white text-black font-semibold"
              : "border border-white/10 bg-white/5 text-zinc-400 hover:text-white"
          }`}
        >
          All ({memories.length})
        </button>
        {CATEGORIES.map((cat) => {
          const count = memories.filter((m) => m.category === cat).length;
          return (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`rounded-full px-3 py-1 font-mono text-xs uppercase transition ${
                filter === cat
                  ? "border border-[#00e5ff] bg-[#00e5ff]/20 text-[#00e5ff]"
                  : "border border-white/10 bg-white/5 text-zinc-400 hover:text-white"
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Memories List */}
      {filtered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-black/40 p-10 text-center">
          <Sparkles className="mb-3 h-8 w-8 text-[#ff3046]/70" />
          <p className="text-sm text-zinc-300">No memories in this category yet, Boss.</p>
          <p className="mt-1 text-xs text-zinc-500">
            Talk to Ultron or add facts manually above—they persist automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl border border-white/10 bg-black/60 p-4 backdrop-blur-md transition hover:border-white/20"
            >
              {editingId === m.id ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as MemoryCategory)}
                    className="rounded-lg border border-white/15 bg-zinc-950 px-2.5 py-2 font-mono text-xs uppercase text-zinc-200"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="flex-1 rounded-lg border border-[#00e5ff]/50 bg-zinc-950 px-3 py-2 text-sm text-white focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => saveEdit(m.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#00e5ff]/20 border border-[#00e5ff]/50 px-3 py-2 text-xs text-[#00e5ff] hover:bg-[#00e5ff]/30"
                    >
                      <Save className="h-3.5 w-3.5" /> Save
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-400 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" /> Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase ${CATEGORY_COLORS[m.category]}`}
                      >
                        {m.category}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-zinc-500">
                        {m.source} · {new Date(m.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-100">{m.content}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      onClick={() => startEdit(m)}
                      className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-[#00e5ff]"
                      aria-label="Edit memory"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(m.id)}
                      className="rounded-lg p-2 text-zinc-400 transition hover:bg-[#ff3046]/15 hover:text-[#ff3046]"
                      aria-label="Delete memory"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
