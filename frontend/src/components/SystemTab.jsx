import React, { useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import { SYSTEM_ARCHITECTURE } from "../data/referenceData";

const DEFAULT_CLOUD_LINKS = {
  dashboardUrl:
    import.meta.env.VITE_CLOUD_FRONTEND_URL || "https://parkguard-iot.netlify.app",
  apiUrl:
    import.meta.env.VITE_CLOUD_API_URL ||
    "https://effective-flu-burton-acceptance.trycloudflare.com",
  s3ApiUrl:
    import.meta.env.VITE_CLOUD_S3_URL ||
    "https://cure-styles-halo-choose.trycloudflare.com",
  rustfsUserGroupsUrl:
    import.meta.env.VITE_CLOUD_RUSTFS_CONSOLE_URL ||
    "https://partition-proudly-forecasts-infrastructure.trycloudflare.com/rustfs/console/user-groups/",
  rustfsUsersUrl:
    import.meta.env.VITE_CLOUD_RUSTFS_USERS_URL ||
    "https://partition-proudly-forecasts-infrastructure.trycloudflare.com/rustfs/console/users/",
  rustfsBucketsUrl:
    import.meta.env.VITE_CLOUD_RUSTFS_BUCKETS_URL ||
    "https://partition-proudly-forecasts-infrastructure.trycloudflare.com/rustfs/console/browser/parkguard-bay-snapshots",
  mailpitUrl:
    import.meta.env.VITE_CLOUD_MAILPIT_URL ||
    "https://year-finger-price-favors.trycloudflare.com/",
  monitUrl:
    import.meta.env.VITE_CLOUD_MONIT_URL ||
    "https://include-thu-journalists-aim.trycloudflare.com/",
  githubActionsUrl: "https://github.com/RidgeRacer007/ParkGuard-IoT/actions"
};

const DEFAULT_S3_IAM = {
  bucket: "parkguard-bay-snapshots",
  presignTtlSeconds: 300,
  activeServiceAccount: "parkguard-api",
  users: [
    {
      username: "parkguard-api",
      policy: "readwrite",
      groups: ["parkguard-services", "parkguard-operators"],
      purpose: "Backend Express API snapshot uploads & 5-min pre-signed URLs"
    },
    {
      username: "watchman-viewer",
      policy: "readonly",
      groups: ["parkguard-viewers", "parkguard-operators"],
      purpose: "Read-only Watchman snapshot audit access"
    },
    {
      username: "manager-admin",
      policy: "consoleAdmin",
      groups: ["parkguard-operators"],
      purpose: "Manager bucket governance & RustFS console administration"
    }
  ],
  groups: [
    { name: "parkguard-services", policy: "readwrite", members: ["parkguard-api"] },
    { name: "parkguard-viewers", policy: "readonly", members: ["watchman-viewer"] },
    {
      name: "parkguard-operators",
      policy: "readwrite",
      members: ["parkguard-api", "watchman-viewer", "manager-admin"]
    }
  ]
};

const CLOUD_PIECES = [
  {
    id: "vpc",
    num: "01",
    name: "AWS VPC & Security Group",
    analogy: "A private building & security guard",
    summary:
      "Creates your isolated network (10.20.0.0/16) and firewall (web_sg). Allows only HTTP (80), HTTPS (443), and your IP on SSH (22). Keeps PostgreSQL (5432) and Redis (6379) closed to the public internet.",
    files: ["infra/terraform/vpc.tf"],
    sample: "Inbound: 80/443 (0.0.0.0/0), 22 (YOUR_IP/32) · 5432 & 6379: BLOCKED"
  },
  {
    id: "ec2",
    num: "02",
    name: "AWS EC2 + Elastic IP",
    analogy: "A rented 24/7 Ubuntu computer with a permanent IP",
    summary:
      "Runs Node.js (parkguard-api), PostgreSQL, Redis, and Nginx. Nginx forwards /api/* to Node on port 3000, systemd keeps it running in the background, and Monit auto-restarts any crashed service within ~30 seconds.",
    files: [
      "infra/terraform/ec2.tf",
      "infra/nginx/parkguard.conf",
      "infra/systemd/parkguard-api.service",
      "infra/monit/parkguard.monitrc"
    ],
    sample: "Nginx :443 -> proxy_pass http://127.0.0.1:3000 -> systemd parkguard-api"
  },
  {
    id: "s3",
    num: "03",
    name: "AWS S3 Private Snapshots",
    analogy: "A private cloud hard drive for ESP32-CAM photos",
    summary:
      "ESP32-CAM JPEGs uploaded to POST /api/snapshots are stored in a private S3 bucket (public access blocked). When staff click an incident row, resolveSnapshotUrl() signs a temporary 5-minute Pre-Signed URL.",
    files: ["infra/terraform/storage.tf", "backend/src/services/storage.js"],
    sample: "Key: snapshots/B2-04-17969.jpg -> 5-min Pre-Signed HTTPS URL"
  },
  {
    id: "ses",
    num: "04",
    name: "AWS SES + IAM Role",
    analogy: "An automated email postman + ID badge",
    summary:
      "notifyWatchman() emails WATCHMAN_EMAIL on Level 2/3 alarms with bay GPS & snapshot link; after 60s unacknowledged, escalateOverdueIncidents() emails MANAGER_EMAIL. An IAM Instance Profile grants EC2 permission without storing AWS passwords in .env.",
    files: [
      "infra/terraform/dns_email.tf",
      "backend/src/services/mailer.js",
      "backend/src/services/escalation.js"
    ],
    sample: "To: watchman@ -> [ParkGuard L3] vehicle_fire at Bay B2-04 (60s -> manager@)"
  },
  {
    id: "route53",
    num: "05",
    name: "Route53 + HTTPS",
    analogy: "Your internet phonebook name & encrypted lock",
    summary:
      "Maps a domain (parkguard.yourdomain.com) via a Route53 A record to your EC2 Elastic IP so Certbot can issue a free TLS/HTTPS certificate for encrypted ESP32 and Netlify requests.",
    files: ["infra/terraform/dns_email.tf", "firmware/secrets.example.h", "netlify.toml"],
    sample: "parkguard.yourdomain.com (A record) -> EC2 EIP -> TLS 1.3 HTTPS"
  }
];

const TRACE_STEPS = [
  {
    step: 1,
    actor: "ESP32 #1 (Bay B2-04)",
    target: "Route53 + HTTPS",
    badge: "EDGE SENSOR",
    detail:
      "DHT22 & MQ-135 detect 58.2°C and 895 ppm smoke. Firmware posts JSON with x-device-key to https://parkguard.yourdomain.com/api/telemetry.",
    packet:
      'POST /api/telemetry { "bay_code": "B2-04", "mq135_raw": 895, "temp_c": 58.2 }'
  },
  {
    step: 2,
    actor: "AWS VPC Firewall (web_sg)",
    target: "EC2 Nginx (:443)",
    badge: "VPC + NGINX",
    detail:
      "Security Group permits HTTPS port 443 (blocking public access to Postgres 5432 & Redis 6379). Nginx decrypts TLS and proxies /api/* to localhost:3000.",
    packet: "Allow TCP 443 -> Nginx -> proxy_pass http://127.0.0.1:3000/api/telemetry"
  },
  {
    step: 3,
    actor: "Express API + Redis + PostgreSQL",
    target: "Classifier & Cache",
    badge: "BACKEND",
    detail:
      "Validates x-device-key, deduplicates event_hash in Redis (EX 3600), checks 5-min ZSET for spreading_fire, classifies vehicle_fire (L3), and writes to PostgreSQL.",
    packet: "SET bay:B2-04:latest EX 30 | ZADD parkguard:active_alarms | INSERT incidents"
  },
  {
    step: 4,
    actor: "ESP32-CAM (OV2640)",
    target: "AWS S3 Private Bucket",
    badge: "S3 STORAGE",
    detail:
      "Triggered by GPIO 16, ESP32-CAM uploads a JPEG to POST /api/snapshots. Backend uses EC2 IAM Role to store it privately in S3 (public access blocked).",
    packet: "PutObject -> s3://parkguard-bay-snapshots/snapshots/B2-04.jpg (AES256)"
  },
  {
    step: 5,
    actor: "Escalation Worker",
    target: "AWS SES Email",
    badge: "SES + IAM",
    detail:
      "Emails Watchman immediately with coordinates + 5-min S3 Pre-Signed photo URL. Starts 60s timer to escalate to Manager if unacknowledged.",
    packet: "SendEmail -> Watchman (L3 vehicle_fire) | Escalation timer: 60s"
  },
  {
    step: 6,
    actor: "Netlify React Control Room",
    target: "Watchman Browser",
    badge: "LIVE UI",
    detail:
      "Dashboard polls /api/bays and /api/incidents with JWT token, renders Level 3 Emergency card, Chart.js spike, and opens the S3 Pre-Signed JPEG modal.",
    packet: "GET /api/incidents -> 200 OK (photo_url: S3 5-min Pre-Signed URL)"
  }
];

export default function SystemTab() {
  const [selectedPieceId, setSelectedPieceId] = useState("vpc");
  const [activeTraceIdx, setActiveTraceIdx] = useState(0);
  const [isSimulating, setIsSimulating] = useState(false);
  const [cloudLinks, setCloudLinks] = useState(DEFAULT_CLOUD_LINKS);
  const [s3Iam, setS3Iam] = useState(DEFAULT_S3_IAM);
  const [liveSyncSource, setLiveSyncSource] = useState("build-env");
  const timerRef = useRef(null);

  useEffect(() => {
    let active = true;
    api
      .getSystemCloud()
      .then((res) => {
        if (!active || !res) return;
        if (res.cloudLinks) setCloudLinks((prev) => ({ ...prev, ...res.cloudLinks }));
        if (res.s3Iam) setS3Iam(res.s3Iam);
        setLiveSyncSource("live-api");
      })
      .catch(() => {
        // Use deployed fallback environment links when backend is unreachable
      });
    return () => {
      active = false;
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  function startTraceSimulation() {
    if (timerRef.current) clearInterval(timerRef.current);
    setActiveTraceIdx(0);
    setIsSimulating(true);
    let idx = 0;
    timerRef.current = setInterval(() => {
      idx += 1;
      if (idx >= TRACE_STEPS.length) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        setIsSimulating(false);
      } else {
        setActiveTraceIdx(idx);
      }
    }, 900);
  }

  const selectedPiece =
    CLOUD_PIECES.find((p) => p.id === selectedPieceId) || CLOUD_PIECES[0];
  const currentTrace = TRACE_STEPS[activeTraceIdx] || TRACE_STEPS[0];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-400/80">
          System Overview &amp; Cloud Guide
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">
          Architecture &amp; How AWS Cloud Works
        </h1>
        <p className="text-sm text-emerald-100/60">
          Interactive walkthrough of the 5 AWS Cloud pieces plus the full roadmap.sh/full-stack architecture.
        </p>
      </div>

      {/* Deployed Cloud Consoles & RustFS IAM RBAC */}
      <section className="rounded-xl border border-emerald-800/70 bg-[#09130f] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase text-emerald-400/70">
              Live Deployed HTTPS Endpoints &amp; Object Storage IAM
            </p>
            <h2 className="text-lg font-semibold text-white">
              Cloud Consoles, API &amp; RustFS Users / User Groups
            </h2>
          </div>
          <span className="rounded-full border border-emerald-700 bg-[#050a08] px-3 py-1 font-mono text-xs text-emerald-300">
            {liveSyncSource === "live-api" ? "LIVE BACKEND SYNCED" : "DEPLOYED CLOUD CONFIG"}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "Control Room UI (Netlify)",
              href: cloudLinks.dashboardUrl,
              tag: "FRONTEND",
              desc: "Hosted HTTPS React + Chart.js dashboard with /api/* proxy."
            },
            {
              title: "ParkGuard REST API Portal",
              href: cloudLinks.apiUrl,
              tag: "EXPRESS + PG + REDIS",
              desc: "Interactive API showcase with live Postgres/Redis telemetry, endpoints & tester."
            },
            {
              title: "RustFS S3 User Groups & IAM",
              href: cloudLinks.rustfsUserGroupsUrl,
              tag: "S3 CONSOLE",
              desc: "Manage parkguard-services, parkguard-viewers & parkguard-operators groups."
            },
            {
              title: "RustFS S3 Users & Buckets",
              href: cloudLinks.rustfsUsersUrl,
              tag: "S3 BUCKET + IAM",
              desc: `Bucket '${s3Iam.bucket}' using service user '${s3Iam.activeServiceAccount}'.`
            },
            {
              title: "SES Email Inbox (Mailpit)",
              href: cloudLinks.mailpitUrl,
              tag: "ALERTS & ESCALATION",
              desc: "Receives Watchman L2/L3 emails and 60s Manager escalation alerts."
            },
            {
              title: "Monit Process Auto-Healer",
              href: cloudLinks.monitUrl,
              tag: "AUTO-HEALING",
              desc: "Monitors PostgreSQL, Redis/Valkey, RustFS S3 & Mailpit (~30s auto-restart)."
            }
          ]
            .filter((item) => item.href && /^https?:\/\//.test(item.href))
            .map((item) => (
              <a
                key={item.title}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className="group rounded-xl border border-emerald-900/70 bg-[#050a08] p-3.5 hover:border-emerald-400 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-emerald-400">{item.tag}</span>
                  <span className="font-mono text-[11px] text-emerald-300 group-hover:translate-x-0.5 transition-transform">
                    {item.href.startsWith("https://") ? "Open HTTPS ↗" : "Open Local ↗"}
                  </span>
                </div>
                <div className="mt-1 text-sm font-bold text-white">{item.title}</div>
                <p className="mt-1 text-xs text-emerald-100/70">{item.desc}</p>
                <div className="mt-2 truncate font-mono text-[10px] text-emerald-300/80">
                  {item.href}
                </div>
              </a>
            ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-emerald-900/70 bg-[#050a08] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-emerald-300">RustFS IAM Users</h3>
              <a
                href={cloudLinks.rustfsUsersUrl}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-[11px] text-emerald-400 hover:underline"
              >
                Open Users ↗
              </a>
            </div>
            <div className="space-y-2">
              {s3Iam.users.map((u) => (
                <div
                  key={u.username}
                  className="rounded-lg border border-emerald-950 bg-[#09130f] px-3 py-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-white">{u.username}</span>
                    <span className="rounded border border-emerald-700 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                      policy: {u.policy}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-emerald-100/70">{u.purpose}</div>
                  <div className="mt-1 font-mono text-[10px] text-amber-300/85">
                    Groups: {u.groups.join(", ")}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-emerald-900/70 bg-[#050a08] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-emerald-300">RustFS User Groups</h3>
              <a
                href={cloudLinks.rustfsUserGroupsUrl}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-[11px] text-emerald-400 hover:underline"
              >
                Open User Groups ↗
              </a>
            </div>
            <div className="space-y-2">
              {s3Iam.groups.map((g) => (
                <div
                  key={g.name}
                  className="rounded-lg border border-emerald-950 bg-[#09130f] px-3 py-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-white">{g.name}</span>
                    <span className="rounded border border-emerald-700 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                      {g.policy}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-emerald-100/75">
                    Members: {g.members.join(", ")}
                  </div>
                </div>
              ))}
              <div className="rounded-lg border border-emerald-950/80 bg-[#09130f] px-3 py-2 font-mono text-[11px] text-emerald-200/80">
                Bucket: {s3Iam.bucket} &bull; CORS: * (GET/PUT/HEAD) &bull; Pre-Sign TTL: {s3Iam.presignTtlSeconds}s
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 5 Cloud Pieces Explorer */}
      <section className="rounded-xl border border-emerald-800/70 bg-[#09130f] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase text-emerald-400/70">
              Beginner-Friendly Cloud Breakdown
            </p>
            <h2 className="text-lg font-semibold text-white">
              The 5 Cloud Pieces in ParkGuard (Click Any Piece to Inspect)
            </h2>
          </div>
          <span className="rounded-full border border-emerald-700 bg-[#050a08] px-3 py-1 font-mono text-xs text-emerald-300">
            AWS + TERRAFORM + ANSIBLE
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {CLOUD_PIECES.map((piece) => {
            const active = piece.id === selectedPiece.id;
            return (
              <button
                key={piece.id}
                type="button"
                onClick={() => setSelectedPieceId(piece.id)}
                className={`text-left rounded-xl border p-3.5 transition-all ${
                  active
                    ? "border-emerald-400 bg-emerald-950/40 ring-2 ring-emerald-400/50"
                    : "border-emerald-900/60 bg-[#050a08] hover:border-emerald-500/60"
                }`}
              >
                <div className="font-mono text-[11px] text-emerald-400">
                  {piece.num}
                </div>
                <div className="mt-1 text-sm font-bold text-white">
                  {piece.name}
                </div>
                <div className="mt-1 text-[11px] text-emerald-200/70">
                  {piece.analogy}
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-emerald-900/70 bg-[#050a08] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-emerald-300">
              {selectedPiece.num}. {selectedPiece.name} &mdash; &ldquo;{selectedPiece.analogy}&rdquo;
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {selectedPiece.files.map((f) => (
                <span
                  key={f}
                  className="rounded border border-emerald-800 bg-[#09130f] px-2 py-0.5 font-mono text-[10px] text-emerald-300"
                >
                  {f}
                </span>
              ))}
            </div>
          </div>
          <p className="text-xs leading-relaxed text-emerald-100/85">
            {selectedPiece.summary}
          </p>
          <div className="rounded border border-emerald-950 bg-[#09130f] px-3 py-2 font-mono text-xs text-amber-300/90">
            {selectedPiece.sample}
          </div>
        </div>
      </section>

      {/* Interactive End-to-End Cloud Pipeline Simulator */}
      <section className="rounded-xl border border-emerald-800/70 bg-[#09130f] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase text-emerald-400/70">
              Live Request Trace Simulator
            </p>
            <h2 className="text-lg font-semibold text-white">
              Watch What Happens During a Real Fire in the Cloud
            </h2>
          </div>
          <button
            type="button"
            onClick={startTraceSimulation}
            disabled={isSimulating}
            className="rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 px-4 py-2 font-mono text-xs font-bold text-slate-950"
          >
            {isSimulating
              ? `Tracing Step ${activeTraceIdx + 1}/6...`
              : "Simulate Cloud Fire Trace ▶"}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          {TRACE_STEPS.map((st, idx) => {
            const isCurrent = idx === activeTraceIdx;
            const isPassed = idx < activeTraceIdx;
            return (
              <button
                key={st.step}
                type="button"
                onClick={() => setActiveTraceIdx(idx)}
                className={`text-left rounded-xl border p-3 transition-all ${
                  isCurrent
                    ? "border-red-400 bg-red-950/30 ring-2 ring-red-400/60"
                    : isPassed
                    ? "border-emerald-500/60 bg-emerald-950/20"
                    : "border-emerald-900/60 bg-[#050a08]"
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className={isCurrent ? "text-red-300 font-bold" : "text-emerald-400"}>
                    STEP {st.step}
                  </span>
                  <span className="rounded bg-[#09130f] px-1.5 py-0.5 text-emerald-200/70">
                    {st.badge}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-bold text-white">{st.actor}</div>
                <div className="mt-0.5 text-[11px] text-emerald-200/60">&rarr; {st.target}</div>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-emerald-900/70 bg-[#050a08] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold text-white">
              Step {currentTrace.step}: {currentTrace.actor} &rarr; {currentTrace.target}
            </span>
            <span className="font-mono text-[11px] text-emerald-400">
              {currentTrace.badge}
            </span>
          </div>
          <p className="text-xs text-emerald-100/80">{currentTrace.detail}</p>
          <pre className="overflow-x-auto rounded border border-emerald-950 bg-[#09130f] px-3 py-2 font-mono text-xs text-emerald-300">
            {currentTrace.packet}
          </pre>
        </div>
      </section>

      {/* Full 10-Card Stack Reference */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-white">
          Full-Stack &amp; DevOps Component Inventory
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {SYSTEM_ARCHITECTURE.map((item) => (
            <article
              key={item.title}
              className="rounded-xl border border-emerald-900/60 bg-[#09130f] p-4"
            >
              <h3 className="text-sm font-bold text-emerald-300">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-emerald-100/70">
                {item.description}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
