"use client";

import { useCallback, useState } from "react";
import {
  INITIAL_LOOKBOOK_ENTRIES,
  LOOKBOOK_SEASONS,
  PRESET_LOOKBOOK_TAGS,
  type LookbookEntry,
  type LookbookSeason,
  type LookbookVisibility,
} from "@/data/lookbook";
import { useCloudArchiveSync } from "@/hooks/useCloudArchiveSync";
import { generateRecordId, safeLocalStorageSet } from "@/lib/localStorageSafety";

const LOOKBOOK_STORAGE_KEY = "sugarfreehouse_lookbook_v1";
const CUSTOM_LOOKBOOK_TAGS_KEY = "sugarfreehouse_lookbook_custom_tags_v1";

const PRESET_SET = new Set<string>(PRESET_LOOKBOOK_TAGS);
const VALID_SEASONS = new Set<LookbookSeason>(LOOKBOOK_SEASONS);

function loadInitialLookbook(): LookbookEntry[] {
  if (typeof window === "undefined") return INITIAL_LOOKBOOK_ENTRIES;
  try {
    const raw = window.localStorage.getItem(LOOKBOOK_STORAGE_KEY);
    if (!raw) return INITIAL_LOOKBOOK_ENTRIES;
    const parsed = JSON.parse(raw) as Partial<LookbookEntry>[];
    if (!Array.isArray(parsed)) return INITIAL_LOOKBOOK_ENTRIES;

    return parsed.map((item, idx) => ({
      id: String(item.id ?? `look-${idx}-${Date.now()}`),
      title: String(item.title ?? "Untitled Look"),
      season: VALID_SEASONS.has(item.season as LookbookSeason)
        ? (item.season as LookbookSeason)
        : "spring",
      photoUrl: typeof item.photoUrl === "string" ? item.photoUrl : "",
      wearing: Array.isArray(item.wearing)
        ? item.wearing.map((line) => String(line).trim()).filter(Boolean)
        : [],
      note: String(item.note ?? ""),
      tags: Array.isArray(item.tags)
        ? item.tags.map((t) => String(t).trim()).filter(Boolean)
        : [],
      visibility: (item.visibility === "public" ? "public" : "private") as LookbookVisibility,
      date: String(item.date ?? ""),
      isFavorite: Boolean(item.isFavorite),
      createdAt:
        typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
          ? item.createdAt
          : Date.now() - idx * 1000,
    }));
  } catch {
    return INITIAL_LOOKBOOK_ENTRIES;
  }
}

function loadInitialCustomTags(entries: LookbookEntry[]): string[] {
  const set = new Set<string>();
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(CUSTOM_LOOKBOOK_TAGS_KEY);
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
  for (const e of entries) {
    for (const t of e.tags) {
      const clean = t.trim().toLowerCase();
      if (clean && !PRESET_SET.has(clean)) set.add(clean);
    }
  }
  return Array.from(set);
}

export type LookbookDraftInput = Omit<LookbookEntry, "id" | "createdAt">;

export interface LookbookArchiveController {
  entries: LookbookEntry[];
  savedCustomTags: string[];
  addCustomTag: (rawTag: string) => string | null;
  addEntry: (draft: LookbookDraftInput) => LookbookEntry;
  updateEntry: (id: string, patch: Partial<LookbookDraftInput>) => void;
  deleteEntry: (id: string) => void;
  toggleFavorite: (id: string) => void;
  toggleVisibility: (id: string) => void;
}

/**
 * Local 2F DressMirror Lookbook (OOTD & Styling Archive) persisted to localStorage with rollback safety.
 * Ready to migrate to Supabase `lookbook_entries` + R2 media in Stage 4a/4b.
 */
export function useLookbookArchive(): LookbookArchiveController {
  const [entries, setEntries] = useState<LookbookEntry[]>(() => loadInitialLookbook());
  const [savedCustomTags, setSavedCustomTags] = useState<string[]>(() =>
    loadInitialCustomTags(entries),
  );

  const persistCustomTags = useCallback((next: string[]): boolean => {
    return safeLocalStorageSet(CUSTOM_LOOKBOOK_TAGS_KEY, JSON.stringify(next));
  }, []);

  const handleCloudHydrate = useCallback((cloudItems: LookbookEntry[], cloudTags: string[]) => {
    setEntries(cloudItems);
    setSavedCustomTags(cloudTags);
  }, []);

  const handleCloudItemSynced = useCallback((saved: LookbookEntry) => {
    setEntries((prev) => prev.map((e) => (e.id === saved.id ? saved : e)));
  }, []);

  const { cloudEnabled, syncUpsert, syncDelete, syncAddTag } = useCloudArchiveSync<LookbookEntry>(
    "lookbook",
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

  const addEntry = useCallback(
    (draft: LookbookDraftInput): LookbookEntry => {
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

      const entry: LookbookEntry = {
        ...draft,
        id: generateRecordId(),
        createdAt: Date.now(),
      };
      setEntries((prev) => {
        const next = [entry, ...prev];
        return cloudEnabled || safeLocalStorageSet(LOOKBOOK_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncUpsert(entry);
      return entry;
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const updateEntry = useCallback(
    (id: string, patch: Partial<LookbookDraftInput>) => {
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
      setEntries((prev) => {
        const next = prev.map((e) => (e.id === id ? { ...e, ...patch } : e));
        const updated = next.find((e) => e.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(LOOKBOOK_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const deleteEntry = useCallback(
    (id: string) => {
      setEntries((prev) => {
        const next = prev.filter((e) => e.id !== id);
        return cloudEnabled || safeLocalStorageSet(LOOKBOOK_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncDelete(id);
    },
    [cloudEnabled, syncDelete],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      setEntries((prev) => {
        const next = prev.map((e) => (e.id === id ? { ...e, isFavorite: !e.isFavorite } : e));
        const updated = next.find((e) => e.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(LOOKBOOK_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const toggleVisibility = useCallback(
    (id: string) => {
      setEntries((prev) => {
        const next = prev.map((e) =>
          e.id === id
            ? { ...e, visibility: (e.visibility === "public" ? "private" : "public") as LookbookVisibility }
            : e,
        );
        const updated = next.find((e) => e.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(LOOKBOOK_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  return {
    entries,
    savedCustomTags,
    addCustomTag,
    addEntry,
    updateEntry,
    deleteEntry,
    toggleFavorite,
    toggleVisibility,
  };
}
