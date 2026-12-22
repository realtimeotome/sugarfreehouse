"use client";

import { useCallback, useEffect, useState } from "react";

export interface OwnerPresenceState {
  online: boolean;
  country: string | null;
}

/**
 * Visitor-facing Owner Presence hook.
 * Polls `/api/presence` once on mount and every 60 seconds (single unified polling).
 * Server returns ONLY `{ online, country }` — never session IDs or timestamps.
 */
export function useOwnerPresence(): OwnerPresenceState {
  const [presence, setPresence] = useState<OwnerPresenceState>({
    online: true,
    country: "Kr",
  });

  const refresh = useCallback(async () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    try {
      const res = await fetch("/api/presence", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        configured?: boolean;
        online?: boolean;
        country?: string | null;
      };
      if (json.configured) {
        setPresence({
          online: Boolean(json.online),
          country: json.online ? (json.country ?? "Kr") : null,
        });
      }
    } catch {
      // Keep last known presence on transient error
    }
  }, []);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void refresh();
    }, 0);
    const timer = window.setInterval(() => {
      void refresh();
    }, 60_000);

    const onAuthChanged = () => {
      void refresh();
    };
    window.addEventListener("sfh-auth-changed", onAuthChanged);
    window.addEventListener("sfh-presence-updated", onAuthChanged);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
      window.removeEventListener("sfh-auth-changed", onAuthChanged);
      window.removeEventListener("sfh-presence-updated", onAuthChanged);
    };
  }, [refresh]);

  return presence;
}
