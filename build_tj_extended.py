# -*- coding: utf-8 -*-
"""
Integrasi rute TransJakarta tambahan dari GTFS resmi (gtfs_tj/):
  1. 17 BRT Lintas Koridor (mode "tj-lintas", id "tjx-<kode>") -> digabung ke data/transit.json & js/data.js
     dengan menyatukan simpul halte BRT ke simpul halte BRT yang sudah ada (tanpa marker ganda).
  2. 64 Non-BRT Reguler (mode "nonbrt", id "nbrt-<kode>") -> js/nonbrt.js (lazy-load ES module).
     Simpul halte BRT yang disinggahi merujuk langsung ke ID halte BRT yang sudah ada.
  3. 98 Mikrotrans (mode "mikrotrans", id "mikro-<kode>") -> js/mikrotrans.js (lazy-load ES module).

Jalankan:
  python -u build_tj_extended.py
"""
import csv
import json
import math
import os
import re
from collections import defaultdict

ROOT = os.path.dirname(os.path.abspath(__file__))
GTFS_DIR = os.path.join(ROOT, "gtfs_tj")
TRANSIT_JSON = os.path.join(ROOT, "data", "transit.json")
DATA_JS = os.path.join(ROOT, "js", "data.js")
NONBRT_JS = os.path.join(ROOT, "js", "nonbrt.js")
MIKRO_JS = os.path.join(ROOT, "js", "mikrotrans.js")

MAIN_BRT_CODES = {str(i) for i in range(1, 15)}


def norm(s):
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]", " ", (s or "").lower())).strip()


def clean_stop_name(raw_name):
    return " ".join((raw_name or "").strip().split())


def haversine_m(a, b):
    r = 6371000.0
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    dp = math.radians(b[0] - a[0])
    dl = math.radians(b[1] - a[1])
    x = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(x))


def simplify_path(pts, min_step_m=45.0):
    if len(pts) <= 2:
        return [[round(p[0], 5), round(p[1], 5)] for p in pts]
    out = [pts[0]]
    for pt in pts[1:-1]:
        if haversine_m(out[-1], pt) >= min_step_m:
            out.append(pt)
    if haversine_m(out[-1], pts[-1]) > 5.0:
        out.append(pts[-1])
    return [[round(p[0], 5), round(p[1], 5)] for p in out]


def route_sort_key(code):
    s = str(code or "").strip().upper()
    m_jak = re.match(r"^JAK\.?(\d+)([A-Z]*)$", s)
    if m_jak:
        return (2, int(m_jak.group(1)), m_jak.group(2), s)
    m_num = re.match(r"^(L?)(\d+)([A-Z]*)$", s)
    if m_num:
        return (0 if not m_num.group(1) else 1, int(m_num.group(2)), m_num.group(3), s)
    return (3, 9999, s, s)


def main():
    # 1. Muat data/transit.json dan kumpulkan halte BRT yang sudah ada
    with open(TRANSIT_JSON, encoding="utf-8") as f:
        transit = json.load(f)

    # Bersihkan data tj-lintas lama agar idempoten
    transit["lines"] = [l for l in transit.get("lines", []) if l.get("mode") != "tj-lintas"]
    for st in transit.get("stations", []):
        if st.get("lines"):
            st["lines"] = [lid for lid in st["lines"] if not lid.startswith("tjx-")]
        if st.get("modes"):
            st["modes"] = [m for m in st["modes"] if m != "tj-lintas"]

    existing_brt = []
    for st in transit.get("stations", []):
        is_active_brt = st.get("id") == "11619467644" or any(
            lid.startswith("tj-") and lid[3:] in MAIN_BRT_CODES for lid in (st.get("lines") or [])
        )
        if is_active_brt:
            existing_brt.append(st)

    existing_brt_by_id = {s["id"]: s for s in existing_brt}

    # 2. Baca routes.txt dan klasifikasikan 3 kategori
    lintas_routes = {}
    nbrt_routes = {}
    mikro_routes = {}
    with open(os.path.join(GTFS_DIR, "routes.txt"), encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            desc = (r.get("route_desc") or "").strip()
            sn = (r.get("route_short_name") or "").strip()
            rid = r["route_id"]
            meta = {
                "route_id": rid,
                "code": sn,
                "long_name": (r.get("route_long_name") or "").strip(),
                "color": (r.get("route_color") or "").strip().upper(),
            }
            if desc == "BRT" and sn not in MAIN_BRT_CODES:
                lintas_routes[rid] = meta
            elif desc == "Angkutan Umum Integrasi":
                nbrt_routes[rid] = meta
            elif desc == "Mikrotrans":
                mikro_routes[rid] = meta

    wanted_rids = set(lintas_routes) | set(nbrt_routes) | set(mikro_routes)

    # 3. Pilih trip representatif per arah (direction_id) untuk setiap rute
    trips_by_route = defaultdict(list)
    with open(os.path.join(GTFS_DIR, "trips.txt"), encoding="utf-8-sig") as f:
        for t in csv.DictReader(f):
            rid = t.get("route_id")
            if rid in wanted_rids:
                trips_by_route[rid].append(t)

    # Kumpulkan semua trip_id kandidat dulu agar stop_times.txt bisa dibaca sekali
    all_candidate_tids = {t["trip_id"] for tlist in trips_by_route.values() for t in tlist}

    # 4. Baca stop_times.txt untuk semua trip kandidat
    stops_by_trip = defaultdict(list)
    with open(os.path.join(GTFS_DIR, "stop_times.txt"), encoding="utf-8-sig") as f:
        for st in csv.DictReader(f):
            tid = st.get("trip_id")
            if tid in all_candidate_tids:
                stops_by_trip[tid].append((int(st["stop_sequence"]), st["stop_id"]))
    for tid in stops_by_trip:
        stops_by_trip[tid].sort(key=lambda x: x[0])

    # Pilih 1 trip terbaik per direction_id (0 dan 1); bila rute punya 2 arah,
    # utamakan trip satu arah (non-loop: stop awal != stop akhir & tanpa " dan ") dibanding trip loop gabungan.
    rep_trips_by_dir = defaultdict(list)
    wanted_shape_ids = set()
    for rid, tlist in trips_by_route.items():
        by_dir = defaultdict(list)
        for t in tlist:
            d = (t.get("direction_id") or "0").strip()
            by_dir[d].append(t)
        has_two_dirs = len(by_dir) >= 2

        for d in sorted(by_dir.keys()):
            cands = by_dir[d]

            def trip_rank(t):
                seq = stops_by_trip.get(t["trip_id"], [])
                if not seq:
                    return (-1, -1, -1, 0)
                has_shape = 1 if t.get("shape_id") else 0
                is_loop = seq[0][1] == seq[-1][1]
                hs = (t.get("trip_headsign") or "").lower()
                is_combined_hs = " dan " in hs
                prefer_oneway = 1 if (has_two_dirs and not is_loop and not is_combined_hs) else 0
                return (prefer_oneway, has_shape, 1 if not is_loop else 0, len(seq))

            chosen = max(cands, key=trip_rank)
            if not stops_by_trip.get(chosen["trip_id"]):
                continue
            rep_trips_by_dir[rid].append((d, chosen))
            if chosen.get("shape_id"):
                wanted_shape_ids.add(chosen["shape_id"])

    # 5. Baca stops.txt
    gtfs_stops = {}
    with open(os.path.join(GTFS_DIR, "stops.txt"), encoding="utf-8-sig") as f:
        for s in csv.DictReader(f):
            gtfs_stops[s["stop_id"]] = {
                "stop_id": s["stop_id"],
                "name": clean_stop_name(s.get("stop_name")),
                "lat": float(s["stop_lat"]),
                "lng": float(s["stop_lon"]),
                "parent_station": (s.get("parent_station") or "").strip(),
            }

    def resolve_parent_stop(sid):
        info = gtfs_stops.get(sid)
        if info and info["parent_station"] and info["parent_station"] in gtfs_stops:
            return info["parent_station"]
        return sid

    # 6. Baca shapes.txt untuk shape terpilih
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
        shapes_clean[sid] = simplify_path([(lat, lng) for _, lat, lng in pts], min_step_m=45.0)

    # Matcher GTFS stop -> halte BRT yang sudah ada di data/transit.json
    brt_match_cache = {}

    def match_existing_brt(gtfs_sid, allow_loose_h=False):
        psid = resolve_parent_stop(gtfs_sid)
        key = (psid, allow_loose_h)
        if key in brt_match_cache:
            return brt_match_cache[key]
        info = gtfs_stops.get(psid)
        if not info:
            brt_match_cache[key] = None
            return None
        is_h = psid.startswith("H")
        # Plang jalanan (B...) hanya disatukan bila diminta khusus (lintas koridor); Non-BRT/Mikrotrans hanya menyatukan H-stop (halte BRT fisik)
        if not is_h and not allow_loose_h:
            brt_match_cache[key] = None
            return None

        lat, lng = info["lat"], info["lng"]
        ns = norm(info["name"])
        best_id = None
        best_score = (999, 999999.0)
        for st in existing_brt:
            d = haversine_m((lat, lng), (st["lat"], st["lng"]))
            nt = norm(st["name"])
            if nt == ns and d < 600:
                sc = (0, d)
            elif nt and ns and (nt in ns or ns in nt) and d < 400:
                sc = (1, d)
            elif d < (180 if allow_loose_h else 120):
                sc = (2, d)
            else:
                continue
            if sc < best_score:
                best_score = sc
                best_id = st["id"]
        brt_match_cache[key] = best_id
        return best_id

    # 7. Bangun 17 BRT Lintas Koridor (mode "tj-lintas", tanpa membuat node baru)
    lintas_lines = []
    lintas_unmatched = []
    for meta in sorted(lintas_routes.values(), key=lambda m: route_sort_key(m["code"])):
        rid = meta["route_id"]
        code = meta["code"]
        line_id = f"tjx-{code}"
        dir_trips = rep_trips_by_dir.get(rid, [])
        trips = [t for _, t in dir_trips]
        if not trips:
            continue

        primary_trip = max(trips, key=lambda t: len(stops_by_trip.get(t["trip_id"], [])))
        seq_stops = stops_by_trip.get(primary_trip["trip_id"], [])
        line_station_ids = []
        seen = set()
        for _, sid in seq_stops:
            brt_id = match_existing_brt(sid, allow_loose_h=True)
            if not brt_id:
                lintas_unmatched.append((code, sid, gtfs_stops.get(sid, {}).get("name")))
                continue
            if brt_id not in seen:
                seen.add(brt_id)
                line_station_ids.append(brt_id)
            st_obj = existing_brt_by_id[brt_id]
            if line_id not in st_obj["lines"]:
                st_obj["lines"].append(line_id)

        paths = []
        for t in trips:
            if t.get("shape_id") in shapes_clean:
                p = shapes_clean[t["shape_id"]]
                if len(p) >= 2:
                    paths.append(p)
        if not paths and len(line_station_ids) >= 2:
            paths = [[[existing_brt_by_id[i]["lat"], existing_brt_by_id[i]["lng"]] for i in line_station_ids]]

        parts = [p.strip() for p in meta["long_name"].split(" - ", 1)]
        from_lbl = parts[0] if parts else ""
        to_lbl = parts[1] if len(parts) > 1 else ""

        lintas_lines.append({
            "id": line_id,
            "mode": "tj-lintas",
            "ref": code,
            "displayName": f"Lintas Koridor {code}",
            "from": from_lbl,
            "to": to_lbl,
            "stations": line_station_ids,
            "paths": paths,
        })

    # Simpan data/transit.json dan js/data.js (core bundle + 17 Lintas Koridor)
    transit["lines"] = transit["lines"] + lintas_lines
    with open(TRANSIT_JSON, "w", encoding="utf-8") as f:
        json.dump(transit, f, ensure_ascii=False, separators=(",", ":"))
    with open(DATA_JS, "w", encoding="utf-8") as f:
        f.write("window.TRANSIT_DATA=")
        json.dump(transit, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    # 8. Helper untuk bangun lazy-load bundle Non-BRT Reguler & Mikrotrans
    def build_lazy_bundle(routes_dict, mode_id, id_prefix, stop_prefix, display_prefix):
        plang_objs = {}
        out_lines = []
        brt_shared_count = 0

        def get_stop_id(gtfs_sid, line_id):
            nonlocal brt_shared_count
            brt_id = match_existing_brt(gtfs_sid, allow_loose_h=False)
            if brt_id:
                brt_shared_count += 1
                return brt_id
            psid = resolve_parent_stop(gtfs_sid)
            info = gtfs_stops.get(psid)
            if not info or not info["name"]:
                return None
            sid = f"{stop_prefix}-{psid}"
            if sid not in plang_objs:
                plang_objs[sid] = {
                    "id": sid,
                    "name": info["name"],
                    "lat": round(info["lat"], 5),
                    "lng": round(info["lng"], 5),
                    "mode": mode_id,
                    "modes": [mode_id],
                    "lines": [line_id],
                    "isPlang": True,
                }
            elif line_id not in plang_objs[sid]["lines"]:
                plang_objs[sid]["lines"].append(line_id)
            return sid

        for meta in sorted(routes_dict.values(), key=lambda m: route_sort_key(m["code"])):
            rid = meta["route_id"]
            code = meta["code"]
            line_id = f"{id_prefix}-{code}"
            dir_trips = rep_trips_by_dir.get(rid, [])
            if not dir_trips:
                continue

            directions = []
            paths = []
            all_station_ids = []
            seen_all = set()

            for dir_id, trip in dir_trips:
                seq_stops = stops_by_trip.get(trip["trip_id"], [])
                dir_station_ids = []
                for _, gsid in seq_stops:
                    our_id = get_stop_id(gsid, line_id)
                    if not our_id:
                        continue
                    # Hindari duplikasi berurutan; pertahankan urutan perjalanan satu arah
                    if not dir_station_ids or dir_station_ids[-1] != our_id:
                        dir_station_ids.append(our_id)
                    if our_id not in seen_all:
                        seen_all.add(our_id)
                        all_station_ids.append(our_id)

                if not dir_station_ids:
                    continue

                path_idx = len(paths)
                sh_id = trip.get("shape_id")
                if sh_id and sh_id in shapes_clean and len(shapes_clean[sh_id]) >= 2:
                    paths.append(shapes_clean[sh_id])
                else:
                    pts = []
                    for sid in dir_station_ids:
                        obj = plang_objs.get(sid) or existing_brt_by_id.get(sid)
                        if obj:
                            pts.append([obj["lat"], obj["lng"]])
                    if len(pts) >= 2:
                        paths.append(pts)
                    else:
                        path_idx = -1

                raw_hs = clean_stop_name(trip.get("trip_headsign"))
                last_obj = plang_objs.get(dir_station_ids[-1]) or existing_brt_by_id.get(dir_station_ids[-1])
                fallback_dest = last_obj["name"] if last_obj else ""
                dest_name = raw_hs or fallback_dest
                label = dest_name if dest_name.lower().startswith("arah ") else f"Arah {dest_name}" if dest_name else f"Arah {int(dir_id) + 1}"

                directions.append({
                    "id": dir_id,
                    "headsign": dest_name,
                    "label": label,
                    "stations": dir_station_ids,
                    "pathIdx": path_idx,
                })

            if not directions:
                continue

            parts = [p.strip() for p in meta["long_name"].split(" - ", 1)]
            from_lbl = parts[0] if parts else ""
            to_lbl = parts[1] if len(parts) > 1 else ""

            out_lines.append({
                "id": line_id,
                "mode": mode_id,
                "ref": code,
                "displayName": f"{display_prefix} {code}" if display_prefix else code,
                "from": from_lbl,
                "to": to_lbl,
                "stations": all_station_ids,
                "directions": directions,
                "paths": paths,
            })

        return {"mode": mode_id, "lines": out_lines, "stations": list(plang_objs.values())}, brt_shared_count

    nbrt_bundle, nbrt_brt_hits = build_lazy_bundle(
        nbrt_routes, "nonbrt", "nbrt", "nbrt", ""
    )
    mikro_bundle, mikro_brt_hits = build_lazy_bundle(
        mikro_routes, "mikrotrans", "mikro", "mikro", ""
    )

    with open(NONBRT_JS, "w", encoding="utf-8") as f:
        f.write("export default ")
        json.dump(nbrt_bundle, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    with open(MIKRO_JS, "w", encoding="utf-8") as f:
        f.write("export default ")
        json.dump(mikro_bundle, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    print(f"OK Lintas Koridor: {len(lintas_lines)} rute (unmatched stops: {len(lintas_unmatched)})")
    if lintas_unmatched:
        print("  unmatched:", lintas_unmatched[:10])
    print(
        f"OK Non-BRT Reguler: {len(nbrt_bundle['lines'])} rute, {len(nbrt_bundle['stations'])} plang, "
        f"{nbrt_brt_hits} singgah halte BRT -> js/nonbrt.js ({os.path.getsize(NONBRT_JS)//1024} KB)"
    )
    print(
        f"OK Mikrotrans: {len(mikro_bundle['lines'])} rute, {len(mikro_bundle['stations'])} plang, "
        f"{mikro_brt_hits} singgah halte BRT -> js/mikrotrans.js ({os.path.getsize(MIKRO_JS)//1024} KB)"
    )
    print(f"Core js/data.js: {os.path.getsize(DATA_JS)//1024} KB")


if __name__ == "__main__":
    main()
