import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { mapItemToDb } from "@/lib/supabase/archiveMapper";
import { createSupabaseServerClient, getVerifiedOwner } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function ensureUuid(raw: unknown): string {
  if (typeof raw === "string" && UUID_RE.test(raw)) return raw;
  return crypto.randomUUID();
}

/**
 * Owner-only one-click migration endpoint:
 * Uploads existing localStorage JSON backup payload into Supabase tables cleanly,
 * normalizing any legacy seed IDs into real UUIDs.
 */
export async function POST(request: Request) {
  const owner = await getVerifiedOwner();
  if (!owner.isOwner) {
    return NextResponse.json({ ok: false, error: "Owner login required." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase unavailable." }, { status: 503 });
  }

  let body: { data?: Record<string, unknown> };
  try {
    body = (await request.json()) as { data?: Record<string, unknown> };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid backup JSON payload." }, { status: 400 });
  }

  const data = body.data;
  if (!data || typeof data !== "object") {
    return NextResponse.json({ ok: false, error: "Missing backup data object." }, { status: 400 });
  }

  let migratedCount = 0;

  const archiveMappings = [
    { key: "sugarfreehouse_movies_v1", slug: "movies", table: "movies" },
    { key: "sugarfreehouse_books_v1", slug: "books", table: "books" },
    { key: "sugarfreehouse_foods_v1", slug: "foods", table: "foods" },
    { key: "sugarfreehouse_recipes_v1", slug: "recipes", table: "recipes" },
    { key: "sugarfreehouse_beauty_v1", slug: "beauty", table: "beauty_items" },
    { key: "sugarfreehouse_works_v1", slug: "works", table: "works" },
    { key: "sugarfreehouse_diary_v1", slug: "diary", table: "diary_entries" },
    { key: "sugarfreehouse_closet_v1", slug: "closet", table: "closet_items" },
    { key: "sugarfreehouse_lookbook_v1", slug: "lookbook", table: "lookbook_entries" },
    { key: "sugarfreehouse_memos_v1", slug: "memos", table: "quick_memos" },
  ] as const;

  for (const m of archiveMappings) {
    const rawList = data[m.key];
    if (!Array.isArray(rawList) || rawList.length === 0) continue;

    const rows = rawList
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item) => mapItemToDb(m.slug, { ...item, id: ensureUuid(item.id) }));

    if (rows.length > 0) {
      const { error } = await supabase.from(m.table).upsert(rows, { onConflict: "id" });
      if (!error) migratedCount += rows.length;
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
        const nextId = ensureUuid(oldId);
        if (oldId) routineIdMap.set(oldId, nextId);
        const rawSlot = String(r.slot ?? "daily");
        const dbSlot = rawSlot === "daily" ? "anytime" : ["am", "pm", "anytime", "weekly"].includes(rawSlot) ? rawSlot : "anytime";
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
    const { error } = await supabase.from("routines").upsert(rows, { onConflict: "id" });
    if (!error) migratedCount += rows.length;
  }

  const rawTodos = data["sugarfreehouse_routine_todos_v1"];
  if (Array.isArray(rawTodos) && rawTodos.length > 0) {
    const rows = rawTodos
      .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === "object"))
      .map((t) => ({
        id: ensureUuid(t.id),
        title: String(t.title ?? ""),
        due_date: String(t.targetDate ?? t.dueDate ?? ""),
        completed: Boolean(t.completed),
        visibility: t.visibility === "public" ? "public" : "private",
      }));
    const { error } = await supabase.from("routine_todos").upsert(rows, { onConflict: "id" });
    if (!error) migratedCount += rows.length;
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
      await supabase.from("routine_daily_logs").upsert(rows, { onConflict: "date_key" });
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
          id: ensureUuid(item.id),
          date_key: dateKey,
          title: String(item.title ?? "").slice(0, 120),
          time: typeof item.time === "string" && item.time ? item.time : "00:00",
          is_public: item.visibility === "public",
        });
      }
    }
    if (calRows.length > 0) {
      const { error } = await supabase.from("calendar_events").upsert(calRows, { onConflict: "id" });
      if (!error) migratedCount += calRows.length;
    }
  }

  return NextResponse.json({ ok: true, migratedCount });
}
