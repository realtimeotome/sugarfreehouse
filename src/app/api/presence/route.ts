import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseAdminClient, PRIVATE_NO_STORE_HEADERS } from "@/lib/supabase/server";

const ONLINE_WINDOW_MS = 90 * 1000; // 90 seconds expiry

/**
 * Public visitor presence endpoint.
 * Strictly returns ONLY `{ configured, online, country }` — never exposes session IDs or timestamps.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ configured: false, online: true, country: "Kr" });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ configured: false, online: true, country: "Kr" });
  }

  const cutoffIso = new Date(Date.now() - ONLINE_WINDOW_MS).toISOString();

  const { data, error } = await admin
    .from("owner_presence")
    .select("country")
    .gte("last_seen", cutoffIso)
    .order("last_seen", { ascending: false })
    .limit(1);

  if (error) {
    console.error("[presence] query failed:", error.code, error.message);
    return NextResponse.json({ configured: true, online: false, country: null });
  }

  if (data && data.length > 0) {
    return NextResponse.json(
      {
        configured: true,
        online: true,
        country: typeof data[0].country === "string" ? data[0].country : "Kr",
      },
      { headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { configured: true, online: false, country: null },
    { headers: PRIVATE_NO_STORE_HEADERS },
  );
}
