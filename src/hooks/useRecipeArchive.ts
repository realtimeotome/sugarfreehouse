"use client";

import { useCallback, useState } from "react";
import {
  INITIAL_RECIPES,
  PRESET_RECIPE_TAGS,
  RECIPE_CATEGORIES,
  type RecipeCategory,
  type RecipeEntry,
  type RecipeStatus,
} from "@/data/recipes";
import { useCloudArchiveSync } from "@/hooks/useCloudArchiveSync";
import { generateRecordId, safeLocalStorageSet } from "@/lib/localStorageSafety";

const RECIPES_STORAGE_KEY = "sugarfreehouse_recipes_v1";
const CUSTOM_RECIPE_TAGS_STORAGE_KEY = "sugarfreehouse_recipe_custom_tags_v1";

const PRESET_SET = new Set<string>(PRESET_RECIPE_TAGS);
const VALID_CATEGORIES = new Set<RecipeCategory>(RECIPE_CATEGORIES);

function loadInitialRecipes(): RecipeEntry[] {
  if (typeof window === "undefined") return INITIAL_RECIPES;
  try {
    const raw = window.localStorage.getItem(RECIPES_STORAGE_KEY);
    if (!raw) return INITIAL_RECIPES;
    const parsed = JSON.parse(raw) as Partial<RecipeEntry>[];
    if (!Array.isArray(parsed)) return INITIAL_RECIPES;

    return parsed.map((item, idx) => {
      const status: RecipeStatus = item.status === "want" ? "want" : "cooked";
      const category: RecipeCategory = VALID_CATEGORIES.has(item.category as RecipeCategory)
        ? (item.category as RecipeCategory)
        : "meal";

      return {
        id: String(item.id ?? `recipe-${idx}-${Date.now()}`),
        status,
        title: String(item.title ?? "Untitled Recipe"),
        category,
        prepMinutes:
          typeof item.prepMinutes === "number" && Number.isFinite(item.prepMinutes) && item.prepMinutes > 0
            ? Math.min(1440, Math.round(item.prepMinutes))
            : null,
        servings: String(item.servings ?? ""),
        ingredients: Array.isArray(item.ingredients)
          ? item.ingredients.map((line) => String(line).trim()).filter(Boolean)
          : [],
        steps: Array.isArray(item.steps)
          ? item.steps.map((line) => String(line).trim()).filter(Boolean)
          : [],
        twist: String(item.twist ?? ""),
        sourceUrl: typeof item.sourceUrl === "string" && item.sourceUrl ? item.sourceUrl : undefined,
        photoUrl: typeof item.photoUrl === "string" && item.photoUrl ? item.photoUrl : undefined,
        tags: Array.isArray(item.tags)
          ? item.tags.map((t) => String(t).trim()).filter(Boolean)
          : [],
        cookedCount:
          typeof item.cookedCount === "number" && Number.isFinite(item.cookedCount)
            ? Math.max(0, Math.floor(item.cookedCount))
            : status === "cooked"
              ? 1
              : 0,
        date: String(item.date ?? ""),
        isFavorite: Boolean(item.isFavorite),
        createdAt:
          typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
            ? item.createdAt
            : Date.now() - idx * 1000,
      };
    });
  } catch {
    return INITIAL_RECIPES;
  }
}

function loadInitialCustomTags(initialRecipes: RecipeEntry[]): string[] {
  const collected = new Set<string>();

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(CUSTOM_RECIPE_TAGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          for (const t of parsed) {
            const clean = String(t).trim().toLowerCase();
            if (clean && !PRESET_SET.has(clean)) collected.add(clean);
          }
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  for (const r of initialRecipes) {
    for (const t of r.tags) {
      const clean = t.trim().toLowerCase();
      if (clean && !PRESET_SET.has(clean)) collected.add(clean);
    }
  }

  return Array.from(collected);
}

export type RecipeDraftInput = Omit<RecipeEntry, "id" | "createdAt">;

export interface RecipeArchiveController {
  recipes: RecipeEntry[];
  savedCustomTags: string[];
  addCustomTag: (rawTag: string) => string | null;
  removeSavedCustomTag: (tag: string) => void;
  addRecipe: (draft: RecipeDraftInput) => RecipeEntry;
  updateRecipe: (id: string, patch: Partial<RecipeDraftInput>) => void;
  deleteRecipe: (id: string) => void;
  toggleFavorite: (id: string) => void;
  incrementCookedCount: (id: string) => void;
  markAsCooked: (id: string, cookedDate: string) => void;
}

/**
 * Local My Recipes Archive persisted to localStorage (including permanent custom tags).
 * Ready to swap directly to Supabase `recipes` & `recipe_tags` tables in Stage 4a.
 */
export function useRecipeArchive(): RecipeArchiveController {
  const [recipes, setRecipes] = useState<RecipeEntry[]>(() => loadInitialRecipes());
  const [savedCustomTags, setSavedCustomTags] = useState<string[]>(() =>
    loadInitialCustomTags(recipes),
  );

  const persistCustomTags = useCallback((nextTags: string[]): boolean => {
    return safeLocalStorageSet(CUSTOM_RECIPE_TAGS_STORAGE_KEY, JSON.stringify(nextTags));
  }, []);

  const handleCloudHydrate = useCallback((cloudItems: RecipeEntry[], cloudTags: string[]) => {
    setRecipes(cloudItems);
    setSavedCustomTags((prev) => Array.from(new Set([...prev, ...cloudTags])));
  }, []);

  const { cloudEnabled, syncUpsert, syncDelete, syncAddTag } = useCloudArchiveSync<RecipeEntry>(
    "recipes",
    handleCloudHydrate,
  );

  const addCustomTag = useCallback(
    (rawTag: string): string | null => {
      const clean = rawTag.trim().toLowerCase().replace(/^#+/, "");
      if (!clean) return null;

      if (!PRESET_SET.has(clean)) {
        setSavedCustomTags((prev) => {
          if (prev.includes(clean)) return prev;
          const next = [...prev, clean];
          return cloudEnabled || persistCustomTags(next) ? next : prev;
        });
        void syncAddTag(clean);
      }
      return clean;
    },
    [cloudEnabled, persistCustomTags, syncAddTag],
  );

  const removeSavedCustomTag = useCallback(
    (tag: string) => {
      setSavedCustomTags((prev) => {
        const next = prev.filter((t) => t !== tag);
        return persistCustomTags(next) ? next : prev;
      });
    },
    [persistCustomTags],
  );

  const addRecipe = useCallback(
    (draft: RecipeDraftInput): RecipeEntry => {
      const newCustoms = draft.tags
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t && !PRESET_SET.has(t));
      if (newCustoms.length > 0) {
        setSavedCustomTags((prev) => {
          const merged = Array.from(new Set([...prev, ...newCustoms]));
          if (merged.length !== prev.length) {
            return persistCustomTags(merged) ? merged : prev;
          }
          return merged;
        });
      }

      const entry: RecipeEntry = {
        ...draft,
        id: generateRecordId(),
        createdAt: Date.now(),
      };
      setRecipes((prev) => {
        const next = [entry, ...prev];
        return cloudEnabled || safeLocalStorageSet(RECIPES_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncUpsert(entry);
      return entry;
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const updateRecipe = useCallback(
    (id: string, patch: Partial<RecipeDraftInput>) => {
      if (patch.tags && patch.tags.length > 0) {
        const newCustoms = patch.tags
          .map((t) => t.trim().toLowerCase())
          .filter((t) => t && !PRESET_SET.has(t));
        if (newCustoms.length > 0) {
          setSavedCustomTags((prev) => {
            const merged = Array.from(new Set([...prev, ...newCustoms]));
            if (merged.length !== prev.length) {
              return cloudEnabled || persistCustomTags(merged) ? merged : prev;
            }
            return merged;
          });
        }
      }

      setRecipes((prev) => {
        const next = prev.map((r) => (r.id === id ? { ...r, ...patch } : r));
        const updated = next.find((r) => r.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(RECIPES_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const deleteRecipe = useCallback(
    (id: string) => {
      setRecipes((prev) => {
        const next = prev.filter((r) => r.id !== id);
        return cloudEnabled || safeLocalStorageSet(RECIPES_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncDelete(id);
    },
    [cloudEnabled, syncDelete],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      setRecipes((prev) => {
        const next = prev.map((r) => (r.id === id ? { ...r, isFavorite: !r.isFavorite } : r));
        const updated = next.find((r) => r.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(RECIPES_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const incrementCookedCount = useCallback(
    (id: string) => {
      setRecipes((prev) => {
        const next = prev.map((r) =>
          r.id === id ? { ...r, cookedCount: Math.max(1, r.cookedCount) + 1 } : r,
        );
        const updated = next.find((r) => r.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(RECIPES_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const markAsCooked = useCallback(
    (id: string, cookedDate: string) => {
      setRecipes((prev) => {
        const next = prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status: "cooked" as const,
                date: cookedDate,
                cookedCount: Math.max(1, r.cookedCount),
              }
            : r,
        );
        const updated = next.find((r) => r.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(RECIPES_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  return {
    recipes,
    savedCustomTags,
    addCustomTag,
    removeSavedCustomTag,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    toggleFavorite,
    incrementCookedCount,
    markAsCooked,
  };
}
