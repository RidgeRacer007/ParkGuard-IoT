import { Router } from "express";
import { requireUserJwt } from "../middleware/auth.js";

const router = Router();

router.post("/", requireUserJwt, (req, res) => {
  const { latitude, longitude, accuracy_m } = req.body || {};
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

  return res.json({
    source: "phone GPS",
    user_id: req.user.id,
    latitude,
    longitude,
    accuracy_m: typeof accuracy_m === "number" ? accuracy_m : null,
    recorded_at: new Date().toISOString()
  });
});

export default router;
