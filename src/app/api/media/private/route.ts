import { NextResponse } from "next/server";
import { createPrivateMediaSignedUrl, isValidR2Key } from "@/lib/r2/client";
import { getVerifiedOwner } from "@/lib/supabase/server";

/**
 * Owner-only private R2 media redirector.
 * Verifies the Owner session cookie, generates a 10-minute Presigned URL from
 * `sugarfreehouse-private`, and redirects the browser directly to R2 ($0 egress, 0 Vercel bandwidth).
 */
export async function GET(request: Request) {
  const owner = await getVerifiedOwner();
  if (!owner.isOwner) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const key = (url.searchParams.get("key") ?? "").trim();

  if (!isValidR2Key(key)) {
    return NextResponse.json({ error: "Invalid media key" }, { status: 400 });
  }

  try {
    const signedUrl = await createPrivateMediaSignedUrl(key, 600);
    if (!signedUrl) {
      return NextResponse.json({ error: "Private media storage unavailable" }, { status: 503 });
    }

    const res = NextResponse.redirect(signedUrl, 302);
    res.headers.set("Cache-Control", "private, no-store, max-age=0");
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  } catch (err) {
    console.error("[media/private] presign failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Failed to sign private media" }, { status: 500 });
  }
}
