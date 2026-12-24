"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  formatMovieDate,
  formatRatingScore,
  PRESET_MOOD_TAGS,
  type MovieEntry,
  type MovieListType,
  type MovieSortBy,
} from "@/data/movies";
import type { MovieArchiveController, MovieDraftInput } from "@/hooks/useMovieArchive";
import { useRibbonSingleLine } from "@/hooks/useRibbonSingleLine";
import {
  ACCEPTED_IMAGE_INPUT,
  compressAspectImage,
  getSafeImageSrc,
  validateImageUrlInput,
} from "@/lib/archiveImage";
import { StarRatingDisplay } from "./StarRatingDisplay";

interface MovieArchiveModalProps {
  archive: MovieArchiveController;
  isAdmin: boolean;
  onClose: () => void;
}

type ModalViewMode =
  | { kind: "list" }
  | { kind: "detail"; movieId: string }
  | { kind: "form"; editingId: string | null };

interface FormDraft {
  list: MovieListType;
  title: string;
  director: string;
  date: string;
  year: string;
  rating: number;
  posterUrl: string;
  review: string;
  tags: string[];
  watchCount: number;
  isFavorite: boolean;
}

const SORT_OPTIONS: {
  value: MovieSortBy;
  shortLabel: string;
  fullLabel: string;
  watchedOnly?: boolean;
}[] = [
  { value: "date-desc", shortLabel: "Newest", fullLabel: "Order: Newest first" },
  { value: "date-asc", shortLabel: "Oldest", fullLabel: "Order: Oldest first" },
  {
    value: "rating-desc",
    shortLabel: "Rating ↓",
    fullLabel: "Rating: High → Low",
    watchedOnly: true,
  },
  {
    value: "rating-asc",
    shortLabel: "Rating ↑",
    fullLabel: "Rating: Low → High",
    watchedOnly: true,
  },
];

const COLLAPSED_MOOD_LIMIT = 4;

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function createEmptyDraft(defaultList: MovieListType): FormDraft {
  const today = getTodayIso();
  return {
    list: defaultList,
    title: "",
    director: "",
    date: today,
    year: today.slice(0, 4),
    rating: 4.0,
    posterUrl: "",
    review: "",
    tags: [],
    watchCount: defaultList === "watched" ? 1 : 0,
    isFavorite: false,
  };
}

function createDraftFromMovie(movie: MovieEntry): FormDraft {
  return {
    list: movie.list,
    title: movie.title,
    director: movie.director,
    date: movie.date || getTodayIso(),
    year: String(movie.year),
    rating: movie.rating ?? 4.0,
    posterUrl: movie.posterUrl ?? "",
    review: movie.review,
    tags: [...movie.tags],
    watchCount: movie.list === "watched" ? Math.max(1, movie.watchCount) : 0,
    isFavorite: movie.isFavorite,
  };
}

const RATING_STEPS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0];

export function MovieArchiveModal({ archive, isAdmin, onClose }: MovieArchiveModalProps) {
  const [activeList, setActiveList] = useState<MovieListType>("watched");
  const [selectedYear, setSelectedYear] = useState<number | "all">("all");
  const [selectedTag, setSelectedTag] = useState<string | "all">("all");
  const [moodsExpanded, setMoodsExpanded] = useState(false);
  const [sortBy, setSortBy] = useState<MovieSortBy>("date-desc");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<ModalViewMode>({ kind: "list" });

  // Compose / Edit form state (Admin only)
  const [draft, setDraft] = useState<FormDraft>(() => createEmptyDraft("watched"));
  const [ratingMenuOpen, setRatingMenuOpen] = useState(false);
  const [customTagInput, setCustomTagInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [posterError, setPosterError] = useState<string | null>(null);
  const [posterBusy, setPosterBusy] = useState(false);
  const [brokenPosterUrls, setBrokenPosterUrls] = useState<Set<string>>(() => new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Smooth exit animation state
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);
  const ratingMenuRef = useRef<HTMLDivElement | null>(null);

  const handleClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      onClose();
    }, 190);
  }, [isClosing, onClose]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (sortMenuOpen) {
        setSortMenuOpen(false);
        return;
      }
      if (ratingMenuOpen) {
        setRatingMenuOpen(false);
        return;
      }
      if (viewMode.kind !== "list") {
        setViewMode({ kind: "list" });
        setConfirmDeleteId(null);
      } else {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [viewMode.kind, sortMenuOpen, ratingMenuOpen, handleClose]);

  // Close custom glass dropdowns when clicking outside
  useEffect(() => {
    if (!sortMenuOpen && !ratingMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (sortMenuOpen && sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortMenuOpen(false);
      }
      if (
        ratingMenuOpen &&
        ratingMenuRef.current &&
        !ratingMenuRef.current.contains(e.target as Node)
      ) {
        setRatingMenuOpen(false);
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [sortMenuOpen, ratingMenuOpen]);

  const watchedCount = useMemo(
    () => archive.movies.filter((m) => m.list === "watched").length,
    [archive.movies],
  );
  const watchlistCount = useMemo(
    () => archive.movies.filter((m) => m.list === "watchlist").length,
    [archive.movies],
  );

  // Available years for the currently active list
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (const m of archive.movies) {
      if (m.list === activeList) {
        years.add(m.year);
      }
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [archive.movies, activeList]);

  // Available mood tags across the currently active list (sorted by frequency)
  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of archive.movies) {
      if (m.list !== activeList) continue;
      for (const t of m.tags) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  }, [archive.movies, activeList]);

  const effectiveYear: number | "all" =
    selectedYear !== "all" && availableYears.includes(selectedYear) ? selectedYear : "all";
  const effectiveTag: string | "all" =
    selectedTag !== "all" && availableTags.includes(selectedTag) ? selectedTag : "all";

  // Compact mood pills: show top 4 (+ active tag if outside top 4) unless expanded
  const visibleMoodTags = useMemo(() => {
    if (moodsExpanded || availableTags.length <= COLLAPSED_MOOD_LIMIT) {
      return availableTags;
    }
    const base = availableTags.slice(0, COLLAPSED_MOOD_LIMIT);
    if (effectiveTag !== "all" && !base.includes(effectiveTag)) {
      return [...base, effectiveTag];
    }
    return base;
  }, [availableTags, moodsExpanded, effectiveTag]);

  const hiddenMoodCount = Math.max(0, availableTags.length - visibleMoodTags.length);

  const { ribbonRef, yearGroupRef, tagGroupRef, isSingleLine } = useRibbonSingleLine(
    `${viewMode.kind}|${activeList}|${availableYears.join(",")}|${visibleMoodTags.join(",")}|${moodsExpanded}`,
  );
  const alignMoodsLeft = moodsExpanded || !isSingleLine;

  const effectiveSort: MovieSortBy =
    activeList === "watchlist" && (sortBy === "rating-desc" || sortBy === "rating-asc")
      ? "date-desc"
      : sortBy;

  const availableSortOptions = useMemo(
    () => SORT_OPTIONS.filter((opt) => !opt.watchedOnly || activeList === "watched"),
    [activeList],
  );

  const activeSortOption =
    availableSortOptions.find((opt) => opt.value === effectiveSort) ?? availableSortOptions[0];

  const filteredMovies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = archive.movies.filter((m) => {
      if (m.list !== activeList) return false;
      if (effectiveYear !== "all" && m.year !== effectiveYear) return false;
      if (effectiveTag !== "all" && !m.tags.includes(effectiveTag)) return false;
      if (favoritesOnly && !m.isFavorite) return false;
      if (q) {
        const hay = `${m.title} ${m.director} ${m.tags.join(" ")} ${m.review}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (effectiveSort === "date-desc") {
        const dateCmp = (b.date || "").localeCompare(a.date || "");
        return dateCmp !== 0 ? dateCmp : b.createdAt - a.createdAt;
      }
      if (effectiveSort === "date-asc") {
        const dateCmp = (a.date || "").localeCompare(b.date || "");
        return dateCmp !== 0 ? dateCmp : a.createdAt - b.createdAt;
      }
      if (effectiveSort === "rating-desc") {
        const ra = a.rating ?? -1;
        const rb = b.rating ?? -1;
        if (rb !== ra) return rb - ra;
        return (b.date || "").localeCompare(a.date || "");
      }
      const ra = a.rating ?? 99;
      const rb = b.rating ?? 99;
      if (ra !== rb) return ra - rb;
      return (b.date || "").localeCompare(a.date || "");
    });
  }, [
    archive.movies,
    activeList,
    effectiveYear,
    effectiveTag,
    favoritesOnly,
    searchQuery,
    effectiveSort,
  ]);

  const groupedByYear = useMemo(() => {
    const shouldGroup =
      effectiveYear === "all" && (effectiveSort === "date-desc" || effectiveSort === "date-asc");
    if (!shouldGroup) return null;

    const map = new Map<number, MovieEntry[]>();
    for (const movie of filteredMovies) {
      const bucket = map.get(movie.year) ?? [];
      bucket.push(movie);
      map.set(movie.year, bucket);
    }
    return Array.from(map.entries());
  }, [filteredMovies, effectiveYear, effectiveSort]);

  const activeDetailMovie =
    viewMode.kind === "detail"
      ? archive.movies.find((m) => m.id === viewMode.movieId) ?? null
      : null;

  // All custom tags persisted in user's permanent library + any newly added in current draft
  const allCustomTagsForForm = useMemo(() => {
    const presetSet = new Set<string>(PRESET_MOOD_TAGS);
    const merged = new Set<string>();
    for (const t of archive.savedCustomTags) {
      if (!presetSet.has(t)) merged.add(t);
    }
    for (const t of draft.tags) {
      if (!presetSet.has(t)) merged.add(t);
    }
    return Array.from(merged);
  }, [archive.savedCustomTags, draft.tags]);

  const openNewEntryForm = () => {
    if (!isAdmin) return;
    setDraft(createEmptyDraft(activeList));
    setCustomTagInput("");
    setFormError(null);
    setConfirmDeleteId(null);
    setSortMenuOpen(false);
    setViewMode({ kind: "form", editingId: null });
  };

  const openEditForm = (movie: MovieEntry) => {
    if (!isAdmin) return;
    setDraft(createDraftFromMovie(movie));
    setCustomTagInput("");
    setFormError(null);
    setConfirmDeleteId(null);
    setSortMenuOpen(false);
    setViewMode({ kind: "form", editingId: movie.id });
  };

  const toggleDraftTag = (tag: string) => {
    setDraft((prev) => {
      const exists = prev.tags.includes(tag);
      return {
        ...prev,
        tags: exists ? prev.tags.filter((t) => t !== tag) : [...prev.tags, tag],
      };
    });
  };

  const handleAddCustomTag = () => {
    const saved = archive.addCustomTag(customTagInput);
    if (!saved) return;
    setDraft((prev) => {
      if (prev.tags.includes(saved)) return prev;
      return { ...prev, tags: [...prev.tags, saved] };
    });
    setCustomTagInput("");
  };

  const handleRemovePermanentCustomTag = (tag: string) => {
    archive.removeSavedCustomTag(tag);
    setDraft((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tag),
    }));
  };

  const handlePosterUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPosterBusy(true);
    setPosterError(null);
    setFormError(null);
    try {
      const dataUrl = await compressAspectImage(file, undefined, {
        folder: "movies",
        visibility: "public",
      });
      setDraft((prev) => ({ ...prev, posterUrl: dataUrl }));
    } catch (err) {
      setPosterError(
        err instanceof Error
          ? err.message
          : "Could not process that image file. Try a JPG, PNG, or WebP.",
      );
    } finally {
      setPosterBusy(false);
      e.target.value = "";
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    const cleanTitle = draft.title.trim();
    const cleanDirector = draft.director.trim();
    if (!cleanTitle) {
      setFormError("Please enter a film title.");
      return;
    }

    const posterCheck = validateImageUrlInput(draft.posterUrl);
    if (!posterCheck.ok) {
      setPosterError(posterCheck.error);
      setFormError(posterCheck.error);
      return;
    }

    const parsedYear =
      Number.parseInt(draft.year, 10) ||
      Number.parseInt(draft.date.slice(0, 4), 10) ||
      new Date().getFullYear();

    const payload: MovieDraftInput = {
      list: draft.list,
      title: cleanTitle,
      director: cleanDirector || "Unknown Director",
      date: draft.date || getTodayIso(),
      year: Math.min(2100, Math.max(1900, parsedYear)),
      rating: draft.list === "watched" ? draft.rating : null,
      posterUrl: posterCheck.value || undefined,
      review: draft.review.trim(),
      tags: draft.tags,
      watchCount: draft.list === "watched" ? Math.max(1, draft.watchCount) : 0,
      isFavorite: draft.isFavorite,
    };

    if (viewMode.kind === "form" && viewMode.editingId) {
      archive.updateMovie(viewMode.editingId, payload);
      setActiveList(payload.list);
      setViewMode({ kind: "detail", movieId: viewMode.editingId });
    } else {
      const created = archive.addMovie(payload);
      setActiveList(payload.list);
      setSelectedYear("all");
      setSelectedTag("all");
      setViewMode({ kind: "detail", movieId: created.id });
    }
  };

  const handleDeleteMovie = (id: string) => {
    if (!isAdmin) return;
    archive.deleteMovie(id);
    setConfirmDeleteId(null);
    setViewMode({ kind: "list" });
  };

  const handleMarkAsWatched = (movie: MovieEntry) => {
    if (!isAdmin) return;
    const today = getTodayIso();
    archive.moveToWatched(movie.id, movie.rating ?? 4.0, today);
    setActiveList("watched");
  };

  const renderMovieRow = (movie: MovieEntry, index: number) => (
    <button
      key={movie.id}
      type="button"
      onClick={() => {
        setConfirmDeleteId(null);
        setSortMenuOpen(false);
        setViewMode({ kind: "detail", movieId: movie.id });
      }}
      className="group flex w-full cursor-pointer items-center gap-3 rounded-[10px] border border-white/60 bg-white/24 px-3.5 py-2.5 text-left transition-all duration-200 hover:border-white/90 hover:bg-white/48 hover:shadow-[0_6px_18px_-8px_rgba(24,108,140,0.22)] active:scale-[0.996]"
    >
      {/* Left Index + Favorite Dot */}
      <div className="flex w-10 shrink-0 items-center gap-1.5">
        <span className="font-mono text-[10px] font-light tabular-nums text-sky-900/45">
          {String(index + 1).padStart(2, "0")}
        </span>
        {movie.isFavorite ? (
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-3.5 w-3.5 text-emerald-500 drop-shadow-[0_0_6px_rgba(52,211,153,0.45)]"
            aria-label="Favorite"
          >
            <path d="M10 2.2L12.35 6.96L17.6 7.72L13.8 11.42L14.7 16.65L10 14.18L5.3 16.65L6.2 11.42L2.4 7.72L7.65 6.96L10 2.2Z" />
          </svg>
        ) : (
          <span className="h-1.5 w-1.5 rounded-full bg-sky-900/18 transition-colors group-hover:bg-sky-400/70" />
        )}
      </div>

      {/* Title + Director */}
      <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-2.5">
        <p className="truncate text-[13px] font-medium text-sky-950 group-hover:text-sky-900">
          {movie.title}
        </p>
        <p className="truncate text-[11px] font-light text-sky-900/62">{movie.director}</p>
      </div>

      {/* Subtle Mood Tags (max 2 on wider screens) */}
      {movie.tags.length > 0 && (
        <div className="hidden shrink-0 items-center gap-1 lg:flex">
          {movie.tags.slice(0, 2).map((tag) => (
            <span
              key={tag}
              className="rounded-md border border-white/65 bg-white/30 px-1.5 py-0.5 font-mono text-[9px] font-light text-sky-900/65"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Rewatch Badge (Watched 2+ times) */}
      {movie.list === "watched" && movie.watchCount >= 2 && (
        <span
          title={`Watched ${movie.watchCount} times`}
          className="shrink-0 rounded-md border border-emerald-200/80 bg-emerald-50/65 px-1.5 py-0.5 font-mono text-[10px] font-normal text-emerald-800"
        >
          ↻ ×{movie.watchCount}
        </span>
      )}

      {/* Rating (Watched only) */}
      {movie.list === "watched" && (
        <div className="flex shrink-0 items-center gap-1.5 rounded-md border border-white/65 bg-white/32 px-2 py-0.5">
          <span className="hidden sm:inline-flex">
            <StarRatingDisplay rating={movie.rating ?? 0} size="sm" />
          </span>
          <span className="font-mono text-[11px] font-normal tabular-nums text-sky-950">
            <span className="mr-0.5 text-sky-500 sm:hidden">★</span>
            {formatRatingScore(movie.rating)}
          </span>
        </div>
      )}

      {/* Date */}
      <span className="hidden w-[78px] shrink-0 text-right font-mono text-[11px] font-light tabular-nums text-sky-900/60 sm:inline-block">
        {formatMovieDate(movie.date)}
      </span>

      {/* Open Arrow */}
      <svg
        viewBox="0 0 16 16"
        fill="none"
        className="h-3.5 w-3.5 shrink-0 text-sky-900/35 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-sky-700"
        aria-hidden="true"
      >
        <path
          d="M6 3.5L10.5 8L6 12.5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-sky-50/32 p-2.5 backdrop-blur-[10px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Cinema Archive"
    >
      {/* Large Y2K / Near-Future Crystal Glass Window */}
      <div
        className={`aero-window flex h-[90dvh] max-h-[840px] w-full max-w-[1020px] flex-col overflow-hidden rounded-2xl ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Window Title Bar */}
        <header className="aero-window-header flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {/* Y2K Optical Disc Badge */}
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/90 bg-gradient-to-br from-white/85 via-sky-200/75 to-emerald-200/75 shadow-[0_2px_10px_rgba(14,165,233,0.22),inset_0_1px_1px_rgba(255,255,255,1)]">
              <span className="h-2.5 w-2.5 rounded-full border border-sky-400/50 bg-white/90" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-xl leading-none font-normal tracking-wide text-sky-950 sm:text-2xl">
                  Cinema Archive
                </h2>
                <span className="hidden rounded-md border border-white/70 bg-white/35 px-2 py-0.5 font-mono text-[10px] font-light tracking-wider text-sky-900/70 sm:inline-block">
                  {String(archive.movies.length).padStart(2, "0")} LOGS
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] font-light text-sky-900/58">
                C:\SugarFreeHouse\House\Cinema.app
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Admin-Only Touch Tab: Log New Film (hidden completely for non-admin visitors) */}
            {isAdmin && viewMode.kind !== "form" && (
              <button
                type="button"
                onClick={openNewEntryForm}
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
                <span className="relative z-10">Log Film</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Cinema Archive"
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

        {/* === VIEW 1: CLEAN INDEX LIST (No giant posters — serene Y2K catalog) === */}
        {viewMode.kind === "list" && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Top Controls: Watched/Watchlist + Favorites + Custom Glass Sort + Search */}
            <div className="shrink-0 space-y-2.5 border-b border-white/55 bg-white/14 px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {/* Watched / Watchlist Segmented Glass Tabs */}
                <div className="inline-flex rounded-[10px] border border-white/70 bg-white/25 p-1 shadow-[inset_0_1px_1px_rgba(255,255,255,0.75)]">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveList("watched");
                      setSelectedYear("all");
                      setSelectedTag("all");
                      setMoodsExpanded(false);
                    }}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                      activeList === "watched"
                        ? "bg-white/75 text-sky-950 shadow-sm"
                        : "text-sky-900/65 hover:text-sky-950"
                    }`}
                  >
                    <span>Watched</span>
                    <span className="font-mono text-[10px] font-light text-sky-900/60">
                      {watchedCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveList("watchlist");
                      setSelectedYear("all");
                      setSelectedTag("all");
                      setMoodsExpanded(false);
                    }}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                      activeList === "watchlist"
                        ? "bg-white/75 text-sky-950 shadow-sm"
                        : "text-sky-900/65 hover:text-sky-950"
                    }`}
                  >
                    <span>Watchlist</span>
                    <span className="font-mono text-[10px] font-light text-sky-900/60">
                      {watchlistCount}
                    </span>
                  </button>
                </div>

                {/* Right Toolbar: Favorites + Custom Glass Sort Dropdown + Search */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Favorites Filter */}
                  <button
                    type="button"
                    onClick={() => setFavoritesOnly((prev) => !prev)}
                    aria-pressed={favoritesOnly}
                    className={`flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-all ${
                      favoritesOnly
                        ? "border-emerald-300/90 bg-gradient-to-b from-lime-100/80 to-emerald-200/70 text-emerald-950 shadow-[0_0_12px_rgba(52,211,153,0.28)]"
                        : "border-white/65 bg-white/25 text-sky-900/75 hover:bg-white/48"
                    }`}
                  >
                    <svg
                      viewBox="0 0 20 20"
                      fill={favoritesOnly ? "currentColor" : "none"}
                      stroke="currentColor"
                      strokeWidth="1.6"
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    >
                      <path d="M10 2.6L12.25 7.15L17.25 7.88L13.62 11.42L14.48 16.4L10 14.05L5.52 16.4L6.38 11.42L2.75 7.88L7.75 7.15L10 2.6Z" />
                    </svg>
                    <span>Favorites</span>
                  </button>

                  {/* Custom Glass Sort Menu (never clips text on narrow viewports) */}
                  <div ref={sortMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setSortMenuOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={sortMenuOpen}
                      aria-label="Sort movies"
                      className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/65 bg-white/30 px-2.5 font-mono text-[11px] font-light whitespace-nowrap text-sky-950 transition-colors hover:bg-white/52"
                    >
                      <span className="text-sky-900/55">Sort:</span>
                      <span className="font-normal">{activeSortOption.shortLabel}</span>
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        className={`h-3 w-3 text-sky-900/60 transition-transform duration-200 ${
                          sortMenuOpen ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      >
                        <path
                          d="M4 6L8 10L12 6"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>

                    {sortMenuOpen && (
                      <div
                        role="listbox"
                        aria-label="Sort options"
                        className="animate-fade-soft absolute right-0 z-30 mt-1.5 min-w-[186px] rounded-xl border border-white/90 bg-white/94 p-1 shadow-[0_14px_34px_-8px_rgba(20,76,104,0.22),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-2xl"
                      >
                        {availableSortOptions.map((opt) => {
                          const selected = opt.value === effectiveSort;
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
                              className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left font-mono text-[11px] whitespace-nowrap transition-colors ${
                                selected
                                  ? "bg-sky-100/80 font-normal text-sky-950"
                                  : "font-light text-sky-900/80 hover:bg-white/80 hover:text-sky-950"
                              }`}
                            >
                              <span>{opt.fullLabel}</span>
                              {selected && (
                                <span className="text-emerald-600" aria-hidden="true">
                                  ✓
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Compact Search */}
                  <div className="relative">
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter title / director..."
                      aria-label="Search movies"
                      className="h-8 w-36 rounded-lg border border-white/65 bg-white/28 px-2.5 text-[15px] font-light text-sky-950 placeholder:text-sky-900/45 outline-none transition-all focus:w-44 focus:border-sky-400 focus:bg-white/55 sm:w-40 sm:text-xs sm:focus:w-48"
                    />
                  </div>
                </div>
              </div>

              {/* Filter Ribbons: Year (left) + Collapsible Mood Tags (right when single line, auto left-aligned on 2 lines) */}
              <div
                ref={ribbonRef}
                className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2"
              >
                {/* Year Filter Ribbon (Active on BOTH Watched & Watchlist) */}
                <div
                  ref={yearGroupRef}
                  className="flex max-w-full min-w-0 flex-wrap items-center gap-1.5"
                >
                  <span className="mr-0.5 shrink-0 font-mono text-[10px] font-light tracking-wider text-sky-900/50 uppercase">
                    Year
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedYear("all")}
                    className={`shrink-0 cursor-pointer rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-light transition-all ${
                      effectiveYear === "all"
                        ? "border-white/90 bg-white/70 font-normal text-sky-950 shadow-xs"
                        : "border-white/50 bg-white/18 text-sky-900/65 hover:bg-white/40"
                    }`}
                  >
                    All
                  </button>
                  {availableYears.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setSelectedYear(yr)}
                      className={`shrink-0 cursor-pointer rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-light transition-all ${
                        effectiveYear === yr
                          ? "border-white/90 bg-white/70 font-normal text-sky-950 shadow-xs"
                          : "border-white/50 bg-white/18 text-sky-900/65 hover:bg-white/40"
                      }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>

                {/* Collapsible Mood Tag Filter Ribbon (right when single line, left-aligned when 2 lines or expanded) */}
                {availableTags.length > 0 && (
                  <div
                    ref={tagGroupRef}
                    className={`flex max-w-full min-w-0 flex-wrap items-center gap-1.5 ${
                      alignMoodsLeft ? "w-full justify-start" : "ml-auto justify-end"
                    }`}
                  >
                    <span className="mr-0.5 shrink-0 font-mono text-[10px] font-light tracking-wider text-sky-900/50 uppercase">
                      Mood
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedTag("all")}
                      className={`shrink-0 cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[10px] font-light transition-all ${
                        effectiveTag === "all"
                          ? "border-white/90 bg-white/70 font-normal text-sky-950 shadow-xs"
                          : "border-white/50 bg-white/18 text-sky-900/65 hover:bg-white/40"
                      }`}
                    >
                      All
                    </button>
                    {visibleMoodTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSelectedTag((prev) => (prev === tag ? "all" : tag))}
                        className={`shrink-0 cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[10px] font-light transition-all ${
                          effectiveTag === tag
                            ? "border-sky-300/90 bg-sky-100/75 font-normal text-sky-950 shadow-xs"
                            : "border-white/50 bg-white/18 text-sky-900/65 hover:bg-white/40"
                        }`}
                      >
                        #{tag}
                      </button>
                    ))}
                    {availableTags.length > COLLAPSED_MOOD_LIMIT && (
                      <button
                        type="button"
                        onClick={() => setMoodsExpanded((prev) => !prev)}
                        className="shrink-0 cursor-pointer rounded-md border border-white/65 bg-white/32 px-2 py-0.5 font-mono text-[10px] font-normal text-sky-900/75 transition-colors hover:bg-white/60"
                      >
                        {moodsExpanded ? "Less ▴" : `+${hiddenMoodCount} more ▾`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Index Column Header */}
            <div className="hidden shrink-0 items-center gap-3 border-b border-white/40 px-7 py-2 font-mono text-[10px] font-light tracking-wider text-sky-900/50 uppercase sm:flex">
              <span className="w-10">No.</span>
              <span className="flex-1">Title / Director</span>
              {activeList === "watched" && <span className="w-28 text-center">Rating</span>}
              <span className="w-[78px] text-right">Date</span>
              <span className="w-3.5" />
            </div>

            {/* Scrollable Clean Movie Index */}
            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 sm:px-5">
              {filteredMovies.length === 0 ? (
                <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-white/65 bg-white/14 p-8 text-center">
                  <p className="font-display text-xl text-sky-950/80">No films in this view</p>
                  <p className="mt-1 text-xs font-light text-sky-900/60">
                    {favoritesOnly || effectiveTag !== "all"
                      ? "No films match the current mood or favorite filter."
                      : isAdmin
                        ? 'Click "+ Log Film" to archive your first entry here.'
                        : "Try switching filters or clearing the search."}
                  </p>
                </div>
              ) : groupedByYear ? (
                <div className="space-y-5">
                  {groupedByYear.map(([yr, items]) => (
                    <section key={yr} className="space-y-2">
                      <div className="flex items-center gap-2.5 px-1">
                        <span className="font-display text-lg leading-none text-sky-950">
                          {yr}
                        </span>
                        <span className="font-mono text-[10px] font-light text-sky-900/50">
                          {String(items.length).padStart(2, "0")}{" "}
                          {items.length === 1 ? "film" : "films"}
                        </span>
                        <div className="h-px flex-1 bg-gradient-to-r from-white/75 to-transparent" />
                      </div>
                      <div className="space-y-1.5">
                        {items.map((movie, i) => renderMovieRow(movie, i))}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {filteredMovies.map((movie, i) => renderMovieRow(movie, i))}
                </div>
              )}
            </div>

            {/* Subtle Y2K Status Footer */}
            <footer className="flex shrink-0 items-center justify-between border-t border-white/50 bg-white/12 px-4 py-2 font-mono text-[10px] font-light text-sky-900/58 sm:px-5">
              <span>
                Showing {filteredMovies.length} · Select a film to view poster &amp; essay
              </span>
              <span>{isAdmin ? "OWNER MODE · EDIT ENABLED" : "READ-ONLY ARCHIVE"}</span>
            </footer>
          </div>
        )}

        {/* === VIEW 2: INDIVIDUAL MOVIE DETAIL (Poster + Full Long-Form Essay) === */}
        {viewMode.kind === "detail" && activeDetailMovie && (
          <div className="animate-fade-soft flex min-h-0 flex-1 flex-col">
            {/* Detail Subheader */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/50 bg-white/14 px-4 py-2.5 sm:px-5">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteId(null);
                  setViewMode({ kind: "list" });
                }}
                className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-white/70 bg-white/38 px-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-white/68 active:scale-95"
              >
                <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                  <path
                    d="M10 3.5L5.5 8L10 12.5"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Back to Index</span>
              </button>

              {/* Admin-Only Action Bar */}
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => archive.toggleFavorite(activeDetailMovie.id)}
                    className={`flex h-7 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-all ${
                      activeDetailMovie.isFavorite
                        ? "border-emerald-300/90 bg-emerald-100/75 text-emerald-950"
                        : "border-white/70 bg-white/35 text-sky-900/80 hover:bg-white/60"
                    }`}
                  >
                    <span>{activeDetailMovie.isFavorite ? "★ Favorited" : "☆ Favorite"}</span>
                  </button>

                  {activeDetailMovie.list === "watched" && (
                    <button
                      type="button"
                      onClick={() => archive.incrementWatchCount(activeDetailMovie.id)}
                      className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-white/70 bg-white/35 px-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-white/65"
                    >
                      <span>↻ +1 Rewatch</span>
                    </button>
                  )}

                  {activeDetailMovie.list === "watchlist" && (
                    <button
                      type="button"
                      onClick={() => handleMarkAsWatched(activeDetailMovie)}
                      className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-sky-300/85 bg-sky-100/70 px-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-sky-200/75"
                    >
                      <span>Move to Watched</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditForm(activeDetailMovie)}
                    className="flex h-7 cursor-pointer items-center rounded-lg border border-white/70 bg-white/35 px-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-white/65"
                  >
                    Edit
                  </button>

                  {confirmDeleteId === activeDetailMovie.id ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteMovie(activeDetailMovie.id)}
                      className="flex h-7 cursor-pointer items-center rounded-lg border border-rose-300 bg-rose-500/85 px-2.5 text-xs font-medium text-white transition-all hover:bg-rose-500"
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeDetailMovie.id)}
                      className="flex h-7 cursor-pointer items-center rounded-lg border border-white/70 bg-white/25 px-2.5 text-xs font-medium text-rose-700/85 transition-all hover:border-rose-300 hover:bg-rose-50/75"
                    >
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Scrollable Two-Column Poster + Editorial Essay Body */}
            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7">
              <div className="mx-auto grid max-w-[880px] grid-cols-1 gap-7 md:grid-cols-[240px_minmax(0,1fr)] md:gap-9">
                {/* Left: Glass Poster Jewel Case (ONLY shown here in individual detail!) */}
                <div className="mx-auto w-[210px] md:mx-0 md:w-full">
                  <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[14px] border border-white/85 bg-gradient-to-br from-white/65 via-sky-50/50 to-emerald-50/45 shadow-[0_18px_40px_-14px_rgba(20,82,110,0.24),inset_0_1px_1px_rgba(255,255,255,0.98)]">
                    {(() => {
                      const safeSrc = getSafeImageSrc(activeDetailMovie.posterUrl);
                      return safeSrc && !brokenPosterUrls.has(safeSrc) ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={safeSrc}
                          alt={`${activeDetailMovie.title} poster`}
                          onError={() =>
                            setBrokenPosterUrls((prev) => new Set(prev).add(safeSrc))
                          }
                          className="h-full w-full object-contain"
                        />
                      ) : (
                      /* Minimal Y2K Glass Optical Disc Sleeve Placeholder */
                      <div className="relative flex h-full w-full flex-col justify-between p-4">
                        <div className="flex items-center justify-between font-mono text-[9px] font-light tracking-widest text-sky-900/50 uppercase">
                          <span>SFH-DVD</span>
                          <span>{activeDetailMovie.year}</span>
                        </div>
                        <div className="relative mx-auto flex h-24 w-24 items-center justify-center rounded-full border border-white/85 bg-gradient-to-tr from-sky-200/55 via-white/70 to-emerald-200/55 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95)]">
                          <div className="h-7 w-7 rounded-full border border-white/90 bg-white/75" />
                        </div>
                        <div className="space-y-0.5 text-center">
                          <p className="line-clamp-2 font-display text-lg leading-tight text-sky-950">
                            {activeDetailMovie.title}
                          </p>
                          <p className="truncate font-mono text-[10px] font-light text-sky-900/60">
                            {activeDetailMovie.director}
                          </p>
                        </div>
                      </div>
                    );
                    })()}
                    {/* Subtle Y2K Glass Sheen Overlay */}
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/30 to-transparent" />
                  </div>

                  {/* Quick Spec Strip under Poster */}
                  <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[10px] font-light">
                    <div className="rounded-lg border border-white/65 bg-white/25 px-2.5 py-2 text-center">
                      <p className="text-sky-900/50 uppercase">Year</p>
                      <p className="mt-0.5 text-xs font-normal text-sky-950">
                        {activeDetailMovie.year}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/65 bg-white/25 px-2.5 py-2 text-center">
                      <p className="text-sky-900/50 uppercase">
                        {activeDetailMovie.list === "watched" ? "Watched" : "Added"}
                      </p>
                      <p className="mt-0.5 text-xs font-normal text-sky-950">
                        {formatMovieDate(activeDetailMovie.date)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right: Metadata + Mood Tags + Long-Form Essay */}
                <article className="min-w-0 space-y-5">
                  <div className="space-y-2.5 border-b border-white/55 pb-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider uppercase ${
                          activeDetailMovie.list === "watched"
                            ? "border-sky-200/85 bg-sky-50/70 text-sky-800"
                            : "border-white/75 bg-white/40 text-sky-900/75"
                        }`}
                      >
                        {activeDetailMovie.list === "watched" ? "Watched" : "Watchlist"}
                      </span>
                      {activeDetailMovie.list === "watched" &&
                        activeDetailMovie.watchCount >= 2 && (
                          <span className="rounded-md border border-emerald-200/85 bg-emerald-50/70 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-800">
                            ↻ Rewatch ×{activeDetailMovie.watchCount}
                          </span>
                        )}
                      {activeDetailMovie.isFavorite && (
                        <span className="rounded-md border border-emerald-200/85 bg-emerald-50/75 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-800">
                          ★ Favorite Pick
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-3xl leading-tight font-normal text-sky-950 sm:text-4xl">
                      {activeDetailMovie.title}
                    </h3>

                    <p className="text-xs font-light text-sky-900/72 sm:text-sm">
                      Directed by{" "}
                      <span className="font-medium text-sky-950">
                        {activeDetailMovie.director}
                      </span>
                    </p>

                    {activeDetailMovie.list === "watched" && activeDetailMovie.rating !== null && (
                      <div className="flex items-center gap-2.5 pt-1">
                        <StarRatingDisplay rating={activeDetailMovie.rating} size="md" />
                        <span className="font-mono text-sm font-normal text-sky-950">
                          {formatRatingScore(activeDetailMovie.rating)}{" "}
                          <span className="text-xs font-light text-sky-900/45">/ 5.0</span>
                        </span>
                      </div>
                    )}

                    {/* Mood Tags (clickable to filter list by that mood) */}
                    {activeDetailMovie.tags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                        {activeDetailMovie.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              setActiveList(activeDetailMovie.list);
                              setSelectedTag(tag);
                              setViewMode({ kind: "list" });
                            }}
                            title={`Filter by #${tag}`}
                            className="cursor-pointer rounded-md border border-white/75 bg-white/35 px-2 py-0.5 font-mono text-[10px] font-light text-sky-900/80 transition-colors hover:border-sky-300 hover:bg-sky-50/75"
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Long-Form Prose Review / Essay */}
                  <div className="space-y-2">
                    <p className="font-mono text-[10px] font-light tracking-widest text-sky-900/50 uppercase">
                      {activeDetailMovie.list === "watched" ? "Review / Notes" : "Watchlist Memo"}
                    </p>
                    {activeDetailMovie.review ? (
                      <div className="rounded-[12px] border border-white/65 bg-white/26 p-4 text-[13.5px] leading-[1.85] font-light whitespace-pre-line text-sky-950/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.72)] sm:p-5">
                        {activeDetailMovie.review}
                      </div>
                    ) : (
                      <p className="rounded-[12px] border border-dashed border-white/60 bg-white/14 px-4 py-6 text-center text-xs font-light text-sky-900/55">
                        No review written yet.
                      </p>
                    )}
                  </div>
                </article>
              </div>
            </div>
          </div>
        )}

        {/* === VIEW 3: ADMIN COMPOSE / EDIT FORM (Only reachable when logged in) === */}
        {viewMode.kind === "form" && isAdmin && (
          <div className="animate-fade-soft flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 items-center justify-between border-b border-white/50 bg-white/14 px-4 py-2.5 sm:px-5">
              <button
                type="button"
                onClick={() => {
                  if (viewMode.editingId) {
                    setViewMode({ kind: "detail", movieId: viewMode.editingId });
                  } else {
                    setViewMode({ kind: "list" });
                  }
                }}
                className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-white/70 bg-white/38 px-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-white/68"
              >
                <span>Cancel</span>
              </button>
              <span className="font-mono text-[11px] font-light tracking-wider text-sky-900/65 uppercase">
                {viewMode.editingId ? "Edit Film Entry" : "New Film Log"}
              </span>
              <span className="w-14" />
            </div>

            <form
              onSubmit={handleSubmitForm}
              className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6"
            >
              <div className="mx-auto max-w-[780px] space-y-5">
                {/* List Type + Watch Count (Rewatch) + Favorite Row */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex rounded-[10px] border border-white/70 bg-white/25 p-1">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          list: "watched",
                          watchCount: Math.max(1, prev.watchCount),
                        }))
                      }
                      className={`cursor-pointer rounded-lg px-3.5 py-1 text-xs font-medium transition-all ${
                        draft.list === "watched"
                          ? "bg-white/80 text-sky-950 shadow-xs"
                          : "text-sky-900/65 hover:text-sky-950"
                      }`}
                    >
                      Watched
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, list: "watchlist" }))}
                      className={`cursor-pointer rounded-lg px-3.5 py-1 text-xs font-medium transition-all ${
                        draft.list === "watchlist"
                          ? "bg-white/80 text-sky-950 shadow-xs"
                          : "text-sky-900/65 hover:text-sky-950"
                      }`}
                    >
                      Watchlist
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Rewatch Stepper (Watched only) */}
                    {draft.list === "watched" && (
                      <div className="flex h-8 items-center gap-1 rounded-lg border border-white/70 bg-white/30 px-2 font-mono text-[11px] text-sky-950">
                        <span className="mr-1 text-[10px] font-light text-sky-900/60">
                          {draft.watchCount >= 2 ? "Rewatch" : "Views"}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              watchCount: Math.max(1, prev.watchCount - 1),
                            }))
                          }
                          aria-label="Decrease watch count"
                          className="flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-white/70 bg-white/45 text-xs hover:bg-white/80"
                        >
                          −
                        </button>
                        <span className="min-w-[26px] text-center font-normal tabular-nums">
                          ×{Math.max(1, draft.watchCount)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              watchCount: Math.min(99, Math.max(1, prev.watchCount) + 1),
                            }))
                          }
                          aria-label="Increase watch count"
                          className="flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-white/70 bg-white/45 text-xs hover:bg-white/80"
                        >
                          +
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, isFavorite: !prev.isFavorite }))
                      }
                      className={`flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-all ${
                        draft.isFavorite
                          ? "border-emerald-300/90 bg-emerald-100/75 text-emerald-950"
                          : "border-white/70 bg-white/30 text-sky-900/75 hover:bg-white/55"
                      }`}
                    >
                      <span>{draft.isFavorite ? "★ Favorite Pick" : "☆ Mark Favorite"}</span>
                    </button>
                  </div>
                </div>

                {/* Title & Director */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="movie-title-input"
                      className="block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Film Title *
                    </label>
                    <input
                      id="movie-title-input"
                      type="text"
                      value={draft.title}
                      onChange={(e) => {
                        setDraft((prev) => ({ ...prev, title: e.target.value }));
                        setFormError(null);
                      }}
                      placeholder="e.g. All About Lily Chou-Chou"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="movie-director-input"
                      className="block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Director
                    </label>
                    <input
                      id="movie-director-input"
                      type="text"
                      value={draft.director}
                      onChange={(e) => setDraft((prev) => ({ ...prev, director: e.target.value }))}
                      placeholder="e.g. Shunji Iwai"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>
                </div>

                {/* Date & Year & Rating */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="movie-date-input"
                      className="block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      {draft.list === "watched" ? "Watched Date" : "Added Date"}
                    </label>
                    <input
                      id="movie-date-input"
                      type="date"
                      value={draft.date}
                      onChange={(e) => {
                        const nextDate = e.target.value;
                        const nextYr = nextDate.slice(0, 4);
                        setDraft((prev) => ({
                          ...prev,
                          date: nextDate,
                          year: nextYr.length === 4 ? nextYr : prev.year,
                        }));
                      }}
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 font-mono text-[15px] font-light text-sky-950 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="movie-year-input"
                      className="block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Category Year
                    </label>
                    <input
                      id="movie-year-input"
                      type="number"
                      min={1900}
                      max={2100}
                      value={draft.year}
                      onChange={(e) => setDraft((prev) => ({ ...prev, year: e.target.value }))}
                      placeholder="2026"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 font-mono text-[15px] font-light text-sky-950 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>

                  {draft.list === "watched" && (
                    <div ref={ratingMenuRef} className="relative space-y-1">
                      <span className="block truncate font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                        Rating · {draft.rating.toFixed(1)} / 5.0
                      </span>
                      <button
                        type="button"
                        onClick={() => setRatingMenuOpen((prev) => !prev)}
                        aria-haspopup="listbox"
                        aria-expanded={ratingMenuOpen}
                        aria-label="Rating score"
                        className={`flex h-9 w-full cursor-pointer items-center justify-between gap-1.5 rounded-lg border px-2.5 text-left font-mono text-xs text-sky-950 transition-colors outline-none ${
                          ratingMenuOpen
                            ? "border-sky-400 bg-white/65"
                            : "border-white/75 bg-white/38 hover:bg-white/55"
                        }`}
                      >
                        <span className="tabular-nums">★ {draft.rating.toFixed(1)}</span>
                        <span className="flex shrink-0 items-center gap-1">
                          <StarRatingDisplay rating={draft.rating} size="sm" />
                          <svg
                            viewBox="0 0 16 16"
                            fill="none"
                            className={`h-3 w-3 text-sky-900/55 transition-transform duration-200 ${
                              ratingMenuOpen ? "rotate-180" : ""
                            }`}
                            aria-hidden="true"
                          >
                            <path
                              d="M4 6L8 10L12 6"
                              stroke="currentColor"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </button>

                      {ratingMenuOpen && (
                        <div
                          role="listbox"
                          aria-label="Rating options"
                          className="aero-scroll animate-fade-soft absolute right-0 left-0 z-30 mt-1.5 max-h-48 overflow-y-auto rounded-xl border border-white/90 bg-white/95 p-1 shadow-[0_14px_34px_-8px_rgba(20,76,104,0.22),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-2xl"
                        >
                          {[...RATING_STEPS].reverse().map((score) => {
                            const selected = score === draft.rating;
                            return (
                              <button
                                key={score}
                                type="button"
                                role="option"
                                aria-selected={selected}
                                onClick={() => {
                                  setDraft((prev) => ({ ...prev, rating: score }));
                                  setRatingMenuOpen(false);
                                }}
                                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 font-mono text-xs transition-colors ${
                                  selected
                                    ? "bg-sky-100/85 font-normal text-sky-950"
                                    : "font-light text-sky-900/80 hover:bg-sky-50/70 hover:text-sky-950"
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <span className="tabular-nums">{score.toFixed(1)}</span>
                                  <StarRatingDisplay rating={score} size="sm" />
                                </span>
                                {selected && (
                                  <span className="text-emerald-600" aria-hidden="true">
                                    ✓
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Mood / Atmosphere Tags (Preset chips + Permanent Custom Tag Library) */}
                <div className="space-y-2.5 rounded-[12px] border border-white/65 bg-white/22 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                      Mood / Vibe Tags (Custom tags save permanently)
                    </span>
                    <span className="font-mono text-[10px] font-light text-sky-900/50">
                      {draft.tags.length} selected
                    </span>
                  </div>

                  {/* Preset Mood Chips + Permanently Saved Custom Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_MOOD_TAGS.map((tag) => {
                      const active = draft.tags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleDraftTag(tag)}
                          className={`cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[11px] font-light transition-all ${
                            active
                              ? "border-sky-300/95 bg-sky-100/80 font-normal text-sky-950 shadow-xs"
                              : "border-white/65 bg-white/26 text-sky-900/70 hover:bg-white/50"
                          }`}
                        >
                          #{tag}
                        </button>
                      );
                    })}

                    {/* User's Saved Custom Tags (reusable across all future entries) */}
                    {allCustomTagsForForm.map((tag) => {
                      const active = draft.tags.includes(tag);
                      return (
                        <div
                          key={tag}
                          className={`inline-flex items-center overflow-hidden rounded-md border font-mono text-[11px] transition-all ${
                            active
                              ? "border-emerald-300/90 bg-emerald-100/75 font-normal text-emerald-950 shadow-xs"
                              : "border-emerald-200/70 bg-white/30 font-light text-sky-900/75 hover:bg-white/55"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleDraftTag(tag)}
                            className="cursor-pointer py-1 pr-1.5 pl-2.5"
                          >
                            #{tag}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemovePermanentCustomTag(tag)}
                            aria-label={`Delete saved tag ${tag}`}
                            title="Remove from saved tags"
                            className="cursor-pointer px-1.5 py-1 text-[10px] text-sky-900/45 hover:bg-rose-100/70 hover:text-rose-700"
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add Custom Mood Tag Input */}
                  <div className="flex items-center gap-2 pt-0.5">
                    <input
                      type="text"
                      maxLength={24}
                      value={customTagInput}
                      onChange={(e) => setCustomTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          handleAddCustomTag();
                        }
                      }}
                      placeholder="Create a reusable custom tag (e.g. rainy, beach, midnight)..."
                      aria-label="Add custom mood tag"
                      className="h-8 min-w-0 flex-1 rounded-lg border border-white/70 bg-white/35 px-2.5 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTag}
                      className="h-8 shrink-0 cursor-pointer rounded-lg border border-white/80 bg-white/48 px-3 text-xs font-medium text-sky-950 transition-all hover:bg-white/78 active:scale-95"
                    >
                      + Save Tag
                    </button>
                  </div>
                </div>

                {/* Poster Upload / URL Section */}
                <div className="space-y-2 rounded-[12px] border border-white/65 bg-white/22 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                      Poster Image (Shown only in detail view)
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={ACCEPTED_IMAGE_INPUT}
                        onChange={handlePosterUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={posterBusy}
                        onClick={() => fileInputRef.current?.click()}
                        className="cursor-pointer rounded-md border border-white/80 bg-white/48 px-2.5 py-1 text-[11px] font-medium text-sky-950 transition-all hover:bg-white/75 disabled:opacity-50"
                      >
                        {posterBusy ? "Optimizing..." : "Upload Image"}
                      </button>
                      {draft.posterUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setPosterError(null);
                            setDraft((prev) => ({ ...prev, posterUrl: "" }));
                          }}
                          className="cursor-pointer rounded-md border border-white/65 bg-white/25 px-2 py-1 text-[11px] text-rose-700 hover:bg-rose-50/75"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {(() => {
                      const previewSrc = getSafeImageSrc(draft.posterUrl);
                      return previewSrc && !brokenPosterUrls.has(previewSrc) ? (
                        <div className="h-16 w-11 shrink-0 overflow-hidden rounded-md border border-white/80 bg-white/40">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={previewSrc}
                            alt="Poster preview"
                            onError={() =>
                              setBrokenPosterUrls((prev) => new Set(prev).add(previewSrc))
                            }
                            className="h-full w-full object-contain"
                          />
                        </div>
                      ) : null;
                    })()}
                    <input
                      type="url"
                      value={draft.posterUrl.startsWith("data:") ? "" : draft.posterUrl}
                      onChange={(e) => {
                        setPosterError(null);
                        setDraft((prev) => ({ ...prev, posterUrl: e.target.value }));
                      }}
                      placeholder={
                        draft.posterUrl.startsWith("data:")
                          ? "Uploaded poster ready (or paste an image URL to replace)"
                          : "Or paste poster image URL (https://...)"
                      }
                      aria-label="Poster image URL"
                      className="h-9 min-w-0 flex-1 rounded-lg border border-white/70 bg-white/35 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>
                  {posterError && (
                    <p className="rounded-md border border-rose-200/80 bg-rose-50/70 px-2.5 py-1.5 text-[11px] text-rose-700">
                      {posterError}
                    </p>
                  )}
                </div>

                {/* Long-Form Review Textarea */}
                <div className="space-y-1">
                  <label
                    htmlFor="movie-review-input"
                    className="block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                  >
                    {draft.list === "watched"
                      ? "Review / Essay (Long-form prose supported)"
                      : "Watchlist Memo"}
                  </label>
                  <textarea
                    id="movie-review-input"
                    rows={7}
                    value={draft.review}
                    onChange={(e) => setDraft((prev) => ({ ...prev, review: e.target.value }))}
                    placeholder="Write freely — scenes that stayed with you, mood, soundtrack, or long-form reflections..."
                    className="aero-scroll w-full resize-y rounded-[12px] border border-white/75 bg-white/38 p-3.5 text-[15px] leading-relaxed font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-[13px]"
                  />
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
                      {viewMode.editingId ? "Save Changes" : "Save to Archive"}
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
