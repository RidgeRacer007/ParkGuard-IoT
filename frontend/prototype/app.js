const SCENARIOS = {
  normal: {
    level: 0,
    label: "Level 0: Normal",
    event: "normal",
    bay: "B2-04",
    mq135: 112,
    mq4: 84,
    temp: 27.4,
    humidity: 54,
    description: "All sensors within calibrated baseline range.",
    gasNote: "Stable air quality",
    climateNote: "Normal thermal gradient"
  },
  exhaust: {
    level: 1,
    label: "Level 1: Warning",
    event: "exhaust",
    bay: "B2-04",
    mq135: 380,
    mq4: 135,
    temp: 31.2,
    humidity: 52,
    description: "Brief tailpipe VOC spike detected; watching for decay.",
    gasNote: "Transient MQ-135 rise (exhaust signature)",
    climateNote: "Mild localized warmth"
  },
  cng_leak: {
    level: 2,
    label: "Level 2: Alarm",
    event: "cng_leak",
    bay: "B2-04",
    mq135: 240,
    mq4: 740,
    temp: 28.1,
    humidity: 53,
    description: "Sustained methane/CNG elevation. Camera triggered.",
    gasNote: "High MQ-4 concentration (> 600 ppm)",
    climateNote: "Ambient temperature stable"
  },
  vehicle_fire: {
    level: 3,
    label: "Level 3: Emergency",
    event: "vehicle_fire",
    bay: "B2-04",
    mq135: 890,
    mq4: 340,
    temp: 56.8,
    humidity: 34,
    description: "Rapid smoke + thermal spike! Watchman alerted, 60s Manager timer active.",
    gasNote: "Critical MQ-135 smoke/VOC surge",
    climateNote: "Rapid DHT22 heat rise (+29 °C above baseline)"
  },
  spreading_fire: {
    level: 3,
    label: "Level 3: Emergency",
    event: "spreading_fire",
    bay: "B2-05",
    mq135: 940,
    mq4: 410,
    temp: 61.5,
    humidity: 30,
    description: "Two neighboring bays (B2-04 & B2-05) spiked within 5 minutes!",
    gasNote: "Multi-bay smoke plume detected",
    climateNote: "Extreme multi-bay heat propagation"
  }
};

const state = {
  currentScenario: SCENARIOS.normal,
  bayFilter: "ALL",
  incidents: []
};

const statusCard = document.querySelector("#card-bay-status");
const systemPill = document.querySelector("#system-pill");
const statusLevelText = document.querySelector("#status-level-text");
const statusDesc = document.querySelector("#status-desc");
const detectedEvent = document.querySelector("#detected-event");
const eventMeta = document.querySelector("#event-meta");
const mq135Val = document.querySelector("#mq135-val");
const mq4Val = document.querySelector("#mq4-val");
const gasTrendNote = document.querySelector("#gas-trend-note");
const tempVal = document.querySelector("#temp-val");
const humidityVal = document.querySelector("#humidity-val");
const climateNote = document.querySelector("#climate-note");
const incidentTbody = document.querySelector("#incident-tbody");
const incidentCount = document.querySelector("#incident-count");
const ackBtn = document.querySelector("#ack-btn");
const bayFilter = document.querySelector("#bay-filter");

function playAlertChime(level) {
  if (level < 1) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = level >= 3 ? "sawtooth" : "sine";
    osc.frequency.value = level >= 3 ? 880 : level === 2 ? 660 : 440;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Browser autoplay policies may block audio until user interaction
  }
}

function renderDashboard() {
  const s = state.currentScenario;
  const levelClass = `level-${s.level}`;

  statusCard.className = `card status-card ${levelClass}`;
  systemPill.className = `pill ${levelClass}`;
  systemPill.textContent = s.label;

  statusCard.querySelector(".card-label").textContent = `Bay Status (${s.bay})`;
  statusLevelText.textContent = s.label;
  statusDesc.textContent = s.description;

  detectedEvent.textContent = s.event;
  eventMeta.textContent = s.level === 0 ? "Classifier confidence: Baseline" : `Alert Level ${s.level} active`;

  mq135Val.textContent = `${s.mq135} ppm`;
  mq4Val.textContent = `${s.mq4} ppm`;
  gasTrendNote.textContent = s.gasNote;

  tempVal.textContent = `${s.temp.toFixed(1)} °C`;
  humidityVal.textContent = `${s.humidity} %`;
  climateNote.textContent = s.climateNote;

  const hasActive = state.incidents.some((inc) => !inc.acknowledged);
  ackBtn.disabled = !hasActive;
  renderIncidents();
}

function renderIncidents() {
  const visible = state.incidents.filter((inc) =>
    state.bayFilter === "ALL" ? true : inc.bay === state.bayFilter
  );
  const activeCount = state.incidents.filter((inc) => !inc.acknowledged).length;
  incidentCount.textContent = `${activeCount} active`;

  if (visible.length === 0) {
    incidentTbody.innerHTML = `
      <tr class="empty-row">
        <td colspan="7">No incidents logged yet. Trigger a scenario above to test escalation.</td>
      </tr>`;
    return;
  }

  incidentTbody.innerHTML = visible
    .map(
      (inc) => `
      <tr>
        <td data-label="Time">${inc.time}</td>
        <td data-label="Bay">${inc.bay}</td>
        <td data-label="Alert Level"><span class="pill level-${inc.level}">Level ${inc.level}</span></td>
        <td data-label="Event">${inc.event}</td>
        <td data-label="Escalation">${inc.escalation}</td>
        <td data-label="Status">${inc.acknowledged ? "Acknowledged" : "Active"}</td>
        <td data-label="Action">
          ${
            inc.acknowledged
              ? "<span class='muted'>Resolved</span>"
              : `<button type="button" class="btn btn-ack" data-ack-id="${inc.id}">Acknowledge</button>`
          }
        </td>
      </tr>`
    )
    .join("");
}

function triggerScenario(key) {
  const scenario = SCENARIOS[key];
  if (!scenario) return;
  state.currentScenario = scenario;

  if (scenario.level >= 1) {
    const id = Date.now() + Math.random();
    const incident = {
      id,
      time: new Date().toLocaleTimeString(),
      bay: scenario.bay,
      level: scenario.level,
      event: scenario.event,
      escalation: scenario.level >= 2 ? "Watchman (60s -> Manager)" : "Watchman Notice",
      acknowledged: false,
      createdAtMs: Date.now()
    };
    state.incidents.unshift(incident);
    playAlertChime(scenario.level);
  }
  renderDashboard();
}

function acknowledgeIncident(id = null) {
  state.incidents.forEach((inc) => {
    if (!inc.acknowledged && (id === null || inc.id === id)) {
      inc.acknowledged = true;
      inc.escalation = "Resolved by Watchman";
    }
  });
  const anyStillActive = state.incidents.some((inc) => !inc.acknowledged);
  if (!anyStillActive) {
    state.currentScenario = SCENARIOS.normal;
  }
  renderDashboard();
}

document.querySelectorAll("[data-scenario]").forEach((btn) => {
  btn.addEventListener("click", () => triggerScenario(btn.dataset.scenario));
});

ackBtn.addEventListener("click", () => acknowledgeIncident(null));

incidentTbody.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-ack-id]");
  if (!btn) return;
  acknowledgeIncident(Number(btn.dataset.ackId));
});

bayFilter.addEventListener("change", (event) => {
  state.bayFilter = event.target.value;
  renderIncidents();
});

// Escalate unacknowledged Level 2+ incidents from Watchman -> Manager after 60s
setInterval(() => {
  const now = Date.now();
  let changed = false;
  state.incidents.forEach((inc) => {
    if (!inc.acknowledged && inc.level >= 2 && now - inc.createdAtMs >= 60000 && !inc.escalation.includes("Manager")) {
      inc.escalation = "ESCALATED -> Manager";
      changed = true;
    }
  });
  if (changed) renderIncidents();
}, 1000);

renderDashboard();
