import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  getVerifiedOwner,
  isSameOriginRequest,
  PRIVATE_NO_STORE_HEADERS,
} from "@/lib/supabase/server";

function formatCountryCode(raw: string | null): string {
  const clean = (raw ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return "Kr"; // Local dev fallback when x-vercel-ip-country is absent
  return `${clean[0]}${clean[1].toLowerCase()}`;
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ ok: false, error: "Forbidden origin" }, { status: 403 });
  }
  const owner = await getVerifiedOwner();
  if (!owner.isOwner) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Server DB unavailable" }, { status: 503 });
  }

  let sessionId = "";
  try {
    const body = (await request.json()) as { sessionId?: unknown };
    if (typeof body.sessionId === "string") {
      sessionId = body.sessionId.trim().slice(0, 80);
    }
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 400 });
  }

  if (!sessionId) {
    return NextResponse.json({ ok: false, error: "sessionId is required" }, { status: 400 });
  }

  const country = formatCountryCode(request.headers.get("x-vercel-ip-country"));
  const nowIso = new Date().toISOString();

  const { error } = await admin
    .from("owner_presence")
    .upsert({ session_id: sessionId, country, last_seen: nowIso }, { onConflict: "session_id" });

  if (error) {
    console.error("[presence/heartbeat] upsert failed:", error.code, error.message);
    return NextResponse.json({ ok: false, error: "Failed to update presence" }, { status: 500 });
  }

  // Prune stale sessions older than 5 minutes
  const staleCutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  await admin.from("owner_presence").delete().lt("last_seen", staleCutoff);

  return NextResponse.json(
    { ok: true, online: true, country },
    { headers: PRIVATE_NO_STORE_HEADERS },
  );
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }
  const owner = await getVerifiedOwner();
  if (!owner.isOwner) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  try {
    const body = (await request.json()) as { sessionId?: unknown };
    const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim().slice(0, 80) : "";
    if (sessionId) {
      await admin.from("owner_presence").delete().eq("session_id", sessionId);
    }
  } catch {
    // Ignore malformed delete payload
  }

  return NextResponse.json({ ok: true });
}
