-- migrations.sql
-- Database schema for Real-Time Vehicular Accident Detection System
-- Compatible with sqlite3 and Node.js backend

CREATE TABLE IF NOT EXISTS incidents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id TEXT NOT NULL,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  mag REAL,
  speed REAL,
  ts INTEGER NOT NULL,              -- UNIX timestamp (seconds)
  status TEXT DEFAULT 'new',        -- current incident status
  meta TEXT,                        -- JSON string (e.g., severity, type)
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Optional index for faster queries by vehicle and time
CREATE INDEX IF NOT EXISTS idx_incidents_vehicle ON incidents(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_incidents_ts ON incidents(ts);

-- Optional view for easy reporting (latest incidents per vehicle)
CREATE VIEW IF NOT EXISTS latest_incidents AS
SELECT i.*
FROM incidents i
WHERE i.id IN (
  SELECT MAX(id) FROM incidents GROUP BY vehicle_id 
);
