#!/usr/bin/env python3
"""
simulate.py
Simulates devices sending JSON POSTs to the backend.
Usage:
  python simulate.py --server http://localhost:4000 --rate 1 --vehicles 5

The script sends `rate` events per second per vehicle (default 1), with rare crash events.
"""
import time, requests, argparse, random, threading, json
from datetime import datetime

def make_event(vehicle_id, lat, lon, crash=False):
    ts = int(time.time())
    if crash:
        mag = round(random.uniform(3.5, 8.0), 2)
        speed = round(random.uniform(0, 40), 1)
        meta = {"type":"crash", "severity": random.choice(["high","medium","low"])}
    else:
        mag = round(random.uniform(0.7, 1.8), 2)
        speed = round(random.uniform(10, 90), 1)
        meta = {"type":"normal"}
    return {
        "vehicle_id": vehicle_id,
        "lat": lat + random.uniform(-0.0005, 0.0005),
        "lon": lon + random.uniform(-0.0005, 0.0005),
        "mag": mag,
        "speed": speed,
        "ts": ts,
        "meta": meta
    }

def worker(server, vehicle_id, base_lat, base_lon, rate):
    url = server.rstrip('/') + '/api/alerts'
    interval = 1.0 / max(0.1, rate)
    while True:
        # small random chance of crash (e.g., 1 in 200)
        crash = random.random() < 0.01
        ev = make_event(vehicle_id, base_lat, base_lon, crash=crash)
        try:
            r = requests.post(url, json=ev, timeout=3)
            if r.status_code == 200:
                print(f"[{datetime.now().strftime('%H:%M:%S')}] Sent (v{vehicle_id}) crash={crash} mag={ev['mag']} -> {r.json()}")
            else:
                print("error", r.status_code, r.text)
        except Exception as e:
            print("post error", e)
        time.sleep(interval)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--server', default='http://localhost:4000')
    parser.add_argument('--rate', type=float, default=1.0)
    parser.add_argument('--vehicles', type=int, default=3)
    args = parser.parse_args()

    base_positions = [
        (18.5204, 73.8567),
        (18.5312, 73.8597),
        (18.5100, 73.8400),
        (18.5400, 73.8600),
        (18.5000, 73.8700)
    ]
    for i in range(args.vehicles):
        lat, lon = base_positions[i % len(base_positions)]
        t = threading.Thread(target=worker, args=(args.server, f"veh-{i+1}", lat, lon, args.rate), daemon=True)
        t.start()

    print("Simulator running. Ctrl+C to stop.")
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("Stopped.")

if __name__ == '__main__':
    main()
