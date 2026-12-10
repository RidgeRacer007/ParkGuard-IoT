import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { pool } from "../db/pool.js";
import { hashDeviceKey } from "../db/seed.js";

export function requireUserJwt(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid Authorization header" });
  }

  const token = authHeader.slice(7).trim();
  try {
    req.user = jwt.verify(token, config.jwtSecret);
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

export async function requireDeviceKey(req, res, next) {
  const deviceKey = req.headers["x-device-key"];
  if (!deviceKey || typeof deviceKey !== "string") {
    return res.status(401).json({ error: "Missing x-device-key header" });
  }

  try {
    const keyHash = hashDeviceKey(deviceKey.trim());
    const { rows } = await pool.query(
      `SELECT id, bay_code, floor, registered_lat, registered_lng
       FROM bays
       WHERE api_key_hash = $1`,
      [keyHash]
    );
    if (rows.length === 0) {
      return res.status(403).json({ error: "Invalid device key" });
    }
    req.bay = rows[0];
    return next();
  } catch (err) {
    return next(err);
  }
}
