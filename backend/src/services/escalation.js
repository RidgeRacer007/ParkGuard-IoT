import { config } from "../config.js";
import { pool } from "../db/pool.js";
import { sendAlertEmail } from "./mailer.js";
import { resolveSnapshotUrl } from "./storage.js";
import { buildTelegramAlertPayload, dispatchTelegramAlert } from "./telegram.js";

export async function notifyWatchman(incident, bay, reading) {
  const snapshotUrl = incident.photo_s3_key
    ? await resolveSnapshotUrl(incident.photo_s3_key)
    : "Snapshot pending";

  const subject = `[ParkGuard L${incident.alert_level}] ${incident.classification} at Bay ${bay.bay_code}`;
  const textBody = [
    `Bay: ${bay.bay_code} (Floor ${bay.floor})`,
    `Coordinates: ${bay.registered_lat ?? "N/A"}, ${bay.registered_lng ?? "N/A"}`,
    `Classification: ${incident.classification} (Level ${incident.alert_level})`,
    `Sensors: MQ-135=${reading.mq135_raw} ppm, MQ-4=${reading.mq4_raw} ppm, Temp=${reading.temp_c}°C, Humidity=${reading.humidity}%`,
    `Snapshot: ${snapshotUrl}`,
    `Action: Acknowledge within ${config.escalationSeconds}s before escalation to Manager.`
  ].join("\n");

  await sendAlertEmail({
    to: config.watchmanEmail,
    subject,
    textBody
  });

  if (incident.alert_level >= 2) {
    const tgPayload = buildTelegramAlertPayload({
      bayCode: bay.bay_code,
      floor: bay.floor || "B2",
      bayLat: bay.registered_lat ?? 19.076,
      bayLng: bay.registered_lng ?? 72.8777,
      classification: incident.classification,
      alertLevel: incident.alert_level,
      photoUrl: snapshotUrl.startsWith("http") ? snapshotUrl : null
    });
    await dispatchTelegramAlert(tgPayload).catch(() => {});
  }
}

export async function escalateOverdueIncidents() {
  const { rows } = await pool.query(
    `SELECT i.*, b.bay_code, b.floor, b.registered_lat, b.registered_lng
     FROM incidents i
     JOIN bays b ON b.id = i.bay_id
     WHERE i.acknowledged_at IS NULL
       AND i.escalated_to = 'watchman'
       AND i.alert_level >= 2
       AND i.created_at <= NOW() - ($1 * INTERVAL '1 second')`,
    [config.escalationSeconds]
  );

  for (const inc of rows) {
    await pool.query(
      `UPDATE incidents SET escalated_to = 'manager' WHERE id = $1`,
      [inc.id]
    );
    const snapshotUrl = inc.photo_s3_key
      ? await resolveSnapshotUrl(inc.photo_s3_key)
      : "No snapshot uploaded";

    await sendAlertEmail({
      to: config.managerEmail,
      subject: `[ESCALATED -> MANAGER] Unacknowledged ${inc.classification} at ${inc.bay_code}`,
      textBody: [
        `Incident #${inc.id} was not acknowledged by Watchman within ${config.escalationSeconds}s.`,
        `Bay: ${inc.bay_code} (${inc.registered_lat ?? "N/A"}, ${inc.registered_lng ?? "N/A"})`,
        `Alert Level: ${inc.alert_level} (${inc.classification})`,
        `Snapshot: ${snapshotUrl}`
      ].join("\n")
    });
  }
  return rows.length;
}

export function startEscalationWorker() {
  const timer = setInterval(() => {
    escalateOverdueIncidents().catch((err) => {
      console.error("Escalation worker error:", err.message);
    });
  }, 15000);
  timer.unref();
  return timer;
}
