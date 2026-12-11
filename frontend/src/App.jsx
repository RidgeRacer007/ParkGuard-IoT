import React, { useEffect, useRef, useState } from "react";
import { api, clearAuth, getSavedUser, getToken } from "./api/client";
import IncidentsTab from "./components/IncidentsTab";
import LocationsTab from "./components/LocationsTab";
import LoginPage from "./components/LoginPage";
import OverviewTab from "./components/OverviewTab";
import PhoneToolsTab from "./components/PhoneToolsTab";
import ResponseTab from "./components/ResponseTab";
import ScenariosTab from "./components/ScenariosTab";
import SnapshotModal from "./components/SnapshotModal";
import SystemTab from "./components/SystemTab";
import { SCENARIO_CARDS } from "./data/referenceData";
import { createSerialPacketParser } from "./utils/serialParser";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "incidents", label: "Incidents" },
  { id: "locations", label: "Locations" },
  { id: "response", label: "Response" },
  { id: "scenarios", label: "Scenarios" },
  { id: "tools", label: "Phone GPS & Bot" },
  { id: "system", label: "System" }
];

const INITIAL_BAYS = [
  {
    id: 1,
    bay_code: "B2-04",
    floor: "B2",
    registered_lat: 19.076,
    registered_lng: 72.8777,
    mq135_raw: 115,
    mq4_raw: 85,
    temp_c: 27.2,
    humidity: 54,
    classification: "normal",
    alert_level: 0,
    risk_score: 12,
    confidence: 97,
    photo_url: "/assets/incidents/b2-04-vehicle-fire.png",
    last_seen_at: new Date().toISOString()
  },
  {
    id: 2,
    bay_code: "B2-05",
    floor: "B2",
    registered_lat: 19.0761,
    registered_lng: 72.8778,
    mq135_raw: 110,
    mq4_raw: 82,
    temp_c: 26.9,
    humidity: 55,
    classification: "normal",
    alert_level: 0,
    risk_score: 10,
    confidence: 98,
    photo_url: "/assets/incidents/b2-05-cng-leak.jpg",
    last_seen_at: new Date().toISOString()
  },
  {
    id: 3,
    bay_code: "ENTRY-01",
    floor: "G",
    registered_lat: 19.0772,
    registered_lng: 72.8791,
    mq135_raw: 320,
    mq4_raw: 130,
    temp_c: 30.2,
    humidity: 52,
    classification: "exhaust",
    alert_level: 1,
    risk_score: 28,
    confidence: 85,
    photo_url: "/assets/incidents/entry-01-exhaust.jpg",
    last_seen_at: new Date().toISOString()
  }
];

function buildInitialHistory() {
  const now = Date.now();
  return Array.from({ length: 12 }, (_, idx) => ({
    recorded_at: new Date(now - (11 - idx) * 3000).toISOString(),
    mq135_raw: 110 + (idx % 4) * 3,
    mq4_raw: 82 + (idx % 3) * 2,
    temp_c: 27.1 + (idx % 2) * 0.2
  }));
}

export default function App() {
  const [activeTab, setActiveTab] = useState("overview");
  const [user, setUser] = useState(() => (getToken() ? getSavedUser() : null));
  const [showLoginModal, setShowLoginModal] = useState(false);

  const [bays, setBays] = useState(INITIAL_BAYS);
  const [selectedBayId, setSelectedBayId] = useState(1);
  const [bayFilter, setBayFilter] = useState("ALL");
  const [history, setHistory] = useState(buildInitialHistory);
  const [incidents, setIncidents] = useState([]);
  const [lastScenarioResult, setLastScenarioResult] = useState(null);
  const [runningAllScenarios, setRunningAllScenarios] = useState(false);
  const [activeScenarioId, setActiveScenarioId] = useState(null);
  const [completedScenarioIds, setCompletedScenarioIds] = useState([]);
  const runAllCancelRef = useRef(false);
  const [modalIncident, setModalIncident] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(() => new Date().toLocaleTimeString());
  const [apiConnected, setApiConnected] = useState(false);
  const [serialConnected, setSerialConnected] = useState(false);
  const [serialStatus, setSerialStatus] = useState(
    "Click 'Connect USB Serial (COM4)' (close Arduino Serial Monitor first) or run 'npm run serial' in /backend."
  );
  const serialPortRef = useRef(null);
  const serialReaderRef = useRef(null);
  const lastAlertLevelRef = useRef(0);

  function playAlertTone(level) {
    if (level < 2) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = level >= 3 ? "sawtooth" : "sine";
      osc.frequency.value = level >= 3 ? 880 : 620;
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch {
      // Ignore autoplay blocks
    }
  }

  // Live API polling when authenticated
  useEffect(() => {
    if (!user) {
      setApiConnected(false);
      return;
    }

    let cancelled = false;
    async function poll() {
      try {
        const [baysRes, incRes] = await Promise.all([
          api.getBays(),
          api.getIncidents()
        ]);
        if (cancelled) return;
        const bayList = baysRes.bays || [];
        if (bayList.length > 0) setBays(bayList);
        setIncidents(incRes.incidents || []);
        setApiConnected(true);
        setLastUpdated(new Date().toLocaleTimeString());

        const targetId = selectedBayId || bayList[0]?.id;
        if (targetId) {
          const histRes = await api.getBayHistory(targetId, 40);
          if (!cancelled && histRes.history?.length) {
            setHistory(histRes.history);
          }
        }
      } catch (err) {
        if (err.status === 401) {
          clearAuth();
          setUser(null);
          setApiConnected(false);
        } else {
          setApiConnected(false);
        }
      }
    }

    poll();
    const timer = setInterval(poll, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [user, selectedBayId]);

  function applyLiveSerialPacket(packet) {
    if (!packet) return;
    const nowIso = packet.recorded_at || new Date().toISOString();

    setBays((prev) =>
      prev.map((b) =>
        b.bay_code === (packet.bay_code || "B2-04")
          ? {
              ...b,
              mq135_raw: packet.mq135_raw ?? b.mq135_raw,
              mq135_voltage: packet.mq135_voltage ?? b.mq135_voltage,
              mq4_raw: packet.mq4_raw ?? b.mq4_raw,
              mq4_voltage: packet.mq4_voltage ?? b.mq4_voltage,
              temp_c: packet.temp_c ?? b.temp_c,
              humidity: packet.humidity ?? b.humidity,
              classification: packet.classification || b.classification,
              alert_level: packet.alert_level ?? b.alert_level,
              risk_score: packet.risk_score ?? b.risk_score,
              confidence: packet.confidence ?? b.confidence,
              last_seen_at: nowIso
            }
          : b
      )
    );

    setHistory((prev) => [
      ...prev.slice(-39),
      {
        recorded_at: nowIso,
        mq135_raw: packet.mq135_raw ?? 0,
        mq4_raw: packet.mq4_raw ?? 0,
        temp_c: packet.temp_c ?? 27.0
      }
    ]);

    if (Number(packet.alert_level || 0) >= 2 && Number(packet.alert_level) > lastAlertLevelRef.current) {
      playAlertTone(packet.alert_level);
      setIncidents((prev) => [
        {
          id: Date.now(),
          bay_id: 1,
          bay_code: packet.bay_code || "B2-04",
          alert_level: packet.alert_level,
          classification: packet.classification,
          created_at: nowIso,
          acknowledged_at: null,
          escalated_to: "watchman",
          photo_s3_key: null
        },
        ...prev
      ]);
    }
    lastAlertLevelRef.current = Number(packet.alert_level || 0);
    setLastUpdated(new Date().toLocaleTimeString());
  }

  async function handleConnectSerial() {
    if (!("serial" in navigator)) {
      setSerialStatus("Web Serial API requires Chrome or Edge. Or run 'npm run serial' in /backend.");
      return;
    }

    try {
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: 115200 });
      serialPortRef.current = port;
      setSerialConnected(true);
      setSerialStatus("Connected via Web Serial (115200 baud) — streaming live readings...");

      const decoder = new TextDecoderStream();
      const inputDone = port.readable.pipeTo(decoder.writable).catch(() => {});
      const reader = decoder.readable.getReader();
      serialReaderRef.current = { reader, inputDone };

      const pushLine = createSerialPacketParser();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || "";
        for (const line of lines) {
          const pkt = pushLine(line);
          if (pkt) {
            applyLiveSerialPacket(pkt);
            setSerialStatus(
              `Live USB COM stream · Temp ${pkt.temp_c ?? "--"}°C · MQ4 ${pkt.mq4_raw ?? "--"} (${pkt.mq4_voltage ?? "--"}V) · MQ135 ${pkt.mq135_raw ?? "--"} (${pkt.mq135_voltage ?? "--"}V)`
            );
          }
        }
      }
    } catch (err) {
      setSerialConnected(false);
      setSerialStatus(
        err.message?.includes("Failed to open")
          ? "COM port busy — close Arduino IDE Serial Monitor and try again."
          : `Serial error: ${err.message}`
      );
    }
  }

  async function handleDisconnectSerial() {
    try {
      if (serialReaderRef.current?.es) {
        serialReaderRef.current.es.close();
      }
      if (serialReaderRef.current?.reader) {
        await serialReaderRef.current.reader.cancel().catch(() => {});
      }
      if (serialPortRef.current) {
        await serialPortRef.current.close().catch(() => {});
      }
    } finally {
      serialReaderRef.current = null;
      serialPortRef.current = null;
      setSerialConnected(false);
      setSerialStatus("USB Serial disconnected.");
    }
  }

  async function handleConnectSerialBridge() {
    const isLocalHost =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    const bridgeBase = (
      import.meta.env.VITE_SERIAL_BRIDGE_URL ||
      (isLocalHost ? "http://localhost:3001" : "")
    ).replace(/\/+$/, "");

    if (!bridgeBase) {
      setSerialStatus(
        "On the HTTPS cloud app, click 'Connect USB Serial (COM4)' to stream directly from Chrome/Edge Web Serial."
      );
      return;
    }

    try {
      const res = await fetch(`${bridgeBase}/api/serial/latest`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const es = new EventSource(`${bridgeBase}/api/serial/stream`);
      const parser = createSerialPacketParser();
      es.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data);
          const pkt = parser(JSON.stringify(data));
          if (pkt) {
            applyLiveSerialPacket(pkt);
            setSerialConnected(true);
            setSerialStatus(
              `Live COM4 Bridge · Temp ${pkt.temp_c ?? "--"}°C · MQ4 ${pkt.mq4_raw ?? "--"} (${pkt.mq4_voltage ?? "--"}V) · MQ135 ${pkt.mq135_raw ?? "--"} (${pkt.mq135_voltage ?? "--"}V)`
            );
          }
        } catch {
          // Ignore malformed bridge packet
        }
      };
      es.onerror = () => {
        setSerialConnected(false);
        setSerialStatus("COM4 Bridge disconnected.");
        es.close();
      };
      serialReaderRef.current = { es };
      setSerialConnected(true);
      setSerialStatus(`Connected to Serial Bridge (${bridgeBase}).`);
    } catch {
      setSerialStatus(`Serial Bridge (${bridgeBase}) not reachable. Run 'npm run serial' in /backend or use USB Web Serial.`);
    }
  }

  async function handleRunScenario(sc) {
    const nowIso = new Date().toISOString();
    setActiveScenarioId(sc.id);
    setCompletedScenarioIds((prev) => (prev.includes(sc.id) ? prev : [...prev, sc.id]));

    let apiRes = null;
    if (user && apiConnected) {
      try {
        apiRes = await api.runDemoScenario(sc.id);
      } catch {
        // Fallback to local state update below if offline
      }
    }

    const extraMeta =
      sc.id === "network_outage"
        ? {
            offline_buffer_replayed: 3,
            deduplicated_duplicates: 0,
            event_hashes: ["buf-9d759d", "buf-394085", "buf-7c18a2"]
          }
        : sc.id === "spreading_fire"
        ? { correlated_bays: ["B2-04", "B2-05"], correlation_window_sec: 300 }
        : sc.id === "unwarranted_fire"
        ? { event_window_active: false, verification_required: true }
        : undefined;

    setLastScenarioResult(
      apiRes || {
        scenario: sc.id,
        bay_code: sc.id === "spreading_fire" ? "B2-04 & B2-05" : sc.bayCode,
        reading: sc.reading,
        classification: {
          classification: sc.classification,
          alert_level: sc.alert_level,
          risk_score: sc.risk_score,
          confidence: sc.confidence
        },
        ...(extraMeta ? { details: extraMeta } : {}),
        note: sc.description,
        timestamp: nowIso
      }
    );

    setBays((prev) =>
      prev.map((b) => {
        if (sc.id === "normal") {
          return {
            ...b,
            mq135_raw: sc.reading.mq135_raw,
            mq4_raw: sc.reading.mq4_raw,
            temp_c: sc.reading.temp_c,
            humidity: sc.reading.humidity,
            classification: "normal",
            alert_level: 0,
            risk_score: 12,
            confidence: 97,
            last_seen_at: nowIso
          };
        }

        if (sc.id === "spreading_fire") {
          return {
            ...b,
            mq135_raw: sc.reading.mq135_raw,
            mq4_raw: sc.reading.mq4_raw,
            temp_c: sc.reading.temp_c,
            humidity: sc.reading.humidity,
            classification: "spreading_fire",
            alert_level: 3,
            risk_score: 98,
            confidence: 96,
            last_seen_at: nowIso
          };
        }

        if (b.bay_code === sc.bayCode) {
          return {
            ...b,
            mq135_raw: sc.reading.mq135_raw,
            mq4_raw: sc.reading.mq4_raw,
            temp_c: sc.reading.temp_c,
            humidity: sc.reading.humidity,
            classification: sc.classification,
            alert_level: sc.alert_level,
            risk_score: sc.risk_score,
            confidence: sc.confidence,
            last_seen_at: nowIso
          };
        }
        return b;
      })
    );

    if (sc.id === "network_outage") {
      const baseMs = Date.now();
      setHistory((prev) => [
        ...prev.slice(-37),
        { recorded_at: new Date(baseMs - 6000).toISOString(), mq135_raw: 135, mq4_raw: 92, temp_c: 28.0 },
        { recorded_at: new Date(baseMs - 3000).toISOString(), mq135_raw: 640, mq4_raw: 290, temp_c: 49.5 },
        { recorded_at: nowIso, mq135_raw: sc.reading.mq135_raw, mq4_raw: sc.reading.mq4_raw, temp_c: sc.reading.temp_c }
      ]);
    } else {
      setHistory((prev) => [
        ...prev.slice(-39),
        {
          recorded_at: nowIso,
          mq135_raw: sc.reading.mq135_raw,
          mq4_raw: sc.reading.mq4_raw,
          temp_c: sc.reading.temp_c
        }
      ]);
    }

    if (sc.id === "normal") {
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.acknowledged_at
            ? inc
            : {
                ...inc,
                acknowledged_at: nowIso,
                acknowledged_by_email: "baseline-reset@parkguard.local"
              }
        )
      );
    } else if (sc.alert_level >= 1) {
      setIncidents((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          bay_id: sc.bayCode === "B2-05" ? 2 : 1,
          bay_code: sc.id === "spreading_fire" ? "B2-04 & B2-05" : sc.bayCode,
          alert_level: sc.alert_level,
          classification: sc.classification,
          created_at: nowIso,
          acknowledged_at: null,
          escalated_to: "watchman",
          photo_s3_key: null
        },
        ...prev
      ]);

      if (sc.alert_level > lastAlertLevelRef.current || sc.alert_level >= 2) {
        playAlertTone(sc.alert_level);
      }
    }
    lastAlertLevelRef.current = sc.alert_level;
    setLastUpdated(new Date().toLocaleTimeString());
  }

  async function handleRunAllScenarios() {
    runAllCancelRef.current = false;
    setRunningAllScenarios(true);
    setCompletedScenarioIds([]);
    for (const sc of SCENARIO_CARDS) {
      if (runAllCancelRef.current) break;
      await handleRunScenario(sc);
      await new Promise((r) => setTimeout(r, 450));
    }
    setActiveScenarioId(null);
    setRunningAllScenarios(false);
  }

  function handleStopRunAll() {
    runAllCancelRef.current = true;
    setRunningAllScenarios(false);
    setActiveScenarioId(null);
  }

  async function handleAcknowledge(incidentId) {
    if (user && apiConnected) {
      try {
        await api.acknowledgeIncident(incidentId);
        const incRes = await api.getIncidents();
        setIncidents(incRes.incidents || []);
        return;
      } catch {
        // Fall through to local update
      }
    }

    const nowIso = new Date().toISOString();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              acknowledged_at: nowIso,
              acknowledged_by_email: user?.email || "watchman@parkguard.local"
            }
          : inc
      )
    );

    const anyRemaining = incidents.some(
      (inc) => inc.id !== incidentId && !inc.acknowledged_at && inc.alert_level >= 2
    );
    if (!anyRemaining) {
      setBays((prev) =>
        prev.map((b) => ({
          ...b,
          classification: "normal",
          alert_level: 0,
          risk_score: 12,
          confidence: 97
        }))
      );
    }
  }

  function handleOpenResponsePlan() {
    const hasActive = bays.some((b) => Number(b.alert_level || 0) >= 2);
    if (!hasActive) {
      const firePreset = SCENARIO_CARDS.find((c) => c.id === "vehicle_fire");
      if (firePreset) handleRunScenario(firePreset);
    }
    setActiveTab("response");
  }

  const visibleBays = bays.filter((b) =>
    bayFilter === "ALL" ? true : b.bay_code === bayFilter
  );
  const selectedBay =
    visibleBays.find((b) => b.id === selectedBayId) || visibleBays[0] || bays[0];

  if (!user) {
    return (
      <LoginPage
        onLoginSuccess={(u) => {
          setUser(u);
          setShowLoginModal(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#050a08] text-emerald-50">
      {/* Top Header & Navigation */}
      <header className="sticky top-0 z-30 border-b border-emerald-900/60 bg-[#050a08]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 font-black text-slate-950">
              PG
            </div>
            <div>
              <div className="text-base font-bold leading-tight text-white">
                ParkGuard
              </div>
              <div className="text-[11px] text-emerald-200/60">
                Parking safety operations
              </div>
            </div>
          </button>

          {/* 7 Navigation Tabs */}
          <nav
            aria-label="Main navigation"
            className="flex items-center gap-1 overflow-x-auto py-1"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-mono text-xs transition-colors ${
                    active
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 font-semibold"
                      : "text-emerald-100/70 hover:text-white hover:bg-emerald-950/60 border border-transparent"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right Status & Auth Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-700/70 bg-[#09130f] px-2.5 py-1 font-mono text-[11px] text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              {apiConnected ? "API ONLINE" : "LIVE SIMULATOR"}
            </span>

            <select
              value={bayFilter}
              onChange={(e) => setBayFilter(e.target.value)}
              aria-label="Filter bay"
              className="rounded-lg border border-emerald-900 bg-[#09130f] px-2.5 py-1.5 font-mono text-xs text-emerald-100"
            >
              <option value="ALL">All Bays</option>
              {bays.map((b) => (
                <option key={b.id} value={b.bay_code}>
                  {b.bay_code}
                </option>
              ))}
            </select>

            {user ? (
              <button
                type="button"
                onClick={() => {
                  clearAuth();
                  setUser(null);
                }}
                className="rounded-lg border border-emerald-800 bg-[#09130f] px-3 py-1.5 font-mono text-xs text-emerald-200 hover:bg-emerald-950"
              >
                {user.role} &middot; Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowLoginModal(true)}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 font-mono text-xs font-semibold text-slate-950"
              >
                API Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === "overview" && (
          <OverviewTab
            bays={visibleBays}
            selectedBay={selectedBay}
            onSelectBay={(b) => setSelectedBayId(b.id)}
            history={history}
            incidents={incidents}
            apiStatusLabel={
              serialConnected
                ? "LIVE ESP32 USB SERIAL"
                : apiConnected
                ? "LIVE EXPRESS + POSTGRES + REDIS"
                : "SIMULATOR MODE · CHART.JS LIVE"
            }
            lastUpdated={lastUpdated}
            serialConnected={serialConnected}
            serialStatus={serialStatus}
            onConnectSerial={handleConnectSerial}
            onConnectBridge={handleConnectSerialBridge}
            onDisconnectSerial={handleDisconnectSerial}
            onNavigateTab={setActiveTab}
            onOpenResponsePlan={handleOpenResponsePlan}
            onOpenSnapshotModal={(inc) => setModalIncident(inc)}
          />
        )}

        {activeTab === "incidents" && (
          <IncidentsTab
            incidents={incidents}
            onSelectIncident={(inc) => setModalIncident(inc)}
            onAcknowledge={handleAcknowledge}
          />
        )}

        {activeTab === "locations" && <LocationsTab bays={bays} />}

        {activeTab === "response" && (
          <ResponseTab
            bays={bays}
            incidents={incidents}
            onAcknowledge={handleAcknowledge}
            onOpenSnapshotModal={(inc) => setModalIncident(inc)}
          />
        )}

        {activeTab === "scenarios" && (
          <ScenariosTab
            lastScenarioResult={lastScenarioResult}
            runningAll={runningAllScenarios}
            activeScenarioId={activeScenarioId}
            completedScenarioIds={completedScenarioIds}
            onRunScenario={handleRunScenario}
            onRunAllScenarios={handleRunAllScenarios}
            onStopRunAll={handleStopRunAll}
            onOpenResponse={() => setActiveTab("response")}
          />
        )}

        {activeTab === "tools" && (
          <PhoneToolsTab
            authenticated={Boolean(user && apiConnected)}
            bays={bays}
            incidents={incidents}
            selectedBay={selectedBay}
            onAcknowledge={handleAcknowledge}
          />
        )}

        {activeTab === "system" && <SystemTab />}
      </main>

      <SnapshotModal
        incident={modalIncident}
        onClose={() => setModalIncident(null)}
        onAcknowledge={handleAcknowledge}
      />

      {showLoginModal && (
        <LoginPage
          onLoginSuccess={(u) => {
            setUser(u);
            setShowLoginModal(false);
          }}
          onClose={() => setShowLoginModal(false)}
        />
      )}
    </div>
  );
}
