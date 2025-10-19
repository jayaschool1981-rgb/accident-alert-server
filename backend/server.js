// Simple backend: Express + SQLite (async) + SSE for live updates
require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const morgan = require('morgan');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 4000;
const DB_FILE = process.env.DB_FILE || './db.sqlite';
const ALERT_COOLDOWN_SECONDS = parseInt(process.env.ALERT_COOLDOWN_SECONDS || '60', 10);

// Ensure DB file + tables exist
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, '');
}

const db = new sqlite3.Database(DB_FILE);

// Run migrations
const migration = fs.readFileSync(path.join(__dirname, 'migrations.sql'), 'utf8');
db.exec(migration, (err) => {
  if (err) console.error('Migration error:', err);
});

const app = express();
app.use(bodyParser.json());
app.use(cors());
app.use(morgan('dev'));

let clients = []; // SSE clients

// SSE endpoint
app.get('/api/stream', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.flushHeaders();

  const clientId = Date.now();
  clients.push({ id: clientId, res });

  res.write(`event: welcome\ndata: ${JSON.stringify({ message: 'connected' })}\n\n`);

  req.on('close', () => {
    clients = clients.filter(c => c.id !== clientId);
  });
});

function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  clients.forEach(c => c.res.write(payload));
}

// Receive alerts
app.post('/api/alerts', (req, res) => {
  const body = req.body || {};
  const vehicle_id = body.vehicle_id || 'unknown';
  const lat = parseFloat(body.lat || 0);
  const lon = parseFloat(body.lon || 0);
  const mag = parseFloat(body.mag || 0);
  const speed = parseFloat(body.speed || 0);
  const ts = body.ts ? parseInt(body.ts, 10) : Math.floor(Date.now() / 1000);
  const meta = body.meta ? JSON.stringify(body.meta) : null;

  // Check last event for this vehicle (cooldown)
  db.get(
    'SELECT * FROM incidents WHERE vehicle_id = ? ORDER BY ts DESC LIMIT 1',
    [vehicle_id],
    (err, last) => {
      if (err) return res.status(500).json({ ok: false, error: err.message });

      if (last && (ts - last.ts) < ALERT_COOLDOWN_SECONDS) {
        // update existing row instead of inserting
        db.run(
          'UPDATE incidents SET lat=?, lon=?, mag=?, speed=?, ts=?, meta=? WHERE id=?',
          [lat, lon, mag, speed, ts, meta, last.id],
          (err2) => {
            if (err2) return res.status(500).json({ ok: false, error: err2.message });
            const updated = { ...last, lat, lon, mag, speed, ts, meta };
            broadcast('incident_update', updated);
            res.json({ ok: true, id: last.id, updated: true });
          }
        );
      } else {
        db.run(
          'INSERT INTO incidents (vehicle_id, lat, lon, mag, speed, ts, meta) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [vehicle_id, lat, lon, mag, speed, ts, meta],
          function (err3) {
            if (err3) return res.status(500).json({ ok: false, error: err3.message });
            const id = this.lastID;
            const incident = { id, vehicle_id, lat, lon, mag, speed, ts, status: 'new', meta: meta ? JSON.parse(meta) : null };
            broadcast('incident_new', incident);
            res.json({ ok: true, id });
          }
        );
      }
    }
  );
});

// Get recent incidents
app.get('/api/incidents', (req, res) => {
  db.all('SELECT * FROM incidents ORDER BY ts DESC LIMIT 100', (err, rows) => {
    if (err) return res.status(500).json({ ok: false, error: err.message });
    res.json(rows);
  });
});

// Health check
app.get('/api/health', (req, res) => res.json({ ok: true, ts: Date.now() }));

app.listen(PORT, () => {
  console.log(`✅ Backend listening on http://localhost:${PORT}`);
});
