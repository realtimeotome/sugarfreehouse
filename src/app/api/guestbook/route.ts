import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  getVerifiedOwner,
  isSameOriginRequest,
  PRIVATE_NO_STORE_HEADERS,
} from "@/lib/supabase/server";

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ configured: false, entries: [] });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ configured: false, entries: [] }, { headers: PRIVATE_NO_STORE_HEADERS });
  }

  const [{ data: entries, error: eErr }, { data: replies, error: rErr }] = await Promise.all([
    supabase
      .from("guestbook_entries")
      .select("id, author, message, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("guestbook_replies")
      .select("id, entry_id, author, message, is_owner_reply, created_at")
      .order("created_at", { ascending: true })
      .limit(500),
  ]);

  if (eErr || rErr) {
    return NextResponse.json({ configured: true, entries: [], error: "DB read failed" }, { status: 500 });
  }

  const replyMap = new Map<
    string,
    { id: string; author: string; message: string; date: string; isOwnerReply: boolean }[]
  >();

  for (const r of replies ?? []) {
    const list = replyMap.get(r.entry_id) ?? [];
    list.push({
      id: r.id,
      author: r.author,
      message: r.message,
      date: formatShortDate(r.created_at),
      isOwnerReply: Boolean(r.is_owner_reply),
    });
    replyMap.set(r.entry_id, list);
  }

  const formatted = (entries ?? []).map((e) => ({
    id: e.id,
    author: e.author,
    message: e.message,
    date: formatShortDate(e.created_at),
    replies: replyMap.get(e.id) ?? [],
  }));

  return NextResponse.json(
    { configured: true, entries: formatted },
    { headers: PRIVATE_NO_STORE_HEADERS },
  );
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ ok: false, error: "Forbidden origin." }, { status: 403 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "Supabase not configured" }, { status: 503 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Server DB unavailable" }, { status: 503 });
  }

  let body: { kind?: unknown; entryId?: unknown; author?: unknown; message?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }

  const kind = body.kind === "reply" ? "reply" : "entry";
  const author = (typeof body.author === "string" ? body.author.trim() : "") || "Anonymous";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (author.length > 32) {
    return NextResponse.json({ ok: false, error: "Name must be 32 characters or less." }, { status: 400 });
  }

  const maxLen = kind === "reply" ? 300 : 500;
  if (!message || message.length > maxLen) {
    return NextResponse.json(
      { ok: false, error: `Message must be between 1 and ${maxLen} characters.` },
      { status: 400 },
    );
  }

  if (kind === "reply") {
    const entryId = typeof body.entryId === "string" ? body.entryId.trim() : "";
    if (!entryId) {
      return NextResponse.json({ ok: false, error: "Missing entryId." }, { status: 400 });
    }
    const owner = await getVerifiedOwner();
    const { data, error } = await admin
      .from("guestbook_replies")
      .insert({
        entry_id: entryId,
        author,
        message,
        is_owner_reply: owner.isOwner,
      })
      .select("id, entry_id, author, message, is_owner_reply, created_at")
      .single();

    if (error || !data) {
      return NextResponse.json({ ok: false, error: "Could not save reply." }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      reply: {
        id: data.id,
        entryId: data.entry_id,
        author: data.author,
        message: data.message,
        date: formatShortDate(data.created_at),
        isOwnerReply: Boolean(data.is_owner_reply),
      },
    });
  }

  const { data, error } = await admin
    .from("guestbook_entries")
    .insert({ author, message })
    .select("id, author, message, created_at")
    .single();

  if (error || !data) {
    return NextResponse.json({ ok: false, error: "Could not save guestbook note." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    entry: {
      id: data.id,
      author: data.author,
      message: data.message,
      date: formatShortDate(data.created_at),
      replies: [],
    },
  });
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ ok: false, error: "Forbidden origin." }, { status: 403 });
  }
  const owner = await getVerifiedOwner();
  if (!owner.isOwner) {
    return NextResponse.json({ ok: false, error: "Owner permission required." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Server DB unavailable" }, { status: 503 });
  }

  let body: { kind?: unknown; id?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json({ ok: false, error: "Missing id." }, { status: 400 });
  }

  const table = body.kind === "reply" ? "guestbook_replies" : "guestbook_entries";
  const { error } = await supabase.from(table).delete().eq("id", id);

  if (error) {
    return NextResponse.json({ ok: false, error: "Could not delete item." }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { headers: PRIVATE_NO_STORE_HEADERS });
}
