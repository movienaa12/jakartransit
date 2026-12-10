# -*- coding: utf-8 -*-
"""
Menambahkan / memperbarui 10 rute Royaltrans (bus premium TransJakarta)
dari GTFS resmi (gtfs_tj/) ke:
  - data/transit.json
  - js/data.js

Dipisahkan sebagai moda sendiri ("royaltrans") agar tidak tercampur dengan
14 koridor BRT utama ("tj") maupun 16 rute TransJabodetabek ("tjb").

Jalankan:
  python -u build_royaltrans.py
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

MODE_ID = "royaltrans"
RT_CODES = ["1K", "1T", "6P", "B13", "B14", "D31", "D32", "S12", "S14", "S31"]
RT_SET = set(RT_CODES)


def haversine_m(a, b):
    r = 6371000.0
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    dp = math.radians(b[0] - a[0])
    dl = math.radians(b[1] - a[1])
    x = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(x))


def simplify_path(pts, min_step_m=35.0):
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
    return " ".join((raw_name or "").strip().split())


def main():
    # 1. Baca routes.txt untuk 10 rute Royaltrans kanonis (abaikan duplikat S12R/S14R/S31R)
    routes_by_id = {}
    with open(os.path.join(GTFS_DIR, "routes.txt"), encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            sn = (r.get("route_short_name") or "").strip()
            if sn in RT_SET and r["route_id"] == sn:
                routes_by_id[r["route_id"]] = {
                    "code": sn,
                    "long_name": (r.get("route_long_name") or "").strip(),
                }

    # 2. Kumpulkan trip dengan shape_id unik per rute (tangani D31 yg kedua arahnya dir=0)
    trips_by_route = defaultdict(list)
    with open(os.path.join(GTFS_DIR, "trips.txt"), encoding="utf-8-sig") as f:
        for t in csv.DictReader(f):
            rid = t.get("route_id")
            if rid in routes_by_id:
                trips_by_route[rid].append(t)

    rep_trips = defaultdict(list)
    wanted_trip_ids = set()
    wanted_shape_ids = set()
    for rid, tlist in trips_by_route.items():
        # Urutkan direction_id 0 dulu, lalu pilih maksimal 2 shape berbeda
        tlist.sort(key=lambda t: ((t.get("direction_id") or "0"), t.get("shape_id") or ""))
        seen_shapes = set()
        for t in tlist:
            sh = t.get("shape_id") or t["trip_id"]
            if sh in seen_shapes:
                continue
            seen_shapes.add(sh)
            rep_trips[rid].append(t)
            wanted_trip_ids.add(t["trip_id"])
            if t.get("shape_id"):
                wanted_shape_ids.add(t["shape_id"])
            if len(rep_trips[rid]) >= 2:
                break

    # 3. Baca stop_times.txt untuk trip terpilih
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

    # 5. Baca shapes.txt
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

    # 6. Bangun lines & stations royaltrans
    station_objs = {}
    rt_lines = []

    def get_or_create_stop(gtfs_stop_id, line_id):
        info = gtfs_stops.get(gtfs_stop_id)
        if not info or not info["name"]:
            return None
        sid = f"rt-{gtfs_stop_id}"
        if sid not in station_objs:
            station_objs[sid] = {
                "id": sid,
                "name": info["name"],
                "lat": round(info["lat"], 6),
                "lng": round(info["lng"], 6),
                "mode": MODE_ID,
                "modes": [MODE_ID],
                "lines": [line_id],
            }
        elif line_id not in station_objs[sid]["lines"]:
            station_objs[sid]["lines"].append(line_id)
        return sid

    for code in RT_CODES:
        if code not in routes_by_id:
            continue
        rmeta = routes_by_id[code]
        line_id = f"rt-{code}"
        trips = rep_trips.get(code, [])
        if not trips:
            continue

        # Pilih trip dengan jumlah pemberhentian terbanyak sebagai daftar utama pemberhentian
        primary_trip = max(trips, key=lambda t: len(stops_by_trip.get(t["trip_id"], [])))
        seq_stops = stops_by_trip.get(primary_trip["trip_id"], [])
        line_station_ids = []
        seen_in_line = set()
        for _, sid in seq_stops:
            our_id = get_or_create_stop(sid, line_id)
            if our_id and our_id not in seen_in_line:
                seen_in_line.add(our_id)
                line_station_ids.append(our_id)

        paths = []
        for t in trips:
            if t.get("shape_id") in shapes_clean:
                p = shapes_clean[t["shape_id"]]
                if len(p) >= 2:
                    paths.append(p)
        if not paths and len(line_station_ids) >= 2:
            paths = [[[station_objs[i]["lat"], station_objs[i]["lng"]] for i in line_station_ids]]

        parts = [p.strip() for p in rmeta["long_name"].split(" - ", 1)]
        from_lbl = parts[0] if parts else (station_objs[line_station_ids[0]]["name"] if line_station_ids else "")
        to_lbl = parts[1] if len(parts) > 1 else (station_objs[line_station_ids[-1]]["name"] if line_station_ids else "")

        rt_lines.append({
            "id": line_id,
            "mode": MODE_ID,
            "ref": code,
            "displayName": f"Royaltrans {code}",
            "from": from_lbl,
            "to": to_lbl,
            "stations": line_station_ids,
            "paths": paths,
        })

    # 7. Gabungkan secara idempoten ke data/transit.json & js/data.js
    with open(TRANSIT_JSON, encoding="utf-8") as f:
        data = json.load(f)

    data["lines"] = [l for l in data.get("lines", []) if l.get("mode") != MODE_ID] + rt_lines
    data["stations"] = [s for s in data.get("stations", []) if s.get("mode") != MODE_ID] + list(
        station_objs.values()
    )

    with open(TRANSIT_JSON, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))

    with open(DATA_JS, "w", encoding="utf-8") as f:
        f.write("window.TRANSIT_DATA=")
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    print(f"OK: {len(rt_lines)} rute Royaltrans, {len(station_objs)} halte.")
    for l in rt_lines:
        print(f"  {l['id']:7s} | {l['from']} - {l['to']} | {len(l['stations'])} stops | {len(l['paths'])} paths")


if __name__ == "__main__":
    main()
