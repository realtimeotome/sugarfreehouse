"use client";

import { useSyncExternalStore } from "react";

const COUNT_STORAGE_KEY = "sugarfreehouse_visitor_count_v1";
const SESSION_KEY = "sugarfreehouse_session_counted_v1";

let cachedVisitorCount: number | null = null;

function subscribeNoop() {
  return () => {};
}

function getClientVisitorCount(): number {
  if (cachedVisitorCount !== null) return cachedVisitorCount;

  try {
    const storedRaw = window.localStorage.getItem(COUNT_STORAGE_KEY);
    const parsed = storedRaw ? Number.parseInt(storedRaw, 10) : 0;
    let count = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;

    if (!window.sessionStorage.getItem(SESSION_KEY)) {
      count += 1;
      window.localStorage.setItem(COUNT_STORAGE_KEY, String(count));
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } else if (count === 0) {
      count = 1;
      window.localStorage.setItem(COUNT_STORAGE_KEY, "1");
    }

    cachedVisitorCount = count;
    return count;
  } catch {
    cachedVisitorCount = 1;
    return 1;
  }
}

function getServerVisitorCount(): number | null {
  return null;
}

/**
 * Tracks browser visits cleanly (once per session, persisted locally; ready to swap for a DB API later).
 */
export function useVisitorCount(): string {
  const count = useSyncExternalStore(
    subscribeNoop,
    getClientVisitorCount,
    getServerVisitorCount,
  );
  return count === null ? "-----" : String(count).padStart(5, "0");
}
