"use client";

import { useCallback, useState } from "react";
import {
  BEAUTY_CATEGORIES,
  INITIAL_BEAUTY_ITEMS,
  PRESET_BEAUTY_TAGS,
  type BeautyCategory,
  type BeautyEntry,
  type BeautyStatus,
  type RepurchaseVerdict,
} from "@/data/beauty";
import { useCloudArchiveSync } from "@/hooks/useCloudArchiveSync";
import { generateRecordId, safeLocalStorageSet } from "@/lib/localStorageSafety";

const BEAUTY_STORAGE_KEY = "sugarfreehouse_beauty_v1";
const CUSTOM_BEAUTY_TAGS_STORAGE_KEY = "sugarfreehouse_beauty_custom_tags_v1";

const PRESET_SET = new Set<string>(PRESET_BEAUTY_TAGS);
const VALID_CATEGORIES = new Set<BeautyCategory>(BEAUTY_CATEGORIES);
const VALID_STATUSES = new Set<BeautyStatus>(["shelf", "empties", "wishlist"]);
const VALID_REPURCHASE = new Set<RepurchaseVerdict>(["yes", "maybe", "no"]);

function loadInitialBeautyItems(): BeautyEntry[] {
  if (typeof window === "undefined") return INITIAL_BEAUTY_ITEMS;
  try {
    const raw = window.localStorage.getItem(BEAUTY_STORAGE_KEY);
    if (!raw) return INITIAL_BEAUTY_ITEMS;
    const parsed = JSON.parse(raw) as Partial<BeautyEntry>[];
    if (!Array.isArray(parsed)) return INITIAL_BEAUTY_ITEMS;

    return parsed.map((item, idx) => {
      const status: BeautyStatus = VALID_STATUSES.has(item.status as BeautyStatus)
        ? (item.status as BeautyStatus)
        : "shelf";
      const category: BeautyCategory = VALID_CATEGORIES.has(item.category as BeautyCategory)
        ? (item.category as BeautyCategory)
        : "etc";
      const repurchase: RepurchaseVerdict | null = VALID_REPURCHASE.has(
        item.repurchase as RepurchaseVerdict,
      )
        ? (item.repurchase as RepurchaseVerdict)
        : null;

      return {
        id: String(item.id ?? `beauty-${idx}-${Date.now()}`),
        status,
        name: String(item.name ?? "Untitled Item"),
        brand: String(item.brand ?? ""),
        category,
        scent: String(item.scent ?? ""),
        repurchase: status === "wishlist" ? null : repurchase,
        rating:
          typeof item.rating === "number" && Number.isFinite(item.rating)
            ? Math.min(5, Math.max(0.5, Math.round(item.rating * 2) / 2))
            : null,
        note: String(item.note ?? ""),
        sourceUrl: typeof item.sourceUrl === "string" && item.sourceUrl ? item.sourceUrl : undefined,
        photoUrl: typeof item.photoUrl === "string" && item.photoUrl ? item.photoUrl : undefined,
        tags: Array.isArray(item.tags)
          ? item.tags.map((t) => String(t).trim()).filter(Boolean)
          : [],
        bottlesCount:
          typeof item.bottlesCount === "number" && Number.isFinite(item.bottlesCount)
            ? Math.max(0, Math.floor(item.bottlesCount))
            : status === "wishlist"
              ? 0
              : 1,
        date: String(item.date ?? ""),
        isFavorite: Boolean(item.isFavorite),
        createdAt:
          typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
            ? item.createdAt
            : Date.now() - idx * 1000,
      };
    });
  } catch {
    return INITIAL_BEAUTY_ITEMS;
  }
}

function loadInitialCustomTags(initialItems: BeautyEntry[]): string[] {
  const collected = new Set<string>();

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(CUSTOM_BEAUTY_TAGS_STORAGE_KEY);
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

  for (const item of initialItems) {
    for (const t of item.tags) {
      const clean = t.trim().toLowerCase();
      if (clean && !PRESET_SET.has(clean)) collected.add(clean);
    }
  }

  return Array.from(collected);
}

export type BeautyDraftInput = Omit<BeautyEntry, "id" | "createdAt">;

export interface BeautyArchiveController {
  items: BeautyEntry[];
  savedCustomTags: string[];
  addCustomTag: (rawTag: string) => string | null;
  removeSavedCustomTag: (tag: string) => void;
  addItem: (draft: BeautyDraftInput) => BeautyEntry;
  updateItem: (id: string, patch: Partial<BeautyDraftInput>) => void;
  deleteItem: (id: string) => void;
  toggleFavorite: (id: string) => void;
  incrementBottlesCount: (id: string) => void;
  moveStatus: (id: string, nextStatus: BeautyStatus, actionDate: string) => void;
}

/**
 * Local Beauty & Scent Archive persisted to localStorage (including permanent custom tags).
 * Ready to swap directly to Supabase `beauty_items` & `beauty_tags` tables in Stage 4a.
 */
export function useBeautyArchive(): BeautyArchiveController {
  const [items, setItems] = useState<BeautyEntry[]>(() => loadInitialBeautyItems());
  const [savedCustomTags, setSavedCustomTags] = useState<string[]>(() =>
    loadInitialCustomTags(items),
  );

  const persistCustomTags = useCallback((nextTags: string[]): boolean => {
    return safeLocalStorageSet(CUSTOM_BEAUTY_TAGS_STORAGE_KEY, JSON.stringify(nextTags));
  }, []);

  const handleCloudHydrate = useCallback((cloudItems: BeautyEntry[], cloudTags: string[]) => {
    setItems(cloudItems);
    setSavedCustomTags((prev) => Array.from(new Set([...prev, ...cloudTags])));
  }, []);

  const { cloudEnabled, syncUpsert, syncDelete, syncAddTag } = useCloudArchiveSync<BeautyEntry>(
    "beauty",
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

  const addItem = useCallback(
    (draft: BeautyDraftInput): BeautyEntry => {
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

      const entry: BeautyEntry = {
        ...draft,
        id: generateRecordId(),
        createdAt: Date.now(),
      };
      setItems((prev) => {
        const next = [entry, ...prev];
        return cloudEnabled || safeLocalStorageSet(BEAUTY_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncUpsert(entry);
      return entry;
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<BeautyDraftInput>) => {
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

      setItems((prev) => {
        const next = prev.map((it) => (it.id === id ? { ...it, ...patch } : it));
        const updated = next.find((it) => it.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(BEAUTY_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const deleteItem = useCallback(
    (id: string) => {
      setItems((prev) => {
        const next = prev.filter((it) => it.id !== id);
        return cloudEnabled || safeLocalStorageSet(BEAUTY_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncDelete(id);
    },
    [cloudEnabled, syncDelete],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      setItems((prev) => {
        const next = prev.map((it) => (it.id === id ? { ...it, isFavorite: !it.isFavorite } : it));
        const updated = next.find((it) => it.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(BEAUTY_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const incrementBottlesCount = useCallback(
    (id: string) => {
      setItems((prev) => {
        const next = prev.map((it) =>
          it.id === id ? { ...it, bottlesCount: Math.max(1, it.bottlesCount) + 1 } : it,
        );
        const updated = next.find((it) => it.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(BEAUTY_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const moveStatus = useCallback(
    (id: string, nextStatus: BeautyStatus, actionDate: string) => {
      setItems((prev) => {
        const next = prev.map((it) =>
          it.id === id
            ? {
                ...it,
                status: nextStatus,
                date: actionDate,
                bottlesCount: nextStatus === "wishlist" ? 0 : Math.max(1, it.bottlesCount),
              }
            : it,
        );
        const updated = next.find((it) => it.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(BEAUTY_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  return {
    items,
    savedCustomTags,
    addCustomTag,
    removeSavedCustomTag,
    addItem,
    updateItem,
    deleteItem,
    toggleFavorite,
    incrementBottlesCount,
    moveStatus,
  };
}
