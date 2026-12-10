/**
 * Stateful line parser for the user's ESP32 USB Serial sketch output:
 *   Temp: 28.4 C | Hum: 54.0 %
 *   MQ4   (methane/CH4)  raw: 412  voltage: 0.55 V
 *   MQ135 (air quality)  raw: 520  voltage: 0.70 V
 *   -----------------------------
 * Also accepts single-line JSON payloads from parkguard_node.ino.
 */
export function createSerialPacketParser() {
  let draft = {};

  function classifyReading(r) {
    const mq135 = Number(r.mq135_raw || 0);
    const mq4 = Number(r.mq4_raw || 0);
    const temp = Number(r.temp_c ?? 27);

    if ((temp >= 48 && mq135 >= 1800) || (temp >= 55 && mq135 >= 1200)) {
      return { classification: "vehicle_fire", alert_level: 3, risk_score: 91, confidence: 94 };
    }
    if (temp >= 38 && mq135 >= 1400 && mq4 >= 800) {
      return { classification: "ev_fault", alert_level: 2, risk_score: 78, confidence: 88 };
    }
    if (mq4 >= 2200 && temp < 45) {
      return { classification: "cng_leak", alert_level: 2, risk_score: 74, confidence: 90 };
    }
    if (mq135 >= 1100 || mq4 >= 1000 || temp >= 37) {
      return { classification: "exhaust", alert_level: 1, risk_score: 34, confidence: 85 };
    }
    return { classification: "normal", alert_level: 0, risk_score: 12, confidence: 97 };
  }

  function finalizeIfReady() {
    if (draft.mq4_raw == null && draft.mq135_raw == null && draft.temp_c == null) {
      return null;
    }
    const packet = {
      bay_code: draft.bay_code || "B2-04",
      temp_c: draft.temp_c ?? null,
      humidity: draft.humidity ?? null,
      mq4_raw: draft.mq4_raw ?? null,
      mq4_voltage: draft.mq4_voltage ?? null,
      mq135_raw: draft.mq135_raw ?? null,
      mq135_voltage: draft.mq135_voltage ?? null,
      recorded_at: new Date().toISOString()
    };
    const verdict = classifyReading(packet);
    draft = {};
    return { ...packet, ...verdict };
  }

  return function pushLine(rawLine) {
    const line = String(rawLine || "").trim();
    if (!line) return null;

    if (line.startsWith("{")) {
      try {
        const obj = JSON.parse(line);
        if (obj.mq135_raw != null || obj.mq4_raw != null || obj.temp_c != null) {
          const verdict = classifyReading(obj);
          return {
            bay_code: obj.bay_code || "B2-04",
            temp_c: obj.temp_c ?? null,
            humidity: obj.humidity ?? null,
            mq4_raw: obj.mq4_raw ?? null,
            mq4_voltage: obj.mq4_voltage ?? null,
            mq135_raw: obj.mq135_raw ?? null,
            mq135_voltage: obj.mq135_voltage ?? null,
            recorded_at: new Date().toISOString(),
            ...verdict
          };
        }
      } catch {
        return null;
      }
    }

    const tempMatch = line.match(/Temp:\s*(-?\d+(?:\.\d+)?)\s*C\s*\|\s*Hum:\s*(-?\d+(?:\.\d+)?)\s*%/i);
    if (tempMatch) {
      draft.temp_c = Number(tempMatch[1]);
      draft.humidity = Number(tempMatch[2]);
      return null;
    }

    const mq4Match = line.match(/MQ4\b.*?raw:\s*(\d+)\s+voltage:\s*(\d+(?:\.\d+)?)\s*V/i);
    if (mq4Match) {
      draft.mq4_raw = Number(mq4Match[1]);
      draft.mq4_voltage = Number(mq4Match[2]);
      return null;
    }

    const mq135Match = line.match(/MQ135\b.*?raw:\s*(\d+)\s+voltage:\s*(\d+(?:\.\d+)?)\s*V/i);
    if (mq135Match) {
      draft.mq135_raw = Number(mq135Match[1]);
      draft.mq135_voltage = Number(mq135Match[2]);
      return finalizeIfReady();
    }

    if (line.startsWith("---")) {
      return finalizeIfReady();
    }

    return null;
  };
}
