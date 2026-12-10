import { Router } from "express";
import { pool } from "../db/pool.js";
import { requireUserJwt } from "../middleware/auth.js";
import { resolveSnapshotUrl } from "../services/storage.js";

const router = Router();

router.get("/", requireUserJwt, async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT i.*, b.bay_code, b.floor, u.email AS acknowledged_by_email
       FROM incidents i
       JOIN bays b ON b.id = i.bay_id
       LEFT JOIN users u ON u.id = i.acknowledged_by
       ORDER BY i.created_at DESC
       LIMIT 100`
    );

    const incidents = await Promise.all(
      rows.map(async (row) => ({
        ...row,
        photo_url: await resolveSnapshotUrl(row.photo_s3_key)
      }))
    );

    return res.json({ incidents });
  } catch (err) {
    return next(err);
  }
});

router.patch("/:id/ack", requireUserJwt, async (req, res, next) => {
  try {
    const incidentId = Number(req.params.id);
    if (!Number.isInteger(incidentId) || incidentId <= 0) {
      return res.status(400).json({ error: "Invalid incident ID" });
    }

    const { rows } = await pool.query(
      `UPDATE incidents
       SET acknowledged_by = $1,
           acknowledged_at = COALESCE(acknowledged_at, NOW())
       WHERE id = $2
       RETURNING *`,
      [req.user.id, incidentId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Incident not found" });
    }

    return res.json({ incident: rows[0] });
  } catch (err) {
    return next(err);
  }
});

export default router;
