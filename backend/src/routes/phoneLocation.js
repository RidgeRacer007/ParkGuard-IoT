import { Router } from "express";
import { pool } from "../db/pool.js";
import { requireUserJwt } from "../middleware/auth.js";
import { resolveSnapshotUrl } from "../services/storage.js";
import {
  buildTelegramAlertPayload,
  dispatchTelegramAlert,
  getTelegramBotStatus
} from "../services/telegram.js";

const router = Router();

router.get("/telegram-status", async (_req, res) => {
  const status = await getTelegramBotStatus();
  return res.json(status);
});

async function resolveContextBay(bayCode, fallback = {}) {
  try {
    const { rows } = await pool.query(
      `SELECT b.id, b.bay_code, b.floor, b.registered_lat, b.registered_lng,
              t.classification, t.alert_level, i.id AS incident_id, i.photo_s3_key
       FROM bays b
       LEFT JOIN LATERAL (
         SELECT classification, alert_level
         FROM telemetry
         WHERE bay_id = b.id
         ORDER BY recorded_at DESC
         LIMIT 1
       ) t ON TRUE
       LEFT JOIN LATERAL (
         SELECT id, photo_s3_key
         FROM incidents
         WHERE bay_id = b.id
         ORDER BY created_at DESC
         LIMIT 1
       ) i ON TRUE
       WHERE ($1::text IS NULL AND b.bay_code = 'B2-04') OR b.bay_code = $1
       LIMIT 1`,
      [bayCode || null]
    );
    const row = rows[0];
    if (row) {
      const photoUrl = row.photo_s3_key ? await resolveSnapshotUrl(row.photo_s3_key) : null;
      return {
        bayCode: row.bay_code,
        floor: row.floor || "B2",
        bayLat: row.registered_lat != null ? Number(row.registered_lat) : 19.076,
        bayLng: row.registered_lng != null ? Number(row.registered_lng) : 72.8777,
        classification: row.classification || fallback.classification || "vehicle_fire",
        alertLevel: row.alert_level ?? fallback.alertLevel ?? 3,
        incidentId: row.incident_id || null,
        photoUrl
      };
    }
  } catch {
    // Fallback cleanly if PostgreSQL is offline
  }

  return {
    bayCode: bayCode || fallback.bayCode || "B2-04",
    floor: fallback.floor || "B2",
    bayLat: fallback.bayLat != null ? Number(fallback.bayLat) : 19.076,
    bayLng: fallback.bayLng != null ? Number(fallback.bayLng) : 72.8777,
    classification: fallback.classification || "vehicle_fire",
    alertLevel: fallback.alertLevel ?? 3,
    incidentId: null,
    photoUrl: fallback.photoUrl || null
  };
}

router.post("/", requireUserJwt, async (req, res) => {
  const {
    latitude,
    longitude,
    accuracy_m,
    bay_code,
    telegram_bot_token,
    telegram_chat_id,
    send_telegram
  } = req.body || {};

  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return res.status(400).json({ error: "Valid latitude and longitude required" });
  }

  const bayCtx = await resolveContextBay(bay_code);
  const telegramPayload = buildTelegramAlertPayload({
    latitude,
    longitude,
    accuracyM: typeof accuracy_m === "number" ? accuracy_m : null,
    ...bayCtx
  });

  const delivery =
    send_telegram !== false
      ? await dispatchTelegramAlert(telegramPayload, {
          botToken: telegram_bot_token,
          chatId: telegram_chat_id
        })
      : {
          delivered: false,
          mode: "preview-ready",
          reason: "Formatted live Phone GPS Telegram alert payload."
        };

  return res.json({
    source: "phone GPS",
    user_id: req.user.id,
    latitude,
    longitude,
    accuracy_m: typeof accuracy_m === "number" ? accuracy_m : null,
    recorded_at: new Date().toISOString(),
    telegram: telegramPayload,
    telegramDelivery: delivery
  });
});

router.post("/telegram-preview", async (req, res) => {
  const {
    latitude,
    longitude,
    accuracy_m,
    bay_code,
    classification,
    alert_level,
    confidence,
    bay_lat,
    bay_lng,
    floor,
    photo_url,
    telegram_bot_token,
    telegram_chat_id
  } = req.body || {};

  const bayCtx = await resolveContextBay(bay_code, {
    classification,
    alertLevel: alert_level,
    bayLat: bay_lat,
    bayLng: bay_lng,
    floor,
    photoUrl: photo_url
  });

  const telegramPayload = buildTelegramAlertPayload({
    latitude: typeof latitude === "number" ? latitude : null,
    longitude: typeof longitude === "number" ? longitude : null,
    accuracyM: typeof accuracy_m === "number" ? accuracy_m : null,
    confidence: typeof confidence === "number" ? confidence : 97,
    ...bayCtx,
    photoUrl: bayCtx.photoUrl || photo_url || null
  });

  const delivery = await dispatchTelegramAlert(telegramPayload, {
    botToken: telegram_bot_token,
    chatId: telegram_chat_id
  });

  return res.json({
    source: telegramPayload.phoneGps ? "phone GPS" : "registered location",
    latitude: telegramPayload.pinCoords.latitude,
    longitude: telegramPayload.pinCoords.longitude,
    accuracy_m: typeof accuracy_m === "number" ? accuracy_m : null,
    incidentId: bayCtx.incidentId,
    telegram: telegramPayload,
    telegramDelivery: delivery,
    recorded_at: new Date().toISOString()
  });
});

export default router;
