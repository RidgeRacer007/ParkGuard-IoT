/**
 * Rule-based hazard classifier separating transient exhaust / festival smoke
 * spikes from sustained CNG leaks, EV battery thermal faults, vehicle fires,
 * and rapid blast/gas explosions.
 *
 * @param {object} reading Current telemetry sample
 * @param {number} reading.mq135_raw Smoke/VOC reading (ppm or scaled ADC)
 * @param {number} reading.mq4_raw Methane/CNG reading (ppm or scaled ADC)
 * @param {number} reading.temp_c Ambient bay temperature in Celsius
 * @param {number} reading.humidity Relative humidity percentage
 * @param {number} [reading.duration_s] Event duration in seconds
 * @param {boolean} [reading.smoke_or_flame] Camera/visual confirmation flag
 * @param {boolean} [reading.event_window] Whether a registered event window is active
 * @param {Array<object>} [recentReadings] Previous samples for this bay (newest first)
 * @returns {{ classification: string, alert_level: number, risk_score: number, confidence: number, reason: string }}
 */
export function classifyTelemetry(reading, recentReadings = []) {
  const mq135 = Number(reading.mq135_raw);
  const mq4 = Number(reading.mq4_raw);
  const temp = Number(reading.temp_c);
  const humidity = Number(reading.humidity);
  const durationS = Number(reading.duration_s || 0);
  const smokeOrFlame = Boolean(reading.smoke_or_flame);

  const prevTemps = recentReadings.slice(0, 5).map((r) => Number(r.temp_c));
  const prevMq135 = recentReadings.slice(0, 5).map((r) => Number(r.mq135_raw));
  const prevHumidity = recentReadings.slice(0, 5).map((r) => Number(r.humidity));

  const minRecentTemp = prevTemps.length > 0 ? Math.min(...prevTemps) : temp;
  const minRecentMq135 = prevMq135.length > 0 ? Math.min(...prevMq135) : mq135;
  const maxRecentHumidity = prevHumidity.length > 0 ? Math.max(...prevHumidity) : humidity;

  const tempDelta = temp - minRecentTemp;
  const gasDelta = mq135 - minRecentMq135;
  const humidityDrop = maxRecentHumidity - humidity;

  // Level 3: Rapid blast / combined fire + gas explosion
  if (tempDelta >= 18 && gasDelta >= 350 && mq4 >= 450) {
    return {
      classification: "explosion",
      alert_level: 3,
      risk_score: 96,
      confidence: 95,
      reason: "Simultaneous extreme thermal jump and explosive gas/smoke surge"
    };
  }

  // Level 3: Vehicle fire — intense smoke/VOCs coupled with high heat or sharp thermal spike
  if (
    (temp >= 48 && mq135 >= 600) ||
    (temp >= 55 && mq135 >= 400) ||
    (tempDelta >= 15 && mq135 >= 500) ||
    (smokeOrFlame && temp >= 50)
  ) {
    return {
      classification: "vehicle_fire",
      alert_level: 3,
      risk_score: 91,
      confidence: 94,
      reason: "High smoke/VOC concentration combined with rapid thermal escalation"
    };
  }

  // Level 2: EV battery thermal fault — elevated heat + off-gassing before open flame
  if (temp >= 38 && mq135 >= 450 && mq4 >= 200) {
    return {
      classification: "ev_fault",
      alert_level: 2,
      risk_score: 78,
      confidence: 88,
      reason: "Elevated thermal signature with mixed VOC/gas off-gassing"
    };
  }

  // Level 2: Sustained CNG / methane leak (high MQ-4 without fire-level heat)
  const sustainedHighMethane =
    mq4 >= 700 ||
    (mq4 >= 550 && recentReadings.slice(0, 2).some((r) => Number(r.mq4_raw) >= 500));

  if (sustainedHighMethane && temp < 45) {
    return {
      classification: "cng_leak",
      alert_level: 2,
      risk_score: 74,
      confidence: 90,
      reason: "Sustained methane/CNG concentration above safety threshold"
    };
  }

  // Level 1: Brief festival / firecracker smoke (short smoke spike + humidity drop, low heat)
  if (mq135 >= 320 && temp < 36 && (durationS > 0 && durationS < 20 || humidityDrop >= 6)) {
    return {
      classification: "firecracker_smoke",
      alert_level: 1,
      risk_score: 36,
      confidence: 82,
      reason: "Short-duration smoke transient with minimal thermal gradient"
    };
  }

  // Level 1: Transient tailpipe exhaust spike
  if (mq135 >= 280 || mq4 >= 250 || temp >= 37) {
    return {
      classification: "exhaust",
      alert_level: 1,
      risk_score: 32,
      confidence: 85,
      reason: "Moderate VOC/gas or warm air spike consistent with vehicle exhaust"
    };
  }

  return {
    classification: "normal",
    alert_level: 0,
    risk_score: 12,
    confidence: 97,
    reason: "All sensor metrics within calibrated baseline"
  };
}
