import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  createSupabaseServerClient,
  getVerifiedOwner,
  isSameOriginRequest,
  PRIVATE_NO_STORE_HEADERS,
} from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ configured: false, eventsByDate: {} });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ configured: false, eventsByDate: {} });
  }

  // Cookie-authenticated query: Postgres RLS enforces `is_public = true OR public.is_owner()`
  const { data, error } = await supabase
    .from("calendar_events")
    .select("id, date_key, time, title, is_public, created_at")
    .order("time", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ configured: true, eventsByDate: {}, error: "DB read failed" }, { status: 500 });
  }

  const eventsByDate: Record<
    string,
    { id: string; title: string; time?: string; visibility: "public" | "private" }[]
  > = {};

  for (const row of data ?? []) {
    const key = String(row.date_key);
    if (!eventsByDate[key]) eventsByDate[key] = [];
    eventsByDate[key].push({
      id: row.id,
      title: row.title,
      time: row.time || undefined,
      visibility: row.is_public ? "public" : "private",
    });
  }

  return NextResponse.json({ configured: true, eventsByDate }, { headers: PRIVATE_NO_STORE_HEADERS });
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden origin." },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
  const owner = await getVerifiedOwner();
  if (!owner.isOwner) {
    return NextResponse.json({ ok: false, error: "Owner login required." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase unavailable." }, { status: 503 });
  }

  let body: { dateKey?: unknown; title?: unknown; time?: unknown; visibility?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid payload." }, { status: 400 });
  }

  const dateKey = typeof body.dateKey === "string" ? body.dateKey.trim() : "";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const time = typeof body.time === "string" ? body.time.trim() : "";
  // Strictly defaults to private (is_public = false)
  const isPublic = body.visibility === "public";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !title) {
    return NextResponse.json({ ok: false, error: "Valid dateKey and title are required." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("calendar_events")
    .insert({
      date_key: dateKey,
      title: title.slice(0, 120),
      time: time || "00:00",
      is_public: isPublic,
    })
    .select("id, date_key, time, title, is_public")
    .single();

  if (error || !data) {
    return NextResponse.json({ ok: false, error: "Could not save calendar event." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    event: {
      id: data.id,
      dateKey: data.date_key,
      title: data.title,
      time: data.time === "00:00" && !time ? undefined : data.time,
      visibility: data.is_public ? "public" : "private",
    },
  });
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden origin." },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
  const owner = await getVerifiedOwner();
  if (!owner.isOwner) {
    return NextResponse.json({ ok: false, error: "Owner login required." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase unavailable." }, { status: 503 });
  }

  let body: { id?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid payload." }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json({ ok: false, error: "Missing id." }, { status: 400 });
  }

  const { error } = await supabase.from("calendar_events").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ ok: false, error: "Could not delete event." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
