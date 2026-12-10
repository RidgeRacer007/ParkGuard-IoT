#!/usr/bin/env node
/**
 * ParkGuard USB Serial Bridge (Windows PowerShell .NET SerialPort -> Express/HTTP)
 * Reads live lines from COM4 (115200 baud) printed by your ESP32 sketch:
 *   Temp: 28.4 C | Hum: 54.0 %
 *   MQ4   (methane/CH4)  raw: 412  voltage: 0.55 V
 *   MQ135 (air quality)  raw: 520  voltage: 0.70 V
 *
 * Usage:
 *   node serial-bridge.js --port COM4 --baud 115200
 *   (Close Arduino IDE Serial Monitor first so Windows releases the COM port.)
 */
import { spawn } from "node:child_process";
import http from "node:http";
import readline from "node:readline";

const args = process.argv.slice(2);
function getFlag(name, fallback) {
  const idx = args.indexOf(`--${name}`);
  return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : fallback;
}

const COM_PORT = getFlag("port", "COM4");
const BAUD = Number(getFlag("baud", "115200"));
const HTTP_PORT = Number(getFlag("http-port", "3001"));
const POST_URL = getFlag("post-url", "");
const DEVICE_KEY = getFlag("device-key", "pg-dev-b2-04-key");

let latestReading = null;
let lastLines = [];
const sseClients = new Set();

function broadcast(packet) {
  const data = `data: ${JSON.stringify(packet)}\n\n`;
  for (const res of sseClients) {
    res.write(data);
  }
}

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.url === "/api/serial/latest") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ port: COM_PORT, reading: latestReading, recentLines: lastLines.slice(-10) }));
    return;
  }

  if (req.url === "/api/serial/stream") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive"
    });
    if (latestReading) {
      res.write(`data: ${JSON.stringify(latestReading)}\n\n`);
    }
    sseClients.add(res);
    req.on("close", () => sseClients.delete(res));
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(HTTP_PORT, () => {
  console.log(`Serial bridge listening on http://localhost:${HTTP_PORT}/api/serial/latest`);
});

const psScript = `
$port = New-Object System.IO.Ports.SerialPort("${COM_PORT}", ${BAUD}, [System.IO.Ports.Parity]::None, 8, [System.IO.Ports.StopBits]::One)
$port.DtrEnable = $false
$port.RtsEnable = $false
$port.ReadTimeout = 5000
try {
  $port.Open()
  Write-Output "SERIAL_OPENED:${COM_PORT}"
  while ($true) {
    try {
      $line = $port.ReadLine()
      Write-Output $line
    } catch [System.TimeoutException] {
      # keep polling
    }
  }
} catch {
  Write-Error $_.Exception.Message
  exit 1
} finally {
  if ($port.IsOpen) { $port.Close() }
}
`;

const child = spawn("powershell.exe", ["-NoProfile", "-Command", psScript], {
  stdio: ["ignore", "pipe", "pipe"]
});

let draft = {};

async function emitDraft() {
  if (draft.mq4_raw == null && draft.mq135_raw == null && draft.temp_c == null) return;
  const packet = {
    bay_code: "B2-04",
    temp_c: draft.temp_c ?? null,
    humidity: draft.humidity ?? null,
    mq4_raw: draft.mq4_raw ?? null,
    mq4_voltage: draft.mq4_voltage ?? null,
    mq135_raw: draft.mq135_raw ?? null,
    mq135_voltage: draft.mq135_voltage ?? null,
    recorded_at: new Date().toISOString()
  };
  draft = {};
  latestReading = packet;
  console.log("[LIVE COM4]", JSON.stringify(packet));
  broadcast(packet);

  if (POST_URL) {
    try {
      await fetch(POST_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-device-key": DEVICE_KEY
        },
        body: JSON.stringify({
          mq135_raw: packet.mq135_raw ?? 0,
          mq4_raw: packet.mq4_raw ?? 0,
          temp_c: packet.temp_c ?? 27.0,
          humidity: packet.humidity ?? 50.0,
          recorded_at: packet.recorded_at
        })
      });
    } catch (err) {
      console.error("Forward POST failed:", err.message);
    }
  }
}

const rl = readline.createInterface({ input: child.stdout });
rl.on("line", (raw) => {
  const line = raw.trim();
  if (!line) return;
  lastLines.push(line);
  if (lastLines.length > 30) lastLines.shift();

  const tempMatch = line.match(/Temp:\s*(-?\d+(?:\.\d+)?)\s*C\s*\|\s*Hum:\s*(-?\d+(?:\.\d+)?)\s*%/i);
  if (tempMatch) {
    draft.temp_c = Number(tempMatch[1]);
    draft.humidity = Number(tempMatch[2]);
    return;
  }

  const mq4Match = line.match(/MQ4\b.*?raw:\s*(\d+)\s+voltage:\s*(\d+(?:\.\d+)?)\s*V/i);
  if (mq4Match) {
    draft.mq4_raw = Number(mq4Match[1]);
    draft.mq4_voltage = Number(mq4Match[2]);
    return;
  }

  const mq135Match = line.match(/MQ135\b.*?raw:\s*(\d+)\s+voltage:\s*(\d+(?:\.\d+)?)\s*V/i);
  if (mq135Match) {
    draft.mq135_raw = Number(mq135Match[1]);
    draft.mq135_voltage = Number(mq135Match[2]);
    emitDraft();
    return;
  }

  if (line.startsWith("---")) {
    emitDraft();
  }
});

child.stderr.on("data", (chunk) => {
  const msg = chunk.toString().trim();
  if (msg) {
    console.error(`[SERIAL ERROR] ${msg}`);
    console.error("Hint: Close Arduino IDE Serial Monitor if COM4 is already open.");
  }
});
