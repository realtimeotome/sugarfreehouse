"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { UpdateLogItem } from "@/data/updates";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_REFETCH_COOLDOWN_MS = 5 * 60_000;

async function loadUpdatesFromApi(
  signal?: AbortSignal,
  bypassCache = false,
): Promise<UpdateLogItem[] | null> {
  try {
    const res = await fetch("/api/updates", {
      cache: IS_DEV || bypassCache ? "no-store" : "default",
      signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { updates?: UpdateLogItem[] };
    return Array.isArray(json.updates) ? json.updates : null;
  } catch {
    return null;
  }
}

export function useUpdateLogs() {
  const [updates, setUpdates] = useState<UpdateLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const lastFetchedAtRef = useRef<number>(0);

  const refreshUpdates = useCallback(async () => {
    const items = await loadUpdatesFromApi(undefined, true);
    lastFetchedAtRef.current = Date.now();
    if (items && items.length > 0) {
      setUpdates(items);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function sync() {
      const items = await loadUpdatesFromApi(controller.signal, false);
      if (controller.signal.aborted) return;
      lastFetchedAtRef.current = Date.now();
      if (items && items.length > 0) {
        setUpdates(items);
      }
      setLoading(false);
    }

    void sync();

    // In development, refresh on tab focus and poll every 30s for instant git log updates.
    // In production (Vercel), respect the 5-minute CDN cache and avoid background polling.
    const handleFocus = () => {
      if (IS_DEV || Date.now() - lastFetchedAtRef.current >= PROD_REFETCH_COOLDOWN_MS) {
        void sync();
      }
    };
    window.addEventListener("focus", handleFocus);

    const timer = IS_DEV
      ? setInterval(() => {
          void sync();
        }, 30_000)
      : null;

    return () => {
      controller.abort();
      window.removeEventListener("focus", handleFocus);
      if (timer) clearInterval(timer);
    };
  }, []);

  return {
    updates,
    loading,
    refreshUpdates,
  };
}
