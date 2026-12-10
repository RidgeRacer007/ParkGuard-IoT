import { Router } from "express";
import { config } from "../config.js";
import { pool } from "../db/pool.js";
import { redisStore } from "../services/redisStore.js";

const router = Router();

const API_ENDPOINTS = [
  {
    method: "GET",
    path: "/api/health",
    auth: "Public",
    role: "Live JSON health & DB/Redis/S3 readiness probe used by Monit & uptime checks."
  },
  {
    method: "GET",
    path: "/api/system/cloud",
    auth: "Public",
    role: "Returns live HTTPS cloud console links, S3 IAM users/groups topology, and active toggles."
  },
  {
    method: "POST",
    path: "/api/auth/login",
    auth: "Public",
    role: "Authenticates Watchman or Manager via bcrypt and issues signed 12h JWT token."
  },
  {
    method: "POST",
    path: "/api/telemetry",
    auth: "x-device-key",
    role: "Ingests ESP32 readings, deduplicates event_hash in Redis, classifies hazards, & triggers SES alerts."
  },
  {
    method: "POST",
    path: "/api/snapshots",
    auth: "x-device-key",
    role: "Receives ESP32-CAM JPEG bytes, uploads to private S3/RustFS via parkguard-api, links to incident."
  },
  {
    method: "GET",
    path: "/api/bays",
    auth: "JWT Bearer",
    role: "Serves live bay cards backed by Redis 30s cache with PostgreSQL fallback."
  },
  {
    method: "GET",
    path: "/api/bays/:id/history",
    auth: "JWT Bearer",
    role: "Queries indexed telemetry(bay_id, recorded_at DESC) for Chart.js gas & heat curves."
  },
  {
    method: "GET",
    path: "/api/incidents",
    auth: "JWT Bearer",
    role: "Lists escalated/active incidents and signs 5-minute HTTPS S3 Pre-Signed photo URLs."
  },
  {
    method: "PATCH",
    path: "/api/incidents/:id/ack",
    auth: "JWT Bearer",
    role: "Records Watchman/Manager acknowledgment timestamp and stops escalation."
  },
  {
    method: "POST",
    path: "/api/demo/:scenario",
    auth: "JWT Bearer",
    role: "Executes live server-side classifier tests across all 10 ParkGuard hazard scenarios."
  }
];

async function collectDiagnostics() {
  let dbStats = { connected: false, bays: 0, telemetryRows: 0, incidents: 0, openIncidents: 0 };
  try {
    const { rows } = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM bays) AS bays,
        (SELECT COUNT(*)::int FROM telemetry) AS telemetry_rows,
        (SELECT COUNT(*)::int FROM incidents) AS incidents,
        (SELECT COUNT(*)::int FROM incidents WHERE acknowledged_at IS NULL AND alert_level >= 2) AS open_incidents
    `);
    const r = rows[0] || {};
    dbStats = {
      connected: true,
      bays: r.bays ?? 0,
      telemetryRows: r.telemetry_rows ?? 0,
      incidents: r.incidents ?? 0,
      openIncidents: r.open_incidents ?? 0
    };
  } catch {
    dbStats.connected = false;
  }

  let redisStats = { connected: redisStore.ready, cachedBays: 0, activeAlarmWindowBays: [] };
  if (redisStore.ready && redisStore.client?.isOpen) {
    try {
      const keys = await redisStore.client.keys("bay:*:latest");
      const activeAlarms = await redisStore.client.zRange("parkguard:active_alarms", 0, -1);
      redisStats = {
        connected: true,
        cachedBays: keys.length,
        activeAlarmWindowBays: activeAlarms
      };
    } catch {
      redisStats.connected = false;
    }
  }

  return {
    status: "ok",
    service: "parkguard-api",
    nodeVersion: process.version,
    environment: config.nodeEnv,
    uptimeSeconds: Number(process.uptime().toFixed(2)),
    uptime: process.uptime(),
    database: dbStats,
    redis: redisStats,
    cloudStorage: {
      provider: config.s3Endpoint ? "RustFS (S3-Compatible)" : config.s3Bucket ? "AWS S3" : "Local /uploads",
      bucket: config.s3Bucket || "local-uploads",
      iamServiceAccount: config.s3Iam.activeServiceAccount,
      presignTtlSeconds: config.s3Iam.presignTtlSeconds,
      publicPresignEnabled: Boolean(config.s3PublicEndpoint)
    },
    escalation: {
      sesConfigured: Boolean(config.sesFromEmail),
      escalationWatchdogSeconds: config.escalationSeconds
    },
    endpoints: API_ENDPOINTS.map((e) => `${e.method} ${e.path}`),
    timestamp: new Date().toISOString()
  };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderApiPortalHtml(diag) {
  const endpointRows = API_ENDPOINTS.map((ep) => {
    const badgeColor =
      ep.method === "GET"
        ? "#10b981"
        : ep.method === "POST"
        ? "#f59e0b"
        : "#38bdf8";
    return `
      <tr>
        <td><span class="method" style="border-color:${badgeColor};color:${badgeColor}">${ep.method}</span></td>
        <td class="mono">${escapeHtml(ep.path)}</td>
        <td><span class="auth-badge">${escapeHtml(ep.auth)}</span></td>
        <td class="muted">${escapeHtml(ep.role)}</td>
      </tr>
    `;
  }).join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>ParkGuard REST API · Live Architecture & Docs</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Inter, system-ui, -apple-system, sans-serif; background: #050a08; color: #ecfdf5; line-height: 1.5; }
    .wrap { max-width: 1120px; margin: 0 auto; padding: 28px 20px 56px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .muted { color: #a7f3d0b3; font-size: 13px; }
    header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; border-bottom: 1px solid #064e3b; padding-bottom: 20px; margin-bottom: 24px; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .logo { width: 42px; height: 42px; border-radius: 10px; background: #10b981; color: #022c22; font-weight: 900; display: grid; place-items: center; }
    .pill { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 999px; border: 1px solid #047857; background: #09130f; font-size: 12px; color: #6ee7b7; text-decoration: none; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: #10b981; }
    .nav-links { display: flex; flex-wrap: wrap; gap: 8px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 24px; }
    .card { background: #09130f; border: 1px solid #064e3b; border-radius: 12px; padding: 16px; }
    .kicker { font-size: 11px; text-transform: uppercase; letter-spacing: .12em; color: #34d399; }
    .metric { font-size: 24px; font-weight: 700; margin: 4px 0; color: #fff; }
    h2 { font-size: 18px; margin: 0 0 12px; color: #fff; }
    .pillars { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 14px; margin-bottom: 24px; }
    .pillar h3 { font-size: 14px; margin: 0 0 6px; color: #6ee7b7; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #064e3b80; vertical-align: top; }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: #6ee7b7; }
    .method { border: 1px solid; padding: 2px 7px; border-radius: 6px; font-family: ui-monospace, monospace; font-size: 11px; font-weight: 700; }
    .auth-badge { background: #050a08; border: 1px solid #065f46; padding: 2px 8px; border-radius: 999px; font-family: ui-monospace, monospace; font-size: 11px; color: #a7f3d0; white-space: nowrap; }
    .tester-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    button { background: #10b981; color: #022c22; border: none; border-radius: 8px; padding: 8px 14px; font-family: ui-monospace, monospace; font-size: 12px; font-weight: 700; cursor: pointer; }
    button.sec { background: #050a08; color: #6ee7b7; border: 1px solid #047857; }
    button:hover { opacity: .9; }
    pre { margin: 0; background: #050a08; border: 1px solid #064e3b; border-radius: 10px; padding: 14px; font-size: 12px; overflow-x: auto; color: #a7f3d0; max-height: 320px; }
    @media (max-width: 640px) { th:nth-child(4), td:nth-child(4) { display: none; } }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="brand">
        <div class="logo">PG</div>
        <div>
          <div class="kicker mono">ParkGuard Backend &middot; Express.js + PostgreSQL + Redis + S3 IAM</div>
          <h1 style="margin:2px 0 0;font-size:22px;">ParkGuard REST API Portal</h1>
        </div>
      </div>
      <div class="nav-links">
        <span class="pill mono"><span class="dot"></span>API ONLINE &middot; UP ${escapeHtml(diag.uptimeSeconds)}s</span>
        <a class="pill mono" href="${escapeHtml(config.cloudLinks.dashboardUrl)}">Dashboard UI &#8599;</a>
        ${config.cloudLinks.rustfsUserGroupsUrl ? `<a class="pill mono" href="${escapeHtml(config.cloudLinks.rustfsUserGroupsUrl)}">RustFS IAM &#8599;</a>` : ""}
        ${config.cloudLinks.monitUrl ? `<a class="pill mono" href="${escapeHtml(config.cloudLinks.monitUrl)}">Monit Health &#8599;</a>` : ""}
      </div>
    </header>

    <section class="grid">
      <div class="card">
        <div class="kicker mono">PostgreSQL 18</div>
        <div class="metric">${diag.database.connected ? "Connected" : "Offline"}</div>
        <div class="muted mono">${diag.database.bays} bays &middot; ${diag.database.telemetryRows} telemetry &middot; ${diag.database.incidents} incidents (${diag.database.openIncidents} open L2+)</div>
      </div>
      <div class="card">
        <div class="kicker mono">Redis / Valkey</div>
        <div class="metric">${diag.redis.connected ? "Connected" : "Offline"}</div>
        <div class="muted mono">${diag.redis.cachedBays} cached bay keys (30s TTL) &middot; ${diag.redis.activeAlarmWindowBays.length} active alarms</div>
      </div>
      <div class="card">
        <div class="kicker mono">Object Storage IAM</div>
        <div class="metric">${escapeHtml(diag.cloudStorage.iamServiceAccount)}</div>
        <div class="muted mono">Bucket: ${escapeHtml(diag.cloudStorage.bucket)} &middot; ${diag.cloudStorage.presignTtlSeconds}s HTTPS pre-sign</div>
      </div>
      <div class="card">
        <div class="kicker mono">SES + Escalation</div>
        <div class="metric">${diag.escalation.sesConfigured ? "Active" : "Dry-Run"}</div>
        <div class="muted mono">Watchdog: ${diag.escalation.escalationWatchdogSeconds}s Watchman &#8594; Manager</div>
      </div>
    </section>

    <section class="pillars">
      <div class="card pillar">
        <h3>1. Hazard Classification Engine</h3>
        <p class="muted">Separates brief vehicle exhaust and seasonal festival smoke from sustained CNG leaks, EV battery thermal runaway, explosions, and vehicle fires using multi-sensor fusion (MQ-135, MQ-4, DHT22).</p>
      </div>
      <div class="card pillar">
        <h3>2. Redis Edge Resilience</h3>
        <p class="muted">Runs 4 atomic jobs: 30s live bay caching, 5-minute sorted-set spreading-fire correlation across adjacent bays, 60s incident cooldown, and 1-hour LittleFS offline replay deduplication.</p>
      </div>
      <div class="card pillar">
        <h3>3. Dual Zero-Trust Security</h3>
        <p class="muted">Separates Watchman/Manager JWT Bearer access from per-bay hardware SHA-256 <span class="mono">x-device-key</span> authentication so spoofed sensor payloads cannot trigger false alarms.</p>
      </div>
      <div class="card pillar">
        <h3>4. S3 IAM &amp; Automated Escalation</h3>
        <p class="muted">Uploads ESP32-CAM snapshots using least-privilege IAM user <span class="mono">parkguard-api</span>, generates 5-minute HTTPS pre-signed URLs, and emails unacknowledged alarms automatically.</p>
      </div>
    </section>

    <section class="card" style="margin-bottom:24px;">
      <h2>Interactive Live API Tester</h2>
      <div class="tester-actions">
        <button type="button" onclick="probe('/api/health')">GET /api/health</button>
        <button type="button" class="sec" onclick="probe('/api/system/cloud')">GET /api/system/cloud</button>
        <button type="button" class="sec" onclick="demoScenario('vehicle_fire')">POST Auth + vehicle_fire Classifier</button>
      </div>
      <pre id="out" class="mono">${escapeHtml(JSON.stringify(diag, null, 2))}</pre>
    </section>

    <section class="card">
      <h2>REST API Endpoints (${API_ENDPOINTS.length})</h2>
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr><th>Method</th><th>Endpoint</th><th>Auth</th><th>Responsibility</th></tr>
          </thead>
          <tbody>${endpointRows}</tbody>
        </table>
      </div>
    </section>
  </div>
  <script>
    async function probe(path) {
      const out = document.getElementById('out');
      out.textContent = 'Fetching ' + path + ' ...';
      try {
        const res = await fetch(path);
        const data = await res.json();
        out.textContent = JSON.stringify(data, null, 2);
      } catch (e) {
        out.textContent = 'Error: ' + e.message;
      }
    }
    async function demoScenario(name) {
      const out = document.getElementById('out');
      out.textContent = 'Authenticating demo watchman & invoking /api/demo/' + name + ' ...';
      try {
        const loginRes = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'watchman@parkguard.local', password: 'watchman123' })
        });
        const login = await loginRes.json();
        const res = await fetch('/api/demo/' + name, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + login.token }
        });
        const data = await res.json();
        out.textContent = JSON.stringify(data, null, 2);
      } catch (e) {
        out.textContent = 'Error: ' + e.message;
      }
    }
  </script>
</body>
</html>`;
}

router.get(["/", "/api", "/api/docs"], async (_req, res) => {
  const diag = await collectDiagnostics();
  res.type("html").send(renderApiPortalHtml(diag));
});

router.get("/api/health", async (_req, res) => {
  const diag = await collectDiagnostics();
  res.json(diag);
});

export default router;
