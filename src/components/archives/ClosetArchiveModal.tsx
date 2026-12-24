"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CLOSET_CATEGORIES,
  CLOSET_CATEGORY_LABELS,
  formatClosetDate,
  getSafeClosetLink,
  PRESET_CLOSET_TAGS,
  type ClosetCategory,
  type ClosetItem,
  type ClosetSortBy,
  type ClosetStatus,
  type ClosetVisibility,
} from "@/data/closet";
import type { ClosetArchiveController, ClosetDraftInput } from "@/hooks/useClosetArchive";
import { useRibbonSingleLine } from "@/hooks/useRibbonSingleLine";
import {
  ACCEPTED_IMAGE_INPUT,
  compressAspectImage,
  getSafeArtworkSrc,
  validateArtworkMediaUrl,
} from "@/lib/archiveImage";

interface ClosetArchiveModalProps {
  archive: ClosetArchiveController;
  isAdmin: boolean;
  onClose: () => void;
}

type ModalViewMode =
  | { kind: "browse" }
  | { kind: "detail"; itemId: string }
  | { kind: "form"; editingId: string | null };

type BrowseDisplayMode = "cards" | "index";

interface FormDraft {
  status: ClosetStatus;
  name: string;
  brand: string;
  category: ClosetCategory;
  price: string;
  spec: string;
  note: string;
  sourceUrl: string;
  photoUrl: string;
  tags: string[];
  visibility: ClosetVisibility;
  date: string;
  isFavorite: boolean;
}

const SORT_OPTIONS: {
  value: ClosetSortBy;
  shortLabel: string;
  fullLabel: string;
}[] = [
  { value: "date-desc", shortLabel: "Newest", fullLabel: "Order: Newest first" },
  { value: "date-asc", shortLabel: "Oldest", fullLabel: "Order: Oldest first" },
  { value: "brand-asc", shortLabel: "Brand A–Z", fullLabel: "Brand: A to Z" },
];

const CATEGORY_ACCENT_BAR: Record<ClosetCategory, string> = {
  outer: "from-sky-300/90 to-indigo-300/80",
  top: "from-cyan-300/90 to-sky-300/80",
  bottom: "from-blue-300/85 to-sky-300/80",
  dress: "from-sky-200/95 to-emerald-200/85",
  shoes: "from-slate-300/90 to-sky-300/80",
  bag: "from-emerald-300/85 to-cyan-300/80",
  acc: "from-indigo-200/90 to-cyan-200/85",
  etc: "from-slate-200/90 to-sky-200/80",
};

const COLLAPSED_TAG_LIMIT = 4;

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function createEmptyDraft(defaultStatus: ClosetStatus): FormDraft {
  return {
    status: defaultStatus,
    name: "",
    brand: "",
    category: "top",
    price: "",
    spec: "",
    note: "",
    sourceUrl: "",
    photoUrl: "",
    tags: [],
    visibility: "public",
    date: getTodayIso(),
    isFavorite: false,
  };
}

function createDraftFromItem(item: ClosetItem): FormDraft {
  return {
    status: item.status,
    name: item.name,
    brand: item.brand,
    category: item.category,
    price: item.price,
    spec: item.spec,
    note: item.note,
    sourceUrl: item.sourceUrl ?? "",
    photoUrl: item.photoUrl ?? "",
    tags: [...item.tags],
    visibility: item.visibility,
    date: item.date || getTodayIso(),
    isFavorite: item.isFavorite,
  };
}

export function ClosetArchiveModal({ archive, isAdmin, onClose }: ClosetArchiveModalProps) {
  const [activeStatus, setActiveStatus] = useState<ClosetStatus>("owned");
  const [browseDisplay, setBrowseDisplay] = useState<BrowseDisplayMode>("cards");
  const [selectedCategory, setSelectedCategory] = useState<ClosetCategory | "all">("all");
  const [selectedTag, setSelectedTag] = useState<string | "all">("all");
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | ClosetVisibility>("all");
  const [sortBy, setSortBy] = useState<ClosetSortBy>("date-desc");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<ModalViewMode>({ kind: "browse" });

  // Compose / Edit Form State (Admin only)
  const [draft, setDraft] = useState<FormDraft>(() => createEmptyDraft("owned"));
  const [customTagInput, setCustomTagInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [cardUploadId, setCardUploadId] = useState<string | null>(null);
  const [cardUploadError, setCardUploadError] = useState<string | null>(null);
  const [brokenPhotoUrls, setBrokenPhotoUrls] = useState<Set<string>>(() => new Set());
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (sortMenuOpen) {
          setSortMenuOpen(false);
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
  }, [viewMode.kind, sortMenuOpen, handleClose]);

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

  // Privacy-filtered base items
  const visibleItems = useMemo(
    () => (isAdmin ? archive.items : archive.items.filter((i) => i.visibility === "public")),
    [archive.items, isAdmin],
  );

  const wishlistCountTotal = useMemo(
    () => visibleItems.filter((i) => i.status === "wishlist").length,
    [visibleItems],
  );
  const ownedCountTotal = useMemo(
    () => visibleItems.filter((i) => i.status === "owned").length,
    [visibleItems],
  );

  const statusItems = useMemo(
    () => visibleItems.filter((i) => i.status === activeStatus),
    [visibleItems, activeStatus],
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
    const set = new Set<string>(PRESET_CLOSET_TAGS);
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

  const activeSortOption = SORT_OPTIONS.find((opt) => opt.value === sortBy) ?? SORT_OPTIONS[0];

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = statusItems.filter((item) => {
      if (selectedCategory !== "all" && item.category !== selectedCategory) return false;
      if (isAdmin && visibilityFilter !== "all" && item.visibility !== visibilityFilter) {
        return false;
      }
      if (favoritesOnly && !item.isFavorite) return false;
      if (effectiveTag !== "all" && !item.tags.some((t) => t.toLowerCase() === effectiveTag)) {
        return false;
      }
      if (q) {
        const hay =
          `${item.name} ${item.brand} ${item.price} ${item.spec} ${item.note} ${item.tags.join(" ")}`.toLowerCase();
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
      return (a.brand || a.name).localeCompare(b.brand || b.name) || a.name.localeCompare(b.name);
    });
    return sorted;
  }, [
    statusItems,
    selectedCategory,
    isAdmin,
    visibilityFilter,
    favoritesOnly,
    effectiveTag,
    searchQuery,
    sortBy,
  ]);

  const activeDetailItem = useMemo(() => {
    if (viewMode.kind !== "detail") return null;
    return visibleItems.find((i) => i.id === viewMode.itemId) ?? null;
  }, [visibleItems, viewMode]);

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
    setViewMode({ kind: "form", editingId: null });
  };

  const openEditForm = (item: ClosetItem) => {
    if (!isAdmin) return;
    setDraft(createDraftFromItem(item));
    setFormError(null);
    setPhotoError(null);
    setCustomTagInput("");
    setViewMode({ kind: "form", editingId: item.id });
  };

  const handlePhotoFile = useCallback(async (file: File | null) => {
    if (!file) return;
    setPhotoError(null);
    setPhotoBusy(true);
    try {
      const dataUrl = await compressAspectImage(file, 840, {
        folder: "closet",
        visibility: draft.visibility,
      });
      setDraft((prev) => ({ ...prev, photoUrl: dataUrl }));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Could not process image file.");
    } finally {
      setPhotoBusy(false);
    }
  }, [draft.visibility]);

  const handleDirectCardPhoto = useCallback(
    async (itemId: string, file: File | null) => {
      if (!isAdmin || !file) return;
      setCardUploadError(null);
      setCardUploadId(itemId);
      try {
        const target = archive.items.find((i) => i.id === itemId);
        const dataUrl = await compressAspectImage(file, 840, {
          folder: "closet",
          visibility: target?.visibility ?? "private",
        });
        archive.updateItem(itemId, { photoUrl: dataUrl });
        setBrokenPhotoUrls((prev) => {
          if (!prev.has(dataUrl)) return prev;
          const next = new Set(prev);
          next.delete(dataUrl);
          return next;
        });
      } catch (err) {
        setCardUploadError(err instanceof Error ? err.message : "Could not process photo file.");
      } finally {
        setCardUploadId(null);
      }
    },
    [archive, isAdmin],
  );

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
      setFormError("Please enter an item name.");
      return;
    }

    const cleanSource = draft.sourceUrl.trim();
    if (cleanSource && !getSafeClosetLink(cleanSource)) {
      setFormError("Shop link must start with https:// or http://.");
      return;
    }

    let safePhoto: string | undefined;
    if (draft.photoUrl.trim()) {
      const photoCheck = validateArtworkMediaUrl(draft.photoUrl);
      if (!photoCheck.ok) {
        setPhotoError(photoCheck.error);
        return;
      }
      safePhoto = photoCheck.value || undefined;
    }

    const payload: ClosetDraftInput = {
      status: draft.status,
      name: cleanName,
      brand: draft.brand.trim(),
      category: draft.category,
      price: draft.price.trim(),
      spec: draft.spec.trim(),
      note: draft.note.trim(),
      sourceUrl: cleanSource || undefined,
      photoUrl: safePhoto,
      tags: Array.from(new Set(draft.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))),
      visibility: draft.visibility,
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

  const renderClosetCard = (item: ClosetItem) => {
    const safePhoto =
      item.photoUrl && !brokenPhotoUrls.has(item.photoUrl)
        ? getSafeArtworkSrc(item.photoUrl)
        : null;
    const isUploadingThis = cardUploadId === item.id;

    return (
      <div
        key={item.id}
        role="button"
        tabIndex={0}
        onClick={() => openDetail(item.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openDetail(item.id);
          }
        }}
        className="group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-[14px] border border-white/85 bg-white/36 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_10px_24px_-16px_rgba(14,116,144,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white hover:bg-white/58 hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_14px_28px_-14px_rgba(14,165,233,0.34)] active:scale-[0.99]"
      >
        {/* Subtle Glass Category Stripe */}
        <div
          aria-hidden="true"
          className={`h-[2.5px] w-full bg-gradient-to-r ${CATEGORY_ACCENT_BAR[item.category]}`}
        />

        {/* Top Half: True Square (1:1) Clothing Photo Frame */}
        <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden border-b border-white/70 bg-gradient-to-b from-white/75 to-sky-50/45 p-3">
          {safePhoto ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={safePhoto}
              alt={item.name}
              onError={() =>
                setBrokenPhotoUrls((prev) => new Set(prev).add(item.photoUrl ?? ""))
              }
              className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-1.5 text-sky-900/35">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-9 w-9"
                aria-hidden="true"
              >
                <path
                  d="M10.2 7.2A2.1 2.1 0 1 1 12 9.6V11L19.6 15.6A1.45 1.45 0 0 1 18.8 18.2H5.2A1.45 1.45 0 0 1 4.4 15.6L12 11"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="font-mono text-[9.5px] font-light tracking-wider uppercase">
                {isUploadingThis ? "Uploading..." : "No Photo"}
              </span>
            </div>
          )}

          {/* Top-Left Category Pill */}
          <span className="pointer-events-none absolute top-2 left-2 rounded-md border border-white/85 bg-white/78 px-1.5 py-0.5 font-mono text-[9px] font-normal tracking-wider text-sky-900/80 uppercase backdrop-blur-md">
            {CLOSET_CATEGORY_LABELS[item.category]}
          </span>

          {/* Top-Right Status Badges (Private / Favorite) */}
          <div className="pointer-events-none absolute top-2 right-2 flex items-center gap-1">
            {isAdmin && item.visibility === "private" && (
              <span
                className="rounded-md border border-indigo-200/90 bg-indigo-50/90 px-1.5 py-0.5 font-mono text-[9px] text-indigo-800 backdrop-blur-md"
                title="Private — Owner only"
              >
                🔒
              </span>
            )}
            {item.isFavorite && (
              <span
                className="rounded-md border border-white/85 bg-white/82 px-1.5 py-0.5 text-[10px] text-amber-500 backdrop-blur-md"
                aria-label="Favorite"
              >
                ★
              </span>
            )}
          </div>

          {/* Admin Quick 1-Click Photo Upload on Square Frame */}
          {isAdmin && (
            <label
              onClick={(e) => e.stopPropagation()}
              className={`absolute right-2 bottom-2 z-10 cursor-pointer rounded-md border border-white/90 bg-white/88 px-2 py-0.5 font-mono text-[9.5px] font-normal text-sky-950 shadow-xs backdrop-blur-md transition-opacity ${
                safePhoto
                  ? "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
                  : "opacity-95 hover:bg-white"
              }`}
            >
              <span>{isUploadingThis ? "..." : safePhoto ? "Change" : "+ Photo"}</span>
              <input
                type="file"
                accept={ACCEPTED_IMAGE_INPUT}
                disabled={isUploadingThis}
                onChange={(e) => {
                  void handleDirectCardPhoto(item.id, e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
                className="sr-only"
              />
            </label>
          )}
        </div>

        {/* Bottom Half: Compact Fashion Info Strip */}
        <div className="flex flex-1 flex-col justify-between gap-1.5 p-3">
          <div>
            {item.brand && (
              <p className="truncate font-mono text-[9.5px] font-normal tracking-wider text-sky-900/62 uppercase">
                {item.brand}
              </p>
            )}
            <h3 className="mt-0.5 line-clamp-1 text-[13.5px] leading-snug font-medium text-sky-950 transition-colors group-hover:text-sky-800">
              {item.name}
            </h3>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5 font-mono text-[10.5px]">
            {item.price ? (
              <span className="rounded-md border border-sky-200/85 bg-sky-50/80 px-1.5 py-0.5 font-normal text-sky-950">
                {item.price}
              </span>
            ) : (
              <span className="font-light text-sky-900/40">—</span>
            )}
            {item.spec && (
              <span className="truncate text-[10px] font-light text-sky-900/65">{item.spec}</span>
            )}
          </div>

          {item.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9.5px] font-light text-sky-800/60">
              {item.tags.slice(0, 2).map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderIndexRow = (item: ClosetItem, idx: number) => (
    <button
      key={item.id}
      type="button"
      onClick={() => openDetail(item.id)}
      className="group flex w-full cursor-pointer items-center gap-3 rounded-[10px] border border-white/60 bg-white/22 px-3 py-2.5 text-left transition-all hover:border-white hover:bg-white/52"
    >
      <span className="hidden w-8 shrink-0 font-mono text-[10px] font-light text-sky-900/45 sm:inline-block">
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
        {isAdmin && item.visibility === "private" && (
          <span className="shrink-0 font-mono text-[10px] text-indigo-700" title="Private">
            🔒
          </span>
        )}
        {item.isFavorite && (
          <span className="shrink-0 text-xs text-amber-500" aria-label="Favorite">
            ★
          </span>
        )}
      </div>

      <span className="hidden w-16 shrink-0 text-center font-mono text-[10px] font-light text-sky-900/60 md:inline-block">
        {CLOSET_CATEGORY_LABELS[item.category]}
      </span>
      <span className="hidden w-28 shrink-0 truncate text-right font-mono text-[10px] font-light text-sky-900/62 lg:inline-block">
        {item.spec || "—"}
      </span>
      <span className="w-24 shrink-0 text-right font-mono text-[10.5px] font-normal text-sky-950/88">
        {item.price || "—"}
      </span>
    </button>
  );

  const formPreviewPhoto = draft.photoUrl.trim() ? getSafeArtworkSrc(draft.photoUrl) : null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-sky-50/32 p-2.5 backdrop-blur-[10px] sm:p-5 ${
        isClosing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Wardrobe & Wishlist Archive"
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
            {/* Frosted Glass Hanger Emblem */}
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/90 bg-gradient-to-br from-white/88 via-sky-100/70 to-indigo-100/70 shadow-[0_2px_10px_rgba(14,165,233,0.18),inset_0_1px_1px_rgba(255,255,255,1)]">
              <svg
                viewBox="0 0 18 18"
                fill="none"
                className="h-4 w-4 text-sky-900/85"
                aria-hidden="true"
              >
                <path
                  d="M7.6 5.4A1.55 1.55 0 1 1 9 7.2V8.2L14.8 11.7A1.1 1.1 0 0 1 14.2 13.7H3.8A1.1 1.1 0 0 1 3.2 11.7L9 8.2"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-xl leading-none font-normal tracking-wide text-sky-950 sm:text-2xl">
                  Wardrobe &amp; Wishlist
                </h2>
                <span className="hidden rounded-md border border-white/70 bg-white/35 px-2 py-0.5 font-mono text-[10px] font-light tracking-wider text-sky-900/70 sm:inline-block">
                  {String(visibleItems.length).padStart(2, "0")} PIECES
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] font-light text-sky-900/58">
                C:\SugarFreeHouse\House\Closet.app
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

            {/* Admin-Only Action: Log Piece */}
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
                <span className="relative z-10">Log Piece</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Wardrobe & Wishlist"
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
              {/* Row 1: Wishlist / Owned Tabs + Visibility (Admin) + Favorites + Sort + Search */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <div
                    role="tablist"
                    aria-label="Closet status tabs"
                    className="inline-flex h-8 items-center rounded-lg border border-white/80 bg-white/36 p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
                  >
                    {(
                      [
                        { key: "owned", label: "Owned", count: ownedCountTotal },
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

                  {/* Admin Visibility Filter */}
                  {isAdmin && (
                    <div
                      role="group"
                      aria-label="Visibility filter"
                      className="inline-flex h-8 items-center rounded-lg border border-white/80 bg-white/32 p-0.5"
                    >
                      {(["all", "public", "private"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setVisibilityFilter(mode)}
                          className={`h-full cursor-pointer rounded-[6px] px-2 font-mono text-[10px] capitalize transition-all ${
                            visibilityFilter === mode
                              ? "bg-white/90 font-normal text-sky-950 shadow-xs"
                              : "font-light text-sky-900/62 hover:text-sky-950"
                          }`}
                        >
                          {mode === "private" ? "🔒 Priv" : mode === "public" ? "Public" : "All"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Favorites Filter */}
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
                      placeholder="Search brand, item, price..."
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

              {/* Row 2: Category + Tag Ribbon */}
              <div
                ref={ribbonRef}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5"
              >
                <div ref={catGroupRef} className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 font-mono text-[9.5px] font-light tracking-widest text-sky-900/50 uppercase">
                    CAT
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("all")}
                    className={`cursor-pointer rounded-md px-2 py-0.5 font-mono text-[10.5px] transition-all ${
                      selectedCategory === "all"
                        ? "border border-white bg-white/85 font-normal text-sky-950 shadow-xs"
                        : "font-light text-sky-900/65 hover:bg-white/45"
                    }`}
                  >
                    All
                  </button>
                  {CLOSET_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`cursor-pointer rounded-md px-2 py-0.5 font-mono text-[10.5px] transition-all ${
                        selectedCategory === cat
                          ? "border border-white bg-white/85 font-normal text-sky-950 shadow-xs"
                          : "font-light text-sky-900/65 hover:bg-white/45"
                      }`}
                    >
                      {CLOSET_CATEGORY_LABELS[cat]}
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

            {/* Scrollable Catalog Content */}
            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              {cardUploadError && (
                <div
                  role="alert"
                  className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-rose-300/90 bg-rose-50/90 px-3 py-2 text-xs text-rose-800"
                >
                  <span>{cardUploadError}</span>
                  <button
                    type="button"
                    onClick={() => setCardUploadError(null)}
                    className="cursor-pointer font-mono text-xs text-rose-700"
                  >
                    ×
                  </button>
                </div>
              )}

              {filteredItems.length === 0 ? (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/75 bg-white/18 px-6 py-10 text-center">
                  <p className="font-display text-2xl font-normal text-sky-950/85">
                    No matching fashion pieces
                  </p>
                  <p className="mt-1.5 text-xs font-light text-sky-900/65">
                    Try adjusting the category, tag, or search filter.
                  </p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={openNewEntryForm}
                      className="aero-aqua-btn mt-4 cursor-pointer rounded-lg px-4 py-2 text-xs font-medium text-white"
                    >
                      <span className="relative z-10">+ Log First Piece</span>
                    </button>
                  )}
                </div>
              ) : browseDisplay === "cards" ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {filteredItems.map(renderClosetCard)}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-3 px-3 pb-1 font-mono text-[9.5px] font-light tracking-wider text-sky-900/50 uppercase">
                    <span className="hidden w-8 sm:inline-block">NO</span>
                    <span className="flex-1">PIECE / BRAND</span>
                    <span className="hidden w-16 text-center md:inline-block">CAT</span>
                    <span className="hidden w-28 text-right lg:inline-block">SPEC</span>
                    <span className="w-24 text-right">PRICE</span>
                  </div>
                  {filteredItems.map(renderIndexRow)}
                </div>
              )}
            </div>
          </>
        )}

        {/* === DETAIL MODE === */}
        {viewMode.kind === "detail" && activeDetailItem && (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Detail Sub-Header */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/55 bg-white/22 px-4 py-2.5 sm:px-5">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteId(null);
                  setViewMode({ kind: "browse" });
                }}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/80 bg-white/45 px-2.5 py-1 font-mono text-[11px] font-light text-sky-950 transition-all hover:bg-white/75"
              >
                <span>←</span>
                <span>Back to Closet</span>
              </button>

              {isAdmin && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* One-Click Wishlist <-> Owned Move */}
                  <button
                    type="button"
                    onClick={() => {
                      const nextStatus: ClosetStatus =
                        activeDetailItem.status === "wishlist" ? "owned" : "wishlist";
                      archive.moveStatus(activeDetailItem.id, nextStatus, getTodayIso());
                      setActiveStatus(nextStatus);
                    }}
                    className="cursor-pointer rounded-lg border border-emerald-300/85 bg-emerald-50/80 px-2.5 py-1 font-mono text-[10.5px] font-normal text-emerald-900 transition-all hover:bg-emerald-100/85"
                  >
                    {activeDetailItem.status === "wishlist" ? "✓ Move to Owned" : "↩ Move to Wishlist"}
                  </button>

                  {/* Visibility Toggle */}
                  <button
                    type="button"
                    onClick={() => archive.toggleVisibility(activeDetailItem.id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[10.5px] transition-all ${
                      activeDetailItem.visibility === "private"
                        ? "border-indigo-300/85 bg-indigo-50/85 font-normal text-indigo-900"
                        : "border-sky-200/85 bg-sky-50/75 font-light text-sky-900 hover:bg-white/80"
                    }`}
                  >
                    {activeDetailItem.visibility === "private" ? "🔒 Private" : "🌐 Public"}
                  </button>

                  {/* Favorite Toggle */}
                  <button
                    type="button"
                    onClick={() => archive.toggleFavorite(activeDetailItem.id)}
                    aria-label="Toggle favorite"
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[10.5px] transition-all ${
                      activeDetailItem.isFavorite
                        ? "border-amber-300/90 bg-amber-50/85 text-amber-800"
                        : "border-white/80 bg-white/45 text-sky-900/70 hover:bg-white/75"
                    }`}
                  >
                    {activeDetailItem.isFavorite ? "★ Starred" : "☆ Star"}
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditForm(activeDetailItem)}
                    className="cursor-pointer rounded-lg border border-white/80 bg-white/50 px-2.5 py-1 font-mono text-[10.5px] text-sky-950 hover:bg-white/80"
                  >
                    Edit
                  </button>

                  {confirmDeleteId === activeDetailItem.id ? (
                    <div className="flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50/90 px-2 py-0.5">
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(activeDetailItem.id)}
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
                      onClick={() => setConfirmDeleteId(activeDetailItem.id)}
                      className="cursor-pointer rounded-lg border border-white/80 bg-white/45 px-2.5 py-1 font-mono text-[10.5px] text-rose-700/85 hover:bg-rose-50/80"
                    >
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Detail Body (Non-overlapping responsive 2-pane) */}
            <div className="aero-scroll flex min-h-0 flex-1 flex-col overflow-y-auto p-4 sm:p-6 lg:grid lg:grid-cols-12 lg:gap-6 lg:overflow-hidden">
              {(() => {
                const detailPhoto =
                  activeDetailItem.photoUrl && !brokenPhotoUrls.has(activeDetailItem.photoUrl)
                    ? getSafeArtworkSrc(activeDetailItem.photoUrl)
                    : null;
                const safeHref = getSafeClosetLink(activeDetailItem.sourceUrl);

                return (
                  <>
                    {detailPhoto && (
                      <div className="mb-4 flex shrink-0 items-center justify-center rounded-2xl border border-white/85 bg-white/55 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] lg:col-span-5 lg:mb-0 lg:min-h-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={detailPhoto}
                          alt={activeDetailItem.name}
                          onError={() =>
                            setBrokenPhotoUrls((prev) =>
                              new Set(prev).add(activeDetailItem.photoUrl ?? ""),
                            )
                          }
                          className="max-h-[420px] w-full object-contain lg:max-h-full"
                        />
                      </div>
                    )}

                    <div
                      className={`aero-scroll shrink-0 space-y-4 lg:min-h-0 lg:overflow-y-auto lg:pr-1 ${
                        detailPhoto ? "lg:col-span-7" : "lg:col-span-12 lg:mx-auto lg:w-full lg:max-w-2xl"
                      }`}
                    >
                      <div className="space-y-2 border-b border-white/60 pb-4">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
                          <span className="rounded-md border border-white/85 bg-white/65 px-2 py-0.5 uppercase tracking-wider text-sky-900">
                            {activeDetailItem.status === "wishlist" ? "Wishlist" : "Owned"}
                          </span>
                          <span className="rounded-md border border-white/75 bg-white/40 px-2 py-0.5 uppercase tracking-wider text-sky-900/75">
                            {CLOSET_CATEGORY_LABELS[activeDetailItem.category]}
                          </span>
                          {isAdmin && (
                            <span
                              className={`rounded-md border px-2 py-0.5 ${
                                activeDetailItem.visibility === "private"
                                  ? "border-indigo-200 bg-indigo-50/85 text-indigo-800"
                                  : "border-emerald-200 bg-emerald-50/80 text-emerald-800"
                              }`}
                            >
                              {activeDetailItem.visibility === "private" ? "🔒 Private" : "🌐 Public"}
                            </span>
                          )}
                          {activeDetailItem.date && (
                            <span className="ml-auto font-light text-sky-900/55">
                              {formatClosetDate(activeDetailItem.date)}
                            </span>
                          )}
                        </div>

                        {activeDetailItem.brand && (
                          <p className="font-mono text-xs font-normal tracking-wide text-sky-800/80 uppercase">
                            {activeDetailItem.brand}
                          </p>
                        )}
                        <h3 className="font-display text-2xl leading-tight font-normal text-sky-950 sm:text-3xl">
                          {activeDetailItem.name}
                        </h3>

                        {(activeDetailItem.price || activeDetailItem.spec) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {activeDetailItem.price && (
                              <span className="rounded-lg border border-sky-300/80 bg-white/80 px-3 py-1 font-mono text-sm font-normal text-sky-950 shadow-xs">
                                {activeDetailItem.price}
                              </span>
                            )}
                            {activeDetailItem.spec && (
                              <span className="rounded-lg border border-white/80 bg-white/45 px-2.5 py-1 font-mono text-xs font-light text-sky-900/80">
                                {activeDetailItem.spec}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {activeDetailItem.note && (
                        <div className="rounded-xl border border-white/80 bg-white/42 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                          <p className="mb-1.5 font-mono text-[10px] font-light tracking-widest text-sky-900/55 uppercase">
                            Styling &amp; Memo
                          </p>
                          <p className="text-[13.5px] leading-relaxed font-light whitespace-pre-wrap text-sky-950/90">
                            {activeDetailItem.note}
                          </p>
                        </div>
                      )}

                      {safeHref && (
                        <div>
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="inline-flex items-center gap-2 rounded-xl border border-sky-300/85 bg-white/70 px-3.5 py-2 font-mono text-xs font-normal text-sky-950 shadow-xs transition-all hover:bg-white"
                          >
                            <span>Open Shop / Reference</span>
                            <span aria-hidden="true">↗</span>
                          </a>
                        </div>
                      )}

                      {activeDetailItem.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {activeDetailItem.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md border border-white/80 bg-white/50 px-2 py-0.5 font-mono text-[10.5px] font-light text-sky-900/80"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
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
                  {viewMode.editingId ? "Edit Fashion Piece" : "Log New Fashion Piece"}
                </span>
              </div>

              <button
                type="submit"
                disabled={photoBusy}
                className="aero-aqua-btn cursor-pointer rounded-lg px-4 py-1.5 text-xs font-medium text-white disabled:opacity-60"
              >
                <span className="relative z-10">
                  {viewMode.editingId ? "Save Changes" : "Save Piece"}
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

              {/* Status & Visibility */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Status
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/80 bg-white/35 p-1">
                    {(["owned", "wishlist"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, status: st }))}
                        className={`cursor-pointer rounded-lg py-1.5 text-xs capitalize transition-all ${
                          draft.status === st
                            ? "bg-white/92 font-medium text-sky-950 shadow-xs"
                            : "font-light text-sky-900/68 hover:bg-white/45"
                        }`}
                      >
                        {st === "wishlist" ? "Wishlist" : "Owned"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Visibility
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/80 bg-white/35 p-1">
                    {(["public", "private"] as const).map((vis) => (
                      <button
                        key={vis}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, visibility: vis }))}
                        className={`cursor-pointer rounded-lg py-1.5 text-xs transition-all ${
                          draft.visibility === vis
                            ? vis === "private"
                              ? "bg-indigo-50/95 font-medium text-indigo-950 shadow-xs"
                              : "bg-white/92 font-medium text-sky-950 shadow-xs"
                            : "font-light text-sky-900/68 hover:bg-white/45"
                        }`}
                      >
                        {vis === "public" ? "🌐 Public" : "🔒 Private"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Fashion Category */}
              <div>
                <label className="mb-1.5 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                  Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CLOSET_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, category: cat }))}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-all ${
                        draft.category === cat
                          ? "border-sky-300 bg-white/90 font-normal text-sky-950 shadow-xs"
                          : "border-white/75 bg-white/35 font-light text-sky-900/70 hover:bg-white/60"
                      }`}
                    >
                      {CLOSET_CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Item Name & Brand */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Item Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.name}
                    onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Sheer Nylon Windbreaker"
                    className="w-full rounded-xl border border-white/85 bg-white/60 px-3 py-2 text-xs text-sky-950 placeholder:text-sky-900/40 focus:border-sky-300 focus:bg-white/85 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Brand
                  </label>
                  <input
                    type="text"
                    value={draft.brand}
                    onChange={(e) => setDraft((prev) => ({ ...prev, brand: e.target.value }))}
                    placeholder="e.g. Our Legacy, Vintage"
                    className="w-full rounded-xl border border-white/85 bg-white/60 px-3 py-2 text-xs text-sky-950 placeholder:text-sky-900/40 focus:border-sky-300 focus:bg-white/85 focus:outline-none"
                  />
                </div>
              </div>

              {/* Price, Spec & Date */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Price
                  </label>
                  <input
                    type="text"
                    value={draft.price}
                    onChange={(e) => setDraft((prev) => ({ ...prev, price: e.target.value }))}
                    placeholder="₩128,000 / ¥14,800 / $95"
                    className="w-full rounded-xl border border-white/85 bg-white/60 px-3 py-2 font-mono text-xs text-sky-950 placeholder:text-sky-900/40 focus:border-sky-300 focus:bg-white/85 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Color / Size
                  </label>
                  <input
                    type="text"
                    value={draft.spec}
                    onChange={(e) => setDraft((prev) => ({ ...prev, spec: e.target.value }))}
                    placeholder="e.g. Ice White · S"
                    className="w-full rounded-xl border border-white/85 bg-white/60 px-3 py-2 text-xs text-sky-950 placeholder:text-sky-900/40 focus:border-sky-300 focus:bg-white/85 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                    Date
                  </label>
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(e) => setDraft((prev) => ({ ...prev, date: e.target.value }))}
                    className="w-full rounded-xl border border-white/85 bg-white/60 px-3 py-2 font-mono text-xs text-sky-950 focus:border-sky-300 focus:bg-white/85 focus:outline-none"
                  />
                </div>
              </div>

              {/* Shop Link */}
              <div>
                <label className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                  Shop / Reference URL
                </label>
                <input
                  type="url"
                  value={draft.sourceUrl}
                  onChange={(e) => setDraft((prev) => ({ ...prev, sourceUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-white/85 bg-white/60 px-3 py-2 font-mono text-xs text-sky-950 placeholder:text-sky-900/40 focus:border-sky-300 focus:bg-white/85 focus:outline-none"
                />
              </div>

              {/* Square Photo Upload (Drag & Drop + Cmd+V Paste + File Picker) */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(false);
                  void handlePhotoFile(e.dataTransfer.files?.[0] ?? null);
                }}
                className={`rounded-2xl border-2 border-dashed p-3.5 transition-all ${
                  isDraggingFile
                    ? "border-sky-400 bg-sky-50/75"
                    : "border-white/85 bg-white/36"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="font-mono text-[10px] font-normal tracking-wider text-sky-950 uppercase">
                      Square Item Photo (Drag &amp; Drop · ⌘V Paste · Upload)
                    </label>
                    <p className="mt-0.5 text-[11px] font-light text-sky-900/62">
                      Displays inside a 1:1 square card frame without cropping (object-contain).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer rounded-lg border border-sky-300/80 bg-white/85 px-2.5 py-1 font-mono text-[10.5px] text-sky-950 shadow-xs hover:bg-white">
                      <span>{photoBusy ? "Processing..." : "Upload Photo"}</span>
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
                    {draft.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, photoUrl: "" }))}
                        className="cursor-pointer font-mono text-[10px] text-rose-700 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <input
                  type="text"
                  value={draft.photoUrl.startsWith("data:") ? "" : draft.photoUrl}
                  onChange={(e) => setDraft((prev) => ({ ...prev, photoUrl: e.target.value }))}
                  placeholder={
                    draft.photoUrl.startsWith("data:")
                      ? "Uploaded clothing photo stored locally"
                      : "Or paste https:// image URL"
                  }
                  className="mt-2 w-full rounded-lg border border-white/80 bg-white/60 px-2.5 py-1.5 font-mono text-[11px] text-sky-950 placeholder:text-sky-900/42 focus:border-sky-300 focus:bg-white/85 focus:outline-none"
                />

                {photoError && <p className="mt-1.5 text-[11px] text-rose-700">{photoError}</p>}

                {formPreviewPhoto && (
                  <div className="mt-3 flex aspect-square w-36 items-center justify-center rounded-xl border border-white/85 bg-white/75 p-2 shadow-xs">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={formPreviewPhoto}
                      alt="Square clothing preview"
                      className="h-full w-full object-contain"
                    />
                  </div>
                )}
              </div>

              {/* Note */}
              <div>
                <label className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                  Styling / Fit Memo
                </label>
                <textarea
                  rows={3}
                  value={draft.note}
                  onChange={(e) => setDraft((prev) => ({ ...prev, note: e.target.value }))}
                  placeholder="Fit notes, styling ideas, fabric texture..."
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
                <span>Mark as ★ Favorite piece</span>
              </label>
            </div>
          </form>
        )}

        {/* Bottom OS Status Footer */}
        <footer className="flex shrink-0 items-center justify-between border-t border-white/55 bg-white/25 px-4 py-1.5 font-mono text-[10px] font-light text-sky-900/62 sm:px-5">
          <span>
            2F DRESSING ROOM · {ownedCountTotal} OWNED · {wishlistCountTotal} WISHLIST
          </span>
          <span>{isAdmin ? "OWNER MODE · EDITABLE" : "READ-ONLY ARCHIVE"}</span>
        </footer>
      </div>
    </div>
  );
}
