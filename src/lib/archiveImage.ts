export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const ACCEPTED_IMAGE_INPUT = "image/jpeg,image/png,image/webp";
export const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB raw input safety cap
export const MAX_ENCODED_IMAGE_BYTES = 1 * 1024 * 1024; // ~1 MB post-conversion cap (Vercel/storage safe)

const SAFE_RASTER_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

/**
 * Validates an uploaded data URL or pasted external image URL.
 * Allows raster data URLs (JPG/PNG/WebP) and http(s) URLs while blocking SVG and unsafe schemes.
 */
export function validateImageUrlInput(
  rawUrl: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { ok: true, value: "" };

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

/**
 * Validates and compresses an uploaded raster image (JPEG/PNG/WebP only — blocks SVG/scripts)
 * to a lightweight JPEG data URL while strictly preserving original aspect ratio
 * (no stretching, no cropping — longest edge max 540px) and stripping EXIF metadata via Canvas.
 */
export async function compressAspectImage(file: File, maxDim = 540): Promise<string> {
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

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Invalid or corrupted image file."));
      img.onload = () => {
        const longest = Math.max(img.width, img.height);
        const scale = longest > maxDim ? maxDim / longest : 1;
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
        // Paint white backdrop first so transparent PNGs never turn black in JPEG encoding
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Verify actual output MIME and enforce ~1 MB post-conversion size cap
        const qualities = [0.78, 0.64, 0.5];
        for (const q of qualities) {
          const encoded = canvas.toDataURL("image/jpeg", q);
          if (!encoded.startsWith("data:image/jpeg;base64,")) {
            reject(new Error("Browser failed to encode a safe JPEG image."));
            return;
          }
          const estimatedBytes = Math.ceil(((encoded.length - 23) * 3) / 4);
          if (estimatedBytes <= MAX_ENCODED_IMAGE_BYTES) {
            resolve(encoded);
            return;
          }
        }
        reject(new Error("Compressed image still exceeds 1 MB. Please choose a smaller image."));
      };
      img.src = String(reader.result ?? "");
    };
    reader.readAsDataURL(file);
  });
}
