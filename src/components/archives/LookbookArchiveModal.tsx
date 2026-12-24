"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  formatLookbookDate,
  LOOKBOOK_SEASON_LABELS,
  LOOKBOOK_SEASONS,
  PRESET_LOOKBOOK_TAGS,
  type LookbookEntry,
  type LookbookSeason,
  type LookbookSortBy,
  type LookbookVisibility,
} from "@/data/lookbook";
import type { LookbookArchiveController, LookbookDraftInput } from "@/hooks/useLookbookArchive";
import { useRibbonSingleLine } from "@/hooks/useRibbonSingleLine";
import {
  ACCEPTED_IMAGE_INPUT,
  compressAspectImage,
  getSafeArtworkSrc,
  validateArtworkMediaUrl,
} from "@/lib/archiveImage";

interface LookbookArchiveModalProps {
  archive: LookbookArchiveController;
  isAdmin: boolean;
  onClose: () => void;
}

type ModalViewMode =
  | { kind: "browse" }
  | { kind: "detail"; entryId: string }
  | { kind: "form"; editingId: string | null };

type BrowseDisplayMode = "masonry" | "gallery";

interface FormDraft {
  title: string;
  season: LookbookSeason;
  photoUrl: string;
  wearingText: string;
  note: string;
  tags: string[];
  visibility: LookbookVisibility;
  date: string;
  isFavorite: boolean;
}

const SORT_OPTIONS: { value: LookbookSortBy; shortLabel: string; fullLabel: string }[] = [
  { value: "date-desc", shortLabel: "Newest", fullLabel: "Order: Newest first" },
  { value: "date-asc", shortLabel: "Oldest", fullLabel: "Order: Oldest first" },
];

const SEASON_PILL_STYLE: Record<LookbookSeason, string> = {
  spring: "border-emerald-200/90 bg-emerald-50/80 text-emerald-900",
  summer: "border-sky-200/90 bg-sky-50/85 text-sky-900",
  fall: "border-amber-200/90 bg-amber-50/80 text-amber-900",
  winter: "border-indigo-200/90 bg-indigo-50/80 text-indigo-900",
};

const COLLAPSED_TAG_LIMIT = 5;

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function createEmptyDraft(): FormDraft {
  return {
    title: "",
    season: "spring",
    photoUrl: "",
    wearingText: "",
    note: "",
    tags: [],
    visibility: "private", // Safe default for mirror/OOTD photos; switchable to Public anytime
    date: getTodayIso(),
    isFavorite: false,
  };
}

function createDraftFromEntry(entry: LookbookEntry): FormDraft {
  return {
    title: entry.title,
    season: entry.season,
    photoUrl: entry.photoUrl,
    wearingText: entry.wearing.join("\n"),
    note: entry.note,
    tags: [...entry.tags],
    visibility: entry.visibility,
    date: entry.date || getTodayIso(),
    isFavorite: entry.isFavorite,
  };
}

export function LookbookArchiveModal({ archive, isAdmin, onClose }: LookbookArchiveModalProps) {
  const [browseDisplay, setBrowseDisplay] = useState<BrowseDisplayMode>("masonry");
  const [selectedSeason, setSelectedSeason] = useState<LookbookSeason | "all">("all");
  const [selectedTag, setSelectedTag] = useState<string | "all">("all");
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | LookbookVisibility>("all");
  const [sortBy, setSortBy] = useState<LookbookSortBy>("date-desc");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<ModalViewMode>({ kind: "browse" });
  const [focusZoom, setFocusZoom] = useState(false);

  // Compose / Edit Form State (Admin only)
  const [draft, setDraft] = useState<FormDraft>(() => createEmptyDraft());
  const [customTagInput, setCustomTagInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [brokenUrls, setBrokenUrls] = useState<Set<string>>(() => new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);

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

  // Privacy-filtered base looks
  const visibleEntries = useMemo(
    () => (isAdmin ? archive.entries : archive.entries.filter((e) => e.visibility === "public")),
    [archive.entries, isAdmin],
  );

  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of visibleEntries) {
      for (const t of e.tags) {
        const clean = t.trim().toLowerCase();
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  }, [visibleEntries]);

  const formSelectableTags = useMemo(() => {
    const set = new Set<string>(PRESET_LOOKBOOK_TAGS);
    for (const t of archive.savedCustomTags) set.add(t);
    for (const e of archive.entries) {
      for (const t of e.tags) set.add(t.toLowerCase());
    }
    return Array.from(set);
  }, [archive.entries, archive.savedCustomTags]);

  const effectiveTag =
    selectedTag === "all" || availableTags.includes(selectedTag) ? selectedTag : "all";

  const visibleTags = useMemo(() => {
    if (tagsExpanded || availableTags.length <= COLLAPSED_TAG_LIMIT) return availableTags;
    const head = availableTags.slice(0, COLLAPSED_TAG_LIMIT);
    if (effectiveTag !== "all" && !head.includes(effectiveTag)) {
      return [...head.slice(0, COLLAPSED_TAG_LIMIT - 1), effectiveTag];
    }
    return head;
  }, [availableTags, tagsExpanded, effectiveTag]);

  const hiddenTagCount = Math.max(0, availableTags.length - visibleTags.length);

  const {
    ribbonRef,
    yearGroupRef: seasonGroupRef,
    tagGroupRef,
    isSingleLine,
  } = useRibbonSingleLine(
    `${viewMode.kind}|${selectedSeason}|${visibleTags.join(",")}|${tagsExpanded}`,
  );
  const alignTagsLeft = !isSingleLine;

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = visibleEntries.filter((e) => {
      if (selectedSeason !== "all" && e.season !== selectedSeason) return false;
      if (isAdmin && visibilityFilter !== "all" && e.visibility !== visibilityFilter) return false;
      if (favoritesOnly && !e.isFavorite) return false;
      if (effectiveTag !== "all" && !e.tags.some((t) => t.toLowerCase() === effectiveTag)) {
        return false;
      }
      if (q) {
        const hay =
          `${e.title} ${e.wearing.join(" ")} ${e.note} ${e.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "date-desc") {
        return (b.date || "").localeCompare(a.date || "") || b.createdAt - a.createdAt;
      }
      return (a.date || "").localeCompare(b.date || "") || a.createdAt - b.createdAt;
    });
    return sorted;
  }, [
    visibleEntries,
    selectedSeason,
    isAdmin,
    visibilityFilter,
    favoritesOnly,
    effectiveTag,
    searchQuery,
    sortBy,
  ]);

  const activeDetailIndex = useMemo(() => {
    if (viewMode.kind !== "detail") return -1;
    return filteredEntries.findIndex((e) => e.id === viewMode.entryId);
  }, [filteredEntries, viewMode]);

  const activeDetailEntry = useMemo(() => {
    if (viewMode.kind !== "detail") return null;
    return visibleEntries.find((e) => e.id === viewMode.entryId) ?? null;
  }, [visibleEntries, viewMode]);

  const navigateDetail = useCallback(
    (delta: number) => {
      if (filteredEntries.length === 0 || activeDetailIndex === -1) return;
      const nextIdx = (activeDetailIndex + delta + filteredEntries.length) % filteredEntries.length;
      setConfirmDeleteId(null);
      setViewMode({ kind: "detail", entryId: filteredEntries[nextIdx].id });
    },
    [filteredEntries, activeDetailIndex],
  );

  // Keyboard shortcuts: Escape + Left/Right lookbook stepping
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (sortMenuOpen) {
          setSortMenuOpen(false);
          return;
        }
        if (focusZoom) {
          setFocusZoom(false);
          return;
        }
        if (viewMode.kind !== "browse") {
          setViewMode({ kind: "browse" });
          setConfirmDeleteId(null);
          return;
        }
        handleClose();
      } else if (viewMode.kind === "detail" && e.key === "ArrowLeft") {
        e.preventDefault();
        navigateDetail(-1);
      } else if (viewMode.kind === "detail" && e.key === "ArrowRight") {
        e.preventDefault();
        navigateDetail(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode.kind, sortMenuOpen, focusZoom, handleClose, navigateDetail]);

  useEffect(() => {
    if (!sortMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [sortMenuOpen]);

  const handlePhotoFile = useCallback(async (file: File | null) => {
    if (!file) return;
    setPhotoError(null);
    setPhotoBusy(true);
    try {
      const dataUrl = await compressAspectImage(file, 1080, {
        folder: "lookbook",
        visibility: draft.visibility,
      });
      setDraft((prev) => ({
        ...prev,
        photoUrl: dataUrl,
        title:
          prev.title.trim() ||
          file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim(),
      }));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Could not process photo file.");
    } finally {
      setPhotoBusy(false);
    }
  }, [draft.visibility]);

  // Clipboard paste (Cmd+V / Ctrl+V) inside form mode
  useEffect(() => {
    if (viewMode.kind !== "form" || !isAdmin) return;
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void handlePhotoFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [viewMode.kind, isAdmin, handlePhotoFile]);

  const openDetail = (entryId: string) => {
    setConfirmDeleteId(null);
    setFocusZoom(false);
    setViewMode({ kind: "detail", entryId });
  };

  const openNewForm = () => {
    if (!isAdmin) return;
    setDraft(createEmptyDraft());
    setFormError(null);
    setPhotoError(null);
    setCustomTagInput("");
    setViewMode({ kind: "form", editingId: null });
  };

  const openEditForm = (entry: LookbookEntry) => {
    if (!isAdmin) return;
    setDraft(createDraftFromEntry(entry));
    setFormError(null);
    setPhotoError(null);
    setCustomTagInput("");
    setViewMode({ kind: "form", editingId: entry.id });
  };

  const handleAddCustomTag = () => {
    const added = archive.addCustomTag(customTagInput);
    if (!added) return;
    setDraft((prev) =>
      prev.tags.includes(added) ? prev : { ...prev, tags: [...prev.tags, added] },
    );
    setCustomTagInput("");
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    const cleanTitle = draft.title.trim();
    if (!cleanTitle) {
      setFormError("Please enter a look title.");
      return;
    }

    const photoCheck = validateArtworkMediaUrl(draft.photoUrl);
    if (!photoCheck.ok || !photoCheck.value) {
      setPhotoError(
        !photoCheck.ok ? photoCheck.error : "Please upload a photo or paste a valid image URL.",
      );
      return;
    }

    const wearing = draft.wearingText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const payload: LookbookDraftInput = {
      title: cleanTitle,
      season: draft.season,
      photoUrl: photoCheck.value,
      wearing,
      note: draft.note.trim(),
      tags: Array.from(new Set(draft.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))),
      visibility: draft.visibility,
      date: draft.date || getTodayIso(),
      isFavorite: draft.isFavorite,
    };

    if (viewMode.kind === "form" && viewMode.editingId) {
      archive.updateEntry(viewMode.editingId, payload);
      setViewMode({ kind: "detail", entryId: viewMode.editingId });
    } else {
      const created = archive.addEntry(payload);
      setViewMode({ kind: "detail", entryId: created.id });
    }
  };

  const handleDeleteEntry = (entryId: string) => {
    if (!isAdmin) return;
    archive.deleteEntry(entryId);
    setConfirmDeleteId(null);
    setViewMode({ kind: "browse" });
  };

  const activeSortOption = SORT_OPTIONS.find((opt) => opt.value === sortBy) ?? SORT_OPTIONS[0];
  const formPreviewSrc = draft.photoUrl.trim() ? getSafeArtworkSrc(draft.photoUrl) : null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-sky-50/32 p-2.5 backdrop-blur-[10px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Lookbook Archive"
    >
      <div
        className={`aero-window flex h-[90dvh] max-h-[840px] w-full max-w-[1020px] flex-col overflow-hidden rounded-2xl ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Window Title Bar */}
        <header className="aero-window-header flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {/* Frosted Full-Length Mirror Emblem */}
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/90 bg-gradient-to-br from-white/90 via-cyan-100/70 to-sky-200/75 shadow-[0_2px_10px_rgba(14,165,233,0.18),inset_0_1px_1px_rgba(255,255,255,1)]">
              <svg
                viewBox="0 0 18 18"
                fill="none"
                className="h-4 w-4 text-sky-900/85"
                aria-hidden="true"
              >
                <rect
                  x="5.2"
                  y="2.4"
                  width="7.6"
                  height="13.2"
                  rx="3.8"
                  stroke="currentColor"
                  strokeWidth="1.35"
                />
                <path
                  d="M7.6 6.2L10.4 4.8M7.6 9.5L10.4 8.1"
                  stroke="currentColor"
                  strokeWidth="1.15"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-xl leading-none font-normal tracking-wide text-sky-950 sm:text-2xl">
                  Lookbook
                </h2>
                <span className="hidden rounded-md border border-white/70 bg-white/35 px-2 py-0.5 font-mono text-[10px] font-light tracking-wider text-sky-900/70 sm:inline-block">
                  {String(visibleEntries.length).padStart(2, "0")} LOOKS
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] font-light text-sky-900/58">
                C:\SugarFreeHouse\House\DressMirror.app
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Compact Header View Switcher: Masonry (default) <-> Gallery */}
            {viewMode.kind === "browse" && (
              <div
                role="group"
                aria-label="Display mode"
                className="inline-flex h-8 items-center rounded-lg border border-white/80 bg-white/36 p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
              >
                <button
                  type="button"
                  onClick={() => setBrowseDisplay("masonry")}
                  aria-pressed={browseDisplay === "masonry"}
                  title="Masonry waterfall view"
                  className={`flex h-full cursor-pointer items-center gap-1 rounded-[6px] px-2 font-mono text-[10px] transition-all ${
                    browseDisplay === "masonry"
                      ? "bg-white/90 font-normal text-sky-950 shadow-xs"
                      : "font-light text-sky-900/65 hover:text-sky-950"
                  }`}
                >
                  <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                    <rect x="2.2" y="2.4" width="4.8" height="6.2" rx="1" stroke="currentColor" strokeWidth="1.3" />
                    <rect x="9" y="2.4" width="4.8" height="4" rx="1" stroke="currentColor" strokeWidth="1.3" />
                    <rect x="2.2" y="10.2" width="4.8" height="3.4" rx="1" stroke="currentColor" strokeWidth="1.3" />
                    <rect x="9" y="8" width="4.8" height="5.6" rx="1" stroke="currentColor" strokeWidth="1.3" />
                  </svg>
                  <span className="hidden sm:inline">Masonry</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBrowseDisplay("gallery")}
                  aria-pressed={browseDisplay === "gallery"}
                  title="Editorial gallery view"
                  className={`flex h-full cursor-pointer items-center gap-1 rounded-[6px] px-2 font-mono text-[10px] transition-all ${
                    browseDisplay === "gallery"
                      ? "bg-white/90 font-normal text-sky-950 shadow-xs"
                      : "font-light text-sky-900/65 hover:text-sky-950"
                  }`}
                >
                  <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                    <rect x="2.5" y="2.8" width="4.5" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.3" />
                    <rect x="9" y="2.8" width="4.5" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.3" />
                    <rect x="2.5" y="9" width="4.5" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.3" />
                    <rect x="9" y="9" width="4.5" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.3" />
                  </svg>
                  <span className="hidden sm:inline">Gallery</span>
                </button>
              </div>
            )}

            {/* Admin-Only Action: Log Look */}
            {isAdmin && viewMode.kind !== "form" && (
              <button
                type="button"
                onClick={openNewForm}
                className="aero-aqua-btn flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium tracking-wide text-white transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <svg
                  viewBox="0 0 16 16"
                  fill="none"
                  className="relative z-10 h-3.5 w-3.5"
                  aria-hidden="true"
                >
                  <path
                    d="M8 3.2V12.8M3.2 8H12.8"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="relative z-10">Log Look</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Lookbook"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/75 bg-white/32 text-sky-950/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] transition-all hover:bg-rose-400/85 hover:text-white active:scale-95"
            >
              <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                <path
                  d="M4.25 4.25L11.75 11.75M11.75 4.25L4.25 11.75"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </header>

        {/* === BROWSE MODE === */}
        {viewMode.kind === "browse" && (
          <>
            {/* 2-Row Filter Ribbon */}
            <div className="relative z-20 shrink-0 space-y-2 border-b border-white/55 bg-white/18 px-4 py-2.5 sm:px-5">
              {/* Row 1: Admin Visibility + Favorites + Sort + Search */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {isAdmin ? (
                    <div
                      role="group"
                      aria-label="Visibility filter"
                      className="inline-flex h-8 items-center rounded-lg border border-white/80 bg-white/36 p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
                    >
                      {(["all", "public", "private"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setVisibilityFilter(mode)}
                          className={`h-full cursor-pointer rounded-[6px] px-2.5 font-mono text-[10.5px] transition-all ${
                            visibilityFilter === mode
                              ? "bg-white/90 font-normal text-sky-950 shadow-xs"
                              : "font-light text-sky-900/65 hover:text-sky-950"
                          }`}
                        >
                          {mode === "private" ? "🔒 Private" : mode === "public" ? "Public" : "All Looks"}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="rounded-lg border border-white/75 bg-white/36 px-2.5 py-1 font-mono text-[10.5px] font-light text-sky-900/75">
                      OOTD · Full-Length Mirror Archive
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFavoritesOnly((prev) => !prev)}
                    aria-pressed={favoritesOnly}
                    className={`flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs transition-all ${
                      favoritesOnly
                        ? "border-amber-300/90 bg-amber-50/85 font-medium text-amber-900 shadow-xs"
                        : "border-white/75 bg-white/34 font-light text-sky-900/72 hover:bg-white/55"
                    }`}
                  >
                    <span className={favoritesOnly ? "text-amber-500" : "text-sky-900/45"}>★</span>
                    <span className="hidden sm:inline">Favorites</span>
                  </button>

                  {/* Custom Glass Sort Dropdown */}
                  <div ref={sortMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setSortMenuOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={sortMenuOpen}
                      className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/80 bg-white/40 px-2.5 font-mono text-[11px] font-light text-sky-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all hover:bg-white/62"
                    >
                      <span>{activeSortOption.shortLabel}</span>
                      <span className="text-[9px] text-sky-900/55">▾</span>
                    </button>

                    {sortMenuOpen && (
                      <div
                        role="listbox"
                        className="absolute right-0 z-30 mt-1.5 w-44 overflow-hidden rounded-xl border border-white/90 bg-white/92 p-1 shadow-[0_14px_34px_-10px_rgba(14,116,144,0.34)] backdrop-blur-xl"
                      >
                        {SORT_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            role="option"
                            aria-selected={sortBy === opt.value}
                            onClick={() => {
                              setSortBy(opt.value);
                              setSortMenuOpen(false);
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-mono text-[11px] transition-colors ${
                              sortBy === opt.value
                                ? "bg-sky-100/80 font-normal text-sky-950"
                                : "font-light text-sky-900/75 hover:bg-sky-50/80"
                            }`}
                          >
                            <span>{opt.fullLabel}</span>
                            {sortBy === opt.value && <span className="text-sky-600">✓</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Search Input */}
                  <div className="relative flex h-8 items-center">
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search look, wearing, tag..."
                      className="h-full w-40 rounded-lg border border-white/80 bg-white/48 pr-2.5 pl-7 text-xs font-light text-sky-950 placeholder:text-sky-900/45 focus:border-sky-300 focus:bg-white/75 focus:outline-none sm:w-48"
                    />
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-sky-900/48"
                      aria-hidden="true"
                    >
                      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.4" />
                      <path
                        d="M10.5 10.5L13.5 13.5"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Row 2: Season + Tag Ribbon */}
              <div
                ref={ribbonRef}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5"
              >
                <div ref={seasonGroupRef} className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 font-mono text-[9.5px] font-light tracking-widest text-sky-900/50 uppercase">
                    SEASON
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedSeason("all")}
                    className={`cursor-pointer rounded-md px-2 py-0.5 font-mono text-[10.5px] transition-all ${
                      selectedSeason === "all"
                        ? "border border-white bg-white/85 font-normal text-sky-950 shadow-xs"
                        : "font-light text-sky-900/65 hover:bg-white/45"
                    }`}
                  >
                    All
                  </button>
                  {LOOKBOOK_SEASONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSelectedSeason(s)}
                      className={`cursor-pointer rounded-md px-2 py-0.5 font-mono text-[10.5px] transition-all ${
                        selectedSeason === s
                          ? "border border-white bg-white/85 font-normal text-sky-950 shadow-xs"
                          : "font-light text-sky-900/65 hover:bg-white/45"
                      }`}
                    >
                      {LOOKBOOK_SEASON_LABELS[s]}
                    </button>
                  ))}
                </div>

                {availableTags.length > 0 && (
                  <div
                    ref={tagGroupRef}
                    className={`flex flex-wrap items-center gap-1 ${
                      alignTagsLeft ? "w-full justify-start" : "justify-end"
                    }`}
                  >
                    <span className="mr-1 font-mono text-[9.5px] font-light tracking-widest text-sky-900/50 uppercase">
                      TAG
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedTag("all")}
                      className={`cursor-pointer rounded-md px-2 py-0.5 font-mono text-[10.5px] transition-all ${
                        effectiveTag === "all"
                          ? "border border-white bg-white/85 font-normal text-sky-950 shadow-xs"
                          : "font-light text-sky-900/65 hover:bg-white/45"
                      }`}
                    >
                      All
                    </button>
                    {visibleTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSelectedTag(tag)}
                        className={`cursor-pointer rounded-md px-2 py-0.5 font-mono text-[10.5px] transition-all ${
                          effectiveTag === tag
                            ? "border border-sky-200 bg-sky-100/85 font-normal text-sky-950 shadow-xs"
                            : "font-light text-sky-900/65 hover:bg-white/45"
                        }`}
                      >
                        #{tag}
                      </button>
                    ))}
                    {hiddenTagCount > 0 && !tagsExpanded && (
                      <button
                        type="button"
                        onClick={() => setTagsExpanded(true)}
                        className="cursor-pointer rounded-md px-1.5 py-0.5 font-mono text-[10px] font-light text-sky-700 hover:bg-white/50"
                      >
                        +{hiddenTagCount} more
                      </button>
                    )}
                    {tagsExpanded && availableTags.length > COLLAPSED_TAG_LIMIT && (
                      <button
                        type="button"
                        onClick={() => setTagsExpanded(false)}
                        className="cursor-pointer rounded-md px-1.5 py-0.5 font-mono text-[10px] font-light text-sky-700 hover:bg-white/50"
                      >
                        Less
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Scrollable Lookbook Board */}
            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              {filteredEntries.length === 0 ? (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/75 bg-white/18 px-6 py-10 text-center">
                  <p className="font-display text-2xl font-normal text-sky-950/85">
                    No looks in this mirror yet
                  </p>
                  <p className="mt-1.5 text-xs font-light text-sky-900/65">
                    {isAdmin
                      ? "Upload a mirror photo or styling snap — new entries start Private by default."
                      : "Check back later for newly published looks."}
                  </p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={openNewForm}
                      className="aero-aqua-btn mt-4 cursor-pointer rounded-lg px-4 py-2 text-xs font-medium text-white"
                    >
                      <span className="relative z-10">+ Log First Look</span>
                    </button>
                  )}
                </div>
              ) : browseDisplay === "masonry" ? (
                /* Pure Photo-Only Pinterest Waterfall for Tall Mirror Shots & OOTD */
                <div className="columns-2 gap-3 sm:columns-3 md:columns-4">
                  {filteredEntries.map((entry) => {
                    const safeSrc =
                      !brokenUrls.has(entry.photoUrl) ? getSafeArtworkSrc(entry.photoUrl) : null;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => openDetail(entry.id)}
                        aria-label={entry.title}
                        className="group relative mb-3 block w-full break-inside-avoid cursor-pointer overflow-hidden rounded-[14px] border border-white/85 bg-white/50 text-left shadow-[0_10px_26px_-16px_rgba(14,116,144,0.34)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white hover:shadow-[0_16px_32px_-14px_rgba(14,165,233,0.4)] active:scale-[0.99]"
                      >
                        {safeSrc ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={safeSrc}
                            alt={entry.title}
                            onError={() =>
                              setBrokenUrls((prev) => new Set(prev).add(entry.photoUrl))
                            }
                            className="block h-auto w-full object-contain transition-transform duration-300 group-hover:scale-[1.015]"
                          />
                        ) : (
                          <div className="flex aspect-[3/4] w-full items-center justify-center font-mono text-[11px] text-sky-900/45">
                            Image unavailable
                          </div>
                        )}

                        {/* Owner-only discrete Private Lock indicator */}
                        {isAdmin && entry.visibility === "private" && (
                          <span
                            className="pointer-events-none absolute top-2 left-2 rounded-full border border-indigo-200/90 bg-white/88 px-1.5 py-0.5 font-mono text-[9.5px] text-indigo-800 shadow-xs backdrop-blur-md"
                            title="Private — Owner only"
                          >
                            🔒
                          </span>
                        )}

                        {/* Hover-only whisper title veil (100% pure photo at rest) */}
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-sky-950/55 via-sky-950/15 to-transparent px-3 pt-8 pb-2.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                          <span className="truncate text-[11.5px] font-medium text-white drop-shadow-xs">
                            {entry.title}
                          </span>
                          {entry.isFavorite && (
                            <span className="shrink-0 text-[11px] text-amber-300">★</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3">
                  {filteredEntries.map((entry) => {
                    const safeSrc =
                      !brokenUrls.has(entry.photoUrl) ? getSafeArtworkSrc(entry.photoUrl) : null;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => openDetail(entry.id)}
                        className="group flex flex-col overflow-hidden rounded-[14px] border border-white/85 bg-white/38 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_12px_28px_-16px_rgba(14,116,144,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white hover:bg-white/60"
                      >
                        <div className="relative flex aspect-[3/4] w-full items-center justify-center bg-gradient-to-b from-white/75 to-sky-50/45 p-3">
                          {safeSrc ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={safeSrc}
                              alt={entry.title}
                              onError={() =>
                                setBrokenUrls((prev) => new Set(prev).add(entry.photoUrl))
                              }
                              className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                            />
                          ) : (
                            <span className="font-mono text-[11px] text-sky-900/45">
                              Image unavailable
                            </span>
                          )}
                          <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1">
                            <span
                              className={`rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] backdrop-blur-md ${SEASON_PILL_STYLE[entry.season]}`}
                            >
                              {LOOKBOOK_SEASON_LABELS[entry.season]}
                            </span>
                            {isAdmin && entry.visibility === "private" && (
                              <span className="rounded-md border border-indigo-200/90 bg-indigo-50/90 px-1.5 py-0.5 font-mono text-[9.5px] text-indigo-800 backdrop-blur-md">
                                🔒
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-1 flex-col justify-between gap-2 border-t border-white/70 p-3">
                          <div>
                            <div className="flex items-center justify-between gap-1 font-mono text-[9.5px] font-light text-sky-900/58">
                              <span>{formatLookbookDate(entry.date)}</span>
                              {entry.isFavorite && <span className="text-amber-500">★</span>}
                            </div>
                            <h3 className="mt-0.5 truncate text-[13.5px] font-medium text-sky-950">
                              {entry.title}
                            </h3>
                          </div>

                          {entry.wearing.length > 0 && (
                            <ul className="space-y-0.5 border-t border-white/60 pt-1.5 font-mono text-[10px] font-light text-sky-900/72">
                              {entry.wearing.slice(0, 2).map((line, i) => (
                                <li key={`${entry.id}-w-${i}`} className="truncate">
                                  · {line}
                                </li>
                              ))}
                              {entry.wearing.length > 2 && (
                                <li className="text-sky-700/75">
                                  +{entry.wearing.length - 2} more pieces
                                </li>
                              )}
                            </ul>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* === DETAIL LIGHTBOX MODE === */}
        {viewMode.kind === "detail" && activeDetailEntry && (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Lightbox Sub-Header */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/55 bg-white/22 px-4 py-2.5 sm:px-5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteId(null);
                    setFocusZoom(false);
                    setViewMode({ kind: "browse" });
                  }}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/80 bg-white/45 px-2.5 py-1 font-mono text-[11px] font-light text-sky-950 transition-all hover:bg-white/75"
                >
                  <span>←</span>
                  <span>Back to Lookbook</span>
                </button>
                {filteredEntries.length > 1 && activeDetailIndex >= 0 && (
                  <span className="font-mono text-[10.5px] font-light text-sky-900/58">
                    {String(activeDetailIndex + 1).padStart(2, "0")} /{" "}
                    {String(filteredEntries.length).padStart(2, "0")}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFocusZoom((prev) => !prev)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[10.5px] transition-all ${
                    focusZoom
                      ? "border-sky-300 bg-sky-100/85 font-normal text-sky-950"
                      : "border-white/80 bg-white/45 font-light text-sky-950 hover:bg-white/75"
                  }`}
                >
                  {focusZoom ? "Show Info" : "Focus View"}
                </button>

                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => archive.toggleVisibility(activeDetailEntry.id)}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[10.5px] transition-all ${
                        activeDetailEntry.visibility === "private"
                          ? "border-indigo-300/85 bg-indigo-50/85 font-normal text-indigo-900"
                          : "border-emerald-300/80 bg-emerald-50/80 font-light text-emerald-900 hover:bg-white/80"
                      }`}
                    >
                      {activeDetailEntry.visibility === "private" ? "🔒 Private" : "🌐 Public"}
                    </button>

                    <button
                      type="button"
                      onClick={() => archive.toggleFavorite(activeDetailEntry.id)}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[10.5px] transition-all ${
                        activeDetailEntry.isFavorite
                          ? "border-amber-300/90 bg-amber-50/85 text-amber-800"
                          : "border-white/80 bg-white/45 text-sky-900/70 hover:bg-white/75"
                      }`}
                    >
                      {activeDetailEntry.isFavorite ? "★ Starred" : "☆ Star"}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditForm(activeDetailEntry)}
                      className="cursor-pointer rounded-lg border border-white/80 bg-white/50 px-2.5 py-1 font-mono text-[10.5px] text-sky-950 hover:bg-white/80"
                    >
                      Edit
                    </button>

                    {confirmDeleteId === activeDetailEntry.id ? (
                      <div className="flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50/90 px-2 py-0.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(activeDetailEntry.id)}
                          className="cursor-pointer font-mono text-[10.5px] font-medium text-rose-700 hover:underline"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="cursor-pointer pl-1 font-mono text-[10px] text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(activeDetailEntry.id)}
                        className="cursor-pointer rounded-lg border border-white/80 bg-white/45 px-2.5 py-1 font-mono text-[10.5px] text-rose-700/85 hover:bg-rose-50/80"
                      >
                        Delete
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Lightbox Body (Non-overlapping responsive 2-pane) */}
            <div
              className={`aero-scroll flex min-h-0 flex-1 flex-col overflow-y-auto p-4 sm:p-5 ${
                focusZoom ? "" : "lg:grid lg:grid-cols-12 lg:gap-5 lg:overflow-hidden"
              }`}
            >
              {/* Left Mirror Frame */}
              <div
                className={`relative flex shrink-0 items-center justify-center rounded-2xl border border-white/85 bg-white/55 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] ${
                  focusZoom ? "min-h-0 flex-1" : "mb-4 lg:col-span-7 lg:mb-0 lg:min-h-0"
                }`}
              >
                {filteredEntries.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => navigateDetail(-1)}
                      aria-label="Previous look"
                      className="absolute left-3 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/90 bg-white/78 font-mono text-sm text-sky-950 shadow-sm backdrop-blur-md transition-all hover:bg-white"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateDetail(1)}
                      aria-label="Next look"
                      className="absolute right-3 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/90 bg-white/78 font-mono text-sm text-sky-950 shadow-sm backdrop-blur-md transition-all hover:bg-white"
                    >
                      ›
                    </button>
                  </>
                )}

                {(() => {
                  const detailSrc = !brokenUrls.has(activeDetailEntry.photoUrl)
                    ? getSafeArtworkSrc(activeDetailEntry.photoUrl)
                    : null;
                  return detailSrc ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={detailSrc}
                      alt={activeDetailEntry.title}
                      onError={() =>
                        setBrokenUrls((prev) => new Set(prev).add(activeDetailEntry.photoUrl))
                      }
                      className={
                        focusZoom
                          ? "max-h-[70dvh] w-full object-contain"
                          : "max-h-[440px] w-full object-contain lg:max-h-full"
                      }
                    />
                  ) : (
                    <span className="font-mono text-xs text-sky-900/50">Image unavailable</span>
                  );
                })()}
              </div>

              {/* Right Outfit Breakdown & Notes */}
              {!focusZoom && (
                <aside className="aero-scroll shrink-0 space-y-4 lg:col-span-5 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
                  <div className="space-y-2 border-b border-white/60 pb-3.5">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                      <span
                        className={`rounded-md border px-2 py-0.5 ${SEASON_PILL_STYLE[activeDetailEntry.season]}`}
                      >
                        {LOOKBOOK_SEASON_LABELS[activeDetailEntry.season]}
                      </span>
                      {isAdmin && (
                        <span
                          className={`rounded-md border px-2 py-0.5 ${
                            activeDetailEntry.visibility === "private"
                              ? "border-indigo-200 bg-indigo-50/85 text-indigo-800"
                              : "border-emerald-200 bg-emerald-50/80 text-emerald-800"
                          }`}
                        >
                          {activeDetailEntry.visibility === "private" ? "🔒 Private" : "🌐 Public"}
                        </span>
                      )}
                      <span className="ml-auto font-light text-sky-900/58">
                        {formatLookbookDate(activeDetailEntry.date)}
                      </span>
                    </div>

                    <h3 className="font-display text-2xl leading-tight font-normal text-sky-950 sm:text-3xl">
                      {activeDetailEntry.title}
                    </h3>
                  </div>

                  {/* Wearing Breakdown */}
                  <div className="rounded-xl border border-white/85 bg-white/46 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.92)]">
                    <p className="mb-2 font-mono text-[10px] font-light tracking-widest text-sky-900/58 uppercase">
                      Wearing · Outfit Credits
                    </p>
                    {activeDetailEntry.wearing.length > 0 ? (
                      <ul className="space-y-1.5">
                        {activeDetailEntry.wearing.map((line, i) => (
                          <li
                            key={`${activeDetailEntry.id}-wear-${i}`}
                            className="flex items-start gap-2 rounded-lg border border-white/75 bg-white/55 px-2.5 py-1.5 text-xs font-light text-sky-950"
                          >
                            <span className="font-mono text-[10px] text-sky-700/75">
                              {String(i + 1).padStart(2, "0")}
                            </span>
                            <span className="min-w-0 flex-1 leading-snug">{line}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs font-light text-sky-900/55">
                        No wearing list recorded yet.
                      </p>
                    )}
                  </div>

                  {activeDetailEntry.note && (
                    <div className="rounded-xl border border-white/80 bg-white/38 p-3.5">
                      <p className="mb-1 font-mono text-[10px] font-light tracking-widest text-sky-900/55 uppercase">
                        Styling Note
                      </p>
                      <p className="text-[13px] leading-relaxed font-light whitespace-pre-wrap text-sky-950/90">
                        {activeDetailEntry.note}
                      </p>
                    </div>
                  )}

                  {activeDetailEntry.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {activeDetailEntry.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-white/80 bg-white/50 px-2 py-0.5 font-mono text-[10.5px] font-light text-sky-900/80"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </aside>
              )}
            </div>
          </div>
        )}

        {/* === FORM MODE (ADMIN ONLY) === */}
        {viewMode.kind === "form" && isAdmin && (
          <form onSubmit={handleSaveForm} className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/55 bg-white/22 px-4 py-2.5 sm:px-5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode({ kind: "browse" })}
                  className="cursor-pointer rounded-lg border border-white/80 bg-white/45 px-2.5 py-1 font-mono text-[11px] font-light text-sky-950 hover:bg-white/75"
                >
                  ← Cancel
                </button>
                <span className="font-mono text-xs font-normal text-sky-950">
                  {viewMode.editingId ? "Edit Lookbook Entry" : "Log New Look"}
                </span>
              </div>

              <button
                type="submit"
                disabled={photoBusy}
                className="aero-aqua-btn cursor-pointer rounded-lg px-4 py-1.5 text-xs font-medium text-white disabled:opacity-60"
              >
                <span className="relative z-10">
                  {viewMode.editingId ? "Save Changes" : "Save Look"}
                </span>
              </button>
            </div>

            <div className="aero-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
              {formError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-300/90 bg-rose-50/90 px-3 py-2 text-xs text-rose-800"
                >
                  {formError}
                </p>
              )}

              {/* Drag-and-Drop & Paste Photo Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(false);
                  const file = e.dataTransfer.files?.[0] ?? null;
                  void handlePhotoFile(file);
                }}
                className={`rounded-2xl border-2 border-dashed p-4 transition-all ${
                  isDraggingFile
                    ? "border-sky-400 bg-sky-50/75"
                    : "border-white/85 bg-white/38"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10.5px] font-normal tracking-wider text-sky-950 uppercase">
                      Look Photo * (Drag &amp; Drop · ⌘V Paste · Upload)
                    </p>
                    <p className="mt-0.5 text-[11px] font-light text-sky-900/65">
                      Preserves full mirror-shot aspect ratio (1080px crisp JPEG · EXIF stripped).
                    </p>
                  </div>
                  <label className="cursor-pointer rounded-lg border border-sky-300/85 bg-white/85 px-3 py-1.5 font-mono text-[10.5px] text-sky-950 shadow-xs hover:bg-white">
                    <span>{photoBusy ? "Processing..." : "Choose Photo"}</span>
                    <input
                      type="file"
                      accept={ACCEPTED_IMAGE_INPUT}
                      disabled={photoBusy}
                      onChange={(e) => {
                        void handlePhotoFile(e.target.files?.[0] ?? null);
                        e.target.value = "";
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>

                <input
                  type="text"
                  value={draft.photoUrl.startsWith("data:") ? "" : draft.photoUrl}
                  onChange={(e) => setDraft((prev) => ({ ...prev, photoUrl: e.target.value }))}
                  placeholder={
                    draft.photoUrl.startsWith("data:")
                      ? "Uploaded photo ready"
                      : "Or paste https:// image URL"
                  }
                  className="mt-2.5 w-full rounded-lg border border-white/80 bg-white/60 px-2.5 py-1.5 font-mono text-[11px] text-sky-950 placeholder:text-sky-900/42 focus:border-sky-300 focus:bg-white/85 focus:outline-none"
                />

                {photoError && <p className="mt-1.5 text-[11px] text-rose-700">{photoError}</p>}

                {formPreviewSrc && (
                  <div className="mt-3 flex h-44 items-center justify-center rounded-xl border border-white/85 bg-white/70 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={formPreviewSrc}
                      alt="Look preview"
                      className="h-full w-full object-contain"
                    />
                  </div>
                )}
              </div>

              {/* Title & Visibility */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Look Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.title}
                    onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="e.g. Crisp Denim & Silver Accent"
                    className="w-full rounded-xl border border-white/85 bg-white/60 px-3 py-2 text-xs text-sky-950 placeholder:text-sky-900/40 focus:border-sky-300 focus:bg-white/85 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Visibility (Defaults to Private)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/80 bg-white/35 p-1">
                    {(["private", "public"] as const).map((vis) => (
                      <button
                        key={vis}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, visibility: vis }))}
                        className={`cursor-pointer rounded-lg py-1.5 text-xs transition-all ${
                          draft.visibility === vis
                            ? vis === "private"
                              ? "bg-indigo-50/95 font-medium text-indigo-950 shadow-xs"
                              : "bg-emerald-50/95 font-medium text-emerald-950 shadow-xs"
                            : "font-light text-sky-900/68 hover:bg-white/45"
                        }`}
                      >
                        {vis === "private" ? "🔒 Private" : "🌐 Public"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Season & Date */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Season
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {LOOKBOOK_SEASONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, season: s }))}
                        className={`cursor-pointer rounded-lg border py-1.5 font-mono text-[11px] transition-all ${
                          draft.season === s
                            ? "border-sky-300 bg-white/92 font-normal text-sky-950 shadow-xs"
                            : "border-white/75 bg-white/35 font-light text-sky-900/70 hover:bg-white/60"
                        }`}
                      >
                        {LOOKBOOK_SEASON_LABELS[s]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Date
                  </label>
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(e) => setDraft((prev) => ({ ...prev, date: e.target.value }))}
                    className="w-full rounded-xl border border-white/85 bg-white/60 px-3 py-1.5 font-mono text-xs text-sky-950 focus:border-sky-300 focus:bg-white/85 focus:outline-none"
                  />
                </div>
              </div>

              {/* Wearing Breakdown */}
              <div>
                <label className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                  Wearing List (One item per line)
                </label>
                <textarea
                  rows={4}
                  value={draft.wearingText}
                  onChange={(e) => setDraft((prev) => ({ ...prev, wearingText: e.target.value }))}
                  placeholder={"Outer: Sheer Nylon Windbreaker\nBottom: Washed Sky Straight Denim\nShoes: Metallic Silver Mesh Flats"}
                  className="w-full resize-none rounded-xl border border-white/85 bg-white/60 px-3 py-2 font-mono text-xs leading-relaxed text-sky-950 placeholder:text-sky-900/40 focus:border-sky-300 focus:bg-white/85 focus:outline-none"
                />
              </div>

              {/* Note */}
              <div>
                <label className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                  Styling Note
                </label>
                <textarea
                  rows={3}
                  value={draft.note}
                  onChange={(e) => setDraft((prev) => ({ ...prev, note: e.target.value }))}
                  placeholder="Weather, mood, color palette notes..."
                  className="w-full resize-none rounded-xl border border-white/85 bg-white/60 px-3 py-2 text-xs leading-relaxed text-sky-950 placeholder:text-sky-900/40 focus:border-sky-300 focus:bg-white/85 focus:outline-none"
                />
              </div>

              {/* Tags */}
              <div>
                <label className="mb-1.5 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                  Tags
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {formSelectableTags.map((tag) => {
                    const selected = draft.tags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            tags: selected
                              ? prev.tags.filter((t) => t !== tag)
                              : [...prev.tags, tag],
                          }))
                        }
                        className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[10.5px] transition-all ${
                          selected
                            ? "border-sky-300 bg-sky-100/90 font-normal text-sky-950"
                            : "border-white/75 bg-white/40 font-light text-sky-900/68 hover:bg-white/70"
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 flex gap-1.5">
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
                    placeholder="Add custom tag..."
                    className="w-44 rounded-lg border border-white/80 bg-white/60 px-2.5 py-1 font-mono text-[11px] text-sky-950 placeholder:text-sky-900/42 focus:border-sky-300 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomTag}
                    className="cursor-pointer rounded-lg border border-white/85 bg-white/60 px-2.5 py-1 font-mono text-[10.5px] text-sky-950 hover:bg-white"
                  >
                    + Tag
                  </button>
                </div>
              </div>

              {/* Favorite */}
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-sky-950">
                <input
                  type="checkbox"
                  checked={draft.isFavorite}
                  onChange={(e) => setDraft((prev) => ({ ...prev, isFavorite: e.target.checked }))}
                  className="h-3.5 w-3.5 rounded accent-sky-500"
                />
                <span>Mark as ★ Favorite look</span>
              </label>
            </div>
          </form>
        )}

        {/* Bottom OS Status Footer */}
        <footer className="flex shrink-0 items-center justify-between border-t border-white/55 bg-white/25 px-4 py-1.5 font-mono text-[10px] font-light text-sky-900/62 sm:px-5">
          <span>
            2F DRESSING ROOM · {visibleEntries.length} LOOKS · ← / → TO STEP IN DETAIL
          </span>
          <span>{isAdmin ? "OWNER MODE · EDITABLE" : "READ-ONLY ARCHIVE"}</span>
        </footer>
      </div>
    </div>
  );
}
