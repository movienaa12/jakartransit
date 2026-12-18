# -*- coding: utf-8 -*-
"""
Menempelkan (map-match) polyline rute bus berbasis GTFS ke badan jalan OpenStreetMap
menggunakan Valhalla trace_route (costing='bus', shape_match='map_snap') dengan
penjaga anti-detour ketat & fallback per-potongan, lalu membersihkan ulang sudut tajam.

Target:
  - data/transit.json & js/data.js (mode: tjb, royaltrans, tj-lintas)
  - js/nonbrt.js (mode: nonbrt)
  - js/mikrotrans.js (mode: mikrotrans)

Jalankan:
  python -u snap_routes_osm.py
"""
import concurrent.futures
import json
import os
import subprocess
import sys
import time

from path_geometry import clean_bus_path, haversine_m, perp_dist_m, turn_angle_deg, write_production_data_js

ROOT = os.path.dirname(os.path.abspath(__file__))
TRANSIT_JSON = os.path.join(ROOT, "data", "transit.json")
DATA_JS = os.path.join(ROOT, "js", "data.js")
NONBRT_JS = os.path.join(ROOT, "js", "nonbrt.js")
MIKRO_JS = os.path.join(ROOT, "js", "mikrotrans.js")

VALHALLA_URL = "https://valhalla1.openstreetmap.de/trace_route"
VALHALLA_ROUTE_URL = "https://valhalla1.openstreetmap.de/route"
SNAP_MODES = {"tjb", "royaltrans", "tj-lintas", "nonbrt", "mikrotrans"}

# Koreksi segmen rute ketika shape GTFS asli melompat ke jalan paralel/permukiman.
# Tiap entri memakai Valhalla /route berbasis waypoint jalan OSM lalu disambung ke polyline asal.
ROUTE_SEGMENT_OVERRIDES = {
    ("mikro-JAK.41", 1): [
        {
            "costing": "auto",
            "fillet_angle_deg": 78.0,
            "locations": [
                {"lat": -6.211275, "lon": 106.878739, "type": "break"},   # Simpang Jln. Pisangan Lama III
                {"lat": -6.213529, "lon": 106.878850, "type": "through"}, # Simpang Pisangan Lama III Selatan
                {"lat": -6.214699, "lon": 106.874779, "type": "through"}, # Jl. Pisangan Lama Raya -> Jl. Pisangan Lama Barat
                {"lat": -6.213000, "lon": 106.874580, "type": "through"}, # Jl. Pisangan Lama Barat
                {"lat": -6.211283, "lon": 106.874457, "type": "break"},   # SDN Pisangan Timur 05/07 / Simpang Ps. Enjo
                {"lat": -6.211287, "lon": 106.874327, "type": "through"}, # Putar balik Simpang Ps. Enjo -> Jl. Ahmad Yani
                {"lat": -6.213500, "lon": 106.874350, "type": "through"}, # Jl. Jenderal Ahmad Yani arah selatan
                {"lat": -6.216950, "lon": 106.874800, "type": "through"}, # Lengkungan Flyover Jatinegara
                {"lat": -6.215301, "lon": 106.873560, "type": "through"}, # Flyover Jatinegara 1 (Jl. Bekasi Barat Raya)
                {"lat": -6.215341, "lon": 106.871253, "type": "break"},   # Jl. Bekasi Barat Raya -> Jln. Bekasi Timur I Jatinegara
            ],
        }
    ],
}


def decode_polyline6(encoded):
    pts = []
    idx = lat = lng = 0
    n = len(encoded)
    while idx < n:
        for is_lng in (False, True):
            shift = result = 0
            while True:
                b = ord(encoded[idx]) - 63
                idx += 1
                result |= (b & 0x1F) << shift
                shift += 5
                if b < 0x20:
                    break
            d = ~(result >> 1) if (result & 1) else (result >> 1)
            if is_lng:
                lng += d
            else:
                lat += d
        pts.append((lat / 1e6, lng / 1e6))
    return pts


def path_len_m(pts):
    return sum(haversine_m(pts[i - 1], pts[i]) for i in range(1, len(pts)))


def prepare_trace(pts, min_straight_m=45.0, max_seg_m=180.0):
    """Siapkan trace rapat untuk Valhalla: jaga semua belokan & sisipkan titik tengah ruas panjang."""
    if len(pts) <= 2:
        return list(pts)
    # 1. Pertahankan titik belokan (>= 18°) dan sampel tiap >= min_straight_m pada ruas lurus
    kept = [pts[0]]
    acc = 0.0
    for i in range(1, len(pts) - 1):
        d = haversine_m(pts[i - 1], pts[i])
        ang = turn_angle_deg(pts[i - 1], pts[i], pts[i + 1])
        if ang >= 18.0 or acc + d >= min_straight_m:
            kept.append(pts[i])
            acc = 0.0
        else:
            acc += d
    if haversine_m(kept[-1], pts[-1]) > 3.0:
        kept.append(pts[-1])

    # 2. Pecah segmen lurus > max_seg_m agar Valhalla tetap terkunci di jalur tol/arteri yang sama
    out = [kept[0]]
    for i in range(1, len(kept)):
        a, b = kept[i - 1], kept[i]
        d = haversine_m(a, b)
        if d > max_seg_m:
            steps = int(d // max_seg_m) + 1
            for s in range(1, steps):
                t = s / steps
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        out.append(b)
    return out


def query_valhalla(trace, costing="bus", retries=3, errors=None):
    body = json.dumps(
        {
            "shape": [{"lat": round(lat, 6), "lon": round(lng, 6)} for lat, lng in trace],
            "costing": costing,
            "shape_match": "map_snap",
            "trace_options": {
                "search_radius": 50,
                "gps_accuracy": 25,
                "breakage_distance": 350,
            },
        },
        separators=(",", ":"),
    )
    for attempt in range(retries):
        try:
            proc = subprocess.run(
                [
                    "curl.exe",
                    "-s",
                    "-m",
                    "35",
                    "-X",
                    "POST",
                    "-H",
                    "Content-Type: application/json",
                    "--data-binary",
                    "@-",
                    VALHALLA_URL,
                ],
                input=body,
                capture_output=True,
                text=True,
                check=False,
            )
            if proc.returncode == 0 and proc.stdout.strip().startswith("{"):
                j = json.loads(proc.stdout)
                if "trip" in j and j["trip"].get("legs"):
                    matched = []
                    for leg in j["trip"]["legs"]:
                        seg = decode_polyline6(leg["shape"])
                        if matched and seg and haversine_m(matched[-1], seg[0]) < 2.0:
                            matched.extend(seg[1:])
                        else:
                            matched.extend(seg)
                    return matched if len(matched) >= 2 else None
                # HTTP 400 / No match: jangan retry untuk error permanen selain rate limit
                err_code = j.get("status_code")
                if err_code and err_code < 500 and err_code != 429:
                    return None
        except Exception as exc:
            if errors is not None:
                errors.append(f"{type(exc).__name__}: {exc}")
        time.sleep(0.8 * (attempt + 1))
    return None


def query_valhalla_route(locations, costing="auto", retries=3, errors=None):
    body = json.dumps({"locations": locations, "costing": costing}, separators=(",", ":"))
    for attempt in range(retries):
        try:
            proc = subprocess.run(
                [
                    "curl.exe",
                    "-s",
                    "-m",
                    "35",
                    "-X",
                    "POST",
                    "-H",
                    "Content-Type: application/json",
                    "--data-binary",
                    "@-",
                    VALHALLA_ROUTE_URL,
                ],
                input=body,
                capture_output=True,
                text=True,
                check=False,
            )
            if proc.returncode == 0 and proc.stdout.strip().startswith("{"):
                j = json.loads(proc.stdout)
                if "trip" in j and j["trip"].get("legs"):
                    matched = []
                    for leg in j["trip"]["legs"]:
                        seg = decode_polyline6(leg["shape"])
                        if matched and seg and haversine_m(matched[-1], seg[0]) < 2.0:
                            matched.extend(seg[1:])
                        else:
                            matched.extend(seg)
                    return matched if len(matched) >= 2 else None
                err_code = j.get("status_code")
                if err_code and err_code < 500 and err_code != 429:
                    return None
        except Exception as exc:
            if errors is not None:
                errors.append(f"{type(exc).__name__}: {exc}")
        time.sleep(0.8 * (attempt + 1))
    return None


def apply_route_segment_overrides(line_id, path_idx, pts, errors=None):
    overrides = ROUTE_SEGMENT_OVERRIDES.get((line_id, path_idx))
    if not overrides or len(pts) < 2:
        return pts, False
    out = [tuple(p) for p in pts]
    applied = False
    for ov in overrides:
        seg = query_valhalla_route(ov["locations"], costing=ov.get("costing", "auto"), errors=errors)
        if not seg or len(seg) < 2:
            continue
        start_pt, end_pt = seg[0], seg[-1]
        s_idx = min(range(len(out)), key=lambda i: haversine_m(out[i], start_pt))
        e_idx = min(
            range(s_idx + 1, len(out)),
            key=lambda i: haversine_m(out[i], end_pt),
            default=len(out) - 1,
        )
        # Sisakan titik prefix sebelum start_pt dan suffix setelah end_pt agar sambungan halus tanpa sudut patah.
        prefix = [p for p in out[:s_idx] if haversine_m(p, start_pt) > 5.0]
        suffix = [p for p in out[e_idx + 1 :] if haversine_m(p, end_pt) > 5.0]
        smooth_seg = clean_bus_path(
            seg,
            eps_m=1.5,
            angle_deg=ov.get("fillet_angle_deg", 78.0),
            precision=6,
        )
        out = prefix + [tuple(p) for p in smooth_seg] + suffix
        applied = True
    if not applied:
        return pts, False
    return [[round(p[0], 6), round(p[1], 6)] for p in out], True


def max_deviation_m(sample_pts, ref_pts):
    """Jarak deviasi maksimum (meter) dari sample_pts ke polyline ref_pts."""
    if not sample_pts or len(ref_pts) < 2:
        return 99999.0
    # Filter bbox kasar per segmen agar O(N*M) tetap cepat (< 3ms untuk 300 titik)
    segs = [
        (
            ref_pts[i - 1],
            ref_pts[i],
            min(ref_pts[i - 1][0], ref_pts[i][0]) - 0.0012,
            max(ref_pts[i - 1][0], ref_pts[i][0]) + 0.0012,
            min(ref_pts[i - 1][1], ref_pts[i][1]) - 0.0012,
            max(ref_pts[i - 1][1], ref_pts[i][1]) + 0.0012,
        )
        for i in range(1, len(ref_pts))
    ]
    mx = 0.0
    for p in sample_pts:
        plat, plng = p[0], p[1]
        best = 99999.0
        for a, b, la0, la1, lo0, lo1 in segs:
            if plat < la0 or plat > la1 or plng < lo0 or plng > lo1:
                continue
            d = perp_dist_m(p, a, b)
            if d < best:
                best = d
                if best < 3.0:
                    break
        if best == 99999.0:
            for a, b, *_ in segs:
                d = perp_dist_m(p, a, b)
                if d < best:
                    best = d
        if best > mx:
            mx = best
    return mx


def is_valid_match(orig, matched, max_dev_m=55.0, max_end_m=65.0):
    if not matched or len(matched) < 2:
        return False
    end_d = max(haversine_m(orig[0], matched[0]), haversine_m(orig[-1], matched[-1]))
    if end_d > max_end_m:
        return False
    l_orig = path_len_m(orig)
    l_new = path_len_m(matched)
    if l_orig < 20.0:
        return False
    ratio = l_new / l_orig
    if not (0.88 <= ratio <= 1.15):
        return False
    step_m = max(1, len(matched) // 180)
    step_o = max(1, len(orig) // 180)
    if max_deviation_m(matched[::step_m], orig) > max_dev_m:
        return False
    if max_deviation_m(orig[::step_o], matched) > max_dev_m + 10.0:
        return False
    return True


def snap_single_path(orig, costing="bus"):
    """Tempelkan satu polyline ke jalan OSM; fallback ke potongan lokal bila ada ruas busway/gang buntu."""
    errors = []
    if len(orig) < 3 or path_len_m(orig) < 80.0:
        return orig, "skip", errors

    trace = prepare_trace(orig)
    # 1. Coba langsung seluruh lintasan jika <= 600 titik trace
    if len(trace) <= 600:
        matched = query_valhalla(trace, costing=costing, errors=errors)
        if is_valid_match(orig, matched):
            cleaned = clean_bus_path(matched, eps_m=1.5, angle_deg=115.0, precision=6)
            return cleaned, "full", errors

    # 2. Fallback: pecah per potongan ~30 titik asal (tumpang tindih 1 titik) agar ruas bermasalah terisolasi
    chunk_size = 30
    merged = []
    snapped_chunks = 0
    total_chunks = 0
    i = 0
    n = len(orig)
    while i < n - 1:
        end = min(n, i + chunk_size)
        if n - end < 6:
            end = n
        sub = orig[i:end]
        total_chunks += 1
        sub_trace = prepare_trace(sub, min_straight_m=35.0, max_seg_m=150.0)
        sub_m = query_valhalla(sub_trace, costing=costing, errors=errors)
        if is_valid_match(sub, sub_m, max_dev_m=45.0, max_end_m=45.0):
            piece = sub_m
            snapped_chunks += 1
        else:
            piece = sub
        if merged and piece:
            if haversine_m(merged[-1], piece[0]) < 3.0:
                merged.extend(piece[1:])
            else:
                merged.extend(piece)
        else:
            merged.extend(piece)
        if end == n:
            break
        i = end - 1

    if snapped_chunks == 0:
        return orig, "orig", errors
    cleaned = clean_bus_path(merged, eps_m=1.5, angle_deg=115.0, precision=6)
    return cleaned, f"chunk({snapped_chunks}/{total_chunks})", errors


def load_js_bundle(path):
    with open(path, encoding="utf-8") as f:
        txt = f.read()
    i = txt.index("{")
    j = txt.rindex("}") + 1
    return txt[:i], json.loads(txt[i:j]), txt[j:]


def save_js_bundle(path, prefix, obj, suffix):
    with open(path, "w", encoding="utf-8") as f:
        f.write(prefix)
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        f.write(suffix)


def main():
    args = sys.argv[1:]
    only_modes = {a for a in args if a in SNAP_MODES} or set(SNAP_MODES)
    only_line_ids = {a for a in args if a not in SNAP_MODES}

    with open(TRANSIT_JSON, encoding="utf-8") as f:
        transit = json.load(f)
    nb_pre, nonbrt, nb_suf = load_js_bundle(NONBRT_JS)
    mk_pre, mikro, mk_suf = load_js_bundle(MIKRO_JS)

    # Kumpulkan semua job (bundle, line_id, mode, path_idx, pts)
    jobs = []
    for l in transit.get("lines", []):
        if l.get("mode") in only_modes and (not only_line_ids or l.get("id") in only_line_ids):
            for pi, p in enumerate(l.get("paths", [])):
                jobs.append(("transit", l, pi, p))
    if "nonbrt" in only_modes:
        for l in nonbrt.get("lines", []):
            if not only_line_ids or l.get("id") in only_line_ids:
                for pi, p in enumerate(l.get("paths", [])):
                    jobs.append(("nonbrt", l, pi, p))
    if "mikrotrans" in only_modes:
        for l in mikro.get("lines", []):
            if not only_line_ids or l.get("id") in only_line_ids:
                for pi, p in enumerate(l.get("paths", [])):
                    jobs.append(("mikrotrans", l, pi, p))

    print(f"Menempelkan {len(jobs)} polyline ke jalan OSM via Valhalla (modes={sorted(only_modes)})...")
    t0 = time.time()
    stats = {"full": 0, "chunk": 0, "orig": 0, "skip": 0, "errors": 0}
    route_errors = []

    def run_job(job):
        bname, line, pi, pts = job
        # Mikrotrans sering masuk jalan kecil/pemukiman -> costing 'auto' lebih toleran daripada 'bus'
        costing = "auto" if line.get("mode") == "mikrotrans" else "bus"
        new_pts, status, errs = snap_single_path(pts, costing=costing)
        overridden_pts, did_override = apply_route_segment_overrides(line.get("id"), pi, new_pts, errors=errs)
        if did_override:
            new_pts = overridden_pts
        return bname, line, pi, new_pts, status, errs

    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        for bname, line, pi, new_pts, status, errs in ex.map(run_job, jobs):
            line["paths"][pi] = new_pts
            key = "chunk" if status.startswith("chunk") else status
            stats[key] = stats.get(key, 0) + 1
            if errs:
                stats["errors"] += len(errs)
                route_errors.append((line.get("id"), pi, len(errs), errs[-1]))
                print(
                    f"  [WARN] {line.get('id')} path[{pi}]: {len(errs)} kegagalan Valhalla ({errs[-1]})",
                    flush=True,
                )
            done += 1
            if done % 40 == 0 or done == len(jobs):
                print(
                    f"  [{done:3d}/{len(jobs)}] {time.time() - t0:5.1f}s | "
                    f"full={stats['full']} chunk={stats['chunk']} orig={stats['orig']}",
                    flush=True,
                )

    # Simpan kembali seluruh file yang terdampak
    if only_modes & {"tjb", "royaltrans", "tj-lintas"}:
        with open(TRANSIT_JSON, "w", encoding="utf-8") as f:
            json.dump(transit, f, ensure_ascii=False, separators=(",", ":"))
        write_production_data_js(transit, DATA_JS)
    if "nonbrt" in only_modes:
        save_js_bundle(NONBRT_JS, nb_pre, nonbrt, nb_suf)
    if "mikrotrans" in only_modes:
        save_js_bundle(MIKRO_JS, mk_pre, mikro, mk_suf)

    print(
        f"SELESAI dalam {time.time() - t0:.1f}s: full={stats['full']}, chunk={stats['chunk']}, "
        f"orig={stats['orig']}, skip={stats['skip']}, errors={stats['errors']} ({len(route_errors)} jalur terdampak)"
    )


if __name__ == "__main__":
    main()
