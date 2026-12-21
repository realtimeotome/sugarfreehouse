"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BOOK_FORMAT_LABELS,
  BOOK_FORMAT_SHORT,
  formatBookDate,
  formatBookRating,
  getSpineHeightPx,
  getSpineWidthPx,
  pickSmartSpineTone,
  PRESET_BOOK_TAGS,
  type BookEntry,
  type BookFormat,
  type BookSortBy,
  type BookStatus,
  type SpineTone,
} from "@/data/books";
import type { BookDraftInput, ReadingArchiveController } from "@/hooks/useReadingArchive";
import { useRibbonSingleLine } from "@/hooks/useRibbonSingleLine";
import {
  ACCEPTED_IMAGE_INPUT,
  compressAspectImage,
  getSafeImageSrc,
  validateImageUrlInput,
} from "@/lib/archiveImage";
import { StarRatingDisplay } from "./StarRatingDisplay";

interface ReadingArchiveModalProps {
  archive: ReadingArchiveController;
  isAdmin: boolean;
  onClose: () => void;
}

type ModalViewMode =
  | { kind: "browse" }
  | { kind: "detail"; bookId: string }
  | { kind: "form"; editingId: string | null };

type BrowseDisplayMode = "index" | "shelf";

interface FormDraft {
  status: BookStatus;
  title: string;
  author: string;
  publisher: string;
  pages: string;
  format: BookFormat;
  date: string;
  year: string;
  rating: string; // "" = unrated, or "0.5".."5.0"
  coverUrl: string;
  quote: string;
  review: string;
  tags: string[];
  readCount: number;
  isFavorite: boolean;
  spineTone: SpineTone;
}

const SORT_OPTIONS: {
  value: BookSortBy;
  shortLabel: string;
  fullLabel: string;
  finishedOnly?: boolean;
}[] = [
  { value: "date-desc", shortLabel: "Newest", fullLabel: "Order: Newest first" },
  { value: "date-asc", shortLabel: "Oldest", fullLabel: "Order: Oldest first" },
  {
    value: "rating-desc",
    shortLabel: "Rating ↓",
    fullLabel: "Rating: High → Low",
    finishedOnly: true,
  },
  {
    value: "rating-asc",
    shortLabel: "Rating ↑",
    fullLabel: "Rating: Low → High",
    finishedOnly: true,
  },
];

const SPINE_TONE_STYLES: Record<SpineTone, { bg: string; border: string; band: string }> = {
  ice: {
    bg: "from-white/80 via-sky-100/72 to-sky-200/62",
    border: "border-white/90",
    band: "bg-sky-300/45",
  },
  mint: {
    bg: "from-white/80 via-emerald-100/68 to-teal-100/62",
    border: "border-white/90",
    band: "bg-emerald-300/45",
  },
  aqua: {
    bg: "from-white/78 via-cyan-100/72 to-sky-200/58",
    border: "border-white/90",
    band: "bg-cyan-300/45",
  },
  pearl: {
    bg: "from-white/88 via-slate-50/76 to-sky-100/54",
    border: "border-white/95",
    band: "bg-sky-200/55",
  },
  sky: {
    bg: "from-sky-50/84 via-sky-200/62 to-cyan-200/54",
    border: "border-white/90",
    band: "bg-sky-400/35",
  },
  mist: {
    bg: "from-white/80 via-teal-50/74 to-emerald-100/56",
    border: "border-white/90",
    band: "bg-teal-300/40",
  },
  dew: {
    bg: "from-white/82 via-lime-100/62 to-emerald-100/56",
    border: "border-white/90",
    band: "bg-lime-300/45",
  },
  lilac: {
    bg: "from-white/82 via-indigo-100/56 to-sky-100/56",
    border: "border-white/90",
    band: "bg-indigo-200/50",
  },
  blush: {
    bg: "from-white/84 via-rose-50/64 to-sky-100/48",
    border: "border-white/90",
    band: "bg-rose-200/45",
  },
  cloud: {
    bg: "from-white/84 via-slate-100/68 to-cyan-100/52",
    border: "border-white/90",
    band: "bg-slate-300/45",
  },
};

const FORMAT_OPTIONS: BookFormat[] = ["paper", "ebook", "audio", "library"];
const RATING_STEPS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0];
const COLLAPSED_TAG_LIMIT = 4;

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function createEmptyDraft(defaultStatus: BookStatus, existingBooks: BookEntry[]): FormDraft {
  const today = getTodayIso();
  return {
    status: defaultStatus,
    title: "",
    author: "",
    publisher: "",
    pages: "",
    format: "paper",
    date: today,
    year: today.slice(0, 4),
    rating: defaultStatus === "finished" ? "4.0" : "",
    coverUrl: "",
    quote: "",
    review: "",
    tags: [],
    readCount: defaultStatus === "finished" ? 1 : 0,
    isFavorite: false,
    spineTone: pickSmartSpineTone(existingBooks),
  };
}

function createDraftFromBook(book: BookEntry): FormDraft {
  return {
    status: book.status,
    title: book.title,
    author: book.author,
    publisher: book.publisher,
    pages: book.pages ? String(book.pages) : "",
    format: book.format,
    date: book.date || getTodayIso(),
    year: String(book.year),
    rating: book.rating !== null ? book.rating.toFixed(1) : "",
    coverUrl: book.coverUrl ?? "",
    quote: book.quote,
    review: book.review,
    tags: [...book.tags],
    readCount: book.status === "finished" ? Math.max(1, book.readCount) : 0,
    isFavorite: book.isFavorite,
    spineTone: book.spineTone,
  };
}

export function ReadingArchiveModal({ archive, isAdmin, onClose }: ReadingArchiveModalProps) {
  const [activeStatus, setActiveStatus] = useState<BookStatus>("finished");
  const [browseDisplay, setBrowseDisplay] = useState<BrowseDisplayMode>("index");
  const [selectedYear, setSelectedYear] = useState<number | "all">("all");
  const [selectedTag, setSelectedTag] = useState<string | "all">("all");
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [sortBy, setSortBy] = useState<BookSortBy>("date-desc");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [hoveredShelfBookId, setHoveredShelfBookId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ModalViewMode>({ kind: "browse" });

  // Compose / Edit form state (Admin only)
  const [draft, setDraft] = useState<FormDraft>(() =>
    createEmptyDraft("finished", archive.books),
  );
  const [formatMenuOpen, setFormatMenuOpen] = useState(false);
  const [ratingMenuOpen, setRatingMenuOpen] = useState(false);
  const [customTagInput, setCustomTagInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const [brokenCoverUrls, setBrokenCoverUrls] = useState<Set<string>>(() => new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Smooth exit animation state
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);
  const formatMenuRef = useRef<HTMLDivElement | null>(null);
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
      if (formatMenuOpen) {
        setFormatMenuOpen(false);
        return;
      }
      if (ratingMenuOpen) {
        setRatingMenuOpen(false);
        return;
      }
      if (viewMode.kind !== "browse") {
        setViewMode({ kind: "browse" });
        setConfirmDeleteId(null);
      } else {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [viewMode.kind, sortMenuOpen, formatMenuOpen, ratingMenuOpen, handleClose]);

  useEffect(() => {
    if (!sortMenuOpen && !formatMenuOpen && !ratingMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (sortMenuOpen && sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortMenuOpen(false);
      }
      if (
        formatMenuOpen &&
        formatMenuRef.current &&
        !formatMenuRef.current.contains(e.target as Node)
      ) {
        setFormatMenuOpen(false);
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
  }, [sortMenuOpen, formatMenuOpen, ratingMenuOpen]);

  // Status counts
  const finishedCount = useMemo(
    () => archive.books.filter((b) => b.status === "finished").length,
    [archive.books],
  );
  const readingCount = useMemo(
    () => archive.books.filter((b) => b.status === "reading").length,
    [archive.books],
  );
  const toReadCount = useMemo(
    () => archive.books.filter((b) => b.status === "to-read").length,
    [archive.books],
  );

  // Available years for current status tab
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (const b of archive.books) {
      if (b.status === activeStatus) {
        years.add(b.year);
      }
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [archive.books, activeStatus]);

  // Available tags for current status tab (frequency descending — only used tags appear)
  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of archive.books) {
      if (b.status !== activeStatus) continue;
      for (const t of b.tags) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  }, [archive.books, activeStatus]);

  const effectiveYear: number | "all" =
    selectedYear !== "all" && availableYears.includes(selectedYear) ? selectedYear : "all";
  const effectiveTag: string | "all" =
    selectedTag !== "all" && availableTags.includes(selectedTag) ? selectedTag : "all";

  const visibleTags = useMemo(() => {
    if (tagsExpanded || availableTags.length <= COLLAPSED_TAG_LIMIT) {
      return availableTags;
    }
    const base = availableTags.slice(0, COLLAPSED_TAG_LIMIT);
    if (effectiveTag !== "all" && !base.includes(effectiveTag)) {
      return [...base, effectiveTag];
    }
    return base;
  }, [availableTags, tagsExpanded, effectiveTag]);

  const hiddenTagCount = Math.max(0, availableTags.length - visibleTags.length);

  const { ribbonRef, yearGroupRef, tagGroupRef, isSingleLine } = useRibbonSingleLine(
    `${viewMode.kind}|${activeStatus}|${availableYears.join(",")}|${visibleTags.join(",")}|${tagsExpanded}`,
  );
  const alignTagsLeft = tagsExpanded || !isSingleLine;

  const effectiveSort: BookSortBy =
    activeStatus !== "finished" && (sortBy === "rating-desc" || sortBy === "rating-asc")
      ? "date-desc"
      : sortBy;

  const availableSortOptions = useMemo(
    () => SORT_OPTIONS.filter((opt) => !opt.finishedOnly || activeStatus === "finished"),
    [activeStatus],
  );

  const activeSortOption =
    availableSortOptions.find((opt) => opt.value === effectiveSort) ?? availableSortOptions[0];

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = archive.books.filter((b) => {
      if (b.status !== activeStatus) return false;
      if (effectiveYear !== "all" && b.year !== effectiveYear) return false;
      if (effectiveTag !== "all" && !b.tags.includes(effectiveTag)) return false;
      if (favoritesOnly && !b.isFavorite) return false;
      if (q) {
        const hay =
          `${b.title} ${b.author} ${b.publisher} ${b.quote} ${b.tags.join(" ")} ${b.review}`.toLowerCase();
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
    archive.books,
    activeStatus,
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

    const map = new Map<number, BookEntry[]>();
    for (const book of filteredBooks) {
      const bucket = map.get(book.year) ?? [];
      bucket.push(book);
      map.set(book.year, bucket);
    }
    return Array.from(map.entries());
  }, [filteredBooks, effectiveYear, effectiveSort]);

  const activeDetailBook =
    viewMode.kind === "detail"
      ? archive.books.find((b) => b.id === viewMode.bookId) ?? null
      : null;

  const hoveredShelfBook = hoveredShelfBookId
    ? filteredBooks.find((b) => b.id === hoveredShelfBookId) ?? null
    : null;

  const allCustomTagsForForm = useMemo(() => {
    const presetSet = new Set<string>(PRESET_BOOK_TAGS);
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
    setDraft(createEmptyDraft(activeStatus, archive.books));
    setCustomTagInput("");
    setFormError(null);
    setConfirmDeleteId(null);
    setSortMenuOpen(false);
    setViewMode({ kind: "form", editingId: null });
  };

  const openEditForm = (book: BookEntry) => {
    if (!isAdmin) return;
    setDraft(createDraftFromBook(book));
    setCustomTagInput("");
    setFormError(null);
    setConfirmDeleteId(null);
    setSortMenuOpen(false);
    setViewMode({ kind: "form", editingId: book.id });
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

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverBusy(true);
    setCoverError(null);
    setFormError(null);
    try {
      const dataUrl = await compressAspectImage(file);
      setDraft((prev) => ({ ...prev, coverUrl: dataUrl }));
    } catch (err) {
      setCoverError(
        err instanceof Error
          ? err.message
          : "Could not process that image file. Try a JPG, PNG, or WebP.",
      );
    } finally {
      setCoverBusy(false);
      e.target.value = "";
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    const cleanTitle = draft.title.trim();
    if (!cleanTitle) {
      setFormError("Please enter a book title.");
      return;
    }

    const coverCheck = validateImageUrlInput(draft.coverUrl);
    if (!coverCheck.ok) {
      setCoverError(coverCheck.error);
      setFormError(coverCheck.error);
      return;
    }

    const parsedYear =
      Number.parseInt(draft.year, 10) ||
      Number.parseInt(draft.date.slice(0, 4), 10) ||
      new Date().getFullYear();

    const parsedPages = Number.parseInt(draft.pages, 10);
    const parsedRating = draft.rating ? Number.parseFloat(draft.rating) : null;

    const payload: BookDraftInput = {
      status: draft.status,
      title: cleanTitle,
      author: draft.author.trim(),
      publisher: draft.publisher.trim(),
      pages: Number.isFinite(parsedPages) && parsedPages > 0 ? Math.min(9999, parsedPages) : null,
      format: draft.format,
      date: draft.date || getTodayIso(),
      year: Math.min(2100, Math.max(1900, parsedYear)),
      rating:
        draft.status === "finished" && parsedRating !== null && Number.isFinite(parsedRating)
          ? parsedRating
          : null,
      coverUrl: coverCheck.value || undefined,
      quote: draft.quote.trim(),
      review: draft.review.trim(),
      tags: draft.tags,
      readCount: draft.status === "finished" ? Math.max(1, draft.readCount) : 0,
      isFavorite: draft.isFavorite,
      spineTone: draft.spineTone,
    };

    if (viewMode.kind === "form" && viewMode.editingId) {
      archive.updateBook(viewMode.editingId, payload);
      setActiveStatus(payload.status);
      setViewMode({ kind: "detail", bookId: viewMode.editingId });
    } else {
      const created = archive.addBook(payload);
      setActiveStatus(payload.status);
      setSelectedYear("all");
      setSelectedTag("all");
      setViewMode({ kind: "detail", bookId: created.id });
    }
  };

  const handleDeleteBook = (id: string) => {
    if (!isAdmin) return;
    archive.deleteBook(id);
    setConfirmDeleteId(null);
    setViewMode({ kind: "browse" });
  };

  const openBookDetail = (bookId: string) => {
    setConfirmDeleteId(null);
    setSortMenuOpen(false);
    setHoveredShelfBookId(null);
    setViewMode({ kind: "detail", bookId });
  };

  // === INDEX ROW RENDERER ===
  const renderBookRow = (book: BookEntry, index: number) => (
    <button
      key={book.id}
      type="button"
      onClick={() => openBookDetail(book.id)}
      className="group flex w-full cursor-pointer items-center gap-3 rounded-[10px] border border-white/60 bg-white/24 px-3.5 py-2.5 text-left transition-all duration-200 hover:border-white/90 hover:bg-white/48 hover:shadow-[0_6px_18px_-8px_rgba(24,108,140,0.22)] active:scale-[0.996]"
    >
      {/* Index + Favorite */}
      <div className="flex w-10 shrink-0 items-center gap-1.5">
        <span className="font-mono text-[10px] font-light tabular-nums text-sky-900/45">
          {String(index + 1).padStart(2, "0")}
        </span>
        {book.isFavorite ? (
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

      {/* Title + Author */}
      <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-2.5">
        <p className="truncate text-[13px] font-medium text-sky-950 group-hover:text-sky-900">
          {book.title}
        </p>
        {book.author && (
          <p className="truncate text-[11px] font-light text-sky-900/62">{book.author}</p>
        )}
      </div>

      {/* Subtle Format Pill */}
      <span className="hidden shrink-0 rounded-md border border-white/65 bg-white/30 px-1.5 py-0.5 font-mono text-[9px] font-light text-sky-900/65 md:inline-block">
        {BOOK_FORMAT_SHORT[book.format]}
      </span>

      {/* Page Count (desktop) */}
      {book.pages && (
        <span className="hidden w-12 shrink-0 text-right font-mono text-[10px] font-light tabular-nums text-sky-900/50 lg:inline-block">
          {book.pages}p
        </span>
      )}

      {/* Reread Badge */}
      {book.status === "finished" && book.readCount >= 2 && (
        <span
          title={`Read ${book.readCount} times`}
          className="shrink-0 rounded-md border border-emerald-200/80 bg-emerald-50/65 px-1.5 py-0.5 font-mono text-[10px] font-normal text-emerald-800"
        >
          ↻ ×{book.readCount}
        </span>
      )}

      {/* Rating (Finished only) */}
      {book.status === "finished" && book.rating !== null && (
        <div className="flex shrink-0 items-center gap-1.5 rounded-md border border-white/65 bg-white/32 px-2 py-0.5">
          <span className="hidden sm:inline-flex">
            <StarRatingDisplay rating={book.rating} size="sm" />
          </span>
          <span className="font-mono text-[11px] font-normal tabular-nums text-sky-950">
            <span className="mr-0.5 text-sky-500 sm:hidden">★</span>
            {formatBookRating(book.rating)}
          </span>
        </div>
      )}

      {/* Date */}
      <span className="hidden w-[78px] shrink-0 text-right font-mono text-[11px] font-light tabular-nums text-sky-900/60 sm:inline-block">
        {formatBookDate(book.date)}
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

  // === TRANSLUCENT GLASS BOOKSHELF SPINE RENDERER ===
  const renderShelfRow = (booksOnShelf: BookEntry[], shelfLabel?: string) => (
    <div key={shelfLabel ?? "shelf"} className="space-y-1.5">
      {shelfLabel && (
        <div className="flex items-center gap-2.5 px-1">
          <span className="font-display text-lg leading-none text-sky-950">{shelfLabel}</span>
          <span className="font-mono text-[10px] font-light text-sky-900/50">
            {String(booksOnShelf.length).padStart(2, "0")}{" "}
            {booksOnShelf.length === 1 ? "vol" : "vols"}
          </span>
          <div className="h-px flex-1 bg-gradient-to-r from-white/75 to-transparent" />
        </div>
      )}

      <div className="rounded-xl border border-white/55 bg-white/14 px-4 pt-5 pb-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
        {/* Book Spines Standing Upright */}
        <div className="flex flex-wrap items-end gap-1.5 px-1">
          {booksOnShelf.map((book) => {
            const widthPx = getSpineWidthPx(book.pages);
            const heightPx = getSpineHeightPx(book);
            const tone = SPINE_TONE_STYLES[book.spineTone] ?? SPINE_TONE_STYLES.ice;
            const isHovered = hoveredShelfBookId === book.id;

            return (
              <button
                key={book.id}
                type="button"
                onClick={() => openBookDetail(book.id)}
                onMouseEnter={() => setHoveredShelfBookId(book.id)}
                onMouseLeave={() =>
                  setHoveredShelfBookId((prev) => (prev === book.id ? null : prev))
                }
                onFocus={() => setHoveredShelfBookId(book.id)}
                onBlur={() => setHoveredShelfBookId((prev) => (prev === book.id ? null : prev))}
                style={{ width: `${widthPx}px`, height: `${heightPx}px` }}
                aria-label={`${book.title}${book.author ? ` by ${book.author}` : ""}${book.pages ? `, ${book.pages} pages` : ""}`}
                title={`${book.title}${book.author ? ` — ${book.author}` : ""}${book.pages ? ` (${book.pages}p)` : ""}`}
                className={`group relative flex shrink-0 cursor-pointer flex-col items-center justify-between overflow-hidden rounded-t-[6px] rounded-b-[3px] border bg-gradient-to-b py-2.5 shadow-[0_8px_18px_-8px_rgba(20,76,104,0.28),inset_0_1px_0_rgba(255,255,255,0.96)] backdrop-blur-md transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2.5 hover:shadow-[0_14px_26px_-8px_rgba(14,165,233,0.35),inset_0_1px_1px_rgba(255,255,255,1)] active:scale-[0.98] ${tone.bg} ${tone.border} ${
                  isHovered ? "ring-1 ring-sky-400/70" : ""
                }`}
              >
                {/* Vertical Glass Spine Highlight Groove */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-[3px] w-[2px] bg-gradient-to-b from-white/95 via-white/55 to-white/25"
                />

                {/* Top Binding Band + Crisp Favorite Star (distinct from green Reading dot) */}
                <div className="relative z-10 flex w-full flex-col items-center gap-1">
                  <span className={`h-[3px] w-full ${tone.band}`} aria-hidden="true" />
                  {book.isFavorite && (
                    <svg
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="h-2.5 w-2.5 text-sky-500 drop-shadow-[0_0_4px_rgba(56,189,248,0.55)]"
                      aria-label="Favorite"
                    >
                      <path d="M10 2.2L12.35 6.96L17.6 7.72L13.8 11.42L14.7 16.65L10 14.18L5.3 16.65L6.2 11.42L2.4 7.72L7.65 6.96L10 2.2Z" />
                    </svg>
                  )}
                </div>

                {/* Vertical Spine Title (EN / KO / JP unified font!) */}
                <span
                  style={{ writingMode: "vertical-rl" }}
                  className="relative z-10 max-h-[126px] overflow-hidden px-0.5 text-center text-[11px] leading-tight font-medium tracking-wide text-ellipsis whitespace-nowrap text-sky-950/90"
                >
                  {book.title}
                </span>

                {/* Bottom Page / Year Band */}
                <div className="relative z-10 flex w-full flex-col items-center gap-1">
                  {book.pages ? (
                    <span className="font-mono text-[8px] font-light tabular-nums text-sky-900/55">
                      {book.pages}p
                    </span>
                  ) : (
                    <span className="font-mono text-[8px] font-light text-sky-900/45">
                      {String(book.year).slice(2)}
                    </span>
                  )}
                  <span className={`h-[3px] w-full ${tone.band}`} aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Beveled Translucent Glass Shelf Ledge */}
        <div
          aria-hidden="true"
          className="mt-0.5 h-2.5 w-full rounded-full border border-white/85 bg-gradient-to-b from-white/80 via-sky-100/55 to-sky-200/35 shadow-[0_8px_18px_-4px_rgba(24,96,128,0.22),inset_0_1px_0_rgba(255,255,255,1)]"
        />
      </div>
    </div>
  );

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-sky-50/32 p-2.5 backdrop-blur-[10px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Reading Archive"
    >
      {/* Large Y2K / Near-Future Crystal Glass Library Window */}
      <div
        className={`aero-window flex h-[90dvh] max-h-[840px] w-full max-w-[1020px] flex-col overflow-hidden rounded-2xl ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Window Title Bar */}
        <header className="aero-window-header flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {/* Glass Library Emblem */}
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-white/90 bg-gradient-to-br from-white/85 via-emerald-100/70 to-sky-200/70 shadow-[0_2px_10px_rgba(14,165,233,0.18),inset_0_1px_1px_rgba(255,255,255,1)]">
              <svg
                viewBox="0 0 20 20"
                fill="none"
                className="h-4 w-4 text-sky-700"
                aria-hidden="true"
              >
                <path
                  d="M4 4.5C4 3.95 4.45 3.5 5 3.5H8.5C9.33 3.5 10 4.17 10 5V16C10 15.17 9.33 14.5 8.5 14.5H5C4.45 14.5 4 14.05 4 13.5V4.5Z"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
                <path
                  d="M16 4.5C16 3.95 15.55 3.5 15 3.5H11.5C10.67 3.5 10 4.17 10 5V16C10 15.17 10.67 14.5 11.5 14.5H15C15.55 14.5 16 14.05 16 13.5V4.5Z"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-xl leading-none font-normal tracking-wide text-sky-950 sm:text-2xl">
                  Reading Archive
                </h2>
                <span className="hidden rounded-md border border-white/70 bg-white/35 px-2 py-0.5 font-mono text-[10px] font-light tracking-wider text-sky-900/70 sm:inline-block">
                  {String(archive.books.length).padStart(2, "0")} BOOKS
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] font-light text-sky-900/58">
                C:\SugarFreeHouse\House\Library.app
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Compact Header View Switcher: Index <-> Glass Shelf (shown while browsing) */}
            {viewMode.kind === "browse" && (
              <div
                role="group"
                aria-label="Display mode"
                className="inline-flex h-8 items-center rounded-lg border border-white/80 bg-white/36 p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
              >
                <button
                  type="button"
                  onClick={() => setBrowseDisplay("index")}
                  aria-pressed={browseDisplay === "index"}
                  title="Index list view"
                  className={`flex h-full cursor-pointer items-center gap-1 rounded-[6px] px-2 font-mono text-[10px] transition-all ${
                    browseDisplay === "index"
                      ? "bg-white/90 font-normal text-sky-950 shadow-xs"
                      : "font-light text-sky-900/65 hover:text-sky-950"
                  }`}
                >
                  <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                    <path
                      d="M3 4.5H13M3 8H13M3 11.5H13"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="hidden sm:inline">Index</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBrowseDisplay("shelf")}
                  aria-pressed={browseDisplay === "shelf"}
                  title="Glass bookshelf view"
                  className={`flex h-full cursor-pointer items-center gap-1 rounded-[6px] px-2 font-mono text-[10px] transition-all ${
                    browseDisplay === "shelf"
                      ? "bg-white/90 font-normal text-sky-950 shadow-xs"
                      : "font-light text-sky-900/65 hover:text-sky-950"
                  }`}
                >
                  <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
                    <rect x="2.8" y="3" width="2.4" height="9" rx="0.6" stroke="currentColor" strokeWidth="1.3" />
                    <rect x="6.5" y="4" width="3" height="8" rx="0.6" stroke="currentColor" strokeWidth="1.3" />
                    <rect x="10.8" y="2.6" width="2.4" height="9.4" rx="0.6" stroke="currentColor" strokeWidth="1.3" />
                    <path d="M2 13.5H14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                  </svg>
                  <span className="hidden sm:inline">Shelf</span>
                </button>
              </div>
            )}

            {/* Admin-Only Touch Tab: Log Book */}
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
                <span className="relative z-10">Log Book</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Reading Archive"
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

        {/* === VIEW 1: BROWSE (Index Catalog <-> Glass Bookshelf Spines) === */}
        {viewMode.kind === "browse" && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Top Controls */}
            <div className="shrink-0 space-y-2.5 border-b border-white/55 bg-white/14 px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {/* 3 Status Tabs: Finished / Reading / To Read */}
                <div className="inline-flex rounded-[10px] border border-white/70 bg-white/25 p-1 shadow-[inset_0_1px_1px_rgba(255,255,255,0.75)]">
                  {(
                    [
                      { key: "finished", label: "Finished", count: finishedCount },
                      { key: "reading", label: "Reading", count: readingCount },
                      { key: "to-read", label: "To Read", count: toReadCount },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        setActiveStatus(tab.key);
                        setSelectedYear("all");
                        setSelectedTag("all");
                        setTagsExpanded(false);
                      }}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all sm:px-3 ${
                        activeStatus === tab.key
                          ? "bg-white/78 text-sky-950 shadow-sm"
                          : "text-sky-900/65 hover:text-sky-950"
                      }`}
                    >
                      {tab.key === "reading" && tab.count > 0 && (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      )}
                      <span>{tab.label}</span>
                      <span className="font-mono text-[10px] font-light text-sky-900/60">
                        {tab.count}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Right Toolbar: Favorites + Glass Sort + Search */}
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
                    <span className="hidden sm:inline">Favorites</span>
                  </button>

                  {/* Custom Glass Sort Menu */}
                  <div ref={sortMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setSortMenuOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={sortMenuOpen}
                      aria-label="Sort books"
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
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Title / author / quote..."
                    aria-label="Search books"
                    className="h-8 w-36 rounded-lg border border-white/65 bg-white/28 px-2.5 text-[15px] font-light text-sky-950 placeholder:text-sky-900/45 outline-none transition-all focus:w-44 focus:border-sky-400 focus:bg-white/55 sm:w-40 sm:text-xs sm:focus:w-48"
                  />
                </div>
              </div>

              {/* Filter Ribbons: Year (left) + Collapsible Tags (right when single line, auto left-aligned on 2 lines) */}
              <div
                ref={ribbonRef}
                className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2"
              >
                {availableYears.length > 0 && (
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
                )}

                {availableTags.length > 0 && (
                  <div
                    ref={tagGroupRef}
                    className={`flex max-w-full min-w-0 flex-wrap items-center gap-1.5 ${
                      alignTagsLeft ? "w-full justify-start" : "ml-auto justify-end"
                    }`}
                  >
                    <span className="mr-0.5 shrink-0 font-mono text-[10px] font-light tracking-wider text-sky-900/50 uppercase">
                      Tag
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
                    {visibleTags.map((tag) => (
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
                    {availableTags.length > COLLAPSED_TAG_LIMIT && (
                      <button
                        type="button"
                        onClick={() => setTagsExpanded((prev) => !prev)}
                        className="shrink-0 cursor-pointer rounded-md border border-white/65 bg-white/32 px-2 py-0.5 font-mono text-[10px] font-normal text-sky-900/75 transition-colors hover:bg-white/60"
                      >
                        {tagsExpanded ? "Less ▴" : `+${hiddenTagCount} more ▾`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Index Column Header (Index Mode only) */}
            {browseDisplay === "index" && (
              <div className="hidden shrink-0 items-center gap-3 border-b border-white/40 px-7 py-2 font-mono text-[10px] font-light tracking-wider text-sky-900/50 uppercase sm:flex">
                <span className="w-10">No.</span>
                <span className="flex-1">Title / Author</span>
                <span className="hidden w-14 text-center md:inline-block">Format</span>
                <span className="hidden w-12 text-right lg:inline-block">Pages</span>
                {activeStatus === "finished" && <span className="w-28 text-center">Rating</span>}
                <span className="w-[78px] text-right">Date</span>
                <span className="w-3.5" />
              </div>
            )}

            {/* Main Scrollable Content (Index OR Glass Bookshelf Mode) */}
            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 sm:px-5">
              {filteredBooks.length === 0 ? (
                <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-white/65 bg-white/14 p-8 text-center">
                  <p className="font-display text-xl text-sky-950/80">No books on this shelf</p>
                  <p className="mt-1 text-xs font-light text-sky-900/60">
                    {favoritesOnly || effectiveTag !== "all"
                      ? "No books match the current tag or favorite filter."
                      : isAdmin
                        ? 'Click "+ Log Book" to add your first volume here.'
                        : "Try switching tabs or clearing filters."}
                  </p>
                </div>
              ) : browseDisplay === "shelf" ? (
                /* === GLASS BOOKSHELF MODE (Proportional Spine Thickness by Page Count) === */
                <div className="animate-fade-soft space-y-5">
                  {groupedByYear
                    ? groupedByYear.map(([yr, items]) => renderShelfRow(items, String(yr)))
                    : renderShelfRow(filteredBooks)}
                </div>
              ) : groupedByYear ? (
                <div className="animate-fade-soft space-y-5">
                  {groupedByYear.map(([yr, items]) => (
                    <section key={yr} className="space-y-2">
                      <div className="flex items-center gap-2.5 px-1">
                        <span className="font-display text-lg leading-none text-sky-950">
                          {yr}
                        </span>
                        <span className="font-mono text-[10px] font-light text-sky-900/50">
                          {String(items.length).padStart(2, "0")}{" "}
                          {items.length === 1 ? "book" : "books"}
                        </span>
                        <div className="h-px flex-1 bg-gradient-to-r from-white/75 to-transparent" />
                      </div>
                      <div className="space-y-1.5">
                        {items.map((book, i) => renderBookRow(book, i))}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <div className="animate-fade-soft space-y-1.5">
                  {filteredBooks.map((book, i) => renderBookRow(book, i))}
                </div>
              )}
            </div>

            {/* Y2K Status Footer (shows live hovered book title/pages in Shelf mode!) */}
            <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-white/50 bg-white/12 px-4 py-2 font-mono text-[10px] font-light text-sky-900/60 sm:px-5">
              <span className="truncate">
                {browseDisplay === "shelf" && hoveredShelfBook
                  ? `${hoveredShelfBook.title}${hoveredShelfBook.author ? ` · ${hoveredShelfBook.author}` : ""}${hoveredShelfBook.pages ? ` · ${hoveredShelfBook.pages}p` : ""}`
                  : browseDisplay === "shelf"
                    ? `Shelf View · ${filteredBooks.length} volumes (thickness scales by page count)`
                    : `Showing ${filteredBooks.length} · Select a book to view cover, quote & notes`}
              </span>
              <span className="shrink-0">
                {isAdmin ? "OWNER MODE · EDIT ENABLED" : "READ-ONLY LIBRARY"}
              </span>
            </footer>
          </div>
        )}

        {/* === VIEW 2: INDIVIDUAL BOOK DETAIL (Cover + Quote + Specs + Long-Form Review) === */}
        {viewMode.kind === "detail" && activeDetailBook && (
          <div className="animate-fade-soft flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/50 bg-white/14 px-4 py-2.5 sm:px-5">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteId(null);
                  setViewMode({ kind: "browse" });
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
                <span>Back to {browseDisplay === "shelf" ? "Shelf" : "Index"}</span>
              </button>

              {/* Admin-Only Action Bar */}
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => archive.toggleFavorite(activeDetailBook.id)}
                    className={`flex h-7 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-all ${
                      activeDetailBook.isFavorite
                        ? "border-emerald-300/90 bg-emerald-100/75 text-emerald-950"
                        : "border-white/70 bg-white/35 text-sky-900/80 hover:bg-white/60"
                    }`}
                  >
                    <span>{activeDetailBook.isFavorite ? "★ Favorited" : "☆ Favorite"}</span>
                  </button>

                  {activeDetailBook.status === "to-read" && (
                    <button
                      type="button"
                      onClick={() => {
                        archive.startReading(activeDetailBook.id, getTodayIso());
                        setActiveStatus("reading");
                      }}
                      className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-emerald-300/85 bg-emerald-50/75 px-2.5 text-xs font-medium text-emerald-950 transition-all hover:bg-emerald-100/80"
                    >
                      <span>Start Reading</span>
                    </button>
                  )}

                  {activeDetailBook.status !== "finished" && (
                    <button
                      type="button"
                      onClick={() => {
                        archive.finishBook(activeDetailBook.id, activeDetailBook.rating, getTodayIso());
                        setActiveStatus("finished");
                      }}
                      className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-sky-300/85 bg-sky-100/70 px-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-sky-200/75"
                    >
                      <span>Finish Book</span>
                    </button>
                  )}

                  {activeDetailBook.status === "finished" && (
                    <button
                      type="button"
                      onClick={() => archive.incrementReadCount(activeDetailBook.id)}
                      className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-white/70 bg-white/35 px-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-white/65"
                    >
                      <span>↻ +1 Reread</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditForm(activeDetailBook)}
                    className="flex h-7 cursor-pointer items-center rounded-lg border border-white/70 bg-white/35 px-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-white/65"
                  >
                    Edit
                  </button>

                  {confirmDeleteId === activeDetailBook.id ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteBook(activeDetailBook.id)}
                      className="flex h-7 cursor-pointer items-center rounded-lg border border-rose-300 bg-rose-500/85 px-2.5 text-xs font-medium text-white transition-all hover:bg-rose-500"
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeDetailBook.id)}
                      className="flex h-7 cursor-pointer items-center rounded-lg border border-white/70 bg-white/25 px-2.5 text-xs font-medium text-rose-700/85 transition-all hover:border-rose-300 hover:bg-rose-50/75"
                    >
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Scrollable Two-Column Cover + Quote + Notes */}
            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7">
              <div className="mx-auto grid max-w-[880px] grid-cols-1 gap-7 md:grid-cols-[240px_minmax(0,1fr)] md:gap-9">
                {/* Left: Glass Book Cover Frame (object-contain — zero cropping/stretching!) */}
                <div className="mx-auto w-[210px] md:mx-0 md:w-full">
                  <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[14px] border border-white/85 bg-gradient-to-br from-white/70 via-sky-50/50 to-emerald-50/45 shadow-[0_18px_40px_-14px_rgba(20,82,110,0.24),inset_0_1px_1px_rgba(255,255,255,0.98)]">
                    {(() => {
                      const safeSrc = getSafeImageSrc(activeDetailBook.coverUrl);
                      return safeSrc && !brokenCoverUrls.has(safeSrc) ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={safeSrc}
                          alt={`${activeDetailBook.title} cover`}
                          onError={() =>
                            setBrokenCoverUrls((prev) => new Set(prev).add(safeSrc))
                          }
                          className="h-full w-full object-contain"
                        />
                      ) : (
                      /* Y2K Glass Library Card Cover Placeholder */
                      <div className="relative flex h-full w-full flex-col justify-between p-4">
                        <div className="flex items-center justify-between border-b border-sky-900/12 pb-2 font-mono text-[9px] font-light tracking-widest text-sky-900/55 uppercase">
                          <span>SFH-LIB</span>
                          <span>{activeDetailBook.year}</span>
                        </div>
                        <div className="space-y-2 py-2 text-center">
                          <p className="line-clamp-3 font-display text-xl leading-snug text-sky-950">
                            {activeDetailBook.title}
                          </p>
                          {activeDetailBook.author && (
                            <p className="truncate text-xs font-light text-sky-900/68">
                              {activeDetailBook.author}
                            </p>
                          )}
                        </div>
                        <div className="space-y-1 border-t border-sky-900/12 pt-2 font-mono text-[9px] font-light text-sky-900/55">
                          <div className="flex justify-between">
                            <span>FORMAT</span>
                            <span>{BOOK_FORMAT_SHORT[activeDetailBook.format]}</span>
                          </div>
                          {activeDetailBook.pages && (
                            <div className="flex justify-between">
                              <span>LENGTH</span>
                              <span>{activeDetailBook.pages}p</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                    })()}
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/28 to-transparent" />
                  </div>

                  {/* Book Spec Grid under Cover */}
                  <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[10px] font-light">
                    <div className="rounded-lg border border-white/65 bg-white/25 px-2.5 py-2 text-center">
                      <p className="text-sky-900/50 uppercase">Format</p>
                      <p className="mt-0.5 text-[11px] font-normal text-sky-950">
                        {BOOK_FORMAT_LABELS[activeDetailBook.format]}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/65 bg-white/25 px-2.5 py-2 text-center">
                      <p className="text-sky-900/50 uppercase">Pages</p>
                      <p className="mt-0.5 text-[11px] font-normal text-sky-950">
                        {activeDetailBook.pages ? `${activeDetailBook.pages}p` : "—"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/65 bg-white/25 px-2.5 py-2 text-center">
                      <p className="text-sky-900/50 uppercase">Year</p>
                      <p className="mt-0.5 text-[11px] font-normal text-sky-950">
                        {activeDetailBook.year}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/65 bg-white/25 px-2.5 py-2 text-center">
                      <p className="text-sky-900/50 uppercase">
                        {activeDetailBook.status === "finished"
                          ? "Finished"
                          : activeDetailBook.status === "reading"
                            ? "Started"
                            : "Added"}
                      </p>
                      <p className="mt-0.5 text-[11px] font-normal text-sky-950">
                        {formatBookDate(activeDetailBook.date)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right: Metadata + Quote Card + Long-Form Notes */}
                <article className="min-w-0 space-y-5">
                  <div className="space-y-2.5 border-b border-white/55 pb-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider uppercase ${
                          activeDetailBook.status === "reading"
                            ? "border-emerald-300/85 bg-emerald-50/75 text-emerald-800"
                            : activeDetailBook.status === "finished"
                              ? "border-sky-200/85 bg-sky-50/70 text-sky-800"
                              : "border-white/75 bg-white/40 text-sky-900/75"
                        }`}
                      >
                        {activeDetailBook.status === "reading"
                          ? "Currently Reading"
                          : activeDetailBook.status === "finished"
                            ? "Finished"
                            : "To Read"}
                      </span>
                      {activeDetailBook.status === "finished" && activeDetailBook.readCount >= 2 && (
                        <span className="rounded-md border border-emerald-200/85 bg-emerald-50/70 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-800">
                          ↻ Reread ×{activeDetailBook.readCount}
                        </span>
                      )}
                      {activeDetailBook.isFavorite && (
                        <span className="rounded-md border border-emerald-200/85 bg-emerald-50/75 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-800">
                          ★ Favorite Pick
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-3xl leading-tight font-normal text-sky-950 sm:text-4xl">
                      {activeDetailBook.title}
                    </h3>

                    {(activeDetailBook.author || activeDetailBook.publisher) && (
                      <p className="text-xs font-light text-sky-900/72 sm:text-sm">
                        {activeDetailBook.author && (
                          <>
                            by{" "}
                            <span className="font-medium text-sky-950">
                              {activeDetailBook.author}
                            </span>
                          </>
                        )}
                        {activeDetailBook.author && activeDetailBook.publisher && " · "}
                        {activeDetailBook.publisher && (
                          <span className="text-sky-900/65">{activeDetailBook.publisher}</span>
                        )}
                      </p>
                    )}

                    {activeDetailBook.status === "finished" && activeDetailBook.rating !== null && (
                      <div className="flex items-center gap-2.5 pt-1">
                        <StarRatingDisplay rating={activeDetailBook.rating} size="md" />
                        <span className="font-mono text-sm font-normal text-sky-950">
                          {formatBookRating(activeDetailBook.rating)}{" "}
                          <span className="text-xs font-light text-sky-900/45">/ 5.0</span>
                        </span>
                      </div>
                    )}

                    {/* Clickable Tags */}
                    {activeDetailBook.tags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                        {activeDetailBook.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              setActiveStatus(activeDetailBook.status);
                              setSelectedTag(tag);
                              setViewMode({ kind: "browse" });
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

                  {/* Favorite Quote Card (only rendered when filled) */}
                  {activeDetailBook.quote && (
                    <blockquote className="relative overflow-hidden rounded-[12px] border border-white/80 bg-gradient-to-br from-white/50 via-sky-50/35 to-emerald-50/30 px-5 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.92)]">
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 left-3 font-display text-3xl leading-none text-sky-400/55 select-none"
                      >
                        “
                      </span>
                      <p className="pl-4 font-display text-lg leading-relaxed font-normal italic whitespace-pre-line text-sky-950/90 sm:text-xl">
                        {activeDetailBook.quote}
                      </p>
                    </blockquote>
                  )}

                  {/* Long-Form Reading Notes / Review */}
                  <div className="space-y-2">
                    <p className="font-mono text-[10px] font-light tracking-widest text-sky-900/50 uppercase">
                      {activeDetailBook.status === "to-read" ? "Reading Memo" : "Reading Notes"}
                    </p>
                    {activeDetailBook.review ? (
                      <div className="rounded-[12px] border border-white/65 bg-white/26 p-4 text-[13.5px] leading-[1.85] font-light whitespace-pre-line text-sky-950/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.72)] sm:p-5">
                        {activeDetailBook.review}
                      </div>
                    ) : (
                      <p className="rounded-[12px] border border-dashed border-white/60 bg-white/14 px-4 py-6 text-center text-xs font-light text-sky-900/55">
                        No notes written yet.
                      </p>
                    )}
                  </div>
                </article>
              </div>
            </div>
          </div>
        )}

        {/* === VIEW 3: ADMIN COMPOSE / EDIT FORM === */}
        {viewMode.kind === "form" && isAdmin && (
          <div className="animate-fade-soft flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 items-center justify-between border-b border-white/50 bg-white/14 px-4 py-2.5 sm:px-5">
              <button
                type="button"
                onClick={() => {
                  if (viewMode.editingId) {
                    setViewMode({ kind: "detail", bookId: viewMode.editingId });
                  } else {
                    setViewMode({ kind: "browse" });
                  }
                }}
                className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-white/70 bg-white/38 px-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-white/68"
              >
                <span>Cancel</span>
              </button>
              <span className="font-mono text-[11px] font-light tracking-wider text-sky-900/65 uppercase">
                {viewMode.editingId ? "Edit Book Entry" : "New Book Log"}
              </span>
              <span className="w-14" />
            </div>

            <form
              onSubmit={handleSubmitForm}
              className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6"
            >
              <div className="mx-auto max-w-[780px] space-y-5">
                {/* Status + Reread + Favorite Row */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex rounded-[10px] border border-white/70 bg-white/25 p-1">
                    {(
                      [
                        { key: "finished", label: "Finished" },
                        { key: "reading", label: "Reading" },
                        { key: "to-read", label: "To Read" },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            status: s.key,
                            readCount: s.key === "finished" ? Math.max(1, prev.readCount) : 0,
                          }))
                        }
                        className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                          draft.status === s.key
                            ? "bg-white/80 text-sky-950 shadow-xs"
                            : "text-sky-900/65 hover:text-sky-950"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {draft.status === "finished" && (
                      <div className="flex h-8 items-center gap-1 rounded-lg border border-white/70 bg-white/30 px-2 font-mono text-[11px] text-sky-950">
                        <span className="mr-1 text-[10px] font-light text-sky-900/60">
                          {draft.readCount >= 2 ? "Reread" : "Reads"}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              readCount: Math.max(1, prev.readCount - 1),
                            }))
                          }
                          aria-label="Decrease read count"
                          className="flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-white/70 bg-white/45 text-xs hover:bg-white/80"
                        >
                          −
                        </button>
                        <span className="min-w-[26px] text-center font-normal tabular-nums">
                          ×{Math.max(1, draft.readCount)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              readCount: Math.min(99, Math.max(1, prev.readCount) + 1),
                            }))
                          }
                          aria-label="Increase read count"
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

                {/* Title (required) & Author */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="book-title-input"
                      className="block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Book Title *
                    </label>
                    <input
                      id="book-title-input"
                      type="text"
                      value={draft.title}
                      onChange={(e) => {
                        setDraft((prev) => ({ ...prev, title: e.target.value }));
                        setFormError(null);
                      }}
                      placeholder="e.g. Kitchen / 보이지 않는 도시들"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="book-author-input"
                      className="block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Author
                    </label>
                    <input
                      id="book-author-input"
                      type="text"
                      value={draft.author}
                      onChange={(e) => setDraft((prev) => ({ ...prev, author: e.target.value }))}
                      placeholder="e.g. Banana Yoshimoto"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>
                </div>

                {/* Publisher + Pages (for Shelf spine thickness!) + Format (custom glass dropdown) */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="book-publisher-input"
                      className="block truncate font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Publisher
                    </label>
                    <input
                      id="book-publisher-input"
                      type="text"
                      value={draft.publisher}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, publisher: e.target.value }))
                      }
                      placeholder="e.g. 민음사 / Grove Press"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="book-pages-input"
                      className="block truncate font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Pages (Shelf)
                    </label>
                    <input
                      id="book-pages-input"
                      type="number"
                      min={1}
                      max={9999}
                      value={draft.pages}
                      onChange={(e) => setDraft((prev) => ({ ...prev, pages: e.target.value }))}
                      placeholder="e.g. 288"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 font-mono text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>

                  <div ref={formatMenuRef} className="relative space-y-1">
                    <span className="block truncate font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                      Format
                    </span>
                    <button
                      type="button"
                      onClick={() => setFormatMenuOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={formatMenuOpen}
                      aria-label="Book format"
                      className={`flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 text-left text-[15px] font-light text-sky-950 transition-colors outline-none sm:text-xs ${
                        formatMenuOpen
                          ? "border-sky-400 bg-white/65"
                          : "border-white/75 bg-white/38 hover:bg-white/55"
                      }`}
                    >
                      <span className="truncate">{BOOK_FORMAT_LABELS[draft.format]}</span>
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        className={`h-3.5 w-3.5 shrink-0 text-sky-900/60 transition-transform duration-200 ${
                          formatMenuOpen ? "rotate-180" : ""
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

                    {formatMenuOpen && (
                      <div
                        role="listbox"
                        aria-label="Book format options"
                        className="animate-fade-soft absolute right-0 left-0 z-30 mt-1.5 rounded-xl border border-white/90 bg-white/95 p-1 shadow-[0_14px_34px_-8px_rgba(20,76,104,0.22),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-2xl"
                      >
                        {FORMAT_OPTIONS.map((fmt) => {
                          const selected = fmt === draft.format;
                          return (
                            <button
                              key={fmt}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => {
                                setDraft((prev) => ({ ...prev, format: fmt }));
                                setFormatMenuOpen(false);
                              }}
                              className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs whitespace-nowrap transition-colors ${
                                selected
                                  ? "bg-sky-100/85 font-medium text-sky-950"
                                  : "font-light text-sky-900/80 hover:bg-sky-50/70 hover:text-sky-950"
                              }`}
                            >
                              <span>{BOOK_FORMAT_LABELS[fmt]}</span>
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
                </div>

                {/* Date + Year + Optional Rating */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="book-date-input"
                      className="block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      {draft.status === "finished"
                        ? "Finished Date"
                        : draft.status === "reading"
                          ? "Started Date"
                          : "Added Date"}
                    </label>
                    <input
                      id="book-date-input"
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
                      htmlFor="book-year-input"
                      className="block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Category Year
                    </label>
                    <input
                      id="book-year-input"
                      type="number"
                      min={1900}
                      max={2100}
                      value={draft.year}
                      onChange={(e) => setDraft((prev) => ({ ...prev, year: e.target.value }))}
                      placeholder="2026"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 font-mono text-[15px] font-light text-sky-950 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>

                  {draft.status === "finished" && (
                    <div ref={ratingMenuRef} className="relative space-y-1">
                      <span className="block truncate font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                        Rating {draft.rating ? `· ${draft.rating} / 5.0` : "(Optional)"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRatingMenuOpen((prev) => !prev)}
                        aria-haspopup="listbox"
                        aria-expanded={ratingMenuOpen}
                        aria-label="Book rating"
                        className={`flex h-9 w-full cursor-pointer items-center justify-between gap-1.5 rounded-lg border px-2.5 text-left font-mono text-xs text-sky-950 transition-colors outline-none ${
                          ratingMenuOpen
                            ? "border-sky-400 bg-white/65"
                            : "border-white/75 bg-white/38 hover:bg-white/55"
                        }`}
                      >
                        <span className="tabular-nums">
                          {draft.rating ? `★ ${draft.rating}` : "Unrated"}
                        </span>
                        <span className="flex shrink-0 items-center gap-1">
                          {draft.rating && (
                            <StarRatingDisplay rating={Number(draft.rating)} size="sm" />
                          )}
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
                          aria-label="Book rating options"
                          className="aero-scroll animate-fade-soft absolute right-0 left-0 z-30 mt-1.5 max-h-48 overflow-y-auto rounded-xl border border-white/90 bg-white/95 p-1 shadow-[0_14px_34px_-8px_rgba(20,76,104,0.22),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-2xl"
                        >
                          <button
                            type="button"
                            role="option"
                            aria-selected={draft.rating === ""}
                            onClick={() => {
                              setDraft((prev) => ({ ...prev, rating: "" }));
                              setRatingMenuOpen(false);
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 font-mono text-xs transition-colors ${
                              draft.rating === ""
                                ? "bg-sky-100/85 font-normal text-sky-950"
                                : "font-light text-sky-900/80 hover:bg-sky-50/70 hover:text-sky-950"
                            }`}
                          >
                            <span>Unrated</span>
                            {draft.rating === "" && (
                              <span className="text-emerald-600" aria-hidden="true">
                                ✓
                              </span>
                            )}
                          </button>
                          {[...RATING_STEPS].reverse().map((score) => {
                            const val = score.toFixed(1);
                            const selected = val === draft.rating;
                            return (
                              <button
                                key={val}
                                type="button"
                                role="option"
                                aria-selected={selected}
                                onClick={() => {
                                  setDraft((prev) => ({ ...prev, rating: val }));
                                  setRatingMenuOpen(false);
                                }}
                                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 font-mono text-xs transition-colors ${
                                  selected
                                    ? "bg-sky-100/85 font-normal text-sky-950"
                                    : "font-light text-sky-900/80 hover:bg-sky-50/70 hover:text-sky-950"
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <span className="tabular-nums">{val}</span>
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

                {/* Tags (Preset + Permanent Custom Library + Korean IME safe) */}
                <div className="space-y-2.5 rounded-[12px] border border-white/65 bg-white/22 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                      Tags (Custom tags save permanently)
                    </span>
                    <span className="font-mono text-[10px] font-light text-sky-900/50">
                      {draft.tags.length} selected
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_BOOK_TAGS.map((tag) => {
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
                      placeholder="Create a reusable tag (e.g. architecture, 시집, 小説)..."
                      aria-label="Add custom book tag"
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

                {/* Cover Upload / URL (object-contain — zero distortion/cropping!) */}
                <div className="space-y-2 rounded-[12px] border border-white/65 bg-white/22 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                      Book Cover (Detail view only · preserves original aspect ratio)
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={ACCEPTED_IMAGE_INPUT}
                        onChange={handleCoverUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={coverBusy}
                        onClick={() => fileInputRef.current?.click()}
                        className="cursor-pointer rounded-md border border-white/80 bg-white/48 px-2.5 py-1 text-[11px] font-medium text-sky-950 transition-all hover:bg-white/75 disabled:opacity-50"
                      >
                        {coverBusy ? "Optimizing..." : "Upload Cover"}
                      </button>
                      {draft.coverUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setCoverError(null);
                            setDraft((prev) => ({ ...prev, coverUrl: "" }));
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
                      const previewSrc = getSafeImageSrc(draft.coverUrl);
                      return previewSrc && !brokenCoverUrls.has(previewSrc) ? (
                        <div className="h-16 w-11 shrink-0 overflow-hidden rounded-md border border-white/80 bg-white/40">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={previewSrc}
                            alt="Cover preview"
                            onError={() =>
                              setBrokenCoverUrls((prev) => new Set(prev).add(previewSrc))
                            }
                            className="h-full w-full object-contain"
                          />
                        </div>
                      ) : null;
                    })()}
                    <input
                      type="url"
                      value={draft.coverUrl.startsWith("data:") ? "" : draft.coverUrl}
                      onChange={(e) => {
                        setCoverError(null);
                        setDraft((prev) => ({ ...prev, coverUrl: e.target.value }));
                      }}
                      placeholder={
                        draft.coverUrl.startsWith("data:")
                          ? "Uploaded cover ready (or paste an image URL to replace)"
                          : "Or paste cover image URL (https://...)"
                      }
                      aria-label="Cover image URL"
                      className="h-9 min-w-0 flex-1 rounded-lg border border-white/70 bg-white/35 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>
                  {coverError && (
                    <p className="rounded-md border border-rose-200/80 bg-rose-50/70 px-2.5 py-1.5 text-[11px] text-rose-700">
                      {coverError}
                    </p>
                  )}
                </div>

                {/* Favorite Quote (Optional highlighted passage) */}
                <div className="space-y-1">
                  <label
                    htmlFor="book-quote-input"
                    className="block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                  >
                    Favorite Quote / Highlighted Line (Optional)
                  </label>
                  <textarea
                    id="book-quote-input"
                    rows={2}
                    value={draft.quote}
                    onChange={(e) => setDraft((prev) => ({ ...prev, quote: e.target.value }))}
                    placeholder="Save a favorite passage or sentence that stayed with you..."
                    className="aero-scroll w-full resize-y rounded-[12px] border border-white/75 bg-white/38 p-3 text-[15px] leading-relaxed font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-[13px]"
                  />
                </div>

                {/* Long-Form Reading Notes / Review */}
                <div className="space-y-1">
                  <label
                    htmlFor="book-review-input"
                    className="block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                  >
                    {draft.status === "to-read"
                      ? "Reading Memo (Optional)"
                      : "Reading Notes / Essay (Optional · long-form prose supported)"}
                  </label>
                  <textarea
                    id="book-review-input"
                    rows={6}
                    value={draft.review}
                    onChange={(e) => setDraft((prev) => ({ ...prev, review: e.target.value }))}
                    placeholder="Write freely — thoughts, chapters, atmosphere, or why you picked it up..."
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
                      {viewMode.editingId ? "Save Changes" : "Save to Library"}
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
