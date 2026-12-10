CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('watchman', 'manager')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bays (
  id SERIAL PRIMARY KEY,
  bay_code TEXT UNIQUE NOT NULL,
  floor TEXT NOT NULL DEFAULT 'B2',
  registered_lat DOUBLE PRECISION,
  registered_lng DOUBLE PRECISION,
  api_key_hash TEXT NOT NULL,
  last_seen_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS telemetry (
  id BIGSERIAL PRIMARY KEY,
  bay_id INTEGER NOT NULL REFERENCES bays(id) ON DELETE CASCADE,
  mq135_raw INTEGER NOT NULL,
  mq4_raw INTEGER NOT NULL,
  temp_c REAL NOT NULL,
  humidity REAL NOT NULL,
  classification TEXT NOT NULL,
  alert_level SMALLINT NOT NULL CHECK (alert_level BETWEEN 0 AND 3),
  event_hash TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_telemetry_bay_recorded
  ON telemetry (bay_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS incidents (
  id SERIAL PRIMARY KEY,
  bay_id INTEGER NOT NULL REFERENCES bays(id) ON DELETE CASCADE,
  alert_level SMALLINT NOT NULL CHECK (alert_level BETWEEN 1 AND 3),
  classification TEXT NOT NULL,
  photo_s3_key TEXT,
  escalated_to TEXT NOT NULL DEFAULT 'watchman' CHECK (escalated_to IN ('watchman', 'manager')),
  acknowledged_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  acknowledged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incidents_open
  ON incidents (acknowledged_at, created_at DESC);
