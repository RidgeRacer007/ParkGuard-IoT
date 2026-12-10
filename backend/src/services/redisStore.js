import { createClient } from "redis";
import { config } from "../config.js";

const SPREADING_WINDOW_MS = 5 * 60 * 1000;

class RedisStore {
  constructor() {
    this.client = createClient({ url: config.redisUrl });
    this.ready = false;
    this.client.on("error", (err) => {
      if (this.ready) {
        console.error("Redis error:", err.message);
      }
      this.ready = false;
    });
    this.client.on("ready", () => {
      this.ready = true;
    });
  }

  async connect() {
    if (!this.client.isOpen) {
      await this.client.connect();
      this.ready = true;
    }
  }

  async disconnect() {
    if (this.client.isOpen) {
      await this.client.quit();
      this.ready = false;
    }
  }

  /** Job 1: Cache each bay's latest reading (TTL 30s) */
  async setBayLatest(bayCode, payload) {
    if (!this.ready) return;
    await this.client.set(`bay:${bayCode}:latest`, JSON.stringify(payload), {
      EX: 30
    });
  }

  async getBayLatest(bayCode) {
    if (!this.ready) return null;
    const raw = await this.client.get(`bay:${bayCode}:latest`);
    return raw ? JSON.parse(raw) : null;
  }

  /** Job 2: Spreading-fire correlator using a 5-minute sorted set */
  async recordAlarmAndCheckSpreading(bayCode, timestampMs = Date.now()) {
    if (!this.ready) return { spreading: false, activeBays: [bayCode] };
    const key = "parkguard:active_alarms";
    const cutoff = timestampMs - SPREADING_WINDOW_MS;

    await this.client.zAdd(key, [{ score: timestampMs, value: bayCode }]);
    await this.client.zRemRangeByScore(key, 0, cutoff);
    await this.client.expire(key, 360);
    const activeBays = await this.client.zRange(key, 0, -1);

    return {
      spreading: activeBays.length >= 2,
      activeBays
    };
  }

  /** Job 3: 60-second alert cooldown to avoid duplicate incident rows */
  async acquireIncidentCooldown(bayCode, seconds = 60) {
    if (!this.ready) return true;
    const res = await this.client.set(`parkguard:cooldown:${bayCode}`, "1", {
      EX: seconds,
      NX: true
    });
    return res === "OK";
  }

  /** Job 4: Offline replay deduplication (TTL 1 hour) */
  async claimEventHash(eventHash) {
    if (!eventHash || !this.ready) return true;
    const res = await this.client.set(`parkguard:event:${eventHash}`, "1", {
      EX: 3600,
      NX: true
    });
    return res === "OK";
  }
}

export const redisStore = new RedisStore();
