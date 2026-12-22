"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getPublicSupabaseConfig } from "./env";

let cachedClient: SupabaseClient | null = null;

/**
 * Returns a singleton browser Supabase client when public env vars are configured,
 * or null in pure-local (pre-Supabase) mode.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (cachedClient) return cachedClient;

  const cfg = getPublicSupabaseConfig();
  if (!cfg) return null;

  cachedClient = createBrowserClient(cfg.url, cfg.publishableKey);
  return cachedClient;
}
