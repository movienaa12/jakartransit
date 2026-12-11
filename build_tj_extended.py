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


STOP_WORDS = {"term", "terminal", "st", "stasiun", "halte", "jln", "jl", "jalan", "sbr", "seberang", "ps", "pasar", "via", "dan", "di", "ke", "arah", "transjakarta", "jak", "lingko"}


def name_tokens(s):
    return {w for w in norm(s).split() if len(w) >= 2 and w not in STOP_WORDS}


def name_overlap(a, b):
    ta, tb = name_tokens(a), name_tokens(b)
    if not ta or not tb:
        return 0.0
    inter = len(ta & tb)
    if inter == 0:
        return 0.0
    return inter / min(len(ta), len(tb))


def strip_via(s):
    return re.split(r"\s+via\s+", (s or "").strip(), maxsplit=1, flags=re.I)[0].strip()


def parse_loop_endpoints(headsign, long_name, start_name, turn_name):
    """Kembalikan (tujuan_berangkat, tujuan_balik) yang bersih tanpa ' dan '."""
    hs = clean_stop_name(headsign)
    m_dan = re.match(r"^(.+?)\s+dan\s+(.+)$", hs, flags=re.I)
    hs_pair = None
    if m_dan:
        a = clean_stop_name(m_dan.group(1))
        b = clean_stop_name(m_dan.group(2))
        via_m = re.search(r"\s+(via\s+.+)$", b, flags=re.I)
        if via_m:
            b = b[: via_m.start()].strip()
        if a and b:
            hs_pair = (a, b, True)

    ln_pair = None
    parts = [p.strip() for p in (long_name or "").split(" - ") if p.strip()]
    if len(parts) >= 2:
        la, lb = strip_via(parts[0]), strip_via(parts[-1])
        if la and lb:
            ln_pair = (la, lb, False)

    def score_pair(pair):
        a, b, is_dan = pair
        sc_a = name_overlap(b, start_name) + name_overlap(a, turn_name)
        sc_b = name_overlap(a, start_name) + name_overlap(b, turn_name)
        best_ov = max(sc_a, sc_b)
        if is_dan:
            sc_a += 0.25
        dests = (a, b) if sc_a >= sc_b else (b, a)
        return best_ov, dests

    candidates = [p for p in (hs_pair, ln_pair) if p]
    if candidates:
        # Utamakan pasangan dengan kecocokan nama terhadap (start_name, turn_name) lebih tinggi;
        # jika seri, pakai konvensi GTFS headsign "X dan Y".
        best_ov, best_dests = -1.0, None
        for idx_c, p in enumerate(candidates):
            ov, dests = score_pair(p)
            if ov > best_ov + 1e-6 or (best_dests is None):
                best_ov, best_dests = ov, dests
        if best_dests:
            return best_dests

    return turn_name or strip_via(long_name), start_name or strip_via(long_name)


def format_dir_label(dest_name, fallback_idx=0):
    d = clean_stop_name(dest_name)
    if not d:
        return f"Arah {fallback_idx + 1}"
    return d if d.lower().startswith("arah ") else f"Arah {d}"


def slice_shape_at_coord(pts, coord, approx_ratio=0.5):
    if not pts or len(pts) < 3 or not coord:
        return pts, pts
    n = len(pts)
    lo = max(1, int(n * 0.10))
    hi = min(n - 2, int(n * 0.90))
    best_i = max(lo, min(hi, int(round(approx_ratio * (n - 1)))))
    best_score = float("inf")
    for i in range(lo, hi + 1):
        d = haversine_m(pts[i], coord)
        ratio_pen = abs((i / (n - 1)) - approx_ratio) * 600.0
        sc = d + ratio_pen
        if sc < best_score:
            best_score = sc
            best_i = i
    return pts[: best_i + 1], pts[best_i:]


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

    # 5. Baca stops.txt lebih awal agar pemilihan & pemecahan arah bisa memakai koordinat & nama halte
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

    def stop_coord(sid):
        info = gtfs_stops.get(sid)
        return (info["lat"], info["lng"]) if info else None

    def stop_name(sid):
        info = gtfs_stops.get(sid)
        return info["name"] if info else ""

    def is_loop_trip(t):
        seq = stops_by_trip.get(t["trip_id"], [])
        if len(seq) < 4:
            return False
        if seq[0][1] == seq[-1][1]:
            return True
        c0, c1 = stop_coord(seq[0][1]), stop_coord(seq[-1][1])
        if c0 and c1 and haversine_m(c0, c1) <= 300.0:
            return True
        return False

    def is_clean_oneway_trip(t):
        seq = stops_by_trip.get(t["trip_id"], [])
        if len(seq) < 2 or is_loop_trip(t):
            return False
        hs = (t.get("trip_headsign") or "").lower()
        if " dan " in hs:
            return False
        c0, c1 = stop_coord(seq[0][1]), stop_coord(seq[-1][1])
        return bool(c0 and c1 and haversine_m(c0, c1) > 400.0)

    def pick_turnaround_idx(seq, anchor_sid=None, target_name=""):
        n = len(seq)
        lo = max(1, int(n * 0.15))
        hi = min(n - 2, int(n * 0.85))
        if anchor_sid:
            for i in range(lo, hi + 1):
                if seq[i][1] == anchor_sid:
                    return i
            ac = stop_coord(anchor_sid)
            if ac:
                best_i, best_d = -1, float("inf")
                for i in range(lo, hi + 1):
                    c = stop_coord(seq[i][1])
                    if c:
                        d = haversine_m(c, ac)
                        if d < best_d:
                            best_d, best_i = d, i
                if best_i >= 0 and best_d <= 600.0:
                    return best_i

        c0 = stop_coord(seq[0][1])
        dists = {}
        max_d = 0.0
        far_i = (lo + hi) // 2
        for i in range(lo, hi + 1):
            c = stop_coord(seq[i][1])
            d = haversine_m(c0, c) if (c0 and c) else 0.0
            dists[i] = d
            if d > max_d:
                max_d, far_i = d, i

        if target_name and max_d > 0:
            best_match_i, best_match_sc = -1, (-1.0, -1.0)
            for i in range(lo, hi + 1):
                if dists[i] < 0.72 * max_d:
                    continue
                ov = name_overlap(target_name, stop_name(seq[i][1]))
                if ov >= 0.5:
                    sc = (ov, dists[i])
                    if sc > best_match_sc:
                        best_match_sc, best_match_i = sc, i
            if best_match_i >= 0:
                return best_match_i

        return far_i

    def make_split_specs(loop_trip, meta, anchor_sid=None, only_half=None):
        seq = stops_by_trip.get(loop_trip["trip_id"], [])
        raw_hs = clean_stop_name(loop_trip.get("trip_headsign"))
        start_nm = stop_name(seq[0][1])
        # Estimasi nama tujuan awal dari headsign / route_long_name untuk bantu deteksi titik balik
        est_out, est_ret = parse_loop_endpoints(raw_hs, meta.get("long_name", ""), start_nm, "")
        turn_i = pick_turnaround_idx(seq, anchor_sid=anchor_sid, target_name=est_out)
        turn_nm = stop_name(seq[turn_i][1])
        turn_coord = stop_coord(seq[turn_i][1])
        out_dest, ret_dest = parse_loop_endpoints(raw_hs, meta.get("long_name", ""), start_nm, turn_nm)
        approx_ratio = turn_i / max(1, len(seq) - 1)
        sh_id = loop_trip.get("shape_id") or None

        spec_first = {
            "seq": seq[: turn_i + 1],
            "headsign": out_dest,
            "shape_id": sh_id,
            "shape_slice": ("first", turn_coord, approx_ratio) if sh_id else None,
        }
        spec_second = {
            "seq": seq[turn_i:],
            "headsign": ret_dest,
            "shape_id": sh_id,
            "shape_slice": ("second", turn_coord, approx_ratio) if sh_id else None,
        }
        if only_half == "first":
            return [spec_first]
        if only_half == "second":
            return [spec_second]
        return [spec_first, spec_second]

    def resolve_lazy_directions(rid, meta):
        tlist = [t for t in trips_by_route.get(rid, []) if len(stops_by_trip.get(t["trip_id"], [])) >= 2]
        if not tlist:
            return []

        by_dir = defaultdict(list)
        for t in tlist:
            by_dir[(t.get("direction_id") or "0").strip()].append(t)

        def ow_rank(t):
            seq = stops_by_trip.get(t["trip_id"], [])
            return (1 if t.get("shape_id") else 0, len(seq))

        def loop_rank(t):
            seq = stops_by_trip.get(t["trip_id"], [])
            hs_ov = name_overlap(t.get("trip_headsign", ""), meta.get("long_name", ""))
            return (1 if t.get("shape_id") else 0, len(seq), round(hs_ov, 2))

        def trip_to_spec(t):
            seq = stops_by_trip.get(t["trip_id"], [])
            raw_hs = clean_stop_name(t.get("trip_headsign"))
            if " dan " in raw_hs.lower():
                raw_hs = ""
            return {
                "seq": seq,
                "headsign": raw_hs or stop_name(seq[-1][1]),
                "shape_id": t.get("shape_id") or None,
                "shape_slice": None,
            }

        # Kasus 1 & 2: GTFS punya >= 2 direction_id
        if len(by_dir) >= 2:
            dir_keys = sorted(by_dir.keys())[:2]
            best_ow = {}
            best_loop = {}
            for d in dir_keys:
                ows = [t for t in by_dir[d] if is_clean_oneway_trip(t)]
                loops = [t for t in by_dir[d] if is_loop_trip(t)]
                if ows:
                    best_ow[d] = max(ows, key=ow_rank)
                if loops:
                    best_loop[d] = max(loops, key=loop_rank)

            # Kasus 1: kedua arah punya trip searah bersih
            if len(best_ow) == 2:
                return [
                    {**trip_to_spec(best_ow[dir_keys[0]]), "dir_id": "0"},
                    {**trip_to_spec(best_ow[dir_keys[1]]), "dir_id": "1"},
                ]

            # Kasus 2: 1 arah searah bersih + 1 arah berupa loop PP (mis. JAK.01, 5M)
            if len(best_ow) == 1:
                ow_d = next(iter(best_ow.keys()))
                other_d = dir_keys[1] if ow_d == dir_keys[0] else dir_keys[0]
                ow_t = best_ow[ow_d]
                ow_seq = stops_by_trip[ow_t["trip_id"]]
                loop_t = best_loop.get(other_d) or (max(by_dir[other_d], key=loop_rank) if by_dir[other_d] else None)
                if loop_t and is_loop_trip(loop_t):
                    loop_seq = stops_by_trip[loop_t["trip_id"]]
                    c_loop0 = stop_coord(loop_seq[0][1])
                    c_ow0 = stop_coord(ow_seq[0][1])
                    c_ow1 = stop_coord(ow_seq[-1][1])
                    d_ow_starts_at_loop = haversine_m(c_loop0, c_ow0) if (c_loop0 and c_ow0) else 99999.0
                    d_ow_ends_at_loop = haversine_m(c_loop0, c_ow1) if (c_loop0 and c_ow1) else 99999.0
                    # Jika oneway berakhir di awal loop (B -> A), maka setengah pertama loop (A -> B) adalah pasangan yang hilang
                    if d_ow_ends_at_loop <= d_ow_starts_at_loop:
                        comp = make_split_specs(loop_t, meta, anchor_sid=ow_seq[0][1], only_half="first")[0]
                    else:
                        comp = make_split_specs(loop_t, meta, anchor_sid=ow_seq[-1][1], only_half="second")[0]
                    ow_spec = trip_to_spec(ow_t)
                    ordered = [comp, ow_spec] if other_d == dir_keys[0] else [ow_spec, comp]
                    return [
                        {**ordered[0], "dir_id": "0"},
                        {**ordered[1], "dir_id": "1"},
                    ]

        # Kasus 3, 4, 5: hanya 1 direction_id (atau kedua arah sama-sama loop)
        ows = [t for t in tlist if is_clean_oneway_trip(t)]
        loops = [t for t in tlist if is_loop_trip(t)]

        # Kasus 3: ada 2 trip searah berlawanan dalam 1 direction_id yang sama (mis. JAK.07)
        if len(ows) >= 2:
            best_pair = None
            best_pair_score = (-1, -1)
            # Deduplikasi kandidat berdasarkan (stop awal, stop akhir)
            by_od = {}
            for t in ows:
                seq = stops_by_trip[t["trip_id"]]
                k = (seq[0][1], seq[-1][1])
                if k not in by_od or ow_rank(t) > ow_rank(by_od[k]):
                    by_od[k] = t
            uniq_ows = list(by_od.values())
            for i in range(len(uniq_ows)):
                for j in range(i + 1, len(uniq_ows)):
                    t1, t2 = uniq_ows[i], uniq_ows[j]
                    s1, s2 = stops_by_trip[t1["trip_id"]], stops_by_trip[t2["trip_id"]]
                    c1a, c1b = stop_coord(s1[0][1]), stop_coord(s1[-1][1])
                    c2a, c2b = stop_coord(s2[0][1]), stop_coord(s2[-1][1])
                    if not (c1a and c1b and c2a and c2b):
                        continue
                    # Berlawanan arah: awal t1 dekat akhir t2 DAN akhir t1 dekat awal t2
                    if haversine_m(c1a, c2b) <= 800.0 and haversine_m(c1b, c2a) <= 800.0:
                        sc = (1 if (t1.get("shape_id") and t2.get("shape_id")) else 0, len(s1) + len(s2))
                        if sc > best_pair_score:
                            best_pair_score = sc
                            best_pair = (t1, t2)
            if best_pair:
                return [
                    {**trip_to_spec(best_pair[0]), "dir_id": "0"},
                    {**trip_to_spec(best_pair[1]), "dir_id": "1"},
                ]

        # Kasus 4: ada trip loop PP (opsional ditemani 1 trip searah ~separuh loop)
        if loops:
            best_loop_t = max(loops, key=loop_rank)
            loop_seq = stops_by_trip[best_loop_t["trip_id"]]
            c_loop0 = stop_coord(loop_seq[0][1])

            # Cek apakah ada 1 trip searah bersih yang proporsional (~30%..68% panjang loop) & cocok dengan awal/akhir loop
            best_comp_ow = None
            for t in sorted(ows, key=ow_rank, reverse=True):
                s_ow = stops_by_trip[t["trip_id"]]
                ratio = len(s_ow) / max(1, len(loop_seq))
                if not (0.30 <= ratio <= 0.68):
                    continue
                c0, c1 = stop_coord(s_ow[0][1]), stop_coord(s_ow[-1][1])
                if c_loop0 and c0 and c1 and (haversine_m(c_loop0, c0) <= 600.0 or haversine_m(c_loop0, c1) <= 600.0):
                    best_comp_ow = t
                    break

            if best_comp_ow:
                ow_seq = stops_by_trip[best_comp_ow["trip_id"]]
                c_ow0, c_ow1 = stop_coord(ow_seq[0][1]), stop_coord(ow_seq[-1][1])
                d_start = haversine_m(c_loop0, c_ow0) if (c_loop0 and c_ow0) else 99999.0
                d_end = haversine_m(c_loop0, c_ow1) if (c_loop0 and c_ow1) else 99999.0
                if d_end <= d_start:
                    # oneway adalah B -> A; setengah pertama loop adalah A -> B
                    comp = make_split_specs(best_loop_t, meta, anchor_sid=ow_seq[0][1], only_half="first")[0]
                    return [
                        {**comp, "dir_id": "0"},
                        {**trip_to_spec(best_comp_ow), "dir_id": "1"},
                    ]
                else:
                    # oneway adalah A -> B; setengah kedua loop adalah B -> A
                    comp = make_split_specs(best_loop_t, meta, anchor_sid=ow_seq[-1][1], only_half="second")[0]
                    return [
                        {**trip_to_spec(best_comp_ow), "dir_id": "0"},
                        {**comp, "dir_id": "1"},
                    ]

            # Tidak ada companion searah proporsional -> pecah loop penuh A -> B -> A menjadi 2 arah bersih
            specs = make_split_specs(best_loop_t, meta)
            return [
                {**specs[0], "dir_id": "0"},
                {**specs[1], "dir_id": "1"},
            ]

        # Kasus 5: murni 1 arah terbuka (mis. 7R, 7T, 7U)
        best_single = max(tlist, key=ow_rank)
        return [{**trip_to_spec(best_single), "dir_id": "0"}]

    # Pilih trip representatif:
    # - Lintas Koridor tetap per direction_id (halte BRT)
    # - Non-BRT & Mikrotrans memakai resolve_lazy_directions agar semua rute PP terpisah 2 arah bersih
    rep_trips_by_dir = defaultdict(list)
    lazy_dir_specs = {}
    wanted_shape_ids = set()

    for rid in lintas_routes:
        tlist = trips_by_route.get(rid, [])
        by_dir = defaultdict(list)
        for t in tlist:
            by_dir[(t.get("direction_id") or "0").strip()].append(t)
        has_two_dirs = len(by_dir) >= 2
        for d in sorted(by_dir.keys()):
            cands = by_dir[d]

            def lintas_rank(t):
                seq = stops_by_trip.get(t["trip_id"], [])
                if not seq:
                    return (-1, -1, -1, 0)
                has_shape = 1 if t.get("shape_id") else 0
                is_lp = seq[0][1] == seq[-1][1]
                hs = (t.get("trip_headsign") or "").lower()
                prefer_ow = 1 if (has_two_dirs and not is_lp and " dan " not in hs) else 0
                return (prefer_ow, has_shape, 1 if not is_lp else 0, len(seq))

            chosen = max(cands, key=lintas_rank)
            if stops_by_trip.get(chosen["trip_id"]):
                rep_trips_by_dir[rid].append((d, chosen))
                if chosen.get("shape_id"):
                    wanted_shape_ids.add(chosen["shape_id"])

    for rid, meta in {**nbrt_routes, **mikro_routes}.items():
        specs = resolve_lazy_directions(rid, meta)
        lazy_dir_specs[rid] = specs
        for sp in specs:
            if sp.get("shape_id"):
                wanted_shape_ids.add(sp["shape_id"])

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
            dir_specs = lazy_dir_specs.get(rid, [])
            if not dir_specs:
                continue

            directions = []
            paths = []
            all_station_ids = []
            seen_all = set()

            for spec_idx, spec in enumerate(dir_specs):
                dir_id = spec["dir_id"]
                seq_stops = spec["seq"]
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
                sh_id = spec.get("shape_id")
                sh_slice = spec.get("shape_slice")
                raw_pts = shapes_clean.get(sh_id) if sh_id else None
                if raw_pts and len(raw_pts) >= 2:
                    if sh_slice and len(raw_pts) >= 3:
                        half_key, turn_coord, approx_ratio = sh_slice
                        p_first, p_second = slice_shape_at_coord(raw_pts, turn_coord, approx_ratio)
                        cand_pts = p_first if half_key == "first" else p_second
                        paths.append(cand_pts if len(cand_pts) >= 2 else raw_pts)
                    else:
                        paths.append(raw_pts)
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

                last_obj = plang_objs.get(dir_station_ids[-1]) or existing_brt_by_id.get(dir_station_ids[-1])
                fallback_dest = last_obj["name"] if last_obj else ""
                dest_name = clean_stop_name(spec.get("headsign")) or fallback_dest
                label = format_dir_label(dest_name, spec_idx)

                directions.append({
                    "id": dir_id,
                    "headsign": dest_name,
                    "label": label,
                    "stations": dir_station_ids,
                    "pathIdx": path_idx,
                })

            # Pastikan jika 2 arah kebetulan punya label identik, bedakan pakai nama halte akhir
            if len(directions) == 2 and norm(directions[0]["label"]) == norm(directions[1]["label"]):
                for idx_d, d_obj in enumerate(directions):
                    end_obj = plang_objs.get(d_obj["stations"][-1]) or existing_brt_by_id.get(d_obj["stations"][-1])
                    if end_obj and end_obj["name"]:
                        d_obj["headsign"] = end_obj["name"]
                        d_obj["label"] = format_dir_label(end_obj["name"], idx_d)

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
