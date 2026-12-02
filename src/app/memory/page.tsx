"use client";

import { useEffect, useState } from "react";
import { Brain, Check, Edit3, Plus, Trash2, X } from "lucide-react";
import { addMemoryItem, loadMemories, saveMemories } from "@/lib/storage";
import { MemoryCategory, MemoryItem } from "@/lib/types";

const CATEGORIES: MemoryCategory[] = [
  "name",
  "goal",
  "preference",
  "person",
  "task",
  "meeting",
  "note",
];

export default function MemoryPage() {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [filter, setFilter] = useState<MemoryCategory | "all">("all");
  const [newCategory, setNewCategory] = useState<MemoryCategory>("note");
  const [newContent, setNewContent] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  useEffect(() => {
    setMemories(loadMemories());
  }, []);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    const updated = addMemoryItem(newCategory, newContent);
    setMemories(updated);
    setNewContent("");
  };

  const handleDelete = (id: string) => {
    const next = memories.filter((m) => m.id !== id);
    setMemories(next);
    saveMemories(next);
  };

  const startEdit = (item: MemoryItem) => {
    setEditingId(item.id);
    setEditText(item.content);
  };

  const saveEdit = (id: string) => {
    if (!editText.trim()) return;
    const next = memories.map((m) =>
      m.id === id
        ? { ...m, content: editText.trim(), updatedAt: new Date().toISOString() }
        : m
    );
    setMemories(next);
    saveMemories(next);
    setEditingId(null);
  };

  const visible =
    filter === "all" ? memories : memories.filter((m) => m.category === filter);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-bold tracking-wide text-white">
            <Brain className="h-5 w-5 text-[#ff3046]" />
            <span>ULTRON MEMORY CORE</span>
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            Facts, goals, preferences, people, tasks, and meeting notes saved from your chats.
          </p>
        </div>
        <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 font-mono text-xs text-cyan-300">
          {memories.length} Stored
        </span>
      </div>

      {/* Add Memory Form */}
      <form
        onSubmit={handleAdd}
        className="flex flex-col sm:flex-row gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3"
      >
        <select
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value as MemoryCategory)}
          className="rounded-xl border border-white/10 bg-[#0b0e16] px-3 py-2 text-xs text-zinc-200 outline-none focus:border-cyan-400/60"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c.toUpperCase()}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="Add a fact for Ultron to remember..."
          className="flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-[#ff3046]/60"
        />
        <button
          type="submit"
          className="flex items-center justify-center gap-1.5 rounded-xl bg-[#ff3046] px-4 py-2 text-xs font-semibold text-white hover:bg-[#ff475b] transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>Save</span>
        </button>
      </form>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setFilter("all")}
          className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
            filter === "all"
              ? "bg-[#ff3046]/20 text-[#ff8a96] border border-[#ff3046]/50"
              : "bg-white/[0.03] text-zinc-400 border border-white/10 hover:text-white"
          }`}
        >
          All ({memories.length})
        </button>
        {CATEGORIES.map((c) => {
          const count = memories.filter((m) => m.category === c).length;
          return (
            <button
              key={c}
              onClick={() => setFilter(c)}
              className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
                filter === c
                  ? "bg-cyan-400/20 text-cyan-300 border border-cyan-400/50"
                  : "bg-white/[0.03] text-zinc-400 border border-white/10 hover:text-white"
              }`}
            >
              {c} ({count})
            </button>
          );
        })}
      </div>

      {/* Memory List */}
      <div className="space-y-2.5">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-black/40 p-8 text-center text-sm text-zinc-500">
            No memories in this category yet. Chat with Ultron or add one above.
          </div>
        ) : (
          visible.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.025] p-4 hover:border-white/20 transition-colors"
            >
              <div className="flex-1 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-[#ff3046]/40 bg-[#ff3046]/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#ff8a96]">
                    {item.category}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {new Date(item.updatedAt).toLocaleDateString()}
                  </span>
                </div>

                {editingId === item.id ? (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      className="flex-1 rounded-lg border border-cyan-400/50 bg-black/60 px-3 py-1.5 text-sm text-white outline-none"
                    />
                    <button
                      onClick={() => saveEdit(item.id)}
                      className="rounded-lg bg-cyan-500/20 p-1.5 text-cyan-300 hover:bg-cyan-500/30"
                      aria-label="Save edit"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="rounded-lg bg-white/5 p-1.5 text-zinc-400 hover:text-white"
                      aria-label="Cancel edit"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <p className="text-sm text-zinc-200 leading-relaxed">{item.content}</p>
                )}
              </div>

              {editingId !== item.id && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => startEdit(item)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-cyan-300 transition-colors"
                    aria-label="Edit memory"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-[#ff3046]/15 hover:text-[#ff3046] transition-colors"
                    aria-label="Delete memory"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
