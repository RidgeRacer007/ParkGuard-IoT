import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { config } from "../config.js";
import { pool } from "./pool.js";
import { hashDeviceKey } from "./seed.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INCIDENT_ASSETS_DIR = path.resolve(__dirname, "../../../frontend/public/assets/incidents");

const SNAPSHOT_FIXTURES = [
  {
    bayCode: "B2-04",
    floor: "B2",
    lat: 19.076,
    lng: 72.8777,
    deviceKey: "pg-dev-b2-04-key",
    file: "b2-04-vehicle-fire.png",
    contentType: "image/png",
    s3Key: "snapshots/b2-04-vehicle-fire.png",
    telemetry: { mq135_raw: 895, mq4_raw: 345, temp_c: 58.2, humidity: 33, classification: "vehicle_fire", alert_level: 3 }
  },
  {
    bayCode: "B2-05",
    floor: "B2",
    lat: 19.0761,
    lng: 72.8778,
    deviceKey: "pg-dev-b2-05-key",
    file: "b2-05-cng-leak.jpg",
    contentType: "image/jpeg",
    s3Key: "snapshots/b2-05-cng-leak.jpg",
    telemetry: { mq135_raw: 220, mq4_raw: 760, temp_c: 28.0, humidity: 53, classification: "cng_leak", alert_level: 2 }
  },
  {
    bayCode: "EV-B1-02",
    floor: "B1",
    lat: 19.0748,
    lng: 72.8759,
    deviceKey: "pg-dev-ev-b1-02-key",
    file: "ev-b1-02-thermal.jpg",
    contentType: "image/jpeg",
    s3Key: "snapshots/ev-b1-02-thermal.jpg",
    telemetry: { mq135_raw: 610, mq4_raw: 280, temp_c: 41.5, humidity: 44, classification: "ev_fault", alert_level: 2 }
  },
  {
    bayCode: "ENTRY-01",
    floor: "G",
    lat: 19.0772,
    lng: 72.8791,
    deviceKey: "pg-dev-entry-01-key",
    file: "entry-01-exhaust.jpg",
    contentType: "image/jpeg",
    s3Key: "snapshots/entry-01-exhaust.jpg",
    telemetry: { mq135_raw: 385, mq4_raw: 140, temp_c: 31.4, humidity: 51, classification: "exhaust", alert_level: 1 }
  },
  {
    file: "station-two-wheeler-fire.jpg",
    contentType: "image/jpeg",
    s3Key: "snapshots/archive-dadar-station-fire.jpg"
  },
  {
    file: "open-lot-lpg-fire.jpg",
    contentType: "image/jpeg",
    s3Key: "snapshots/archive-dharavi-lpg-fire.jpg"
  }
];

async function run() {
  const s3 = config.s3Bucket
    ? new S3Client({
        region: config.awsRegion,
        ...(config.s3Endpoint ? { endpoint: config.s3Endpoint, forcePathStyle: true } : {})
      })
    : null;

  for (const item of SNAPSHOT_FIXTURES) {
    const filePath = path.join(INCIDENT_ASSETS_DIR, item.file);
    const body = await fs.readFile(filePath);

    if (s3 && config.s3Bucket) {
      await s3.send(
        new PutObjectCommand({
          Bucket: config.s3Bucket,
          Key: item.s3Key,
          Body: body,
          ContentType: item.contentType
        })
      );
      console.log(`Uploaded to S3: s3://${config.s3Bucket}/${item.s3Key} (${body.length} bytes)`);
    }

    if (!item.bayCode) continue;

    const { rows: bayRows } = await pool.query(
      `INSERT INTO bays (bay_code, floor, registered_lat, registered_lng, api_key_hash, last_seen_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (bay_code) DO UPDATE
         SET floor = EXCLUDED.floor,
             registered_lat = EXCLUDED.registered_lat,
             registered_lng = EXCLUDED.registered_lng,
             last_seen_at = NOW()
       RETURNING id`,
      [item.bayCode, item.floor, item.lat, item.lng, hashDeviceKey(item.deviceKey)]
    );
    const bayId = bayRows[0].id;

    const t = item.telemetry;
    await pool.query(
      `INSERT INTO telemetry (bay_id, mq135_raw, mq4_raw, temp_c, humidity, classification, alert_level)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [bayId, t.mq135_raw, t.mq4_raw, t.temp_c, t.humidity, t.classification, t.alert_level]
    );

    const { rows: existingInc } = await pool.query(
      `SELECT id FROM incidents WHERE bay_id = $1 AND photo_s3_key = $2 LIMIT 1`,
      [bayId, item.s3Key]
    );
    if (existingInc.length === 0) {
      await pool.query(
        `INSERT INTO incidents (bay_id, alert_level, classification, photo_s3_key, escalated_to)
         VALUES ($1, $2, $3, $4, $5)`,
        [bayId, t.alert_level, t.classification, item.s3Key, t.alert_level >= 3 ? "manager" : "watchman"]
      );
    }
  }

  console.log("Seeded multiple parking incident snapshots in RustFS and PostgreSQL.");
  await pool.end();
}

run().catch((err) => {
  console.error("Failed seeding snapshots:", err);
  process.exit(1);
});
