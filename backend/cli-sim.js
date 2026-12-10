#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { classifyTelemetry } from "./src/services/classifier.js";

dotenv.config();

const args = process.argv.slice(2);
function getFlag(name, fallback) {
  const idx = args.indexOf(`--${name}`);
  if (idx === -1 || idx + 1 >= args.length) return fallback;
  return args[idx + 1];
}

const scenario = getFlag("scenario", "normal");
const bayCode = getFlag("bay", "B2-04");
const shouldPost = args.includes("--post");
const apiUrl = getFlag("api-url", "http://localhost:3000/api/telemetry");
const deviceKey = getFlag("device-key", "pg-dev-b2-04-key");

const PRESETS = {
  normal: [
    { mq135_raw: 112, mq4_raw: 84, temp_c: 27.3, humidity: 54 },
    { mq135_raw: 116, mq4_raw: 86, temp_c: 27.4, humidity: 54 }
  ],
  exhaust: [
    { mq135_raw: 120, mq4_raw: 85, temp_c: 27.5, humidity: 53 },
    { mq135_raw: 365, mq4_raw: 145, temp_c: 31.0, humidity: 51 },
    { mq135_raw: 185, mq4_raw: 95, temp_c: 28.4, humidity: 53 }
  ],
  cng_leak: [
    { mq135_raw: 190, mq4_raw: 540, temp_c: 27.8, humidity: 53 },
    { mq135_raw: 220, mq4_raw: 745, temp_c: 28.1, humidity: 52 }
  ],
  ev_fault: [
    { mq135_raw: 480, mq4_raw: 230, temp_c: 39.2, humidity: 44 },
    { mq135_raw: 590, mq4_raw: 275, temp_c: 42.4, humidity: 42 }
  ],
  vehicle_fire: [
    { mq135_raw: 420, mq4_raw: 210, temp_c: 36.0, humidity: 46 },
    { mq135_raw: 895, mq4_raw: 350, temp_c: 58.6, humidity: 32 }
  ],
  network_outage: [
    { mq135_raw: 135, mq4_raw: 92, temp_c: 28.0, humidity: 53, buffered: true },
    { mq135_raw: 640, mq4_raw: 290, temp_c: 49.5, humidity: 38, buffered: true },
    { mq135_raw: 880, mq4_raw: 340, temp_c: 57.1, humidity: 33, buffered: true }
  ]
};

const samples = PRESETS[scenario];
if (!samples) {
  console.error(
    `Unknown scenario "${scenario}". Choose one of: ${Object.keys(PRESETS).join(", ")}`
  );
  process.exit(1);
}

console.log(`=== ParkGuard CLI Scenario Simulator: ${scenario} (Bay ${bayCode}) ===`);

const recent = [];
const offlineBufferPath = path.resolve(process.cwd(), ".sim-offline-buffer.json");

for (let i = 0; i < samples.length; i += 1) {
  const sample = samples[i];
  const recordedAt = new Date(Date.now() + i * 3000).toISOString();
  const eventHash = crypto
    .createHash("sha256")
    .update(`${bayCode}:${recordedAt}:${sample.mq135_raw}:${sample.mq4_raw}`)
    .digest("hex")
    .slice(0, 16);

  const verdict = classifyTelemetry(sample, recent);
  recent.unshift(sample);

  const packet = {
    bay_code: bayCode,
    mq135_raw: sample.mq135_raw,
    mq4_raw: sample.mq4_raw,
    temp_c: sample.temp_c,
    humidity: sample.humidity,
    event_hash: eventHash,
    recorded_at: recordedAt,
    predicted_classification: verdict.classification,
    predicted_level: verdict.alert_level
  };

  console.log(JSON.stringify(packet));

  if (scenario === "network_outage" && !shouldPost) {
    const existing = fs.existsSync(offlineBufferPath)
      ? JSON.parse(fs.readFileSync(offlineBufferPath, "utf8"))
      : [];
    existing.push(packet);
    fs.writeFileSync(offlineBufferPath, JSON.stringify(existing, null, 2));
  }

  if (shouldPost) {
    const res = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-device-key": deviceKey
      },
      body: JSON.stringify(packet)
    });
    const body = await res.json().catch(() => ({}));
    console.log(`POST ${res.status}:`, JSON.stringify(body));
  }
}

if (scenario === "network_outage" && !shouldPost) {
  console.log(`Buffered offline packets written to ${offlineBufferPath} (pass --post to replay).`);
}
