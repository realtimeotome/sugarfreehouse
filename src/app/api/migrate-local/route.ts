import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { mapItemToDb } from "@/lib/supabase/archiveMapper";
import {
  createSupabaseServerClient,
  getVerifiedOwner,
  isSameOriginRequest,
  PRIVATE_NO_STORE_HEADERS,
} from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_TOTAL_ROWS = 5000;

/**
 * Generates a deterministic RFC-4122-shaped UUID v5-like ID for legacy non-UUID seed IDs
 * so re-importing the same backup never creates duplicate rows on repeated runs.
 */
function ensureDeterministicUuid(scope: string, raw: unknown): string {
  if (typeof raw === "string" && UUID_RE.test(raw)) return raw;
  const seed = typeof raw === "string" && raw.trim() ? `${scope}:${raw.trim()}` : null;
  if (!seed) return crypto.randomUUID();

  const hash = crypto.createHash("sha256").update(seed).digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Owner-only safe cloud merge endpoint:
 * Merges a SUGARFREEHOUSE JSON backup into Supabase using `ignoreDuplicates: true`
 * so existing newer cloud records are NEVER overwritten, and reports any per-table failures.
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden origin." },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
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

  let body: { data?: Record<string, unknown> };
  try {
    body = (await request.json()) as { data?: Record<string, unknown> };
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid backup JSON payload." },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const data = body.data;
  if (!data || typeof data !== "object") {
    return NextResponse.json(
      { ok: false, error: "Missing backup data object." },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  let migratedCount = 0;
  let totalAttempted = 0;
  const failedTables: string[] = [];

  const archiveMappings = [
    { key: "sugarfreehouse_movies_v1", tagKey: "sugarfreehouse_movie_custom_tags_v1", slug: "movies", table: "movies" },
    { key: "sugarfreehouse_books_v1", tagKey: "sugarfreehouse_book_custom_tags_v1", slug: "books", table: "books" },
    { key: "sugarfreehouse_foods_v1", tagKey: "sugarfreehouse_food_custom_tags_v1", slug: "foods", table: "foods" },
    { key: "sugarfreehouse_recipes_v1", tagKey: "sugarfreehouse_recipe_custom_tags_v1", slug: "recipes", table: "recipes" },
    { key: "sugarfreehouse_beauty_v1", tagKey: "sugarfreehouse_beauty_custom_tags_v1", slug: "beauty", table: "beauty_items" },
    { key: "sugarfreehouse_works_v1", tagKey: "sugarfreehouse_work_custom_tags_v1", slug: "works", table: "works" },
    { key: "sugarfreehouse_diary_v1", tagKey: "sugarfreehouse_diary_custom_tags_v1", slug: "diary", table: "diary_entries" },
    { key: "sugarfreehouse_closet_v1", tagKey: "sugarfreehouse_closet_custom_tags_v1", slug: "closet", table: "closet_items" },
    { key: "sugarfreehouse_lookbook_v1", tagKey: "sugarfreehouse_lookbook_custom_tags_v1", slug: "lookbook", table: "lookbook_entries" },
    { key: "sugarfreehouse_memos_v1", tagKey: null, slug: "memos", table: "quick_memos" },
  ] as const;

  for (const m of archiveMappings) {
    const rawList = data[m.key];
    if (Array.isArray(rawList) && rawList.length > 0) {
      totalAttempted += rawList.length;
      if (totalAttempted > MAX_TOTAL_ROWS) {
        return NextResponse.json(
          { ok: false, error: `Backup exceeds maximum ${MAX_TOTAL_ROWS} rows per import.` },
          { status: 413, headers: PRIVATE_NO_STORE_HEADERS },
        );
      }

      const rows = rawList
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
        .map((item) =>
          mapItemToDb(m.slug, { ...item, id: ensureDeterministicUuid(m.slug, item.id) }),
        );

      if (rows.length > 0) {
        const { error } = await supabase
          .from(m.table)
          .upsert(rows, { onConflict: "id", ignoreDuplicates: true });
        if (error) {
          failedTables.push(m.table);
        } else {
          migratedCount += rows.length;
        }
      }
    }

    if (m.tagKey) {
      const rawTags = data[m.tagKey];
      if (Array.isArray(rawTags) && rawTags.length > 0) {
        const tagRows = Array.from(
          new Set(
            rawTags
              .map((t) => String(t).trim().toLowerCase().replace(/^#+/, "").slice(0, 60))
              .filter(Boolean),
          ),
        ).map((tag) => ({ archive_key: m.slug, tag }));

        if (tagRows.length > 0) {
          const { error } = await supabase
            .from("custom_tags")
            .upsert(tagRows, { onConflict: "archive_key,tag", ignoreDuplicates: true });
          if (error) failedTables.push(`custom_tags:${m.slug}`);
        }
      }
    }
  }

  // Routines + Todos + Daily Logs
  const validRoutineCats = new Set(["skincare", "body", "health", "study", "home", "etc"]);
  const routineIdMap = new Map<string, string>();
  const rawRoutines = data["sugarfreehouse_routines_v1"];
  if (Array.isArray(rawRoutines) && rawRoutines.length > 0) {
    const rows = rawRoutines
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === "object"))
      .map((r) => {
        const oldId = String(r.id ?? "");
        const nextId = ensureDeterministicUuid("routine", oldId);
        if (oldId) routineIdMap.set(oldId, nextId);
        const rawSlot = String(r.slot ?? "daily");
        const dbSlot =
          rawSlot === "daily"
            ? "anytime"
            : ["am", "pm", "anytime", "weekly"].includes(rawSlot)
              ? rawSlot
              : "anytime";
        const rawCat = String(r.category ?? "etc").toLowerCase();
        return {
          id: nextId,
          title: String(r.title ?? ""),
          slot: dbSlot,
          category: validRoutineCats.has(rawCat) ? rawCat : "etc",
          repeat_days: Array.isArray(r.daysOfWeek) ? r.daysOfWeek : [0, 1, 2, 3, 4, 5, 6],
          duration_min: typeof r.timerMinutes === "number" ? r.timerMinutes : null,
          note: String(r.note ?? ""),
          visibility: r.visibility === "public" ? "public" : "private",
          archived: false,
        };
      });
    const { error } = await supabase
      .from("routines")
      .upsert(rows, { onConflict: "id", ignoreDuplicates: true });
    if (error) failedTables.push("routines");
    else migratedCount += rows.length;
  }

  const rawTodos = data["sugarfreehouse_routine_todos_v1"];
  if (Array.isArray(rawTodos) && rawTodos.length > 0) {
    const rows = rawTodos
      .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === "object"))
      .map((t) => ({
        id: ensureDeterministicUuid("routine_todo", t.id),
        title: String(t.title ?? ""),
        due_date: String(t.targetDate ?? t.dueDate ?? ""),
        completed: Boolean(t.completed),
        visibility: t.visibility === "public" ? "public" : "private",
      }));
    const { error } = await supabase
      .from("routine_todos")
      .upsert(rows, { onConflict: "id", ignoreDuplicates: true });
    if (error) failedTables.push("routine_todos");
    else migratedCount += rows.length;
  }

  const rawLogs = data["sugarfreehouse_routine_logs_v1"];
  if (rawLogs && typeof rawLogs === "object" && !Array.isArray(rawLogs)) {
    const rows = Object.entries(rawLogs as Record<string, unknown>)
      .filter(([dateKey, val]) => /^\d{4}-\d{2}-\d{2}$/.test(dateKey) && val && typeof val === "object")
      .map(([dateKey, val]) => {
        const log = val as Record<string, unknown>;
        const remap = (arr: unknown) =>
          Array.isArray(arr)
            ? arr.map((id) => routineIdMap.get(String(id)) ?? String(id)).filter(Boolean)
            : [];
        const cond = log.condition as { visibility?: unknown } | undefined;
        return {
          date_key: dateKey,
          completed_ids: remap(log.completedIds),
          skipped_ids: remap(log.skippedIds),
          condition_note: cond ? JSON.stringify(cond) : "",
          is_note_public: cond?.visibility === "public",
          updated_at: new Date().toISOString(),
        };
      });
    if (rows.length > 0) {
      const { error } = await supabase
        .from("routine_daily_logs")
        .upsert(rows, { onConflict: "date_key", ignoreDuplicates: true });
      if (error) failedTables.push("routine_daily_logs");
    }
  }

  // Calendar Events
  const rawCal = data["sugarfreehouse_calendar_events_v1"];
  if (rawCal && typeof rawCal === "object" && !Array.isArray(rawCal)) {
    const calRows: Record<string, unknown>[] = [];
    for (const [dateKey, list] of Object.entries(rawCal as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !Array.isArray(list)) continue;
      for (const ev of list) {
        if (!ev || typeof ev !== "object") continue;
        const item = ev as Record<string, unknown>;
        calRows.push({
          id: ensureDeterministicUuid(`cal:${dateKey}`, item.id),
          date_key: dateKey,
          title: String(item.title ?? "").slice(0, 120),
          time: typeof item.time === "string" && item.time ? item.time : "00:00",
          is_public: item.visibility === "public",
        });
      }
    }
    if (calRows.length > 0) {
      const { error } = await supabase
        .from("calendar_events")
        .upsert(calRows, { onConflict: "id", ignoreDuplicates: true });
      if (error) failedTables.push("calendar_events");
      else migratedCount += calRows.length;
    }
  }

  if (failedTables.length > 0) {
    return NextResponse.json(
      {
        ok: false,
        partial: migratedCount > 0,
        migratedCount,
        failedTables,
        error: `Some tables failed to merge: ${failedTables.join(", ")}`,
      },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { ok: true, migratedCount },
    { headers: PRIVATE_NO_STORE_HEADERS },
  );
}
