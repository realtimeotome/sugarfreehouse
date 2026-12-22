"use client";

import { useCallback, useState } from "react";
import {
  INITIAL_MOVIES,
  PRESET_MOOD_TAGS,
  type MovieEntry,
  type MovieListType,
} from "@/data/movies";
import { useCloudArchiveSync } from "@/hooks/useCloudArchiveSync";
import { generateRecordId, safeLocalStorageSet } from "@/lib/localStorageSafety";

const MOVIES_STORAGE_KEY = "sugarfreehouse_movies_v1";
const CUSTOM_TAGS_STORAGE_KEY = "sugarfreehouse_movie_custom_tags_v1";

const SEED_DEFAULTS_BY_ID = new Map(INITIAL_MOVIES.map((m) => [m.id, m]));
const PRESET_SET = new Set<string>(PRESET_MOOD_TAGS);

function loadInitialMovies(): MovieEntry[] {
  if (typeof window === "undefined") return INITIAL_MOVIES;
  try {
    const raw = window.localStorage.getItem(MOVIES_STORAGE_KEY);
    if (!raw) return INITIAL_MOVIES;
    const parsed = JSON.parse(raw) as Partial<MovieEntry>[];
    if (!Array.isArray(parsed)) return INITIAL_MOVIES;

    let migrated = false;
    const normalized = parsed.map((item, idx) => {
      const id = String(item.id ?? `movie-${idx}-${Date.now()}`);
      const seedFallback = SEED_DEFAULTS_BY_ID.get(id);
      const list: MovieListType = item.list === "watchlist" ? "watchlist" : "watched";

      let tags: string[];
      if (Array.isArray(item.tags)) {
        tags = item.tags.map((t) => String(t).trim()).filter(Boolean);
      } else {
        tags = seedFallback?.tags ?? [];
        if (seedFallback) migrated = true;
      }

      let watchCount: number;
      if (typeof item.watchCount === "number" && Number.isFinite(item.watchCount)) {
        watchCount = Math.max(0, Math.floor(item.watchCount));
      } else {
        watchCount = seedFallback?.watchCount ?? (list === "watched" ? 1 : 0);
        migrated = true;
      }

      return {
        id,
        list,
        title: String(item.title ?? "Untitled"),
        director: String(item.director ?? ""),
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
        posterUrl:
          typeof item.posterUrl === "string" && item.posterUrl ? item.posterUrl : undefined,
        review: String(item.review ?? ""),
        tags,
        watchCount,
        isFavorite: Boolean(item.isFavorite),
        createdAt:
          typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
            ? item.createdAt
            : Date.now() - idx * 1000,
      };
    });

    if (migrated) {
      safeLocalStorageSet(MOVIES_STORAGE_KEY, JSON.stringify(normalized));
    }

    return normalized;
  } catch {
    return INITIAL_MOVIES;
  }
}

function loadInitialCustomTags(initialMovies: MovieEntry[]): string[] {
  const collected = new Set<string>();

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(CUSTOM_TAGS_STORAGE_KEY);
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

  // Also preserve any custom tags already present on saved movies
  for (const m of initialMovies) {
    for (const t of m.tags) {
      const clean = t.trim().toLowerCase();
      if (clean && !PRESET_SET.has(clean)) collected.add(clean);
    }
  }

  return Array.from(collected);
}

export type MovieDraftInput = Omit<MovieEntry, "id" | "createdAt">;

export interface MovieArchiveController {
  movies: MovieEntry[];
  savedCustomTags: string[];
  addCustomTag: (rawTag: string) => string | null;
  removeSavedCustomTag: (tag: string) => void;
  addMovie: (draft: MovieDraftInput) => MovieEntry;
  updateMovie: (id: string, patch: Partial<MovieDraftInput>) => void;
  deleteMovie: (id: string) => void;
  toggleFavorite: (id: string) => void;
  incrementWatchCount: (id: string) => void;
  moveToWatched: (id: string, rating: number, watchedDate: string) => void;
}

/**
 * Local Movie Archive state persisted to localStorage (including permanent custom mood tags).
 * Ready to swap directly to Supabase `movies` & `movie_tags` tables once backend is connected.
 */
export function useMovieArchive(): MovieArchiveController {
  const [movies, setMovies] = useState<MovieEntry[]>(() => loadInitialMovies());
  const [savedCustomTags, setSavedCustomTags] = useState<string[]>(() =>
    loadInitialCustomTags(movies),
  );

  const persistCustomTags = useCallback((nextTags: string[]): boolean => {
    return safeLocalStorageSet(CUSTOM_TAGS_STORAGE_KEY, JSON.stringify(nextTags));
  }, []);

  const handleCloudHydrate = useCallback((cloudItems: MovieEntry[], cloudTags: string[]) => {
    setMovies(cloudItems);
    setSavedCustomTags((prev) => Array.from(new Set([...prev, ...cloudTags])));
  }, []);

  const { cloudEnabled, syncUpsert, syncDelete, syncAddTag } = useCloudArchiveSync<MovieEntry>(
    "movies",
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

  const addMovie = useCallback(
    (draft: MovieDraftInput): MovieEntry => {
      // Ensure any custom tags on the saved film are permanently stored in the tag library
      const newCustoms = draft.tags
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t && !PRESET_SET.has(t));
      if (newCustoms.length > 0) {
        setSavedCustomTags((prev) => {
          const merged = Array.from(new Set([...prev, ...newCustoms]));
          if (merged.length !== prev.length) {
            persistCustomTags(merged);
          }
          return merged;
        });
      }

      const entry: MovieEntry = {
        ...draft,
        id: generateRecordId(),
        createdAt: Date.now(),
      };
      setMovies((prev) => {
        const next = [entry, ...prev];
        return cloudEnabled || safeLocalStorageSet(MOVIES_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncUpsert(entry);
      return entry;
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const updateMovie = useCallback(
    (id: string, patch: Partial<MovieDraftInput>) => {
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

      setMovies((prev) => {
        const next = prev.map((m) => (m.id === id ? { ...m, ...patch } : m));
        const updated = next.find((m) => m.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(MOVIES_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const deleteMovie = useCallback(
    (id: string) => {
      setMovies((prev) => {
        const next = prev.filter((m) => m.id !== id);
        return cloudEnabled || safeLocalStorageSet(MOVIES_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncDelete(id);
    },
    [cloudEnabled, syncDelete],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      setMovies((prev) => {
        const next = prev.map((m) => (m.id === id ? { ...m, isFavorite: !m.isFavorite } : m));
        const updated = next.find((m) => m.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(MOVIES_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const incrementWatchCount = useCallback(
    (id: string) => {
      setMovies((prev) => {
        const next = prev.map((m) =>
          m.id === id ? { ...m, watchCount: Math.max(1, m.watchCount) + 1 } : m,
        );
        const updated = next.find((m) => m.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(MOVIES_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const moveToWatched = useCallback(
    (id: string, rating: number, watchedDate: string) => {
      const parsedYear = Number.parseInt(watchedDate.slice(0, 4), 10) || new Date().getFullYear();
      setMovies((prev) => {
        const next = prev.map((m) =>
          m.id === id
            ? {
                ...m,
                list: "watched" as const,
                rating,
                date: watchedDate,
                year: parsedYear,
                watchCount: Math.max(1, m.watchCount),
              }
            : m,
        );
        const updated = next.find((m) => m.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(MOVIES_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  return {
    movies,
    savedCustomTags,
    addCustomTag,
    removeSavedCustomTag,
    addMovie,
    updateMovie,
    deleteMovie,
    toggleFavorite,
    incrementWatchCount,
    moveToWatched,
  };
}
