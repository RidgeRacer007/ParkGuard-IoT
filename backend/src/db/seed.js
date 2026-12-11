import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcrypt";
import { pool } from "./pool.js";

export function hashDeviceKey(rawKey) {
  return crypto.createHash("sha256").update(String(rawKey)).digest("hex");
}

async function runSeed() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const schemaPath = path.resolve(__dirname, "../../schema.sql");
  const schemaSql = await fs.readFile(schemaPath, "utf8");
  await pool.query(schemaSql);

  const watchmanHash = await bcrypt.hash("watchman123", 10);
  const managerHash = await bcrypt.hash("manager123", 10);

  await pool.query(
    `INSERT INTO users (email, password_hash, role)
     VALUES ($1, $2, 'watchman'), ($3, $4, 'manager')
     ON CONFLICT (email) DO NOTHING`,
    ["watchman@parkguard.local", watchmanHash, "manager@parkguard.local", managerHash]
  );

  const defaultBays = [
    { code: "B2-04", floor: "B2", lat: 19.076, lng: 72.8777, key: "pg-dev-b2-04-key" },
    { code: "B2-05", floor: "B2", lat: 19.0761, lng: 72.8778, key: "pg-dev-b2-05-key" },
    { code: "EV-B1-02", floor: "B1", lat: 19.0748, lng: 72.8759, key: "pg-dev-ev-b1-02-key" },
    { code: "ENTRY-01", floor: "G", lat: 19.0772, lng: 72.8791, key: "pg-dev-entry-01-key" }
  ];

  for (const bay of defaultBays) {
    await pool.query(
      `INSERT INTO bays (bay_code, floor, registered_lat, registered_lng, api_key_hash)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (bay_code) DO NOTHING`,
      [bay.code, bay.floor, bay.lat, bay.lng, hashDeviceKey(bay.key)]
    );
  }

  console.log("ParkGuard schema & seed complete.");
  console.log("Demo users: watchman@parkguard.local / watchman123, manager@parkguard.local / manager123");
  console.log("Demo device keys: B2-04 -> pg-dev-b2-04-key, B2-05 -> pg-dev-b2-05-key");
  await pool.end();
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runSeed().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
}
