"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export interface AdminSessionController {
  isAdmin: boolean;
  adminId: string | null;
  isCloudAuth: boolean;
  authLoading: boolean;
  signIn: (id: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
}

const SESSION_ADMIN_KEY = "sugarfreehouse_admin_preview_v1";
const PRESENCE_SESSION_KEY = "sugarfreehouse_presence_sid_v1";

function getOrCreatePresenceSessionId(): string {
  if (typeof window === "undefined") return "server";
  try {
    const existing = window.sessionStorage.getItem(PRESENCE_SESSION_KEY);
    if (existing) return existing;
    const sid =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `sid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(PRESENCE_SESSION_KEY, sid);
    return sid;
  } catch {
    return `sid-${Date.now()}`;
  }
}

export function emitAuthChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("sfh-auth-changed"));
  }
}

/**
 * Real Supabase Auth owner session controller (Stage 4a).
 * - When Supabase env vars are configured: authenticates via HTTP-only server cookies
 *   at `/api/auth/session` (strictly matching SUPABASE_OWNER_UID) and drives the 60s
 *   Owner Presence heartbeat (`/api/presence/heartbeat`).
 * - When unconfigured (local offline preview only): falls back to sessionStorage preview.
 */
export function useAdminSession(): AdminSessionController {
  const cloudEnabled = isSupabaseConfigured();
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminId, setAdminId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(cloudEnabled);
  const heartbeatRef = useRef<number | null>(null);

  // Hydrate initial session from server (cloud) or sessionStorage (local-only preview)
  useEffect(() => {
    let active = true;
    if (!cloudEnabled) {
      const localTimer = window.setTimeout(() => {
        if (!active) return;
        try {
          const local = window.sessionStorage.getItem(SESSION_ADMIN_KEY);
          if (local) {
            setIsAdmin(true);
            setAdminId(local);
          }
        } catch {
          // Ignore storage errors
        }
        setAuthLoading(false);
      }, 0);
      return () => {
        active = false;
        window.clearTimeout(localTimer);
      };
    }

    (async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        const json = (await res.json()) as {
          configured?: boolean;
          isAdmin?: boolean;
          email?: string | null;
        };
        if (!active) return;
        setIsAdmin(Boolean(json.isAdmin));
        setAdminId(json.isAdmin ? (json.email ?? "Owner") : null);
      } catch {
        if (!active) return;
        setIsAdmin(false);
        setAdminId(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [cloudEnabled]);

  // 60-second Owner Presence Heartbeat (pauses when tab is hidden)
  useEffect(() => {
    if (!cloudEnabled || !isAdmin) {
      if (heartbeatRef.current !== null) {
        window.clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
      }
      return;
    }

    const sessionId = getOrCreatePresenceSessionId();

    const ping = async (notifyPresence = false) => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch("/api/presence/heartbeat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
        if (res.ok && notifyPresence && typeof window !== "undefined") {
          window.dispatchEvent(new Event("sfh-presence-updated"));
        }
      } catch {
        // Ignore transient network errors
      }
    };

    void ping(true);
    heartbeatRef.current = window.setInterval(() => {
      void ping(false);
    }, 60_000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void ping(true);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      if (heartbeatRef.current !== null) {
        window.clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
      }
    };
  }, [cloudEnabled, isAdmin]);

  const signIn = useCallback(
    async (rawId: string, rawPassword: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmedId = rawId.trim();
      if (!trimmedId || !rawPassword.trim()) {
        return { ok: false, error: "Please enter both email and password." };
      }

      if (!cloudEnabled) {
        try {
          window.sessionStorage.setItem(SESSION_ADMIN_KEY, trimmedId);
        } catch {
          // Ignore storage errors
        }
        setIsAdmin(true);
        setAdminId(trimmedId);
        emitAuthChanged();
        return { ok: true };
      }

      try {
        const res = await fetch("/api/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: trimmedId, password: rawPassword }),
        });
        const json = (await res.json()) as { ok?: boolean; email?: string; error?: string };
        if (!res.ok || !json.ok) {
          return { ok: false, error: json.error ?? "Sign in failed." };
        }

        // Send immediate heartbeat so About Me flips to Online right away
        const sessionId = getOrCreatePresenceSessionId();
        try {
          await fetch("/api/presence/heartbeat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId }),
          });
        } catch {
          // Non-fatal
        }

        setIsAdmin(true);
        setAdminId(json.email ?? trimmedId);
        emitAuthChanged();
        return { ok: true };
      } catch {
        return { ok: false, error: "Network error while signing in." };
      }
    },
    [cloudEnabled],
  );

  const signOut = useCallback(async () => {
    if (!cloudEnabled) {
      try {
        window.sessionStorage.removeItem(SESSION_ADMIN_KEY);
      } catch {
        // Ignore storage errors
      }
      setIsAdmin(false);
      setAdminId(null);
      emitAuthChanged();
      return;
    }

    try {
      const sessionId = getOrCreatePresenceSessionId();
      await fetch("/api/presence/heartbeat", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
    } catch {
      // Ignore presence cleanup errors
    }

    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } catch {
      // Ignore network errors
    }

    setIsAdmin(false);
    setAdminId(null);
    emitAuthChanged();
  }, [cloudEnabled]);

  return {
    isAdmin,
    adminId,
    isCloudAuth: cloudEnabled,
    authLoading,
    signIn,
    signOut,
  };
}
