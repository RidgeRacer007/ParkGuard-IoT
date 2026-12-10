import { Router } from "express";
import { requireUserJwt } from "../middleware/auth.js";
import { classifyTelemetry } from "../services/classifier.js";

const router = Router();

const DEMO_SCENARIOS = {
  normal: {
    bay_code: "B2-04",
    reading: { mq135_raw: 112, mq4_raw: 84, temp_c: 27.3, humidity: 54, duration_s: 30 },
    recent: [],
    note: "Routine air, gas, temperature, and humidity baseline."
  },
  exhaust: {
    bay_code: "B2-04",
    reading: { mq135_raw: 385, mq4_raw: 140, temp_c: 31.4, humidity: 51, duration_s: 15 },
    recent: [{ mq135_raw: 120, mq4_raw: 85, temp_c: 27.5, humidity: 53 }],
    note: "Elevated tailpipe VOC reading without thermal fire signature."
  },
  firecracker_smoke: {
    bay_code: "B2-04",
    reading: { mq135_raw: 410, mq4_raw: 115, temp_c: 29.1, humidity: 44, duration_s: 10 },
    recent: [{ mq135_raw: 118, mq4_raw: 82, temp_c: 27.6, humidity: 53 }],
    note: "Short transient smoke spike with humidity dip (nuisance-alarm filter)."
  },
  cng_leak: {
    bay_code: "B2-04",
    reading: { mq135_raw: 220, mq4_raw: 760, temp_c: 28.0, humidity: 53, duration_s: 45 },
    recent: [{ mq135_raw: 195, mq4_raw: 540, temp_c: 27.8, humidity: 53 }],
    note: "Sustained methane/CNG gas concentration above Level 2 alarm threshold."
  },
  ev_fault: {
    bay_code: "B2-04",
    reading: { mq135_raw: 610, mq4_raw: 280, temp_c: 41.5, humidity: 44, duration_s: 60 },
    recent: [{ mq135_raw: 240, mq4_raw: 120, temp_c: 32.0, humidity: 50 }],
    note: "EV battery thermal rise with mixed VOC off-gassing."
  },
  vehicle_fire: {
    bay_code: "B2-04",
    reading: { mq135_raw: 895, mq4_raw: 345, temp_c: 58.2, humidity: 33, smoke_or_flame: true },
    recent: [{ mq135_raw: 210, mq4_raw: 110, temp_c: 28.5, humidity: 52 }],
    note: "Combined heat, smoke, and gas surge triggering Level 3 Emergency."
  },
  explosion: {
    bay_code: "B2-04",
    reading: { mq135_raw: 950, mq4_raw: 640, temp_c: 64.0, humidity: 26, smoke_or_flame: true },
    recent: [{ mq135_raw: 130, mq4_raw: 90, temp_c: 27.5, humidity: 54 }],
    note: "Rapid concurrent blast/gas and heat surge."
  },
  unwarranted_fire: {
    bay_code: "B2-04",
    reading: { mq135_raw: 840, mq4_raw: 310, temp_c: 54.5, humidity: 35, event_window: false },
    recent: [{ mq135_raw: 140, mq4_raw: 95, temp_c: 28.0, humidity: 53 }],
    note: "Unexpected fire signature outside registered maintenance window."
  },
  spreading_fire: {
    bay_code: "B2-05",
    reading: { mq135_raw: 920, mq4_raw: 380, temp_c: 61.5, humidity: 30, smoke_or_flame: true },
    recent: [{ mq135_raw: 230, mq4_raw: 120, temp_c: 30.0, humidity: 50 }],
    overrideClassification: "spreading_fire",
    note: "Two neighboring bays (B2-04 & B2-05) correlated in Redis 5-minute window."
  },
  network_outage: {
    bay_code: "B2-04",
    reading: { mq135_raw: 880, mq4_raw: 340, temp_c: 57.1, humidity: 33, smoke_or_flame: true },
    recent: [{ mq135_raw: 135, mq4_raw: 92, temp_c: 28.0, humidity: 53 }],
    note: "Simulates LittleFS offline ring-buffer flush with Redis event_hash deduplication."
  }
};

router.post("/:scenario", requireUserJwt, (req, res) => {
  const key = req.params.scenario;
  const spec = DEMO_SCENARIOS[key];
  if (!spec) {
    return res.status(404).json({ error: `Unknown scenario '${key}'` });
  }

  const result = classifyTelemetry(spec.reading, spec.recent);
  if (spec.overrideClassification) {
    result.classification = spec.overrideClassification;
    result.alert_level = 3;
    result.risk_score = 98;
  }

  return res.json({
    scenario: key,
    bay_code: spec.bay_code,
    reading: spec.reading,
    classification: result,
    note: spec.note,
    timestamp: new Date().toISOString()
  });
});

export default router;
