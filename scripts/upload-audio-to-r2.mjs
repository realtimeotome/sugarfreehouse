#!/usr/bin/env node
/**
 * One-time helper script to upload all MP3 files from `public/audio/`
 * into Cloudflare R2 (`sugarfreehouse-public/audio/*`).
 *
 * Reads R2 credentials directly from `.env.local` in memory (never prints secrets).
 * Usage: node scripts/upload-audio-to-r2.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

function loadEnvLocal(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal(path.join(process.cwd(), ".env.local"));

const endpoint = (process.env.R2_ENDPOINT ?? "").trim().replace(/\/+$/, "");
const accessKeyId = (process.env.R2_ACCESS_KEY_ID ?? "").trim();
const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY ?? "").trim();
const publicBucket = (process.env.R2_PUBLIC_BUCKET ?? "sugarfreehouse-public").trim();
const publicBaseUrl = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "").trim().replace(/\/+$/, "");

if (!endpoint || !accessKeyId || !secretAccessKey) {
  console.error(
    "Missing R2 env vars in .env.local (need R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY).",
  );
  process.exit(1);
}

const audioDir = path.join(process.cwd(), "public", "audio");
if (!fs.existsSync(audioDir)) {
  console.error("Directory public/audio not found.");
  process.exit(1);
}

const files = fs
  .readdirSync(audioDir)
  .filter((name) => name.toLowerCase().endsWith(".mp3"))
  .sort();

if (files.length === 0) {
  console.log("No .mp3 files found in public/audio.");
  process.exit(0);
}

const client = new S3Client({
  region: "auto",
  endpoint,
  credentials: { accessKeyId, secretAccessKey },
});

console.log(`Uploading ${files.length} MP3 file(s) to bucket "${publicBucket}"...`);

for (const filename of files) {
  const fullPath = path.join(audioDir, filename);
  const body = fs.readFileSync(fullPath);
  const key = `audio/${filename}`;
  const mb = (body.byteLength / (1024 * 1024)).toFixed(2);

  await client.send(
    new PutObjectCommand({
      Bucket: publicBucket,
      Key: key,
      Body: body,
      ContentType: "audio/mpeg",
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  console.log(`  ✓ ${key} (${mb} MB)`);
}

console.log(
  publicBaseUrl
    ? `Done! Public audio base ready at ${publicBaseUrl}/audio/`
    : "Done! All MP3 files uploaded to R2.",
);
