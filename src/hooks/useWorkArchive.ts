"use client";

import { useCallback, useState } from "react";
import {
  INITIAL_WORKS,
  PRESET_WORK_TAGS,
  WORK_CATEGORIES,
  type WorkCategory,
  type WorkEntry,
  type WorkVisibility,
} from "@/data/works";
import { useCloudArchiveSync } from "@/hooks/useCloudArchiveSync";
import { generateRecordId, safeLocalStorageSet } from "@/lib/localStorageSafety";

const WORKS_STORAGE_KEY = "sugarfreehouse_works_v1";
const CUSTOM_WORK_TAGS_STORAGE_KEY = "sugarfreehouse_work_custom_tags_v1";

const PRESET_SET = new Set<string>(PRESET_WORK_TAGS);
const VALID_CATEGORIES = new Set<WorkCategory>(WORK_CATEGORIES);

function loadInitialWorks(): WorkEntry[] {
  if (typeof window === "undefined") return INITIAL_WORKS;
  try {
    const raw = window.localStorage.getItem(WORKS_STORAGE_KEY);
    if (!raw) return INITIAL_WORKS;
    const parsed = JSON.parse(raw) as Partial<WorkEntry>[];
    if (!Array.isArray(parsed)) return INITIAL_WORKS;

    return parsed.map((item, idx) => {
      const category: WorkCategory = VALID_CATEGORIES.has(item.category as WorkCategory)
        ? (item.category as WorkCategory)
        : "etc";
      const visibility: WorkVisibility = item.visibility === "private" ? "private" : "public";
      const mediaUrl = typeof item.mediaUrl === "string" ? item.mediaUrl : "";

      return {
        id: String(item.id ?? `work-${idx}-${Date.now()}`),
        title: String(item.title ?? "Untitled Work"),
        category,
        mediaUrl,
        isAnimated:
          typeof item.isAnimated === "boolean"
            ? item.isAnimated
            : mediaUrl.toLowerCase().startsWith("data:image/gif;") ||
              mediaUrl.toLowerCase().endsWith(".gif"),
        aspectRatio:
          typeof item.aspectRatio === "number" &&
          Number.isFinite(item.aspectRatio) &&
          item.aspectRatio > 0
            ? item.aspectRatio
            : undefined,
        tool: String(item.tool ?? ""),
        note: String(item.note ?? ""),
        sourceUrl: typeof item.sourceUrl === "string" && item.sourceUrl ? item.sourceUrl : undefined,
        tags: Array.isArray(item.tags)
          ? item.tags.map((t) => String(t).trim()).filter(Boolean)
          : [],
        visibility,
        date: String(item.date ?? ""),
        isFavorite: Boolean(item.isFavorite),
        createdAt:
          typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
            ? item.createdAt
            : Date.now() - idx * 1000,
      };
    });
  } catch {
    return INITIAL_WORKS;
  }
}

function loadInitialCustomTags(initialWorks: WorkEntry[]): string[] {
  const collected = new Set<string>();
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(CUSTOM_WORK_TAGS_STORAGE_KEY);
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
  for (const w of initialWorks) {
    for (const t of w.tags) {
      const clean = t.trim().toLowerCase();
      if (clean && !PRESET_SET.has(clean)) collected.add(clean);
    }
  }
  return Array.from(collected);
}

export type WorkDraftInput = Omit<WorkEntry, "id" | "createdAt">;

export interface WorkArchiveController {
  works: WorkEntry[];
  savedCustomTags: string[];
  addCustomTag: (rawTag: string) => string | null;
  addWork: (draft: WorkDraftInput) => WorkEntry;
  updateWork: (id: string, patch: Partial<WorkDraftInput>) => void;
  deleteWork: (id: string) => void;
  toggleFavorite: (id: string) => void;
  toggleVisibility: (id: string) => void;
}

/**
 * Local Works & Scrapbook Archive persisted to localStorage (Method A: <=1.2MB GIFs & 840px stills).
 * Ready to swap media URLs to Cloudflare R2 + metadata to Supabase `works` table in Stage 4a/4b.
 */
export function useWorkArchive(): WorkArchiveController {
  const [works, setWorks] = useState<WorkEntry[]>(() => loadInitialWorks());
  const [savedCustomTags, setSavedCustomTags] = useState<string[]>(() =>
    loadInitialCustomTags(works),
  );

  const persistCustomTags = useCallback((nextTags: string[]): boolean => {
    return safeLocalStorageSet(CUSTOM_WORK_TAGS_STORAGE_KEY, JSON.stringify(nextTags));
  }, []);

  const handleCloudHydrate = useCallback((cloudItems: WorkEntry[], cloudTags: string[]) => {
    setWorks(cloudItems);
    setSavedCustomTags(cloudTags);
  }, []);

  const handleCloudItemSynced = useCallback((saved: WorkEntry) => {
    setWorks((prev) => prev.map((w) => (w.id === saved.id ? saved : w)));
  }, []);

  const { cloudEnabled, syncUpsert, syncDelete, syncAddTag } = useCloudArchiveSync<WorkEntry>(
    "works",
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

  const addWork = useCallback(
    (draft: WorkDraftInput): WorkEntry => {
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

      const entry: WorkEntry = {
        ...draft,
        id: generateRecordId(),
        createdAt: Date.now(),
      };
      setWorks((prev) => {
        const next = [entry, ...prev];
        return cloudEnabled || safeLocalStorageSet(WORKS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncUpsert(entry);
      return entry;
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const updateWork = useCallback(
    (id: string, patch: Partial<WorkDraftInput>) => {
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

      setWorks((prev) => {
        const next = prev.map((w) => (w.id === id ? { ...w, ...patch } : w));
        const updated = next.find((w) => w.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(WORKS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const deleteWork = useCallback(
    (id: string) => {
      setWorks((prev) => {
        const next = prev.filter((w) => w.id !== id);
        return cloudEnabled || safeLocalStorageSet(WORKS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncDelete(id);
    },
    [cloudEnabled, syncDelete],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      setWorks((prev) => {
        const next = prev.map((w) => (w.id === id ? { ...w, isFavorite: !w.isFavorite } : w));
        const updated = next.find((w) => w.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(WORKS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const toggleVisibility = useCallback(
    (id: string) => {
      setWorks((prev) => {
        const next = prev.map((w) =>
          w.id === id
            ? { ...w, visibility: (w.visibility === "public" ? "private" : "public") as WorkVisibility }
            : w,
        );
        const updated = next.find((w) => w.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(WORKS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  return {
    works,
    savedCustomTags,
    addCustomTag,
    addWork,
    updateWork,
    deleteWork,
    toggleFavorite,
    toggleVisibility,
  };
}
