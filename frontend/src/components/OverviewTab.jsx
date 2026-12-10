import React, { useState } from "react";
import { MOCK_CAMERAS } from "../data/referenceData";
import BayStatusCard from "./BayStatusCard";
import GasHeatChart from "./GasHeatChart";

export default function OverviewTab({
  bays,
  selectedBay,
  onSelectBay,
  history,
  incidents,
  apiStatusLabel,
  lastUpdated,
  serialConnected,
  serialStatus,
  onConnectSerial,
  onConnectBridge,
  onDisconnectSerial,
  onNavigateTab,
  onOpenResponsePlan,
  onOpenSnapshotModal
}) {
  const [timeRange, setTimeRange] = useState("30M");
  const [camAddress, setCamAddress] = useState("");
  const [camStreamUrl, setCamStreamUrl] = useState("");
  const [camError, setCamError] = useState("");

  const activeAlerts = bays.filter((b) => Number(b.alert_level || 0) >= 2);
  const peakTemp = bays.length
    ? Math.max(...bays.map((b) => Number(b.temp_c || 0)))
    : 27.4;
  const maxMq135 = bays.length
    ? Math.max(...bays.map((b) => Number(b.mq135_raw || 0)))
    : 112;
  const airIndex = Math.min(100, Math.max(12, Math.round((maxMq135 / 1000) * 100)));

  const currentBay = selectedBay || bays[0] || {};
  const riskScore =
    currentBay.risk_score ??
    (Number(currentBay.alert_level) === 3
      ? 91
      : Number(currentBay.alert_level) === 2
      ? 76
      : Number(currentBay.alert_level) === 1
      ? 34
      : 12);
  const confidence = currentBay.confidence ?? 94;
  const tempRise = Math.max(0, Number(currentBay.temp_c || 27) - 27).toFixed(1);
  const gasDev = Math.max(0, Math.round(((Number(currentBay.mq135_raw || 112) - 112) / 900) * 100));

  const filteredHistory =
    timeRange === "10M"
      ? history.slice(-15)
      : timeRange === "30M"
      ? history.slice(-30)
      : history;

  function handleConnectCam(e) {
    e.preventDefault();
    const trimmed = camAddress.trim();
    if (!trimmed) {
      setCamError("Enter the camera IP address first");
      return;
    }
    const base = trimmed.startsWith("http") ? trimmed : `http://${trimmed}`;
    setCamStreamUrl(`${base.replace(/\/$/, "")}/stream`);
    setCamError("");
  }

  const ringColor =
    riskScore >= 75 ? "#ef4444" : riskScore >= 45 ? "#f59e0b" : "#10b981";
  const riskBadgeText =
    riskScore >= 75 ? "HIGH RISK" : riskScore >= 45 ? "ELEVATED" : "LOW RISK";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-400/80">
            Control Room / Live Overview
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            Parking operations
          </h1>
          <p className="text-sm text-emerald-100/60">
            Live telemetry from ESP32 bay nodes &amp; simulator controls; Chart.js trends update every 3s.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono">
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-emerald-300">
            {apiStatusLabel}
          </span>
          <span className="text-emerald-200/50">Updated {lastUpdated}</span>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-4">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-emerald-300/70">
            <span>Monitored Nodes</span>
            <span>&#8984;</span>
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white">
            {String(bays.length).padStart(2, "0")}
          </div>
          <p className="mt-1 text-xs text-emerald-400">
            &#9679; {bays.length} online &middot; Basement B2
          </p>
        </div>

        <div className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-4">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-emerald-300/70">
            <span>Active Alerts</span>
            <span>!</span>
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white">
            {String(activeAlerts.length).padStart(2, "0")}
          </div>
          <p
            className={`mt-1 text-xs ${
              activeAlerts.length > 0 ? "text-red-400" : "text-emerald-400"
            }`}
          >
            &#9679;{" "}
            {activeAlerts.length > 0
              ? `${activeAlerts.length} Level 2+ active`
              : "All bays nominal"}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-4">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-emerald-300/70">
            <span>Peak Temperature</span>
            <span>&#9832;</span>
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white">
            {peakTemp.toFixed(1)} &deg;C
          </div>
          <p className="mt-1 text-xs text-amber-300/90">
            &uarr; +{Math.max(0, peakTemp - 27).toFixed(1)}&deg;C above 27.0&deg;C baseline
          </p>
        </div>

        <div className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-4">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-emerald-300/70">
            <span>Air Quality Index</span>
            <span>&#9673;</span>
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white">
            {airIndex} <span className="text-base text-emerald-300/60">/100</span>
          </div>
          <p className="mt-1 text-xs text-emerald-200/70">
            {airIndex >= 60 ? "Elevated VOC/smoke" : "Normal air quality"}
          </p>
        </div>
      </section>

      {/* Hardware Telemetry Panel */}
      <section className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-400/70">
              Hardware Telemetry &middot; ESP32 USB Serial (115200 baud) / Wi-Fi
            </p>
            <h2 className="text-lg font-semibold text-white">
              ESP32 DevKit V1 &middot; {currentBay.bay_code || "B2-04"}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {serialConnected ? (
              <button
                type="button"
                onClick={onDisconnectSerial}
                className="rounded-lg border border-red-500/50 bg-red-500/15 px-3 py-1.5 font-mono text-xs font-semibold text-red-200 hover:bg-red-500/25"
              >
                Disconnect USB Serial
              </button>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onConnectSerial}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 font-mono text-xs font-semibold text-slate-950"
                >
                  Connect USB Serial (COM4)
                </button>
                <button
                  type="button"
                  onClick={onConnectBridge}
                  className="rounded-lg border border-emerald-700 bg-[#050a08] hover:bg-emerald-950 px-3 py-1.5 font-mono text-xs text-emerald-200"
                >
                  Connect COM4 Bridge
                </button>
              </div>
            )}
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 font-mono text-xs text-emerald-300">
              &#9679; {currentBay.classification || "normal"} (Level {currentBay.alert_level ?? 0})
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-emerald-900/50 bg-[#050a08] p-3.5">
            <span className="text-[11px] font-mono uppercase text-emerald-300/60">
              DHT22 Temperature (GPIO 4)
            </span>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {currentBay.temp_c != null ? `${Number(currentBay.temp_c).toFixed(1)} °C` : "— °C"}
            </div>
          </div>
          <div className="rounded-lg border border-emerald-900/50 bg-[#050a08] p-3.5">
            <span className="text-[11px] font-mono uppercase text-emerald-300/60">
              DHT22 Humidity (GPIO 4)
            </span>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {currentBay.humidity != null ? `${Number(currentBay.humidity).toFixed(1)} % RH` : "— % RH"}
            </div>
          </div>
          <div className="rounded-lg border border-emerald-900/50 bg-[#050a08] p-3.5">
            <span className="text-[11px] font-mono uppercase text-emerald-300/60">
              MQ-135 Air Quality (GPIO 35)
            </span>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {currentBay.mq135_raw ?? "—"} <span className="text-xs text-emerald-400/60">raw</span>
            </div>
            {currentBay.mq135_voltage != null && (
              <div className="mt-0.5 font-mono text-[11px] text-emerald-300/70">
                {Number(currentBay.mq135_voltage).toFixed(2)} V (10k/15k divider)
              </div>
            )}
          </div>
          <div className="rounded-lg border border-emerald-900/50 bg-[#050a08] p-3.5">
            <span className="text-[11px] font-mono uppercase text-emerald-300/60">
              MQ-4 Methane / CH4 (GPIO 34)
            </span>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {currentBay.mq4_raw ?? "—"} <span className="text-xs text-emerald-400/60">raw</span>
            </div>
            {currentBay.mq4_voltage != null && (
              <div className="mt-0.5 font-mono text-[11px] text-emerald-300/70">
                {Number(currentBay.mq4_voltage).toFixed(2)} V (10k/15k divider)
              </div>
            )}
          </div>
        </div>
        {serialStatus && (
          <p className="mt-3 font-mono text-[11px] text-emerald-300/75">
            Serial: {serialStatus}
          </p>
        )}
      </section>

      {/* Analytics & Risk Row */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-2 flex items-center justify-end gap-1.5">
            {["10M", "30M", "ALL"].map((rng) => (
              <button
                key={rng}
                type="button"
                onClick={() => setTimeRange(rng)}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] border ${
                  timeRange === rng
                    ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                    : "border-emerald-900/60 bg-[#09130f] text-emerald-300/60 hover:text-emerald-200"
                }`}
              >
                LAST {rng}
              </button>
            ))}
          </div>
          <GasHeatChart bayCode={currentBay.bay_code} readings={filteredHistory} />
        </div>

        {/* AI Risk Estimate */}
        <div className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-mono uppercase text-emerald-400/70">
                  Parking Zone / {currentBay.bay_code || "B2-04"}
                </p>
                <h2 className="text-base font-semibold text-white">Risk estimate</h2>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold border ${
                  riskScore >= 75
                    ? "border-red-500/60 bg-red-500/15 text-red-300"
                    : riskScore >= 45
                    ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                    : "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                }`}
              >
                {riskBadgeText}
              </span>
            </div>

            <div className="mt-5 flex items-center gap-4">
              <div
                className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(${ringColor} ${riskScore * 3.6}deg, #10241b 0deg)`
                }}
              >
                <div className="flex h-19 w-19 flex-col items-center justify-center rounded-full bg-[#09130f]">
                  <span className="font-mono text-2xl font-bold text-white">{riskScore}</span>
                  <span className="font-mono text-[10px] text-emerald-300/60">/100</span>
                </div>
              </div>
              <div>
                <div className="font-semibold text-white font-mono">
                  {currentBay.classification || "normal"}
                </div>
                <p className="mt-1 text-xs text-emerald-100/60">
                  Rule-based classifier &amp; multi-bay Redis correlator ({confidence}% confidence)
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-emerald-200/80 mb-1">
                  <span>Temperature rise</span>
                  <span className="font-mono">+{tempRise}&deg;C</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#050a08] overflow-hidden">
                  <div
                    className="h-full bg-red-500 transition-all"
                    style={{ width: `${Math.min(100, Number(tempRise) * 3)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-emerald-200/80 mb-1">
                  <span>Air quality deviation</span>
                  <span className="font-mono">+{gasDev}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#050a08] overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${Math.min(100, gasDev)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenResponsePlan}
            className="mt-5 w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 py-2.5 text-xs font-semibold text-slate-950 transition-colors"
          >
            Open response plan
          </button>
        </div>
      </section>

      {/* Camera Wall */}
      <section className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-400/70">
              Video Surveillance
            </p>
            <div className="flex items-center gap-2.5 mt-0.5">
              <h2 className="text-lg font-semibold text-white">Camera wall</h2>
              <span className="rounded-full border border-emerald-700/70 bg-[#050a08] px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
                03 FEEDS
              </span>
            </div>
          </div>
          <span className="rounded-full border border-amber-500/40 bg-amber-950/20 px-3 py-1 font-mono text-[11px] text-amber-200/80">
            FICTIONAL CCTV MOCKUP &middot; NOT LIVE VIDEO
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.45fr_1fr_1fr]">
          {MOCK_CAMERAS.map((cam) => {
            const matchingBay = bays.find((b) => b.bay_code === cam.bayCode);
            const lvl = Number(matchingBay?.alert_level || 0);
            const badge =
              lvl >= 2 ? "ALERT" : lvl === 1 ? "WATCH" : cam.defaultStatus;
            const matchingInc = incidents.find((i) => i.bay_code === cam.bayCode);
            const imgSrc = matchingInc?.photo_url || cam.image;

            return (
              <div
                key={cam.id}
                onClick={() =>
                  onOpenSnapshotModal(
                    matchingInc
                      ? { ...matchingInc, photo_url: matchingInc.photo_url || cam.image }
                      : {
                          bay_code: cam.bayCode,
                          classification: matchingBay?.classification || cam.defaultStatus.toLowerCase(),
                          created_at: new Date().toISOString(),
                          photo_url: cam.image
                        }
                  )
                }
                className="cursor-pointer rounded-xl border border-emerald-900/60 bg-[#050a08] overflow-hidden flex flex-col justify-between hover:border-emerald-500/60 transition-colors"
              >
                <div className="relative h-56 w-full overflow-hidden bg-[#040907]">
                  <img
                    src={imgSrc}
                    alt={`${cam.id} ${cam.zone}`}
                    className={`h-full w-full object-cover ${cam.cropClass || ""}`}
                  />
                  {!cam.lead && (
                    <div className="absolute inset-0 bg-[#040907]/45 flex flex-col items-center justify-center text-center px-3">
                      <span className="font-mono text-sm text-emerald-400">↗</span>
                      <span className="mt-1 font-mono text-sm font-bold tracking-wider text-white">
                        {cam.centerTitle}
                      </span>
                      <span className="text-xs text-emerald-100/70">
                        Simulated camera tile
                      </span>
                    </div>
                  )}

                  {/* Top-left MOCK FEED pill */}
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-full border border-emerald-800/70 bg-[#050a08]/85 px-2.5 py-0.5 font-mono text-[10px] text-emerald-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                    MOCK FEED
                  </div>

                  {/* Top-right CAM ID + time pill */}
                  <div className="absolute top-2.5 right-2.5 rounded-full border border-emerald-800/70 bg-[#050a08]/85 px-2.5 py-0.5 font-mono text-[10px] text-emerald-200">
                    {cam.id} {cam.time}
                  </div>

                  {/* Bottom-left scene label on lead card */}
                  {cam.overlayPill && (
                    <div className="absolute bottom-2.5 left-2.5 rounded-full border border-emerald-500/50 bg-[#050a08]/90 px-2.5 py-0.5 font-mono text-[10px] text-emerald-200">
                      {cam.overlayPill}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 p-3.5 border-t border-emerald-950">
                  <div>
                    <div className="text-xs font-semibold text-white">{cam.zone}</div>
                    <div className="text-[11px] text-emerald-200/60">{cam.subtitle}</div>
                  </div>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                      badge === "ALERT"
                        ? "border-red-500/60 bg-red-500/20 text-red-300"
                        : badge === "WATCH"
                        ? "border-amber-500/60 bg-amber-500/20 text-amber-300"
                        : "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {badge}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Full-width Connect your ESP32-CAM bar */}
        <form
          onSubmit={handleConnectCam}
          className="rounded-xl border border-emerald-800/70 bg-[#050a08] p-4 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="max-w-xl">
            <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
              Hardware Preview
            </p>
            <h3 className="text-sm font-semibold text-white">
              Connect your ESP32-CAM
            </h3>
            <p className="mt-0.5 text-xs text-emerald-100/60">
              This is the real camera slot. It stays offline until the camera is flashed, connected to Wi-Fi, and its stream address is entered.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={camAddress}
              onChange={(e) => setCamAddress(e.target.value)}
              placeholder="http://192.168.1.42"
              className="w-52 rounded-lg border border-emerald-900 bg-[#09130f] px-3 py-2 font-mono text-xs text-white focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950"
            >
              Connect camera
            </button>
            <span className="font-mono text-xs text-amber-300/90">
              {camError || (camStreamUrl ? "Stream linked" : "Waiting for camera")}
            </span>
          </div>

          {camStreamUrl && (
            <div className="w-full overflow-hidden rounded-lg border border-emerald-800">
              <img
                src={camStreamUrl}
                alt="ESP32-CAM Live Stream"
                className="max-h-64 w-full object-contain bg-black"
              />
            </div>
          )}
        </form>
      </section>

      {/* Bottom 2-Column Activity & Fleet Row */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[11px] font-mono uppercase text-emerald-400/70">Recent Activity</p>
              <h2 className="text-base font-semibold text-white">Event stream</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("incidents")}
              className="text-xs font-mono text-emerald-400 hover:underline"
            >
              View all ↗
            </button>
          </div>
          <div className="space-y-2.5">
            {incidents.slice(0, 3).map((inc) => (
              <div
                key={inc.id}
                onClick={() => onOpenSnapshotModal(inc)}
                className="cursor-pointer flex items-center justify-between rounded-lg border border-emerald-900/50 bg-[#050a08] px-3.5 py-2.5 hover:border-emerald-600/50"
              >
                <div>
                  <div className="font-mono text-xs font-semibold text-white">
                    {inc.classification}
                  </div>
                  <div className="text-[11px] text-emerald-200/60">
                    {inc.bay_code} &middot; {new Date(inc.created_at).toLocaleTimeString()}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                    inc.alert_level >= 3
                      ? "bg-red-500/20 text-red-300"
                      : inc.alert_level === 2
                      ? "bg-orange-500/20 text-orange-300"
                      : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  LEVEL {inc.alert_level}
                </span>
              </div>
            ))}
            {incidents.length === 0 && (
              <p className="text-xs text-emerald-200/50 py-4 text-center">
                No recent incidents yet. Run a scenario in the Scenarios tab to test.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[11px] font-mono uppercase text-emerald-400/70">Fleet Status</p>
              <h2 className="text-base font-semibold text-white">Monitoring nodes</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("locations")}
              className="text-xs font-mono text-emerald-400 hover:underline"
            >
              Locations ↗
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {bays.map((bay) => (
              <BayStatusCard
                key={bay.id}
                bay={bay}
                selected={bay.id === currentBay.id}
                onSelect={onSelectBay}
              />
            ))}
          </div>
        </div>
      </section>

      <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 px-4 py-3 text-xs text-amber-200/80">
        <strong>PARKGUARD OPERATIONS &middot;</strong> Live sensor values come from ESP32 bay nodes (via Node.js + PostgreSQL + Redis). Simulator presets and illustrative CCTV tiles are for bench testing and do not replace certified life-safety equipment.
      </div>
    </div>
  );
}
