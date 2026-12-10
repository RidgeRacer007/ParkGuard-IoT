import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config } from "../config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const LOCAL_UPLOADS_DIR = path.resolve(__dirname, "../../uploads");

function buildS3Client(endpoint) {
  if (!config.s3Bucket) return null;
  return new S3Client({
    region: config.awsRegion,
    ...(endpoint ? { endpoint, forcePathStyle: true } : {})
  });
}

const s3Client = buildS3Client(config.s3Endpoint);
const s3PresignClient =
  config.s3PublicEndpoint && config.s3PublicEndpoint !== config.s3Endpoint
    ? buildS3Client(config.s3PublicEndpoint)
    : s3Client;

/**
 * Stores a JPEG snapshot either in AWS S3 / RustFS (when S3_BUCKET is set) or locally in /uploads.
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
 * Generates a 5-minute S3 pre-signed URL (using S3_PUBLIC_ENDPOINT when set) or local /uploads URL.
 */
export async function resolveSnapshotUrl(key) {
  if (!key) return null;
  if (s3PresignClient && config.s3Bucket && key.startsWith("snapshots/")) {
    const command = new GetObjectCommand({
      Bucket: config.s3Bucket,
      Key: key
    });
    return getSignedUrl(s3PresignClient, command, { expiresIn: 300 });
  }
  return `/uploads/${path.basename(key)}`;
}
