"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  formatMemoStamp,
  MEMO_CATEGORIES,
  MEMO_CATEGORY_LABELS,
  type MemoCategory,
  type MemoNote,
  type MemoVisibility,
} from "@/data/memos";
import type { MemoArchiveController } from "@/hooks/useMemoArchive";

interface MemoModalProps {
  archive: MemoArchiveController;
  isAdmin: boolean;
  onClose: () => void;
}

const CAT_BADGE: Record<MemoCategory, string> = {
  idea: "border-sky-200/85 bg-sky-50/85 text-sky-900",
  list: "border-emerald-200/85 bg-emerald-50/85 text-emerald-900",
  quote: "border-indigo-200/85 bg-indigo-50/85 text-indigo-900",
  link: "border-cyan-200/85 bg-cyan-50/85 text-cyan-900",
  scratch: "border-slate-200/85 bg-white/75 text-slate-700",
};

export function MemoModal({ archive, isAdmin, onClose }: MemoModalProps) {
  const [catFilter, setCatFilter] = useState<MemoCategory | "all" | "pinned">("all");
  const [visFilter, setVisFilter] = useState<"all" | MemoVisibility>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Quick-add composer (Admin)
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState<MemoCategory>("scratch");
  const [newVisibility, setNewVisibility] = useState<MemoVisibility>("private");
  const [newPinned, setNewPinned] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editCategory, setEditCategory] = useState<MemoCategory>("scratch");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const handleClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      onClose();
    }, 190);
  }, [isClosing, onClose]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (editingId) {
          setEditingId(null);
          return;
        }
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editingId, handleClose]);

  const visibleMemos = useMemo(
    () => (isAdmin ? archive.memos : archive.memos.filter((m) => m.visibility === "public")),
    [archive.memos, isAdmin],
  );

  const filteredMemos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...visibleMemos]
      .filter((m) => {
        if (catFilter === "pinned" && !m.pinned) return false;
        if (catFilter !== "all" && catFilter !== "pinned" && m.category !== catFilter) return false;
        if (isAdmin && visFilter !== "all" && m.visibility !== visFilter) return false;
        if (q) {
          const hay = `${m.title} ${m.content} ${m.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [visibleMemos, catFilter, isAdmin, visFilter, searchQuery]);

  const handleCreateMemo = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!isAdmin) return;
    const cleanContent = newContent.trim();
    const cleanTitle = newTitle.trim();
    if (!cleanContent && !cleanTitle) return;
    archive.addMemo({
      title: cleanTitle,
      content: cleanContent,
      category: newCategory,
      pinned: newPinned,
      visibility: newVisibility,
    });
    setNewTitle("");
    setNewContent("");
    setNewPinned(false);
  };

  const startEdit = (memo: MemoNote) => {
    if (!isAdmin) return;
    setEditingId(memo.id);
    setEditTitle(memo.title);
    setEditContent(memo.content);
    setEditCategory(memo.category);
  };

  const commitEdit = () => {
    if (!editingId) return;
    archive.updateMemo(editingId, {
      title: editTitle.trim(),
      content: editContent.trim(),
      category: editCategory,
    });
    setEditingId(null);
  };

  const handleCopy = async (memo: MemoNote) => {
    const text = [memo.title, memo.content].filter(Boolean).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(memo.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === memo.id ? null : prev)), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-sky-50/30 p-3 backdrop-blur-[9px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick Memo Notepad"
    >
      <div
        className={`aero-window flex h-[84dvh] max-h-[760px] w-full max-w-[820px] flex-col overflow-hidden rounded-2xl ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Unified Window Title Bar */}
        <header className="aero-window-header flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/90 bg-gradient-to-br from-white/90 via-sky-100/75 to-emerald-100/75 shadow-[0_2px_10px_rgba(14,165,233,0.18),inset_0_1px_1px_rgba(255,255,255,1)]">
              <svg viewBox="0 0 18 18" fill="none" className="h-4 w-4 text-sky-900/80" aria-hidden="true">
                <rect x="3.5" y="2.8" width="11" height="12.4" rx="2" stroke="currentColor" strokeWidth="1.35" />
                <path d="M6 6.5H12M6 9.3H12M6 12.1H9.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-xl leading-none font-normal tracking-wide text-sky-950 sm:text-2xl">
                  Quick Memo
                </h2>
                <span className="hidden rounded-md border border-white/70 bg-white/35 px-2 py-0.5 font-mono text-[10px] font-light tracking-wider text-sky-900/70 sm:inline-block">
                  {String(visibleMemos.length).padStart(2, "0")} NOTES
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] font-light text-sky-900/58">
                C:\SugarFreeHouse\Main\MEMO.TXT
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Quick Memo"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/75 bg-white/32 text-sky-950/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] transition-all hover:bg-rose-400/85 hover:text-white active:scale-95"
          >
            <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
              <path d="M4.25 4.25L11.75 11.75M11.75 4.25L4.25 11.75" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        {/* Filter Ribbon */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/55 bg-white/18 px-4 py-2 sm:px-5">
          <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
            {(
              [
                { key: "all", label: "All" },
                { key: "pinned", label: "📌 Pinned" },
                ...MEMO_CATEGORIES.map((c) => ({ key: c, label: MEMO_CATEGORY_LABELS[c] })),
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCatFilter(tab.key)}
                className={`cursor-pointer rounded-md border px-2 py-0.5 transition-all ${
                  catFilter === tab.key
                    ? "border-sky-300/90 bg-white/90 font-normal text-sky-950 shadow-xs"
                    : "border-white/60 bg-white/28 font-light text-sky-900/65 hover:bg-white/55"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {isAdmin && (
              <div className="inline-flex rounded-md border border-white/75 bg-white/35 p-0.5 font-mono text-[9.5px]">
                {(["all", "public", "private"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVisFilter(v)}
                    className={`cursor-pointer rounded-[4px] px-1.5 py-0.5 capitalize ${
                      visFilter === v ? "bg-white/90 text-sky-950" : "text-sky-900/60"
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            )}
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter memos..."
              className="h-7 w-36 rounded-lg border border-white/75 bg-white/42 px-2.5 text-xs font-light text-sky-950 placeholder:text-sky-900/45 outline-none focus:w-44 focus:border-sky-300 focus:bg-white/75"
            />
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="aero-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Admin 1-Second Quick-Add Scratchpad */}
          {isAdmin && (
            <form
              onSubmit={handleCreateMemo}
              className="space-y-2 rounded-[14px] border border-white/85 bg-white/50 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.96)]"
            >
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Title (optional)"
                className="w-full bg-transparent px-1 text-xs font-medium text-sky-950 placeholder:font-light placeholder:text-sky-900/45 outline-none"
              />
              <textarea
                rows={2}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    handleCreateMemo();
                  }
                }}
                placeholder="Jot down an idea, link, or quick note... (⌘+Enter to save)"
                className="w-full resize-none rounded-lg border border-white/75 bg-white/55 px-2.5 py-2 text-xs leading-relaxed font-light text-sky-950 placeholder:text-sky-900/45 outline-none focus:border-sky-300"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap items-center gap-1">
                  {MEMO_CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewCategory(c)}
                      className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[9.5px] ${
                        newCategory === c
                          ? "border-sky-300 bg-sky-100/85 text-sky-950"
                          : "border-white/70 bg-white/40 font-light text-sky-900/65"
                      }`}
                    >
                      {MEMO_CATEGORY_LABELS[c]}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNewPinned((p) => !p)}
                    className={`h-7 cursor-pointer rounded-md border px-2 font-mono text-[9.5px] ${
                      newPinned
                        ? "border-sky-300 bg-sky-100/85 text-sky-950"
                        : "border-white/75 bg-white/45 text-sky-900/65"
                    }`}
                  >
                    {newPinned ? "📌 Pinned" : "Pin"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setNewVisibility((v) => (v === "private" ? "public" : "private"))
                    }
                    className={`h-7 cursor-pointer rounded-md border px-2 font-mono text-[9.5px] ${
                      newVisibility === "private"
                        ? "border-sky-900/20 bg-sky-950/10 text-sky-950"
                        : "border-emerald-300/80 bg-emerald-50/85 text-emerald-900"
                    }`}
                  >
                    {newVisibility === "private" ? "🔒 Private" : "🌐 Public"}
                  </button>
                  <button
                    type="submit"
                    className="aero-aqua-btn h-7 cursor-pointer rounded-md px-3 font-mono text-[10px] font-medium text-white"
                  >
                    <span className="relative z-10">+ Save</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* 2-Column Sticky Glass Notes Grid */}
          {filteredMemos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/75 bg-white/22 px-6 py-10 text-center">
              <p className="font-display text-xl text-sky-950">MEMO.TXT is empty</p>
              <p className="mt-1 text-xs font-light text-sky-900/60">
                {isAdmin
                  ? "Type a quick thought above and press ⌘+Enter."
                  : "Owner's desk notepad — no public notes pinned right now."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredMemos.map((memo) => {
                const isEditing = editingId === memo.id;
                return (
                  <div
                    key={memo.id}
                    className={`flex flex-col justify-between rounded-[14px] border p-3.5 transition-all ${
                      memo.pinned
                        ? "border-sky-300/85 bg-gradient-to-b from-white/72 to-sky-50/55 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_22px_-16px_rgba(14,165,233,0.34)]"
                        : "border-white/80 bg-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.92)]"
                    }`}
                  >
                    {isEditing && isAdmin ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Title (optional)"
                          className="w-full rounded-md border border-white/85 bg-white/75 px-2 py-1 text-xs font-medium text-sky-950 outline-none"
                        />
                        <textarea
                          rows={4}
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="w-full rounded-md border border-white/85 bg-white/75 px-2 py-1.5 text-xs leading-relaxed font-light text-sky-950 outline-none"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap gap-1">
                            {MEMO_CATEGORIES.map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setEditCategory(c)}
                                className={`cursor-pointer rounded border px-1.5 py-0.5 font-mono text-[9px] ${
                                  editCategory === c
                                    ? "border-sky-300 bg-sky-100 text-sky-950"
                                    : "border-white/75 bg-white/50 text-sky-900/65"
                                }`}
                              >
                                {MEMO_CATEGORY_LABELS[c]}
                              </button>
                            ))}
                          </div>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="cursor-pointer rounded border border-white/80 bg-white/60 px-2 py-0.5 font-mono text-[9.5px] text-sky-900"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={commitEdit}
                              className="aero-aqua-btn cursor-pointer rounded px-2.5 py-0.5 font-mono text-[9.5px] text-white"
                            >
                              <span className="relative z-10">Save</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="flex items-center justify-between gap-2 font-mono text-[9.5px]">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`rounded border px-1.5 py-0.2 text-[8.5px] ${CAT_BADGE[memo.category]}`}
                              >
                                {MEMO_CATEGORY_LABELS[memo.category]}
                              </span>
                              {memo.pinned && <span className="text-sky-700">📌</span>}
                              {isAdmin && memo.visibility === "private" && <span>🔒</span>}
                            </div>
                            <span className="font-light text-sky-900/48">
                              {formatMemoStamp(memo.updatedAt)}
                            </span>
                          </div>

                          {memo.title && (
                            <h3 className="mt-2 text-[13px] font-medium text-sky-950">
                              {memo.title}
                            </h3>
                          )}
                          {memo.content && (
                            <p className="mt-1 whitespace-pre-wrap text-xs leading-[1.75] font-light text-sky-950/88">
                              {memo.content}
                            </p>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-end gap-1 border-t border-white/60 pt-2 font-mono text-[9.5px]">
                          <button
                            type="button"
                            onClick={() => void handleCopy(memo)}
                            className="cursor-pointer rounded border border-white/75 bg-white/45 px-1.5 py-0.5 text-sky-900/70 hover:bg-white"
                          >
                            {copiedId === memo.id ? "Copied ✓" : "Copy"}
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => archive.togglePin(memo.id)}
                                className="cursor-pointer rounded border border-white/75 bg-white/45 px-1.5 py-0.5 text-sky-900/70 hover:bg-white"
                              >
                                {memo.pinned ? "Unpin" : "Pin"}
                              </button>
                              <button
                                type="button"
                                onClick={() => archive.toggleVisibility(memo.id)}
                                className="cursor-pointer rounded border border-white/75 bg-white/45 px-1.5 py-0.5 text-sky-900/70 hover:bg-white"
                              >
                                {memo.visibility === "private" ? "🔒" : "🌐"}
                              </button>
                              <button
                                type="button"
                                onClick={() => startEdit(memo)}
                                className="cursor-pointer rounded border border-white/75 bg-white/45 px-1.5 py-0.5 text-sky-900/70 hover:bg-white"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => archive.deleteMemo(memo.id)}
                                aria-label="Delete memo"
                                className="cursor-pointer rounded border border-white/75 bg-white/45 px-1.5 py-0.5 text-rose-700 hover:bg-rose-50"
                              >
                                ×
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Unified Bottom OS Status Bar */}
        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-white/55 bg-white/18 px-4 py-2 font-mono text-[10px] font-light text-sky-900/62 sm:px-5">
          <span>
            MEMO.TXT · {filteredMemos.length} {filteredMemos.length === 1 ? "note" : "notes"}
          </span>
          <span>{isAdmin ? "OWNER MODE · DESKTOP NOTEPAD" : "READ-ONLY NOTEPAD"}</span>
        </footer>
      </div>
    </div>
  );
}
