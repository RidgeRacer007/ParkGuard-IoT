import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config } from "../config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const LOCAL_UPLOADS_DIR = path.resolve(__dirname, "../../uploads");

const s3Client = config.s3Bucket
  ? new S3Client({ region: config.awsRegion })
  : null;

/**
 * Stores a JPEG snapshot either in AWS S3 (when S3_BUCKET is set) or locally in /uploads.
 * Returns the storage key saved in incidents.photo_s3_key.
 */
export async function saveSnapshot(bayCode, buffer) {
  const filename = `${bayCode}-${Date.now()}.jpg`;
  const key = `snapshots/${filename}`;

  if (s3Client && config.s3Bucket) {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: config.s3Bucket,
        Key: key,
        Body: buffer,
        ContentType: "image/jpeg"
      })
    );
    return key;
  }

  await fs.mkdir(LOCAL_UPLOADS_DIR, { recursive: true });
  await fs.writeFile(path.join(LOCAL_UPLOADS_DIR, filename), buffer);
  return filename;
}

/**
 * Generates a 5-minute S3 pre-signed URL or local /uploads URL for the React modal.
 */
export async function resolveSnapshotUrl(key) {
  if (!key) return null;
  if (s3Client && config.s3Bucket && key.startsWith("snapshots/")) {
    const command = new GetObjectCommand({
      Bucket: config.s3Bucket,
      Key: key
    });
    return getSignedUrl(s3Client, command, { expiresIn: 300 });
  }
  return `/uploads/${path.basename(key)}`;
}
