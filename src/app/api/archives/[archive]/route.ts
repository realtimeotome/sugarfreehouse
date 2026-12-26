import { NextResponse } from "next/server";
import {
  deleteR2ObjectByUrl,
  parseManagedR2Url,
  syncR2ObjectVisibility,
  type MediaVisibility,
} from "@/lib/r2/client";
import {
  asStringArray,
  mapItemToDb,
  mapRowFromDb,
  toMs,
  UUID_RE,
  type ArchiveSlug,
} from "@/lib/supabase/archiveMapper";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  getVerifiedOwner,
  isSameOriginRequest,
  PRIVATE_NO_STORE_HEADERS,
} from "@/lib/supabase/server";

const TABLE_BY_SLUG: Record<Exclude<ArchiveSlug, "routines">, string> = {
  movies: "movies",
  books: "books",
  foods: "foods",
  recipes: "recipes",
  beauty: "beauty_items",
  works: "works",
  diary: "diary_entries",
  closet: "closet_items",
  lookbook: "lookbook_entries",
  memos: "quick_memos",
};

const IMAGE_COL_BY_SLUG: Partial<Record<Exclude<ArchiveSlug, "routines">, string>> = {
  movies: "poster_url",
  books: "cover_url",
  foods: "photo_url",
  recipes: "photo_url",
  beauty: "photo_url",
  works: "media_url",
  diary: "photo_url",
  closet: "photo_url",
  lookbook: "photo_url",
};

async function deleteR2IfUnreferenced(
  supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>,
  table: string,
  imgCol: string,
  imageUrl: string,
): Promise<void> {
  const ref = parseManagedR2Url(imageUrl);
  if (!ref) return;

  const { count, error } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq(imgCol, imageUrl);

  if (!error && (count ?? 0) === 0) {
    await deleteR2ObjectByUrl(imageUrl);
  }
}

const VISIBILITY_SCOPED_SLUGS = new Set<Exclude<ArchiveSlug, "routines">>([
  "works",
  "diary",
  "closet",
  "lookbook",
]);

function parseSlug(raw: string): ArchiveSlug | null {
  if (raw === "routines") return "routines";
  if (raw in TABLE_BY_SLUG) return raw as ArchiveSlug;
  return null;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ archive: string }> },
) {
  const { archive } = await context.params;
  const slug = parseSlug(archive);
  if (!slug) {
    return NextResponse.json({ error: "Unknown archive" }, { status: 404 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ configured: false, items: [], customTags: [] });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ configured: false, items: [], customTags: [] });
  }

  const owner = await getVerifiedOwner();

  if (slug === "routines") {
    const [{ data: routineRows, error: rErr }, { data: todoRows, error: tErr }] = await Promise.all([
      supabase.from("routines").select("*").order("created_at", { ascending: true }),
      supabase.from("routine_todos").select("*").order("created_at", { ascending: false }),
    ]);

    if (rErr || tErr) {
      return NextResponse.json({ configured: true, error: "DB read failed" }, { status: 500 });
    }

    const routines = (routineRows ?? []).map((r, idx) => ({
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

    const todos = (todoRows ?? []).map((t) => ({
      id: String(t.id),
      title: String(t.title),
      targetDate: String(t.due_date),
      completed: Boolean(t.completed),
      category: "etc",
      visibility: t.visibility === "public" ? "public" : "private",
      createdAt: toMs(t.created_at),
    }));

    const parseCondition = (rawNote: unknown, isPublicNote: boolean) => {
      const str = String(rawNote ?? "").trim();
      if (!str) return undefined;
      try {
        const parsed = JSON.parse(str) as {
          mood?: string | null;
          memo?: string;
          visibility?: string;
        };
        if (parsed && typeof parsed === "object") {
          return {
            mood: parsed.mood ?? null,
            memo: String(parsed.memo ?? ""),
            visibility: parsed.visibility === "public" || isPublicNote ? "public" : "private",
          };
        }
      } catch {
        // Plain text fallback
      }
      return { mood: null, memo: str, visibility: isPublicNote ? "public" : "private" };
    };

    const logs: Record<
      string,
      {
        completedIds: string[];
        skippedIds: string[];
        condition?: { mood: string | null; memo: string; visibility: string };
      }
    > = {};

    if (owner.isOwner) {
      const { data: logRows } = await supabase.from("routine_daily_logs").select("*");
      for (const l of logRows ?? []) {
        logs[String(l.date_key)] = {
          completedIds: asStringArray(l.completed_ids),
          skippedIds: asStringArray(l.skipped_ids),
          condition: parseCondition(l.condition_note, Boolean(l.is_note_public)),
        };
      }
    } else {
      const publicRoutineIds = new Set(
        routines.filter((r) => r.visibility === "public").map((r) => r.id),
      );
      const admin = createSupabaseAdminClient();
      if (admin && publicRoutineIds.size > 0) {
        const { data: logRows } = await admin.from("routine_daily_logs").select("*");
        for (const l of logRows ?? []) {
          const completedIds = asStringArray(l.completed_ids).filter((id) =>
            publicRoutineIds.has(id),
          );
          const skippedIds = asStringArray(l.skipped_ids).filter((id) =>
            publicRoutineIds.has(id),
          );
          const condition = l.is_note_public
            ? parseCondition(l.condition_note, true)
            : undefined;
          if (completedIds.length > 0 || skippedIds.length > 0 || condition) {
            logs[String(l.date_key)] = { completedIds, skippedIds, condition };
          }
        }
      }
    }

    return NextResponse.json(
      { configured: true, routines, todos, logs },
      { headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const table = TABLE_BY_SLUG[slug];
  const hideCustomTags = VISIBILITY_SCOPED_SLUGS.has(slug) && !owner.isOwner;
  const [{ data: rows, error }, tagResult] = await Promise.all([
    supabase.from(table).select("*").order("created_at", { ascending: false }),
    hideCustomTags
      ? Promise.resolve({ data: [] as { tag: string }[] })
      : supabase.from("custom_tags").select("tag").eq("archive_key", slug),
  ]);

  if (error) {
    return NextResponse.json(
      { configured: true, error: "DB read failed" },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    {
      configured: true,
      items: (rows ?? []).map((r) => mapRowFromDb(slug, r as Record<string, unknown>, owner.isOwner)),
      customTags: (tagResult.data ?? []).map((t) => String(t.tag)),
    },
    { headers: PRIVATE_NO_STORE_HEADERS },
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ archive: string }> },
) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ ok: false, error: "Forbidden origin." }, { status: 403 });
  }

  const owner = await getVerifiedOwner();
  if (!owner.isOwner) {
    return NextResponse.json({ ok: false, error: "Owner login required." }, { status: 401 });
  }

  const { archive } = await context.params;
  const slug = parseSlug(archive);
  if (!slug) {
    return NextResponse.json({ ok: false, error: "Unknown archive" }, { status: 404 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase unavailable." }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid payload." }, { status: 400 });
  }

  if (body.action === "addTag" && typeof body.tag === "string") {
    const clean = body.tag.trim().toLowerCase().replace(/^#+/, "");
    if (!clean) return NextResponse.json({ ok: false }, { status: 400 });
    await supabase
      .from("custom_tags")
      .upsert({ archive_key: slug, tag: clean }, { onConflict: "archive_key,tag" });
    return NextResponse.json({ ok: true, tag: clean });
  }

  if (slug === "routines") {
    const entity = body.entity;
    const payload = (body.data ?? {}) as Record<string, unknown>;
    const validRoutineCats = new Set(["skincare", "body", "health", "study", "home", "etc"]);
    if (entity === "routine") {
      const rawSlot = String(payload.slot ?? "daily");
      const dbSlot = rawSlot === "daily" ? "anytime" : ["am", "pm", "anytime", "weekly"].includes(rawSlot) ? rawSlot : "anytime";
      const rawCat = String(payload.category ?? "etc").toLowerCase();
      const dbCat = validRoutineCats.has(rawCat) ? rawCat : "etc";
      const row: Record<string, unknown> = {
        title: String(payload.title ?? ""),
        slot: dbSlot,
        category: dbCat,
        repeat_days: Array.isArray(payload.daysOfWeek)
          ? payload.daysOfWeek
          : Array.isArray(payload.repeatDays)
            ? payload.repeatDays
            : [0, 1, 2, 3, 4, 5, 6],
        duration_min:
          typeof payload.timerMinutes === "number"
            ? payload.timerMinutes
            : typeof payload.durationMin === "number"
              ? payload.durationMin
              : null,
        note: String(payload.note ?? ""),
        visibility: payload.visibility === "public" ? "public" : "private",
        archived: false,
      };
      if (typeof payload.id === "string" && UUID_RE.test(payload.id)) row.id = payload.id;
      const { data, error } = await supabase.from("routines").upsert(row).select("*").single();
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, id: data.id });
    }
    if (entity === "todo") {
      const row: Record<string, unknown> = {
        title: String(payload.title ?? ""),
        due_date: String(payload.targetDate ?? payload.dueDate ?? ""),
        completed: Boolean(payload.completed),
        visibility: payload.visibility === "public" ? "public" : "private",
      };
      if (typeof payload.id === "string" && UUID_RE.test(payload.id)) row.id = payload.id;
      const { data, error } = await supabase.from("routine_todos").upsert(row).select("*").single();
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, id: data.id });
    }
    if (entity === "log") {
      const dateKey = String(payload.dateKey ?? "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
        return NextResponse.json({ ok: false, error: "Invalid dateKey" }, { status: 400 });
      }
      const cond = payload.condition as { mood?: unknown; memo?: unknown; visibility?: unknown } | undefined;
      const conditionNote = cond ? JSON.stringify(cond) : "";
      const isNotePublic = cond?.visibility === "public";
      const { error } = await supabase.from("routine_daily_logs").upsert({
        date_key: dateKey,
        completed_ids: asStringArray(payload.completedIds),
        skipped_ids: asStringArray(payload.skippedIds),
        condition_note: conditionNote,
        is_note_public: isNotePublic,
        updated_at: new Date().toISOString(),
      });
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false, error: "Invalid routine entity" }, { status: 400 });
  }

  const table = TABLE_BY_SLUG[slug];
  const imgCol = IMAGE_COL_BY_SLUG[slug];
  const item = (body.item ?? body) as Record<string, unknown>;
  const dbRow = mapItemToDb(slug, item);

  let previousImageUrl: string | null = null;
  if (imgCol && typeof dbRow.id === "string" && UUID_RE.test(dbRow.id)) {
    const { data: existing } = await supabase
      .from(table)
      .select(imgCol)
      .eq("id", dbRow.id)
      .maybeSingle();
    if (existing && typeof (existing as unknown as Record<string, unknown>)[imgCol] === "string") {
      previousImageUrl = (existing as unknown as Record<string, unknown>)[imgCol] as string;
    }
  }

  // Ensure R2 objects live in the exact bucket matching record visibility (never leak private photos into public bucket)
  if (imgCol && typeof dbRow[imgCol] === "string" && dbRow[imgCol]) {
    const targetVisibility: MediaVisibility = VISIBILITY_SCOPED_SLUGS.has(slug)
      ? dbRow.visibility === "public"
        ? "public"
        : "private"
      : "public";
    dbRow[imgCol] = await syncR2ObjectVisibility(dbRow[imgCol] as string, targetVisibility);
  }

  const { data, error } = await supabase.from(table).upsert(dbRow).select("*").single();
  if (error || !data) {
    return NextResponse.json({ ok: false, error: error?.message ?? "Save failed" }, { status: 500 });
  }

  // Clean up replaced/removed R2 image object (only if R2 key actually changed AND unreferenced elsewhere)
  if (imgCol && previousImageUrl) {
    const nextUrl = typeof dbRow[imgCol] === "string" ? (dbRow[imgCol] as string) : null;
    const prevRef = parseManagedR2Url(previousImageUrl);
    const nextRef = parseManagedR2Url(nextUrl);
    if (prevRef && (!nextRef || prevRef.key !== nextRef.key)) {
      await deleteR2IfUnreferenced(supabase, table, imgCol, previousImageUrl);
    }
  }

  return NextResponse.json(
    {
      ok: true,
      item: mapRowFromDb(slug, data as Record<string, unknown>, true),
    },
    { headers: PRIVATE_NO_STORE_HEADERS },
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ archive: string }> },
) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ ok: false, error: "Forbidden origin." }, { status: 403 });
  }

  const owner = await getVerifiedOwner();
  if (!owner.isOwner) {
    return NextResponse.json({ ok: false, error: "Owner login required." }, { status: 401 });
  }

  const { archive } = await context.params;
  const slug = parseSlug(archive);
  if (!slug) {
    return NextResponse.json({ ok: false, error: "Unknown archive" }, { status: 404 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase unavailable." }, { status: 503 });
  }

  let body: { id?: unknown; entity?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid payload." }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id || !UUID_RE.test(id)) {
    return NextResponse.json({ ok: false, error: "Valid UUID id required." }, { status: 400 });
  }

  if (slug === "routines") {
    const table = body.entity === "todo" ? "routine_todos" : "routines";
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  const table = TABLE_BY_SLUG[slug];
  const imgCol = IMAGE_COL_BY_SLUG[slug];

  let existingImageUrl: string | null = null;
  if (imgCol) {
    const { data: existing } = await supabase
      .from(table)
      .select(imgCol)
      .eq("id", id)
      .maybeSingle();
    if (existing && typeof (existing as unknown as Record<string, unknown>)[imgCol] === "string") {
      existingImageUrl = (existing as unknown as Record<string, unknown>)[imgCol] as string;
    }
  }

  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  if (existingImageUrl) {
    await deleteR2IfUnreferenced(supabase, table, imgCol!, existingImageUrl);
  }

  return NextResponse.json({ ok: true }, { headers: PRIVATE_NO_STORE_HEADERS });
}
