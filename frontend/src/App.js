import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';

// helper to create marker icon
function createIcon() {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="background:#d9534f;border-radius:12px;padding:6px 8px;color:white;font-weight:700">!</div>`,
    iconSize: [30, 30]
  });
}

export default function App() {
  const mapRef = useRef(null);
  const markersRef = useRef({});
  const [incidents, setIncidents] = useState([]);

  useEffect(() => {
    // init map
    mapRef.current = L.map('map').setView([18.5204, 73.8567], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(mapRef.current);

    // fetch recent incidents
    fetch('http://localhost:4000/api/incidents')
      .then(r => r.json())
      .then(data => {
        setIncidents(data);
        data.forEach(addOrUpdateMarker);
      })
      .catch(err => console.error(err));

    // SSE for live updates
    const es = new EventSource('http://localhost:4000/api/stream');
    es.addEventListener('incident_new', (e) => {
      const obj = JSON.parse(e.data);
      setIncidents(prev => [obj, ...prev]);
      addOrUpdateMarker(obj);
    });
    es.addEventListener('incident_update', (e) => {
      const obj = JSON.parse(e.data);
      setIncidents(prev => {
        const existing = prev.filter(i => i.id !== obj.id);
        return [obj, ...existing];
      });
      addOrUpdateMarker(obj);
    });
    return () => es.close();
  }, []);

  function addOrUpdateMarker(inc) {
    try {
      const key = inc.id;
      const lat = parseFloat(inc.lat);
      const lon = parseFloat(inc.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      if (markersRef.current[key]) {
        markersRef.current[key].setLatLng([lat, lon]);
      } else {
        const m = L.marker([lat, lon], { icon: createIcon() }).addTo(mapRef.current);
        m.bindPopup(`<b>Incident ${inc.id}</b><br/>mag:${inc.mag} ts:${new Date(inc.ts*1000).toLocaleString()}`);
        markersRef.current[key] = m;
      }
    } catch (err) {
      console.error('marker error', err);
    }
  }

  return (
    <div style={{display:'flex', height:'100vh'}}>
      <div id="map" className="map" style={{flex:1}}></div>
      <div className="sidebar">
        <h2>Live incidents</h2>
        <p>Most recent first. Data sent by simulator or devices.</p>
        {incidents.length===0 && <div>No incidents yet</div>}
        {incidents.map(i => (
          <div className="incident" key={i.id}>
            <div><strong>ID:</strong> {i.id}</div>
            <div><strong>Vehicle:</strong> {i.vehicle_id}</div>
            <div><strong>Lat, Lon:</strong> {i.lat.toFixed(5)},{i.lon.toFixed(5)}</div>
            <div><strong>Mag:</strong> {i.mag}</div>
            <div><strong>Time:</strong> {new Date(i.ts*1000).toLocaleString()}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
