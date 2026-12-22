import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const VISIT_COOKIE = "sfh_visited_v1";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ configured: false, count: null });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ configured: false, count: null });
  }

  const { data, error } = await admin
    .from("site_stats")
    .select("count")
    .eq("key", "visitors")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ configured: true, count: null }, { status: 500 });
  }

  return NextResponse.json({
    configured: true,
    count: typeof data?.count === "number" ? data.count : 0,
  });
}

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ configured: false, count: null });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ configured: false, count: null });
  }

  const cookieStore = await cookies();
  const alreadyCounted = cookieStore.get(VISIT_COOKIE)?.value === "1";

  if (alreadyCounted) {
    const { data } = await admin
      .from("site_stats")
      .select("count")
      .eq("key", "visitors")
      .maybeSingle();
    return NextResponse.json({
      configured: true,
      count: typeof data?.count === "number" ? data.count : 0,
    });
  }

  // Server-only RPC call (revoked from anon/authenticated); fallback to service_role update if RPC grant is restricted
  let nextCount: number | null = null;
  const { data, error } = await admin.rpc("increment_visitor_count");
  if (!error && data !== null && data !== undefined) {
    nextCount = typeof data === "number" ? data : Number(data);
  } else {
    const { data: current } = await admin
      .from("site_stats")
      .select("count")
      .eq("key", "visitors")
      .maybeSingle();
    const incremented = (typeof current?.count === "number" ? current.count : 0) + 1;
    const { error: upErr } = await admin
      .from("site_stats")
      .upsert({ key: "visitors", count: incremented }, { onConflict: "key" });
    if (upErr) {
      return NextResponse.json({ configured: true, count: null }, { status: 500 });
    }
    nextCount = incremented;
  }

  const response = NextResponse.json({
    configured: true,
    count: nextCount,
  });

  response.cookies.set(VISIT_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24, // 24 hours
    path: "/",
  });

  return response;
}
