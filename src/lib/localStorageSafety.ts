"use client";

export const BACKUP_SCHEMA_VERSION = 1;

export const LOCAL_BACKUP_KEYS = [
  "sugarfreehouse_movies_v1",
  "sugarfreehouse_movie_custom_tags_v1",
  "sugarfreehouse_books_v1",
  "sugarfreehouse_book_custom_tags_v1",
  "sugarfreehouse_foods_v1",
  "sugarfreehouse_food_custom_tags_v1",
  "sugarfreehouse_recipes_v1",
  "sugarfreehouse_recipe_custom_tags_v1",
  "sugarfreehouse_beauty_v1",
  "sugarfreehouse_beauty_custom_tags_v1",
  "sugarfreehouse_routines_v1",
  "sugarfreehouse_routine_logs_v1",
  "sugarfreehouse_routine_todos_v1",
  "sugarfreehouse_routine_custom_categories_v1",
  "sugarfreehouse_works_v1",
  "sugarfreehouse_work_custom_tags_v1",
  "sugarfreehouse_diary_v1",
  "sugarfreehouse_diary_custom_tags_v1",
  "sugarfreehouse_memos_v1",
  "sugarfreehouse_closet_v1",
  "sugarfreehouse_closet_custom_tags_v1",
  "sugarfreehouse_lookbook_v1",
  "sugarfreehouse_lookbook_custom_tags_v1",
  "sugarfreehouse_calendar_events_v1",
  "sugarfreehouse_guestbook_v1",
] as const;

export type LocalBackupKey = (typeof LOCAL_BACKUP_KEYS)[number];

const LAST_BACKUP_AT_KEY = "sugarfreehouse_last_backup_at_v1";

export function recordLastBackupTimestamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const stamp = `${y}.${m}.${d} ${hh}:${mm}`;
  safeLocalStorageSet(LAST_BACKUP_AT_KEY, stamp);
  return stamp;
}

export function getLastBackupTimestamp(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LAST_BACKUP_AT_KEY);
  } catch {
    return null;
  }
}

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

export function reportStorageWarning(message: string) {
  emitStorageWarning(message);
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

const RECORD_ARRAY_KEYS = new Set<LocalBackupKey>([
  "sugarfreehouse_movies_v1",
  "sugarfreehouse_books_v1",
  "sugarfreehouse_foods_v1",
  "sugarfreehouse_recipes_v1",
  "sugarfreehouse_beauty_v1",
  "sugarfreehouse_routines_v1",
  "sugarfreehouse_routine_todos_v1",
  "sugarfreehouse_works_v1",
  "sugarfreehouse_diary_v1",
  "sugarfreehouse_memos_v1",
  "sugarfreehouse_closet_v1",
  "sugarfreehouse_lookbook_v1",
  "sugarfreehouse_guestbook_v1",
]);

const TAG_ARRAY_KEYS = new Set<LocalBackupKey>([
  "sugarfreehouse_movie_custom_tags_v1",
  "sugarfreehouse_book_custom_tags_v1",
  "sugarfreehouse_food_custom_tags_v1",
  "sugarfreehouse_recipe_custom_tags_v1",
  "sugarfreehouse_beauty_custom_tags_v1",
  "sugarfreehouse_routine_custom_categories_v1",
  "sugarfreehouse_work_custom_tags_v1",
  "sugarfreehouse_diary_custom_tags_v1",
  "sugarfreehouse_closet_custom_tags_v1",
  "sugarfreehouse_lookbook_custom_tags_v1",
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const MAX_RESTORE_TEXT_CHARS = 50_000;
const MAX_RESTORE_DATA_URL_CHARS = 1_800_000; // ~1.3 MB base64 ceiling (supports 1.2MB local GIFs)
const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_LOCAL_IMAGE_PATH_RE = /^\/images\/[a-z0-9/_-]+\.(webp|png|jpe?g|gif)$/i;
const IMAGE_URL_FIELDS = new Set(["posterUrl", "coverUrl", "photoUrl", "mediaUrl"]);
const HTTP_URL_FIELDS = new Set(["mapUrl", "sourceUrl"]);

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isSafeImageField(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (SAFE_LOCAL_IMAGE_PATH_RE.test(trimmed)) return true;
  if (trimmed.startsWith("/api/media/private?")) {
    try {
      const parsed = new URL(trimmed, "https://local.sugarfreehouse");
      const key = parsed.searchParams.get("key") ?? "";
      return (
        parsed.pathname === "/api/media/private" &&
        !key.includes("..") &&
        !key.includes("//") &&
        /^[a-z0-9][a-z0-9/_-]{2,180}\.(webp|jpg|jpeg|png|gif)$/i.test(key)
      );
    } catch {
      return false;
    }
  }
  if (trimmed.startsWith("data:")) {
    return trimmed.length <= MAX_RESTORE_DATA_URL_CHARS && SAFE_IMAGE_DATA_URL_RE.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      !parsed.pathname.toLowerCase().endsWith(".svg")
    );
  } catch {
    return false;
  }
}

function sanitizeRecordObject(obj: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [field, val] of Object.entries(obj)) {
    if (typeof val === "string") {
      if (IMAGE_URL_FIELDS.has(field)) {
        if (isSafeImageField(val)) clean[field] = val.trim();
      } else if (HTTP_URL_FIELDS.has(field)) {
        if (isSafeHttpUrl(val)) clean[field] = val.trim();
      } else {
        clean[field] =
          val.length > MAX_RESTORE_TEXT_CHARS ? val.slice(0, MAX_RESTORE_TEXT_CHARS) : val;
      }
    } else if (Array.isArray(val)) {
      clean[field] = val.map((el) =>
        isPlainObject(el)
          ? sanitizeRecordObject(el)
          : typeof el === "string" && el.length > 2000
            ? el.slice(0, 2000)
            : el,
      );
    } else {
      clean[field] = val;
    }
  }
  return clean;
}

function sanitizeDatasetValue(key: LocalBackupKey, value: unknown): unknown {
  if (TAG_ARRAY_KEYS.has(key) && Array.isArray(value)) {
    return value
      .map((t) => String(t).trim().toLowerCase().slice(0, 60))
      .filter(Boolean);
  }
  if (RECORD_ARRAY_KEYS.has(key) && Array.isArray(value)) {
    return value
      .filter(isPlainObject)
      .map((item) => sanitizeRecordObject(item));
  }
  if (key === "sugarfreehouse_calendar_events_v1" && isPlainObject(value)) {
    const cleanCal: Record<string, unknown[]> = {};
    for (const [dateKey, list] of Object.entries(value)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !Array.isArray(list)) continue;
      cleanCal[dateKey] = list
        .filter(isPlainObject)
        .map((ev) => sanitizeRecordObject(ev));
    }
    return cleanCal;
  }
  if (key === "sugarfreehouse_routine_logs_v1" && isPlainObject(value)) {
    const cleanLogs: Record<string, Record<string, unknown>> = {};
    for (const [dateKey, entry] of Object.entries(value)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !isPlainObject(entry)) continue;
      cleanLogs[dateKey] = sanitizeRecordObject(entry);
    }
    return cleanLogs;
  }
  return value;
}

function validateDatasetShape(key: LocalBackupKey, value: unknown): boolean {
  if (key === "sugarfreehouse_calendar_events_v1") {
    if (!isPlainObject(value)) return false;
    return Object.values(value).every((list) => Array.isArray(list));
  }
  if (key === "sugarfreehouse_routine_logs_v1") {
    if (!isPlainObject(value)) return false;
    return Object.values(value).every((entry) => isPlainObject(entry));
  }
  return Array.isArray(value);
}

function readExistingParsed(key: LocalBackupKey): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

function mergeDatasetValue(key: LocalBackupKey, existing: unknown, incoming: unknown): unknown {
  if (existing === undefined) return incoming;

  if (TAG_ARRAY_KEYS.has(key) && Array.isArray(existing) && Array.isArray(incoming)) {
    const merged = new Set<string>();
    for (const item of [...existing, ...incoming]) {
      const clean = String(item).trim().toLowerCase();
      if (clean) merged.add(clean);
    }
    return Array.from(merged);
  }

  if (RECORD_ARRAY_KEYS.has(key) && Array.isArray(existing) && Array.isArray(incoming)) {
    const seenIds = new Set<string>();
    const result: unknown[] = [];

    for (const item of existing) {
      if (isPlainObject(item) && typeof item.id === "string" && item.id) {
        seenIds.add(item.id);
      }
      result.push(item);
    }

    for (const item of incoming) {
      if (isPlainObject(item) && typeof item.id === "string" && item.id) {
        if (seenIds.has(item.id)) continue;
        seenIds.add(item.id);
      }
      result.push(item);
    }

    return result;
  }

  if (
    key === "sugarfreehouse_calendar_events_v1" &&
    isPlainObject(existing) &&
    isPlainObject(incoming)
  ) {
    const merged: Record<string, unknown[]> = {};
    for (const [dateKey, list] of Object.entries(existing)) {
      if (Array.isArray(list)) merged[dateKey] = [...list];
    }

    for (const [dateKey, list] of Object.entries(incoming)) {
      if (!Array.isArray(list)) continue;
      const currentList = merged[dateKey] ?? [];
      const seenIds = new Set<string>();
      for (const ev of currentList) {
        if (isPlainObject(ev) && typeof ev.id === "string" && ev.id) {
          seenIds.add(ev.id);
        }
      }
      const nextList = [...currentList];
      for (const ev of list) {
        if (isPlainObject(ev) && typeof ev.id === "string" && ev.id) {
          if (seenIds.has(ev.id)) continue;
          seenIds.add(ev.id);
        }
        nextList.push(ev);
      }
      merged[dateKey] = nextList;
    }

    return merged;
  }

  if (
    key === "sugarfreehouse_routine_logs_v1" &&
    isPlainObject(existing) &&
    isPlainObject(incoming)
  ) {
    const merged: Record<string, Record<string, unknown>> = {};
    for (const [dateKey, entry] of Object.entries(existing)) {
      if (isPlainObject(entry)) merged[dateKey] = { ...entry };
    }
    for (const [dateKey, entry] of Object.entries(incoming)) {
      if (!isPlainObject(entry)) continue;
      const prev = merged[dateKey];
      if (!prev) {
        merged[dateKey] = { ...entry };
        continue;
      }
      const prevCompleted = Array.isArray(prev.completedIds) ? prev.completedIds.map(String) : [];
      const inCompleted = Array.isArray(entry.completedIds) ? entry.completedIds.map(String) : [];
      const prevSkipped = Array.isArray(prev.skippedIds) ? prev.skippedIds.map(String) : [];
      const inSkipped = Array.isArray(entry.skippedIds) ? entry.skippedIds.map(String) : [];
      merged[dateKey] = {
        ...entry,
        ...prev,
        completedIds: Array.from(new Set([...prevCompleted, ...inCompleted])),
        skippedIds: Array.from(new Set([...prevSkipped, ...inSkipped])),
        condition: prev.condition ?? entry.condition,
      };
    }
    return merged;
  }

  return incoming;
}

export type BackupRestoreMode = "merge" | "replace";

/**
 * Validates and restores a previously exported SUGARFREEHOUSE JSON backup into localStorage.
 * Defaults to safe `merge` mode (preserves existing records and deduplicates by id) and
 * rolls back atomically to a pre-restore snapshot if storage runs out mid-way.
 */
export function restoreLocalBackupJson(
  rawJson: string,
  mode: BackupRestoreMode = "merge",
): {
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
  const preparedEntries: [LocalBackupKey, string][] = [];

  for (const [rawKey, value] of Object.entries(incoming)) {
    if (!allowedSet.has(rawKey) || value === undefined) continue;
    const key = rawKey as LocalBackupKey;
    if (!validateDatasetShape(key, value)) {
      return {
        ok: false,
        restoredCount: 0,
        error: `Backup dataset "${key}" has an invalid format.`,
      };
    }

    const sanitizedIncoming = sanitizeDatasetValue(key, value);
    const nextValue =
      mode === "merge"
        ? mergeDatasetValue(key, readExistingParsed(key), sanitizedIncoming)
        : sanitizedIncoming;
    preparedEntries.push([key, JSON.stringify(nextValue)]);
  }

  if (preparedEntries.length === 0) {
    return { ok: false, restoredCount: 0, error: "Backup file contained no restorable data." };
  }

  // Snapshot existing raw values so any mid-restore QuotaExceededError rolls back cleanly
  const snapshot = new Map<LocalBackupKey, string | null>();
  for (const [key] of preparedEntries) {
    try {
      snapshot.set(key, window.localStorage.getItem(key));
    } catch {
      snapshot.set(key, null);
    }
  }

  let restoredCount = 0;
  for (const [key, serialized] of preparedEntries) {
    const saved = safeLocalStorageSet(key, serialized);
    if (!saved) {
      // Atomic rollback of already-written keys
      for (const [snapKey, snapVal] of snapshot.entries()) {
        try {
          if (snapVal === null) {
            window.localStorage.removeItem(snapKey);
          } else {
            window.localStorage.setItem(snapKey, snapVal);
          }
        } catch {
          // Best-effort rollback
        }
      }
      return {
        ok: false,
        restoredCount: 0,
        error: "Browser storage limit reached while restoring. Existing data was left untouched.",
      };
    }
    restoredCount += 1;
  }

  return { ok: true, restoredCount };
}
