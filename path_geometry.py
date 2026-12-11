# -*- coding: utf-8 -*-
"""
Utilitas bersama untuk membersihkan lonjakan balik (backtrack/spike) dan
belokan menukik tajam pada polyline rute transit tanpa merusak tikungan nyata.

Jalankan langsung (`python -u path_geometry.py`) untuk membersihkan rute TJ
dan spike backtrack rel yang sudah tersimpan di data/transit.json & js/data.js.
"""
import json
import math
import os

ROOT = os.path.dirname(os.path.abspath(__file__))
TRANSIT_JSON = os.path.join(ROOT, "data", "transit.json")
DATA_JS = os.path.join(ROOT, "js", "data.js")

PROD_ALLOWED_MODES = {
    "mrt",
    "krl",
    "lrt",
    "lrt-jabodebek",
    "lrt-jakarta",
    "kalayang",
    "tj",
    "tj-lintas",
    "nonbrt",
    "mikrotrans",
    "tjb",
    "royaltrans",
}
PROD_ACTIVE_MRT_LINES = {"mrt-M"}
PROD_ACTIVE_TJ_LINES = {f"tj-{i}" for i in range(1, 15)}
PROD_TJ_STATION_EXTRA_LINES = {"11619467644": ["tj-9"]}


def filter_production_transit(data):
    """Saring jalur & simpul nonaktif (mis. BSD Link, MRT TB, koridor TJ duplikat) sebelum menulis js/data.js."""
    kept_lines = []
    for line in data.get("lines", []):
        mode = line.get("mode")
        if mode not in PROD_ALLOWED_MODES:
            continue
        if mode == "mrt" and line.get("id") not in PROD_ACTIVE_MRT_LINES:
            continue
        if mode == "tj" and line.get("id") not in PROD_ACTIVE_TJ_LINES:
            continue
        kept_lines.append(line)

    valid_line_ids = {l["id"] for l in kept_lines}
    kept_stations = []
    for st in data.get("stations", []):
        raw_lines = st.get("lines") or []
        extra = PROD_TJ_STATION_EXTRA_LINES.get(st.get("id"), [])
        cand_lines = list(dict.fromkeys(list(raw_lines) + extra))
        valid_lines = [lid for lid in cand_lines if lid in valid_line_ids]
        if not valid_lines:
            continue
        st_copy = dict(st)
        st_copy["lines"] = [lid for lid in raw_lines if lid in valid_line_ids]
        if st_copy.get("modes"):
            st_copy["modes"] = [m for m in st_copy["modes"] if m in PROD_ALLOWED_MODES]
        kept_stations.append(st_copy)

    valid_station_ids = {s["id"] for s in kept_stations}
    out_lines = [
        dict(l, stations=[sid for sid in (l.get("stations") or []) if sid in valid_station_ids])
        for l in kept_lines
    ]
    out = dict(data)
    out["lines"] = out_lines
    out["stations"] = kept_stations
    return out


def write_production_data_js(data, path=DATA_JS):
    prod = filter_production_transit(data)
    with open(path, "w", encoding="utf-8") as f:
        f.write("window.TRANSIT_DATA=")
        json.dump(prod, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")
    return prod


def haversine_m(a, b):
    r = 6371000.0
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    dp = math.radians(b[0] - a[0])
    dl = math.radians(b[1] - a[1])
    x = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(min(1.0, x)))


def turn_angle_deg(a, b, c):
    coslat = math.cos(math.radians(b[0]))
    v1 = ((b[1] - a[1]) * coslat, b[0] - a[0])
    v2 = ((c[1] - b[1]) * coslat, c[0] - b[0])
    n1, n2 = math.hypot(*v1), math.hypot(*v2)
    if n1 == 0.0 or n2 == 0.0:
        return 0.0
    dot = max(-1.0, min(1.0, (v1[0] * v2[0] + v1[1] * v2[1]) / (n1 * n2)))
    return math.degrees(math.acos(dot))


def perp_dist_m(pt, a, b):
    coslat = math.cos(math.radians(0.5 * (a[0] + b[0])))
    ax, ay = a[1] * coslat * 111320.0, a[0] * 111320.0
    bx, by = b[1] * coslat * 111320.0, b[0] * 111320.0
    px, py = pt[1] * coslat * 111320.0, pt[0] * 111320.0
    dx, dy = bx - ax, by - ay
    l2 = dx * dx + dy * dy
    if l2 == 0.0:
        return math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / l2))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def _dedup_consecutive(pts, min_m=1.5):
    if len(pts) <= 2:
        return list(pts)
    out = [pts[0]]
    for pt in pts[1:]:
        if haversine_m(out[-1], pt) >= min_m:
            out.append(pt)
    if len(out) >= 2 and haversine_m(out[-1], pts[-1]) > 0.5:
        out[-1] = pts[-1]
    return out


def strip_backtracks(pts, max_loop_dist=3.0):
    """Hapus spike balik 180° dan spur palindromik buntu (A->B->C->B->A)."""
    out = _dedup_consecutive(pts, 1.5)
    for _ in range(25):
        if len(out) < 3:
            break
        changed = False
        nxt = [out[0]]
        i = 1
        while i < len(out) - 1:
            a, b, c = nxt[-1], out[i], out[i + 1]
            ang = turn_angle_deg(a, b, c)
            d1 = haversine_m(a, b)
            d2 = haversine_m(b, c)
            d13 = haversine_m(a, c)
            is_spike = False
            if ang >= 150.0:
                if d13 <= max_loop_dist and max(d1, d2) <= 100.0:
                    is_spike = True
                elif min(d1, d2) <= 35.0 and (
                    perp_dist_m(b, a, c) <= 4.0
                    or (ang >= 165.0 and min(perp_dist_m(a, b, c), perp_dist_m(c, a, b)) <= 2.5)
                ):
                    is_spike = True
                elif i == 1 and d13 <= 6.0 and perp_dist_m(a, b, c) <= 3.0 and max(d1, d2) <= 60.0:
                    is_spike = True
            elif ang >= 115.0 and min(d1, d2) <= 3.5:
                is_spike = True
            if is_spike:
                changed = True
                i += 1
                continue
            nxt.append(b)
            i += 1
        nxt.append(out[-1])
        out = _dedup_consecutive(nxt, 1.5)
        if not changed:
            break
    return out


def rdp_simplify(pts, eps_m=2.0, max_seg_m=None):
    """Ramer-Douglas-Peucker berbasis jarak tegak lurus (meter): jaga kurva, ringkas ruas lurus."""
    if eps_m <= 0.0 or len(pts) <= 2:
        return list(pts)
    stack = [(0, len(pts) - 1)]
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    while stack:
        lo, hi = stack.pop()
        if hi <= lo + 1:
            continue
        max_d = -1.0
        idx = -1
        a, b = pts[lo], pts[hi]
        for i in range(lo + 1, hi):
            d = perp_dist_m(pts[i], a, b)
            if d > max_d:
                max_d = d
                idx = i
        if max_d > eps_m and idx != -1:
            keep[idx] = True
            stack.append((lo, idx))
            stack.append((idx, hi))
        elif max_seg_m and haversine_m(a, b) > max_seg_m:
            mid = (lo + hi) // 2
            keep[mid] = True
            stack.append((lo, mid))
            stack.append((mid, hi))
    return [pts[i] for i in range(len(pts)) if keep[i]]


def fillet_sharp_turns(pts, angle_deg=115.0, max_radius_m=14.0, steps=4):
    """Haluskan sudut tunggal yang masih menukik tajam dengan kurva halus di dalam amplop jalan."""
    if len(pts) < 3:
        return list(pts)
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        a, b, c = out[-1], pts[i], pts[i + 1]
        ang = turn_angle_deg(a, b, c)
        if ang < angle_deg:
            out.append(b)
            continue
        d1 = haversine_m(a, b)
        d2 = haversine_m(b, c)
        if d1 < 1.0 or d2 < 1.0:
            out.append(b)
            continue
        r = min(max_radius_m, d1 * 0.4, d2 * 0.4)
        t1, t2 = r / d1, r / d2
        p1 = (b[0] + (a[0] - b[0]) * t1, b[1] + (a[1] - b[1]) * t1)
        p2 = (b[0] + (c[0] - b[0]) * t2, b[1] + (c[1] - b[1]) * t2)
        if ang >= 150.0:
            # Untuk putaran balik (hairpin) sempit, pakai busur setengah elips antara p1 dan p2
            # agar ujung kurva tetap membulat (tiap segmen ~45°) meski kedua jalur sangat berdekatan.
            coslat = math.cos(math.radians(b[0]))
            m_lat, m_lng = 0.5 * (p1[0] + p2[0]), 0.5 * (p1[1] + p2[1])
            fx, fy = (b[1] - m_lng) * coslat * 111320.0, (b[0] - m_lat) * 111320.0
            fn = math.hypot(fx, fy)
            if fn > 0.1:
                fx, fy = fx / fn, fy / fn
                sx, sy = (p2[1] - p1[1]) * coslat * 111320.0, (p2[0] - p1[0]) * 111320.0
                sn = math.hypot(sx, sy)
                if sn > 0.1:
                    sx, sy = sx / sn, sy / sn
                else:
                    sx, sy = -fy, fx
                r_side = max(sn * 0.5, 2.0)
                r_fwd = min(fn, max(r_side * 1.1, 2.5))
                n_steps = 4
                for s in range(n_steps + 1):
                    th = math.pi * s / n_steps
                    ox = -math.cos(th) * r_side * sx + math.sin(th) * r_fwd * fx
                    oy = -math.cos(th) * r_side * sy + math.sin(th) * r_fwd * fy
                    pt = (m_lat + oy / 111320.0, m_lng + ox / (111320.0 * coslat))
                    if haversine_m(out[-1], pt) >= 0.4:
                        out.append(pt)
                continue
        for s in range(steps + 1):
            t = s / steps
            mt = 1.0 - t
            pt = (
                mt * mt * p1[0] + 2 * mt * t * b[0] + t * t * p2[0],
                mt * mt * p1[1] + 2 * mt * t * b[1] + t * t * p2[1],
            )
            if haversine_m(out[-1], pt) >= 0.5:
                out.append(pt)
    out.append(pts[-1])
    return out


def clean_bus_path(pts, eps_m=2.0, angle_deg=115.0, precision=6, max_seg_m=None):
    if len(pts) <= 2:
        return [[round(p[0], precision), round(p[1], precision)] for p in pts]
    out = strip_backtracks(pts)
    if eps_m > 0.0:
        out = rdp_simplify(out, eps_m=eps_m, max_seg_m=max_seg_m)
        out = strip_backtracks(out)
    out = fillet_sharp_turns(out, angle_deg=angle_deg)
    rounded = [[round(p[0], precision), round(p[1], precision)] for p in out]
    # Buang titik duplikat persis akibat pembulatan koordinat.
    dedup = [rounded[0]]
    for pt in rounded[1:]:
        if pt != dedup[-1]:
            dedup.append(pt)
    return dedup


def clean_rail_backtracks(pts, precision=5):
    """Hapus hanya glitch balik pada jalur rel tanpa mengubah terminus rel ganda."""
    if len(pts) < 3:
        return list(pts)
    out = list(pts)
    for _ in range(10):
        changed = False
        nxt = [out[0]]
        i = 1
        while i < len(out) - 1:
            a, b, c = nxt[-1], out[i], out[i + 1]
            ang = turn_angle_deg(a, b, c)
            d1 = haversine_m(a, b)
            d2 = haversine_m(b, c)
            d13 = haversine_m(a, c)
            # Glitch 1: lonjakan exact balik ke titik sebelumnya (d13 <= 2m)
            # Glitch 2: spur buntu di awal potongan track (a berada tepat pada segmen b->c, <= 2m)
            is_start_spur = i == 1 and max(d1, d2) <= 60.0 and perp_dist_m(a, b, c) <= 2.0
            if ang >= 170.0 and ((d13 <= 2.0 and max(d1, d2) <= 80.0) or is_start_spur):
                changed = True
                i += 1
                continue
            nxt.append(b)
            i += 1
        nxt.append(out[-1])
        out = _dedup_consecutive(nxt, 1.0)
        if not changed:
            break
    # Potong ekor balik pendek (< 80m, maks 3 titik) di ujung potongan rel (mis. krl-C p1)
    for tail in range(1, min(4, len(out) - 2)):
        idx = len(out) - 1 - tail
        a, b, c = out[idx - 1], out[idx], out[idx + 1]
        if turn_angle_deg(a, b, c) >= 170.0 and haversine_m(b, out[-1]) <= 80.0 and perp_dist_m(out[-1], out[idx - 2], b) <= 3.0:
            out = out[: idx + 1]
            break
    return [[round(p[0], precision), round(p[1], precision)] for p in out]


def main():
    with open(TRANSIT_JSON, encoding="utf-8") as f:
        data = json.load(f)

    tj_fixed = 0
    rail_fixed = 0
    for line in data.get("lines", []):
        mode = line.get("mode")
        if mode == "tj":
            # Pertahankan titik OSM asli (eps_m=0), hanya buang spike & haluskan sudut menukik >= 115°.
            new_paths = [clean_bus_path(p, eps_m=0.0, angle_deg=115.0, precision=6) for p in line.get("paths", [])]
            if new_paths != line.get("paths"):
                tj_fixed += 1
                line["paths"] = new_paths
        elif mode in ("krl", "mrt", "lrt"):
            new_paths = [clean_rail_backtracks(p, precision=5) for p in line.get("paths", [])]
            if new_paths != line.get("paths"):
                rail_fixed += 1
                line["paths"] = new_paths

    with open(TRANSIT_JSON, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    prod = write_production_data_js(data, DATA_JS)

    print(
        f"OK: {tj_fixed} koridor TJ & {rail_fixed} lin rel dibersihkan; "
        f"js/data.js aktif: {len(prod['lines'])} lin, {len(prod['stations'])} simpul "
        f"(disaring {len(data['lines']) - len(prod['lines'])} lin, {len(data['stations']) - len(prod['stations'])} simpul nonaktif)"
    )


if __name__ == "__main__":
    main()
