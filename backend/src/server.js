import { createApp } from "./app.js";
import { config } from "./config.js";
import { pool } from "./db/pool.js";
import { startEscalationWorker } from "./services/escalation.js";
import { redisStore } from "./services/redisStore.js";
import { startTelegramBotWorker } from "./services/telegram.js";

const app = createApp();

async function start() {
  try {
    await pool.query("SELECT 1");
    console.log("PostgreSQL connected");
  } catch (err) {
    console.error("PostgreSQL connection warning:", err.message);
  }

  try {
    await redisStore.connect();
    console.log("Redis connected");
  } catch (err) {
    console.error("Redis connection warning:", err.message);
  }

  const escalationTimer = startEscalationWorker();
  const telegramTimer = startTelegramBotWorker();
  const server = app.listen(config.port, () => {
    console.log(`ParkGuard API listening on http://localhost:${config.port}`);
  });

  const shutdown = async () => {
    clearInterval(escalationTimer);
    if (telegramTimer) clearInterval(telegramTimer);
    server.close();
    await redisStore.disconnect().catch(() => {});
    await pool.end().catch(() => {});
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start();
