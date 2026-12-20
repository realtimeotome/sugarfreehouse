"use client";

import { useCallback, useEffect, useState } from "react";
import type { UpdateLogItem } from "@/data/updates";

async function loadUpdatesFromApi(signal?: AbortSignal): Promise<UpdateLogItem[] | null> {
  try {
    const res = await fetch("/api/updates", {
      cache: "no-store",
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

  const refreshUpdates = useCallback(async () => {
    const items = await loadUpdatesFromApi();
    if (items && items.length > 0) {
      setUpdates(items);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function sync() {
      const items = await loadUpdatesFromApi(controller.signal);
      if (controller.signal.aborted) return;
      if (items && items.length > 0) {
        setUpdates(items);
      }
      setLoading(false);
    }

    void sync();

    // Refresh immediately whenever the user returns to this tab
    const handleFocus = () => {
      void sync();
    };
    window.addEventListener("focus", handleFocus);

    // Poll gently every 30s so new commits show up automatically
    const timer = setInterval(() => {
      void sync();
    }, 30_000);

    return () => {
      controller.abort();
      window.removeEventListener("focus", handleFocus);
      clearInterval(timer);
    };
  }, []);

  return {
    updates,
    loading,
    refreshUpdates,
  };
}
