import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import LeafletMap from "./LeafletMap";

const TOKEN_STORAGE_KEY = "parkguard_tg_bot_token";
const CHAT_STORAGE_KEY = "parkguard_tg_chat_id";

const BAY_FALLBACK_PHOTOS = {
  "B2-04": "/assets/incidents/b2-04-vehicle-fire.png",
  "B2-05": "/assets/incidents/b2-05-cng-leak.jpg",
  "EV-B1-02": "/assets/incidents/ev-b1-02-thermal.jpg",
  "ENTRY-01": "/assets/incidents/entry-01-exhaust.jpg"
};

function buildLocalTelegramFallback({ gps, bay }) {
  const bayLat = bay?.registered_lat != null ? Number(bay.registered_lat) : 19.076;
  const bayLng = bay?.registered_lng != null ? Number(bay.registered_lng) : 72.8777;
  const hasPhoneGps = gps && typeof gps.latitude === "number" && typeof gps.longitude === "number";
  const pinLat = hasPhoneGps ? gps.latitude : bayLat;
  const pinLng = hasPhoneGps ? gps.longitude : bayLng;
  const bayCode = bay?.bay_code || "B2-04";
  const floor = bay?.floor || "B2";
  const level = bay?.alert_level ?? 3;
  const confidence = bay?.confidence ?? 97;
  const label = String(bay?.classification || "vehicle_fire").replace(/_/g, " ");
  const positionSource = hasPhoneGps
    ? `phone GPS (${pinLat.toFixed(5)}, ${pinLng.toFixed(5)}${gps.accuracy_m != null ? `, ±${gps.accuracy_m}m` : ""})`
    : "registered location";

  const googleMapsUrl = `https://maps.google.com/?q=${bayLat},${bayLng}`;
  const directionsUrl = hasPhoneGps
    ? `https://www.google.com/maps/dir/?api=1&origin=${pinLat},${pinLng}&destination=${bayLat},${bayLng}`
    : `https://www.google.com/maps/dir/?api=1&destination=${bayLat},${bayLng}`;
  const wazeUrl = `https://waze.com/ul?ll=${bayLat},${bayLng}&navigate=yes`;
  const forwardText = `ParkGuard emergency at Mumbai Demo Garage, ${floor}, bay ${bayCode}; ${label}; position source ${positionSource}. Call 101.`;

  return {
    botName: "ParkGuard Alerts",
    alertLevel: level,
    classification: label,
    confidence,
    building: "Mumbai Demo Garage",
    floor,
    bayCode,
    positionSource,
    pinCoords: { latitude: pinLat, longitude: pinLng },
    targetBayCoords: { latitude: bayLat, longitude: bayLng },
    googleMapsUrl,
    directionsUrl,
    wazeUrl,
    telUrl: "tel:101",
    forwardText,
    photoUrl: bay?.photo_url || BAY_FALLBACK_PHOTOS[bayCode] || "/assets/incidents/b2-04-vehicle-fire.png",
    text: [
      `🚨 ParkGuard Level ${level}: ${label} (${confidence}%)`,
      `Mumbai Demo Garage · ${floor} · ${bayCode}`,
      `Position source: ${positionSource}`,
      `Google Maps: ${googleMapsUrl}`,
      `Directions: ${directionsUrl}`,
      `Waze: ${wazeUrl}`,
      `Call 101 now: tel:101`,
      `Forward to fire brigade: ${forwardText}`
    ].join("\n")
  };
}

export default function PhoneToolsTab({
  authenticated,
  bays = [],
  incidents = [],
  selectedBay,
  onAcknowledge
}) {
  const defaultBay =
    bays.find((b) => Number(b.alert_level || 0) >= 2) || selectedBay || bays[0];

  const [targetBayCode, setTargetBayCode] = useState(defaultBay?.bay_code || "B2-04");
  const [gps, setGps] = useState(null);
  const [gpsStatus, setGpsStatus] = useState(
    "Click 'Capture Phone GPS & Trigger Bot' (or 'Use Demo Phone GPS') to generate live Telegram Bot output."
  );
  const [botToken, setBotToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY) || "");
  const [chatId, setChatId] = useState(() => localStorage.getItem(CHAT_STORAGE_KEY) || "");
  const [telegramData, setTelegramData] = useState(null);
  const [deliveryInfo, setDeliveryInfo] = useState(null);
  const [botStatus, setBotStatus] = useState(null);
  const [sending, setSending] = useState(false);
  const [actionBanner, setActionBanner] = useState("");

  useEffect(() => {
    let active = true;
    function refreshStatus() {
      api
        .getTelegramStatus()
        .then((res) => {
          if (active && res) setBotStatus(res);
        })
        .catch(() => {});
    }
    refreshStatus();
    const timer = setInterval(refreshStatus, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const activeBay = useMemo(
    () => bays.find((b) => b.bay_code === targetBayCode) || defaultBay,
    [bays, targetBayCode, defaultBay]
  );

  const activeIncident = useMemo(
    () =>
      incidents.find(
        (inc) => inc.bay_code === activeBay?.bay_code && !inc.acknowledged_at
      ) || incidents.find((inc) => inc.bay_code === activeBay?.bay_code),
    [incidents, activeBay]
  );

  const displayTelegram = useMemo(() => {
    if (telegramData) return telegramData;
    return buildLocalTelegramFallback({ gps, bay: activeBay });
  }, [telegramData, gps, activeBay]);

  function saveCredentials(nextToken, nextChat) {
    setBotToken(nextToken);
    setChatId(nextChat);
    if (nextToken) localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
    if (nextChat) localStorage.setItem(CHAT_STORAGE_KEY, nextChat);
    else localStorage.removeItem(CHAT_STORAGE_KEY);
  }

  async function runTelegramDispatch(nextGps) {
    setSending(true);
    setActionBanner("");
    const bayLat = activeBay?.registered_lat != null ? Number(activeBay.registered_lat) : 19.076;
    const bayLng = activeBay?.registered_lng != null ? Number(activeBay.registered_lng) : 72.8777;
    const payload = {
      latitude: nextGps?.latitude ?? null,
      longitude: nextGps?.longitude ?? null,
      accuracy_m: nextGps?.accuracy_m ?? null,
      bay_code: activeBay?.bay_code || "B2-04",
      floor: activeBay?.floor || "B2",
      bay_lat: bayLat,
      bay_lng: bayLng,
      classification: activeBay?.classification || "vehicle_fire",
      alert_level: activeBay?.alert_level ?? 3,
      confidence: activeBay?.confidence ?? 97,
      photo_url:
        activeBay?.photo_url ||
        activeIncident?.photo_url ||
        null,
      ...(botToken.trim() ? { telegram_bot_token: botToken.trim() } : {}),
      ...(chatId.trim() ? { telegram_chat_id: chatId.trim() } : {})
    };

    try {
      if (authenticated && nextGps) {
        await api.sendPhoneLocation({ ...payload, send_telegram: false }).catch(() => {});
      }
      const res = await api.sendTelegramAlert(payload);
      setTelegramData(res.telegram);
      setDeliveryInfo(res.telegramDelivery);
      if (res.telegramDelivery?.delivered) {
        setGpsStatus("Phone GPS captured & delivered live to your Telegram Bot chat!");
      } else {
        setGpsStatus(
          res.telegramDelivery?.reason ||
            "Phone GPS captured and Telegram Bot output rendered."
        );
      }
    } catch (err) {
      setTelegramData(buildLocalTelegramFallback({ gps: nextGps, bay: activeBay }));
      setDeliveryInfo({
        delivered: false,
        mode: "offline-preview",
        reason: err.message
      });
      setGpsStatus(`Generated local Telegram Bot preview (${err.message}).`);
    } finally {
      setSending(false);
    }
  }

  function handleCapturePhoneGps() {
    if (!navigator.geolocation) {
      setGpsStatus("Browser Geolocation unavailable — click 'Use Demo Phone GPS' instead.");
      return;
    }
    setGpsStatus("Requesting phone GPS coordinates...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracy_m: Math.round(pos.coords.accuracy)
        };
        setGps(coords);
        runTelegramDispatch(coords);
      },
      (err) => {
        setGpsStatus(`Location permission unavailable (${err.message}). You can use 'Use Demo Phone GPS' below.`);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function handleUseDemoGps() {
    const demoCoords = {
      latitude: 19.0744,
      longitude: 72.8761,
      accuracy_m: 14
    };
    setGps(demoCoords);
    runTelegramDispatch(demoCoords);
  }

  async function handleTelegramButton(action) {
    if (action === "ack") {
      if (activeIncident?.id && onAcknowledge) {
        await onAcknowledge(activeIncident.id);
      }
      setActionBanner(`Callback query ack:${displayTelegram.bayCode} executed — incident acknowledged.`);
    } else {
      setActionBanner(`Callback query scene:${displayTelegram.bayCode} logged — watchman confirmed at the scene.`);
    }
  }

  const mapMarkers = [
    ...(gps
      ? [
          {
            id: "phone-gps",
            lat: gps.latitude,
            lng: gps.longitude,
            tone: "bay",
            hoverHtml: `<div style="background:#09130f;color:#ecfdf5;padding:10px;font-size:12px;"><strong>Your Phone GPS</strong><br/>${gps.latitude.toFixed(5)}, ${gps.longitude.toFixed(5)}</div>`,
            popupHtml: `<strong>Your Phone GPS</strong>`
          }
        ]
      : []),
    {
      id: `tg-bay-${displayTelegram.bayCode}`,
      lat: displayTelegram.targetBayCoords.latitude,
      lng: displayTelegram.targetBayCoords.longitude,
      tone: displayTelegram.alertLevel >= 3 ? "emergency" : displayTelegram.alertLevel === 2 ? "alarm" : "warning",
      hoverHtml: `<div style="background:#09130f;color:#ecfdf5;"><img src="${displayTelegram.photoUrl}" style="width:100%;height:105px;object-fit:cover;display:block;" /><div style="padding:8px 10px;font-size:12px;"><strong>${displayTelegram.bayCode}</strong> · ${displayTelegram.classification}</div></div>`,
      popupHtml: `<strong>Bay ${displayTelegram.bayCode}</strong>`
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-400/80">
            Phone Geolocation &amp; Telegram Bot Dispatch
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            Phone GPS &amp; ParkGuard Alerts Bot
          </h1>
          <p className="text-sm text-emerald-100/60">
            Captures your Phone GPS location, links it to the active bay incident, and sends or previews the live <span className="font-mono text-emerald-300">ParkGuard Alerts</span> Telegram Bot output.
          </p>
        </div>
        <span className="rounded-full border border-emerald-700 bg-[#09130f] px-3 py-1 font-mono text-xs text-emerald-300">
          {deliveryInfo?.delivered ? "TELEGRAM BOT CONNECTED ✓" : "GPS + BOT INTEGRATED"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Phone GPS & Telegram Bot Setup */}
        <article className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-mono uppercase text-emerald-400/70">
                Step 1 · GPS + Bot Config
              </p>
              <h2 className="text-lg font-semibold text-white">
                Phone GPS &amp; Telegram Bot Trigger
              </h2>
            </div>
            <span className="font-mono text-xl text-emerald-400">&#8982;</span>
          </div>

          <div>
            <label className="block font-mono text-xs text-emerald-200/80 mb-1">
              Target Alert Bay
            </label>
            <select
              value={activeBay?.bay_code || "B2-04"}
              onChange={(e) => setTargetBayCode(e.target.value)}
              className="w-full rounded-lg border border-emerald-900 bg-[#050a08] px-3 py-2 font-mono text-xs text-white"
            >
              {(bays.length ? bays : [{ bay_code: "B2-04", floor: "B2", classification: "vehicle_fire", alert_level: 3 }]).map((b) => (
                <option key={b.bay_code} value={b.bay_code}>
                  {b.bay_code} (Floor {b.floor || "B2"} · L{b.alert_level ?? 0} {b.classification || "normal"})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleCapturePhoneGps}
              disabled={sending}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-slate-950"
            >
              {sending ? "Sending..." : "Use My Phone GPS & Run Bot"}
            </button>
            <button
              type="button"
              onClick={handleUseDemoGps}
              disabled={sending}
              className="rounded-lg border border-emerald-700 bg-[#050a08] hover:border-emerald-400 px-3 py-2 font-mono text-xs text-emerald-200"
            >
              Use Demo Mumbai GPS
            </button>
          </div>

          <div className="rounded-xl border border-emerald-950 bg-[#050a08] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold text-emerald-300">
                {botStatus?.configured
                  ? `BOT ONLINE: @${botStatus.botUsername}`
                  : "LIVE TELEGRAM BOT PUSH"}
              </span>
              <a
                href={botStatus?.botUrl || "https://t.me/ParkGuardAlert_bot"}
                target="_blank"
                rel="noreferrer"
                className="rounded border border-sky-600/70 bg-sky-950/50 px-2 py-0.5 font-mono text-[10px] text-sky-300 hover:border-sky-400"
              >
                Open @{botStatus?.botUsername || "ParkGuardAlert_bot"} ↗
              </a>
            </div>
            <p className="text-[11px] text-emerald-100/75">
              {botStatus?.paired
                ? `Auto-paired to Telegram Chat ID ${botStatus.pairedChatId}${
                    botStatus.pairedUsername ? ` (@${botStatus.pairedUsername})` : ""
                  }. Click below to push directly to your phone!`
                : "Open your bot on Telegram and tap Start (/start) once—ParkGuard auto-detects your Chat ID (or enter an override below)."}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="password"
                value={botToken}
                onChange={(e) => saveCredentials(e.target.value, chatId)}
                placeholder={botStatus?.configured ? "Server Bot Token active (optional override)" : "Bot Token (123456:ABC...)"}
                className="rounded-lg border border-emerald-900 bg-[#09130f] px-3 py-2 font-mono text-xs text-white focus:border-emerald-400 focus:outline-none"
              />
              <input
                type="text"
                value={chatId}
                onChange={(e) => saveCredentials(botToken, e.target.value)}
                placeholder={botStatus?.pairedChatId ? `Paired: ${botStatus.pairedChatId}` : "Chat ID (auto after /start)"}
                className="rounded-lg border border-emerald-900 bg-[#09130f] px-3 py-2 font-mono text-xs text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => runTelegramDispatch(gps)}
              disabled={sending}
              className="w-full rounded-lg border border-sky-600/70 bg-sky-950/40 hover:bg-sky-900/50 px-3 py-2 font-mono text-xs font-semibold text-sky-200"
            >
              Send Alert Pin + Photo to Telegram Bot Now
            </button>
          </div>

          <p className="font-mono text-xs text-emerald-300/85">{gpsStatus}</p>

          <pre className="overflow-x-auto rounded-lg border border-emerald-950 bg-[#050a08] p-3 font-mono text-[11px] text-emerald-200/80 max-h-48">
            {JSON.stringify(
              {
                phoneGps: gps || "Not captured yet",
                targetBay: displayTelegram.bayCode,
                telegramDelivery: deliveryInfo || { mode: "preview-ready" }
              },
              null,
              2
            )}
          </pre>
        </article>

        {/* Right: Telegram Bot Output Preview (ParkGuard Alerts Bot) */}
        <article className="rounded-xl border border-sky-800/60 bg-[#0c1622] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-sky-900/60 pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-500 font-bold text-slate-950">
                PA
              </div>
              <div>
                <h2 className="text-base font-bold text-white">ParkGuard Alerts</h2>
                <p className="font-mono text-[11px] text-sky-300/80">bot · Telegram Output</p>
              </div>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${
                deliveryInfo?.delivered
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-300"
                  : "border-sky-700 bg-sky-950/60 text-sky-300"
              }`}
            >
              {deliveryInfo?.delivered ? "SENT VIA BOT API ✓" : "LIVE BOT OUTPUT"}
            </span>
          </div>

          {/* Telegram sendLocation Map Pin Bubble */}
          <div className="overflow-hidden rounded-xl border border-sky-900/70 bg-[#132132]">
            <LeafletMap
              center={[displayTelegram.pinCoords.latitude, displayTelegram.pinCoords.longitude]}
              zoom={15}
              markers={mapMarkers}
              heightClass="h-44"
              ariaLabel="Telegram bot sendLocation pin preview"
            />
          </div>

          {/* Telegram sendPhoto + sendMessage Bubble */}
          <div className="rounded-xl border border-sky-900/70 bg-[#172638] p-4 space-y-3 text-xs">
            {displayTelegram.photoUrl && (
              <img
                src={displayTelegram.photoUrl}
                alt={`Telegram photo for ${displayTelegram.bayCode}`}
                className="h-36 w-full rounded-lg object-cover border border-sky-900/80"
              />
            )}

            <div className="space-y-1 text-slate-100 leading-relaxed">
              <p className="font-bold text-white">
                &#128680; ParkGuard Level {displayTelegram.alertLevel}: {displayTelegram.classification} ({displayTelegram.confidence}%)
              </p>
              <p className="text-slate-200">
                {displayTelegram.building} &middot; {displayTelegram.floor} &middot; {displayTelegram.bayCode}
              </p>
              <p className="text-sky-200">
                Position source: {displayTelegram.positionSource}
              </p>
              <p>
                Google Maps:{" "}
                <a
                  href={displayTelegram.googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 underline break-all"
                >
                  {displayTelegram.googleMapsUrl}
                </a>
              </p>
              <p>
                Directions:{" "}
                <a
                  href={displayTelegram.directionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 underline break-all"
                >
                  {displayTelegram.directionsUrl}
                </a>
              </p>
              <p>
                Waze:{" "}
                <a
                  href={displayTelegram.wazeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 underline break-all"
                >
                  {displayTelegram.wazeUrl}
                </a>
              </p>
              <p>
                Call 101 now:{" "}
                <a href={displayTelegram.telUrl} className="text-red-300 underline">
                  tel:101
                </a>
              </p>
              <p className="text-slate-300 pt-1">
                Forward to fire brigade: {displayTelegram.forwardText}
              </p>
            </div>

            {/* Inline Keyboard Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleTelegramButton("ack")}
                className="rounded-lg bg-[#233952] hover:bg-[#2c4766] py-2 font-semibold text-white transition-colors"
              >
                Acknowledge
              </button>
              <button
                type="button"
                onClick={() => handleTelegramButton("scene")}
                className="rounded-lg bg-[#233952] hover:bg-[#2c4766] py-2 font-semibold text-white transition-colors"
              >
                I am at the scene
              </button>
            </div>

            {actionBanner && (
              <div className="rounded-lg border border-emerald-700/80 bg-emerald-950/60 px-3 py-2 font-mono text-[11px] text-emerald-300">
                {actionBanner}
              </div>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
