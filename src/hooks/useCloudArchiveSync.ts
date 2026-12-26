"use client";

import { useCallback, useEffect } from "react";
import { reportStorageWarning } from "@/lib/localStorageSafety";
import type { ArchiveSlug } from "@/lib/supabase/archiveMapper";
import {
  addCloudTag,
  deleteCloudItem,
  fetchCloudArchive,
  upsertCloudItem,
} from "@/lib/supabase/cloudArchiveClient";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type StandardArchiveSlug = Exclude<ArchiveSlug, "routines">;

/**
 * Shared cloud sync bridge for standard list-based archives.
 * - Hydrates from `/api/archives/[slug]` (RLS-enforced) on mount & on auth state changes.
 * - Propagates server-normalized items (e.g. updated R2 URLs after Private <-> Public moves)
 *   back into client state via `onItemSynced`.
 */
export function useCloudArchiveSync<T extends { id: string }>(
  slug: StandardArchiveSlug,
  onHydrate: (items: T[], customTags: string[]) => void,
  onItemSynced?: (saved: T) => void,
) {
  const cloudEnabled = isSupabaseConfigured();

  const refreshFromCloud = useCallback(async () => {
    if (!cloudEnabled) return;
    const res = await fetchCloudArchive<T>(slug);
    if (res && res.configured) {
      onHydrate(res.items, res.customTags);
    }
  }, [cloudEnabled, slug, onHydrate]);

  useEffect(() => {
    if (!cloudEnabled) return;
    const initialTimer = window.setTimeout(() => {
      void refreshFromCloud();
    }, 0);
    const onAuthChanged = () => {
      void refreshFromCloud();
    };
    window.addEventListener("sfh-auth-changed", onAuthChanged);
    return () => {
      window.clearTimeout(initialTimer);
      window.removeEventListener("sfh-auth-changed", onAuthChanged);
    };
  }, [cloudEnabled, refreshFromCloud]);

  const syncUpsert = useCallback(
    async (item: T) => {
      if (!cloudEnabled) return;
      const saved = await upsertCloudItem<T>(slug, item);
      if (!saved) {
        reportStorageWarning(`Could not save to Supabase (${slug}). Check your Owner login.`);
        return;
      }
      onItemSynced?.(saved);
    },
    [cloudEnabled, slug, onItemSynced],
  );

  const syncDelete = useCallback(
    async (id: string) => {
      if (!cloudEnabled) return;
      const ok = await deleteCloudItem(slug, id);
      if (!ok) {
        reportStorageWarning(`Could not delete from Supabase (${slug}). Check your Owner login.`);
      }
    },
    [cloudEnabled, slug],
  );

  const syncAddTag = useCallback(
    async (tag: string) => {
      if (!cloudEnabled) return;
      await addCloudTag(slug, tag);
    },
    [cloudEnabled, slug],
  );

  return { cloudEnabled, syncUpsert, syncDelete, syncAddTag, refreshFromCloud };
}
