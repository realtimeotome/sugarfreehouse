"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DIARY_KIND_LABELS,
  DIARY_KINDS,
  DIARY_MOODS,
  formatDiaryDate,
  getDiaryMonthKey,
  PRESET_DIARY_TAGS,
  type DiaryEntry,
  type DiaryKind,
  type DiaryMood,
  type DiaryVisibility,
} from "@/data/diary";
import type { DiaryArchiveController, DiaryDraftInput } from "@/hooks/useDiaryArchive";
import {
  ACCEPTED_IMAGE_INPUT,
  compressAspectImage,
  getSafeImageSrc,
  validateImageUrlInput,
} from "@/lib/archiveImage";

interface DiaryArchiveModalProps {
  archive: DiaryArchiveController;
  isAdmin: boolean;
  onClose: () => void;
}

interface DiaryFormDraft {
  date: string;
  title: string;
  kind: DiaryKind;
  mood: DiaryMood | null;
  body: string;
  photoUrl: string;
  tags: string[];
  visibility: DiaryVisibility;
  isFavorite: boolean;
}

const KIND_STYLE: Record<DiaryKind, string> = {
  diary: "border-sky-200/85 bg-sky-50/80 text-sky-900",
  dream: "border-indigo-200/85 bg-indigo-50/80 text-indigo-900",
  thought: "border-emerald-200/85 bg-emerald-50/80 text-emerald-900",
};

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function createEmptyDraft(defaultKind: DiaryKind = "diary"): DiaryFormDraft {
  return {
    date: getTodayIso(),
    title: "",
    kind: defaultKind,
    mood: "calm",
    body: "",
    photoUrl: "",
    tags: [],
    visibility: "private", // Always private by default for personal night notes
    isFavorite: false,
  };
}

function createDraftFromEntry(entry: DiaryEntry): DiaryFormDraft {
  return {
    date: entry.date || getTodayIso(),
    title: entry.title,
    kind: entry.kind,
    mood: entry.mood,
    body: entry.body,
    photoUrl: entry.photoUrl ?? "",
    tags: [...entry.tags],
    visibility: entry.visibility,
    isFavorite: entry.isFavorite,
  };
}

export function DiaryArchiveModal({ archive, isAdmin, onClose }: DiaryArchiveModalProps) {
  const [selectedKind, setSelectedKind] = useState<DiaryKind | "all">("all");
  const [selectedMood, setSelectedMood] = useState<DiaryMood | "all">("all");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | DiaryVisibility>("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Privacy-filtered base entries
  const visibleEntries = useMemo(
    () => (isAdmin ? archive.entries : archive.entries.filter((e) => e.visibility === "public")),
    [archive.entries, isAdmin],
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...visibleEntries]
      .filter((e) => {
        if (selectedKind !== "all" && e.kind !== selectedKind) return false;
        if (selectedMood !== "all" && e.mood !== selectedMood) return false;
        if (isAdmin && visibilityFilter !== "all" && e.visibility !== visibilityFilter) return false;
        if (favoritesOnly && !e.isFavorite) return false;
        if (q) {
          const hay = `${e.title} ${e.body} ${e.tags.join(" ")} ${e.date}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.createdAt - a.createdAt);
  }, [
    visibleEntries,
    selectedKind,
    selectedMood,
    isAdmin,
    visibilityFilter,
    favoritesOnly,
    searchQuery,
  ]);

  // Group filtered entries by YYYY.MM
  const groupedByMonth = useMemo(() => {
    const groups: { month: string; items: DiaryEntry[] }[] = [];
    const map = new Map<string, DiaryEntry[]>();
    for (const item of filteredEntries) {
      const m = getDiaryMonthKey(item.date);
      const list = map.get(m);
      if (list) list.push(item);
      else {
        const next = [item];
        map.set(m, next);
        groups.push({ month: m, items: next });
      }
    }
    return groups;
  }, [filteredEntries]);

  const [selectedId, setSelectedId] = useState<string | null>(() => filteredEntries[0]?.id ?? null);
  const [isComposing, setIsComposing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DiaryFormDraft>(() => createEmptyDraft());
  const [customTagInput, setCustomTagInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [brokenPhotoUrls, setBrokenPhotoUrls] = useState<Set<string>>(() => new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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
        if (isComposing) {
          setIsComposing(false);
          setEditingId(null);
          return;
        }
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isComposing, handleClose]);

  const activeEntry = useMemo(() => {
    if (filteredEntries.length === 0) return null;
    return filteredEntries.find((e) => e.id === selectedId) ?? filteredEntries[0];
  }, [filteredEntries, selectedId]);

  const formSelectableTags = useMemo(() => {
    const set = new Set<string>(PRESET_DIARY_TAGS);
    for (const t of archive.savedCustomTags) set.add(t);
    for (const e of archive.entries) {
      for (const t of e.tags) set.add(t.toLowerCase());
    }
    return Array.from(set);
  }, [archive.entries, archive.savedCustomTags]);

  const openNewForm = () => {
    if (!isAdmin) return;
    setEditingId(null);
    setDraft(createEmptyDraft(selectedKind === "all" ? "diary" : selectedKind));
    setFormError(null);
    setPhotoError(null);
    setCustomTagInput("");
    setIsComposing(true);
  };

  const openEditForm = (entry: DiaryEntry) => {
    if (!isAdmin) return;
    setEditingId(entry.id);
    setDraft(createDraftFromEntry(entry));
    setFormError(null);
    setPhotoError(null);
    setCustomTagInput("");
    setIsComposing(true);
  };

  const handlePhotoFile = async (file: File | null) => {
    if (!file) return;
    setPhotoError(null);
    setPhotoBusy(true);
    try {
      const dataUrl = await compressAspectImage(file, undefined, {
        folder: "diary",
        visibility: draft.visibility,
      });
      setDraft((p) => ({ ...p, photoUrl: dataUrl }));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Could not process image.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleAddCustomTag = () => {
    const added = archive.addCustomTag(customTagInput);
    if (!added) return;
    setDraft((p) => (p.tags.includes(added) ? p : { ...p, tags: [...p.tags, added] }));
    setCustomTagInput("");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanBody = draft.body.trim();
    if (!cleanBody) {
      setFormError("Please write a short entry before saving.");
      return;
    }

    let safePhoto: string | undefined;
    if (draft.photoUrl.trim()) {
      const check = validateImageUrlInput(draft.photoUrl);
      if (!check.ok) {
        setPhotoError(check.error);
        return;
      }
      safePhoto = check.value || undefined;
    }

    const payload: DiaryDraftInput = {
      date: draft.date || getTodayIso(),
      title: draft.title.trim() || formatDiaryDate(draft.date || getTodayIso()),
      kind: draft.kind,
      mood: draft.mood,
      body: cleanBody,
      photoUrl: safePhoto,
      tags: Array.from(new Set(draft.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))),
      visibility: draft.visibility,
      isFavorite: draft.isFavorite,
    };

    if (editingId) {
      archive.updateEntry(editingId, payload);
      setSelectedId(editingId);
    } else {
      const created = archive.addEntry(payload);
      setSelectedId(created.id);
    }
    setIsComposing(false);
    setEditingId(null);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-sky-50/32 p-2.5 backdrop-blur-[10px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Night Notes Diary Archive"
    >
      {/* Unified Aero Glass 2F Bedroom Window with Subtle Twilight Shimmer */}
      <div
        className={`aero-window relative flex h-[90dvh] max-h-[840px] w-full max-w-[1040px] flex-col overflow-hidden rounded-2xl ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ultra-Soft Twilight Mist Accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_88%_12%,rgba(165,180,252,0.16),transparent_42%),radial-gradient(circle_at_12%_88%,rgba(186,230,253,0.18),transparent_45%)]"
        />

        {/* === 1. UNIFIED WINDOW TITLE BAR === */}
        <header className="aero-window-header relative z-10 flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {/* Frosted Crescent Moon Emblem */}
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/90 bg-gradient-to-br from-white/90 via-indigo-100/75 to-sky-200/75 shadow-[0_2px_10px_rgba(99,102,241,0.16),inset_0_1px_1px_rgba(255,255,255,1)]">
              <svg
                viewBox="0 0 18 18"
                fill="none"
                className="h-4 w-4 text-sky-950/80"
                aria-hidden="true"
              >
                <path
                  d="M12.8 11.4A5.4 5.4 0 0 1 6.6 5.2a5.4 5.4 0 1 0 6.2 6.2Z"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-xl leading-none font-normal tracking-wide text-sky-950 sm:text-2xl">
                  Night Notes
                </h2>
                <span className="hidden rounded-md border border-white/70 bg-white/35 px-2 py-0.5 font-mono text-[10px] font-light tracking-wider text-sky-900/70 sm:inline-block">
                  {String(visibleEntries.length).padStart(2, "0")} ENTRIES
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] font-light text-sky-900/58">
                C:\SugarFreeHouse\House\Bedroom.app
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isAdmin && !isComposing && (
              <button
                type="button"
                onClick={openNewForm}
                className="aero-aqua-btn flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium tracking-wide text-white transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <svg viewBox="0 0 16 16" fill="none" className="relative z-10 h-3.5 w-3.5" aria-hidden="true">
                  <path d="M8 3.2V12.8M3.2 8H12.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <span className="relative z-10">Write Entry</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Night Notes"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/75 bg-white/32 text-sky-950/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] transition-all hover:bg-rose-400/85 hover:text-white active:scale-95"
            >
              <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                <path d="M4.25 4.25L11.75 11.75M11.75 4.25L4.25 11.75" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </header>

        {/* === 2. TWO-PANE DIARY READER (Stacks cleanly below lg) === */}
        <div className="aero-scroll relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain lg:grid lg:grid-cols-12 lg:overflow-hidden">
          {/* LEFT PANE (5 cols): Filter Bar + Monthly Entry List */}
          <aside className="flex shrink-0 flex-col border-b border-white/55 bg-white/14 lg:col-span-5 lg:min-h-0 lg:overflow-hidden lg:border-r lg:border-b-0">
            {/* Compact Filter Header */}
            <div className="shrink-0 space-y-2 border-b border-white/55 bg-white/18 px-4 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="inline-flex rounded-lg border border-white/80 bg-white/38 p-0.5 font-mono text-[10px]">
                  <button
                    type="button"
                    onClick={() => setSelectedKind("all")}
                    className={`cursor-pointer rounded-[5px] px-2 py-0.5 ${
                      selectedKind === "all"
                        ? "bg-white/92 font-medium text-sky-950 shadow-xs"
                        : "font-light text-sky-900/65 hover:text-sky-950"
                    }`}
                  >
                    All
                  </button>
                  {DIARY_KINDS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setSelectedKind(k)}
                      className={`cursor-pointer rounded-[5px] px-2 py-0.5 ${
                        selectedKind === k
                          ? "bg-white/92 font-medium text-sky-950 shadow-xs"
                          : "font-light text-sky-900/65 hover:text-sky-950"
                      }`}
                    >
                      {DIARY_KIND_LABELS[k]}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setFavoritesOnly((p) => !p)}
                    className={`cursor-pointer rounded-md border px-2 py-0.5 text-[11px] ${
                      favoritesOnly
                        ? "border-amber-300 bg-amber-50/85 text-amber-800"
                        : "border-white/75 bg-white/35 text-sky-900/70 hover:bg-white/60"
                    }`}
                  >
                    {favoritesOnly ? "★" : "☆"}
                  </button>
                  {isAdmin && (
                    <div className="inline-flex rounded-md border border-white/75 bg-white/35 p-0.5 font-mono text-[9px]">
                      {(["all", "public", "private"] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setVisibilityFilter(v)}
                          className={`cursor-pointer rounded-[4px] px-1.5 py-0.5 capitalize ${
                            visibilityFilter === v
                              ? "bg-white/90 text-sky-950"
                              : "text-sky-900/60"
                          }`}
                        >
                          {v === "all" ? "All" : v === "public" ? "Pub" : "Priv"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search entries, dreams, tags..."
                  className="h-7 min-w-[140px] flex-1 rounded-lg border border-white/75 bg-white/45 px-2.5 text-xs font-light text-sky-950 placeholder:text-sky-900/45 outline-none focus:border-sky-300/90 focus:bg-white/75"
                />
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedMood("all")}
                    className={`cursor-pointer rounded-md border px-1.5 py-0.5 font-mono text-[9px] ${
                      selectedMood === "all"
                        ? "border-sky-300 bg-white/90 text-sky-950"
                        : "border-white/65 bg-white/30 text-sky-900/60"
                    }`}
                  >
                    All
                  </button>
                  {DIARY_MOODS.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() =>
                        setSelectedMood((prev) => (prev === m.value ? "all" : m.value))
                      }
                      title={m.label}
                      className={`cursor-pointer rounded-md border px-1.5 py-0.5 text-[10px] ${
                        selectedMood === m.value
                          ? "border-sky-300 bg-sky-100/85 text-sky-950"
                          : "border-white/65 bg-white/30 text-sky-900/65 hover:bg-white/60"
                      }`}
                    >
                      {m.symbol}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Monthly Grouped Scrollable List */}
            <div className="aero-scroll max-h-[260px] space-y-3 overflow-y-auto overscroll-contain p-3 lg:max-h-none lg:min-h-0 lg:flex-1">
              {groupedByMonth.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/75 bg-white/22 px-4 py-8 text-center">
                  <p className="font-display text-lg text-sky-950">Quiet night</p>
                  <p className="mt-1 text-xs font-light text-sky-900/60">
                    No matching diary or dream entries.
                  </p>
                </div>
              ) : (
                groupedByMonth.map((group) => (
                  <div key={group.month} className="space-y-1.5">
                    <p className="px-1 font-mono text-[9.5px] font-medium tracking-widest text-sky-900/55">
                      {group.month}
                    </p>
                    {group.items.map((entry) => {
                      const active = !isComposing && activeEntry?.id === entry.id;
                      const moodObj = DIARY_MOODS.find((m) => m.value === entry.mood);
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setIsComposing(false);
                            setEditingId(null);
                            setConfirmDeleteId(null);
                            setSelectedId(entry.id);
                          }}
                          className={`w-full cursor-pointer rounded-[12px] border p-3 text-left transition-all ${
                            active
                              ? "border-sky-300/90 bg-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_8px_18px_-12px_rgba(14,165,233,0.35)]"
                              : "border-white/70 bg-white/30 hover:border-white hover:bg-white/52"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] text-sky-900/60">
                            <div className="flex items-center gap-1.5">
                              <span>{entry.date.replace(/-/g, ".")}</span>
                              <span
                                className={`rounded border px-1.5 py-0.2 text-[8.5px] ${KIND_STYLE[entry.kind]}`}
                              >
                                {DIARY_KIND_LABELS[entry.kind]}
                              </span>
                              {moodObj && <span title={moodObj.label}>{moodObj.symbol}</span>}
                            </div>
                            <div className="flex items-center gap-1">
                              {isAdmin && entry.visibility === "private" && <span>🔒</span>}
                              {entry.isFavorite && <span className="text-amber-500">★</span>}
                            </div>
                          </div>
                          <p className="mt-1 truncate text-[13px] font-medium text-sky-950">
                            {entry.title}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-[11px] font-light text-sky-900/65">
                            {entry.body}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </aside>

          {/* RIGHT PANE (7 cols): Journal Reading Sheet OR Inline Compose/Edit Paper */}
          <section className="aero-scroll flex shrink-0 flex-col p-4 sm:p-6 lg:col-span-7 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain">
            {isComposing && isAdmin ? (
              <form onSubmit={handleSave} className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/65 pb-2.5">
                  <div>
                    <p className="font-mono text-[9.5px] tracking-widest text-sky-800/70 uppercase">
                      {editingId ? "Edit Night Note" : "New Night Note · Private by Default"}
                    </p>
                    <h3 className="font-display text-2xl font-normal text-sky-950">
                      {editingId ? "Revise Entry" : "Write in Journal"}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsComposing(false);
                      setEditingId(null);
                    }}
                    className="cursor-pointer rounded-lg border border-white/80 bg-white/50 px-3 py-1 text-xs font-light text-sky-950 hover:bg-white/80"
                  >
                    Cancel
                  </button>
                </div>

                <div className="space-y-3.5 rounded-[16px] border border-white/85 bg-white/48 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] sm:p-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="diary-date"
                        className="mb-1 block font-mono text-[9.5px] text-sky-900/60 uppercase"
                      >
                        Date
                      </label>
                      <input
                        id="diary-date"
                        type="date"
                        value={draft.date}
                        onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                        className="h-9 w-full rounded-lg border border-white/85 bg-white/70 px-2.5 font-mono text-xs text-sky-950 outline-none"
                      />
                    </div>

                    <div>
                      <span className="mb-1 block font-mono text-[9.5px] text-sky-900/60 uppercase">
                        Type
                      </span>
                      <div className="inline-flex h-9 w-full rounded-lg border border-white/85 bg-white/55 p-0.5 font-mono text-[10px]">
                        {DIARY_KINDS.map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setDraft((p) => ({ ...p, kind: k }))}
                            className={`flex-1 cursor-pointer rounded-[5px] ${
                              draft.kind === k
                                ? "bg-white/95 font-medium text-sky-950 shadow-xs"
                                : "text-sky-900/65"
                            }`}
                          >
                            {DIARY_KIND_LABELS[k]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="mb-1 block font-mono text-[9.5px] text-sky-900/60 uppercase">
                        Visibility
                      </span>
                      <div className="inline-flex h-9 w-full rounded-lg border border-white/85 bg-white/55 p-0.5 font-mono text-[10px]">
                        <button
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, visibility: "private" }))}
                          className={`flex-1 cursor-pointer rounded-[5px] ${
                            draft.visibility === "private"
                              ? "bg-sky-900/90 text-white"
                              : "text-sky-900/65"
                          }`}
                        >
                          🔒 Private
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, visibility: "public" }))}
                          className={`flex-1 cursor-pointer rounded-[5px] ${
                            draft.visibility === "public"
                              ? "bg-emerald-500/85 text-white"
                              : "text-sky-900/65"
                          }`}
                        >
                          🌐 Public
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="diary-title"
                      className="mb-1 block font-mono text-[9.5px] text-sky-900/60 uppercase"
                    >
                      Title (Optional)
                    </label>
                    <input
                      id="diary-title"
                      type="text"
                      value={draft.title}
                      onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                      placeholder="e.g. Glasshouse at 01:40 AM"
                      className="h-9 w-full rounded-lg border border-white/85 bg-white/70 px-3 text-xs font-light text-sky-950 outline-none focus:border-sky-300"
                    />
                  </div>

                  <div>
                    <span className="mb-1 block font-mono text-[9.5px] text-sky-900/60 uppercase">
                      Night Mood
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {DIARY_MOODS.map((m) => {
                        const active = draft.mood === m.value;
                        return (
                          <button
                            key={m.value}
                            type="button"
                            onClick={() =>
                              setDraft((p) => ({ ...p, mood: active ? null : m.value }))
                            }
                            className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[10px] ${
                              active
                                ? "border-sky-300 bg-sky-100/85 text-sky-950"
                                : "border-white/75 bg-white/45 text-sky-900/65 hover:bg-white/70"
                            }`}
                          >
                            {m.symbol} {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between font-mono text-[9.5px] text-sky-900/60 uppercase">
                      <label htmlFor="diary-body">Journal *</label>
                      <span>{draft.body.length} chars</span>
                    </div>
                    <textarea
                      id="diary-body"
                      rows={8}
                      value={draft.body}
                      onChange={(e) => setDraft((p) => ({ ...p, body: e.target.value }))}
                      placeholder="Write your day, midnight thought, or dream fragment..."
                      className="w-full rounded-xl border border-white/85 bg-white/70 px-3.5 py-3 text-[13px] leading-[1.85] font-light text-sky-950 outline-none focus:border-sky-300"
                    />
                  </div>

                  {/* Optional Photo */}
                  <div>
                    <span className="mb-1 block font-mono text-[9.5px] text-sky-900/60 uppercase">
                      Photo (Optional · Aspect Preserved)
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-white/85 bg-white/65 px-3 font-mono text-[10px] text-sky-950 hover:bg-white">
                        <span>{photoBusy ? "Processing..." : "Attach Photo"}</span>
                        <input
                          type="file"
                          accept={ACCEPTED_IMAGE_INPUT}
                          onChange={(e) => {
                            void handlePhotoFile(e.target.files?.[0] ?? null);
                            e.target.value = "";
                          }}
                          className="sr-only"
                        />
                      </label>
                      {draft.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, photoUrl: "" }))}
                          className="h-8 cursor-pointer rounded-lg border border-white/80 bg-white/50 px-2.5 font-mono text-[10px] text-rose-700"
                        >
                          Remove Photo
                        </button>
                      )}
                    </div>
                    {photoError && (
                      <p className="mt-1 text-[11px] text-rose-700">{photoError}</p>
                    )}
                  </div>

                  {/* Tags */}
                  <div>
                    <span className="mb-1 block font-mono text-[9.5px] text-sky-900/60 uppercase">
                      Tags
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {formSelectableTags.map((tag) => {
                        const active = draft.tags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              setDraft((p) => ({
                                ...p,
                                tags: active ? p.tags.filter((t) => t !== tag) : [...p.tags, tag],
                              }))
                            }
                            className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[9.5px] ${
                              active
                                ? "border-sky-300 bg-sky-100/80 text-sky-950"
                                : "border-white/70 bg-white/40 text-sky-900/65"
                            }`}
                          >
                            #{tag}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={customTagInput}
                        onChange={(e) => setCustomTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddCustomTag();
                          }
                        }}
                        placeholder="Add tag..."
                        className="h-7 w-36 rounded-lg border border-white/80 bg-white/60 px-2 text-xs font-light text-sky-950 outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomTag}
                        className="h-7 cursor-pointer rounded-lg border border-white/80 bg-white/65 px-2.5 font-mono text-[9.5px] text-sky-950"
                      >
                        + Tag
                      </button>
                      <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-xs text-sky-950">
                        <input
                          type="checkbox"
                          checked={draft.isFavorite}
                          onChange={(e) =>
                            setDraft((p) => ({ ...p, isFavorite: e.target.checked }))
                          }
                        />
                        <span>★ Favorite</span>
                      </label>
                    </div>
                  </div>

                  {formError && (
                    <p className="rounded-lg border border-rose-200 bg-rose-50/80 px-3 py-1.5 text-xs text-rose-700">
                      {formError}
                    </p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="aero-aqua-btn h-9 cursor-pointer rounded-lg px-5 text-xs font-medium text-white"
                    >
                      <span className="relative z-10">
                        {editingId ? "Save Changes" : "Save Entry"}
                      </span>
                    </button>
                  </div>
                </div>
              </form>
            ) : activeEntry ? (
              /* Serene Bedroom Diary Reading Sheet */
              <article className="flex flex-1 flex-col rounded-[16px] border border-white/85 bg-white/46 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.96)] sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-900/12 pb-3">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-sky-900/65">
                    <span className="font-medium text-sky-950">
                      {formatDiaryDate(activeEntry.date)}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[9.5px] ${KIND_STYLE[activeEntry.kind]}`}
                    >
                      {DIARY_KIND_LABELS[activeEntry.kind]}
                    </span>
                    {activeEntry.mood && (
                      <span className="rounded-md border border-white/85 bg-white/70 px-2 py-0.5 text-sky-900">
                        {DIARY_MOODS.find((m) => m.value === activeEntry.mood)?.symbol}{" "}
                        {DIARY_MOODS.find((m) => m.value === activeEntry.mood)?.label}
                      </span>
                    )}
                  </div>

                  {isAdmin && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => archive.toggleVisibility(activeEntry.id)}
                        className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[9.5px] ${
                          activeEntry.visibility === "private"
                            ? "border-sky-900/20 bg-sky-950/10 text-sky-950"
                            : "border-emerald-300/80 bg-emerald-50/85 text-emerald-900"
                        }`}
                      >
                        {activeEntry.visibility === "private" ? "🔒 Private" : "🌐 Public"}
                      </button>
                      <button
                        type="button"
                        onClick={() => archive.toggleFavorite(activeEntry.id)}
                        className={`cursor-pointer rounded-md border px-2 py-0.5 text-xs ${
                          activeEntry.isFavorite
                            ? "border-amber-300 bg-amber-50/85 text-amber-700"
                            : "border-white/80 bg-white/55 text-sky-900/65"
                        }`}
                      >
                        {activeEntry.isFavorite ? "★" : "☆"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(activeEntry)}
                        className="cursor-pointer rounded-md border border-white/80 bg-white/55 px-2 py-0.5 font-mono text-[10px] text-sky-950 hover:bg-white"
                      >
                        Edit
                      </button>
                      {confirmDeleteId === activeEntry.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            archive.deleteEntry(activeEntry.id);
                            setConfirmDeleteId(null);
                          }}
                          className="cursor-pointer rounded-md bg-rose-500 px-2 py-0.5 font-mono text-[10px] text-white"
                        >
                          Confirm?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(activeEntry.id)}
                          className="cursor-pointer rounded-md border border-white/80 bg-white/45 px-2 py-0.5 font-mono text-[10px] text-rose-700 hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <h3 className="mt-4 font-display text-2xl leading-snug font-normal text-sky-950 sm:text-3xl">
                  {activeEntry.title}
                </h3>

                {/* Optional Attached Photo */}
                {(() => {
                  const safePhoto =
                    activeEntry.photoUrl && !brokenPhotoUrls.has(activeEntry.photoUrl)
                      ? getSafeImageSrc(activeEntry.photoUrl)
                      : null;
                  if (!safePhoto) return null;
                  return (
                    <div className="mt-4 flex max-h-64 w-full items-center justify-center overflow-hidden rounded-xl border border-white/85 bg-white/65 p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={safePhoto}
                        alt={activeEntry.title}
                        onError={() =>
                          setBrokenPhotoUrls((p) => new Set(p).add(activeEntry.photoUrl ?? ""))
                        }
                        className="max-h-60 w-auto max-w-full rounded-lg object-contain"
                      />
                    </div>
                  );
                })()}

                <div className="mt-4 flex-1 whitespace-pre-wrap text-[13.5px] leading-[1.95] font-light text-sky-950/92">
                  {activeEntry.body}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-sky-900/12 pt-3 font-mono text-[10px] text-sky-900/60">
                  <div className="flex flex-wrap gap-1.5">
                    {activeEntry.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-white/80 bg-white/60 px-2 py-0.5 text-sky-900/75"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                  <span>{activeEntry.body.length} chars</span>
                </div>
              </article>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-white/75 bg-white/22 p-8 text-center">
                <p className="font-display text-2xl text-sky-950">No public night notes yet</p>
                <p className="mt-1.5 text-xs font-light text-sky-900/65">
                  Personal entries stay tucked safely inside the bedroom drawer.
                </p>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={openNewForm}
                    className="aero-aqua-btn mt-4 cursor-pointer rounded-lg px-4 py-1.5 text-xs font-medium text-white"
                  >
                    <span className="relative z-10">+ Write First Entry</span>
                  </button>
                )}
              </div>
            )}
          </section>
        </div>

        {/* === 3. UNIFIED BOTTOM OS STATUS BAR === */}
        <footer className="relative z-10 flex shrink-0 items-center justify-between gap-2 border-t border-white/55 bg-white/18 px-4 py-2 font-mono text-[10px] font-light text-sky-900/62 sm:px-5">
          <span>
            Night Notes · {filteredEntries.length} {filteredEntries.length === 1 ? "entry" : "entries"}
          </span>
          <span>{isAdmin ? "OWNER MODE · 2F BEDROOM" : "READ-ONLY NIGHT NOTES"}</span>
        </footer>
      </div>
    </div>
  );
}
