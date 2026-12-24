"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FOOD_CATEGORIES,
  FOOD_CATEGORY_LABELS,
  formatFoodDate,
  formatFoodRating,
  getSafeMapHref,
  PRESET_FOOD_TAGS,
  type FoodCategory,
  type FoodEntry,
  type FoodSortBy,
  type FoodStatus,
} from "@/data/foods";
import type { FoodArchiveController, FoodDraftInput } from "@/hooks/useFoodArchive";
import { useRibbonSingleLine } from "@/hooks/useRibbonSingleLine";
import {
  ACCEPTED_IMAGE_INPUT,
  compressAspectImage,
  getSafeImageSrc,
  validateImageUrlInput,
} from "@/lib/archiveImage";
import { StarRatingDisplay } from "./StarRatingDisplay";

interface FoodArchiveModalProps {
  archive: FoodArchiveController;
  isAdmin: boolean;
  onClose: () => void;
}

type ModalViewMode =
  | { kind: "browse" }
  | { kind: "detail"; foodId: string }
  | { kind: "form"; editingId: string | null };

type BrowseDisplayMode = "index" | "cards";

interface FormDraft {
  status: FoodStatus;
  title: string;
  place: string;
  location: string;
  category: FoodCategory;
  date: string;
  year: string;
  rating: string;
  mapUrl: string;
  photoUrl: string;
  note: string;
  tags: string[];
  visitCount: number;
  isFavorite: boolean;
}

const SORT_OPTIONS: {
  value: FoodSortBy;
  shortLabel: string;
  fullLabel: string;
  visitedOnly?: boolean;
}[] = [
  { value: "date-desc", shortLabel: "Newest", fullLabel: "Order: Newest first" },
  { value: "date-asc", shortLabel: "Oldest", fullLabel: "Order: Oldest first" },
  {
    value: "rating-desc",
    shortLabel: "Rating ↓",
    fullLabel: "Rating: High → Low",
    visitedOnly: true,
  },
  {
    value: "rating-asc",
    shortLabel: "Rating ↑",
    fullLabel: "Rating: Low → High",
    visitedOnly: true,
  },
];

const RATING_STEPS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0];
const COLLAPSED_TAG_LIMIT = 4;

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function createEmptyDraft(defaultStatus: FoodStatus): FormDraft {
  const today = getTodayIso();
  return {
    status: defaultStatus,
    title: "",
    place: "",
    location: "",
    category: "cafe",
    date: today,
    year: today.slice(0, 4),
    rating: defaultStatus === "visited" ? "4.0" : "",
    mapUrl: "",
    photoUrl: "",
    note: "",
    tags: [],
    visitCount: defaultStatus === "visited" ? 1 : 0,
    isFavorite: false,
  };
}

function createDraftFromFood(food: FoodEntry): FormDraft {
  return {
    status: food.status,
    title: food.title,
    place: food.place,
    location: food.location,
    category: food.category,
    date: food.date || getTodayIso(),
    year: String(food.year),
    rating: food.rating !== null ? food.rating.toFixed(1) : "",
    mapUrl: food.mapUrl ?? "",
    photoUrl: food.photoUrl ?? "",
    note: food.note,
    tags: [...food.tags],
    visitCount: food.status === "visited" ? Math.max(1, food.visitCount) : 0,
    isFavorite: food.isFavorite,
  };
}

export function FoodArchiveModal({ archive, isAdmin, onClose }: FoodArchiveModalProps) {
  const [activeStatus, setActiveStatus] = useState<FoodStatus>("visited");
  const [browseDisplay, setBrowseDisplay] = useState<BrowseDisplayMode>("cards");
  const [selectedYear, setSelectedYear] = useState<number | "all">("all");
  const [selectedTag, setSelectedTag] = useState<string | "all">("all");
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [sortBy, setSortBy] = useState<FoodSortBy>("date-desc");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<ModalViewMode>({ kind: "browse" });

  // Compose / Edit form state (Admin only)
  const [draft, setDraft] = useState<FormDraft>(() => createEmptyDraft("visited"));
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [ratingMenuOpen, setRatingMenuOpen] = useState(false);
  const [customTagInput, setCustomTagInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [brokenPhotoUrls, setBrokenPhotoUrls] = useState<Set<string>>(() => new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Smooth exit animation state
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);
  const categoryMenuRef = useRef<HTMLDivElement | null>(null);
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
      if (categoryMenuOpen) {
        setCategoryMenuOpen(false);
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
  }, [viewMode.kind, sortMenuOpen, categoryMenuOpen, ratingMenuOpen, handleClose]);

  useEffect(() => {
    if (!sortMenuOpen && !categoryMenuOpen && !ratingMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (sortMenuOpen && sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortMenuOpen(false);
      }
      if (
        categoryMenuOpen &&
        categoryMenuRef.current &&
        !categoryMenuRef.current.contains(e.target as Node)
      ) {
        setCategoryMenuOpen(false);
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
  }, [sortMenuOpen, categoryMenuOpen, ratingMenuOpen]);

  const visitedCount = useMemo(
    () => archive.foods.filter((f) => f.status === "visited").length,
    [archive.foods],
  );
  const wantCount = useMemo(
    () => archive.foods.filter((f) => f.status === "want").length,
    [archive.foods],
  );

  // Dynamic years for current status tab
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (const f of archive.foods) {
      if (f.status === activeStatus) {
        years.add(f.year);
      }
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [archive.foods, activeStatus]);

  // Dynamic tags sorted by frequency (only tags actually used in this status tab appear)
  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of archive.foods) {
      if (f.status !== activeStatus) continue;
      for (const t of f.tags) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  }, [archive.foods, activeStatus]);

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

  const effectiveSort: FoodSortBy =
    activeStatus !== "visited" && (sortBy === "rating-desc" || sortBy === "rating-asc")
      ? "date-desc"
      : sortBy;

  const availableSortOptions = useMemo(
    () => SORT_OPTIONS.filter((opt) => !opt.visitedOnly || activeStatus === "visited"),
    [activeStatus],
  );

  const activeSortOption =
    availableSortOptions.find((opt) => opt.value === effectiveSort) ?? availableSortOptions[0];

  const filteredFoods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = archive.foods.filter((f) => {
      if (f.status !== activeStatus) return false;
      if (effectiveYear !== "all" && f.year !== effectiveYear) return false;
      if (effectiveTag !== "all" && !f.tags.includes(effectiveTag)) return false;
      if (favoritesOnly && !f.isFavorite) return false;
      if (q) {
        const hay =
          `${f.title} ${f.place} ${f.location} ${f.category} ${f.tags.join(" ")} ${f.note}`.toLowerCase();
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
    archive.foods,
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

    const map = new Map<number, FoodEntry[]>();
    for (const item of filteredFoods) {
      const bucket = map.get(item.year) ?? [];
      bucket.push(item);
      map.set(item.year, bucket);
    }
    return Array.from(map.entries());
  }, [filteredFoods, effectiveYear, effectiveSort]);

  const activeDetailFood =
    viewMode.kind === "detail"
      ? archive.foods.find((f) => f.id === viewMode.foodId) ?? null
      : null;

  const activeDetailMapHref = activeDetailFood ? getSafeMapHref(activeDetailFood.mapUrl) : null;

  const allCustomTagsForForm = useMemo(() => {
    const presetSet = new Set<string>(PRESET_FOOD_TAGS);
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
    setDraft(createEmptyDraft(activeStatus));
    setCustomTagInput("");
    setFormError(null);
    setConfirmDeleteId(null);
    setSortMenuOpen(false);
    setCategoryMenuOpen(false);
    setRatingMenuOpen(false);
    setViewMode({ kind: "form", editingId: null });
  };

  const openEditForm = (food: FoodEntry) => {
    if (!isAdmin) return;
    setDraft(createDraftFromFood(food));
    setCustomTagInput("");
    setFormError(null);
    setConfirmDeleteId(null);
    setSortMenuOpen(false);
    setCategoryMenuOpen(false);
    setRatingMenuOpen(false);
    setViewMode({ kind: "form", editingId: food.id });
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

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    setPhotoError(null);
    setFormError(null);
    try {
      const dataUrl = await compressAspectImage(file, undefined, {
        folder: "foods",
        visibility: "public",
      });
      setDraft((prev) => ({ ...prev, photoUrl: dataUrl }));
    } catch (err) {
      setPhotoError(
        err instanceof Error
          ? err.message
          : "Could not process that image file. Try a JPG, PNG, or WebP.",
      );
    } finally {
      setPhotoBusy(false);
      e.target.value = "";
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    const cleanTitle = draft.title.trim();
    if (!cleanTitle) {
      setFormError("Please enter a menu or spot name.");
      return;
    }

    const rawMap = draft.mapUrl.trim();
    if (rawMap && !getSafeMapHref(rawMap)) {
      setFormError("Map link must start with https:// or http://");
      return;
    }

    const photoCheck = validateImageUrlInput(draft.photoUrl);
    if (!photoCheck.ok) {
      setPhotoError(photoCheck.error);
      setFormError(photoCheck.error);
      return;
    }

    const parsedYear =
      Number.parseInt(draft.year, 10) ||
      Number.parseInt(draft.date.slice(0, 4), 10) ||
      new Date().getFullYear();

    const parsedRating = draft.rating ? Number.parseFloat(draft.rating) : null;

    const payload: FoodDraftInput = {
      status: draft.status,
      title: cleanTitle,
      place: draft.place.trim(),
      location: draft.location.trim(),
      category: draft.category,
      date: draft.date || getTodayIso(),
      year: Math.min(2100, Math.max(1900, parsedYear)),
      rating:
        draft.status === "visited" && parsedRating !== null && Number.isFinite(parsedRating)
          ? parsedRating
          : null,
      mapUrl: rawMap || undefined,
      photoUrl: photoCheck.value || undefined,
      note: draft.note.trim(),
      tags: draft.tags,
      visitCount: draft.status === "visited" ? Math.max(1, draft.visitCount) : 0,
      isFavorite: draft.isFavorite,
    };

    if (viewMode.kind === "form" && viewMode.editingId) {
      archive.updateFood(viewMode.editingId, payload);
      setActiveStatus(payload.status);
      setViewMode({ kind: "detail", foodId: viewMode.editingId });
    } else {
      const created = archive.addFood(payload);
      setActiveStatus(payload.status);
      setSelectedYear("all");
      setSelectedTag("all");
      setViewMode({ kind: "detail", foodId: created.id });
    }
  };

  const handleDeleteFood = (id: string) => {
    if (!isAdmin) return;
    archive.deleteFood(id);
    setConfirmDeleteId(null);
    setViewMode({ kind: "browse" });
  };

  const openFoodDetail = (foodId: string) => {
    setConfirmDeleteId(null);
    setSortMenuOpen(false);
    setViewMode({ kind: "detail", foodId });
  };

  // === INDEX ROW RENDERER (Clean text menu rows — no big photos) ===
  const renderFoodRow = (food: FoodEntry, index: number) => (
    <button
      key={food.id}
      type="button"
      onClick={() => openFoodDetail(food.id)}
      className="group flex w-full cursor-pointer items-center gap-3 rounded-[10px] border border-white/60 bg-white/24 px-3.5 py-2.5 text-left transition-all duration-200 hover:border-white/90 hover:bg-white/48 hover:shadow-[0_6px_18px_-8px_rgba(24,108,140,0.22)] active:scale-[0.996]"
    >
      {/* Index + Favorite */}
      <div className="flex w-10 shrink-0 items-center gap-1.5">
        <span className="font-mono text-[10px] font-light tabular-nums text-sky-900/45">
          {String(index + 1).padStart(2, "0")}
        </span>
        {food.isFavorite ? (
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

      {/* Menu/Title + Place / Location */}
      <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-2.5">
        <p className="truncate text-[13px] font-medium text-sky-950 group-hover:text-sky-900">
          {food.title}
        </p>
        {(food.place || food.location) && (
          <p className="truncate text-[11px] font-light text-sky-900/62">
            {food.place}
            {food.place && food.location ? " · " : ""}
            {food.location}
          </p>
        )}
      </div>

      {/* Category Pill */}
      <span className="hidden shrink-0 rounded-md border border-white/65 bg-white/30 px-1.5 py-0.5 font-mono text-[9px] font-light text-sky-900/65 md:inline-block">
        {FOOD_CATEGORY_LABELS[food.category]}
      </span>

      {/* Revisit Badge */}
      {food.status === "visited" && food.visitCount >= 2 && (
        <span
          title={`Visited ${food.visitCount} times`}
          className="shrink-0 rounded-md border border-emerald-200/80 bg-emerald-50/65 px-1.5 py-0.5 font-mono text-[10px] font-normal text-emerald-800"
        >
          ↻ ×{food.visitCount}
        </span>
      )}

      {/* Rating (Visited only) */}
      {food.status === "visited" && food.rating !== null && (
        <div className="flex shrink-0 items-center gap-1.5 rounded-md border border-white/65 bg-white/32 px-2 py-0.5">
          <span className="hidden sm:inline-flex">
            <StarRatingDisplay rating={food.rating} size="sm" />
          </span>
          <span className="font-mono text-[11px] font-normal tabular-nums text-sky-950">
            <span className="mr-0.5 text-sky-500 sm:hidden">★</span>
            {formatFoodRating(food.rating)}
          </span>
        </div>
      )}

      {/* Date */}
      <span className="hidden w-[78px] shrink-0 text-right font-mono text-[11px] font-light tabular-nums text-sky-900/60 sm:inline-block">
        {formatFoodDate(food.date)}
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

  // === MINIMAL CARDS RENDERER (Clean photo frame + simple title only!) ===
  const renderFoodCardGrid = (items: FoodEntry[]) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {items.map((food) => (
        <button
          key={food.id}
          type="button"
          onClick={() => openFoodDetail(food.id)}
          className="group flex cursor-pointer flex-col overflow-hidden rounded-[12px] border border-white/75 bg-white/26 p-2 text-left shadow-[0_6px_18px_-10px_rgba(20,76,104,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-200 hover:-translate-y-1 hover:border-white hover:bg-white/48 hover:shadow-[0_14px_28px_-10px_rgba(14,165,233,0.25)] active:scale-[0.99]"
        >
          {/* Clean Photo Slot (object-contain — zero distortion/cropping!) */}
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[8px] border border-white/70 bg-gradient-to-br from-white/72 via-sky-50/48 to-emerald-50/42">
            {(() => {
              const safeSrc = getSafeImageSrc(food.photoUrl);
              return safeSrc && !brokenPhotoUrls.has(safeSrc) ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={safeSrc}
                  alt={food.title}
                  onError={() => setBrokenPhotoUrls((prev) => new Set(prev).add(safeSrc))}
                  className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                />
              ) : (
                /* Minimal Y2K Frosted Menu Card Placeholder */
                <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-3 text-center">
                  <span className="rounded-md border border-white/80 bg-white/50 px-2 py-0.5 font-mono text-[9px] font-light tracking-widest text-sky-900/60 uppercase">
                    {FOOD_CATEGORY_LABELS[food.category]}
                  </span>
                  <span className="font-mono text-[10px] font-light text-sky-900/45">
                    {food.location || food.year}
                  </span>
                </div>
              );
            })()}

            {/* Tiny Favorite Star on Card Corner */}
            {food.isFavorite && (
              <span
                aria-label="Favorite"
                className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-white/85 bg-white/70 text-sky-500 shadow-xs backdrop-blur-sm"
              >
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-3 w-3" aria-hidden="true">
                  <path d="M10 2.2L12.35 6.96L17.6 7.72L13.8 11.42L14.7 16.65L10 14.18L5.3 16.65L6.2 11.42L2.4 7.72L7.65 6.96L10 2.2Z" />
                </svg>
              </span>
            )}
          </div>

          {/* Simple Clean Title Only (+ subtle place subtitle) */}
          <div className="mt-2 px-0.5">
            <p className="line-clamp-1 text-xs font-medium text-sky-950">{food.title}</p>
            {food.place && (
              <p className="mt-0.5 line-clamp-1 text-[10px] font-light text-sky-900/58">
                {food.place}
              </p>
            )}
          </div>
        </button>
      ))}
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
      aria-label="Dining Archive"
    >
      {/* Large Y2K / Near-Future Crystal Glass Dining Window */}
      <div
        className={`aero-window flex h-[90dvh] max-h-[840px] w-full max-w-[1020px] flex-col overflow-hidden rounded-2xl ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Window Title Bar */}
        <header className="aero-window-header flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {/* Glass Dining Plate Emblem */}
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/90 bg-gradient-to-br from-white/88 via-lime-100/65 to-sky-200/70 shadow-[0_2px_10px_rgba(34,197,94,0.16),inset_0_1px_1px_rgba(255,255,255,1)]">
              <span className="h-4 w-4 rounded-full border border-sky-500/35 bg-white/70" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-xl leading-none font-normal tracking-wide text-sky-950 sm:text-2xl">
                  Dining Archive
                </h2>
                <span className="hidden rounded-md border border-white/70 bg-white/35 px-2 py-0.5 font-mono text-[10px] font-light tracking-wider text-sky-900/70 sm:inline-block">
                  {String(archive.foods.length).padStart(2, "0")} SPOTS
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] font-light text-sky-900/58">
                C:\SugarFreeHouse\House\Dining.app
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Compact Header View Switcher: Cards (default) <-> Index (beside + Log Food & X) */}
            {viewMode.kind === "browse" && (
              <div
                role="group"
                aria-label="Display mode"
                className="inline-flex h-8 items-center rounded-lg border border-white/80 bg-white/36 p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
              >
                <button
                  type="button"
                  onClick={() => setBrowseDisplay("cards")}
                  aria-pressed={browseDisplay === "cards"}
                  title="Minimal card grid view"
                  className={`flex h-full cursor-pointer items-center gap-1 rounded-[6px] px-2 font-mono text-[10px] transition-all ${
                    browseDisplay === "cards"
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
                  <span className="hidden sm:inline">Cards</span>
                </button>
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
              </div>
            )}

            {/* Admin-Only Touch Tab: Log Food */}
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
                <span className="relative z-10">Log Food</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Dining Archive"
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

        {/* === VIEW 1: BROWSE (Index <-> Minimal Cards) === */}
        {viewMode.kind === "browse" && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Top Controls */}
            <div className="shrink-0 space-y-2.5 border-b border-white/55 bg-white/14 px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {/* 2 Status Tabs: Visited / Want to Try */}
                <div className="inline-flex rounded-[10px] border border-white/70 bg-white/25 p-1 shadow-[inset_0_1px_1px_rgba(255,255,255,0.75)]">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStatus("visited");
                      setSelectedYear("all");
                      setSelectedTag("all");
                      setTagsExpanded(false);
                    }}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                      activeStatus === "visited"
                        ? "bg-white/78 text-sky-950 shadow-sm"
                        : "text-sky-900/65 hover:text-sky-950"
                    }`}
                  >
                    <span>Visited</span>
                    <span className="font-mono text-[10px] font-light text-sky-900/60">
                      {visitedCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStatus("want");
                      setSelectedYear("all");
                      setSelectedTag("all");
                      setTagsExpanded(false);
                    }}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                      activeStatus === "want"
                        ? "bg-white/78 text-sky-950 shadow-sm"
                        : "text-sky-900/65 hover:text-sky-950"
                    }`}
                  >
                    <span>Want to Try</span>
                    <span className="font-mono text-[10px] font-light text-sky-900/60">
                      {wantCount}
                    </span>
                  </button>
                </div>

                {/* Right Toolbar: Favorites + Glass Sort + Search */}
                <div className="flex flex-wrap items-center gap-2">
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

                  {/* Custom Glass Sort Dropdown */}
                  <div ref={sortMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setSortMenuOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={sortMenuOpen}
                      aria-label="Sort food entries"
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
                    placeholder="Menu / place / area..."
                    aria-label="Search food entries"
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

            {/* Index Column Header (Index mode only) */}
            {browseDisplay === "index" && (
              <div className="hidden shrink-0 items-center gap-3 border-b border-white/40 px-7 py-2 font-mono text-[10px] font-light tracking-wider text-sky-900/50 uppercase sm:flex">
                <span className="w-10">No.</span>
                <span className="flex-1">Menu / Place</span>
                <span className="hidden w-14 text-center md:inline-block">Type</span>
                {activeStatus === "visited" && <span className="w-28 text-center">Rating</span>}
                <span className="w-[78px] text-right">Date</span>
                <span className="w-3.5" />
              </div>
            )}

            {/* Main Scrollable Content (Index OR Minimal Cards) */}
            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 sm:px-5">
              {filteredFoods.length === 0 ? (
                <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-white/65 bg-white/14 p-8 text-center">
                  <p className="font-display text-xl text-sky-950/80">No spots logged here</p>
                  <p className="mt-1 text-xs font-light text-sky-900/60">
                    {favoritesOnly || effectiveTag !== "all"
                      ? "No entries match the current tag or favorite filter."
                      : isAdmin
                        ? 'Click "+ Log Food" to save your first spot.'
                        : "Try switching tabs or clearing filters."}
                  </p>
                </div>
              ) : browseDisplay === "cards" ? (
                <div className="animate-fade-soft space-y-5">
                  {groupedByYear
                    ? groupedByYear.map(([yr, items]) => (
                        <section key={yr} className="space-y-2.5">
                          <div className="flex items-center gap-2.5 px-1">
                            <span className="font-display text-lg leading-none text-sky-950">
                              {yr}
                            </span>
                            <span className="font-mono text-[10px] font-light text-sky-900/50">
                              {String(items.length).padStart(2, "0")}{" "}
                              {items.length === 1 ? "spot" : "spots"}
                            </span>
                            <div className="h-px flex-1 bg-gradient-to-r from-white/75 to-transparent" />
                          </div>
                          {renderFoodCardGrid(items)}
                        </section>
                      ))
                    : renderFoodCardGrid(filteredFoods)}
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
                          {items.length === 1 ? "spot" : "spots"}
                        </span>
                        <div className="h-px flex-1 bg-gradient-to-r from-white/75 to-transparent" />
                      </div>
                      <div className="space-y-1.5">
                        {items.map((food, i) => renderFoodRow(food, i))}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <div className="animate-fade-soft space-y-1.5">
                  {filteredFoods.map((food, i) => renderFoodRow(food, i))}
                </div>
              )}
            </div>

            {/* Y2K Status Footer */}
            <footer className="flex shrink-0 items-center justify-between border-t border-white/50 bg-white/12 px-4 py-2 font-mono text-[10px] font-light text-sky-900/60 sm:px-5">
              <span>
                Showing {filteredFoods.length} · Select a spot to view photo, map &amp; notes
              </span>
              <span>{isAdmin ? "OWNER MODE · EDIT ENABLED" : "READ-ONLY ARCHIVE"}</span>
            </footer>
          </div>
        )}

        {/* === VIEW 2: INDIVIDUAL FOOD DETAIL (Photo + Map Link + Specs + Notes) === */}
        {viewMode.kind === "detail" && activeDetailFood && (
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
                <span>Back to {browseDisplay === "cards" ? "Cards" : "Index"}</span>
              </button>

              {/* Admin-Only Action Bar */}
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => archive.toggleFavorite(activeDetailFood.id)}
                    className={`flex h-7 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-all ${
                      activeDetailFood.isFavorite
                        ? "border-emerald-300/90 bg-emerald-100/75 text-emerald-950"
                        : "border-white/70 bg-white/35 text-sky-900/80 hover:bg-white/60"
                    }`}
                  >
                    <span>{activeDetailFood.isFavorite ? "★ Favorited" : "☆ Favorite"}</span>
                  </button>

                  {activeDetailFood.status === "visited" && (
                    <button
                      type="button"
                      onClick={() => archive.incrementVisitCount(activeDetailFood.id)}
                      className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-white/70 bg-white/35 px-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-white/65"
                    >
                      <span>↻ +1 Revisit</span>
                    </button>
                  )}

                  {activeDetailFood.status === "want" && (
                    <button
                      type="button"
                      onClick={() => {
                        archive.markAsVisited(
                          activeDetailFood.id,
                          activeDetailFood.rating,
                          getTodayIso(),
                        );
                        setActiveStatus("visited");
                      }}
                      className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-sky-300/85 bg-sky-100/70 px-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-sky-200/75"
                    >
                      <span>Mark Visited</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditForm(activeDetailFood)}
                    className="flex h-7 cursor-pointer items-center rounded-lg border border-white/70 bg-white/35 px-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-white/65"
                  >
                    Edit
                  </button>

                  {confirmDeleteId === activeDetailFood.id ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteFood(activeDetailFood.id)}
                      className="flex h-7 cursor-pointer items-center rounded-lg border border-rose-300 bg-rose-500/85 px-2.5 text-xs font-medium text-white transition-all hover:bg-rose-500"
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeDetailFood.id)}
                      className="flex h-7 cursor-pointer items-center rounded-lg border border-white/70 bg-white/25 px-2.5 text-xs font-medium text-rose-700/85 transition-all hover:border-rose-300 hover:bg-rose-50/75"
                    >
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Scrollable Detail Body */}
            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7">
              <div className="mx-auto grid max-w-[880px] grid-cols-1 gap-7 md:grid-cols-[260px_minmax(0,1fr)] md:gap-9">
                {/* Left: Glass Photo Frame (object-contain) + Specs + Map Link */}
                <div className="mx-auto w-[240px] md:mx-0 md:w-full">
                  <div className="relative aspect-[4/4] w-full overflow-hidden rounded-[14px] border border-white/85 bg-gradient-to-br from-white/72 via-sky-50/50 to-emerald-50/45 shadow-[0_18px_40px_-14px_rgba(20,82,110,0.24),inset_0_1px_1px_rgba(255,255,255,0.98)]">
                    {(() => {
                      const safeSrc = getSafeImageSrc(activeDetailFood.photoUrl);
                      return safeSrc && !brokenPhotoUrls.has(safeSrc) ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={safeSrc}
                          alt={activeDetailFood.title}
                          onError={() =>
                            setBrokenPhotoUrls((prev) => new Set(prev).add(safeSrc))
                          }
                          className="h-full w-full object-contain"
                        />
                      ) : (
                      /* Y2K Glass Menu Receipt Placeholder */
                      <div className="flex h-full w-full flex-col justify-between p-4">
                        <div className="flex items-center justify-between border-b border-sky-900/12 pb-2 font-mono text-[9px] font-light tracking-widest text-sky-900/55 uppercase">
                          <span>SFH-CAFE</span>
                          <span>{FOOD_CATEGORY_LABELS[activeDetailFood.category]}</span>
                        </div>
                        <div className="space-y-1.5 py-2 text-center">
                          <p className="line-clamp-3 font-display text-xl leading-snug text-sky-950">
                            {activeDetailFood.title}
                          </p>
                          {activeDetailFood.place && (
                            <p className="truncate text-xs font-light text-sky-900/68">
                              {activeDetailFood.place}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center justify-between border-t border-sky-900/12 pt-2 font-mono text-[9px] font-light text-sky-900/55">
                          <span className="truncate">{activeDetailFood.location || "Archive"}</span>
                          <span>{activeDetailFood.year}</span>
                        </div>
                      </div>
                    );
                    })()}
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/26 to-transparent" />
                  </div>

                  {/* Map Link Button (only if a valid https:// map URL was saved) */}
                  {activeDetailMapHref && (
                    <a
                      href={activeDetailMapHref}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] border border-white/85 bg-white/46 text-xs font-medium text-sky-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] transition-all hover:bg-white/75 active:scale-[0.99]"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        className="h-3.5 w-3.5 text-sky-600"
                        aria-hidden="true"
                      >
                        <path
                          d="M8 14C8 14 12.5 10.2 12.5 6.5C12.5 4.01 10.49 2 8 2C5.51 2 3.5 4.01 3.5 6.5C3.5 10.2 8 14 8 14Z"
                          stroke="currentColor"
                          strokeWidth="1.4"
                        />
                        <circle cx="8" cy="6.5" r="1.5" fill="currentColor" />
                      </svg>
                      <span>Open Map ↗</span>
                    </a>
                  )}

                  {/* Spec Strip */}
                  <div className="mt-2.5 grid grid-cols-2 gap-2 font-mono text-[10px] font-light">
                    <div className="rounded-lg border border-white/65 bg-white/25 px-2.5 py-2 text-center">
                      <p className="text-sky-900/50 uppercase">Category</p>
                      <p className="mt-0.5 text-[11px] font-normal text-sky-950">
                        {FOOD_CATEGORY_LABELS[activeDetailFood.category]}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/65 bg-white/25 px-2.5 py-2 text-center">
                      <p className="text-sky-900/50 uppercase">
                        {activeDetailFood.status === "visited" ? "Visited" : "Saved"}
                      </p>
                      <p className="mt-0.5 text-[11px] font-normal text-sky-950">
                        {formatFoodDate(activeDetailFood.date)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right: Metadata + Tags + Tasting Notes */}
                <article className="min-w-0 space-y-5">
                  <div className="space-y-2.5 border-b border-white/55 pb-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider uppercase ${
                          activeDetailFood.status === "visited"
                            ? "border-sky-200/85 bg-sky-50/70 text-sky-800"
                            : "border-white/75 bg-white/40 text-sky-900/75"
                        }`}
                      >
                        {activeDetailFood.status === "visited" ? "Visited" : "Want to Try"}
                      </span>
                      {activeDetailFood.status === "visited" &&
                        activeDetailFood.visitCount >= 2 && (
                          <span className="rounded-md border border-emerald-200/85 bg-emerald-50/70 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-800">
                            ↻ Revisit ×{activeDetailFood.visitCount}
                          </span>
                        )}
                      {activeDetailFood.isFavorite && (
                        <span className="rounded-md border border-emerald-200/85 bg-emerald-50/75 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-800">
                          ★ Favorite Spot
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-3xl leading-tight font-normal text-sky-950 sm:text-4xl">
                      {activeDetailFood.title}
                    </h3>

                    {(activeDetailFood.place || activeDetailFood.location) && (
                      <p className="text-xs font-light text-sky-900/72 sm:text-sm">
                        {activeDetailFood.place && (
                          <span className="font-medium text-sky-950">{activeDetailFood.place}</span>
                        )}
                        {activeDetailFood.place && activeDetailFood.location && " · "}
                        {activeDetailFood.location && (
                          <span className="text-sky-900/65">{activeDetailFood.location}</span>
                        )}
                      </p>
                    )}

                    {activeDetailFood.status === "visited" && activeDetailFood.rating !== null && (
                      <div className="flex items-center gap-2.5 pt-1">
                        <StarRatingDisplay rating={activeDetailFood.rating} size="md" />
                        <span className="font-mono text-sm font-normal text-sky-950">
                          {formatFoodRating(activeDetailFood.rating)}{" "}
                          <span className="text-xs font-light text-sky-900/45">/ 5.0</span>
                        </span>
                      </div>
                    )}

                    {activeDetailFood.tags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                        {activeDetailFood.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              setActiveStatus(activeDetailFood.status);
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

                  {/* Tasting Notes / Memo */}
                  <div className="space-y-2">
                    <p className="font-mono text-[10px] font-light tracking-widest text-sky-900/50 uppercase">
                      {activeDetailFood.status === "want" ? "Spot Memo" : "Tasting Notes"}
                    </p>
                    {activeDetailFood.note ? (
                      <div className="rounded-[12px] border border-white/65 bg-white/26 p-4 text-[13.5px] leading-[1.85] font-light whitespace-pre-line text-sky-950/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.72)] sm:p-5">
                        {activeDetailFood.note}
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
                    setViewMode({ kind: "detail", foodId: viewMode.editingId });
                  } else {
                    setViewMode({ kind: "browse" });
                  }
                }}
                className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-white/70 bg-white/38 px-2.5 text-xs font-medium text-sky-950 transition-all hover:bg-white/68"
              >
                <span>Cancel</span>
              </button>
              <span className="font-mono text-[11px] font-light tracking-wider text-sky-900/65 uppercase">
                {viewMode.editingId ? "Edit Food Entry" : "New Food Log"}
              </span>
              <span className="w-14" />
            </div>

            <form
              onSubmit={handleSubmitForm}
              className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6"
            >
              <div className="mx-auto max-w-[780px] space-y-5">
                {/* Status + Visits + Favorite */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex rounded-[10px] border border-white/70 bg-white/25 p-1">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          status: "visited",
                          visitCount: Math.max(1, prev.visitCount),
                        }))
                      }
                      className={`cursor-pointer rounded-lg px-3.5 py-1 text-xs font-medium transition-all ${
                        draft.status === "visited"
                          ? "bg-white/80 text-sky-950 shadow-xs"
                          : "text-sky-900/65 hover:text-sky-950"
                      }`}
                    >
                      Visited
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, status: "want" }))}
                      className={`cursor-pointer rounded-lg px-3.5 py-1 text-xs font-medium transition-all ${
                        draft.status === "want"
                          ? "bg-white/80 text-sky-950 shadow-xs"
                          : "text-sky-900/65 hover:text-sky-950"
                      }`}
                    >
                      Want to Try
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {draft.status === "visited" && (
                      <div className="flex h-8 items-center gap-1 rounded-lg border border-white/70 bg-white/30 px-2 font-mono text-[11px] text-sky-950">
                        <span className="mr-1 text-[10px] font-light text-sky-900/60">
                          {draft.visitCount >= 2 ? "Revisit" : "Visits"}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              visitCount: Math.max(1, prev.visitCount - 1),
                            }))
                          }
                          aria-label="Decrease visit count"
                          className="flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-white/70 bg-white/45 text-xs hover:bg-white/80"
                        >
                          −
                        </button>
                        <span className="min-w-[26px] text-center font-normal tabular-nums">
                          ×{Math.max(1, draft.visitCount)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              visitCount: Math.min(99, Math.max(1, prev.visitCount) + 1),
                            }))
                          }
                          aria-label="Increase visit count"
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
                      <span>{draft.isFavorite ? "★ Favorite Spot" : "☆ Mark Favorite"}</span>
                    </button>
                  </div>
                </div>

                {/* Title (required) & Place */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="food-title-input"
                      className="block truncate font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Menu / Title *
                    </label>
                    <input
                      id="food-title-input"
                      type="text"
                      value={draft.title}
                      onChange={(e) => {
                        setDraft((prev) => ({ ...prev, title: e.target.value }));
                        setFormError(null);
                      }}
                      placeholder="e.g. 말차 크림 라떼 & 소금빵"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="food-place-input"
                      className="block truncate font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Cafe / Restaurant
                    </label>
                    <input
                      id="food-place-input"
                      type="text"
                      value={draft.place}
                      onChange={(e) => setDraft((prev) => ({ ...prev, place: e.target.value }))}
                      placeholder="e.g. Glasshouse Roasters / Home"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>
                </div>

                {/* Location + Category (custom glass dropdown) + Map Link */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="food-location-input"
                      className="block truncate font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Area / Neighborhood
                    </label>
                    <input
                      id="food-location-input"
                      type="text"
                      value={draft.location}
                      onChange={(e) => setDraft((prev) => ({ ...prev, location: e.target.value }))}
                      placeholder="e.g. 성수동 / Shibuya"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>

                  <div ref={categoryMenuRef} className="relative space-y-1">
                    <span className="block truncate font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                      Category
                    </span>
                    <button
                      type="button"
                      onClick={() => setCategoryMenuOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={categoryMenuOpen}
                      aria-label="Food category"
                      className={`flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 text-left text-[15px] font-light text-sky-950 transition-colors outline-none sm:text-xs ${
                        categoryMenuOpen
                          ? "border-sky-400 bg-white/65"
                          : "border-white/75 bg-white/38 hover:bg-white/55"
                      }`}
                    >
                      <span className="truncate">{FOOD_CATEGORY_LABELS[draft.category]}</span>
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        className={`h-3.5 w-3.5 shrink-0 text-sky-900/60 transition-transform duration-200 ${
                          categoryMenuOpen ? "rotate-180" : ""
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

                    {categoryMenuOpen && (
                      <div
                        role="listbox"
                        aria-label="Food category options"
                        className="animate-fade-soft absolute right-0 left-0 z-30 mt-1.5 rounded-xl border border-white/90 bg-white/95 p-1 shadow-[0_14px_34px_-8px_rgba(20,76,104,0.22),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-2xl"
                      >
                        {FOOD_CATEGORIES.map((cat) => {
                          const selected = cat === draft.category;
                          return (
                            <button
                              key={cat}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => {
                                setDraft((prev) => ({ ...prev, category: cat }));
                                setCategoryMenuOpen(false);
                              }}
                              className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs whitespace-nowrap transition-colors ${
                                selected
                                  ? "bg-sky-100/85 font-medium text-sky-950"
                                  : "font-light text-sky-900/80 hover:bg-sky-50/70 hover:text-sky-950"
                              }`}
                            >
                              <span>{FOOD_CATEGORY_LABELS[cat]}</span>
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

                  <div className="space-y-1">
                    <label
                      htmlFor="food-map-input"
                      className="block truncate font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Map Link (Optional)
                    </label>
                    <input
                      id="food-map-input"
                      type="url"
                      value={draft.mapUrl}
                      onChange={(e) => {
                        setDraft((prev) => ({ ...prev, mapUrl: e.target.value }));
                        setFormError(null);
                      }}
                      placeholder="https://naver.me/... or Google Maps"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>
                </div>

                {/* Date + Year + Optional Rating (custom glass dropdown) */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="food-date-input"
                      className="block truncate font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      {draft.status === "visited" ? "Visited Date" : "Saved Date"}
                    </label>
                    <input
                      id="food-date-input"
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
                      htmlFor="food-year-input"
                      className="block truncate font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Category Year
                    </label>
                    <input
                      id="food-year-input"
                      type="number"
                      min={1900}
                      max={2100}
                      value={draft.year}
                      onChange={(e) => setDraft((prev) => ({ ...prev, year: e.target.value }))}
                      placeholder="2026"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/38 px-3 font-mono text-[15px] font-light text-sky-950 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>

                  {draft.status === "visited" && (
                    <div ref={ratingMenuRef} className="relative space-y-1">
                      <span className="block truncate font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                        Rating {draft.rating ? `· ${draft.rating} / 5.0` : "(Optional)"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRatingMenuOpen((prev) => !prev)}
                        aria-haspopup="listbox"
                        aria-expanded={ratingMenuOpen}
                        aria-label="Food rating"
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
                          aria-label="Food rating options"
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
                    {PRESET_FOOD_TAGS.map((tag) => {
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
                      placeholder="Create a reusable tag (e.g. 디저트, 喫茶店, vegan)..."
                      aria-label="Add custom food tag"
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

                {/* Photo Upload / URL (object-contain — zero distortion/cropping!) */}
                <div className="space-y-2 rounded-[12px] border border-white/65 bg-white/22 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                      Photo (Preserves original aspect ratio)
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={ACCEPTED_IMAGE_INPUT}
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={photoBusy}
                        onClick={() => fileInputRef.current?.click()}
                        className="cursor-pointer rounded-md border border-white/80 bg-white/48 px-2.5 py-1 text-[11px] font-medium text-sky-950 transition-all hover:bg-white/75 disabled:opacity-50"
                      >
                        {photoBusy ? "Optimizing..." : "Upload Photo"}
                      </button>
                      {draft.photoUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setPhotoError(null);
                            setDraft((prev) => ({ ...prev, photoUrl: "" }));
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
                      const previewSrc = getSafeImageSrc(draft.photoUrl);
                      return previewSrc && !brokenPhotoUrls.has(previewSrc) ? (
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md border border-white/80 bg-white/40">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={previewSrc}
                            alt="Photo preview"
                            onError={() =>
                              setBrokenPhotoUrls((prev) => new Set(prev).add(previewSrc))
                            }
                            className="h-full w-full object-contain"
                          />
                        </div>
                      ) : null;
                    })()}
                    <input
                      type="url"
                      value={draft.photoUrl.startsWith("data:") ? "" : draft.photoUrl}
                      onChange={(e) => {
                        setPhotoError(null);
                        setDraft((prev) => ({ ...prev, photoUrl: e.target.value }));
                      }}
                      placeholder={
                        draft.photoUrl.startsWith("data:")
                          ? "Uploaded photo ready (or paste an image URL to replace)"
                          : "Or paste photo image URL (https://...)"
                      }
                      aria-label="Photo image URL"
                      className="h-9 min-w-0 flex-1 rounded-lg border border-white/70 bg-white/35 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                    />
                  </div>
                  {photoError && (
                    <p className="rounded-md border border-rose-200/80 bg-rose-50/70 px-2.5 py-1.5 text-[11px] text-rose-700">
                      {photoError}
                    </p>
                  )}
                </div>

                {/* Tasting Notes / Memo */}
                <div className="space-y-1">
                  <label
                    htmlFor="food-note-input"
                    className="block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                  >
                    {draft.status === "want" ? "Spot Memo (Optional)" : "Tasting Notes (Optional)"}
                  </label>
                  <textarea
                    id="food-note-input"
                    rows={5}
                    value={draft.note}
                    onChange={(e) => setDraft((prev) => ({ ...prev, note: e.target.value }))}
                    placeholder="Flavor notes, atmosphere, favorite menu item, or what to order next time..."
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
                      {viewMode.editingId ? "Save Changes" : "Save Spot"}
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
