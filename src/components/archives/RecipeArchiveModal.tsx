"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  formatPrepMinutes,
  formatRecipeDate,
  getSafeSourceHref,
  PRESET_RECIPE_TAGS,
  RECIPE_CATEGORIES,
  RECIPE_CATEGORY_LABELS,
  type RecipeCategory,
  type RecipeEntry,
  type RecipeSortBy,
  type RecipeStatus,
} from "@/data/recipes";
import type { RecipeArchiveController, RecipeDraftInput } from "@/hooks/useRecipeArchive";
import { useRibbonSingleLine } from "@/hooks/useRibbonSingleLine";
import {
  ACCEPTED_IMAGE_INPUT,
  compressAspectImage,
  getSafeImageSrc,
  validateImageUrlInput,
} from "@/lib/archiveImage";

interface RecipeArchiveModalProps {
  archive: RecipeArchiveController;
  isAdmin: boolean;
  onClose: () => void;
}

type ModalViewMode =
  | { kind: "browse" }
  | { kind: "detail"; recipeId: string }
  | { kind: "form"; editingId: string | null };

type BrowseDisplayMode = "cards" | "index";

interface FormDraft {
  status: RecipeStatus;
  title: string;
  category: RecipeCategory;
  prepMinutes: string;
  servings: string;
  ingredientsText: string;
  stepsText: string;
  twist: string;
  sourceUrl: string;
  photoUrl: string;
  tags: string[];
  cookedCount: number;
  date: string;
  isFavorite: boolean;
}

const SORT_OPTIONS: {
  value: RecipeSortBy;
  shortLabel: string;
  fullLabel: string;
  cookedOnly?: boolean;
}[] = [
  { value: "date-desc", shortLabel: "Newest", fullLabel: "Order: Newest first" },
  { value: "date-asc", shortLabel: "Oldest", fullLabel: "Order: Oldest first" },
  { value: "cooked-desc", shortLabel: "Most Cooked", fullLabel: "Most cooked first", cookedOnly: true },
  { value: "time-asc", shortLabel: "Quickest", fullLabel: "Prep time: Shortest first" },
];

const CATEGORY_ACCENT_BAR: Record<RecipeCategory, string> = {
  meal: "from-sky-300/90 to-sky-400/75",
  drink: "from-cyan-300/90 to-sky-300/80",
  dessert: "from-emerald-300/90 to-teal-300/80",
  quick: "from-lime-300/90 to-emerald-300/80",
  light: "from-sky-200/90 to-cyan-200/80",
};

const COLLAPSED_TAG_LIMIT = 4;

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function createEmptyDraft(defaultStatus: RecipeStatus): FormDraft {
  return {
    status: defaultStatus,
    title: "",
    category: "meal",
    prepMinutes: "",
    servings: "",
    ingredientsText: "",
    stepsText: "",
    twist: "",
    sourceUrl: "",
    photoUrl: "",
    tags: [],
    cookedCount: defaultStatus === "cooked" ? 1 : 0,
    date: getTodayIso(),
    isFavorite: false,
  };
}

function createDraftFromRecipe(recipe: RecipeEntry): FormDraft {
  return {
    status: recipe.status,
    title: recipe.title,
    category: recipe.category,
    prepMinutes: recipe.prepMinutes !== null ? String(recipe.prepMinutes) : "",
    servings: recipe.servings,
    ingredientsText: recipe.ingredients.join("\n"),
    stepsText: recipe.steps.join("\n"),
    twist: recipe.twist,
    sourceUrl: recipe.sourceUrl ?? "",
    photoUrl: recipe.photoUrl ?? "",
    tags: [...recipe.tags],
    cookedCount: recipe.status === "cooked" ? Math.max(1, recipe.cookedCount) : 0,
    date: recipe.date || getTodayIso(),
    isFavorite: recipe.isFavorite,
  };
}

function parseLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-•*]\s+/, ""))
    .filter(Boolean);
}

export function RecipeArchiveModal({ archive, isAdmin, onClose }: RecipeArchiveModalProps) {
  const [activeStatus, setActiveStatus] = useState<RecipeStatus>("cooked");
  const [browseDisplay, setBrowseDisplay] = useState<BrowseDisplayMode>("cards");
  const [selectedCategory, setSelectedCategory] = useState<RecipeCategory | "all">("all");
  const [selectedTag, setSelectedTag] = useState<string | "all">("all");
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [sortBy, setSortBy] = useState<RecipeSortBy>("date-desc");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<ModalViewMode>({ kind: "browse" });

  // Interactive cooking session state (ephemeral, works for both visitors & owner)
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(() => new Set());
  const [activeStepIdx, setActiveStepIdx] = useState<number | null>(null);

  // Compose / Edit form state (Admin only)
  const [draft, setDraft] = useState<FormDraft>(() => createEmptyDraft("cooked"));
  const [customTagInput, setCustomTagInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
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

  const cookedCountTotal = useMemo(
    () => archive.recipes.filter((r) => r.status === "cooked").length,
    [archive.recipes],
  );
  const wantCountTotal = useMemo(
    () => archive.recipes.filter((r) => r.status === "want").length,
    [archive.recipes],
  );

  const statusRecipes = useMemo(
    () => archive.recipes.filter((r) => r.status === activeStatus),
    [archive.recipes, activeStatus],
  );

  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of statusRecipes) {
      for (const t of r.tags) {
        const clean = t.trim().toLowerCase();
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  }, [statusRecipes]);

  const formSelectableTags = useMemo(() => {
    const set = new Set<string>(PRESET_RECIPE_TAGS);
    for (const t of archive.savedCustomTags) set.add(t);
    for (const r of archive.recipes) {
      for (const t of r.tags) set.add(t.toLowerCase());
    }
    return Array.from(set);
  }, [archive.recipes, archive.savedCustomTags]);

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
    () => SORT_OPTIONS.filter((o) => !o.cookedOnly || activeStatus === "cooked"),
    [activeStatus],
  );

  const effectiveSort: RecipeSortBy =
    activeStatus === "want" && sortBy === "cooked-desc" ? "date-desc" : sortBy;

  const activeSortOption =
    availableSortOptions.find((opt) => opt.value === effectiveSort) ?? availableSortOptions[0];

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = statusRecipes.filter((r) => {
      if (selectedCategory !== "all" && r.category !== selectedCategory) return false;
      if (favoritesOnly && !r.isFavorite) return false;
      if (effectiveTag !== "all" && !r.tags.some((t) => t.toLowerCase() === effectiveTag)) {
        return false;
      }
      if (q) {
        const hay = `${r.title} ${r.ingredients.join(" ")} ${r.twist} ${r.tags.join(" ")}`.toLowerCase();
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
      if (effectiveSort === "cooked-desc") {
        return b.cookedCount - a.cookedCount || b.createdAt - a.createdAt;
      }
      const ta = a.prepMinutes ?? 9999;
      const tb = b.prepMinutes ?? 9999;
      return ta - tb || b.createdAt - a.createdAt;
    });
    return sorted;
  }, [statusRecipes, selectedCategory, favoritesOnly, effectiveTag, searchQuery, effectiveSort]);

  const activeDetailRecipe =
    viewMode.kind === "detail"
      ? archive.recipes.find((r) => r.id === viewMode.recipeId) ?? null
      : null;

  const openDetail = (recipeId: string) => {
    setCheckedIngredients(new Set());
    setActiveStepIdx(null);
    setConfirmDeleteId(null);
    setViewMode({ kind: "detail", recipeId });
  };

  const openNewEntryForm = () => {
    setDraft(createEmptyDraft(activeStatus));
    setFormError(null);
    setPhotoError(null);
    setCustomTagInput("");
    setViewMode({ kind: "form", editingId: null });
  };

  const openEditForm = (recipe: RecipeEntry) => {
    setDraft(createDraftFromRecipe(recipe));
    setFormError(null);
    setPhotoError(null);
    setCustomTagInput("");
    setViewMode({ kind: "form", editingId: recipe.id });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoError(null);
    setPhotoBusy(true);
    try {
      const dataUrl = await compressAspectImage(file, undefined, {
        folder: "recipes",
        visibility: "public",
      });
      setDraft((prev) => ({ ...prev, photoUrl: dataUrl }));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Could not process image.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleAddCustomTag = () => {
    const added = archive.addCustomTag(customTagInput);
    if (!added) return;
    setDraft((prev) => ({
      ...prev,
      tags: prev.tags.includes(added) ? prev.tags : [...prev.tags, added],
    }));
    setCustomTagInput("");
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = draft.title.trim();
    if (!cleanTitle) {
      setFormError("Please enter a recipe title.");
      return;
    }

    const photoCheck = validateImageUrlInput(draft.photoUrl);
    if (!photoCheck.ok) {
      setFormError(photoCheck.error ?? "Invalid photo URL.");
      return;
    }

    const rawSource = draft.sourceUrl.trim();
    if (rawSource && !getSafeSourceHref(rawSource)) {
      setFormError("Source URL must start with http:// or https://.");
      return;
    }

    const parsedPrep = Number.parseInt(draft.prepMinutes.trim(), 10);
    const prepMinutes =
      Number.isFinite(parsedPrep) && parsedPrep > 0 ? Math.min(1440, parsedPrep) : null;

    const payload: RecipeDraftInput = {
      status: draft.status,
      title: cleanTitle,
      category: draft.category,
      prepMinutes,
      servings: draft.servings.trim(),
      ingredients: parseLines(draft.ingredientsText),
      steps: parseLines(draft.stepsText),
      twist: draft.twist.trim(),
      sourceUrl: rawSource ? getSafeSourceHref(rawSource) ?? undefined : undefined,
      photoUrl: photoCheck.value || undefined,
      tags: draft.tags,
      cookedCount: draft.status === "cooked" ? Math.max(1, draft.cookedCount) : 0,
      date: draft.date || getTodayIso(),
      isFavorite: draft.isFavorite,
    };

    if (viewMode.kind === "form" && viewMode.editingId) {
      archive.updateRecipe(viewMode.editingId, payload);
      setActiveStatus(payload.status);
      openDetail(viewMode.editingId);
    } else {
      const created = archive.addRecipe(payload);
      setActiveStatus(payload.status);
      openDetail(created.id);
    }
  };

  const toggleIngredientCheck = (idx: number) => {
    setCheckedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const renderCard = (recipe: RecipeEntry) => {
    const safePhoto =
      recipe.photoUrl && !brokenPhotoUrls.has(recipe.photoUrl)
        ? getSafeImageSrc(recipe.photoUrl)
        : null;

    return (
      <button
        key={recipe.id}
        type="button"
        onClick={() => openDetail(recipe.id)}
        className="group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-[14px] border border-white/75 bg-white/32 text-left shadow-[0_6px_18px_-10px_rgba(14,116,144,0.16),inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-200 hover:-translate-y-0.5 hover:border-white hover:bg-white/58 hover:shadow-[0_14px_26px_-12px_rgba(14,165,233,0.24)] active:scale-[0.995]"
      >
        {/* Top Acrylic Category Index Strip */}
        <div
          className={`h-1 w-full bg-gradient-to-r ${CATEGORY_ACCENT_BAR[recipe.category]}`}
        />

        <div className="flex flex-1 items-start justify-between gap-3 p-3.5">
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-light text-sky-900/60">
                <span className="uppercase tracking-wider">
                  {RECIPE_CATEGORY_LABELS[recipe.category]}
                </span>
                {recipe.prepMinutes !== null && (
                  <>
                    <span>·</span>
                    <span>{formatPrepMinutes(recipe.prepMinutes)}</span>
                  </>
                )}
                {recipe.isFavorite && (
                  <span className="ml-0.5 text-amber-500" aria-label="Favorite">
                    ★
                  </span>
                )}
              </div>

              <h3 className="mt-1 line-clamp-2 text-[14px] leading-snug font-medium text-sky-950 transition-colors group-hover:text-sky-800">
                {recipe.title}
              </h3>
            </div>

            {recipe.twist && (
              <p className="line-clamp-1 text-[11px] font-light text-sky-900/68">
                “{recipe.twist}”
              </p>
            )}

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 font-mono text-[10px] font-light text-sky-900/60">
              <span>{recipe.ingredients.length} items</span>
              <span>·</span>
              <span>{recipe.steps.length} steps</span>
              {recipe.status === "cooked" && recipe.cookedCount > 0 && (
                <>
                  <span>·</span>
                  <span className="rounded-md bg-emerald-100/75 px-1.5 py-0.2 text-emerald-900">
                    ↻ ×{recipe.cookedCount}
                  </span>
                </>
              )}
            </div>
          </div>

          {safePhoto && (
            <div className="flex h-[78px] w-[78px] shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-white/85 bg-white/65 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={safePhoto}
                alt={recipe.title}
                onError={() =>
                  setBrokenPhotoUrls((prev) => new Set(prev).add(recipe.photoUrl ?? ""))
                }
                className="h-full w-full object-contain"
              />
            </div>
          )}
        </div>
      </button>
    );
  };

  const renderIndexRow = (recipe: RecipeEntry, idx: number) => (
    <button
      key={recipe.id}
      type="button"
      onClick={() => openDetail(recipe.id)}
      className="group flex w-full cursor-pointer items-center gap-3 rounded-[10px] border border-white/60 bg-white/22 px-3 py-2.5 text-left transition-all hover:border-white hover:bg-white/52"
    >
      <span className="hidden w-10 shrink-0 font-mono text-[10px] font-light text-sky-900/45 sm:inline-block">
        {String(idx + 1).padStart(2, "0")}
      </span>

      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span
          className={`h-2 w-2 shrink-0 rounded-full bg-gradient-to-b ${CATEGORY_ACCENT_BAR[recipe.category]}`}
        />
        <span className="truncate text-[13px] font-medium text-sky-950">{recipe.title}</span>
        {recipe.isFavorite && (
          <span className="shrink-0 text-xs text-amber-500" aria-label="Favorite">
            ★
          </span>
        )}
      </div>

      <span className="hidden w-16 shrink-0 text-center font-mono text-[10px] font-light text-sky-900/60 md:inline-block">
        {RECIPE_CATEGORY_LABELS[recipe.category]}
      </span>
      <span className="hidden w-16 shrink-0 text-center font-mono text-[10px] font-light text-sky-900/60 sm:inline-block">
        {formatPrepMinutes(recipe.prepMinutes)}
      </span>
      <span className="w-16 shrink-0 text-right font-mono text-[10px] font-light text-sky-900/60">
        {recipe.ingredients.length} items
      </span>
      {activeStatus === "cooked" && (
        <span className="w-14 shrink-0 text-right font-mono text-[10px] text-emerald-900">
          {recipe.cookedCount > 0 ? `↻ ×${recipe.cookedCount}` : "—"}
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
      aria-label="My Recipes Archive"
    >
      {/* Large Y2K / Near-Future Crystal Glass KitchenBar Window (unified with Cinema/Reading/Dining) */}
      <div
        className={`aero-window flex h-[90dvh] max-h-[840px] w-full max-w-[1020px] flex-col overflow-hidden rounded-2xl ${
          isClosing ? "animate-modal-out" : "animate-modal-pop"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Window Title Bar */}
        <header className="aero-window-header flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {/* Glass Kitchen Recipe Emblem */}
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/90 bg-gradient-to-br from-white/88 via-emerald-100/65 to-sky-200/70 shadow-[0_2px_10px_rgba(16,185,129,0.16),inset_0_1px_1px_rgba(255,255,255,1)]">
              <svg
                viewBox="0 0 18 18"
                fill="none"
                className="h-4 w-4 text-sky-900/80"
                aria-hidden="true"
              >
                <rect
                  x="3"
                  y="3.5"
                  width="12"
                  height="11"
                  rx="2"
                  stroke="currentColor"
                  strokeWidth="1.35"
                />
                <path
                  d="M3 6.8H15M6 9.8H12M6 12.1H10"
                  stroke="currentColor"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-xl leading-none font-normal tracking-wide text-sky-950 sm:text-2xl">
                  My Recipes
                </h2>
                <span className="hidden rounded-md border border-white/70 bg-white/35 px-2 py-0.5 font-mono text-[10px] font-light tracking-wider text-sky-900/70 sm:inline-block">
                  {String(archive.recipes.length).padStart(2, "0")} RECIPES
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] font-light text-sky-900/58">
                C:\SugarFreeHouse\House\KitchenBar.app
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
                  title="Recipe cards view"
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

            {/* Admin-Only Touch Tab: Log Recipe */}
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
                <span className="relative z-10">Log Recipe</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close My Recipes"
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

        {/* === VIEW 1: BROWSE (Acrylic Recipe Cards <-> Compact Index) === */}
        {viewMode.kind === "browse" && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Top Controls (2-Row Unified Glass Ribbon) */}
            <div className="shrink-0 space-y-2.5 border-b border-white/55 bg-white/14 px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {/* 2 Status Tabs: My Kitchen / Want to Cook */}
                <div className="inline-flex rounded-[10px] border border-white/70 bg-white/25 p-1 shadow-[inset_0_1px_1px_rgba(255,255,255,0.75)]">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStatus("cooked");
                      setSelectedTag("all");
                      setTagsExpanded(false);
                    }}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                      activeStatus === "cooked"
                        ? "bg-white/78 text-sky-950 shadow-sm"
                        : "text-sky-900/65 hover:text-sky-950"
                    }`}
                  >
                    <span>My Kitchen</span>
                    <span className="font-mono text-[10px] font-light text-sky-900/60">
                      {cookedCountTotal}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStatus("want");
                      setSelectedTag("all");
                      setTagsExpanded(false);
                    }}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                      activeStatus === "want"
                        ? "bg-white/78 text-sky-950 shadow-sm"
                        : "text-sky-900/65 hover:text-sky-950"
                    }`}
                  >
                    <span>Want to Cook</span>
                    <span className="font-mono text-[10px] font-light text-sky-900/60">
                      {wantCountTotal}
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
                      aria-label="Sort recipes"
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
                                  : "font-light text-sky-900/80 hover:bg-sky-50"
                              }`}
                            >
                              <span>{opt.fullLabel}</span>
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
                    placeholder="Dish / ingredient / tip..."
                    aria-label="Search recipes"
                    className="h-8 w-36 rounded-lg border border-white/65 bg-white/28 px-2.5 text-[15px] font-light text-sky-950 placeholder:text-sky-900/45 outline-none transition-all focus:w-44 focus:border-sky-400 focus:bg-white/55 sm:w-40 sm:text-xs sm:focus:w-48"
                  />
                </div>
              </div>

              {/* Filter Ribbons: Category (left) + Collapsible Tags (right) */}
              <div
                ref={ribbonRef}
                className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2"
              >
                <div
                  ref={catGroupRef}
                  className="flex max-w-full min-w-0 flex-wrap items-center gap-1.5"
                >
                  <span className="mr-0.5 shrink-0 font-mono text-[10px] font-light tracking-wider text-sky-900/50 uppercase">
                    Type
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("all")}
                    className={`shrink-0 cursor-pointer rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-light transition-all ${
                      selectedCategory === "all"
                        ? "border-white/90 bg-white/70 font-normal text-sky-950 shadow-xs"
                        : "border-white/50 bg-white/18 text-sky-900/65 hover:bg-white/40"
                    }`}
                  >
                    All
                  </button>
                  {RECIPE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`shrink-0 cursor-pointer rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-light transition-all ${
                        selectedCategory === cat
                          ? "border-white/90 bg-white/70 font-normal text-sky-950 shadow-xs"
                          : "border-white/50 bg-white/18 text-sky-900/65 hover:bg-white/40"
                      }`}
                    >
                      {RECIPE_CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>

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
                <span className="flex-1">Dish</span>
                <span className="hidden w-16 text-center md:inline-block">Type</span>
                <span className="w-16 text-center">Prep</span>
                <span className="w-16 text-right">Items</span>
                {activeStatus === "cooked" && <span className="w-14 text-right">Cooked</span>}
              </div>
            )}

            {/* Main Scrollable Content */}
            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 sm:px-5">
              {filteredRecipes.length === 0 ? (
                <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-white/65 bg-white/14 p-8 text-center">
                  <p className="font-display text-xl text-sky-950/80">No recipes here yet</p>
                  <p className="mt-1 text-xs font-light text-sky-900/60">
                    {searchQuery || selectedCategory !== "all" || effectiveTag !== "all" || favoritesOnly
                      ? "No entries match the current filter."
                      : isAdmin
                        ? 'Click "+ Log Recipe" to save your first kitchen note.'
                        : "Try switching tabs or clearing filters."}
                  </p>
                </div>
              ) : browseDisplay === "cards" ? (
                <div className="animate-fade-soft grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {filteredRecipes.map(renderCard)}
                </div>
              ) : (
                <div className="animate-fade-soft space-y-1.5">
                  {filteredRecipes.map((r, i) => renderIndexRow(r, i))}
                </div>
              )}
            </div>

            {/* Bottom OS Status Bar (unified with Cinema/Reading/Dining) */}
            <footer className="flex shrink-0 items-center justify-between border-t border-white/50 bg-white/18 px-4 py-2 font-mono text-[10px] font-light text-sky-900/60 sm:px-5">
              <span>
                {browseDisplay === "cards" ? "Cards View" : "Index View"} · {filteredRecipes.length}{" "}
                {filteredRecipes.length === 1 ? "recipe" : "recipes"} (select to open checklist &amp; steps)
              </span>
              <span>{isAdmin ? "OWNER MODE · EDIT ENABLED" : "READ-ONLY KITCHEN"}</span>
            </footer>
          </div>
        )}

        {/* === VIEW 2: OPEN 2-COLUMN KITCHEN NOTEBOOK DETAIL === */}
        {viewMode.kind === "detail" && activeDetailRecipe && (
          <div className="animate-fade-soft flex min-h-0 flex-1 flex-col">
            {/* Unified Detail Sub-Bar */}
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

              {/* Right Action Bar (Source + Admin controls) */}
              <div className="flex flex-wrap items-center gap-1.5">
                {activeDetailRecipe.status === "cooked" && (
                  <div className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-200/90 bg-emerald-50/75 px-2.5 font-mono text-[10.5px] text-emerald-950">
                    <span>↻ ×{Math.max(1, activeDetailRecipe.cookedCount)}</span>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => archive.incrementCookedCount(activeDetailRecipe.id)}
                        className="ml-1 cursor-pointer rounded bg-white/90 px-1.5 py-0.5 text-[9.5px] font-medium text-emerald-800 hover:bg-white"
                      >
                        +1 Cooked
                      </button>
                    )}
                  </div>
                )}

                {isAdmin && activeDetailRecipe.status === "want" && (
                  <button
                    type="button"
                    onClick={() => {
                      archive.markAsCooked(activeDetailRecipe.id, getTodayIso());
                      setActiveStatus("cooked");
                    }}
                    className="aero-aqua-btn flex h-7 cursor-pointer items-center rounded-lg px-2.5 text-xs font-medium text-white"
                  >
                    <span className="relative z-10">Mark as Cooked ✓</span>
                  </button>
                )}

                {(() => {
                  const safeHref = getSafeSourceHref(activeDetailRecipe.sourceUrl);
                  if (!safeHref) return null;
                  return (
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/80 bg-white/55 px-2.5 font-mono text-[10px] text-sky-900 hover:bg-white"
                    >
                      Source ↗
                    </a>
                  );
                })()}

                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => archive.toggleFavorite(activeDetailRecipe.id)}
                      aria-label="Toggle favorite"
                      className={`flex h-7 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-all ${
                        activeDetailRecipe.isFavorite
                          ? "border-emerald-300/90 bg-emerald-100/75 text-emerald-950"
                          : "border-white/70 bg-white/38 text-sky-900/75 hover:bg-white/65"
                      }`}
                    >
                      <span>★</span>
                      <span className="hidden sm:inline">Favorite</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(activeDetailRecipe)}
                      className="h-7 cursor-pointer rounded-lg border border-white/75 bg-white/45 px-2.5 font-mono text-[10px] text-sky-950 hover:bg-white/80"
                    >
                      Edit
                    </button>
                    {confirmDeleteId === activeDetailRecipe.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          archive.deleteRecipe(activeDetailRecipe.id);
                          setConfirmDeleteId(null);
                          setViewMode({ kind: "browse" });
                        }}
                        className="h-7 cursor-pointer rounded-lg border border-rose-300 bg-rose-500/90 px-2.5 font-mono text-[10px] font-medium text-white"
                      >
                        Confirm?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(activeDetailRecipe.id)}
                        className="h-7 cursor-pointer rounded-lg border border-white/70 bg-white/38 px-2.5 font-mono text-[10px] text-rose-700 hover:bg-rose-50"
                      >
                        Delete
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
              <div className="space-y-5">
                {/* Title + Meta */}
                <div className="border-b border-white/60 pb-4">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-light text-sky-900/65">
                    <span className="rounded-md border border-white/80 bg-white/55 px-2 py-0.5 uppercase">
                      {RECIPE_CATEGORY_LABELS[activeDetailRecipe.category]}
                    </span>
                    <span className="rounded-md border border-white/80 bg-white/40 px-2 py-0.5">
                      {activeDetailRecipe.status === "cooked" ? "My Kitchen" : "Want to Cook"}
                    </span>
                    {activeDetailRecipe.prepMinutes !== null && (
                      <span>{formatPrepMinutes(activeDetailRecipe.prepMinutes)}</span>
                    )}
                    {activeDetailRecipe.servings && (
                      <>
                        <span>·</span>
                        <span>{activeDetailRecipe.servings}</span>
                      </>
                    )}
                    <span>·</span>
                    <span>{formatRecipeDate(activeDetailRecipe.date)}</span>
                  </div>

                  <h3 className="mt-2 font-display text-2xl leading-snug font-normal text-sky-950 sm:text-3xl">
                    {activeDetailRecipe.title}
                  </h3>
                </div>

                {/* 2-Column Cooking Notebook Spread */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* LEFT COLUMN: Optional Photo + Interactive Ingredient Checklist */}
                  <div className="space-y-4 lg:col-span-5">
                    {(() => {
                      const safePhoto =
                        activeDetailRecipe.photoUrl &&
                        !brokenPhotoUrls.has(activeDetailRecipe.photoUrl)
                          ? getSafeImageSrc(activeDetailRecipe.photoUrl)
                          : null;
                      if (!safePhoto) return null;
                      return (
                        <div className="flex max-h-[260px] items-center justify-center overflow-hidden rounded-2xl border border-white/80 bg-white/45 p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={safePhoto}
                            alt={activeDetailRecipe.title}
                            onError={() =>
                              setBrokenPhotoUrls((prev) =>
                                new Set(prev).add(activeDetailRecipe.photoUrl ?? ""),
                              )
                            }
                            className="max-h-[236px] w-auto object-contain"
                          />
                        </div>
                      );
                    })()}

                    {/* Interactive Ingredient Checklist */}
                    <section className="rounded-2xl border border-white/80 bg-white/42 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.92)]">
                      <div className="flex items-center justify-between gap-2 border-b border-sky-900/10 pb-2">
                        <span className="font-mono text-[10.5px] font-light tracking-wider text-sky-900/75 uppercase">
                          Ingredients ({checkedIngredients.size}/{activeDetailRecipe.ingredients.length})
                        </span>
                        {checkedIngredients.size > 0 && (
                          <button
                            type="button"
                            onClick={() => setCheckedIngredients(new Set())}
                            className="cursor-pointer font-mono text-[10px] text-sky-700 underline underline-offset-2"
                          >
                            Reset
                          </button>
                        )}
                      </div>

                      {activeDetailRecipe.ingredients.length === 0 ? (
                        <p className="mt-3 text-xs font-light text-sky-900/55">
                          No ingredients listed yet.
                        </p>
                      ) : (
                        <ul className="mt-2.5 space-y-1.5">
                          {activeDetailRecipe.ingredients.map((item, idx) => {
                            const checked = checkedIngredients.has(idx);
                            return (
                              <li key={`${idx}-${item}`}>
                                <button
                                  type="button"
                                  onClick={() => toggleIngredientCheck(idx)}
                                  className="flex w-full cursor-pointer items-start gap-2.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-white/65"
                                >
                                  <span
                                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] transition-all ${
                                      checked
                                        ? "border-sky-400 bg-sky-100/90 text-sky-800"
                                        : "border-sky-900/25 bg-white/85 text-transparent"
                                    }`}
                                  >
                                    ✓
                                  </span>
                                  <span
                                    className={`text-xs leading-relaxed transition-all ${
                                      checked
                                        ? "font-light text-sky-900/45 line-through"
                                        : "font-normal text-sky-950"
                                    }`}
                                  >
                                    {item}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </section>
                  </div>

                  {/* RIGHT COLUMN: Numbered Steps + My Twist + Tags */}
                  <div className="space-y-4 lg:col-span-7">
                    <section className="rounded-2xl border border-white/80 bg-white/42 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.92)]">
                      <div className="flex items-center justify-between border-b border-sky-900/10 pb-2">
                        <span className="font-mono text-[10.5px] font-light tracking-wider text-sky-900/75 uppercase">
                          Steps · Tap to highlight while cooking
                        </span>
                        <span className="font-mono text-[10px] font-light text-sky-900/50">
                          {activeDetailRecipe.steps.length} steps
                        </span>
                      </div>

                      {activeDetailRecipe.steps.length === 0 ? (
                        <p className="mt-3 text-xs font-light text-sky-900/55">
                          No steps written yet.
                        </p>
                      ) : (
                        <ol className="mt-3 space-y-2">
                          {activeDetailRecipe.steps.map((step, idx) => {
                            const isCurrent = activeStepIdx === idx;
                            return (
                              <li key={`${idx}-${step.slice(0, 12)}`}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveStepIdx((prev) => (prev === idx ? null : idx))
                                  }
                                  className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
                                    isCurrent
                                      ? "border-sky-300/90 bg-gradient-to-r from-white/95 to-sky-50/85 shadow-xs"
                                      : "border-transparent bg-white/35 hover:border-white/80 hover:bg-white/65"
                                  }`}
                                >
                                  <span
                                    className={`w-6 shrink-0 font-display text-lg leading-none ${
                                      isCurrent ? "text-sky-700" : "text-sky-900/35"
                                    }`}
                                  >
                                    {String(idx + 1).padStart(2, "0")}
                                  </span>
                                  <span className="text-[12.5px] leading-relaxed font-light text-sky-950">
                                    {step}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </section>

                    {activeDetailRecipe.twist && (
                      <section className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-white/75 via-emerald-50/55 to-sky-50/60 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                        <p className="font-mono text-[10px] font-light tracking-wider text-emerald-900/80 uppercase">
                          My Twist · Kitchen Note
                        </p>
                        <p className="mt-1.5 text-[12.5px] leading-relaxed font-light text-sky-950">
                          {activeDetailRecipe.twist}
                        </p>
                      </section>
                    )}

                    {activeDetailRecipe.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {activeDetailRecipe.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md border border-white/75 bg-white/48 px-2 py-0.5 font-mono text-[10px] font-light text-sky-900/75"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Detail Bottom OS Status Bar */}
            <footer className="flex shrink-0 items-center justify-between border-t border-white/50 bg-white/18 px-4 py-2 font-mono text-[10px] font-light text-sky-900/60 sm:px-5">
              <span>
                Recipe Detail · {checkedIngredients.size}/{activeDetailRecipe.ingredients.length}{" "}
                ingredients checked (session only)
              </span>
              <span>{isAdmin ? "OWNER MODE · EDIT ENABLED" : "READ-ONLY KITCHEN"}</span>
            </footer>
          </div>
        )}

        {/* === VIEW 3: COMPOSE / EDIT FORM (Admin Only, Paste-Friendly) === */}
        {viewMode.kind === "form" && isAdmin && (
          <div className="animate-fade-soft flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 items-center justify-between border-b border-white/50 bg-white/14 px-4 py-2.5 sm:px-5">
              <button
                type="button"
                onClick={() => setViewMode({ kind: "browse" })}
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
                <span>Cancel</span>
              </button>
              <span className="font-mono text-[10px] font-light tracking-wider text-sky-900/60 uppercase">
                {viewMode.editingId ? "Edit Recipe Card" : "New Recipe Card"}
              </span>
            </div>

            <form
              onSubmit={handleSaveForm}
              className="aero-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5"
            >
              <div className="mx-auto max-w-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-light tracking-wider text-sky-900/60 uppercase">
                    Status
                  </span>
                  <div className="inline-flex rounded-[10px] border border-white/70 bg-white/25 p-1">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          status: "cooked",
                          cookedCount: Math.max(1, p.cookedCount),
                        }))
                      }
                      className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                        draft.status === "cooked"
                          ? "bg-white/85 text-sky-950 shadow-xs"
                          : "text-sky-900/65"
                      }`}
                    >
                      My Kitchen
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, status: "want", cookedCount: 0 }))}
                      className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                        draft.status === "want"
                          ? "bg-white/85 text-sky-950 shadow-xs"
                          : "text-sky-900/65"
                      }`}
                    >
                      Want to Cook
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="recipe-title"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Dish Title *
                    </label>
                    <input
                      id="recipe-title"
                      type="text"
                      required
                      value={draft.title}
                      onChange={(e) => {
                        setFormError(null);
                        setDraft((p) => ({ ...p, title: e.target.value }));
                      }}
                      placeholder="e.g. Iced Sparkling Matcha Tonic"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/40 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/70 sm:text-xs"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="recipe-category"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Type
                    </label>
                    <select
                      id="recipe-category"
                      value={draft.category}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, category: e.target.value as RecipeCategory }))
                      }
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/40 px-3 text-xs font-light text-sky-950 outline-none focus:border-sky-400 focus:bg-white/70"
                    >
                      {RECIPE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {RECIPE_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="recipe-prep"
                        className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                      >
                        Prep (min)
                      </label>
                      <input
                        id="recipe-prep"
                        type="number"
                        min={1}
                        max={1440}
                        value={draft.prepMinutes}
                        onChange={(e) => setDraft((p) => ({ ...p, prepMinutes: e.target.value }))}
                        placeholder="15"
                        className="h-9 w-full rounded-lg border border-white/75 bg-white/40 px-3 text-xs font-light text-sky-950 outline-none focus:border-sky-400 focus:bg-white/70"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="recipe-servings"
                        className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                      >
                        Servings
                      </label>
                      <input
                        id="recipe-servings"
                        type="text"
                        value={draft.servings}
                        onChange={(e) => setDraft((p) => ({ ...p, servings: e.target.value }))}
                        placeholder="1 serving"
                        className="h-9 w-full rounded-lg border border-white/75 bg-white/40 px-3 text-xs font-light text-sky-950 outline-none focus:border-sky-400 focus:bg-white/70"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="recipe-ingredients"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Ingredients (1 item per line)
                    </label>
                    <textarea
                      id="recipe-ingredients"
                      rows={6}
                      value={draft.ingredientsText}
                      onChange={(e) => setDraft((p) => ({ ...p, ingredientsText: e.target.value }))}
                      placeholder={"Eggs 2\nMilk 100ml\nPinch of sea salt"}
                      className="aero-scroll w-full resize-y rounded-[12px] border border-white/75 bg-white/40 p-3 text-[15px] leading-relaxed font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/70 sm:text-xs"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="recipe-steps"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Steps (1 step per line)
                    </label>
                    <textarea
                      id="recipe-steps"
                      rows={6}
                      value={draft.stepsText}
                      onChange={(e) => setDraft((p) => ({ ...p, stepsText: e.target.value }))}
                      placeholder={"Whisk eggs and milk gently.\nCook over low heat until soft."}
                      className="aero-scroll w-full resize-y rounded-[12px] border border-white/75 bg-white/40 p-3 text-[15px] leading-relaxed font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/70 sm:text-xs"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="recipe-twist"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      My Twist (Optional personal tip)
                    </label>
                    <input
                      id="recipe-twist"
                      type="text"
                      value={draft.twist}
                      onChange={(e) => setDraft((p) => ({ ...p, twist: e.target.value }))}
                      placeholder="e.g. Swap sugar for allulose, air-fry 180°C for 12 min"
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/40 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/70 sm:text-xs"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="recipe-source"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Source URL (Optional)
                    </label>
                    <input
                      id="recipe-source"
                      type="url"
                      value={draft.sourceUrl}
                      onChange={(e) => setDraft((p) => ({ ...p, sourceUrl: e.target.value }))}
                      placeholder="https://youtube.com/..."
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/40 px-3 text-xs font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/70"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="recipe-date"
                      className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase"
                    >
                      Date
                    </label>
                    <input
                      id="recipe-date"
                      type="date"
                      value={draft.date}
                      onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                      className="h-9 w-full rounded-lg border border-white/75 bg-white/40 px-3 text-xs font-light text-sky-950 outline-none focus:border-sky-400 focus:bg-white/70"
                    />
                  </div>

                  {/* Photo Upload or Safe URL */}
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-mono text-[10px] font-light tracking-wider text-sky-900/65 uppercase">
                      Finished Dish Photo (Optional · object-contain)
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-white/75 bg-white/45 px-3 font-mono text-[10.5px] text-sky-950 hover:bg-white/75">
                        {photoBusy ? "Processing..." : "Upload Photo"}
                        <input
                          type="file"
                          accept={ACCEPTED_IMAGE_INPUT}
                          onChange={handlePhotoUpload}
                          disabled={photoBusy}
                          className="sr-only"
                        />
                      </label>
                      <input
                        type="text"
                        value={draft.photoUrl}
                        onChange={(e) => {
                          setPhotoError(null);
                          setDraft((p) => ({ ...p, photoUrl: e.target.value }));
                        }}
                        placeholder={
                          draft.photoUrl.startsWith("data:")
                            ? "Uploaded photo ready (or paste an image URL to replace)"
                            : "Or paste photo image URL (https://...)"
                        }
                        aria-label="Photo image URL"
                        className="h-9 min-w-[200px] flex-1 rounded-lg border border-white/70 bg-white/35 px-3 text-[15px] font-light text-sky-950 placeholder:text-sky-900/40 outline-none focus:border-sky-400 focus:bg-white/65 sm:text-xs"
                      />
                      {draft.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, photoUrl: "" }))}
                          className="h-9 cursor-pointer rounded-lg border border-white/75 bg-white/45 px-2.5 font-mono text-[10px] text-rose-700"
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
                  <div className="sm:col-span-2">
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
                    <div className="mt-2 flex items-center gap-2">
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
                      {viewMode.editingId ? "Save Changes" : "Save Recipe"}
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
