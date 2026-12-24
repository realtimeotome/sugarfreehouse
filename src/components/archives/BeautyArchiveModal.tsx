"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BEAUTY_CATEGORIES,
  BEAUTY_CATEGORY_LABELS,
  formatBeautyDate,
  getSafeProductHref,
  PRESET_BEAUTY_TAGS,
  REPURCHASE_LABELS,
  type BeautyCategory,
  type BeautyEntry,
  type BeautySortBy,
  type BeautyStatus,
  type RepurchaseVerdict,
} from "@/data/beauty";
import type { BeautyArchiveController, BeautyDraftInput } from "@/hooks/useBeautyArchive";
import { useRibbonSingleLine } from "@/hooks/useRibbonSingleLine";
import {
  ACCEPTED_IMAGE_INPUT,
  compressAspectImage,
  getSafeImageSrc,
  validateImageUrlInput,
} from "@/lib/archiveImage";

interface BeautyArchiveModalProps {
  archive: BeautyArchiveController;
  isAdmin: boolean;
  onClose: () => void;
}

type ModalViewMode =
  | { kind: "browse" }
  | { kind: "detail"; itemId: string }
  | { kind: "form"; editingId: string | null };

type BrowseDisplayMode = "cards" | "index";

interface FormDraft {
  status: BeautyStatus;
  name: string;
  brand: string;
  category: BeautyCategory;
  scent: string;
  repurchase: RepurchaseVerdict | null;
  rating: number | null;
  note: string;
  sourceUrl: string;
  photoUrl: string;
  tags: string[];
  bottlesCount: number;
  date: string;
  isFavorite: boolean;
}

const SORT_OPTIONS: {
  value: BeautySortBy;
  shortLabel: string;
  fullLabel: string;
  ratedOnly?: boolean;
}[] = [
  { value: "date-desc", shortLabel: "Newest", fullLabel: "Order: Newest first" },
  { value: "date-asc", shortLabel: "Oldest", fullLabel: "Order: Oldest first" },
  { value: "rating-desc", shortLabel: "Rating", fullLabel: "Rating: Highest first", ratedOnly: true },
  { value: "brand-asc", shortLabel: "Brand A–Z", fullLabel: "Brand: A to Z" },
];

const RATING_CHOICES: (number | null)[] = [null, 5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5];

const CATEGORY_ACCENT_BAR: Record<BeautyCategory, string> = {
  perfume: "from-sky-300/90 to-cyan-300/80",
  skincare: "from-emerald-300/90 to-teal-300/80",
  makeup: "from-sky-300/85 to-indigo-200/80",
  "body-hair": "from-cyan-300/90 to-emerald-300/80",
  etc: "from-slate-300/80 to-sky-200/80",
};

const REPURCHASE_PILL_STYLE: Record<RepurchaseVerdict, string> = {
  yes: "border-emerald-300/80 bg-emerald-50/80 text-emerald-900",
  maybe: "border-sky-300/80 bg-sky-50/80 text-sky-900",
  no: "border-slate-300/75 bg-white/75 text-slate-600",
};

const STATUS_LABEL: Record<BeautyStatus, string> = {
  shelf: "On Shelf",
  empties: "Empties",
  wishlist: "Wishlist",
};

const COLLAPSED_TAG_LIMIT = 4;

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function createEmptyDraft(defaultStatus: BeautyStatus): FormDraft {
  return {
    status: defaultStatus,
    name: "",
    brand: "",
    category: "perfume",
    scent: "",
    repurchase: defaultStatus === "wishlist" ? null : "yes",
    rating: null,
    note: "",
    sourceUrl: "",
    photoUrl: "",
    tags: [],
    bottlesCount: defaultStatus === "wishlist" ? 0 : 1,
    date: getTodayIso(),
    isFavorite: false,
  };
}

function createDraftFromItem(item: BeautyEntry): FormDraft {
  return {
    status: item.status,
    name: item.name,
    brand: item.brand,
    category: item.category,
    scent: item.scent,
    repurchase: item.status === "wishlist" ? null : item.repurchase,
    rating: item.rating,
    note: item.note,
    sourceUrl: item.sourceUrl ?? "",
    photoUrl: item.photoUrl ?? "",
    tags: [...item.tags],
    bottlesCount: item.status === "wishlist" ? 0 : Math.max(1, item.bottlesCount),
    date: item.date || getTodayIso(),
    isFavorite: item.isFavorite,
  };
}

export function BeautyArchiveModal({ archive, isAdmin, onClose }: BeautyArchiveModalProps) {
  const [activeStatus, setActiveStatus] = useState<BeautyStatus>("shelf");
  const [browseDisplay, setBrowseDisplay] = useState<BrowseDisplayMode>("cards");
  const [selectedCategory, setSelectedCategory] = useState<BeautyCategory | "all">("all");
  const [selectedTag, setSelectedTag] = useState<string | "all">("all");
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [sortBy, setSortBy] = useState<BeautySortBy>("date-desc");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<ModalViewMode>({ kind: "browse" });

  // Compose / Edit form state (Admin only)
  const [draft, setDraft] = useState<FormDraft>(() => createEmptyDraft("shelf"));
  const [ratingMenuOpen, setRatingMenuOpen] = useState(false);
  const [customTagInput, setCustomTagInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [brokenPhotoUrls, setBrokenPhotoUrls] = useState<Set<string>>(() => new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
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
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (sortMenuOpen) {
          setSortMenuOpen(false);
          return;
        }
        if (ratingMenuOpen) {
          setRatingMenuOpen(false);
          return;
        }
        if (viewMode.kind !== "browse") {
          setViewMode({ kind: "browse" });
          setConfirmDeleteId(null);
          return;
        }
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode.kind, sortMenuOpen, ratingMenuOpen, handleClose]);

  useEffect(() => {
    if (!sortMenuOpen && !ratingMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (sortMenuOpen && sortMenuRef.current && !sortMenuRef.current.contains(target)) {
        setSortMenuOpen(false);
      }
      if (ratingMenuOpen && ratingMenuRef.current && !ratingMenuRef.current.contains(target)) {
        setRatingMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [sortMenuOpen, ratingMenuOpen]);

  const shelfCountTotal = useMemo(
    () => archive.items.filter((i) => i.status === "shelf").length,
    [archive.items],
  );
  const emptiesCountTotal = useMemo(
    () => archive.items.filter((i) => i.status === "empties").length,
    [archive.items],
  );
  const wishlistCountTotal = useMemo(
    () => archive.items.filter((i) => i.status === "wishlist").length,
    [archive.items],
  );

  const statusItems = useMemo(
    () => archive.items.filter((i) => i.status === activeStatus),
    [archive.items, activeStatus],
  );

  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of statusItems) {
      for (const t of item.tags) {
        const clean = t.trim().toLowerCase();
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  }, [statusItems]);

  const formSelectableTags = useMemo(() => {
    const set = new Set<string>(PRESET_BEAUTY_TAGS);
    for (const t of archive.savedCustomTags) set.add(t);
    for (const item of archive.items) {
      for (const t of item.tags) set.add(t.toLowerCase());
    }
    return Array.from(set);
  }, [archive.items, archive.savedCustomTags]);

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
    `${viewMode.kind}|${activeStatus}|${visibleTags.join(",")}|${tagsExpanded}`,
  );
  const alignTagsLeft = !isSingleLine;

  const availableSortOptions = useMemo(
    () => SORT_OPTIONS.filter((o) => !o.ratedOnly || activeStatus !== "wishlist"),
    [activeStatus],
  );

  const effectiveSort: BeautySortBy =
    activeStatus === "wishlist" && sortBy === "rating-desc" ? "date-desc" : sortBy;

  const activeSortOption =
    availableSortOptions.find((opt) => opt.value === effectiveSort) ?? availableSortOptions[0];

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = statusItems.filter((item) => {
      if (selectedCategory !== "all" && item.category !== selectedCategory) return false;
      if (favoritesOnly && !item.isFavorite) return false;
      if (effectiveTag !== "all" && !item.tags.some((t) => t.toLowerCase() === effectiveTag)) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.brand} ${item.scent} ${item.note} ${item.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (effectiveSort === "date-desc") {
        return (b.date || "").localeCompare(a.date || "") || b.createdAt - a.createdAt;
      }
      if (effectiveSort === "date-asc") {
        return (a.date || "").localeCompare(b.date || "") || a.createdAt - b.createdAt;
      }
      if (effectiveSort === "rating-desc") {
        return (b.rating ?? -1) - (a.rating ?? -1) || b.createdAt - a.createdAt;
      }
      return (a.brand || a.name).localeCompare(b.brand || b.name) || a.name.localeCompare(b.name);
    });
    return sorted;
  }, [statusItems, selectedCategory, favoritesOnly, effectiveTag, searchQuery, effectiveSort]);

  const activeDetailItem = useMemo(() => {
    if (viewMode.kind !== "detail") return null;
    return archive.items.find((i) => i.id === viewMode.itemId) ?? null;
  }, [archive.items, viewMode]);

  const openDetail = (itemId: string) => {
    setConfirmDeleteId(null);
    setViewMode({ kind: "detail", itemId });
  };

  const openNewEntryForm = () => {
    if (!isAdmin) return;
    setDraft(createEmptyDraft(activeStatus));
    setFormError(null);
    setPhotoError(null);
    setCustomTagInput("");
    setRatingMenuOpen(false);
    setViewMode({ kind: "form", editingId: null });
  };

  const openEditForm = (item: BeautyEntry) => {
    if (!isAdmin) return;
    setDraft(createDraftFromItem(item));
    setFormError(null);
    setPhotoError(null);
    setCustomTagInput("");
    setRatingMenuOpen(false);
    setViewMode({ kind: "form", editingId: item.id });
  };

  const handlePhotoFile = async (file: File | null) => {
    if (!file) return;
    setPhotoError(null);
    setPhotoBusy(true);
    try {
      const dataUrl = await compressAspectImage(file, undefined, {
        folder: "beauty",
        visibility: "public",
      });
      setDraft((prev) => ({ ...prev, photoUrl: dataUrl }));
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : "Could not process image file.",
      );
    } finally {
      setPhotoBusy(false);
    }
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
    const cleanName = draft.name.trim();
    if (!cleanName) {
      setFormError("Please enter a product name.");
      return;
    }

    const cleanSource = draft.sourceUrl.trim();
    if (cleanSource && !getSafeProductHref(cleanSource)) {
      setFormError("Product link must start with https:// or http://.");
      return;
    }

    let safePhoto: string | undefined;
    if (draft.photoUrl.trim()) {
      const photoCheck = validateImageUrlInput(draft.photoUrl);
      if (!photoCheck.ok) {
        setPhotoError(photoCheck.error);
        return;
      }
      safePhoto = photoCheck.value || undefined;
    }

    const payload: BeautyDraftInput = {
      status: draft.status,
      name: cleanName,
      brand: draft.brand.trim(),
      category: draft.category,
      scent: draft.scent.trim(),
      repurchase: draft.status === "wishlist" ? null : draft.repurchase,
      rating: draft.status === "wishlist" ? null : draft.rating,
      note: draft.note.trim(),
      sourceUrl: cleanSource || undefined,
      photoUrl: safePhoto,
      tags: Array.from(new Set(draft.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))),
      bottlesCount: draft.status === "wishlist" ? 0 : Math.max(1, draft.bottlesCount || 1),
      date: draft.date || getTodayIso(),
      isFavorite: draft.isFavorite,
    };

    if (viewMode.kind === "form" && viewMode.editingId) {
      archive.updateItem(viewMode.editingId, payload);
      setActiveStatus(payload.status);
      setViewMode({ kind: "detail", itemId: viewMode.editingId });
    } else {
      const created = archive.addItem(payload);
      setActiveStatus(created.status);
      setViewMode({ kind: "detail", itemId: created.id });
    }
  };

  const handleDeleteItem = (itemId: string) => {
    if (!isAdmin) return;
    archive.deleteItem(itemId);
    setConfirmDeleteId(null);
    setViewMode({ kind: "browse" });
  };

  const renderBeautyCard = (item: BeautyEntry) => {
    const safePhoto =
      item.photoUrl && !brokenPhotoUrls.has(item.photoUrl)
        ? getSafeImageSrc(item.photoUrl)
        : undefined;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => openDetail(item.id)}
        className="group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-[14px] border border-white/80 bg-white/34 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_10px_24px_-16px_rgba(14,116,144,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white hover:bg-white/56 hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_14px_28px_-14px_rgba(14,165,233,0.34)] active:scale-[0.99]"
      >
        {/* Subtle Glass Category Stripe */}
        <div
          aria-hidden="true"
          className={`h-[3px] w-full bg-gradient-to-r ${CATEGORY_ACCENT_BAR[item.category]}`}
        />

        <div className="flex flex-1 items-start justify-between gap-3 p-3.5">
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-light text-sky-900/62">
                <span className="uppercase tracking-wider">
                  {BEAUTY_CATEGORY_LABELS[item.category]}
                </span>
                {item.brand && (
                  <>
                    <span>·</span>
                    <span className="truncate font-normal text-sky-900/80">{item.brand}</span>
                  </>
                )}
                {item.isFavorite && (
                  <span className="ml-0.5 text-amber-500" aria-label="Favorite">
                    ★
                  </span>
                )}
              </div>

              <h3 className="mt-1 line-clamp-2 text-[14px] leading-snug font-medium text-sky-950 transition-colors group-hover:text-sky-800">
                {item.name}
              </h3>
            </div>

            {item.scent ? (
              <p className="line-clamp-1 text-[11px] font-light text-sky-900/72">
                <span className="mr-1 font-mono text-[9.5px] uppercase tracking-wider text-sky-700/75">
                  SCENT
                </span>
                {item.scent}
              </p>
            ) : item.note ? (
              <p className="line-clamp-1 text-[11px] font-light text-sky-900/66">“{item.note}”</p>
            ) : null}

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 font-mono text-[10px] font-light text-sky-900/62">
              {item.status !== "wishlist" && item.repurchase && (
                <span
                  className={`rounded-md border px-1.5 py-0.2 text-[9.5px] font-normal ${REPURCHASE_PILL_STYLE[item.repurchase]}`}
                >
                  {REPURCHASE_LABELS[item.repurchase]}
                </span>
              )}
              {item.rating !== null && (
                <span className="text-sky-950/85">★ {item.rating.toFixed(1)}</span>
              )}
              {item.status !== "wishlist" && item.bottlesCount > 1 && (
                <span className="rounded-md bg-emerald-100/75 px-1.5 py-0.2 text-emerald-900">
                  ↻ ×{item.bottlesCount}
                </span>
              )}
              {item.tags.slice(0, 2).map((tag) => (
                <span key={tag} className="text-sky-800/65">
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          {safePhoto && (
            <div className="flex h-[78px] w-[78px] shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-white/85 bg-white/65 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={safePhoto}
                alt={item.name}
                onError={() =>
                  setBrokenPhotoUrls((prev) => new Set(prev).add(item.photoUrl ?? ""))
                }
                className="h-full w-full object-contain"
              />
            </div>
          )}
        </div>
      </button>
    );
  };

  const renderIndexRow = (item: BeautyEntry, idx: number) => (
    <button
      key={item.id}
      type="button"
      onClick={() => openDetail(item.id)}
      className="group flex w-full cursor-pointer items-center gap-3 rounded-[10px] border border-white/60 bg-white/22 px-3 py-2.5 text-left transition-all hover:border-white hover:bg-white/52"
    >
      <span className="hidden w-9 shrink-0 font-mono text-[10px] font-light text-sky-900/45 sm:inline-block">
        {String(idx + 1).padStart(2, "0")}
      </span>

      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span
          className={`h-2 w-2 shrink-0 rounded-full bg-gradient-to-b ${CATEGORY_ACCENT_BAR[item.category]}`}
        />
        <span className="truncate text-[13px] font-medium text-sky-950">{item.name}</span>
        {item.brand && (
          <span className="hidden truncate font-mono text-[10.5px] font-light text-sky-900/58 sm:inline">
            {item.brand}
          </span>
        )}
        {item.isFavorite && (
          <span className="shrink-0 text-xs text-amber-500" aria-label="Favorite">
            ★
          </span>
        )}
      </div>

      <span className="hidden w-20 shrink-0 text-center font-mono text-[10px] font-light text-sky-900/60 md:inline-block">
        {BEAUTY_CATEGORY_LABELS[item.category]}
      </span>
      {activeStatus !== "wishlist" && (
        <span className="hidden w-20 shrink-0 text-center font-mono text-[10px] font-light text-sky-900/70 sm:inline-block">
          {item.repurchase ? REPURCHASE_LABELS[item.repurchase] : "—"}
        </span>
      )}
      {activeStatus !== "wishlist" && (
        <span className="w-12 shrink-0 text-right font-mono text-[10px] text-sky-950/80">
          {item.rating !== null ? `★ ${item.rating.toFixed(1)}` : "—"}
        </span>
      )}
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
      aria-label="Beauty & Scent Archive"
    >
      {/* Large Y2K / Near-Future Crystal Glass PowderVanity Window (unified 1:1 with Cinema/Reading/Dining/Recipes) */}
      <div
        className={`aero-window flex h-[90dvh] max-h-[840px] w-full max-w-[1020px] flex-col overflow-hidden rounded-2xl ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Window Title Bar */}
        <header className="aero-window-header flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {/* Frosted Glass Perfume / Vanity Emblem */}
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/90 bg-gradient-to-br from-white/88 via-sky-100/70 to-cyan-200/70 shadow-[0_2px_10px_rgba(14,165,233,0.18),inset_0_1px_1px_rgba(255,255,255,1)]">
              <svg
                viewBox="0 0 18 18"
                fill="none"
                className="h-4 w-4 text-sky-900/80"
                aria-hidden="true"
              >
                <rect
                  x="6.8"
                  y="2.6"
                  width="4.4"
                  height="2.4"
                  rx="0.8"
                  stroke="currentColor"
                  strokeWidth="1.25"
                />
                <path
                  d="M9 5V6.6"
                  stroke="currentColor"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
                <rect
                  x="4.2"
                  y="6.8"
                  width="9.6"
                  height="8.4"
                  rx="2.2"
                  stroke="currentColor"
                  strokeWidth="1.35"
                />
                <path
                  d="M6.8 10.6H11.2"
                  stroke="currentColor"
                  strokeWidth="1.15"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-xl leading-none font-normal tracking-wide text-sky-950 sm:text-2xl">
                  Beauty &amp; Scent
                </h2>
                <span className="hidden rounded-md border border-white/70 bg-white/35 px-2 py-0.5 font-mono text-[10px] font-light tracking-wider text-sky-900/70 sm:inline-block">
                  {String(archive.items.length).padStart(2, "0")} ITEMS
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] font-light text-sky-900/58">
                C:\SugarFreeHouse\House\PowderVanity.app
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Compact Header View Switcher: Cards (default) <-> Index */}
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
                  title="Cards view"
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
                  title="Compact index view"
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

            {/* Admin-Only Touch Tab: Log Item */}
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
                <span className="relative z-10">Log Item</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Beauty & Scent Archive"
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
            {/* Compact 2-Row Filter Ribbon (Matches Cinema/Reading/Dining/Recipes 1:1) */}
            <div className="relative z-20 shrink-0 space-y-2 border-b border-white/55 bg-white/18 px-4 py-2.5 sm:px-5">
              {/* Row 1: Status Tabs + Favorites + Sort + Search */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Beauty archive tabs"
                  className="inline-flex h-8 items-center rounded-lg border border-white/80 bg-white/36 p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
                >
                  {(
                    [
                      { key: "shelf", label: "On Shelf", count: shelfCountTotal },
                      { key: "empties", label: "Empties", count: emptiesCountTotal },
                      { key: "wishlist", label: "Wishlist", count: wishlistCountTotal },
                    ] as const
                  ).map((tab) => {
                    const active = activeStatus === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setActiveStatus(tab.key);
                          setSelectedTag("all");
                          setTagsExpanded(false);
                        }}
                        className={`flex h-full cursor-pointer items-center gap-1.5 rounded-[6px] px-2.5 text-xs transition-all ${
                          active
                            ? "bg-white/90 font-medium text-sky-950 shadow-xs"
                            : "font-light text-sky-900/68 hover:text-sky-950"
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span className="font-mono text-[10px] font-light text-sky-800/65">
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Favorites Filter */}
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

                  {/* Custom Glass Sort Dropdown */}
                  <div ref={sortMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setSortMenuOpen((prev) => !prev)}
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
                        className="absolute right-0 z-30 mt-1.5 w-48 overflow-hidden rounded-[12px] border border-white/85 bg-white/92 p-1 shadow-[0_14px_32px_-12px_rgba(12,74,110,0.32)] backdrop-blur-md"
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
                  <div className="relative">
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Name, brand, scent..."
                      aria-label="Search beauty items"
                      className="h-8 w-40 rounded-lg border border-white/75 bg-white/36 px-2.5 text-xs font-light text-sky-950 placeholder:text-sky-900/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] outline-none transition-all focus:w-48 focus:border-sky-300/85 focus:bg-white/65 sm:w-44 sm:focus:w-52"
                    />
                  </div>
                </div>
              </div>

              {/* Row 2: Category Pills + Tag Pills (Responsive Single-Line / Clean Wrap) */}
              <div
                ref={ribbonRef}
                className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 ${
                  alignTagsLeft ? "justify-start" : "justify-between"
                }`}
              >
                <div ref={catGroupRef} className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 font-mono text-[9.5px] font-light tracking-wider text-sky-900/50 uppercase">
                    CAT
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
                  {BEAUTY_CATEGORIES.map((cat) => (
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
                      {BEAUTY_CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>

                {availableTags.length > 0 && (
                  <div ref={tagGroupRef} className="flex flex-wrap items-center gap-1">
                    <span className="mr-1 font-mono text-[9.5px] font-light tracking-wider text-sky-900/50 uppercase">
                      TAG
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

            {/* Scrollable Body */}
            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              {filteredItems.length === 0 ? (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/75 bg-white/20 px-6 py-10 text-center">
                  <p className="font-display text-xl text-sky-950">No items here yet</p>
                  <p className="mt-1 text-xs font-light text-sky-900/65">
                    Try adjusting the category, tag, or search filter.
                  </p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={openNewEntryForm}
                      className="aero-aqua-btn mt-4 cursor-pointer rounded-lg px-4 py-1.5 text-xs font-medium text-white"
                    >
                      <span className="relative z-10">+ Log First Item</span>
                    </button>
                  )}
                </div>
              ) : browseDisplay === "cards" ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {filteredItems.map(renderBeautyCard)}
                </div>
              ) : (
                <div className="space-y-1.5">{filteredItems.map(renderIndexRow)}</div>
              )}
            </div>

            {/* Unified Bottom OS Status Bar */}
            <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-white/55 bg-white/18 px-4 py-2 font-mono text-[10px] font-light text-sky-900/62 sm:px-5">
              <span>
                {browseDisplay === "cards" ? "Cards View" : "Index View"} · {filteredItems.length}{" "}
                {filteredItems.length === 1 ? "item" : "items"} ({STATUS_LABEL[activeStatus]})
              </span>
              <span>{isAdmin ? "OWNER MODE · 1F POWDER VANITY" : "READ-ONLY VANITY"}</span>
            </footer>
          </>
        )}

        {/* === DETAIL MODE === */}
        {viewMode.kind === "detail" && activeDetailItem && (
          <>
            {/* Detail Sub-Bar */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/55 bg-white/18 px-4 py-2.5 sm:px-5">
              <button
                type="button"
                onClick={() => {
                  setViewMode({ kind: "browse" });
                  setConfirmDeleteId(null);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/75 bg-white/40 px-2.5 py-1 text-xs font-light text-sky-950 transition-colors hover:bg-white/70"
              >
                <span>←</span>
                <span>Back to {STATUS_LABEL[activeDetailItem.status]}</span>
              </button>

              {isAdmin && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeDetailItem.status === "wishlist" && (
                    <button
                      type="button"
                      onClick={() => {
                        archive.moveStatus(activeDetailItem.id, "shelf", getTodayIso());
                        setActiveStatus("shelf");
                      }}
                      className="cursor-pointer rounded-lg border border-sky-300/85 bg-sky-50/85 px-2.5 py-1 font-mono text-[10.5px] font-normal text-sky-900 transition-colors hover:bg-sky-100"
                    >
                      Move to On Shelf
                    </button>
                  )}
                  {activeDetailItem.status === "shelf" && (
                    <button
                      type="button"
                      onClick={() => {
                        archive.moveStatus(activeDetailItem.id, "empties", getTodayIso());
                        setActiveStatus("empties");
                      }}
                      className="cursor-pointer rounded-lg border border-emerald-300/85 bg-emerald-50/85 px-2.5 py-1 font-mono text-[10.5px] font-normal text-emerald-900 transition-colors hover:bg-emerald-100"
                    >
                      Finish → Empties
                    </button>
                  )}
                  {activeDetailItem.status !== "wishlist" && (
                    <button
                      type="button"
                      onClick={() => archive.incrementBottlesCount(activeDetailItem.id)}
                      className="cursor-pointer rounded-lg border border-white/75 bg-white/45 px-2.5 py-1 font-mono text-[10.5px] text-sky-950 transition-colors hover:bg-white/75"
                    >
                      +1 Bottle (×{Math.max(1, activeDetailItem.bottlesCount)})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => archive.toggleFavorite(activeDetailItem.id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                      activeDetailItem.isFavorite
                        ? "border-amber-300/85 bg-amber-50/85 text-amber-700"
                        : "border-white/75 bg-white/45 text-sky-900/70 hover:bg-white/75"
                    }`}
                  >
                    {activeDetailItem.isFavorite ? "★" : "☆"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(activeDetailItem)}
                    className="cursor-pointer rounded-lg border border-white/75 bg-white/45 px-2.5 py-1 text-xs font-light text-sky-950 transition-colors hover:bg-white/75"
                  >
                    Edit
                  </button>
                  {confirmDeleteId === activeDetailItem.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(activeDetailItem.id)}
                        className="cursor-pointer rounded-lg border border-rose-300 bg-rose-500/90 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-600"
                      >
                        Confirm Delete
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
                      onClick={() => setConfirmDeleteId(activeDetailItem.id)}
                      className="cursor-pointer rounded-lg border border-white/75 bg-white/35 px-2.5 py-1 text-xs font-light text-rose-700 transition-colors hover:bg-rose-50/80"
                    >
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Detail Content */}
            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
              <div className="mx-auto max-w-[820px] space-y-4">
                <div className="flex flex-col gap-5 rounded-[16px] border border-white/85 bg-white/42 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] sm:flex-row sm:items-start">
                  {/* Optional Object-Contain Photo */}
                  {(() => {
                    const safePhoto =
                      activeDetailItem.photoUrl && !brokenPhotoUrls.has(activeDetailItem.photoUrl)
                        ? getSafeImageSrc(activeDetailItem.photoUrl)
                        : undefined;
                    if (!safePhoto) return null;
                    return (
                      <div className="flex h-52 w-full shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-white/85 bg-white/70 p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] sm:h-56 sm:w-52">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={safePhoto}
                          alt={activeDetailItem.name}
                          onError={() =>
                            setBrokenPhotoUrls((prev) =>
                              new Set(prev).add(activeDetailItem.photoUrl ?? ""),
                            )
                          }
                          className="h-full w-full object-contain"
                        />
                      </div>
                    );
                  })()}

                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-sky-900/65">
                      <span className="rounded-md border border-white/80 bg-white/65 px-2 py-0.5 uppercase tracking-wider text-sky-950">
                        {BEAUTY_CATEGORY_LABELS[activeDetailItem.category]}
                      </span>
                      <span className="rounded-md border border-sky-200/80 bg-sky-50/75 px-2 py-0.5 text-sky-900">
                        {STATUS_LABEL[activeDetailItem.status]}
                      </span>
                      {activeDetailItem.date && (
                        <span>{formatBeautyDate(activeDetailItem.date)}</span>
                      )}
                      {activeDetailItem.isFavorite && (
                        <span className="text-amber-500">★ Favorite</span>
                      )}
                    </div>

                    <div>
                      {activeDetailItem.brand && (
                        <p className="font-mono text-xs tracking-wider text-sky-800/75 uppercase">
                          {activeDetailItem.brand}
                        </p>
                      )}
                      <h3 className="mt-0.5 font-display text-2xl leading-tight font-normal text-sky-950 sm:text-3xl">
                        {activeDetailItem.name}
                      </h3>
                    </div>

                    {/* Metrics Row: Verdict, Rating, Bottles */}
                    {activeDetailItem.status !== "wishlist" && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 font-mono text-[11px]">
                        {activeDetailItem.repurchase && (
                          <span
                            className={`rounded-md border px-2.5 py-0.5 font-normal ${REPURCHASE_PILL_STYLE[activeDetailItem.repurchase]}`}
                          >
                            {REPURCHASE_LABELS[activeDetailItem.repurchase]}
                          </span>
                        )}
                        {activeDetailItem.rating !== null && (
                          <span className="rounded-md border border-white/80 bg-white/65 px-2.5 py-0.5 text-sky-950">
                            ★ {activeDetailItem.rating.toFixed(1)} / 5.0
                          </span>
                        )}
                        {activeDetailItem.bottlesCount > 0 && (
                          <span className="rounded-md border border-emerald-200/80 bg-emerald-50/75 px-2.5 py-0.5 text-emerald-900">
                            ↻ ×{activeDetailItem.bottlesCount}{" "}
                            {activeDetailItem.bottlesCount === 1 ? "bottle" : "bottles"}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Simple Scent Record */}
                    {activeDetailItem.scent && (
                      <div className="rounded-[12px] border border-sky-200/75 bg-gradient-to-r from-sky-50/80 to-white/75 px-3.5 py-2.5">
                        <p className="font-mono text-[9.5px] font-medium tracking-widest text-sky-800/80 uppercase">
                          Scent
                        </p>
                        <p className="mt-1 text-xs leading-relaxed font-light text-sky-950">
                          {activeDetailItem.scent}
                        </p>
                      </div>
                    )}

                    {/* Tags & External Product Link */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap gap-1.5">
                        {activeDetailItem.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md border border-white/75 bg-white/55 px-2 py-0.5 font-mono text-[10px] font-light text-sky-900/75"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>

                      {(() => {
                        const safeHref = getSafeProductHref(activeDetailItem.sourceUrl);
                        if (!safeHref) return null;
                        return (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-300/75 bg-white/65 px-2.5 py-1 font-mono text-[10.5px] font-normal text-sky-800 transition-colors hover:bg-sky-50"
                          >
                            <span>Product Link ↗</span>
                          </a>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {/* Personal Review / Note */}
                {activeDetailItem.note && (
                  <div className="rounded-[16px] border border-white/80 bg-white/36 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.92)]">
                    <p className="font-mono text-[10px] font-medium tracking-widest text-sky-900/65 uppercase">
                      My Note
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-[13px] leading-[1.85] font-light text-sky-950/92">
                      {activeDetailItem.note}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-white/55 bg-white/18 px-4 py-2 font-mono text-[10px] font-light text-sky-900/62 sm:px-5">
              <span>{activeDetailItem.brand || BEAUTY_CATEGORY_LABELS[activeDetailItem.category]}</span>
              <span>{isAdmin ? "OWNER MODE · 1F POWDER VANITY" : "READ-ONLY VANITY"}</span>
            </footer>
          </>
        )}

        {/* === ADMIN COMPOSE / EDIT FORM === */}
        {viewMode.kind === "form" && isAdmin && (
          <div className="aero-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
            <form onSubmit={handleSaveForm} className="mx-auto max-w-[760px] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-mono text-[10px] tracking-widest text-sky-800/70 uppercase">
                    {viewMode.editingId ? "Edit Item" : "New Vanity Entry"}
                  </p>
                  <h3 className="font-display text-2xl font-normal text-sky-950">
                    {viewMode.editingId ? "Update Beauty & Scent" : "Log Beauty & Scent"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setViewMode(
                      viewMode.editingId
                        ? { kind: "detail", itemId: viewMode.editingId }
                        : { kind: "browse" },
                    )
                  }
                  className="cursor-pointer rounded-lg border border-white/75 bg-white/45 px-3 py-1.5 text-xs font-light text-sky-950 hover:bg-white/75"
                >
                  Cancel
                </button>
              </div>

              <div className="space-y-4 rounded-[16px] border border-white/85 bg-white/42 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] sm:p-5">
                {/* Status + Category */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <span className="mb-1.5 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                      Shelf Status
                    </span>
                    <div className="inline-flex rounded-lg border border-white/80 bg-white/40 p-0.5">
                      {(["shelf", "empties", "wishlist"] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              status: st,
                              repurchase:
                                st === "wishlist"
                                  ? null
                                  : (prev.repurchase ?? "yes"),
                              bottlesCount:
                                st === "wishlist" ? 0 : Math.max(1, prev.bottlesCount || 1),
                            }))
                          }
                          className={`cursor-pointer rounded-[6px] px-2.5 py-1 text-xs transition-all ${
                            draft.status === st
                              ? "bg-white/95 font-medium text-sky-950 shadow-xs"
                              : "font-light text-sky-900/65 hover:text-sky-950"
                          }`}
                        >
                          {STATUS_LABEL[st]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="mb-1.5 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                      Category
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {BEAUTY_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setDraft((prev) => ({ ...prev, category: cat }))}
                          className={`cursor-pointer rounded-md border px-2 py-1 font-mono text-[10px] transition-all ${
                            draft.category === cat
                              ? "border-sky-300/90 bg-sky-100/80 font-normal text-sky-950"
                              : "border-white/70 bg-white/35 font-light text-sky-900/65 hover:bg-white/65"
                          }`}
                        >
                          {BEAUTY_CATEGORY_LABELS[cat]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Product Name + Brand */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="beauty-name"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Product Name *
                    </label>
                    <input
                      id="beauty-name"
                      type="text"
                      value={draft.name}
                      onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                      placeholder="e.g. Blanche Eau de Parfum"
                      className="h-9 w-full rounded-lg border border-white/80 bg-white/55 px-3 text-xs font-light text-sky-950 outline-none focus:border-sky-300/90 focus:bg-white/80"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="beauty-brand"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Brand
                    </label>
                    <input
                      id="beauty-brand"
                      type="text"
                      value={draft.brand}
                      onChange={(e) => setDraft((p) => ({ ...p, brand: e.target.value }))}
                      placeholder="e.g. Byredo, Diptyque, Aesop"
                      className="h-9 w-full rounded-lg border border-white/80 bg-white/55 px-3 text-xs font-light text-sky-950 outline-none focus:border-sky-300/90 focus:bg-white/80"
                    />
                  </div>
                </div>

                {/* Simple Scent Record */}
                <div>
                  <label
                    htmlFor="beauty-scent"
                    className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                  >
                    Scent (Optional)
                  </label>
                  <input
                    id="beauty-scent"
                    type="text"
                    value={draft.scent}
                    onChange={(e) => setDraft((p) => ({ ...p, scent: e.target.value }))}
                    placeholder="e.g. Clean white soap, crisp fig leaf, soft musk..."
                    className="h-9 w-full rounded-lg border border-white/80 bg-white/55 px-3 text-xs font-light text-sky-950 outline-none focus:border-sky-300/90 focus:bg-white/80"
                  />
                </div>

                {/* Repurchase, Rating, Bottles, Date */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {draft.status !== "wishlist" && (
                    <div>
                      <span className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                        Repurchase Verdict
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {(["yes", "maybe", "no"] as const).map((v) => {
                          const active = draft.repurchase === v;
                          return (
                            <button
                              key={v}
                              type="button"
                              onClick={() =>
                                setDraft((p) => ({
                                  ...p,
                                  repurchase: active ? null : v,
                                }))
                              }
                              className={`cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[10px] transition-all ${
                                active
                                  ? `${REPURCHASE_PILL_STYLE[v]} font-normal shadow-xs`
                                  : "border-white/70 bg-white/35 font-light text-sky-900/65 hover:bg-white/65"
                              }`}
                            >
                              {REPURCHASE_LABELS[v]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {draft.status !== "wishlist" && (
                    <div className="flex items-end gap-2">
                      {/* Custom Glass Rating Dropdown */}
                      <div ref={ratingMenuRef} className="relative flex-1">
                        <span className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                          Rating
                        </span>
                        <button
                          type="button"
                          onClick={() => setRatingMenuOpen((prev) => !prev)}
                          className="flex h-9 w-full cursor-pointer items-center justify-between rounded-lg border border-white/80 bg-white/55 px-3 text-xs font-light text-sky-950"
                        >
                          <span>
                            {draft.rating !== null ? `★ ${draft.rating.toFixed(1)}` : "No rating"}
                          </span>
                          <span className="text-[10px] text-sky-900/50">▾</span>
                        </button>
                        {ratingMenuOpen && (
                          <div className="aero-scroll absolute left-0 z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-[10px] border border-white/85 bg-white/95 p-1 shadow-lg backdrop-blur-md">
                            {RATING_CHOICES.map((val) => (
                              <button
                                key={val === null ? "none" : val}
                                type="button"
                                onClick={() => {
                                  setDraft((p) => ({ ...p, rating: val }));
                                  setRatingMenuOpen(false);
                                }}
                                className={`flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-1 text-left text-xs ${
                                  draft.rating === val
                                    ? "bg-sky-100/80 font-medium text-sky-950"
                                    : "font-light text-sky-900 hover:bg-sky-50"
                                }`}
                              >
                                <span>{val === null ? "No rating" : `★ ${val.toFixed(1)}`}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="w-24">
                        <label
                          htmlFor="beauty-bottles"
                          className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                        >
                          Bottles
                        </label>
                        <input
                          id="beauty-bottles"
                          type="number"
                          min={1}
                          max={99}
                          value={draft.bottlesCount}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              bottlesCount: Math.max(1, Number(e.target.value) || 1),
                            }))
                          }
                          className="h-9 w-full rounded-lg border border-white/80 bg-white/55 px-2.5 font-mono text-xs text-sky-950 outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="beauty-date"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Date
                    </label>
                    <input
                      id="beauty-date"
                      type="date"
                      value={draft.date}
                      onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                      className="h-9 w-full rounded-lg border border-white/80 bg-white/55 px-3 font-mono text-xs text-sky-950 outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="beauty-source"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Product Link (Optional)
                    </label>
                    <input
                      id="beauty-source"
                      type="url"
                      value={draft.sourceUrl}
                      onChange={(e) => setDraft((p) => ({ ...p, sourceUrl: e.target.value }))}
                      placeholder="https://..."
                      className="h-9 w-full rounded-lg border border-white/80 bg-white/55 px-3 text-xs font-light text-sky-950 outline-none"
                    />
                  </div>
                </div>

                {/* Personal Note */}
                <div>
                  <label
                    htmlFor="beauty-note"
                    className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                  >
                    My Note
                  </label>
                  <textarea
                    id="beauty-note"
                    rows={3}
                    value={draft.note}
                    onChange={(e) => setDraft((p) => ({ ...p, note: e.target.value }))}
                    placeholder="Texture, longevity, how it feels on skin, or why it's on your wishlist..."
                    className="w-full rounded-lg border border-white/80 bg-white/55 px-3 py-2 text-xs leading-relaxed font-light text-sky-950 outline-none focus:border-sky-300/90 focus:bg-white/80"
                  />
                </div>

                {/* Photo Upload */}
                <div>
                  <span className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Photo (Optional · Aspect Preserved)
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-white/80 bg-white/55 px-3 font-mono text-[10.5px] text-sky-950 hover:bg-white/80">
                      <span>{photoBusy ? "Processing..." : "Upload Image"}</span>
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
                    <input
                      type="text"
                      value={draft.photoUrl.startsWith("data:") ? "" : draft.photoUrl}
                      onChange={(e) => {
                        setPhotoError(null);
                        setDraft((p) => ({ ...p, photoUrl: e.target.value }));
                      }}
                      placeholder="or paste https:// image URL"
                      className="h-8 min-w-[180px] flex-1 rounded-lg border border-white/80 bg-white/50 px-2.5 text-xs font-light text-sky-950 outline-none"
                    />
                    {draft.photoUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoError(null);
                          setDraft((p) => ({ ...p, photoUrl: "" }));
                        }}
                        className="h-8 cursor-pointer rounded-lg border border-white/75 bg-white/40 px-2.5 font-mono text-[10px] text-rose-700 hover:bg-rose-50/80"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  {photoError && (
                    <p className="mt-1 rounded-md border border-rose-200/80 bg-rose-50/70 px-2.5 py-1.5 text-[11px] text-rose-700">
                      {photoError}
                    </p>
                  )}
                </div>

                {/* Tags */}
                <div>
                  <span className="mb-1.5 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Tags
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
                      placeholder="Add custom tag..."
                      className="h-8 w-44 rounded-lg border border-white/75 bg-white/45 px-2.5 text-xs font-light text-sky-950 outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTag}
                      className="h-8 cursor-pointer rounded-lg border border-white/75 bg-white/50 px-3 font-mono text-[10px] text-sky-950 hover:bg-white/80"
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
                      {viewMode.editingId ? "Save Changes" : "Save Item"}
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
