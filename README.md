# ParkGuard

Full-stack basement parking fire, CNG leak, and EV fault monitoring platform built with Vanilla JS, React + Vite + Tailwind + Chart.js, Node.js + Express, PostgreSQL, Redis, ESP32/ESP32-CAM firmware, and AWS/DevOps automation.

## Repository Structure

- `frontend/prototype/` — Phase 1 static HTML, CSS, and Vanilla JS control room simulator (`index.html`, `style.css`, `app.js`).
- `frontend/` — Phase 1 React + Vite + Tailwind + Chart.js Control Room (`BayStatusCard`, `GasHeatChart`, `EscalationTable`, `SnapshotModal`, `LoginPage`).
- `backend/` — Phase 2 Node.js Express REST API, PostgreSQL schema (`schema.sql`), Redis live cache/correlator/deduplication, JWT auth, S3/SES integration, CLI simulator (`cli-sim.js`), and unit tests (`tests/classifier.test.js`).
- `firmware/` — ESP32 sensor node (`parkguard_node/parkguard_node.ino` with LittleFS offline ring buffer) and ESP32-CAM snapshot uploader (`parkguard_cam/parkguard_cam.ino`).
- `cam_selftest/` — Standalone ESP32-CAM hardware self-test sketch.
- `infra/` — Nginx, systemd, Monit, Ansible (`infra/ansible/playbook.yml`), and Terraform (`infra/terraform/`) definitions.
- `.github/workflows/ci-cd.yml` — Automated unit tests, React build, and EC2 SSH deployment.

## Quick Start (Local)

1. Start PostgreSQL and Redis (or run `docker compose up -d`).
2. Backend setup:
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npm run seed
   npm test
   npm start
   ```
3. CLI simulator:
   ```bash
   cd backend
   node cli-sim.js --scenario vehicle_fire
   node cli-sim.js --scenario exhaust
   node cli-sim.js --scenario cng_leak
   node cli-sim.js --scenario network_outage
   ```
4. Frontend setup:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   You can sign in with the seeded demo users (`watchman@parkguard.local` / `watchman123` or `manager@parkguard.local` / `manager123`) or click **Launch Offline Simulator Mode** on the login screen.

## Hardware Pinout (ESP32 #1 / #2)

| Component | ESP32 Pin | Notes |
| --- | --- | --- |
| DHT22 Data | GPIO 4 | 60s baseline calibration on boot |
| Piezo Buzzer | GPIO 25 | PWM alarm tones |
| 5-LED Bar | GPIO 13, 14, 26, 27, 33 | Level 0-3 visual indicator |
| MQ-135 Analog | GPIO 34 | Via 10kΩ + 20kΩ voltage divider (<= 3.3V) |
| MQ-4 Analog | GPIO 35 | Via 10kΩ + 20kΩ voltage divider (<= 3.3V) |
| CAM Trigger Out | GPIO 16 | Pulses HIGH -> ESP32-CAM GPIO 13 on Level 2+ |
