"use client";

import { useEffect, useState } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const COUNT_STORAGE_KEY = "sugarfreehouse_visitor_count_v1";
const SESSION_KEY = "sugarfreehouse_session_counted_v1";

function getLocalFallbackCount(): number {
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
    return count;
  } catch {
    return 1;
  }
}

/**
 * Tracks visitors via `/api/visit` (24h HTTP-only cookie + server-only Supabase RPC)
 * when Supabase is configured, falling back to a local counter in offline mode.
 */
export function useVisitorCount(): string {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    if (!isSupabaseConfigured()) {
      const localTimer = window.setTimeout(() => {
        if (active) setCount(getLocalFallbackCount());
      }, 0);
      return () => {
        active = false;
        window.clearTimeout(localTimer);
      };
    }

    (async () => {
      try {
        const res = await fetch("/api/visit", { method: "POST", cache: "no-store" });
        const json = (await res.json()) as { configured?: boolean; count?: number | null };
        if (!active) return;
        if (json.configured && typeof json.count === "number") {
          setCount(json.count);
        } else {
          setCount(getLocalFallbackCount());
        }
      } catch {
        if (active) setCount(getLocalFallbackCount());
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  return count === null ? "-----" : String(count).padStart(5, "0");
}
