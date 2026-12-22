"use client";

import type { ArchiveSlug } from "@/lib/supabase/archiveMapper";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function fetchCloudArchive<T>(slug: Exclude<ArchiveSlug, "routines">): Promise<{
  configured: boolean;
  items: T[];
  customTags: string[];
} | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const res = await fetch(`/api/archives/${slug}`, { cache: "no-store" });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      configured?: boolean;
      items?: T[];
      customTags?: string[];
    };
    if (!json.configured) return null;
    return {
      configured: true,
      items: Array.isArray(json.items) ? json.items : [],
      customTags: Array.isArray(json.customTags) ? json.customTags : [],
    };
  } catch {
    return null;
  }
}

export async function upsertCloudItem<T>(
  slug: Exclude<ArchiveSlug, "routines">,
  item: T,
): Promise<T | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const res = await fetch(`/api/archives/${slug}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ item }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { ok?: boolean; item?: T };
    return json.ok && json.item ? json.item : null;
  } catch {
    return null;
  }
}

export async function deleteCloudItem(
  slug: Exclude<ArchiveSlug, "routines">,
  id: string,
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const res = await fetch(`/api/archives/${slug}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function addCloudTag(
  slug: Exclude<ArchiveSlug, "routines">,
  tag: string,
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const res = await fetch(`/api/archives/${slug}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "addTag", tag }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
