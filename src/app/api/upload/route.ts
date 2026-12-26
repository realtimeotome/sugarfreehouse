import { NextResponse } from "next/server";
import {
  ALLOWED_UPLOAD_FOLDERS,
  detectImageMagicBytes,
  isR2Configured,
  uploadImageToR2,
  type MediaVisibility,
} from "@/lib/r2/client";
import { getVerifiedOwner, isSameOriginRequest } from "@/lib/supabase/server";

const MAX_STATIC_IMAGE_BYTES = 1_100_000; // ~1.05 MB cap for compressed WebP/JPEG/PNG
const MAX_GIF_BYTES = 3_500_000; // 3.5 MB cap for animated GIFs (safely under Vercel 4.5 MB limit)

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ ok: false, error: "Forbidden origin." }, { status: 403 });
  }

  if (!isR2Configured()) {
    return NextResponse.json({ ok: false, configured: false }, { status: 200 });
  }

  const owner = await getVerifiedOwner();
  if (!owner.isOwner) {
    return NextResponse.json({ ok: false, error: "Owner login required." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid multipart upload." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "No file provided." }, { status: 400 });
  }

  const rawFolder = String(formData.get("folder") ?? "misc").trim().toLowerCase();
  const folder = ALLOWED_UPLOAD_FOLDERS.has(rawFolder) ? rawFolder : "misc";
  const rawVisibility = String(formData.get("visibility") ?? "public").trim().toLowerCase();
  const visibility: MediaVisibility = rawVisibility === "private" ? "private" : "public";

  if (file.size <= 0 || file.size > MAX_GIF_BYTES) {
    return NextResponse.json(
      { ok: false, error: "File exceeds upload limit (max 3.5 MB for GIF, ~1 MB for photos)." },
      { status: 413 },
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const detected = detectImageMagicBytes(bytes);

  if (!detected) {
    return NextResponse.json(
      {
        ok: false,
        error: "Unsupported or invalid image signature (only WebP, JPG, PNG, GIF allowed).",
      },
      { status: 400 },
    );
  }

  const maxAllowed = detected.ext === "gif" ? MAX_GIF_BYTES : MAX_STATIC_IMAGE_BYTES;
  if (bytes.byteLength > maxAllowed) {
    return NextResponse.json(
      {
        ok: false,
        error:
          detected.ext === "gif"
            ? "Animated GIF exceeds 3.5 MB upload limit."
            : "Compressed photo exceeds 1 MB upload limit.",
      },
      { status: 413 },
    );
  }

  try {
    const result = await uploadImageToR2({
      bytes,
      mime: detected.mime,
      ext: detected.ext,
      folder,
      visibility,
    });

    return NextResponse.json({
      ok: true,
      configured: true,
      url: result.url,
      key: result.key,
      visibility: result.visibility,
      mime: detected.mime,
      bytes: bytes.byteLength,
    });
  } catch (err) {
    console.error("[upload] R2 put failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { ok: false, error: "Cloudflare R2 upload failed." },
      { status: 500 },
    );
  }
}
