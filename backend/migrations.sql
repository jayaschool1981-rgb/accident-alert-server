CREATE TABLE IF NOT EXISTS incidents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id TEXT NOT NULL,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  mag REAL,
  speed REAL,
  ts INTEGER NOT NULL,
  status TEXT DEFAULT 'new',
  meta TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_incidents_vehicle ON incidents(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_incidents_ts ON incidents(ts);

CREATE VIEW IF NOT EXISTS latest_incidents AS
SELECT i.*
FROM incidents i
WHERE i.id IN (
  SELECT MAX(id) FROM incidents GROUP BY vehicle_id
);
