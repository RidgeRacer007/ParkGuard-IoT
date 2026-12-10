import test from "node:test";
import assert from "node:assert/strict";
import { classifyTelemetry } from "../src/services/classifier.js";

test("classifies baseline readings as normal (Level 0)", () => {
  const res = classifyTelemetry({
    mq135_raw: 115,
    mq4_raw: 85,
    temp_c: 27.4,
    humidity: 54
  });
  assert.equal(res.classification, "normal");
  assert.equal(res.alert_level, 0);
  assert.ok(res.risk_score < 25);
});

test("classifies transient moderate VOC rise as exhaust (Level 1)", () => {
  const res = classifyTelemetry({
    mq135_raw: 360,
    mq4_raw: 130,
    temp_c: 31.0,
    humidity: 52
  });
  assert.equal(res.classification, "exhaust");
  assert.equal(res.alert_level, 1);
});

test("classifies short smoke spike with humidity drop as firecracker_smoke (Level 1)", () => {
  const res = classifyTelemetry(
    { mq135_raw: 410, mq4_raw: 115, temp_c: 29.1, humidity: 44, duration_s: 10 },
    [{ mq135_raw: 118, mq4_raw: 82, temp_c: 27.6, humidity: 53 }]
  );
  assert.equal(res.classification, "firecracker_smoke");
  assert.equal(res.alert_level, 1);
});

test("classifies sustained high methane without fire heat as cng_leak (Level 2)", () => {
  const res = classifyTelemetry(
    { mq135_raw: 210, mq4_raw: 600, temp_c: 28.0, humidity: 53 },
    [{ mq135_raw: 190, mq4_raw: 530, temp_c: 27.8, humidity: 53 }]
  );
  assert.equal(res.classification, "cng_leak");
  assert.equal(res.alert_level, 2);
});

test("classifies elevated heat + mixed gas/VOC as ev_fault (Level 2)", () => {
  const res = classifyTelemetry({
    mq135_raw: 540,
    mq4_raw: 260,
    temp_c: 41.2,
    humidity: 44
  });
  assert.equal(res.classification, "ev_fault");
  assert.equal(res.alert_level, 2);
});

test("classifies intense smoke + high heat as vehicle_fire (Level 3)", () => {
  const res = classifyTelemetry(
    { mq135_raw: 890, mq4_raw: 340, temp_c: 57.5, humidity: 32 },
    [{ mq135_raw: 200, mq4_raw: 110, temp_c: 29.0, humidity: 50 }]
  );
  assert.equal(res.classification, "vehicle_fire");
  assert.equal(res.alert_level, 3);
  assert.ok(res.risk_score >= 85);
});

test("classifies rapid concurrent heat + gas blast as explosion (Level 3)", () => {
  const res = classifyTelemetry(
    { mq135_raw: 950, mq4_raw: 640, temp_c: 64.0, humidity: 26 },
    [{ mq135_raw: 130, mq4_raw: 90, temp_c: 27.5, humidity: 54 }]
  );
  assert.equal(res.classification, "explosion");
  assert.equal(res.alert_level, 3);
});
