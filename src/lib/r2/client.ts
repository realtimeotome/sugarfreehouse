import "server-only";
import crypto from "node:crypto";
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type MediaVisibility = "public" | "private";

export const ALLOWED_UPLOAD_FOLDERS = new Set([
  "movies",
  "books",
  "foods",
  "recipes",
  "beauty",
  "works",
  "diary",
  "closet",
  "lookbook",
  "misc",
]);

export const SAFE_R2_KEY_RE = /^[a-z0-9][a-z0-9/_-]{2,180}\.(webp|jpg|jpeg|png|gif)$/;

export interface R2Config {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBucket: string;
  privateBucket: string;
  publicBaseUrl: string;
}

export function getR2Config(): R2Config | null {
  const endpoint = process.env.R2_ENDPOINT?.trim().replace(/\/+$/, "");
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const publicBaseUrl = process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.trim().replace(/\/+$/, "");

  if (!endpoint || !accessKeyId || !secretAccessKey || !publicBaseUrl) {
    return null;
  }

  return {
    endpoint,
    accessKeyId,
    secretAccessKey,
    publicBucket: process.env.R2_PUBLIC_BUCKET?.trim() || "sugarfreehouse-public",
    privateBucket: process.env.R2_PRIVATE_BUCKET?.trim() || "sugarfreehouse-private",
    publicBaseUrl,
  };
}

export function isR2Configured(): boolean {
  return getR2Config() !== null;
}

let cachedClient: S3Client | null = null;
let cachedSignature = "";

export function getR2Client(): { client: S3Client; config: R2Config } | null {
  const config = getR2Config();
  if (!config) return null;

  const sig = `${config.endpoint}|${config.accessKeyId}`;
  if (!cachedClient || cachedSignature !== sig) {
    cachedClient = new S3Client({
      region: "auto",
      endpoint: config.endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
    cachedSignature = sig;
  }

  return { client: cachedClient, config };
}

/**
 * Inspects true binary magic bytes to verify image format (blocks SVG/HTML/script spoofing).
 */
export function detectImageMagicBytes(
  bytes: Uint8Array,
): { mime: string; ext: "webp" | "jpg" | "png" | "gif" } | null {
  if (bytes.length < 12) return null;

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: "image/webp", ext: "webp" };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }

  // GIF87a / GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return { mime: "image/gif", ext: "gif" };
  }

  return null;
}

export function isValidR2Key(key: string): boolean {
  if (!key || key.includes("..") || key.includes("//") || key.startsWith("/")) {
    return false;
  }
  return SAFE_R2_KEY_RE.test(key);
}

export function buildR2Url(
  config: R2Config,
  key: string,
  visibility: MediaVisibility,
): string {
  if (visibility === "private") {
    return `/api/media/private?key=${encodeURIComponent(key)}`;
  }
  return `${config.publicBaseUrl}/${key}`;
}

export interface ParsedR2Ref {
  visibility: MediaVisibility;
  bucket: string;
  key: string;
}

export function parseManagedR2Url(rawUrl: string | null | undefined): ParsedR2Ref | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const config = getR2Config();
  if (!config) return null;

  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("/api/media/private?")) {
    try {
      const parsed = new URL(trimmed, "https://local.sugarfreehouse");
      const key = parsed.searchParams.get("key") ?? "";
      if (isValidR2Key(key)) {
        return {
          visibility: "private",
          bucket: config.privateBucket,
          key,
        };
      }
    } catch {
      return null;
    }
    return null;
  }

  const publicPrefix = `${config.publicBaseUrl}/`;
  if (trimmed.startsWith(publicPrefix)) {
    const key = trimmed.slice(publicPrefix.length).split("?")[0] ?? "";
    if (isValidR2Key(key)) {
      return {
        visibility: "public",
        bucket: config.publicBucket,
        key,
      };
    }
  }

  return null;
}

export async function uploadImageToR2(params: {
  bytes: Uint8Array;
  mime: string;
  ext: "webp" | "jpg" | "png" | "gif";
  folder: string;
  visibility: MediaVisibility;
}): Promise<{ url: string; key: string; visibility: MediaVisibility }> {
  const r2 = getR2Client();
  if (!r2) {
    throw new Error("Cloudflare R2 is not configured.");
  }

  const safeFolder = ALLOWED_UPLOAD_FOLDERS.has(params.folder) ? params.folder : "misc";
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const key = `${safeFolder}/${year}/${month}/${crypto.randomUUID()}.${params.ext}`;
  const bucket =
    params.visibility === "private" ? r2.config.privateBucket : r2.config.publicBucket;

  await r2.client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: params.bytes,
      ContentType: params.mime,
      CacheControl:
        params.visibility === "public"
          ? "public, max-age=3600"
          : "private, no-store",
    }),
  );

  return {
    url: buildR2Url(r2.config, key, params.visibility),
    key,
    visibility: params.visibility,
  };
}

export async function deleteR2ObjectByUrl(rawUrl: string | null | undefined): Promise<void> {
  const ref = parseManagedR2Url(rawUrl);
  if (!ref) return;
  const r2 = getR2Client();
  if (!r2) return;

  try {
    await r2.client.send(
      new DeleteObjectCommand({
        Bucket: ref.bucket,
        Key: ref.key,
      }),
    );
  } catch (err) {
    console.error("[r2] delete failed:", ref.bucket, ref.key, err instanceof Error ? err.message : err);
  }
}

/**
 * Ensures an R2-hosted image lives in the exact bucket matching its record visibility.
 * If visibility changed (private <-> public), copies the object to the target bucket
 * and deletes the copy in the old bucket so private images NEVER stay in the public bucket.
 */
export async function syncR2ObjectVisibility(
  rawUrl: string | null | undefined,
  targetVisibility: MediaVisibility,
): Promise<string | null> {
  if (!rawUrl || typeof rawUrl !== "string") return rawUrl ?? null;
  const ref = parseManagedR2Url(rawUrl);
  if (!ref) return rawUrl;
  if (ref.visibility === targetVisibility) return rawUrl;

  const r2 = getR2Client();
  if (!r2) return rawUrl;

  const targetBucket =
    targetVisibility === "private" ? r2.config.privateBucket : r2.config.publicBucket;

  try {
    const encodedCopySource = `${ref.bucket}/${ref.key
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/")}`;

    await r2.client.send(
      new CopyObjectCommand({
        Bucket: targetBucket,
        Key: ref.key,
        CopySource: encodedCopySource,
      }),
    );

    await r2.client.send(
      new DeleteObjectCommand({
        Bucket: ref.bucket,
        Key: ref.key,
      }),
    );

    return buildR2Url(r2.config, ref.key, targetVisibility);
  } catch (err) {
    console.error(
      "[r2] visibility move failed:",
      ref.key,
      `${ref.visibility}->${targetVisibility}`,
      err instanceof Error ? err.message : err,
    );
    return rawUrl;
  }
}

export async function createPrivateMediaSignedUrl(
  key: string,
  expiresInSeconds = 600,
): Promise<string | null> {
  if (!isValidR2Key(key)) return null;
  const r2 = getR2Client();
  if (!r2) return null;

  return getSignedUrl(
    r2.client,
    new GetObjectCommand({
      Bucket: r2.config.privateBucket,
      Key: key,
    }),
    { expiresIn: expiresInSeconds },
  );
}
