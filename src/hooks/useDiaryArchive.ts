"use client";

import { useCallback, useState } from "react";
import {
  DIARY_KINDS,
  INITIAL_DIARY_ENTRIES,
  PRESET_DIARY_TAGS,
  type DiaryEntry,
  type DiaryKind,
  type DiaryMood,
  type DiaryVisibility,
} from "@/data/diary";
import { useCloudArchiveSync } from "@/hooks/useCloudArchiveSync";
import { generateRecordId, safeLocalStorageSet } from "@/lib/localStorageSafety";

const DIARY_STORAGE_KEY = "sugarfreehouse_diary_v1";
const CUSTOM_DIARY_TAGS_KEY = "sugarfreehouse_diary_custom_tags_v1";

const PRESET_SET = new Set<string>(PRESET_DIARY_TAGS);
const VALID_KINDS = new Set<DiaryKind>(DIARY_KINDS);
const VALID_MOODS = new Set<DiaryMood>(["calm", "lucid", "hazy", "cozy", "blue"]);

function loadInitialDiaryEntries(): DiaryEntry[] {
  if (typeof window === "undefined") return INITIAL_DIARY_ENTRIES;
  try {
    const raw = window.localStorage.getItem(DIARY_STORAGE_KEY);
    if (!raw) return INITIAL_DIARY_ENTRIES;
    const parsed = JSON.parse(raw) as Partial<DiaryEntry>[];
    if (!Array.isArray(parsed)) return INITIAL_DIARY_ENTRIES;

    return parsed.map((item, idx) => ({
      id: String(item.id ?? `diary-${idx}-${Date.now()}`),
      date: String(item.date ?? ""),
      title: String(item.title ?? "Untitled Night Note"),
      kind: VALID_KINDS.has(item.kind as DiaryKind) ? (item.kind as DiaryKind) : "diary",
      mood: VALID_MOODS.has(item.mood as DiaryMood) ? (item.mood as DiaryMood) : null,
      body: String(item.body ?? ""),
      photoUrl: typeof item.photoUrl === "string" && item.photoUrl ? item.photoUrl : undefined,
      tags: Array.isArray(item.tags)
        ? item.tags.map((t) => String(t).trim()).filter(Boolean)
        : [],
      visibility: (item.visibility === "public" ? "public" : "private") as DiaryVisibility,
      isFavorite: Boolean(item.isFavorite),
      createdAt:
        typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
          ? item.createdAt
          : Date.now() - idx * 1000,
    }));
  } catch {
    return INITIAL_DIARY_ENTRIES;
  }
}

function loadInitialCustomTags(entries: DiaryEntry[]): string[] {
  const set = new Set<string>();
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(CUSTOM_DIARY_TAGS_KEY);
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

export type DiaryDraftInput = Omit<DiaryEntry, "id" | "createdAt">;

export interface DiaryArchiveController {
  entries: DiaryEntry[];
  savedCustomTags: string[];
  addCustomTag: (raw: string) => string | null;
  addEntry: (draft: DiaryDraftInput) => DiaryEntry;
  updateEntry: (id: string, patch: Partial<DiaryDraftInput>) => void;
  deleteEntry: (id: string) => void;
  toggleFavorite: (id: string) => void;
  toggleVisibility: (id: string) => void;
}

/**
 * Local 2F Bed Night Notes (Diary & Dream Log) persisted to localStorage with quota rollback safety.
 * Migrates directly to Supabase `night_notes` (private-by-default RLS) in Stage 4a.
 */
export function useDiaryArchive(): DiaryArchiveController {
  const [entries, setEntries] = useState<DiaryEntry[]>(() => loadInitialDiaryEntries());
  const [savedCustomTags, setSavedCustomTags] = useState<string[]>(() =>
    loadInitialCustomTags(entries),
  );

  const persistCustomTags = useCallback((next: string[]): boolean => {
    return safeLocalStorageSet(CUSTOM_DIARY_TAGS_KEY, JSON.stringify(next));
  }, []);

  const handleCloudHydrate = useCallback((cloudItems: DiaryEntry[], cloudTags: string[]) => {
    setEntries(cloudItems);
    setSavedCustomTags(cloudTags);
  }, []);

  const handleCloudItemSynced = useCallback((saved: DiaryEntry) => {
    setEntries((prev) => prev.map((e) => (e.id === saved.id ? saved : e)));
  }, []);

  const { cloudEnabled, syncUpsert, syncDelete, syncAddTag } = useCloudArchiveSync<DiaryEntry>(
    "diary",
    handleCloudHydrate,
    handleCloudItemSynced,
  );

  const addCustomTag = useCallback(
    (raw: string): string | null => {
      const clean = raw.trim().toLowerCase().replace(/^#+/, "");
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
    (draft: DiaryDraftInput): DiaryEntry => {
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

      const entry: DiaryEntry = {
        ...draft,
        id: generateRecordId(),
        createdAt: Date.now(),
      };
      setEntries((prev) => {
        const next = [entry, ...prev];
        return cloudEnabled || safeLocalStorageSet(DIARY_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncUpsert(entry);
      return entry;
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const updateEntry = useCallback(
    (id: string, patch: Partial<DiaryDraftInput>) => {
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
        return cloudEnabled || safeLocalStorageSet(DIARY_STORAGE_KEY, JSON.stringify(next))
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
        return cloudEnabled || safeLocalStorageSet(DIARY_STORAGE_KEY, JSON.stringify(next))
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
        return cloudEnabled || safeLocalStorageSet(DIARY_STORAGE_KEY, JSON.stringify(next))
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
            ? { ...e, visibility: (e.visibility === "public" ? "private" : "public") as DiaryVisibility }
            : e,
        );
        const updated = next.find((e) => e.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(DIARY_STORAGE_KEY, JSON.stringify(next))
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
