"use client";

import { useCallback, useState } from "react";
import {
  INITIAL_MEMOS,
  MEMO_CATEGORIES,
  type MemoCategory,
  type MemoNote,
  type MemoVisibility,
} from "@/data/memos";
import { useCloudArchiveSync } from "@/hooks/useCloudArchiveSync";
import { generateRecordId, safeLocalStorageSet } from "@/lib/localStorageSafety";

const MEMOS_STORAGE_KEY = "sugarfreehouse_memos_v1";
const VALID_CATEGORIES = new Set<MemoCategory>(MEMO_CATEGORIES);

function loadInitialMemos(): MemoNote[] {
  if (typeof window === "undefined") return INITIAL_MEMOS;
  try {
    const raw = window.localStorage.getItem(MEMOS_STORAGE_KEY);
    if (!raw) return INITIAL_MEMOS;
    const parsed = JSON.parse(raw) as Partial<MemoNote>[];
    if (!Array.isArray(parsed)) return INITIAL_MEMOS;

    return parsed.map((item, idx) => {
      const ts =
        typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
          ? item.createdAt
          : Date.now() - idx * 1000;
      return {
        id: String(item.id ?? `memo-${idx}-${Date.now()}`),
        title: String(item.title ?? ""),
        content: String(item.content ?? ""),
        category: VALID_CATEGORIES.has(item.category as MemoCategory)
          ? (item.category as MemoCategory)
          : "scratch",
        pinned: Boolean(item.pinned),
        visibility: (item.visibility === "public" ? "public" : "private") as MemoVisibility,
        createdAt: ts,
        updatedAt:
          typeof item.updatedAt === "number" && Number.isFinite(item.updatedAt)
            ? item.updatedAt
            : ts,
      };
    });
  } catch {
    return INITIAL_MEMOS;
  }
}

export type MemoDraftInput = Omit<MemoNote, "id" | "createdAt" | "updatedAt">;

export interface MemoArchiveController {
  memos: MemoNote[];
  addMemo: (draft: MemoDraftInput) => MemoNote;
  updateMemo: (id: string, patch: Partial<MemoDraftInput>) => void;
  togglePin: (id: string) => void;
  toggleVisibility: (id: string) => void;
  deleteMemo: (id: string) => void;
}

/**
 * Local Main Desktop MEMO.TXT Quick Notepad persisted to localStorage with rollback safety.
 * Migrates to Supabase `quick_memos` table in Stage 4a.
 */
export function useMemoArchive(): MemoArchiveController {
  const [memos, setMemos] = useState<MemoNote[]>(() => loadInitialMemos());

  const handleCloudHydrate = useCallback((cloudItems: MemoNote[]) => {
    setMemos(cloudItems);
  }, []);

  const { cloudEnabled, syncUpsert, syncDelete } = useCloudArchiveSync<MemoNote>(
    "memos",
    handleCloudHydrate,
  );

  const addMemo = useCallback(
    (draft: MemoDraftInput): MemoNote => {
      const now = Date.now();
      const entry: MemoNote = {
        ...draft,
        id: generateRecordId(),
        createdAt: now,
        updatedAt: now,
      };
      setMemos((prev) => {
        const next = [entry, ...prev];
        return cloudEnabled || safeLocalStorageSet(MEMOS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncUpsert(entry);
      return entry;
    },
    [cloudEnabled, syncUpsert],
  );

  const updateMemo = useCallback(
    (id: string, patch: Partial<MemoDraftInput>) => {
      setMemos((prev) => {
        const next = prev.map((m) =>
          m.id === id ? { ...m, ...patch, updatedAt: Date.now() } : m,
        );
        const updated = next.find((m) => m.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(MEMOS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const togglePin = useCallback(
    (id: string) => {
      setMemos((prev) => {
        const next = prev.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m));
        const updated = next.find((m) => m.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(MEMOS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const toggleVisibility = useCallback(
    (id: string) => {
      setMemos((prev) => {
        const next = prev.map((m) =>
          m.id === id
            ? { ...m, visibility: (m.visibility === "public" ? "private" : "public") as MemoVisibility }
            : m,
        );
        const updated = next.find((m) => m.id === id);
        if (updated) void syncUpsert(updated);
        return cloudEnabled || safeLocalStorageSet(MEMOS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
    },
    [cloudEnabled, syncUpsert],
  );

  const deleteMemo = useCallback(
    (id: string) => {
      setMemos((prev) => {
        const next = prev.filter((m) => m.id !== id);
        return cloudEnabled || safeLocalStorageSet(MEMOS_STORAGE_KEY, JSON.stringify(next))
          ? next
          : prev;
      });
      void syncDelete(id);
    },
    [cloudEnabled, syncDelete],
  );

  return {
    memos,
    addMemo,
    updateMemo,
    togglePin,
    toggleVisibility,
    deleteMemo,
  };
}
