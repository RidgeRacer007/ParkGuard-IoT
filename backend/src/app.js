import cors from "cors";
import express from "express";
import authRoutes from "./routes/auth.js";
import baysRoutes from "./routes/bays.js";
import demoRoutes from "./routes/demo.js";
import incidentsRoutes from "./routes/incidents.js";
import phoneLocationRoutes from "./routes/phoneLocation.js";
import snapshotsRoutes from "./routes/snapshots.js";
import systemRoutes from "./routes/system.js";
import telemetryRoutes from "./routes/telemetry.js";
import { LOCAL_UPLOADS_DIR } from "./services/storage.js";

export function createApp() {
  const app = express();

  app.use(cors());
  app.use("/api/snapshots", snapshotsRoutes);
  app.use(express.json({ limit: "2mb" }));
  app.use("/uploads", express.static(LOCAL_UPLOADS_DIR));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "parkguard-api", uptime: process.uptime() });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/telemetry", telemetryRoutes);
  app.use("/api/bays", baysRoutes);
  app.use("/api/incidents", incidentsRoutes);
  app.use("/api/demo", demoRoutes);
  app.use("/api/phone-location", phoneLocationRoutes);
  app.use("/api/system", systemRoutes);

  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(err.status || 500).json({
      error: err.message || "Internal Server Error"
    });
  });

  return app;
}
