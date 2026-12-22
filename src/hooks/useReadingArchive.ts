"use client";

import { useCallback, useState } from "react";
import {
  INITIAL_BOOKS,
  PRESET_BOOK_TAGS,
  SPINE_TONES,
  type BookEntry,
  type BookFormat,
  type BookStatus,
  type SpineTone,
} from "@/data/books";
import { useCloudArchiveSync } from "@/hooks/useCloudArchiveSync";
import { generateRecordId, safeLocalStorageSet } from "@/lib/localStorageSafety";

const BOOKS_STORAGE_KEY = "sugarfreehouse_books_v1";
const CUSTOM_BOOK_TAGS_STORAGE_KEY = "sugarfreehouse_book_custom_tags_v1";

const PRESET_SET = new Set<string>(PRESET_BOOK_TAGS);
const VALID_FORMATS = new Set<BookFormat>(["paper", "ebook", "audio", "library"]);
const VALID_STATUSES = new Set<BookStatus>(["finished", "reading", "to-read"]);
const VALID_TONES = new Set<SpineTone>(SPINE_TONES);

function loadInitialBooks(): BookEntry[] {
  if (typeof window === "undefined") return INITIAL_BOOKS;
  try {
    const raw = window.localStorage.getItem(BOOKS_STORAGE_KEY);
    if (!raw) return INITIAL_BOOKS;
    const parsed = JSON.parse(raw) as Partial<BookEntry>[];
    if (!Array.isArray(parsed)) return INITIAL_BOOKS;

    return parsed.map((item, idx) => {
      const status: BookStatus = VALID_STATUSES.has(item.status as BookStatus)
        ? (item.status as BookStatus)
        : "finished";
      const format: BookFormat = VALID_FORMATS.has(item.format as BookFormat)
        ? (item.format as BookFormat)
        : "paper";
      const spineTone: SpineTone = VALID_TONES.has(item.spineTone as SpineTone)
        ? (item.spineTone as SpineTone)
        : SPINE_TONES[idx % SPINE_TONES.length];

      return {
        id: String(item.id ?? `book-${idx}-${Date.now()}`),
        status,
        title: String(item.title ?? "Untitled"),
        author: String(item.author ?? ""),
        publisher: String(item.publisher ?? ""),
        pages:
          typeof item.pages === "number" && Number.isFinite(item.pages) && item.pages > 0
            ? Math.round(item.pages)
            : null,
        format,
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
        coverUrl:
          typeof item.coverUrl === "string" && item.coverUrl ? item.coverUrl : undefined,
        quote: String(item.quote ?? ""),
        review: String(item.review ?? ""),
        tags: Array.isArray(item.tags)
          ? item.tags.map((t) => String(t).trim()).filter(Boolean)
          : [],
        readCount:
          typeof item.readCount === "number" && Number.isFinite(item.readCount)
            ? Math.max(0, Math.floor(item.readCount))
            : status === "finished"
              ? 1
              : 0,
        isFavorite: Boolean(item.isFavorite),
        spineTone,
        createdAt:
          typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
            ? item.createdAt
            : Date.now() - idx * 1000,
      };
    });
  } catch {
    return INITIAL_BOOKS;
  }
}

function loadInitialCustomTags(initialBooks: BookEntry[]): string[] {
  const collected = new Set<string>();

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(CUSTOM_BOOK_TAGS_STORAGE_KEY);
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

  for (const b of initialBooks) {
    for (const t of b.tags) {
      const clean = t.trim().toLowerCase();
      if (clean && !PRESET_SET.has(clean)) collected.add(clean);
    }
  }

  return Array.from(collected);
}

export type BookDraftInput = Omit<BookEntry, "id" | "createdAt">;

export interface ReadingArchiveController {
  books: BookEntry[];
  savedCustomTags: string[];
  addCustomTag: (rawTag: string) => string | null;
  removeSavedCustomTag: (tag: string) => void;
  addBook: (draft: BookDraftInput) => BookEntry;
  updateBook: (id: string, patch: Partial<BookDraftInput>) => void;
  deleteBook: (id: string) => void;
  toggleFavorite: (id: string) => void;
  incrementReadCount: (id: string) => void;
  startReading: (id: string, startDate: string) => void;
  finishBook: (id: string, rating: number | null, finishedDate: string) => void;
}

/**
 * Local Reading Archive state persisted to localStorage (including permanent custom tags).
 * Ready to swap directly to Supabase `books` & `book_tags` tables in Stage 4.
 */
export function useReadingArchive(): ReadingArchiveController {
  const [books, setBooks] = useState<BookEntry[]>(() => loadInitialBooks());
  const [savedCustomTags, setSavedCustomTags] = useState<string[]>(() =>
    loadInitialCustomTags(books),
  );

  const persistCustomTags = useCallback((nextTags: string[]): boolean => {
    return safeLocalStorageSet(CUSTOM_BOOK_TAGS_STORAGE_KEY, JSON.stringify(nextTags));
  }, []);

  const handleCloudHydrate = useCallback((cloudItems: BookEntry[], cloudTags: string[]) => {
    setBooks(cloudItems);
    setSavedCustomTags((prev) => Array.from(new Set([...prev, ...cloudTags])));
  }, []);

  const { cloudEnabled, syncUpsert, syncDelete, syncAddTag } = useCloudArchiveSync<BookEntry>(
    "books",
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

  const addBook = useCallback(
    (draft: BookDraftInput): BookEntry => {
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

      const entry: BookEntry = {
        ...draft,
        id: generateRecordId(),
        createdAt: Date.now(),
      };
      setBooks((prev) => {
        const next = [entry, ...prev];
        return cloudEnabled || safeLocalStorageSet(BOOKS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncUpsert(entry);
      return entry;
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const updateBook = useCallback(
    (id: string, patch: Partial<BookDraftInput>) => {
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

      setBooks((prev) => {
        const next = prev.map((b) => (b.id === id ? { ...b, ...patch } : b));
        const updated = next.find((b) => b.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(BOOKS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, persistCustomTags, syncUpsert],
  );

  const deleteBook = useCallback(
    (id: string) => {
      setBooks((prev) => {
        const next = prev.filter((b) => b.id !== id);
        return cloudEnabled || safeLocalStorageSet(BOOKS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncDelete(id);
    },
    [cloudEnabled, syncDelete],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      setBooks((prev) => {
        const next = prev.map((b) => (b.id === id ? { ...b, isFavorite: !b.isFavorite } : b));
        const updated = next.find((b) => b.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(BOOKS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const incrementReadCount = useCallback(
    (id: string) => {
      setBooks((prev) => {
        const next = prev.map((b) =>
          b.id === id ? { ...b, readCount: Math.max(1, b.readCount) + 1 } : b,
        );
        const updated = next.find((b) => b.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(BOOKS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const startReading = useCallback(
    (id: string, startDate: string) => {
      const parsedYear = Number.parseInt(startDate.slice(0, 4), 10) || new Date().getFullYear();
      setBooks((prev) => {
        const next = prev.map((b) =>
          b.id === id
            ? {
                ...b,
                status: "reading" as const,
                date: startDate,
                year: parsedYear,
              }
            : b,
        );
        const updated = next.find((b) => b.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(BOOKS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const finishBook = useCallback(
    (id: string, rating: number | null, finishedDate: string) => {
      const parsedYear = Number.parseInt(finishedDate.slice(0, 4), 10) || new Date().getFullYear();
      setBooks((prev) => {
        const next = prev.map((b) =>
          b.id === id
            ? {
                ...b,
                status: "finished" as const,
                rating: rating ?? b.rating ?? 4.0,
                date: finishedDate,
                year: parsedYear,
                readCount: Math.max(1, b.readCount),
              }
            : b,
        );
        const updated = next.find((b) => b.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(BOOKS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  return {
    books,
    savedCustomTags,
    addCustomTag,
    removeSavedCustomTag,
    addBook,
    updateBook,
    deleteBook,
    toggleFavorite,
    incrementReadCount,
    startReading,
    finishBook,
  };
}
