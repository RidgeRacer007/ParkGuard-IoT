import { config } from "../config.js";
import { pool } from "../db/pool.js";
import { redisStore } from "./redisStore.js";
import { resolveSnapshotUrl } from "./storage.js";

const BOT_TOKEN_PATTERN = /^\d{6,}:[A-Za-z0-9_-]{20,}$/;
const REDIS_CHAT_KEY = "parkguard:telegram:chat_id";
const REDIS_USER_KEY = "parkguard:telegram:username";

const botRuntime = {
  configured: false,
  botId: null,
  botName: "ParkGuard Alerts",
  botUsername: "ParkGuardAlert_bot",
  pairedChatId: config.telegramChatId || "",
  pairedUsername: "",
  lastUpdateAt: null,
  lastOffset: 0
};

async function persistPairedChat(chatId, username = "") {
  if (!chatId) return;
  const normalized = String(chatId);
  botRuntime.pairedChatId = normalized;
  if (username) botRuntime.pairedUsername = username;
  botRuntime.lastUpdateAt = new Date().toISOString();
  if (redisStore.ready && redisStore.client?.isOpen) {
    await redisStore.client.set(REDIS_CHAT_KEY, normalized).catch(() => {});
    if (username) {
      await redisStore.client.set(REDIS_USER_KEY, String(username)).catch(() => {});
    }
  }
}

export async function getTelegramBotStatus() {
  if (!botRuntime.pairedChatId && config.telegramChatId) {
    botRuntime.pairedChatId = String(config.telegramChatId);
  }
  if (!botRuntime.pairedChatId && redisStore.ready && redisStore.client?.isOpen) {
    const saved = await redisStore.client.get(REDIS_CHAT_KEY).catch(() => null);
    const savedUser = await redisStore.client.get(REDIS_USER_KEY).catch(() => null);
    if (saved) botRuntime.pairedChatId = saved;
    if (savedUser) botRuntime.pairedUsername = savedUser;
  }
  return {
    configured: Boolean(config.telegramBotToken),
    online: botRuntime.configured,
    botName: botRuntime.botName,
    botUsername: botRuntime.botUsername,
    botUrl: `https://t.me/${botRuntime.botUsername}`,
    paired: Boolean(botRuntime.pairedChatId),
    pairedChatId: botRuntime.pairedChatId || null,
    pairedUsername: botRuntime.pairedUsername || null,
    lastUpdateAt: botRuntime.lastUpdateAt
  };
}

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
    botName: botRuntime.botName,
    botUsername: botRuntime.botUsername,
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
  const status = await getTelegramBotStatus();
  const chatId = String(credentials.chatId || status.pairedChatId || config.telegramChatId || "").trim();

  if (!token) {
    return {
      delivered: false,
      mode: "preview-ready",
      reason: "Configure TELEGRAM_BOT_TOKEN (or enter your @BotFather token above) to enable Telegram delivery."
    };
  }

  if (!chatId) {
    return {
      delivered: false,
      mode: "awaiting-chat-start",
      reason: `Bot @${botRuntime.botUsername} is online! Open t.me/${botRuntime.botUsername} in Telegram and tap Start (/start) once so ParkGuard captures your Chat ID automatically.`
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
      chatId,
      reason: msgOk
        ? `Delivered live pin & ParkGuard alert to Telegram chat ${chatId} (@${botRuntime.botUsername}).`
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

async function tgApi(method, body = {}) {
  if (!config.telegramBotToken) return null;
  const res = await fetch(`https://api.telegram.org/bot${config.telegramBotToken}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  return res.json().catch(() => null);
}

async function loadPrimaryAlertContext(bayCode = null) {
  const { rows } = await pool.query(
    `SELECT b.id, b.bay_code, b.floor, b.registered_lat, b.registered_lng,
            t.classification, t.alert_level, t.mq135_raw, t.mq4_raw, t.temp_c, t.humidity,
            i.id AS incident_id, i.photo_s3_key, i.acknowledged_at
     FROM bays b
     LEFT JOIN LATERAL (
       SELECT classification, alert_level, mq135_raw, mq4_raw, temp_c, humidity
       FROM telemetry
       WHERE bay_id = b.id
       ORDER BY recorded_at DESC
       LIMIT 1
     ) t ON TRUE
     LEFT JOIN LATERAL (
       SELECT id, photo_s3_key, acknowledged_at
       FROM incidents
       WHERE bay_id = b.id
       ORDER BY created_at DESC
       LIMIT 1
     ) i ON TRUE
     WHERE ($1::text IS NULL OR b.bay_code = $1)
     ORDER BY COALESCE(t.alert_level, 0) DESC, b.bay_code ASC`,
    [bayCode]
  );
  return rows;
}

async function handleTelegramUpdate(update) {
  if (update.message) {
    const msg = update.message;
    const chatId = msg.chat?.id;
    const username = msg.from?.username || msg.from?.first_name || "";
    if (!chatId) return;

    await persistPairedChat(chatId, username);

    if (msg.location) {
      const bays = await loadPrimaryAlertContext();
      const target = bays[0];
      const photoUrl = target?.photo_s3_key ? await resolveSnapshotUrl(target.photo_s3_key) : null;
      const alertPayload = buildTelegramAlertPayload({
        latitude: msg.location.latitude,
        longitude: msg.location.longitude,
        bayCode: target?.bay_code || "B2-04",
        floor: target?.floor || "B2",
        bayLat: target?.registered_lat ? Number(target.registered_lat) : 19.076,
        bayLng: target?.registered_lng ? Number(target.registered_lng) : 72.8777,
        classification: target?.classification || "vehicle_fire",
        alertLevel: target?.alert_level ?? 3,
        photoUrl
      });
      await dispatchTelegramAlert(alertPayload, { chatId: String(chatId) });
      return;
    }

    const text = String(msg.text || "").trim();
    if (text.startsWith("/alert")) {
      const bays = await loadPrimaryAlertContext();
      const target = bays[0];
      const photoUrl = target?.photo_s3_key ? await resolveSnapshotUrl(target.photo_s3_key) : null;
      const alertPayload = buildTelegramAlertPayload({
        bayCode: target?.bay_code || "B2-04",
        floor: target?.floor || "B2",
        bayLat: target?.registered_lat ? Number(target.registered_lat) : 19.076,
        bayLng: target?.registered_lng ? Number(target.registered_lng) : 72.8777,
        classification: target?.classification || "vehicle_fire",
        alertLevel: target?.alert_level ?? 3,
        photoUrl
      });
      await dispatchTelegramAlert(alertPayload, { chatId: String(chatId) });
      return;
    }

    const bays = await loadPrimaryAlertContext();
    const lines = bays.map(
      (b) =>
        `• *${b.bay_code}* (Floor ${b.floor || "B2"}): L${b.alert_level ?? 0} ${String(
          b.classification || "normal"
        ).replace(/_/g, " ")} — ${b.temp_c ?? "--"}°C, MQ135 ${b.mq135_raw ?? "--"} ppm`
    );
    await tgApi("sendMessage", {
      chat_id: chatId,
      parse_mode: "Markdown",
      text: [
        `🛡️ *ParkGuard Alerts Connected*`,
        `Paired Chat ID: \`${chatId}\``,
        "",
        `*Live Sensor Bays (${bays.length}):*`,
        ...lines,
        "",
        `Share your Telegram *Location* (📎 → Location) or use the *Phone GPS & Bot* tab in ParkGuard to route alerts here!`
      ].join("\n"),
      reply_markup: {
        inline_keyboard: [
          [
            { text: "🚨 Send Active Alert Card", callback_data: `send_alert:${bays[0]?.bay_code || "B2-04"}` },
            { text: "🔄 Refresh Bays", callback_data: "refresh_status" }
          ]
        ]
      }
    });
    return;
  }

  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId = cq.message?.chat?.id;
    const username = cq.from?.username || cq.from?.first_name || "";
    const data = String(cq.data || "");
    if (chatId) await persistPairedChat(chatId, username);

    if (data.startsWith("ack:")) {
      const bayCode = data.slice(4) || "B2-04";
      await pool.query(
        `UPDATE incidents
         SET acknowledged_at = COALESCE(acknowledged_at, NOW())
         WHERE bay_id = (SELECT id FROM bays WHERE bay_code = $1 LIMIT 1)
           AND acknowledged_at IS NULL`,
        [bayCode]
      );
      await tgApi("answerCallbackQuery", {
        callback_query_id: cq.id,
        text: `Incident at ${bayCode} acknowledged!`
      });
      if (chatId) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: `✅ Incident at Bay ${bayCode} marked as ACKNOWLEDGED by @${username || "watchman"} in PostgreSQL.`
        });
      }
      return;
    }

    if (data.startsWith("scene:")) {
      const bayCode = data.slice(6) || "B2-04";
      await tgApi("answerCallbackQuery", {
        callback_query_id: cq.id,
        text: `Confirmed at scene for ${bayCode}!`
      });
      if (chatId) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: `🚓 Watchman @${username || "watchman"} confirmed AT THE SCENE for Bay ${bayCode}.`
        });
      }
      return;
    }

    if (data.startsWith("send_alert:")) {
      const bayCode = data.slice(11) || "B2-04";
      await tgApi("answerCallbackQuery", { callback_query_id: cq.id, text: "Sending alert card..." });
      const bays = await loadPrimaryAlertContext(bayCode);
      const target = bays[0];
      const photoUrl = target?.photo_s3_key ? await resolveSnapshotUrl(target.photo_s3_key) : null;
      const alertPayload = buildTelegramAlertPayload({
        bayCode: target?.bay_code || bayCode,
        floor: target?.floor || "B2",
        bayLat: target?.registered_lat ? Number(target.registered_lat) : 19.076,
        bayLng: target?.registered_lng ? Number(target.registered_lng) : 72.8777,
        classification: target?.classification || "vehicle_fire",
        alertLevel: target?.alert_level ?? 3,
        photoUrl
      });
      if (chatId) await dispatchTelegramAlert(alertPayload, { chatId: String(chatId) });
      return;
    }

    if (data === "refresh_status") {
      await tgApi("answerCallbackQuery", { callback_query_id: cq.id, text: "Refreshed bays!" });
      const bays = await loadPrimaryAlertContext();
      const lines = bays.map(
        (b) =>
          `• *${b.bay_code}* (Floor ${b.floor || "B2"}): L${b.alert_level ?? 0} ${String(
            b.classification || "normal"
          ).replace(/_/g, " ")} — ${b.temp_c ?? "--"}°C`
      );
      if (chatId) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          parse_mode: "Markdown",
          text: `🔄 *Updated Bay Status*\n${lines.join("\n")}`
        });
      }
      return;
    }

    await tgApi("answerCallbackQuery", { callback_query_id: cq.id }).catch(() => {});
  }
}

export function startTelegramBotWorker() {
  if (!config.telegramBotToken) return null;

  let busy = false;

  (async () => {
    try {
      const me = await tgApi("getMe");
      if (me?.ok && me.result) {
        botRuntime.configured = true;
        botRuntime.botId = me.result.id;
        botRuntime.botName = me.result.first_name || "ParkGuard Alerts";
        botRuntime.botUsername = me.result.username || "ParkGuardAlert_bot";
        await tgApi("deleteWebhook", { drop_pending_updates: false });
        await tgApi("setMyCommands", {
          commands: [
            { command: "start", description: "Pair this Telegram chat & show live bays" },
            { command: "status", description: "View live temperature/gas status of all bays" },
            { command: "alert", description: "Receive the active emergency alert & photo" }
          ]
        });
        console.log(`Telegram bot online: @${botRuntime.botUsername} (t.me/${botRuntime.botUsername})`);
      } else {
        console.warn("Telegram bot initialization failed:", me?.description || "Unauthorized");
      }
    } catch (err) {
      console.warn("Telegram bot init warning:", err.message);
    }
  })();

  const timer = setInterval(async () => {
    if (busy || !botRuntime.configured) return;
    busy = true;
    try {
      const res = await tgApi("getUpdates", {
        offset: botRuntime.lastOffset,
        timeout: 0,
        limit: 20
      });
      if (res?.ok && Array.isArray(res.result)) {
        for (const upd of res.result) {
          botRuntime.lastOffset = Math.max(botRuntime.lastOffset, Number(upd.update_id) + 1);
          await handleTelegramUpdate(upd).catch((err) => {
            console.error("Telegram update handler error:", err.message);
          });
        }
      }
    } catch {
      // Ignore transient poll errors
    } finally {
      busy = false;
    }
  }, 2500);

  timer.unref();
  return timer;
}
