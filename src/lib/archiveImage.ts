export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const ALLOWED_ARTWORK_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export const ACCEPTED_IMAGE_INPUT = "image/jpeg,image/png,image/webp";
export const ACCEPTED_ARTWORK_INPUT = "image/jpeg,image/png,image/webp,image/gif";
export const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB raw input safety cap
export const MAX_ENCODED_IMAGE_BYTES = 1 * 1024 * 1024; // ~1 MB post-conversion cap (Vercel/storage safe)
export const MAX_LOCAL_GIF_BYTES = Math.round(1.2 * 1024 * 1024); // ~1.2 MB local animated GIF cap
export const MAX_CLOUD_GIF_BYTES = Math.round(3.5 * 1024 * 1024); // ~3.5 MB R2 animated GIF cap

const SAFE_RASTER_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_ARTWORK_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_LOCAL_IMAGE_PATH_RE = /^\/images\/[a-z0-9/_-]+\.(webp|png|jpe?g|gif)$/i;
const SAFE_R2_PRIVATE_KEY_RE = /^[a-z0-9][a-z0-9/_-]{2,180}\.(webp|jpg|jpeg|png|gif)$/i;

export interface ImageUploadOptions {
  folder?: string;
  visibility?: "public" | "private";
}

function isCloudR2Enabled(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.trim());
}

export function isSafePrivateMediaUrl(trimmed: string): boolean {
  if (!trimmed.startsWith("/api/media/private?")) return false;
  try {
    const parsed = new URL(trimmed, "https://local.sugarfreehouse");
    if (parsed.pathname !== "/api/media/private") return false;
    const key = parsed.searchParams.get("key") ?? "";
    if (!key || key.includes("..") || key.includes("//") || key.startsWith("/")) return false;
    return SAFE_R2_PRIVATE_KEY_RE.test(key);
  } catch {
    return false;
  }
}

/**
 * Validates an uploaded data URL, private R2 media path, or pasted external image URL.
 * Allows raster data URLs (JPG/PNG/WebP), `/api/media/private?key=...`, and http(s) URLs
 * while blocking SVG and unsafe schemes.
 */
export function validateImageUrlInput(
  rawUrl: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { ok: true, value: "" };

  if (isSafePrivateMediaUrl(trimmed)) {
    return { ok: true, value: trimmed };
  }

  if (trimmed.startsWith("data:")) {
    if (SAFE_RASTER_DATA_URL_RE.test(trimmed)) {
      return { ok: true, value: trimmed };
    }
    return {
      ok: false,
      error: "Only JPG, PNG, or WebP images are allowed (SVG and unsafe data URLs are blocked).",
    };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false, error: "Image URL must start with https:// or http://" };
    }
    if (parsed.pathname.toLowerCase().endsWith(".svg")) {
      return {
        ok: false,
        error: "SVG image URLs are not allowed. Please use a JPG, PNG, or WebP image.",
      };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, error: "Please enter a valid image URL starting with https:// or http://" };
  }
}

/**
 * Returns a safe renderable image src or null if the URL is empty, SVG, or uses an unsafe scheme.
 */
export function getSafeImageSrc(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  const check = validateImageUrlInput(rawUrl);
  return check.ok && check.value ? check.value : null;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read encoded image."));
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.readAsDataURL(blob);
  });
}

async function tryUploadBlobToR2(
  blob: Blob,
  filename: string,
  options?: ImageUploadOptions,
): Promise<string | null> {
  const form = new FormData();
  form.append("file", blob, filename);
  form.append("folder", options?.folder ?? "misc");
  form.append("visibility", options?.visibility === "private" ? "private" : "public");

  const res = await fetch("/api/upload", {
    method: "POST",
    body: form,
  });

  if (res.status === 401) {
    // Local-only preview mode (not signed into Supabase Owner session) — fallback to local data URL
    return null;
  }

  const json = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    configured?: boolean;
    url?: string;
    error?: string;
  };

  if (json.configured === false) {
    return null;
  }

  if (!res.ok || !json.ok || !json.url) {
    throw new Error(json.error ?? "Failed to upload image to cloud storage.");
  }

  return json.url;
}

/**
 * Validates and compresses an uploaded raster image (JPEG/PNG/WebP only — blocks SVG/scripts):
 * - Strips EXIF metadata via Canvas & paints white backdrop for transparent PNGs
 * - Strictly preserves original aspect ratio (1080px longest edge when R2 is active)
 * - Encodes WebP first with automatic Safari `blob.type` JPEG fallback (capped <= ~1 MB)
 * - Uploads to Cloudflare R2 (`/api/upload`) when configured; falls back to Data URL offline
 */
export async function compressAspectImage(
  file: File,
  maxDim?: number,
  options?: ImageUploadOptions,
): Promise<string> {
  const mime = (file.type || "").toLowerCase();
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (mime === "image/svg+xml" || ext === "svg") {
    throw new Error("SVG files are not allowed. Please upload a JPG, PNG, or WebP image.");
  }

  const allowedByExt = ext === "jpg" || ext === "jpeg" || ext === "png" || ext === "webp";
  if ((mime && !ALLOWED_IMAGE_MIME_TYPES.has(mime)) || (!mime && !allowedByExt)) {
    throw new Error("Unsupported format. Please upload a JPG, PNG, or WebP image.");
  }

  if (file.size > MAX_IMAGE_FILE_BYTES) {
    throw new Error("Image is too large (max 10 MB). Please choose a smaller file.");
  }

  const targetMaxDim = isCloudR2Enabled() ? Math.max(maxDim ?? 1080, 1080) : (maxDim ?? 540);

  const blob = await new Promise<Blob>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Invalid or corrupted image file."));
    };
    img.onload = async () => {
      URL.revokeObjectURL(objectUrl);
      try {
        const longest = Math.max(img.width, img.height);
        const scale = longest > targetMaxDim ? targetMaxDim / longest : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not process image in this browser."));
          return;
        }
        // Paint white backdrop first so transparent PNGs never turn black
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const qualities = [0.84, 0.72, 0.58];
        for (const q of qualities) {
          // Try WebP first; verify actual blob.type because older Safari silently returns PNG
          let candidate = await canvasToBlob(canvas, "image/webp", q);
          if (!candidate || candidate.type !== "image/webp") {
            candidate = await canvasToBlob(canvas, "image/jpeg", q);
          }
          if (
            candidate &&
            (candidate.type === "image/webp" || candidate.type === "image/jpeg") &&
            candidate.size <= MAX_ENCODED_IMAGE_BYTES
          ) {
            resolve(candidate);
            return;
          }
        }
        reject(new Error("Compressed image still exceeds 1 MB. Please choose a smaller image."));
      } catch (err) {
        reject(err instanceof Error ? err : new Error("Failed to process image."));
      }
    };
    img.src = objectUrl;
  });

  const outExt = blob.type === "image/webp" ? "webp" : "jpg";
  const uploadedUrl = await tryUploadBlobToR2(blob, `upload.${outExt}`, options);
  if (uploadedUrl) {
    return uploadedUrl;
  }

  const dataUrl = await blobToDataUrl(blob);
  if (!SAFE_RASTER_DATA_URL_RE.test(dataUrl)) {
    throw new Error("Browser failed to encode a safe image.");
  }
  return dataUrl;
}

/**
 * Validates artwork media URLs (supports JPG, PNG, WebP, animated GIF data URLs,
 * local `/images/...` seed assets, private R2 `/api/media/private?key=...`, and safe http(s) non-SVG URLs).
 */
export function validateArtworkMediaUrl(
  rawUrl: string,
): { ok: true; value: string; isAnimated: boolean } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { ok: true, value: "", isAnimated: false };

  if (isSafePrivateMediaUrl(trimmed)) {
    return {
      ok: true,
      value: trimmed,
      isAnimated: trimmed.toLowerCase().endsWith(".gif"),
    };
  }

  if (SAFE_LOCAL_IMAGE_PATH_RE.test(trimmed)) {
    return { ok: true, value: trimmed, isAnimated: trimmed.toLowerCase().endsWith(".gif") };
  }

  if (trimmed.startsWith("data:")) {
    if (SAFE_ARTWORK_DATA_URL_RE.test(trimmed)) {
      return {
        ok: true,
        value: trimmed,
        isAnimated: trimmed.toLowerCase().startsWith("data:image/gif;"),
      };
    }
    return {
      ok: false,
      error: "Only JPG, PNG, WebP, or GIF media are allowed (SVG is blocked).",
    };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false, error: "Media URL must start with https:// or http://" };
    }
    if (parsed.pathname.toLowerCase().endsWith(".svg")) {
      return {
        ok: false,
        error: "SVG image URLs are not allowed. Please use JPG, PNG, WebP, or GIF.",
      };
    }
    return {
      ok: true,
      value: parsed.toString(),
      isAnimated: parsed.pathname.toLowerCase().endsWith(".gif"),
    };
  } catch {
    return { ok: false, error: "Please enter a valid media URL starting with https:// or http://" };
  }
}

export function getSafeArtworkSrc(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  const check = validateArtworkMediaUrl(rawUrl);
  return check.ok && check.value ? check.value : null;
}

function measureFileAspectRatio(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img.height > 0 ? img.width / img.height : 1);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(1);
    };
    img.src = objectUrl;
  });
}

/**
 * Processes an uploaded artwork file for 2F WorkDesk (Scrapbook):
 * - Animated GIF: verifies GIF87a/GIF89a magic bytes and preserves full animation
 *   (<= 3.5 MB via R2, <= 1.2 MB in local offline mode).
 * - Still JPG/PNG/WebP: strips EXIF via Canvas, WebP/JPEG fallback, preserves exact aspect ratio (1080px R2 / 840px local).
 */
export async function compressArtworkMedia(
  file: File,
  options?: ImageUploadOptions,
): Promise<{ dataUrl: string; isAnimated: boolean; aspectRatio: number }> {
  const mime = (file.type || "").toLowerCase();
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (mime === "image/svg+xml" || ext === "svg") {
    throw new Error("SVG files are not allowed. Please upload JPG, PNG, WebP, or GIF.");
  }

  const isGif = mime === "image/gif" || ext === "gif";
  if (isGif) {
    const cloudEnabled = isCloudR2Enabled();
    const maxGifBytes = cloudEnabled ? MAX_CLOUD_GIF_BYTES : MAX_LOCAL_GIF_BYTES;
    if (file.size > maxGifBytes) {
      throw new Error(
        cloudEnabled
          ? "GIF exceeds 3.5 MB upload limit. Please use a smaller GIF."
          : "Local GIF limit is 1.2 MB to protect browser storage. Use a smaller GIF or paste an https:// GIF URL.",
      );
    }

    // Verify true GIF87a / GIF89a header bytes
    const headerBuf = await file.slice(0, 6).arrayBuffer();
    const header = String.fromCharCode(...new Uint8Array(headerBuf));
    if (header !== "GIF87a" && header !== "GIF89a") {
      throw new Error("Invalid GIF file header. Please upload a real animated GIF.");
    }

    const aspectRatio = await measureFileAspectRatio(file);
    const uploadedUrl = await tryUploadBlobToR2(file, "artwork.gif", {
      folder: options?.folder ?? "works",
      visibility: options?.visibility ?? "public",
    });
    if (uploadedUrl) {
      return { dataUrl: uploadedUrl, isAnimated: true, aspectRatio };
    }

    if (file.size > MAX_LOCAL_GIF_BYTES) {
      throw new Error("GIF exceeds 1.2 MB local storage limit. Please sign in with R2 enabled.");
    }

    const dataUrl = await blobToDataUrl(file);
    if (!dataUrl.startsWith("data:image/gif;base64,")) {
      throw new Error("Could not encode GIF safely.");
    }
    return { dataUrl, isAnimated: true, aspectRatio };
  }

  // Still artwork (JPG / PNG / WebP)
  const aspectRatio = await measureFileAspectRatio(file);
  const url = await compressAspectImage(file, 840, {
    folder: options?.folder ?? "works",
    visibility: options?.visibility ?? "public",
  });
  return { dataUrl: url, isAnimated: false, aspectRatio };
}
