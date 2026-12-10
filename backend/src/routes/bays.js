import { Router } from "express";
import { pool } from "../db/pool.js";
import { requireUserJwt } from "../middleware/auth.js";
import { redisStore } from "../services/redisStore.js";

const router = Router();

router.get("/", requireUserJwt, async (_req, res, next) => {
  try {
    const { rows: bays } = await pool.query(
      `SELECT id, bay_code, floor, registered_lat, registered_lng, last_seen_at
       FROM bays
       ORDER BY bay_code ASC`
    );

    const enriched = await Promise.all(
      bays.map(async (bay) => {
        const cached = await redisStore.getBayLatest(bay.bay_code);
        if (cached) {
          return { ...bay, ...cached };
        }

        const { rows: latest } = await pool.query(
          `SELECT mq135_raw, mq4_raw, temp_c, humidity, classification, alert_level, recorded_at
           FROM telemetry
           WHERE bay_id = $1
           ORDER BY recorded_at DESC
           LIMIT 1`,
          [bay.id]
        );
        return {
          ...bay,
          ...(latest[0] || {
            mq135_raw: null,
            mq4_raw: null,
            temp_c: null,
            humidity: null,
            classification: "normal",
            alert_level: 0
          })
        };
      })
    );

    return res.json({ bays: enriched });
  } catch (err) {
    return next(err);
  }
});

router.get("/:id/history", requireUserJwt, async (req, res, next) => {
  try {
    const bayId = Number(req.params.id);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 40)));
    if (!Number.isInteger(bayId) || bayId <= 0) {
      return res.status(400).json({ error: "Invalid bay ID" });
    }

    const { rows } = await pool.query(
      `SELECT id, bay_id, mq135_raw, mq4_raw, temp_c, humidity, classification, alert_level, recorded_at
       FROM telemetry
       WHERE bay_id = $1
       ORDER BY recorded_at DESC
       LIMIT $2`,
      [bayId, limit]
    );

    return res.json({ history: rows.reverse() });
  } catch (err) {
    return next(err);
  }
});

export default router;
