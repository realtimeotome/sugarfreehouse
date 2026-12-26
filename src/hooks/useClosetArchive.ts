"use client";

import { useCallback, useState } from "react";
import {
  CLOSET_CATEGORIES,
  INITIAL_CLOSET_ITEMS,
  PRESET_CLOSET_TAGS,
  type ClosetCategory,
  type ClosetItem,
  type ClosetStatus,
  type ClosetVisibility,
} from "@/data/closet";
import { useCloudArchiveSync } from "@/hooks/useCloudArchiveSync";
import { generateRecordId, safeLocalStorageSet } from "@/lib/localStorageSafety";

const CLOSET_STORAGE_KEY = "sugarfreehouse_closet_v1";
const CUSTOM_CLOSET_TAGS_KEY = "sugarfreehouse_closet_custom_tags_v1";

const PRESET_SET = new Set<string>(PRESET_CLOSET_TAGS);
const VALID_CATEGORIES = new Set<ClosetCategory>(CLOSET_CATEGORIES);

function loadInitialClosetItems(): ClosetItem[] {
  if (typeof window === "undefined") return INITIAL_CLOSET_ITEMS;
  try {
    const raw = window.localStorage.getItem(CLOSET_STORAGE_KEY);
    if (!raw) return INITIAL_CLOSET_ITEMS;
    const parsed = JSON.parse(raw) as Partial<ClosetItem>[];
    if (!Array.isArray(parsed)) return INITIAL_CLOSET_ITEMS;

    return parsed.map((item, idx) => ({
      id: String(item.id ?? `closet-${idx}-${Date.now()}`),
      status: (item.status === "owned" ? "owned" : "wishlist") as ClosetStatus,
      name: String(item.name ?? "Untitled Piece"),
      brand: String(item.brand ?? ""),
      category: VALID_CATEGORIES.has(item.category as ClosetCategory)
        ? (item.category as ClosetCategory)
        : "etc",
      price: String(item.price ?? ""),
      spec: String(item.spec ?? ""),
      note: String(item.note ?? ""),
      sourceUrl: typeof item.sourceUrl === "string" && item.sourceUrl ? item.sourceUrl : undefined,
      photoUrl: typeof item.photoUrl === "string" && item.photoUrl ? item.photoUrl : undefined,
      tags: Array.isArray(item.tags)
        ? item.tags.map((t) => String(t).trim()).filter(Boolean)
        : [],
      visibility: (item.visibility === "private" ? "private" : "public") as ClosetVisibility,
      date: String(item.date ?? ""),
      isFavorite: Boolean(item.isFavorite),
      createdAt:
        typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
          ? item.createdAt
          : Date.now() - idx * 1000,
    }));
  } catch {
    return INITIAL_CLOSET_ITEMS;
  }
}

function loadInitialCustomTags(items: ClosetItem[]): string[] {
  const set = new Set<string>();
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(CUSTOM_CLOSET_TAGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          for (const t of parsed) {
            const clean = String(t).trim().toLowerCase();
            if (clean && !PRESET_SET.has(clean)) set.add(clean);
          }
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }
  for (const it of items) {
    for (const t of it.tags) {
      const clean = t.trim().toLowerCase();
      if (clean && !PRESET_SET.has(clean)) set.add(clean);
    }
  }
  return Array.from(set);
}

export type ClosetDraftInput = Omit<ClosetItem, "id" | "createdAt">;

export interface ClosetArchiveController {
  items: ClosetItem[];
  savedCustomTags: string[];
  addCustomTag: (rawTag: string) => string | null;
  addItem: (draft: ClosetDraftInput) => ClosetItem;
  updateItem: (id: string, patch: Partial<ClosetDraftInput>) => void;
  deleteItem: (id: string) => void;
  toggleFavorite: (id: string) => void;
  toggleVisibility: (id: string) => void;
  moveStatus: (id: string, nextStatus: ClosetStatus, dateIso: string) => void;
}

/**
 * Local 2F Closet (Fashion Wardrobe & Wishlist) persisted to localStorage with rollback safety.
 * Ready to migrate to Supabase `closet_items` & `closet_tags` tables in Stage 4a.
 */
export function useClosetArchive(): ClosetArchiveController {
  const [items, setItems] = useState<ClosetItem[]>(() => loadInitialClosetItems());
  const [savedCustomTags, setSavedCustomTags] = useState<string[]>(() =>
    loadInitialCustomTags(items),
  );

  const persistCustomTags = useCallback((next: string[]): boolean => {
    return safeLocalStorageSet(CUSTOM_CLOSET_TAGS_KEY, JSON.stringify(next));
  }, []);

  const handleCloudHydrate = useCallback((cloudItems: ClosetItem[], cloudTags: string[]) => {
    setItems(cloudItems);
    setSavedCustomTags(cloudTags);
  }, []);

  const handleCloudItemSynced = useCallback((saved: ClosetItem) => {
    setItems((prev) => prev.map((i) => (i.id === saved.id ? saved : i)));
  }, []);

  const { cloudEnabled, syncUpsert, syncDelete, syncAddTag } = useCloudArchiveSync<ClosetItem>(
    "closet",
    handleCloudHydrate,
    handleCloudItemSynced,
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

  const addItem = useCallback(
    (draft: ClosetDraftInput): ClosetItem => {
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

      const entry: ClosetItem = {
        ...draft,
        id: generateRecordId(),
        createdAt: Date.now(),
      };
      setItems((prev) => {
        const next = [entry, ...prev];
        return cloudEnabled || safeLocalStorageSet(CLOSET_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncUpsert(entry);
      return entry;
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<ClosetDraftInput>) => {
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
        return cloudEnabled || safeLocalStorageSet(CLOSET_STORAGE_KEY, JSON.stringify(next))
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
        return cloudEnabled || safeLocalStorageSet(CLOSET_STORAGE_KEY, JSON.stringify(next))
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
        return cloudEnabled || safeLocalStorageSet(CLOSET_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const toggleVisibility = useCallback(
    (id: string) => {
      setItems((prev) => {
        const next = prev.map((it) =>
          it.id === id
            ? { ...it, visibility: (it.visibility === "public" ? "private" : "public") as ClosetVisibility }
            : it,
        );
        const updated = next.find((it) => it.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(CLOSET_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const moveStatus = useCallback(
    (id: string, nextStatus: ClosetStatus, dateIso: string) => {
      setItems((prev) => {
        const next = prev.map((it) =>
          it.id === id ? { ...it, status: nextStatus, date: dateIso } : it,
        );
        const updated = next.find((it) => it.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(CLOSET_STORAGE_KEY, JSON.stringify(next))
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
    addItem,
    updateItem,
    deleteItem,
    toggleFavorite,
    toggleVisibility,
    moveStatus,
  };
}
