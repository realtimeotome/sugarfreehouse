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
    return NextResponse.json(
      { configured: false, isAdmin: false, email: null },
      { headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const owner = await getVerifiedOwner();
  return NextResponse.json(
    { configured: true, isAdmin: owner.isOwner, email: owner.email },
    { headers: PRIVATE_NO_STORE_HEADERS },
  );
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden origin." },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Supabase is not configured in .env.local yet." },
      { status: 503 },
    );
  }

  const ownerUid = process.env.SUPABASE_OWNER_UID?.trim().toLowerCase();
  if (!ownerUid) {
    return NextResponse.json(
      { ok: false, error: "SUPABASE_OWNER_UID is missing in server environment." },
      { status: 500 },
    );
  }

  let body: { email?: unknown; password?: unknown };
  try {
    body = (await request.json()) as { email?: unknown; password?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json(
      { ok: false, error: "Please enter both email and password." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase client unavailable." }, { status: 503 });
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    return NextResponse.json(
      { ok: false, error: "Invalid email or password." },
      { status: 401 },
    );
  }

  // Strictly enforce single Owner UID (never trust user_metadata)
  if (data.user.id.toLowerCase() !== ownerUid) {
    await supabase.auth.signOut();
    return NextResponse.json(
      { ok: false, error: "This account is not authorized as the house owner." },
      { status: 403 },
    );
  }

  return NextResponse.json(
    { ok: true, email: data.user.email ?? email },
    { headers: PRIVATE_NO_STORE_HEADERS },
  );
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden origin." },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
  }
  return NextResponse.json({ ok: true }, { headers: PRIVATE_NO_STORE_HEADERS });
}
