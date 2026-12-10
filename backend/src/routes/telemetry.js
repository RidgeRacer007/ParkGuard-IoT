import { Router } from "express";
import { pool } from "../db/pool.js";
import { requireDeviceKey } from "../middleware/auth.js";
import { classifyTelemetry } from "../services/classifier.js";
import { notifyWatchman } from "../services/escalation.js";
import { redisStore } from "../services/redisStore.js";

const router = Router();

router.post("/", requireDeviceKey, async (req, res, next) => {
  try {
    const { mq135_raw, mq4_raw, temp_c, humidity, event_hash, recorded_at } = req.body || {};

    const numbersValid = [mq135_raw, mq4_raw, temp_c, humidity].every(
      (v) => typeof v === "number" && Number.isFinite(v)
    );
    if (!numbersValid) {
      return res.status(400).json({
        error: "mq135_raw, mq4_raw, temp_c, and humidity must be finite numbers"
      });
    }

    // Deduplicate buffered offline replays via Redis
    if (event_hash) {
      const claimed = await redisStore.claimEventHash(String(event_hash));
      if (!claimed) {
        return res.status(200).json({ deduplicated: true, event_hash });
      }
    }

    const bay = req.bay;
    const { rows: recentRows } = await pool.query(
      `SELECT mq135_raw, mq4_raw, temp_c, humidity, recorded_at
       FROM telemetry
       WHERE bay_id = $1
       ORDER BY recorded_at DESC
       LIMIT 5`,
      [bay.id]
    );

    let result = classifyTelemetry(
      { mq135_raw, mq4_raw, temp_c, humidity },
      recentRows
    );

    // Check multi-bay spreading_fire correlation via Redis sorted set
    if (result.alert_level >= 2) {
      const { spreading } = await redisStore.recordAlarmAndCheckSpreading(bay.bay_code);
      if (spreading) {
        result = {
          classification: "spreading_fire",
          alert_level: 3,
          reason: "Multi-bay Level 2+ alarms detected within 5-minute correlation window"
        };
      }
    }

    const ts = recorded_at ? new Date(recorded_at) : new Date();
    const { rows: inserted } = await pool.query(
      `INSERT INTO telemetry
        (bay_id, mq135_raw, mq4_raw, temp_c, humidity, classification, alert_level, event_hash, recorded_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        bay.id,
        Math.round(mq135_raw),
        Math.round(mq4_raw),
        temp_c,
        humidity,
        result.classification,
        result.alert_level,
        event_hash || null,
        ts
      ]
    );

    await pool.query(`UPDATE bays SET last_seen_at = NOW() WHERE id = $1`, [bay.id]);

    const latestPayload = {
      id: bay.id,
      bay_code: bay.bay_code,
      floor: bay.floor,
      mq135_raw: Math.round(mq135_raw),
      mq4_raw: Math.round(mq4_raw),
      temp_c,
      humidity,
      classification: result.classification,
      alert_level: result.alert_level,
      last_seen_at: new Date().toISOString()
    };
    await redisStore.setBayLatest(bay.bay_code, latestPayload);

    let incident = null;
    if (result.alert_level >= 1) {
      const cooldownOk = await redisStore.acquireIncidentCooldown(bay.bay_code, 60);
      if (cooldownOk) {
        const { rows: incRows } = await pool.query(
          `INSERT INTO incidents (bay_id, alert_level, classification)
           VALUES ($1, $2, $3)
           RETURNING *`,
          [bay.id, result.alert_level, result.classification]
        );
        incident = incRows[0];
        if (result.alert_level >= 2) {
          notifyWatchman(incident, bay, latestPayload).catch((err) => {
            console.error("Watchman notify failed:", err.message);
          });
        }
      } else {
        await pool.query(
          `UPDATE incidents
           SET alert_level = GREATEST(alert_level, $1),
               classification = CASE WHEN $1 >= alert_level THEN $2 ELSE classification END
           WHERE id = (
             SELECT id FROM incidents
             WHERE bay_id = $3 AND acknowledged_at IS NULL
             ORDER BY created_at DESC
             LIMIT 1
           )`,
          [result.alert_level, result.classification, bay.id]
        );
      }
    }

    return res.status(201).json({
      telemetry: inserted[0],
      classification: result,
      incident
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
