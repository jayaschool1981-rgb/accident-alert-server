# Real-Time Vehicular Accident Detection (Server + Dashboard + Simulator)

This repository contains a complete **online-only** prototype of a real-time vehicular accident detection and emergency response system:
- **Backend**: Node.js + Express API that accepts alerts, stores them in SQLite, and broadcasts live updates (SSE).
- **Frontend**: React dashboard (Leaflet map) showing live incidents and history.
- **Simulator**: Python script that simulates devices sending normal and crash events to the backend.
- **Docker**: Optional `docker-compose.yml` to run backend + frontend.

No hardware required — use the simulator to generate data.

## Quick start (local, minimal)

1. Clone repository and enter folder:
```bash
git clone <your-repo-url>
cd accident-alert-server
