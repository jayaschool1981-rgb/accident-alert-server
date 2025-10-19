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

if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, '');

const db = new sqlite3.Database(DB_FILE);
const migration = fs.readFileSync(path.join(__dirname, 'migrations.sql'), 'utf8');
db.exec(migration, (err) => { if (err) console.error('Migration error:', err); });

const app = express();
app.use(bodyParser.json());
app.use(cors());
app.use(morgan('dev'));

let clients = [];

app.get('/api/stream', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.flushHeaders();

  const id = Date.now();
  clients.push({ id, res });
  res.write(`event: welcome\ndata: ${JSON.stringify({ message: 'connected' })}\n\n`);
  req.on('close', () => clients = clients.filter(c => c.id !== id));
});

function broadcast(event, data) {
  clients.forEach(c => c.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
}

app.post('/api/alerts', (req, res) => {
  const b = req.body || {};
  const v = b.vehicle_id || 'unknown';
  const lat = parseFloat(b.lat || 0);
  const lon = parseFloat(b.lon || 0);
  const mag = parseFloat(b.mag || 0);
  const speed = parseFloat(b.speed || 0);
  const ts = b.ts ? parseInt(b.ts) : Math.floor(Date.now() / 1000);
  const meta = b.meta ? JSON.stringify(b.meta) : null;

  db.get('SELECT * FROM incidents WHERE vehicle_id = ? ORDER BY ts DESC LIMIT 1', [v], (err, last) => {
    if (err) return res.status(500).json({ ok: false, error: err.message });

    if (last && (ts - last.ts) < ALERT_COOLDOWN_SECONDS) {
      db.run('UPDATE incidents SET lat=?, lon=?, mag=?, speed=?, ts=?, meta=? WHERE id=?',
        [lat, lon, mag, speed, ts, meta, last.id], (err2) => {
          if (err2) return res.status(500).json({ ok: false, error: err2.message });
          broadcast('incident_update', { ...last, lat, lon, mag, speed, ts, meta });
          res.json({ ok: true, id: last.id, updated: true });
        });
    } else {
      db.run('INSERT INTO incidents (vehicle_id, lat, lon, mag, speed, ts, meta) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [v, lat, lon, mag, speed, ts, meta], function (err3) {
          if (err3) return res.status(500).json({ ok: false, error: err3.message });
          const incident = { id: this.lastID, vehicle_id: v, lat, lon, mag, speed, ts, meta: meta ? JSON.parse(meta) : null };
          broadcast('incident_new', incident);
          res.json({ ok: true, id: this.lastID });
        });
    }
  });
});

app.get('/api/incidents', (_, res) => {
  db.all('SELECT * FROM incidents ORDER BY ts DESC LIMIT 100', (err, rows) => {
    if (err) return res.status(500).json({ ok: false, error: err.message });
    res.json(rows);
  });
});

app.get('/api/health', (_, res) => res.json({ ok: true, ts: Date.now() }));

app.listen(PORT, () => console.log(`✅ Backend running on http://localhost:${PORT}`));
