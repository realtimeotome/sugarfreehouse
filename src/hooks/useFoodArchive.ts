"use client";

import { useCallback, useState } from "react";
import {
  FOOD_CATEGORIES,
  INITIAL_FOODS,
  PRESET_FOOD_TAGS,
  type FoodCategory,
  type FoodEntry,
  type FoodStatus,
} from "@/data/foods";
import { useCloudArchiveSync } from "@/hooks/useCloudArchiveSync";
import { generateRecordId, safeLocalStorageSet } from "@/lib/localStorageSafety";

const FOODS_STORAGE_KEY = "sugarfreehouse_foods_v1";
const CUSTOM_FOOD_TAGS_STORAGE_KEY = "sugarfreehouse_food_custom_tags_v1";

const PRESET_SET = new Set<string>(PRESET_FOOD_TAGS);
const VALID_CATEGORIES = new Set<FoodCategory>(FOOD_CATEGORIES);

function loadInitialFoods(): FoodEntry[] {
  if (typeof window === "undefined") return INITIAL_FOODS;
  try {
    const raw = window.localStorage.getItem(FOODS_STORAGE_KEY);
    if (!raw) return INITIAL_FOODS;
    const parsed = JSON.parse(raw) as Partial<FoodEntry>[];
    if (!Array.isArray(parsed)) return INITIAL_FOODS;

    return parsed.map((item, idx) => {
      const status: FoodStatus = item.status === "want" ? "want" : "visited";
      const category: FoodCategory = VALID_CATEGORIES.has(item.category as FoodCategory)
        ? (item.category as FoodCategory)
        : "cafe";

      return {
        id: String(item.id ?? `food-${idx}-${Date.now()}`),
        status,
        title: String(item.title ?? "Untitled"),
        place: String(item.place ?? ""),
        location: String(item.location ?? ""),
        category,
        year:
          typeof item.year === "number" && Number.isFinite(item.year)
            ? item.year
            : Number.parseInt(String(item.date ?? "").slice(0, 4), 10) ||
              new Date().getFullYear(),
        date: String(item.date ?? ""),
        rating:
          typeof item.rating === "number" && Number.isFinite(item.rating)
            ? Math.min(5, Math.max(0.5, item.rating))
            : null,
        mapUrl: typeof item.mapUrl === "string" && item.mapUrl ? item.mapUrl : undefined,
        photoUrl: typeof item.photoUrl === "string" && item.photoUrl ? item.photoUrl : undefined,
        note: String(item.note ?? ""),
        tags: Array.isArray(item.tags)
          ? item.tags.map((t) => String(t).trim()).filter(Boolean)
          : [],
        visitCount:
          typeof item.visitCount === "number" && Number.isFinite(item.visitCount)
            ? Math.max(0, Math.floor(item.visitCount))
            : status === "visited"
              ? 1
              : 0,
        isFavorite: Boolean(item.isFavorite),
        createdAt:
          typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
            ? item.createdAt
            : Date.now() - idx * 1000,
      };
    });
  } catch {
    return INITIAL_FOODS;
  }
}

function loadInitialCustomTags(initialFoods: FoodEntry[]): string[] {
  const collected = new Set<string>();

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(CUSTOM_FOOD_TAGS_STORAGE_KEY);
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

  for (const f of initialFoods) {
    for (const t of f.tags) {
      const clean = t.trim().toLowerCase();
      if (clean && !PRESET_SET.has(clean)) collected.add(clean);
    }
  }

  return Array.from(collected);
}

export type FoodDraftInput = Omit<FoodEntry, "id" | "createdAt">;

export interface FoodArchiveController {
  foods: FoodEntry[];
  savedCustomTags: string[];
  addCustomTag: (rawTag: string) => string | null;
  removeSavedCustomTag: (tag: string) => void;
  addFood: (draft: FoodDraftInput) => FoodEntry;
  updateFood: (id: string, patch: Partial<FoodDraftInput>) => void;
  deleteFood: (id: string) => void;
  toggleFavorite: (id: string) => void;
  incrementVisitCount: (id: string) => void;
  markAsVisited: (id: string, rating: number | null, visitedDate: string) => void;
}

/**
 * Local Food & Cafe Archive state persisted to localStorage (including permanent custom tags).
 * Ready to swap directly to Supabase `foods` & `food_tags` tables in Stage 4.
 */
export function useFoodArchive(): FoodArchiveController {
  const [foods, setFoods] = useState<FoodEntry[]>(() => loadInitialFoods());
  const [savedCustomTags, setSavedCustomTags] = useState<string[]>(() =>
    loadInitialCustomTags(foods),
  );

  const persistCustomTags = useCallback((nextTags: string[]): boolean => {
    return safeLocalStorageSet(CUSTOM_FOOD_TAGS_STORAGE_KEY, JSON.stringify(nextTags));
  }, []);

  const handleCloudHydrate = useCallback((cloudItems: FoodEntry[], cloudTags: string[]) => {
    setFoods(cloudItems);
    setSavedCustomTags((prev) => Array.from(new Set([...prev, ...cloudTags])));
  }, []);

  const { cloudEnabled, syncUpsert, syncDelete, syncAddTag } = useCloudArchiveSync<FoodEntry>(
    "foods",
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

  const addFood = useCallback(
    (draft: FoodDraftInput): FoodEntry => {
      const newCustoms = draft.tags
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t && !PRESET_SET.has(t));
      if (newCustoms.length > 0) {
        setSavedCustomTags((prev) => {
          const merged = Array.from(new Set([...prev, ...newCustoms]));
          if (merged.length !== prev.length) persistCustomTags(merged);
          return merged;
        });
      }

      const entry: FoodEntry = {
        ...draft,
        id: generateRecordId(),
        createdAt: Date.now(),
      };
      setFoods((prev) => {
        const next = [entry, ...prev];
        return cloudEnabled || safeLocalStorageSet(FOODS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncUpsert(entry);
      return entry;
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const updateFood = useCallback(
    (id: string, patch: Partial<FoodDraftInput>) => {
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

      setFoods((prev) => {
        const next = prev.map((f) => (f.id === id ? { ...f, ...patch } : f));
        const updated = next.find((f) => f.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(FOODS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const deleteFood = useCallback(
    (id: string) => {
      setFoods((prev) => {
        const next = prev.filter((f) => f.id !== id);
        return cloudEnabled || safeLocalStorageSet(FOODS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncDelete(id);
    },
    [cloudEnabled, syncDelete],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      setFoods((prev) => {
        const next = prev.map((f) => (f.id === id ? { ...f, isFavorite: !f.isFavorite } : f));
        const updated = next.find((f) => f.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(FOODS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const incrementVisitCount = useCallback(
    (id: string) => {
      setFoods((prev) => {
        const next = prev.map((f) =>
          f.id === id ? { ...f, visitCount: Math.max(1, f.visitCount) + 1 } : f,
        );
        const updated = next.find((f) => f.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(FOODS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const markAsVisited = useCallback(
    (id: string, rating: number | null, visitedDate: string) => {
      const parsedYear = Number.parseInt(visitedDate.slice(0, 4), 10) || new Date().getFullYear();
      setFoods((prev) => {
        const next = prev.map((f) =>
          f.id === id
            ? {
                ...f,
                status: "visited" as const,
                rating: rating ?? f.rating ?? 4.0,
                date: visitedDate,
                year: parsedYear,
                visitCount: Math.max(1, f.visitCount),
              }
            : f,
        );
        const updated = next.find((f) => f.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(FOODS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  return {
    foods,
    savedCustomTags,
    addCustomTag,
    removeSavedCustomTag,
    addFood,
    updateFood,
    deleteFood,
    toggleFavorite,
    incrementVisitCount,
    markAsVisited,
  };
}
