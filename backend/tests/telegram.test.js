import test from "node:test";
import assert from "node:assert/strict";
import { buildTelegramAlertPayload } from "../src/services/telegram.js";

test("builds ParkGuard Alerts Telegram payload using Phone GPS origin", () => {
  const payload = buildTelegramAlertPayload({
    latitude: 19.0744,
    longitude: 72.8761,
    accuracyM: 12,
    bayCode: "B2-04",
    floor: "B2",
    bayLat: 19.076,
    bayLng: 72.8777,
    classification: "vehicle_fire",
    alertLevel: 3,
    confidence: 97
  });

  assert.equal(payload.botName, "ParkGuard Alerts");
  assert.match(payload.text, /ParkGuard Level 3: vehicle fire \(97%\)/);
  assert.match(payload.text, /Position source: phone GPS \(19\.07440, 72\.87610, ±12m\)/);
  assert.match(payload.directionsUrl, /origin=19\.0744,72\.8761&destination=19\.076,72\.8777/);
  assert.equal(payload.inlineKeyboard.inline_keyboard[0][0].text, "Acknowledge");
});
