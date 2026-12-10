import express, { Router } from "express";
import { pool } from "../db/pool.js";
import { requireDeviceKey } from "../middleware/auth.js";
import { resolveSnapshotUrl, saveSnapshot } from "../services/storage.js";

const router = Router();

router.post(
  "/",
  requireDeviceKey,
  express.raw({ type: ["image/jpeg", "application/octet-stream"], limit: "5mb" }),
  async (req, res, next) => {
    try {
      let imageBuffer = null;

      if (Buffer.isBuffer(req.body) && req.body.length > 0) {
        imageBuffer = req.body;
      } else if (req.body && typeof req.body.image_base64 === "string") {
        imageBuffer = Buffer.from(req.body.image_base64, "base64");
      }

      if (!imageBuffer || imageBuffer.length === 0) {
        return res.status(400).json({
          error: "Send raw JPEG bytes (Content-Type: image/jpeg) or JSON { image_base64 }"
        });
      }

      const key = await saveSnapshot(req.bay.bay_code, imageBuffer);

      await pool.query(
        `UPDATE incidents
         SET photo_s3_key = $1
         WHERE id = (
           SELECT id FROM incidents
           WHERE bay_id = $2
           ORDER BY created_at DESC
           LIMIT 1
         )`,
        [key, req.bay.id]
      );

      const url = await resolveSnapshotUrl(key);
      return res.status(201).json({ key, url });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
