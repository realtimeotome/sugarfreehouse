"use client";

export const BACKUP_SCHEMA_VERSION = 1;

export const LOCAL_BACKUP_KEYS = [
  "sugarfreehouse_movies_v1",
  "sugarfreehouse_movie_custom_tags_v1",
  "sugarfreehouse_books_v1",
  "sugarfreehouse_book_custom_tags_v1",
  "sugarfreehouse_foods_v1",
  "sugarfreehouse_food_custom_tags_v1",
  "sugarfreehouse_calendar_events_v1",
  "sugarfreehouse_guestbook_v1",
] as const;

export type LocalBackupKey = (typeof LOCAL_BACKUP_KEYS)[number];

type StorageWarningListener = (message: string | null) => void;

const warningListeners = new Set<StorageWarningListener>();
let lastStorageWarning: string | null = null;

function emitStorageWarning(message: string | null) {
  lastStorageWarning = message;
  for (const listener of warningListeners) {
    listener(message);
  }
}

export function subscribeStorageWarning(listener: StorageWarningListener) {
  warningListeners.add(listener);
  return () => {
    warningListeners.delete(listener);
  };
}

export function getLastStorageWarning(): string | null {
  return lastStorageWarning;
}

export function clearStorageWarning() {
  emitStorageWarning(null);
}

/**
 * Generates a collision-free UUID suitable for seamless future migration to Supabase Postgres UUID columns.
 */
export function generateRecordId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Fallback RFC-4122 v4-style UUID for older environments
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Safely writes to localStorage and surfaces an actionable warning on QuotaExceededError
 * instead of silently dropping data.
 */
export function safeLocalStorageSet(key: string, value: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, value);
    if (lastStorageWarning) {
      emitStorageWarning(null);
    }
    return true;
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === "QuotaExceededError" ||
        err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
        err.code === 22 ||
        err.code === 1014);

    if (isQuota) {
      emitStorageWarning(
        "Browser storage is full (QuotaExceededError). Export a JSON backup in Owner Access or use smaller/fewer images until DB storage is connected.",
      );
    } else {
      emitStorageWarning("Could not save to browser storage. Please export a JSON backup.");
    }
    return false;
  }
}

export interface SugarFreeBackupPayload {
  app: "SUGARFREEHOUSE";
  schemaVersion: number;
  exportedAt: string;
  data: Partial<Record<LocalBackupKey, unknown>>;
}

/**
 * Builds a complete JSON snapshot of all local archives, tags, calendar events, and guestbook entries.
 */
export function createLocalBackupJson(): string {
  const data: Partial<Record<LocalBackupKey, unknown>> = {};
  if (typeof window !== "undefined") {
    for (const key of LOCAL_BACKUP_KEYS) {
      try {
        const raw = window.localStorage.getItem(key);
        if (raw !== null) {
          data[key] = JSON.parse(raw);
        }
      } catch {
        // Skip malformed entry
      }
    }
  }

  const payload: SugarFreeBackupPayload = {
    app: "SUGARFREEHOUSE",
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Validates and restores a previously exported SUGARFREEHOUSE JSON backup into localStorage.
 * Returns the number of restored storage sections.
 */
export function restoreLocalBackupJson(rawJson: string): {
  ok: boolean;
  restoredCount: number;
  error?: string;
} {
  if (typeof window === "undefined") {
    return { ok: false, restoredCount: 0, error: "Browser storage unavailable." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, restoredCount: 0, error: "Invalid JSON file." };
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    (parsed as Partial<SugarFreeBackupPayload>).app !== "SUGARFREEHOUSE" ||
    typeof (parsed as Partial<SugarFreeBackupPayload>).data !== "object" ||
    (parsed as Partial<SugarFreeBackupPayload>).data === null
  ) {
    return {
      ok: false,
      restoredCount: 0,
      error: "This file is not a valid SUGARFREEHOUSE backup.",
    };
  }

  const allowedSet = new Set<string>(LOCAL_BACKUP_KEYS);
  const incoming = (parsed as SugarFreeBackupPayload).data;
  let restoredCount = 0;

  for (const [key, value] of Object.entries(incoming)) {
    if (!allowedSet.has(key) || value === undefined) continue;
    const saved = safeLocalStorageSet(key, JSON.stringify(value));
    if (!saved) {
      return {
        ok: false,
        restoredCount,
        error: "Browser storage limit reached while restoring backup.",
      };
    }
    restoredCount += 1;
  }

  if (restoredCount === 0) {
    return { ok: false, restoredCount: 0, error: "Backup file contained no restorable data." };
  }

  return { ok: true, restoredCount };
}
