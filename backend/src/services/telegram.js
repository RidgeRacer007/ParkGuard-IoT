import { config } from "../config.js";

const BOT_TOKEN_PATTERN = /^\d{6,}:[A-Za-z0-9_-]{20,}$/;

export function buildTelegramAlertPayload({
  latitude,
  longitude,
  accuracyM = null,
  bayCode = "B2-04",
  floor = "B2",
  building = "Mumbai Demo Garage",
  bayLat = 19.076,
  bayLng = 72.8777,
  classification = "vehicle_fire",
  alertLevel = 3,
  confidence = 97,
  photoUrl = null
}) {
  const hasPhoneGps =
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    typeof longitude === "number" &&
    Number.isFinite(longitude);

  const targetLat = typeof bayLat === "number" ? bayLat : Number(bayLat || 19.076);
  const targetLng = typeof bayLng === "number" ? bayLng : Number(bayLng || 72.8777);
  const pinLat = hasPhoneGps ? latitude : targetLat;
  const pinLng = hasPhoneGps ? longitude : targetLng;

  const positionSource = hasPhoneGps
    ? `phone GPS (${pinLat.toFixed(5)}, ${pinLng.toFixed(5)}${accuracyM != null ? `, ±${Math.round(accuracyM)}m` : ""})`
    : "registered location";

  const label = String(classification || "vehicle_fire").replace(/_/g, " ");
  const googleMapsUrl = `https://maps.google.com/?q=${targetLat},${targetLng}`;
  const directionsUrl = hasPhoneGps
    ? `https://www.google.com/maps/dir/?api=1&origin=${pinLat},${pinLng}&destination=${targetLat},${targetLng}`
    : `https://www.google.com/maps/dir/?api=1&destination=${targetLat},${targetLng}`;
  const wazeUrl = `https://waze.com/ul?ll=${targetLat},${targetLng}&navigate=yes`;
  const telUrl = "tel:101";

  const forwardText = `ParkGuard emergency at ${building}, ${floor}, bay ${bayCode}; ${label}; position source ${positionSource}. Call 101.`;

  const text = [
    `🚨 ParkGuard Level ${alertLevel}: ${label} (${confidence}%)`,
    `${building} · ${floor} · ${bayCode}`,
    `Position source: ${positionSource}`,
    `Google Maps: ${googleMapsUrl}`,
    `Directions: ${directionsUrl}`,
    `Waze: ${wazeUrl}`,
    `Call 101 now: ${telUrl}`,
    `Forward to fire brigade: ${forwardText}`
  ].join("\n");

  const inlineKeyboard = {
    inline_keyboard: [
      [
        { text: "Acknowledge", callback_data: `ack:${bayCode}` },
        { text: "I am at the scene", callback_data: `scene:${bayCode}` }
      ]
    ]
  };

  return {
    botName: "ParkGuard Alerts",
    alertLevel,
    classification: label,
    confidence,
    building,
    floor,
    bayCode,
    positionSource,
    phoneGps: hasPhoneGps ? { latitude: pinLat, longitude: pinLng, accuracy_m: accuracyM } : null,
    targetBayCoords: { latitude: targetLat, longitude: targetLng },
    pinCoords: { latitude: pinLat, longitude: pinLng },
    googleMapsUrl,
    directionsUrl,
    wazeUrl,
    telUrl,
    forwardText,
    photoUrl,
    text,
    inlineKeyboard
  };
}

export async function dispatchTelegramAlert(payload, credentials = {}) {
  const token = String(credentials.botToken || config.telegramBotToken || "").trim();
  const chatId = String(credentials.chatId || config.telegramChatId || "").trim();

  if (!token || !chatId) {
    return {
      delivered: false,
      mode: "preview-ready",
      reason: "Configure TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID (or enter them above) to push to your Telegram app."
    };
  }

  if (!BOT_TOKEN_PATTERN.test(token)) {
    return {
      delivered: false,
      mode: "invalid-token",
      reason: "Telegram Bot Token format appears invalid (expected digits:token from @BotFather)."
    };
  }

  const base = `https://api.telegram.org/bot${token}`;
  const results = [];

  try {
    const locRes = await fetch(`${base}/sendLocation`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        latitude: payload.pinCoords.latitude,
        longitude: payload.pinCoords.longitude
      })
    });
    const locJson = await locRes.json().catch(() => ({}));
    results.push({ method: "sendLocation", ok: Boolean(locJson.ok), status: locRes.status, result: locJson });

    const msgRes = await fetch(`${base}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: payload.text,
        disable_web_page_preview: true,
        reply_markup: payload.inlineKeyboard
      })
    });
    const msgJson = await msgRes.json().catch(() => ({}));
    results.push({ method: "sendMessage", ok: Boolean(msgJson.ok), status: msgRes.status, result: msgJson });

    if (payload.photoUrl && payload.photoUrl.startsWith("https://")) {
      const photoRes = await fetch(`${base}/sendPhoto`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          photo: payload.photoUrl,
          caption: `Bay ${payload.bayCode} · ${payload.classification} (Level ${payload.alertLevel})`.slice(0, 900)
        })
      });
      const photoJson = await photoRes.json().catch(() => ({}));
      results.push({ method: "sendPhoto", ok: Boolean(photoJson.ok), status: photoRes.status, result: photoJson });
    }

    const msgOk = results.some((r) => r.method === "sendMessage" && r.ok);
    return {
      delivered: msgOk,
      mode: msgOk ? "telegram-api-sent" : "telegram-api-error",
      reason: msgOk
        ? "Delivered live location pin & alert message via Telegram Bot API."
        : results.find((r) => !r.ok)?.result?.description || "Telegram Bot API rejected the request.",
      results
    };
  } catch (err) {
    return {
      delivered: false,
      mode: "network-error",
      reason: err.message
    };
  }
}
