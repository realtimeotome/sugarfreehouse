"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  formatWorkDate,
  getSafeWorkLink,
  PRESET_WORK_TAGS,
  WORK_CATEGORIES,
  WORK_CATEGORY_LABELS,
  type WorkCategory,
  type WorkEntry,
  type WorkSortBy,
  type WorkVisibility,
} from "@/data/works";
import { useRibbonSingleLine } from "@/hooks/useRibbonSingleLine";
import type { WorkArchiveController, WorkDraftInput } from "@/hooks/useWorkArchive";
import {
  ACCEPTED_ARTWORK_INPUT,
  compressArtworkMedia,
  getSafeArtworkSrc,
  validateArtworkMediaUrl,
} from "@/lib/archiveImage";

interface WorksArchiveModalProps {
  archive: WorkArchiveController;
  isAdmin: boolean;
  onClose: () => void;
}

type ModalViewMode =
  | { kind: "browse" }
  | { kind: "detail"; workId: string }
  | { kind: "form"; editingId: string | null };

type BrowseDisplayMode = "masonry" | "blocks";

interface FormDraft {
  title: string;
  category: WorkCategory;
  mediaUrl: string;
  isAnimated: boolean;
  aspectRatio?: number;
  tool: string;
  note: string;
  sourceUrl: string;
  tags: string[];
  visibility: WorkVisibility;
  date: string;
  isFavorite: boolean;
}

const SORT_OPTIONS: { value: WorkSortBy; shortLabel: string; fullLabel: string }[] = [
  { value: "date-desc", shortLabel: "Newest", fullLabel: "Order: Newest first" },
  { value: "date-asc", shortLabel: "Oldest", fullLabel: "Order: Oldest first" },
  { value: "title-asc", shortLabel: "Title A–Z", fullLabel: "Title: A to Z" },
];

const QUICK_TOOLS = ["Procreate", "Blender", "Photoshop", "Clip Studio", "Aseprite", "Figma"] as const;

const COLLAPSED_TAG_LIMIT = 5;

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function createEmptyDraft(defaultCat: WorkCategory = "illustration"): FormDraft {
  return {
    title: "",
    category: defaultCat,
    mediaUrl: "",
    isAnimated: false,
    aspectRatio: undefined,
    tool: "",
    note: "",
    sourceUrl: "",
    tags: [],
    visibility: defaultCat === "wip" ? "private" : "public",
    date: getTodayIso(),
    isFavorite: false,
  };
}

function createDraftFromWork(work: WorkEntry): FormDraft {
  return {
    title: work.title,
    category: work.category,
    mediaUrl: work.mediaUrl,
    isAnimated: work.isAnimated,
    aspectRatio: work.aspectRatio,
    tool: work.tool,
    note: work.note,
    sourceUrl: work.sourceUrl ?? "",
    tags: [...work.tags],
    visibility: work.visibility,
    date: work.date || getTodayIso(),
    isFavorite: work.isFavorite,
  };
}

export function WorksArchiveModal({ archive, isAdmin, onClose }: WorksArchiveModalProps) {
  const [browseDisplay, setBrowseDisplay] = useState<BrowseDisplayMode>("masonry");
  const [selectedCategory, setSelectedCategory] = useState<WorkCategory | "all">("all");
  const [selectedTag, setSelectedTag] = useState<string | "all">("all");
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | WorkVisibility>("all");
  const [sortBy, setSortBy] = useState<WorkSortBy>("date-desc");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<ModalViewMode>({ kind: "browse" });
  const [focusZoom, setFocusZoom] = useState(false);

  // Compose / Edit Form State (Admin only)
  const [draft, setDraft] = useState<FormDraft>(() => createEmptyDraft());
  const [customTagInput, setCustomTagInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [mediaBusy, setMediaBusy] = useState(false);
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

  // Privacy-filtered base works
  const visibleWorks = useMemo(
    () => (isAdmin ? archive.works : archive.works.filter((w) => w.visibility === "public")),
    [archive.works, isAdmin],
  );

  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of visibleWorks) {
      for (const t of w.tags) {
        const clean = t.trim().toLowerCase();
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  }, [visibleWorks]);

  const formSelectableTags = useMemo(() => {
    const set = new Set<string>(PRESET_WORK_TAGS);
    for (const t of archive.savedCustomTags) set.add(t);
    for (const w of archive.works) {
      for (const t of w.tags) set.add(t.toLowerCase());
    }
    return Array.from(set);
  }, [archive.works, archive.savedCustomTags]);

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
    yearGroupRef: catGroupRef,
    tagGroupRef,
    isSingleLine,
  } = useRibbonSingleLine(
    `${viewMode.kind}|${selectedCategory}|${visibleTags.join(",")}|${tagsExpanded}`,
  );
  const alignTagsLeft = !isSingleLine;

  const filteredWorks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = visibleWorks.filter((w) => {
      if (selectedCategory !== "all" && w.category !== selectedCategory) return false;
      if (isAdmin && visibilityFilter !== "all" && w.visibility !== visibilityFilter) return false;
      if (favoritesOnly && !w.isFavorite) return false;
      if (effectiveTag !== "all" && !w.tags.some((t) => t.toLowerCase() === effectiveTag)) {
        return false;
      }
      if (q) {
        const hay = `${w.title} ${w.tool} ${w.note} ${w.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "date-desc") {
        return (b.date || "").localeCompare(a.date || "") || b.createdAt - a.createdAt;
      }
      if (sortBy === "date-asc") {
        return (a.date || "").localeCompare(b.date || "") || a.createdAt - b.createdAt;
      }
      return a.title.localeCompare(b.title);
    });
    return sorted;
  }, [
    visibleWorks,
    selectedCategory,
    isAdmin,
    visibilityFilter,
    favoritesOnly,
    effectiveTag,
    searchQuery,
    sortBy,
  ]);

  const activeDetailIndex = useMemo(() => {
    if (viewMode.kind !== "detail") return -1;
    return filteredWorks.findIndex((w) => w.id === viewMode.workId);
  }, [filteredWorks, viewMode]);

  const activeDetailWork = useMemo(() => {
    if (viewMode.kind !== "detail") return null;
    return visibleWorks.find((w) => w.id === viewMode.workId) ?? null;
  }, [visibleWorks, viewMode]);

  const navigateDetail = useCallback(
    (delta: number) => {
      if (filteredWorks.length === 0 || activeDetailIndex === -1) return;
      const nextIdx = (activeDetailIndex + delta + filteredWorks.length) % filteredWorks.length;
      setConfirmDeleteId(null);
      setViewMode({ kind: "detail", workId: filteredWorks[nextIdx].id });
    },
    [filteredWorks, activeDetailIndex],
  );

  // Keyboard shortcuts: Escape + Left/Right gallery stepping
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

  const handleMediaFile = useCallback(async (file: File | null) => {
    if (!file) return;
    setMediaError(null);
    setMediaBusy(true);
    try {
      const processed = await compressArtworkMedia(file, {
        folder: "works",
        visibility: draft.visibility,
      });
      setDraft((prev) => ({
        ...prev,
        mediaUrl: processed.dataUrl,
        isAnimated: processed.isAnimated,
        aspectRatio: processed.aspectRatio,
        category: processed.isAnimated && prev.category === "illustration" ? "motion" : prev.category,
        title:
          prev.title.trim() ||
          file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim(),
      }));
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : "Could not process artwork file.");
    } finally {
      setMediaBusy(false);
    }
  }, [draft.visibility]);

  // Clipboard paste (Cmd+V / Ctrl+V) inside form mode
  useEffect(() => {
    if (viewMode.kind !== "form" || !isAdmin) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void handleMediaFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [viewMode.kind, isAdmin, handleMediaFile]);

  const openDetail = (workId: string) => {
    setFocusZoom(false);
    setConfirmDeleteId(null);
    setViewMode({ kind: "detail", workId });
  };

  const openNewForm = () => {
    if (!isAdmin) return;
    setDraft(createEmptyDraft(selectedCategory === "all" ? "illustration" : selectedCategory));
    setFormError(null);
    setMediaError(null);
    setCustomTagInput("");
    setViewMode({ kind: "form", editingId: null });
  };

  const openEditForm = (work: WorkEntry) => {
    if (!isAdmin) return;
    setDraft(createDraftFromWork(work));
    setFormError(null);
    setMediaError(null);
    setCustomTagInput("");
    setViewMode({ kind: "form", editingId: work.id });
  };

  const handleAddCustomTag = () => {
    const added = archive.addCustomTag(customTagInput);
    if (!added) return;
    setDraft((p) => (p.tags.includes(added) ? p : { ...p, tags: [...p.tags, added] }));
    setCustomTagInput("");
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    const cleanTitle = draft.title.trim();
    if (!cleanTitle) {
      setFormError("Please enter a title for this work.");
      return;
    }

    const mediaCheck = validateArtworkMediaUrl(draft.mediaUrl);
    if (!mediaCheck.ok || !mediaCheck.value) {
      setMediaError(
        !mediaCheck.ok
          ? mediaCheck.error
          : "Please upload an image/GIF or paste a valid https:// media URL.",
      );
      return;
    }

    const cleanSource = draft.sourceUrl.trim();
    if (cleanSource && !getSafeWorkLink(cleanSource)) {
      setFormError("External link must start with https:// or http://.");
      return;
    }

    const payload: WorkDraftInput = {
      title: cleanTitle,
      category: draft.category,
      mediaUrl: mediaCheck.value,
      isAnimated: draft.isAnimated || mediaCheck.isAnimated,
      aspectRatio: draft.aspectRatio,
      tool: draft.tool.trim(),
      note: draft.note.trim(),
      sourceUrl: cleanSource || undefined,
      tags: Array.from(new Set(draft.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))),
      visibility: draft.visibility,
      date: draft.date || getTodayIso(),
      isFavorite: draft.isFavorite,
    };

    if (viewMode.kind === "form" && viewMode.editingId) {
      archive.updateWork(viewMode.editingId, payload);
      setViewMode({ kind: "detail", workId: viewMode.editingId });
    } else {
      const created = archive.addWork(payload);
      setViewMode({ kind: "detail", workId: created.id });
    }
  };

  const activeSortOption = SORT_OPTIONS.find((o) => o.value === sortBy) ?? SORT_OPTIONS[0];

  const renderMasonryCard = (work: WorkEntry) => {
    const safeSrc =
      work.mediaUrl && !brokenUrls.has(work.mediaUrl) ? getSafeArtworkSrc(work.mediaUrl) : null;

    return (
      <button
        key={work.id}
        type="button"
        onClick={() => openDetail(work.id)}
        className="group relative mb-3.5 block w-full break-inside-avoid cursor-pointer overflow-hidden rounded-[14px] border border-white/85 bg-white/44 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_10px_24px_-16px_rgba(14,116,144,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white hover:bg-white/64 hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_16px_30px_-14px_rgba(14,165,233,0.36)] active:scale-[0.99]"
      >
        {/* Artwork Canvas — Strictly Original Aspect Ratio (Zero Cropping!) */}
        <div className="relative flex w-full items-center justify-center bg-gradient-to-b from-white/75 to-sky-50/45 p-2.5">
          {safeSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={safeSrc}
              alt={work.title}
              loading="lazy"
              onError={() => setBrokenUrls((prev) => new Set(prev).add(work.mediaUrl))}
              className="h-auto max-h-[380px] w-full rounded-[9px] object-contain transition-transform duration-300 group-hover:scale-[1.015]"
            />
          ) : (
            <div className="flex aspect-[4/3] w-full items-center justify-center rounded-[9px] border border-dashed border-sky-900/15 font-mono text-[10px] text-sky-900/45">
              Image unavailable
            </div>
          )}

          {/* Subtle Corner Badges */}
          <div className="pointer-events-none absolute top-3.5 right-3.5 flex items-center gap-1">
            {work.isAnimated && (
              <span className="rounded-md border border-emerald-300/90 bg-emerald-50/92 px-1.5 py-0.5 font-mono text-[9px] font-medium tracking-wider text-emerald-900 shadow-xs backdrop-blur-xs">
                GIF
              </span>
            )}
            {isAdmin && work.visibility === "private" && (
              <span className="rounded-md border border-sky-900/20 bg-white/90 px-1.5 py-0.5 font-mono text-[9px] text-sky-950 shadow-xs backdrop-blur-xs">
                🔒
              </span>
            )}
            {work.isFavorite && (
              <span className="rounded-md border border-amber-200/90 bg-white/90 px-1.5 py-0.5 text-[10px] text-amber-500 shadow-xs backdrop-blur-xs">
                ★
              </span>
            )}
          </div>
        </div>

        {/* Minimal Editorial Caption Strip */}
        <div className="border-t border-white/70 px-3 py-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="truncate text-[13px] font-medium text-sky-950 group-hover:text-sky-800">
              {work.title}
            </h3>
            <span className="shrink-0 font-mono text-[9.5px] font-light text-sky-900/50">
              {formatWorkDate(work.date).slice(0, 7)}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[9.5px] font-light text-sky-900/60">
            <span className="uppercase tracking-wider">{WORK_CATEGORY_LABELS[work.category]}</span>
            {work.tool && (
              <>
                <span>·</span>
                <span>{work.tool}</span>
              </>
            )}
          </div>
        </div>
      </button>
    );
  };

  const renderArenaBlock = (work: WorkEntry, idx: number) => {
    const safeSrc =
      work.mediaUrl && !brokenUrls.has(work.mediaUrl) ? getSafeArtworkSrc(work.mediaUrl) : null;

    return (
      <button
        key={work.id}
        type="button"
        onClick={() => openDetail(work.id)}
        className="group flex w-full cursor-pointer flex-col text-left transition-all"
      >
        {/* Are.na Square Frosted Block */}
        <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[12px] border border-white/85 bg-white/46 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_20px_-14px_rgba(14,116,144,0.28)] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-sky-300/80 group-hover:bg-white/72">
          {safeSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={safeSrc}
              alt={work.title}
              loading="lazy"
              onError={() => setBrokenUrls((prev) => new Set(prev).add(work.mediaUrl))}
              className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <span className="font-mono text-[10px] text-sky-900/40">No preview</span>
          )}

          <span className="pointer-events-none absolute top-2 left-2.5 font-mono text-[9px] font-light text-sky-900/45">
            {String(idx + 1).padStart(2, "0")}
          </span>

          <div className="pointer-events-none absolute top-2 right-2 flex items-center gap-1">
            {work.isAnimated && (
              <span className="rounded bg-emerald-50/92 px-1.5 py-0.2 font-mono text-[8.5px] font-medium text-emerald-900">
                GIF
              </span>
            )}
            {isAdmin && work.visibility === "private" && (
              <span className="rounded bg-white/88 px-1 py-0.2 font-mono text-[8.5px]">🔒</span>
            )}
          </div>
        </div>

        {/* Clean Are.na Caption Below Block */}
        <div className="mt-1.5 px-0.5">
          <p className="truncate text-xs font-medium text-sky-950 group-hover:text-sky-700">
            {work.title}
          </p>
          <p className="truncate font-mono text-[9.5px] font-light text-sky-900/58">
            {WORK_CATEGORY_LABELS[work.category]}
            {work.tool ? ` · ${work.tool}` : ""}
            {work.date ? ` · ${formatWorkDate(work.date).slice(0, 7)}` : ""}
          </p>
        </div>
      </button>
    );
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-sky-50/32 p-2.5 backdrop-blur-[10px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Scrapbook Archive"
    >
      {/* Unified Y2K / Near-Future Crystal Glass WorkDesk Window */}
      <div
        className={`aero-window flex h-[90dvh] max-h-[840px] w-full max-w-[1040px] flex-col overflow-hidden rounded-2xl ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Window Title Bar */}
        <header className="aero-window-header flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {/* Frosted Glass Studio Monitor Emblem */}
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/90 bg-gradient-to-br from-white/90 via-sky-100/70 to-indigo-100/75 shadow-[0_2px_10px_rgba(14,165,233,0.18),inset_0_1px_1px_rgba(255,255,255,1)]">
              <svg
                viewBox="0 0 18 18"
                fill="none"
                className="h-4 w-4 text-sky-900/80"
                aria-hidden="true"
              >
                <rect
                  x="2.5"
                  y="3"
                  width="13"
                  height="9.2"
                  rx="1.8"
                  stroke="currentColor"
                  strokeWidth="1.35"
                />
                <path
                  d="M6.4 15H11.6M9 12.2V15"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-xl leading-none font-normal tracking-wide text-sky-950 sm:text-2xl">
                  Scrapbook
                </h2>
                <span className="hidden rounded-md border border-white/70 bg-white/35 px-2 py-0.5 font-mono text-[10px] font-light tracking-wider text-sky-900/70 sm:inline-block">
                  {String(visibleWorks.length).padStart(2, "0")} WORKS
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] font-light text-sky-900/58">
                C:\SugarFreeHouse\House\WorkDesk.app
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Pinterest Masonry (Default) <-> Are.na Blocks View Switcher */}
            {viewMode.kind === "browse" && (
              <div
                role="group"
                aria-label="Gallery display mode"
                className="inline-flex h-8 items-center rounded-lg border border-white/80 bg-white/36 p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
              >
                <button
                  type="button"
                  onClick={() => setBrowseDisplay("masonry")}
                  aria-pressed={browseDisplay === "masonry"}
                  title="Pinterest Masonry view"
                  className={`flex h-full cursor-pointer items-center gap-1 rounded-[6px] px-2 font-mono text-[10px] transition-all ${
                    browseDisplay === "masonry"
                      ? "bg-white/90 font-normal text-sky-950 shadow-xs"
                      : "font-light text-sky-900/65 hover:text-sky-950"
                  }`}
                >
                  <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                    <rect x="2.5" y="2.5" width="4.5" height="6.2" rx="1" stroke="currentColor" strokeWidth="1.25" />
                    <rect x="9" y="2.5" width="4.5" height="4" rx="1" stroke="currentColor" strokeWidth="1.25" />
                    <rect x="2.5" y="10.2" width="4.5" height="3.3" rx="1" stroke="currentColor" strokeWidth="1.25" />
                    <rect x="9" y="8" width="4.5" height="5.5" rx="1" stroke="currentColor" strokeWidth="1.25" />
                  </svg>
                  <span className="hidden sm:inline">Masonry</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBrowseDisplay("blocks")}
                  aria-pressed={browseDisplay === "blocks"}
                  title="Are.na Blocks view"
                  className={`flex h-full cursor-pointer items-center gap-1 rounded-[6px] px-2 font-mono text-[10px] transition-all ${
                    browseDisplay === "blocks"
                      ? "bg-white/90 font-normal text-sky-950 shadow-xs"
                      : "font-light text-sky-900/65 hover:text-sky-950"
                  }`}
                >
                  <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                    <rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.25" />
                    <rect x="9" y="2.5" width="4.5" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.25" />
                    <rect x="2.5" y="9" width="4.5" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.25" />
                    <rect x="9" y="9" width="4.5" height="4.5" rx="1" stroke="currentColor" strokeWidth="1.25" />
                  </svg>
                  <span className="hidden sm:inline">Blocks</span>
                </button>
              </div>
            )}

            {/* Admin-only Upload Work Button */}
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
                <span className="relative z-10">Upload Work</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Scrapbook"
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
            {/* Compact 2-Row Filter Ribbon */}
            <div className="relative z-20 shrink-0 space-y-2 border-b border-white/55 bg-white/18 px-4 py-2.5 sm:px-5">
              {/* Row 1: Visibility (Admin) + Favorites + Sort + Search */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {isAdmin && (
                    <div className="inline-flex h-8 items-center rounded-lg border border-white/80 bg-white/36 p-0.5 font-mono text-[10px]">
                      {(["all", "public", "private"] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setVisibilityFilter(v)}
                          className={`h-full cursor-pointer rounded-[6px] px-2.5 capitalize transition-all ${
                            visibilityFilter === v
                              ? "bg-white/90 font-medium text-sky-950 shadow-xs"
                              : "font-light text-sky-900/65 hover:text-sky-950"
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setFavoritesOnly((prev) => !prev)}
                    aria-pressed={favoritesOnly}
                    className={`flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs transition-all ${
                      favoritesOnly
                        ? "border-amber-300/85 bg-amber-50/85 font-medium text-amber-800 shadow-xs"
                        : "border-white/75 bg-white/32 font-light text-sky-900/72 hover:bg-white/55"
                    }`}
                  >
                    <span aria-hidden="true">{favoritesOnly ? "★" : "☆"}</span>
                    <span className="hidden sm:inline">Favorites</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Custom Glass Sort Dropdown */}
                  <div ref={sortMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setSortMenuOpen((p) => !p)}
                      aria-haspopup="listbox"
                      aria-expanded={sortMenuOpen}
                      className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/75 bg-white/36 px-2.5 text-xs font-light text-sky-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all hover:bg-white/58"
                    >
                      <span className="font-mono text-[10px] text-sky-900/55">Sort:</span>
                      <span className="font-normal">{activeSortOption.shortLabel}</span>
                      <svg viewBox="0 0 12 12" fill="none" className="h-3 w-3 text-sky-900/55" aria-hidden="true">
                        <path
                          d="M3 4.5L6 7.5L9 4.5"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>

                    {sortMenuOpen && (
                      <div
                        role="listbox"
                        className="absolute right-0 z-30 mt-1.5 w-44 overflow-hidden rounded-[12px] border border-white/85 bg-white/94 p-1 shadow-[0_14px_32px_-12px_rgba(12,74,110,0.32)] backdrop-blur-md"
                      >
                        {SORT_OPTIONS.map((opt) => {
                          const selected = opt.value === sortBy;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => {
                                setSortBy(opt.value);
                                setSortMenuOpen(false);
                              }}
                              className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                                selected
                                  ? "bg-sky-100/80 font-medium text-sky-950"
                                  : "font-light text-sky-900/80 hover:bg-sky-50/75"
                              }`}
                            >
                              <span>{opt.fullLabel}</span>
                              {selected && <span className="text-[10px] text-sky-700">✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Search Input */}
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Title, tool, tag..."
                    aria-label="Search works"
                    className="h-8 w-40 rounded-lg border border-white/75 bg-white/36 px-2.5 text-xs font-light text-sky-950 placeholder:text-sky-900/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] outline-none transition-all focus:w-48 focus:border-sky-300/85 focus:bg-white/65 sm:w-44 sm:focus:w-52"
                  />
                </div>
              </div>

              {/* Row 2: Category Pills + Are.na Channel/Tag Pills */}
              <div
                ref={ribbonRef}
                className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 ${
                  alignTagsLeft ? "justify-start" : "justify-between"
                }`}
              >
                <div ref={catGroupRef} className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 font-mono text-[9.5px] font-light tracking-wider text-sky-900/50 uppercase">
                    TYPE
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("all")}
                    className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[10px] transition-all ${
                      selectedCategory === "all"
                        ? "border-sky-300/90 bg-white/88 font-normal text-sky-950 shadow-xs"
                        : "border-white/60 bg-white/25 font-light text-sky-900/65 hover:bg-white/55"
                    }`}
                  >
                    All
                  </button>
                  {WORK_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[10px] transition-all ${
                        selectedCategory === cat
                          ? "border-sky-300/90 bg-white/88 font-normal text-sky-950 shadow-xs"
                          : "border-white/60 bg-white/25 font-light text-sky-900/65 hover:bg-white/55"
                      }`}
                    >
                      {WORK_CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>

                {availableTags.length > 0 && (
                  <div ref={tagGroupRef} className="flex flex-wrap items-center gap-1">
                    <span className="mr-1 font-mono text-[9.5px] font-light tracking-wider text-sky-900/50 uppercase">
                      CHANNEL
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedTag("all")}
                      className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[10px] transition-all ${
                        effectiveTag === "all"
                          ? "border-sky-300/90 bg-white/88 font-normal text-sky-950 shadow-xs"
                          : "border-white/60 bg-white/25 font-light text-sky-900/65 hover:bg-white/55"
                      }`}
                    >
                      All
                    </button>
                    {visibleTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSelectedTag(tag)}
                        className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[10px] transition-all ${
                          effectiveTag === tag
                            ? "border-sky-300/90 bg-white/88 font-normal text-sky-950 shadow-xs"
                            : "border-white/60 bg-white/25 font-light text-sky-900/65 hover:bg-white/55"
                        }`}
                      >
                        #{tag}
                      </button>
                    ))}
                    {hiddenTagCount > 0 && !tagsExpanded && (
                      <button
                        type="button"
                        onClick={() => setTagsExpanded(true)}
                        className="cursor-pointer rounded-md border border-white/65 bg-white/30 px-2 py-0.5 font-mono text-[10px] font-light text-sky-800/80 hover:bg-white/60"
                      >
                        +{hiddenTagCount} more ▾
                      </button>
                    )}
                    {tagsExpanded && availableTags.length > COLLAPSED_TAG_LIMIT && (
                      <button
                        type="button"
                        onClick={() => setTagsExpanded(false)}
                        className="cursor-pointer rounded-md border border-white/65 bg-white/30 px-2 py-0.5 font-mono text-[10px] font-light text-sky-800/80 hover:bg-white/60"
                      >
                        Less ▴
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Scrollable Gallery Canvas */}
            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              {filteredWorks.length === 0 ? (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/75 bg-white/20 px-6 py-10 text-center">
                  <p className="font-display text-xl text-sky-950">No works here yet</p>
                  <p className="mt-1 text-xs font-light text-sky-900/65">
                    Try another type, channel, or upload your artwork / GIF.
                  </p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={openNewForm}
                      className="aero-aqua-btn mt-4 cursor-pointer rounded-lg px-4 py-1.5 text-xs font-medium text-white"
                    >
                      <span className="relative z-10">+ Upload First Work</span>
                    </button>
                  )}
                </div>
              ) : browseDisplay === "masonry" ? (
                /* Pinterest-Style Multi-Column Waterfall Masonry (Zero Cropping!) */
                <div className="columns-1 gap-3.5 sm:columns-2 md:columns-3">
                  {filteredWorks.map(renderMasonryCard)}
                </div>
              ) : (
                /* Are.na-Style Square Frosted Blocks Grid */
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
                  {filteredWorks.map(renderArenaBlock)}
                </div>
              )}
            </div>

            {/* Unified Bottom OS Status Bar */}
            <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-white/55 bg-white/18 px-4 py-2 font-mono text-[10px] font-light text-sky-900/62 sm:px-5">
              <span>
                {browseDisplay === "masonry" ? "Masonry Board" : "Are.na Blocks"} ·{" "}
                {filteredWorks.length} {filteredWorks.length === 1 ? "work" : "works"}
              </span>
              <span>{isAdmin ? "OWNER MODE · 2F WORK DESK" : "READ-ONLY STUDIO"}</span>
            </footer>
          </>
        )}

        {/* === LIGHTBOX DETAIL VIEW === */}
        {viewMode.kind === "detail" && activeDetailWork && (
          <>
            {/* Detail Sub-Bar */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/55 bg-white/18 px-4 py-2.5 sm:px-5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFocusZoom(false);
                    setViewMode({ kind: "browse" });
                    setConfirmDeleteId(null);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/75 bg-white/40 px-2.5 py-1 text-xs font-light text-sky-950 transition-colors hover:bg-white/70"
                >
                  <span>←</span>
                  <span>Back to Board</span>
                </button>

                {filteredWorks.length > 1 && activeDetailIndex !== -1 && (
                  <div className="inline-flex items-center gap-1 font-mono text-[10px] text-sky-900/65">
                    <button
                      type="button"
                      onClick={() => navigateDetail(-1)}
                      aria-label="Previous work"
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/75 bg-white/40 hover:bg-white/75"
                    >
                      ‹
                    </button>
                    <span className="px-1">
                      {activeDetailIndex + 1} / {filteredWorks.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateDetail(1)}
                      aria-label="Next work"
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/75 bg-white/40 hover:bg-white/75"
                    >
                      ›
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFocusZoom((p) => !p)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                    focusZoom
                      ? "border-sky-400/90 bg-sky-100/85 text-sky-950"
                      : "border-white/75 bg-white/45 text-sky-900/75 hover:bg-white/75"
                  }`}
                >
                  {focusZoom ? "Show Info" : "Focus View"}
                </button>

                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => archive.toggleVisibility(activeDetailWork.id)}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[10px] ${
                        activeDetailWork.visibility === "private"
                          ? "border-sky-900/20 bg-sky-950/10 text-sky-950"
                          : "border-emerald-300/80 bg-emerald-50/80 text-emerald-900"
                      }`}
                    >
                      {activeDetailWork.visibility === "private" ? "🔒 Private" : "🌐 Public"}
                    </button>
                    <button
                      type="button"
                      onClick={() => archive.toggleFavorite(activeDetailWork.id)}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs ${
                        activeDetailWork.isFavorite
                          ? "border-amber-300/85 bg-amber-50/85 text-amber-700"
                          : "border-white/75 bg-white/45 text-sky-900/70 hover:bg-white/75"
                      }`}
                    >
                      {activeDetailWork.isFavorite ? "★" : "☆"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(activeDetailWork)}
                      className="cursor-pointer rounded-lg border border-white/75 bg-white/45 px-2.5 py-1 text-xs font-light text-sky-950 hover:bg-white/75"
                    >
                      Edit
                    </button>
                    {confirmDeleteId === activeDetailWork.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            archive.deleteWork(activeDetailWork.id);
                            setConfirmDeleteId(null);
                            setViewMode({ kind: "browse" });
                          }}
                          className="cursor-pointer rounded-lg bg-rose-500 px-2.5 py-1 text-xs font-medium text-white"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="cursor-pointer rounded-lg border border-white/75 bg-white/45 px-2 py-1 text-xs text-sky-900"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(activeDetailWork.id)}
                        className="cursor-pointer rounded-lg border border-white/75 bg-white/35 px-2.5 py-1 text-xs font-light text-rose-700 hover:bg-rose-50/80"
                      >
                        Delete
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Artwork Showcase Canvas */}
            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
              <div
                className={`mx-auto grid gap-5 ${
                  focusZoom ? "max-w-[920px] grid-cols-1" : "max-w-[920px] grid-cols-1 lg:grid-cols-12"
                }`}
              >
                {/* Glass Exhibition Frame */}
                <div
                  className={`flex items-center justify-center rounded-[16px] border border-white/90 bg-white/55 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_14px_34px_-18px_rgba(14,116,144,0.28)] ${
                    focusZoom ? "min-h-[60dvh]" : "min-h-[340px] lg:col-span-8"
                  }`}
                >
                  {(() => {
                    const safeSrc =
                      activeDetailWork.mediaUrl && !brokenUrls.has(activeDetailWork.mediaUrl)
                        ? getSafeArtworkSrc(activeDetailWork.mediaUrl)
                        : null;
                    if (!safeSrc) {
                      return (
                        <p className="font-mono text-xs text-sky-900/50">Artwork image unavailable</p>
                      );
                    }
                    return (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={safeSrc}
                        alt={activeDetailWork.title}
                        onError={() =>
                          setBrokenUrls((prev) => new Set(prev).add(activeDetailWork.mediaUrl))
                        }
                        className={`w-auto max-w-full rounded-[10px] object-contain ${
                          focusZoom ? "max-h-[68dvh]" : "max-h-[56dvh]"
                        }`}
                      />
                    );
                  })()}
                </div>

                {/* Curator Info Card (Hidden in Focus View) */}
                {!focusZoom && (
                  <div className="flex flex-col justify-between gap-4 rounded-[16px] border border-white/85 bg-white/42 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] lg:col-span-4">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-sky-900/65">
                        <span className="rounded-md border border-white/80 bg-white/70 px-2 py-0.5 uppercase tracking-wider text-sky-950">
                          {WORK_CATEGORY_LABELS[activeDetailWork.category]}
                        </span>
                        {activeDetailWork.isAnimated && (
                          <span className="rounded-md border border-emerald-300/80 bg-emerald-50/85 px-2 py-0.5 font-medium text-emerald-900">
                            GIF
                          </span>
                        )}
                        {activeDetailWork.date && (
                          <span>{formatWorkDate(activeDetailWork.date)}</span>
                        )}
                      </div>

                      <h3 className="font-display text-2xl leading-tight font-normal text-sky-950">
                        {activeDetailWork.title}
                      </h3>

                      {activeDetailWork.tool && (
                        <div className="rounded-[10px] border border-sky-200/70 bg-sky-50/65 px-3 py-2">
                          <p className="font-mono text-[9px] tracking-widest text-sky-800/75 uppercase">
                            Tool / Medium
                          </p>
                          <p className="mt-0.5 text-xs font-normal text-sky-950">
                            {activeDetailWork.tool}
                          </p>
                        </div>
                      )}

                      {activeDetailWork.note && (
                        <p className="whitespace-pre-wrap text-xs leading-[1.85] font-light text-sky-950/90">
                          {activeDetailWork.note}
                        </p>
                      )}

                      {activeDetailWork.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {activeDetailWork.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md border border-white/75 bg-white/60 px-2 py-0.5 font-mono text-[10px] font-light text-sky-900/75"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {(() => {
                      const safeHref = getSafeWorkLink(activeDetailWork.sourceUrl);
                      if (!safeHref) return null;
                      return (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="inline-flex w-fit items-center gap-1 rounded-lg border border-sky-300/75 bg-white/70 px-3 py-1.5 font-mono text-[10.5px] text-sky-800 hover:bg-sky-50"
                        >
                          <span>External Post / Link ↗</span>
                        </a>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>

            <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-white/55 bg-white/18 px-4 py-2 font-mono text-[10px] font-light text-sky-900/62 sm:px-5">
              <span>Use ← / → arrow keys to browse artworks</span>
              <span>{isAdmin ? "OWNER MODE · 2F WORK DESK" : "READ-ONLY STUDIO"}</span>
            </footer>
          </>
        )}

        {/* === ADMIN UPLOAD / EDIT FORM (Drag & Drop + Cmd+V Paste + GIF Support!) === */}
        {viewMode.kind === "form" && isAdmin && (
          <div className="aero-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
            <form onSubmit={handleSaveForm} className="mx-auto max-w-[780px] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-mono text-[10px] tracking-widest text-sky-800/70 uppercase">
                    {viewMode.editingId ? "Edit Artwork" : "Upload Artwork / GIF"}
                  </p>
                  <h3 className="font-display text-2xl font-normal text-sky-950">
                    {viewMode.editingId ? "Update Work" : "Pin to WorkDesk"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setViewMode(
                      viewMode.editingId
                        ? { kind: "detail", workId: viewMode.editingId }
                        : { kind: "browse" },
                    )
                  }
                  className="cursor-pointer rounded-lg border border-white/75 bg-white/45 px-3 py-1.5 text-xs font-light text-sky-950 hover:bg-white/75"
                >
                  Cancel
                </button>
              </div>

              <div className="space-y-4 rounded-[16px] border border-white/85 bg-white/44 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] sm:p-5">
                {/* Drag & Drop / Paste Artwork Dropzone */}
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
                    void handleMediaFile(file);
                  }}
                  className={`rounded-[14px] border-2 border-dashed p-4 text-center transition-all ${
                    isDraggingFile
                      ? "border-sky-400 bg-sky-50/80"
                      : "border-sky-900/18 bg-white/45 hover:border-sky-300/80"
                  }`}
                >
                  {draft.mediaUrl && getSafeArtworkSrc(draft.mediaUrl) ? (
                    <div className="flex flex-col items-center gap-3">
                      <div className="relative flex max-h-56 w-full items-center justify-center rounded-xl border border-white/85 bg-white/70 p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getSafeArtworkSrc(draft.mediaUrl)!}
                          alt="Preview"
                          className="max-h-52 w-auto max-w-full rounded-lg object-contain"
                        />
                        {draft.isAnimated && (
                          <span className="absolute top-2.5 right-2.5 rounded-md bg-emerald-100/95 px-2 py-0.5 font-mono text-[9.5px] font-medium text-emerald-900">
                            GIF ANIMATED
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <label className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-white/85 bg-white/70 px-3 font-mono text-[10px] text-sky-950 hover:bg-white">
                          <span>{mediaBusy ? "Processing..." : "Replace File"}</span>
                          <input
                            type="file"
                            accept={ACCEPTED_ARTWORK_INPUT}
                            onChange={(e) => {
                              void handleMediaFile(e.target.files?.[0] ?? null);
                              e.target.value = "";
                            }}
                            className="sr-only"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              mediaUrl: "",
                              isAnimated: false,
                              aspectRatio: undefined,
                            }))
                          }
                          className="h-8 cursor-pointer rounded-lg border border-white/80 bg-white/55 px-3 font-mono text-[10px] text-rose-700 hover:bg-rose-50"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 py-3">
                      <p className="text-xs font-medium text-sky-950">
                        {mediaBusy
                          ? "Processing artwork..."
                          : "Drop image / GIF here, or press ⌘V to paste"}
                      </p>
                      <p className="font-mono text-[10px] font-light text-sky-900/60">
                        JPG · PNG · WebP (840px aspect preserved) · GIF (up to 1.2 MB locally)
                      </p>
                      <label className="aero-aqua-btn mt-1 inline-flex h-8 cursor-pointer items-center rounded-lg px-4 text-xs font-medium text-white">
                        <span className="relative z-10">Choose File</span>
                        <input
                          type="file"
                          accept={ACCEPTED_ARTWORK_INPUT}
                          onChange={(e) => {
                            void handleMediaFile(e.target.files?.[0] ?? null);
                            e.target.value = "";
                          }}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  )}

                  {/* Optional External URL Paste */}
                  <div className="mt-3 flex items-center gap-2 border-t border-white/65 pt-3">
                    <input
                      type="text"
                      value={draft.mediaUrl.startsWith("data:") ? "" : draft.mediaUrl}
                      onChange={(e) => {
                        setMediaError(null);
                        const val = e.target.value;
                        setDraft((p) => ({
                          ...p,
                          mediaUrl: val,
                          isAnimated: val.trim().toLowerCase().endsWith(".gif"),
                        }));
                      }}
                      placeholder="or paste https:// image or .gif URL..."
                      className="h-8 flex-1 rounded-lg border border-white/85 bg-white/65 px-2.5 text-xs font-light text-sky-950 outline-none"
                    />
                  </div>

                  {mediaError && (
                    <p className="mt-2 rounded-md border border-rose-200 bg-rose-50/80 px-2.5 py-1.5 text-left text-[11px] text-rose-700">
                      {mediaError}
                    </p>
                  )}
                </div>

                {/* Title + Visibility */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="work-title"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Title *
                    </label>
                    <input
                      id="work-title"
                      type="text"
                      value={draft.title}
                      onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                      placeholder="e.g. Glass Pear Study 01"
                      className="h-9 w-full rounded-lg border border-white/80 bg-white/60 px-3 text-xs font-light text-sky-950 outline-none focus:border-sky-300"
                    />
                  </div>

                  <div>
                    <span className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                      Visibility
                    </span>
                    <div className="inline-flex h-9 w-full rounded-lg border border-white/85 bg-white/55 p-0.5 font-mono text-[10px]">
                      <button
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, visibility: "public" }))}
                        className={`flex-1 cursor-pointer rounded-[6px] ${
                          draft.visibility === "public"
                            ? "bg-emerald-500/85 text-white"
                            : "text-sky-900/65"
                        }`}
                      >
                        🌐 Public
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, visibility: "private" }))}
                        className={`flex-1 cursor-pointer rounded-[6px] ${
                          draft.visibility === "private"
                            ? "bg-sky-900/90 text-white"
                            : "text-sky-900/65"
                        }`}
                      >
                        🔒 Private
                      </button>
                    </div>
                  </div>
                </div>

                {/* Category + Date */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <span className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                      Category
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {WORK_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              category: cat,
                              visibility:
                                !viewMode.editingId && cat === "wip" ? "private" : p.visibility,
                            }))
                          }
                          className={`cursor-pointer rounded-md border px-2 py-1 font-mono text-[10px] transition-all ${
                            draft.category === cat
                              ? "border-sky-300/90 bg-sky-100/80 font-normal text-sky-950"
                              : "border-white/70 bg-white/35 font-light text-sky-900/65 hover:bg-white/65"
                          }`}
                        >
                          {WORK_CATEGORY_LABELS[cat]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="work-date"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Date
                    </label>
                    <input
                      id="work-date"
                      type="date"
                      value={draft.date}
                      onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                      className="h-9 w-full rounded-lg border border-white/80 bg-white/60 px-3 font-mono text-xs text-sky-950 outline-none"
                    />
                  </div>
                </div>

                {/* Tool / Medium + External Link */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="work-tool"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Tool / Medium (Optional)
                    </label>
                    <input
                      id="work-tool"
                      type="text"
                      value={draft.tool}
                      onChange={(e) => setDraft((p) => ({ ...p, tool: e.target.value }))}
                      placeholder="e.g. Procreate, Blender, Aseprite"
                      className="h-9 w-full rounded-lg border border-white/80 bg-white/60 px-3 text-xs font-light text-sky-950 outline-none"
                    />
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {QUICK_TOOLS.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, tool: t }))}
                          className="cursor-pointer rounded border border-white/75 bg-white/45 px-1.5 py-0.5 font-mono text-[9px] text-sky-900/70 hover:bg-white"
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="work-link"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      External Post / Link (Optional)
                    </label>
                    <input
                      id="work-link"
                      type="url"
                      value={draft.sourceUrl}
                      onChange={(e) => setDraft((p) => ({ ...p, sourceUrl: e.target.value }))}
                      placeholder="https://..."
                      className="h-9 w-full rounded-lg border border-white/80 bg-white/60 px-3 text-xs font-light text-sky-950 outline-none"
                    />
                  </div>
                </div>

                {/* Note */}
                <div>
                  <label
                    htmlFor="work-note"
                    className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                  >
                    Note (Optional)
                  </label>
                  <textarea
                    id="work-note"
                    rows={3}
                    value={draft.note}
                    onChange={(e) => setDraft((p) => ({ ...p, note: e.target.value }))}
                    placeholder="Process notes, brush settings, or thoughts behind this piece..."
                    className="w-full rounded-lg border border-white/80 bg-white/60 px-3 py-2 text-xs leading-relaxed font-light text-sky-950 outline-none"
                  />
                </div>

                {/* Channels / Tags */}
                <div>
                  <span className="mb-1.5 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Channels / Tags
                  </span>
                  <div className="flex flex-wrap gap-1.5">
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
                          className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[10px] transition-all ${
                            active
                              ? "border-sky-300/90 bg-sky-100/75 font-normal text-sky-950"
                              : "border-white/65 bg-white/30 font-light text-sky-900/65 hover:bg-white/60"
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
                      placeholder="Add series / channel..."
                      className="h-8 w-44 rounded-lg border border-white/75 bg-white/45 px-2.5 text-xs font-light text-sky-950 outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTag}
                      className="h-8 cursor-pointer rounded-lg border border-white/75 bg-white/50 px-3 font-mono text-[10px] text-sky-950 hover:bg-white/80"
                    >
                      + Channel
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
                  <p className="rounded-lg border border-rose-200/80 bg-rose-50/70 px-3 py-2 text-xs text-rose-700">
                    {formError}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="submit"
                    className="aero-aqua-btn flex h-9 cursor-pointer items-center justify-center rounded-[10px] px-5 text-xs font-medium tracking-wide text-white transition-transform hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <span className="relative z-10">
                      {viewMode.editingId ? "Save Changes" : "Pin to Board"}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
