import { NextResponse } from "next/server";
import { asStringArray, mapRowFromDb, toMs, type ArchiveSlug } from "@/lib/supabase/archiveMapper";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  createSupabaseServerClient,
  getVerifiedOwner,
  PRIVATE_NO_STORE_HEADERS,
} from "@/lib/supabase/server";

const ARCHIVE_TABLES: {
  slug: Exclude<ArchiveSlug, "routines">;
  table: string;
  backupKey: string;
  tagKey?: string;
}[] = [
  { slug: "movies", table: "movies", backupKey: "sugarfreehouse_movies_v1", tagKey: "sugarfreehouse_movie_custom_tags_v1" },
  { slug: "books", table: "books", backupKey: "sugarfreehouse_books_v1", tagKey: "sugarfreehouse_book_custom_tags_v1" },
  { slug: "foods", table: "foods", backupKey: "sugarfreehouse_foods_v1", tagKey: "sugarfreehouse_food_custom_tags_v1" },
  { slug: "recipes", table: "recipes", backupKey: "sugarfreehouse_recipes_v1", tagKey: "sugarfreehouse_recipe_custom_tags_v1" },
  { slug: "beauty", table: "beauty_items", backupKey: "sugarfreehouse_beauty_v1", tagKey: "sugarfreehouse_beauty_custom_tags_v1" },
  { slug: "works", table: "works", backupKey: "sugarfreehouse_works_v1", tagKey: "sugarfreehouse_work_custom_tags_v1" },
  { slug: "diary", table: "diary_entries", backupKey: "sugarfreehouse_diary_v1", tagKey: "sugarfreehouse_diary_custom_tags_v1" },
  { slug: "closet", table: "closet_items", backupKey: "sugarfreehouse_closet_v1", tagKey: "sugarfreehouse_closet_custom_tags_v1" },
  { slug: "lookbook", table: "lookbook_entries", backupKey: "sugarfreehouse_lookbook_v1", tagKey: "sugarfreehouse_lookbook_custom_tags_v1" },
  { slug: "memos", table: "quick_memos", backupKey: "sugarfreehouse_memos_v1" },
];

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/**
 * Owner-only full cloud backup exporter.
 * Reads latest Supabase data across all archives (including Private items), routines,
 * calendar events, guestbook, custom tags, and visitor stats — identical across MacBook & iPad.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, configured: false, error: "Supabase not configured." },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const owner = await getVerifiedOwner();
  if (!owner.isOwner) {
    return NextResponse.json(
      { ok: false, error: "Owner login required." },
      { status: 401, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "Supabase unavailable." },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  try {
    const [
      archiveResults,
      tagsRes,
      routinesRes,
      todosRes,
      logsRes,
      calRes,
      gbEntriesRes,
      gbRepliesRes,
      statsRes,
    ] = await Promise.all([
      Promise.all(
        ARCHIVE_TABLES.map((entry) =>
          supabase.from(entry.table).select("*").order("created_at", { ascending: false }),
        ),
      ),
      supabase.from("custom_tags").select("archive_key, tag"),
      supabase.from("routines").select("*").order("created_at", { ascending: true }),
      supabase.from("routine_todos").select("*").order("created_at", { ascending: false }),
      supabase.from("routine_daily_logs").select("*"),
      supabase
        .from("calendar_events")
        .select("id, date_key, time, title, is_public, created_at")
        .order("time", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("guestbook_entries")
        .select("id, author, message, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("guestbook_replies")
        .select("id, entry_id, author, message, is_owner_reply, created_at")
        .order("created_at", { ascending: true }),
      supabase.from("site_stats").select("count").eq("key", "visitors").maybeSingle(),
    ]);

    const failedError =
      archiveResults.find((r) => r.error)?.error ??
      tagsRes.error ??
      routinesRes.error ??
      todosRes.error ??
      logsRes.error ??
      calRes.error ??
      gbEntriesRes.error ??
      gbRepliesRes.error;

    if (failedError) {
      return NextResponse.json(
        { ok: false, error: "Failed to read all cloud tables for backup." },
        { status: 500, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    const data: Record<string, unknown> = {};
    let totalRecords = 0;

    // 1. Standard 10 archives
    ARCHIVE_TABLES.forEach((meta, idx) => {
      const rows = (archiveResults[idx]?.data ?? []).map((r) =>
        mapRowFromDb(meta.slug, r as Record<string, unknown>, true),
      );
      data[meta.backupKey] = rows;
      totalRecords += rows.length;
    });

    // 2. Custom tags grouped by archive_key
    const tagsByKey = new Map<string, string[]>();
    for (const row of tagsRes.data ?? []) {
      const arch = String(row.archive_key ?? "");
      const tag = String(row.tag ?? "").trim();
      if (!arch || !tag) continue;
      const list = tagsByKey.get(arch) ?? [];
      list.push(tag);
      tagsByKey.set(arch, list);
    }
    for (const meta of ARCHIVE_TABLES) {
      if (meta.tagKey) {
        data[meta.tagKey] = tagsByKey.get(meta.slug) ?? [];
      }
    }

    // 3. Routines + Todos + Daily Logs
    const routines = (routinesRes.data ?? []).map((r, idx) => ({
      id: String(r.id),
      title: String(r.title),
      slot: r.slot === "anytime" ? "daily" : String(r.slot),
      category: String(r.category ?? "etc"),
      daysOfWeek: Array.isArray(r.repeat_days) ? r.repeat_days : [0, 1, 2, 3, 4, 5, 6],
      timerMinutes: typeof r.duration_min === "number" ? r.duration_min : null,
      note: String(r.note ?? ""),
      visibility: r.visibility === "public" ? "public" : "private",
      order: idx,
      createdAt: toMs(r.created_at),
    }));
    data["sugarfreehouse_routines_v1"] = routines;
    totalRecords += routines.length;

    const todos = (todosRes.data ?? []).map((t) => ({
      id: String(t.id),
      title: String(t.title),
      targetDate: String(t.due_date),
      completed: Boolean(t.completed),
      category: "etc",
      visibility: t.visibility === "public" ? "public" : "private",
      createdAt: toMs(t.created_at),
    }));
    data["sugarfreehouse_routine_todos_v1"] = todos;
    totalRecords += todos.length;

    const routineLogs: Record<string, unknown> = {};
    for (const l of logsRes.data ?? []) {
      let condition: unknown = undefined;
      const rawNote = String(l.condition_note ?? "").trim();
      if (rawNote) {
        try {
          condition = JSON.parse(rawNote);
        } catch {
          condition = {
            mood: null,
            memo: rawNote,
            visibility: l.is_note_public ? "public" : "private",
          };
        }
      }
      routineLogs[String(l.date_key)] = {
        completedIds: asStringArray(l.completed_ids),
        skippedIds: asStringArray(l.skipped_ids),
        ...(condition ? { condition } : {}),
      };
    }
    data["sugarfreehouse_routine_logs_v1"] = routineLogs;

    // 4. Calendar Events
    const calendarEvents: Record<string, unknown[]> = {};
    for (const row of calRes.data ?? []) {
      const dateKey = String(row.date_key);
      if (!calendarEvents[dateKey]) calendarEvents[dateKey] = [];
      calendarEvents[dateKey].push({
        id: String(row.id),
        title: String(row.title),
        time: row.time || undefined,
        visibility: row.is_public ? "public" : "private",
      });
      totalRecords += 1;
    }
    data["sugarfreehouse_calendar_events_v1"] = calendarEvents;

    // 5. Guestbook + Replies
    const repliesByEntry = new Map<string, unknown[]>();
    for (const r of gbRepliesRes.data ?? []) {
      const entryId = String(r.entry_id);
      const list = repliesByEntry.get(entryId) ?? [];
      list.push({
        id: String(r.id),
        author: String(r.author),
        message: String(r.message),
        date: formatShortDate(String(r.created_at ?? "")),
        isOwnerReply: Boolean(r.is_owner_reply),
      });
      repliesByEntry.set(entryId, list);
    }
    const guestbook = (gbEntriesRes.data ?? []).map((e) => ({
      id: String(e.id),
      author: String(e.author),
      message: String(e.message),
      date: formatShortDate(String(e.created_at ?? "")),
      replies: repliesByEntry.get(String(e.id)) ?? [],
    }));
    data["sugarfreehouse_guestbook_v1"] = guestbook;
    totalRecords += guestbook.length;

    const payload = {
      app: "SUGARFREEHOUSE",
      schemaVersion: 1,
      source: "supabase",
      exportedAt: new Date().toISOString(),
      totalRecords,
      meta: {
        visitorCount: typeof statsRes.data?.count === "number" ? statsRes.data.count : 0,
      },
      data,
    };

    return NextResponse.json(payload, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    console.error("[backup/export] failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { ok: false, error: "Unexpected error while building cloud backup." },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
}
