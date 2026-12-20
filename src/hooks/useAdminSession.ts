"use client";

import { useCallback, useSyncExternalStore } from "react";

export interface AdminSessionController {
  isAdmin: boolean;
  adminId: string | null;
  signIn: (id: string, password: string) => { ok: boolean; error?: string };
  signOut: () => void;
}

const SESSION_ADMIN_KEY = "sugarfreehouse_admin_preview_v1";
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribeAdmin(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getClientAdminId(): string | null {
  try {
    return window.sessionStorage.getItem(SESSION_ADMIN_KEY);
  } catch {
    return null;
  }
}

function getServerAdminId(): string | null {
  return null;
}

/**
 * Admin auth skeleton (UI + session state ready, hydration-safe).
 * Later, replace `signIn` and `signOut` with `supabase.auth.signInWithPassword` / `supabase.auth.signOut`.
 */
export function useAdminSession(): AdminSessionController {
  const adminId = useSyncExternalStore(
    subscribeAdmin,
    getClientAdminId,
    getServerAdminId,
  );

  const signIn = useCallback((rawId: string, rawPassword: string) => {
    const trimmedId = rawId.trim();
    if (!trimmedId || !rawPassword.trim()) {
      return { ok: false, error: "Please enter both ID and password." };
    }

    // Preview skeleton: stores local preview session until Supabase Auth is wired up
    try {
      window.sessionStorage.setItem(SESSION_ADMIN_KEY, trimmedId);
    } catch {
      // Ignore storage errors
    }
    emitChange();
    return { ok: true };
  }, []);

  const signOut = useCallback(() => {
    try {
      window.sessionStorage.removeItem(SESSION_ADMIN_KEY);
    } catch {
      // Ignore storage errors
    }
    emitChange();
  }, []);

  return {
    isAdmin: adminId !== null,
    adminId,
    signIn,
    signOut,
  };
}
