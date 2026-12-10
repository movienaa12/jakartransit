# -*- coding: utf-8 -*-
"""
Menambahkan / memperbarui 16 rute TransJabodetabek (pengumpan perbatasan TransJakarta)
dari GTFS resmi (gtfs_tj/) ke:
  - data/transit.json
  - js/data.js

Dipisahkan sebagai moda sendiri ("tjb") agar tidak tercampur dengan 14 koridor BRT utama ("tj").

Jalankan:
  python -u build_transjabodetabek.py
"""
import csv
import json
import math
import os
from collections import defaultdict

ROOT = os.path.dirname(os.path.abspath(__file__))
GTFS_DIR = os.path.join(ROOT, "gtfs_tj")
TRANSIT_JSON = os.path.join(ROOT, "data", "transit.json")
DATA_JS = os.path.join(ROOT, "js", "data.js")

MODE_ID = "tjb"
TJB_CODES = [
    "B11", "B21", "B25", "B41", "B51",
    "D11", "D21", "D41",
    "P11",
    "S11", "S21", "S22", "S61",
    "T11", "T12", "T31",
]
TJB_SET = set(TJB_CODES)


def haversine_m(a, b):
    r = 6371000.0
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    dp = math.radians(b[0] - a[0])
    dl = math.radians(b[1] - a[1])
    x = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(x))


def simplify_path(pts, min_step_m=35.0):
    """Ringkas titik polyline GTFS yang sangat rapat agar ukuran data.js tetap ramping."""
    if len(pts) <= 2:
        return [[round(p[0], 6), round(p[1], 6)] for p in pts]
    out = [pts[0]]
    for pt in pts[1:-1]:
        if haversine_m(out[-1], pt) >= min_step_m:
            out.append(pt)
    if haversine_m(out[-1], pts[-1]) > 5.0:
        out.append(pts[-1])
    return [[round(p[0], 6), round(p[1], 6)] for p in out]


def clean_stop_name(raw_name):
    name = " ".join((raw_name or "").strip().split())
    return name


def main():
    # 1. Baca routes.txt untuk 16 rute TransJabodetabek
    routes_by_id = {}
    with open(os.path.join(GTFS_DIR, "routes.txt"), encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            sn = (r.get("route_short_name") or "").strip()
            if sn in TJB_SET:
                routes_by_id[r["route_id"]] = {
                    "code": sn,
                    "long_name": (r.get("route_long_name") or "").strip(),
                }

    # 2. Pilih trip representatif per arah (direction_id) untuk setiap rute
    trips_by_route_dir = defaultdict(list)
    with open(os.path.join(GTFS_DIR, "trips.txt"), encoding="utf-8-sig") as f:
        for t in csv.DictReader(f):
            rid = t.get("route_id")
            if rid in routes_by_id:
                d = (t.get("direction_id") or "0").strip()
                trips_by_route_dir[(rid, d)].append(t)

    # Kumpulkan 1 trip representatif per (route_id, direction_id)
    rep_trip = {}
    wanted_trip_ids = set()
    wanted_shape_ids = set()
    for key, tlist in trips_by_route_dir.items():
        # Utamakan trip yang punya shape_id
        chosen = next((t for t in tlist if t.get("shape_id")), tlist[0])
        rep_trip[key] = chosen
        wanted_trip_ids.add(chosen["trip_id"])
        if chosen.get("shape_id"):
            wanted_shape_ids.add(chosen["shape_id"])

    # 3. Baca stop_times.txt untuk trip representatif
    stops_by_trip = defaultdict(list)
    with open(os.path.join(GTFS_DIR, "stop_times.txt"), encoding="utf-8-sig") as f:
        for st in csv.DictReader(f):
            tid = st.get("trip_id")
            if tid in wanted_trip_ids:
                stops_by_trip[tid].append((int(st["stop_sequence"]), st["stop_id"]))
    for tid in stops_by_trip:
        stops_by_trip[tid].sort(key=lambda x: x[0])

    # 4. Baca stops.txt
    gtfs_stops = {}
    with open(os.path.join(GTFS_DIR, "stops.txt"), encoding="utf-8-sig") as f:
        for s in csv.DictReader(f):
            gtfs_stops[s["stop_id"]] = {
                "name": clean_stop_name(s.get("stop_name")),
                "lat": float(s["stop_lat"]),
                "lng": float(s["stop_lon"]),
            }

    # 5. Baca shapes.txt untuk shape_id terpilih
    shapes_raw = defaultdict(list)
    with open(os.path.join(GTFS_DIR, "shapes.txt"), encoding="utf-8-sig") as f:
        for sh in csv.DictReader(f):
            sid = sh.get("shape_id")
            if sid in wanted_shape_ids:
                shapes_raw[sid].append(
                    (int(sh["shape_pt_sequence"]), float(sh["shape_pt_lat"]), float(sh["shape_pt_lon"]))
                )
    shapes_clean = {}
    for sid, pts in shapes_raw.items():
        pts.sort(key=lambda x: x[0])
        shapes_clean[sid] = simplify_path([(lat, lng) for _, lat, lng in pts])

    # 6. Bangun lines & stations tjb (dedup plang yang namanya identik & jarak < 120 m antar rute tjb)
    station_objs = {}
    tjb_lines = []

    def get_or_create_stop(gtfs_stop_id, line_id):
        info = gtfs_stops.get(gtfs_stop_id)
        if not info or not info["name"]:
            return None
        tid = f"tjb-{gtfs_stop_id}"
        if tid not in station_objs:
            station_objs[tid] = {
                "id": tid,
                "name": info["name"],
                "lat": round(info["lat"], 6),
                "lng": round(info["lng"], 6),
                "mode": MODE_ID,
                "modes": [MODE_ID],
                "lines": [line_id],
            }
        elif line_id not in station_objs[tid]["lines"]:
            station_objs[tid]["lines"].append(line_id)
        return tid

    for code in TJB_CODES:
        rid = next((k for k, v in routes_by_id.items() if v["code"] == code), None)
        if not rid:
            continue
        rmeta = routes_by_id[rid]
        line_id = f"tjb-{code}"

        t0 = rep_trip.get((rid, "0"))
        t1 = rep_trip.get((rid, "1"))
        # Gunakan arah dengan daftar halte utama (dir0, fallback dir1) untuk daftar pemberhentian urut
        primary_trip = t0 or t1
        if not primary_trip:
            continue

        seq_stops = stops_by_trip.get(primary_trip["trip_id"], [])
        line_station_ids = []
        seen_in_line = set()
        for _, sid in seq_stops:
            our_id = get_or_create_stop(sid, line_id)
            if our_id and our_id not in seen_in_line:
                seen_in_line.add(our_id)
                line_station_ids.append(our_id)

        paths = []
        for t in (t0, t1):
            if t and t.get("shape_id") in shapes_clean:
                p = shapes_clean[t["shape_id"]]
                if len(p) >= 2:
                    paths.append(p)
        if not paths and len(line_station_ids) >= 2:
            paths = [[[station_objs[i]["lat"], station_objs[i]["lng"]] for i in line_station_ids]]

        parts = [p.strip() for p in rmeta["long_name"].split(" - ", 1)]
        from_lbl = parts[0] if parts else (station_objs[line_station_ids[0]]["name"] if line_station_ids else "")
        to_lbl = parts[1] if len(parts) > 1 else (station_objs[line_station_ids[-1]]["name"] if line_station_ids else "")

        tjb_lines.append({
            "id": line_id,
            "mode": MODE_ID,
            "ref": code,
            "displayName": f"Rute {code}",
            "from": from_lbl,
            "to": to_lbl,
            "stations": line_station_ids,
            "paths": paths,
        })

    # 7. Gabungkan secara idempoten ke data/transit.json & js/data.js
    with open(TRANSIT_JSON, encoding="utf-8") as f:
        transit = json.load(f)

    transit["lines"] = [l for l in transit["lines"] if l.get("mode") != MODE_ID] + tjb_lines
    transit["stations"] = [s for s in transit["stations"] if s.get("mode") != MODE_ID] + list(station_objs.values())

    with open(TRANSIT_JSON, "w", encoding="utf-8") as f:
        json.dump(transit, f, ensure_ascii=False, separators=(",", ":"))

    with open(DATA_JS, "w", encoding="utf-8") as f:
        f.write("window.TRANSIT_DATA=")
        json.dump(transit, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    print(f"OK: {len(tjb_lines)} rute TransJabodetabek, {len(station_objs)} titik halte/plang ditambahkan ke transit.json & js/data.js")
    for l in tjb_lines:
        pts_total = sum(len(p) for p in l["paths"])
        print(f"  {l['id']:8s} | {l['from']} - {l['to']} | {len(l['stations'])} stops | {len(l['paths'])} paths ({pts_total} pts)")


if __name__ == "__main__":
    main()
