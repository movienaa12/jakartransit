# -*- coding: utf-8 -*-
"""
Ekstraktor rute & halte BSD Link dari data OpenStreetMap (data/bsdlink_osm.json, lisensi ODbL).

Sumber:
  - Geometri jalan, relasi rute, jam operasional & titik halte: data/bsdlink_osm.json (OSM ODbL)
  - (Opsional) Jadwal rinci per keberangkatan: data/bsdlink_schedule.json (jika tersedia)

Output yang diperbarui:
  - data/transit.json & js/data.js (menambahkan/memperbarui lin & halte mode "bsd")
  - js/schedules.js (menambahkan/memperbarui jadwal operasi lin bsd-*)
  - js/timetables.js (opsional jika data/bsdlink_schedule.json memuat jadwal keberangkatan)

Jalankan:
  python -u build_bsdlink.py
"""
import heapq
import json
import math
import os
import re

from path_geometry import (
    clean_bus_path,
    filter_production_schedules,
    filter_production_timetables,
    write_production_data_js,
)

ROOT = os.path.dirname(os.path.abspath(__file__))
OSM_PATH = os.path.join(ROOT, "data", "bsdlink_osm.json")
WEST_OSM_PATH = os.path.join(ROOT, "data", "bsdlink_west_osm.json")
SCHED_OPT_PATH = os.path.join(ROOT, "data", "bsdlink_schedule.json")
TRANSIT_JSON = os.path.join(ROOT, "data", "transit.json")
DATA_JS = os.path.join(ROOT, "js", "data.js")
SCHEDULES_JS = os.path.join(ROOT, "js", "schedules.js")
TIMETABLES_JS = os.path.join(ROOT, "js", "timetables.js")


def hhmm_to_sec(s: str) -> int:
    h, m = (int(x) for x in s.strip().split(":"))
    return h * 3600 + m * 60

# Definisi 8 koridor resmi BSD Link yang aktif beroperasi (sesuai papan informasi Terminal Intermoda BSD).
# Setiap koridor menggunakan geometri jalan asli OpenStreetMap (ODbL).
CORRIDORS = [
    {
        "id": "bsd-AS",
        "ref": "AS",
        "displayName": "Intermoda – Halte 1.3 (Sektor 1.3)",
        "from": "Terminal Intermoda BSD",
        "to": "Sektor 1.3 (Halte 1.3)",
        "relIds": [13154332, 13154333],
        "loop": False,
        "hours": "06:00 – 19:50 WIB",
    },
    {
        "id": "bsd-GS",
        "ref": "GS",
        "displayName": "Greenwich Park – Sektor 1.3",
        "from": "Greenwich Park Office",
        "to": "Sektor 1.3 (Griya Loka)",
        "relIds": [13154330, 13154331],
        "loop": True,
        "hours": "06:00 – 20:13 WIB",
    },
    {
        "id": "bsd-D1",
        "ref": "D1",
        "displayName": "Intermoda – De Park (Rute 1)",
        "from": "Terminal Intermoda BSD",
        "to": "De Park – Intermoda (Rute 1)",
        "relIds": [13154339, 13154338],
        "loop": True,
        "hours": "06:00 – 20:00 WIB",
    },
    {
        "id": "bsd-D2",
        "ref": "D2",
        "displayName": "Intermoda – De Park (Rute 2)",
        "from": "Terminal Intermoda BSD",
        "to": "De Park – Intermoda (Rute 2)",
        "relIds": [13154336],
        "loop": True,
        "hours": "06:00 – 19:45 WIB",
    },
    {
        "id": "bsd-BA",
        "ref": "BA",
        "displayName": "The Breeze – AEON – ICE",
        "from": "The Breeze",
        "to": "AEON Mall BSD / ICE BSD",
        "relIds": [],
        "customRoute": "breeze-aeon-ice",
        "loop": True,
        "hours": "09:00 – 20:15 WIB",
    },
    {
        "id": "bsd-TB",
        "ref": "TB",
        "displayName": "Electric Bus: Intermoda – ICE – The Breeze – AEON Mall",
        "from": "Terminal Intermoda BSD",
        "to": "ICE – The Breeze – AEON Mall – Intermoda",
        "relIds": [],
        "customRoute": "intermoda-the-breeze",
        "loop": True,
        "hours": "06:00 – 20:00 WIB",
    },
    {
        "id": "bsd-E1",
        "ref": "E1",
        "displayName": "Intermoda – Eastvara – Vanya Park (Rute 1)",
        "from": "Terminal Intermoda BSD",
        "to": "Eastvara – Vanya Park – Intermoda (Rute 1)",
        "relIds": [],
        "customRoute": "eastvara-loop-1",
        "loop": True,
        "hours": "06:00 – 20:15 WIB",
    },
    {
        "id": "bsd-E2",
        "ref": "E2",
        "displayName": "Intermoda – Eastvara – Vanya Park (Rute 2)",
        "from": "Terminal Intermoda BSD",
        "to": "Eastvara – Vanya Park – Intermoda (Rute 2)",
        "relIds": [],
        "customRoute": "eastvara-loop-2",
        "loop": True,
        "hours": "06:15 – 19:55 WIB",
    },
]

# Penamaan 1-ke-1 agar setiap titik halte OSM (termasuk pasangan sisi berlawanan seperti
# Simplicity 1/2, AEON 1/2, Q-Big 1/2/3, Digital Hub 1/2, GOP 1/2, ICE 1/2/5/6, Eka Hospital 1/2)
# tampil tepat di atas ikon halte OpenStreetMap tanpa ada titik yang hilang karena digabung.
CANONICAL_NAME = {
    "Terminal Shuttle Bus Trans BSD": "Terminal Intermoda BSD",
    "Griyaloka 1": "Sektor 1.3 (Griya Loka 1)",
    "Griyaloka 2": "Sektor 1.3 (Griya Loka 2)",
    "De Naara": "De Nara",
    "Casa de Parco 1": "Casa De Parco 1",
    "Casa de Parco 2": "Casa De Parco 2",
    "GOP 1": "GOP 1 (Green Office Park)",
    "GOP 2": "GOP 2 (Green Office Park)",
    "Nava Park": "Navapark 1",
    "Nava Park 2": "Navapark 2",
    "Santa Ursula": "St. Ursula 1",
    "Santa Ursula 2": "St. Ursula 2",
    "Puspitaloka": "Puspita Loka",
    "Auto Part": "Autopart",
    "Chadna": "The Avani (Chadna)",
    "The Icon Business Park": "Icon Business Park",
    "Pasar Modern": "Pasar Modern Timur",
    "AEON": "AEON Mall 1",
    "AEON 2": "AEON Mall 2",
}

# Pembedaan dua node OSM bernama sama ("Eka Hospital") yang berjarak ~295 m pada dua arah berbeda
OSM_ID_NAME_OVERRIDE = {
    6387919510: "Eka Hospital 1",
    595303089: "Eka Hospital 2",
}

EXCLUDE_STOP_NAMES = {
    "Terminal BSD",
    "Agen Sinar Jaya BSD Serpong",
    "Pasar Serpong",
}


def haversine(a, b) -> float:
    R = 6371000.0
    la1, lo1, la2, lo2 = map(math.radians, [a[0], a[1], b[0], b[1]])
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))


def proj_seg(a, b, p):
    lat0 = math.radians((a[0] + b[0]) / 2)
    c = math.cos(lat0)
    ax, ay = a[1] * c, a[0]
    bx, by = b[1] * c, b[0]
    px, py = p[1] * c, p[0]
    dx, dy = bx - ax, by - ay
    l2 = dx * dx + dy * dy
    t = 0.0 if l2 == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / l2))
    cx, cy = ax + t * dx, ay + t * dy
    return math.hypot(px - cx, py - cy) * 111000.0, t


def chain_relation_ways(rel, nodes, ways):
    w_segs = []
    for m in rel.get("members", []):
        if m["type"] == "way" and m["ref"] in ways and m.get("role", "") in ("", "forward", "backward"):
            nds = ways[m["ref"]].get("nodes", [])
            pts = [[round(nodes[nid]["lat"], 5), round(nodes[nid]["lon"], 5)] for nid in nds if nid in nodes]
            if len(pts) >= 2:
                w_segs.append(pts)
    chains = []
    for seg in w_segs:
        if not chains:
            chains.append(list(seg))
            continue
        cur = chains[-1]
        d_es = haversine(cur[-1], seg[0])
        d_ee = haversine(cur[-1], seg[-1])
        d_ss = haversine(cur[0], seg[0])
        d_se = haversine(cur[0], seg[-1])
        if len(cur) == len(w_segs[0]) and min(d_ss, d_se) < min(d_es, d_ee) and min(d_ss, d_se) < 35:
            cur.reverse()
            d_es = haversine(cur[-1], seg[0])
            d_ee = haversine(cur[-1], seg[-1])
        if d_es <= 35:
            cur.extend(seg[1:])
        elif d_ee <= 35:
            cur.extend(list(reversed(seg))[1:])
        else:
            chains.append(list(seg))
    return chains


def simplify_path(pts, min_step_m=15.0):
    # Parameter min_step_m dipertahankan untuk kompatibilitas pemanggil, namun penyederhanaan
    # memakai RDP berbasis jarak tegak lurus agar kurva/U-turn OSM tidak menjadi lancip.
    return clean_bus_path(pts, eps_m=1.5, angle_deg=115.0, precision=6, max_seg_m=240.0)


def project_stops_on_chains(chains, stops, max_dist_m=20.0):
    flat = []
    cum = []
    dist_acc = 0.0
    for ch in chains:
        if not ch:
            continue
        if flat:
            dist_acc += 1000.0  # celah pemisah antar potongan chain
        for idx, p in enumerate(ch):
            if idx > 0:
                dist_acc += haversine(ch[idx - 1], p)
            flat.append(p)
            cum.append(dist_acc)

    hits = []
    for s in stops:
        pts = s.get("_pts") or [(s["lat"], s["lng"])]
        best_d, best_pos = 9999.0, 0.0
        for p in pts:
            for i in range(1, len(flat)):
                if cum[i] - cum[i - 1] > 400:
                    continue
                d, t = proj_seg(flat[i - 1], flat[i], p)
                if d < best_d:
                    best_d = d
                    best_pos = cum[i - 1] + t * (cum[i] - cum[i - 1])
        if best_d <= max_dist_m:
            hits.append((best_pos, best_d, s))
    hits.sort(key=lambda x: x[0])
    return hits


def slice_between(chains, p1, p2):
    best = None
    for ch in chains:
        if len(ch) < 2:
            continue
        i1 = min(range(len(ch)), key=lambda i: haversine(ch[i], p1))
        i2 = min(range(len(ch)), key=lambda i: haversine(ch[i], p2))
        score = haversine(ch[i1], p1) + haversine(ch[i2], p2)
        if best is None or score < best[0]:
            best = (score, ch, i1, i2)
    if not best:
        return []
    _, ch, i1, i2 = best
    seg = ch[i1 : i2 + 1] if i1 <= i2 else list(reversed(ch[i2 : i1 + 1]))
    return simplify_path(seg)


def build_breeze_aeon_ice(canonical_stops, nodes, ways, rels, west_graph=None):
    """Susun koridor R7 The Breeze – AEON Mall BSD – ICE BSD sepenuhnya mengikuti jalan OSM
    asli di bsdlink_osm.json + bsdlink_west_osm.json (termasuk dua arah Jl. depan AEON Mall 1 & 2
    serta lingkar penuh ICE 1/6/2/5)."""
    by_name = {s["name"]: s for s in canonical_stops.values()}
    stop_names = [
        "The Breeze",
        "CBD Timur 1",
        "AEON Mall 1",
        "AEON Mall 2",
        "Central Business District",
        "Edutown",
        "ICE 1",
        "ICE 6",
        "ICE 2",
        "ICE Business Park",
        "ICE 5",
        "GOP 1 (Green Office Park)",
        "SML Plaza",
        "Navapark 1",
        "Green Cove",
    ]
    ordered_ids = [by_name[n]["id"] for n in stop_names if n in by_name]

    def pt(name):
        s = by_name[name]
        return [round(s["lat"], 5), round(s["lng"], 5)]

    paths = []
    if 13154332 in rels and 13154333 in rels and 13154340 in rels and 13154341 in rels:
        ch_as_out = chain_relation_ways(rels[13154332], nodes, ways)
        ch_as_in = chain_relation_ways(rels[13154333], nodes, ways)

        # 1. Arah timur: GOP 1 -> SML Plaza -> The Breeze -> Navapark 1 -> Green Cove (100% jalan OSM)
        gop_to_gc = slice_between(ch_as_out, pt("GOP 1 (Green Office Park)"), pt("Green Cove"))
        if gop_to_gc:
            paths.append(gop_to_gc)

        # 2. Arah barat: Green Cove -> The Breeze -> CBD Timur 1 (100% jalan OSM)
        gc_to_cbd_timur = slice_between(ch_as_in, pt("Green Cove"), pt("CBD Timur 1"))
        if gc_to_cbd_timur:
            paths.append(gc_to_cbd_timur)

        # 3. CBD Timur 1 -> AEON Mall 1 -> putar balik -> AEON Mall 2 -> Jl. BSD Grand Blvd -> lingkar ICE 1/6/2/BP/5 -> GOP 1 (100% jalan OSM)
        if west_graph is not None:
            wnodes, adj, active_blvd = west_graph
            aeon_ice_loop = _route_osm_waypoints(
                wnodes,
                adj,
                active_blvd,
                [
                    pt("CBD Timur 1"),
                    (-6.30305, 106.64580),  # masuk lajur barat depan AEON Mall 1
                    pt("AEON Mall 1"),
                    (-6.30353, 106.64206),  # putar balik ujung barat depan AEON
                    pt("AEON Mall 2"),
                    (-6.30140, 106.64448),  # keluar utara ke Jl. BSD Grand Boulevard
                    (-6.29884, 106.64084),  # simpang Jl. BSD Raya Utama menuju ICE
                    pt("ICE 1"),
                    pt("ICE 6"),
                    pt("ICE 2"),
                    pt("ICE Business Park"),
                    (-6.30570, 106.63370),  # putar balik ujung selatan ICE Business Park
                    pt("ICE 5"),
                    pt("GOP 1 (Green Office Park)"),
                ],
            )
            if len(aeon_ice_loop) >= 2:
                paths.append(aeon_ice_loop)
    else:
        paths.append([pt(n) for n in stop_names if n in by_name] + [pt("The Breeze")])

    return paths, ordered_ids


def build_intermoda_the_breeze(canonical_stops, nodes, ways, rels, west_graph=None):
    """Susun koridor R8 Intermoda – The Breeze – Intermoda (Kuning) sepenuhnya mengikuti
    jalan OSM asli di bsdlink_osm.json + bsdlink_west_osm.json (termasuk lingkar ICE 1/6/2/5
    dan ruas barat depan AEON Mall 1)."""
    by_name = {s["name"]: s for s in canonical_stops.values()}
    stop_names = [
        "Terminal Intermoda BSD",
        "Simplicity 2",
        "Edutown",
        "ICE 1",
        "ICE 6",
        "ICE 2",
        "ICE Business Park",
        "ICE 5",
        "Froggy",
        "Gramedia",
        "Astra",
        "Courts",
        "Q-Big 1",
        "Q-Big 2",
        "Lulu",
        "Q-Big 3",
        "BCA",
        "FBL 2",
        "FBL 1",
        "GOP 1 (Green Office Park)",
        "SML Plaza",
        "The Breeze",
        "Casa De Parco 2",
        "Digital Hub 1",
        "Casa De Parco 1",
        "CBD Timur 1",
        "AEON Mall 1",
        "AEON Mall 2",
        "Central Business District",
        "Simplicity 1",
    ]
    ordered_ids = [by_name[n]["id"] for n in stop_names if n in by_name]

    def pt(name):
        s = by_name[name]
        return [round(s["lat"], 5), round(s["lng"], 5)]

    paths = []
    req_rels = (13154339, 13154338, 13154336, 13154332, 13154333, 13154340)
    if all(rid in rels for rid in req_rels):
        ch_d1_out = chain_relation_ways(rels[13154339], nodes, ways)
        ch_d1_in = chain_relation_ways(rels[13154338], nodes, ways)
        ch_d2 = chain_relation_ways(rels[13154336], nodes, ways)
        ch_as_out = chain_relation_ways(rels[13154332], nodes, ways)
        ch_as_in = chain_relation_ways(rels[13154333], nodes, ways)

        raw_segs = [
            slice_between(ch_d1_out, pt("Terminal Intermoda BSD"), pt("Lulu")),
            slice_between(ch_d2, pt("Q-Big 2"), pt("Central Business District")),
            slice_between(ch_as_out, pt("Edutown"), pt("The Breeze")),
            slice_between(ch_d1_in, pt("The Breeze"), pt("Digital Hub 1")),
            slice_between(ch_as_in, pt("The Breeze"), pt("CBD Timur 1")),
        ]
        if west_graph is not None:
            wnodes, adj, active_blvd = west_graph
            ice_detour = _route_osm_waypoints(
                wnodes,
                adj,
                active_blvd,
                [
                    pt("Edutown"),
                    pt("ICE 1"),
                    pt("ICE 6"),
                    pt("ICE 2"),
                    pt("ICE Business Park"),
                    (-6.30570, 106.63370),
                    pt("ICE 5"),
                    pt("Froggy"),
                ],
            )
            if len(ice_detour) >= 2:
                raw_segs.append(ice_detour)
            aeon_to_south = _route_osm_waypoints(
                wnodes,
                adj,
                active_blvd,
                [
                    pt("CBD Timur 1"),
                    (-6.30305, 106.64580),
                    pt("AEON Mall 1"),
                    (-6.30353, 106.64206),  # putar balik ujung barat depan AEON
                    pt("AEON Mall 2"),
                    (-6.30140, 106.64448),  # keluar utara ke Jl. BSD Grand Boulevard
                    pt("Central Business District"),
                    (-6.30457, 106.64167),
                ],
            )
            if len(aeon_to_south) >= 2:
                raw_segs.append(aeon_to_south)
            raw_segs.append(slice_between(ch_d2, (-6.30457, 106.64167), pt("Terminal Intermoda BSD")))
        else:
            raw_segs.append(slice_between(ch_d2, pt("Central Business District"), pt("Terminal Intermoda BSD")))

        paths = [seg for seg in raw_segs if len(seg) >= 2]
    else:
        paths.append([pt(n) for n in stop_names if n in by_name] + [pt("Terminal Intermoda BSD")])

    return paths, ordered_ids


# Halte tambahan pada koridor Intermoda <-> Eastvara (beroperasi mulai 1 Okt 2026)
# yang diturunkan dari titik POI & jaringan jalan OpenStreetMap (data/bsdlink_west_osm.json, ODbL).
EASTVARA_NEW_STOPS = [
    ("bsd-ev-sml-campus", "SML Campus", -6.30327, 106.63986),
    ("bsd-ev-dormitory", "Dormitory", -6.30182, 106.63850),
    ("bsd-ev-ocbc", "OCBC", -6.30055, 106.63535),
    ("bsd-ev-astra-2", "Astra 2", -6.28698, 106.63810),
    ("bsd-ev-the-loop-1", "The Loop 1", -6.29085, 106.63245),
    ("bsd-ev-the-loop-2", "The Loop 2", -6.29070, 106.63260),
    ("bsd-ev-qbig-4", "Q-Big 4", -6.28675, 106.63650),
    ("bsd-ev-cicayur-1", "Cicayur 1", -6.29128, 106.61482),
    ("bsd-ev-cicayur-2", "Cicayur 2", -6.29145, 106.61497),
    ("bsd-ev-tanakayu", "Tanakayu", -6.29026, 106.61599),
    ("bsd-ev-eastvara", "Eastvara Mall (Utara)", -6.29366, 106.60904),
    ("bsd-ev-eonna", "Eonna", -6.29680, 106.61111),
    ("bsd-ev-myza-1", "Myza 1", -6.30213, 106.61631),
    ("bsd-ev-myza-2", "Myza 2", -6.30200, 106.61638),
    ("bsd-ev-baitul-mukhtar", "Masjid Baitul Mukhtar", -6.29297, 106.62345),
    ("bsd-ev-cbd-barat-2", "CBD Barat 2", -6.30457, 106.64167),
]


def _build_west_road_graph(west_osm):
    """Bangun graf jalan terarah OSM BSD Barat (prioritas boulevard utama BSD City)."""
    wnodes = {int(k): v for k, v in west_osm["nodes"].items()}
    blvd_prefixes = (
        "Jalan BSD",
        "Jalan Lingkar Botanika",
        "Jalan Eka Tjipta",
        "Jalan Sinarmas",
        "Jalan Foresta",
        "Jalan Raya Pagedangan",
    )
    major_hw = {
        "trunk", "trunk_link", "primary", "primary_link",
        "secondary", "secondary_link", "tertiary", "tertiary_link",
    }
    allowed_hw = major_hw | {"unclassified", "residential", "service"}
    priority_connectors = {
        # Penghubung Jl. BSD Barat Link (Eonna - Myza)
        1301017887, 1301017888, 1301017889, 1301017891, 1301017893,
        # Akses lingkar SML Campus & Dormitory (Prasetiya Mulya / Edutown)
        539383762, 359247815, 359247812, 359247814, 1372085467, 1053274595,
        # Putar balik ujung barat Eastvara Mall
        1449296039,
        # Ruas jalan arteri depan AEON Mall BSD (CBD Timur -> AEON -> Jl. BSD Raya Utama)
        359247813, 1499144006, 1125782456, 978400257, 1090689025, 1101055549,
        1125782446, 1125782447, 1125782454,
    }

    adj = {}
    blvd_nodes = set()
    for w in west_osm["ways"]:
        tags = w.get("tags") or {}
        hw = tags.get("highway")
        if hw not in allowed_hw or tags.get("access") in ("private", "no"):
            continue
        nm = tags.get("name", "")
        is_blvd = (hw in major_hw) or nm.startswith(blvd_prefixes) or (w["id"] in priority_connectors)
        if is_blvd:
            for nid in w["nodes"]:
                if nid in wnodes:
                    blvd_nodes.add(nid)
        pen = 1.0 if is_blvd else (3.0 if hw == "unclassified" else 8.0)
        ow = tags.get("oneway")
        nds = w["nodes"]
        for i in range(len(nds) - 1):
            u, v = nds[i], nds[i + 1]
            if u not in wnodes or v not in wnodes:
                continue
            c = haversine(wnodes[u], wnodes[v]) * pen
            if ow == "-1":
                adj.setdefault(v, []).append((u, c))
            elif ow == "yes":
                adj.setdefault(u, []).append((v, c))
            else:
                adj.setdefault(u, []).append((v, c))
                adj.setdefault(v, []).append((u, c))

    active_blvd = [n for n in blvd_nodes if n in adj]
    return wnodes, adj, active_blvd


def _route_osm_waypoints(wnodes, adj, active_blvd, waypoints):
    """Rangkai polyline jalan OSM terpendek melewati daftar titik target, memilih sisi lajur
    jalan terpisah secara otomatis agar bebas putar balik tidak perlu."""
    def candidates(pt, k=8):
        ranked = sorted(active_blvd, key=lambda nid: haversine(wnodes[nid], pt))
        out = [nid for nid in ranked[:k] if haversine(wnodes[nid], pt) <= 95.0]
        return out or ranked[:3]

    def shortest(start_nodes, target_set):
        pq = []
        dist = {}
        prev = {}
        for s, pen in start_nodes:
            dist[s] = pen
            heapq.heappush(pq, (pen, s))
        best_t = None
        while pq:
            d0, u = heapq.heappop(pq)
            if u in target_set:
                best_t = u
                break
            if d0 > dist.get(u, 1e18):
                continue
            for v, w in adj.get(u, []):
                nd = d0 + w
                if nd < dist.get(v, 1e18):
                    dist[v] = nd
                    prev[v] = u
                    heapq.heappush(pq, (nd, v))
        if best_t is None:
            return None, None
        pts = []
        cur = best_t
        while cur in prev:
            pts.append([round(wnodes[cur][0], 5), round(wnodes[cur][1], 5)])
            cur = prev[cur]
        pts.append([round(wnodes[cur][0], 5), round(wnodes[cur][1], 5)])
        pts.reverse()
        return pts, best_t

    full_pts = []
    cur_starts = [(nid, haversine(wnodes[nid], waypoints[0]) * 0.5) for nid in candidates(waypoints[0])]
    for i in range(1, len(waypoints)):
        t_cands = set(candidates(waypoints[i]))
        seg, reached = shortest(cur_starts, t_cands)
        if not seg:
            print(f"WARN: gagal merutekan segmen OSM waypoint #{i - 1} -> #{i}")
            cur_starts = [(nid, haversine(wnodes[nid], waypoints[i]) * 0.5) for nid in t_cands]
            continue
        if full_pts and haversine(full_pts[-1], seg[0]) < 25:
            full_pts.extend(seg[1:])
        else:
            full_pts.extend(seg)
        cur_starts = [(reached, 0.0)]
    return simplify_path(full_pts, min_step_m=15.0)


def build_eastvara_loop(loop_num, canonical_stops, nodes, ways, rels, west_graph):
    """Susun koridor BSD Link Intermoda <-> Eastvara (Loop 1 / Loop 2, beroperasi mulai 1 Okt 2026)
    mengikuti 100% geometri jalan OSM (rel/13154340-13154341 untuk poros selatan Intermoda-SML Campus
    + jaringan jalan bsdlink_west_osm.json untuk SML Campus, Dormitory, ICE, The Loop, Mozia, Eastvara, Vanya)."""
    wnodes, adj, active_blvd = west_graph
    by_name = {s["name"]: s for s in canonical_stops.values()}

    def pt(name):
        s = by_name[name]
        return (s["lat"], s["lng"])

    ch_south_out = chain_relation_ways(rels[13154340], nodes, ways) if 13154340 in rels else []
    ch_south_in = chain_relation_ways(rels[13154341], nodes, ways) if 13154341 in rels else []
    sml_turn_in = (-6.30397, 106.64164)  # simpang belok kiri ke SML Campus dari Jl. BSD Raya Utama

    if loop_num == 1:
        stop_names = [
            "Terminal Intermoda BSD",
            "Simplicity 2",
            "SML Campus",
            "Dormitory",
            "ICE 6",
            "ICE 1",
            "ICE 2",
            "ICE Business Park",
            "OCBC",
            "ICE 5",
            "Froggy",
            "Gramedia",
            "Astra",
            "Astra 2",
            "The Loop 1",
            "The Mozia 1",
            "Piazza Mozia",
            "Grand Lucky 1",
            "Cicayur 2",
            "Eastvara Mall (Utara)",
            "Eonna",
            "Myza 1",
            "Vanya Park",
            "Grand Lucky 2",
            "The Mozia 2",
            "The Loop 2",
            "Q-Big 4",
            "BCA",
            "FBL 2",
            "FBL 1",
            "Central Business District",
            "CBD Barat 2",
            "Simplicity 1",
        ]
        south_out = slice_between(ch_south_out, pt("Terminal Intermoda BSD"), sml_turn_in)
        north_wps = [
            sml_turn_in,
            pt("SML Campus"),
            pt("Dormitory"),
            pt("ICE 1"),
            pt("ICE 6"),
            pt("ICE 2"),
            pt("ICE Business Park"),
            (-6.30570, 106.63370),  # putar balik ujung selatan ICE Business Park
            pt("OCBC"),
            pt("ICE 5"),
            pt("Froggy"),
            pt("Gramedia"),
            pt("Astra"),
            pt("Astra 2"),
            pt("The Loop 1"),
            pt("The Mozia 1"),
            pt("Piazza Mozia"),
            pt("Grand Lucky 1"),
            pt("Cicayur 2"),
            pt("Eastvara Mall (Utara)"),
            (-6.29359, 106.60664),  # putar balik ujung barat depan Eastvara Mall
            (-6.29343, 106.60950),  # kembali ke timur menuju simpang Jl. BSD Barat Link
            pt("Eonna"),
            pt("Myza 1"),
            (-6.30280, 106.62030),  # simpang Jl. BSD Niaga Barat -> Jl. BSD Raya Pusat
            pt("Vanya Park"),
            pt("Grand Lucky 2"),
            pt("The Mozia 2"),
            pt("The Loop 2"),
            pt("Q-Big 4"),
            pt("BCA"),
            pt("FBL 2"),
            pt("FBL 1"),
            pt("Central Business District"),
            pt("CBD Barat 2"),
        ]
        south_in = slice_between(ch_south_in, pt("CBD Barat 2"), pt("Terminal Intermoda BSD"))
    else:
        stop_names = [
            "Terminal Intermoda BSD",
            "Simplicity 2",
            "SML Campus",
            "Edutown",
            "Froggy",
            "Gramedia",
            "Astra",
            "Astra 2",
            "The Loop 1",
            "The Mozia 1",
            "Piazza Mozia",
            "Grand Lucky 1",
            "Tabebuya",
            "Masjid Baitul Mukhtar",
            "West Park",
            "Myza 2",
            "Eastvara Mall (Utara)",
            "Cicayur 1",
            "Tanakayu",
            "Grand Lucky 2",
            "The Mozia 2",
            "The Loop 2",
            "Q-Big 4",
            "BCA",
            "FBL 2",
            "FBL 1",
            "ICE 1",
            "ICE 2",
            "ICE Business Park",
            "OCBC",
            "ICE 5",
            "Central Business District",
            "CBD Barat 2",
            "Simplicity 1",
        ]
        south_out = slice_between(ch_south_out, pt("Terminal Intermoda BSD"), sml_turn_in)
        north_wps = [
            sml_turn_in,
            pt("SML Campus"),
            (-6.30128, 106.64042),  # keluar lingkar SML Campus ke utara Jl. BSD Raya Utama
            (-6.30100, 106.64156),  # kembali ke Jl. BSD Raya Utama di utara Edutown
            pt("Froggy"),
            pt("Gramedia"),
            pt("Astra"),
            pt("Astra 2"),
            pt("The Loop 1"),
            pt("The Mozia 1"),
            pt("Piazza Mozia"),
            pt("Grand Lucky 1"),
            pt("Tabebuya"),
            pt("Masjid Baitul Mukhtar"),
            pt("West Park"),
            (-6.30293, 106.62025),  # simpang Jl. BSD Raya Pusat -> Jl. BSD Niaga Barat
            pt("Myza 2"),
            pt("Eonna"),
            pt("Eastvara Mall (Utara)"),
            (-6.29359, 106.60664),  # putar balik ujung barat depan Eastvara Mall
            pt("Cicayur 1"),
            pt("Tanakayu"),
            pt("Grand Lucky 2"),
            pt("The Mozia 2"),
            pt("The Loop 2"),
            pt("Q-Big 4"),
            pt("BCA"),
            pt("FBL 2"),
            pt("FBL 1"),
            pt("ICE 1"),
            pt("ICE 2"),
            pt("ICE Business Park"),
            (-6.30570, 106.63370),  # putar balik ujung selatan ICE Business Park
            pt("OCBC"),
            pt("ICE 5"),
            pt("Central Business District"),
            pt("CBD Barat 2"),
        ]
        south_in = slice_between(ch_south_in, pt("CBD Barat 2"), pt("Terminal Intermoda BSD"))

    north_loop = _route_osm_waypoints(wnodes, adj, active_blvd, north_wps)

    # Gabungkan menjadi satu lintasan tertutup utuh (Intermoda -> ... -> Intermoda)
    merged = []
    for seg in (south_out, north_loop, south_in):
        if not seg:
            continue
        if merged and haversine(merged[-1], seg[0]) < 80:
            merged.extend(seg[1:])
        else:
            merged.extend(seg)

    ordered_ids = [by_name[n]["id"] for n in stop_names if n in by_name]
    return [merged] if len(merged) >= 2 else [], ordered_ids


def main():
    with open(OSM_PATH, encoding="utf-8") as f:
        osm = json.load(f)

    nodes, ways, rels = {}, {}, {}
    for e in osm.get("elements", []):
        if e["type"] == "node":
            if e["id"] not in nodes or "tags" in e:
                nodes[e["id"]] = e
        elif e["type"] == "way":
            if e["id"] not in ways or "tags" in e:
                ways[e["id"]] = e
        elif e["type"] == "relation":
            rels[e["id"]] = e

    # Kumpulkan halte kandidat & satukan pasangan sisi berlawanan berdasarkan nama kanonik
    raw_stops = []
    for n in nodes.values():
        t = n.get("tags") or {}
        name = t.get("name")
        if not name or name in EXCLUDE_STOP_NAMES:
            continue
        if t.get("highway") != "bus_stop" and t.get("public_transport") not in ("platform", "stop_position"):
            continue
        if t.get("network") in ("KAI Commuter", "Transjakarta"):
            continue
        raw_stops.append(n)

    grouped = {}  # canonical_name -> list of OSM node dicts
    for n in raw_stops:
        cname = OSM_ID_NAME_OVERRIDE.get(n["id"]) or CANONICAL_NAME.get(n["tags"]["name"], n["tags"]["name"])
        grouped.setdefault(cname, []).append(n)

    canonical_stops = {}
    for cname, members in grouped.items():
        # Pilih ID terkecil yang stabil & pakai koordinat titik halte OSM asli 1-ke-1
        members.sort(key=lambda x: x["id"])
        primary = members[0]
        sid = f"bsd-{primary['id']}"
        canonical_stops[sid] = {
            "id": sid,
            "name": cname,
            "lat": round(primary["lat"], 6),
            "lng": round(primary["lon"], 6),
            "mode": "bsd",
            "modes": ["bsd"],
            "lines": [],
            "_pts": [(m["lat"], m["lon"]) for m in members],
        }

    all_canon_list = list(canonical_stops.values())

    west_graph = None
    if os.path.exists(WEST_OSM_PATH):
        with open(WEST_OSM_PATH, encoding="utf-8") as f:
            west_osm = json.load(f)
        west_graph = _build_west_road_graph(west_osm)
        # Daftarkan halte tambahan koridor Intermoda <-> Eastvara (tersnap tepat di boulevard OSM,
        # tidak dimasukkan ke all_canon_list agar proyeksi koridor relasi OSM lama tidak berubah)
        for sid, cname, lat, lng in EASTVARA_NEW_STOPS:
            canonical_stops[sid] = {
                "id": sid,
                "name": cname,
                "lat": round(lat, 6),
                "lng": round(lng, 6),
                "mode": "bsd",
                "modes": ["bsd"],
                "lines": [],
                "_pts": [(lat, lng)],
            }

    bsd_lines = []
    used_stop_ids = set()

    for spec in CORRIDORS:
        paths = []
        ordered_ids = []
        seen_on_line = set()

        if spec.get("customRoute") in ("breeze-aeon-ice", "intermoda-the-breeze", "eastvara-loop-1", "eastvara-loop-2"):
            if spec["customRoute"] == "breeze-aeon-ice":
                paths, ordered_ids = build_breeze_aeon_ice(canonical_stops, nodes, ways, rels, west_graph)
            elif spec["customRoute"] == "intermoda-the-breeze":
                paths, ordered_ids = build_intermoda_the_breeze(canonical_stops, nodes, ways, rels, west_graph)
            elif west_graph is not None:
                loop_num = 1 if spec["customRoute"] == "eastvara-loop-1" else 2
                paths, ordered_ids = build_eastvara_loop(loop_num, canonical_stops, nodes, ways, rels, west_graph)
            for sid in ordered_ids:
                canonical_stops[sid]["lines"].append(spec["id"])
                used_stop_ids.add(sid)
            bsd_lines.append({
                "id": spec["id"],
                "mode": "bsd",
                "ref": spec["ref"],
                "displayName": spec["displayName"],
                "from": spec["from"],
                "to": spec["to"],
                "paths": paths,
                "stations": ordered_ids,
            })
            continue

        for rid in spec["relIds"]:
            rel = rels.get(rid)
            if not rel:
                print(f"WARN: rel/{rid} tidak ditemukan")
                continue
            chains = chain_relation_ways(rel, nodes, ways)
            for ch in chains:
                simp = simplify_path(ch)
                if len(simp) >= 2:
                    paths.append(simp)

            # Ambang 20.5 m terhadap titik halte OSM asli agar tiap arah jalan terpisah hanya menangkap halte di sisi jalannya
            # (mis. Edutown di sisi berangkat vs Central Business District di sisi balik) sekaligus menangkap Simpang Foresta & De Brassia.
            hits = project_stops_on_chains(chains, all_canon_list, max_dist_m=20.5)
            if rid == 13154330:
                gpo = next((s for s in all_canon_list if s["name"] == "Greenwich Park Office"), None)
                if gpo and all(s["id"] != gpo["id"] for _, _, s in hits):
                    hits.insert(0, (0.0, 0.0, gpo))
                # Pastikan De Park 1 (21.2 m di seberang De Park 2) juga tercakup pada koridor Greenwich - Sektor 1.3
                dp1 = next((s for s in all_canon_list if s["name"] == "De Park 1"), None)
                if dp1 and all(s["id"] != dp1["id"] for _, _, s in hits):
                    dp2_idx = next((i for i, (_, _, s) in enumerate(hits) if s["name"] == "De Park 2"), len(hits))
                    hits.insert(dp2_idx, (hits[dp2_idx - 1][0] if dp2_idx > 0 else 0.0, 21.2, dp1))
            if not ordered_ids:
                for _, _, st in hits:
                    if st["id"] not in seen_on_line:
                        seen_on_line.add(st["id"])
                        ordered_ids.append(st["id"])
            elif spec["loop"]:
                for _, _, st in hits:
                    if st["id"] not in seen_on_line:
                        seen_on_line.add(st["id"])
                        # Khusus Green Cove pada bsd-GS: sisipkan antara Navapark 1 & SWA 2 agar urutan rapi
                        if st["name"] == "Green Cove":
                            swa_idx = next(
                                (i for i, x in enumerate(ordered_ids) if canonical_stops[x]["name"] in ("SWA 2", "SWA")),
                                len(ordered_ids),
                            )
                            ordered_ids.insert(swa_idx, st["id"])
                        else:
                            ordered_ids.append(st["id"])
            else:
                for _, _, st in hits:
                    if st["id"] not in seen_on_line:
                        seen_on_line.add(st["id"])
                        # Sisipkan sebelum halte terdekat secara geografis agar terminus akhir tetap terjaga
                        best_i = min(
                            range(len(ordered_ids)),
                            key=lambda i: haversine(
                                (st["lat"], st["lng"]),
                                (canonical_stops[ordered_ids[i]]["lat"], canonical_stops[ordered_ids[i]]["lng"]),
                            ),
                        )
                        ordered_ids.insert(best_i, st["id"])

        for sid in ordered_ids:
            canonical_stops[sid]["lines"].append(spec["id"])
            used_stop_ids.add(sid)

        bsd_lines.append({
            "id": spec["id"],
            "mode": "bsd",
            "ref": spec["ref"],
            "displayName": spec["displayName"],
            "from": spec["from"],
            "to": spec["to"],
            "paths": paths,
            "stations": ordered_ids,
        })

    bsd_stations = sorted(
        [{k: v for k, v in canonical_stops[sid].items() if not k.startswith("_")} for sid in used_stop_ids],
        key=lambda s: s["name"],
    )

    # Gabungkan ke data/transit.json & js/data.js (ganti entri mode "bsd" lama bila sudah ada)
    with open(TRANSIT_JSON, encoding="utf-8") as f:
        transit = json.load(f)

    transit["lines"] = [l for l in transit["lines"] if l.get("mode") != "bsd"] + bsd_lines
    transit["stations"] = [s for s in transit["stations"] if s.get("mode") != "bsd"] + bsd_stations

    compact = json.dumps(transit, ensure_ascii=False, separators=(",", ":"))
    with open(TRANSIT_JSON, "w", encoding="utf-8") as f:
        f.write(compact)
    write_production_data_js(transit, DATA_JS)

    # Perbarui js/schedules.js untuk lin bsd-*
    with open(SCHEDULES_JS, encoding="utf-8") as f:
        sraw = f.read()
    sprefix = sraw[: sraw.index("{")]
    sched = json.loads(sraw[sraw.index("{") : sraw.rindex("}") + 1])

    opt_sched = {}
    if os.path.exists(SCHED_OPT_PATH):
        with open(SCHED_OPT_PATH, encoding="utf-8") as f:
            opt_sched = json.load(f)

    # Bersihkan entri bsd-* lama di schedules.js sebelum mengisi daftar koridor aktif
    for k in list(sched.keys()):
        if k.startswith("bsd-"):
            del sched[k]

    for spec in CORRIDORS:
        lid = spec["id"]
        custom = (opt_sched.get("routes") or {}).get(lid)
        if custom:
            dirs = []
            if custom.get("departures"):
                deps = sorted(custom["departures"])
                dirs.append({
                    "from": custom.get("from", spec["from"]),
                    "to": custom.get("to", spec["to"]),
                    "first": deps[0],
                    "last": deps[-1],
                    "hw": f"±{custom['headwayMin']} mnt" if custom.get("headwayMin") else None,
                    "peak": f"±{custom['peakMin']} mnt" if custom.get("peakMin") else None,
                    "n": len(deps),
                    "times": deps,
                })
            elif custom.get("first") and custom.get("last"):
                d_entry = {
                    "from": custom.get("from", spec["from"]),
                    "to": custom.get("to", spec["to"]),
                    "first": custom["first"],
                    "last": custom["last"],
                    "hw": f"{custom['headwayMin']} mnt" if custom.get("headwayMin") else None,
                }
                if custom.get("noDeparture"):
                    d_entry["noDep"] = f"{custom['noDeparture'][0]}–{custom['noDeparture'][1]} WIB"
                dirs.append(d_entry)

            if custom.get("returnDepartures"):
                rdeps = sorted(custom["returnDepartures"])
                dirs.append({
                    "from": custom.get("returnFrom", custom.get("to", spec["to"])),
                    "to": custom.get("returnTo", custom.get("from", spec["from"])),
                    "first": rdeps[0],
                    "last": rdeps[-1],
                    "hw": f"±{custom['headwayMin']} mnt" if custom.get("headwayMin") else None,
                    "peak": f"±{custom['peakMin']} mnt" if custom.get("peakMin") else None,
                    "n": len(rdeps),
                    "times": rdeps,
                })
            elif custom.get("returnFirst") and custom.get("returnLast"):
                rd_entry = {
                    "from": custom.get("returnFrom", custom.get("to", spec["to"])),
                    "to": custom.get("returnTo", custom.get("from", spec["from"])),
                    "first": custom["returnFirst"],
                    "last": custom["returnLast"],
                    "hw": f"{custom.get('returnHeadwayMin', custom.get('headwayMin'))} mnt"
                    if (custom.get("returnHeadwayMin") or custom.get("headwayMin"))
                    else None,
                }
                if custom.get("returnNoDeparture"):
                    rd_entry["noDep"] = f"{custom['returnNoDeparture'][0]}–{custom['returnNoDeparture'][1]} WIB"
                dirs.append(rd_entry)

            entry = {
                "src": f"{opt_sched.get('src', 'Informasi publik jadwal BSD Link')} · {opt_sched.get('fetched', '')}".strip(" ·"),
                "srcUrl": opt_sched.get("srcUrl", "https://www.bsdcity.com/access/shuttle-bus-bus-station/"),
                "groups": [
                    {
                        "day": custom.get("days", "Setiap hari"),
                        **({"dirs": dirs} if dirs else {
                            "lines": [
                                f"{custom.get('first', '')} – {custom.get('last', '')} WIB",
                                f"Estimasi headway ±{custom['headwayMin']} mnt" if custom.get("headwayMin") else "Tarif gratis",
                            ]
                        }),
                    }
                ],
                "note": custom.get("note", "Tarif gratis · Jadwal rencana (bukan realtime)."),
            }
            sched[lid] = entry
        else:
            sched[lid] = {
                "src": "OpenStreetMap (ODbL) · tag opening_hours relasi BSD Link",
                "srcUrl": "https://www.openstreetmap.org/copyright",
                "groups": [
                    {
                        "day": "Setiap hari",
                        "lines": [
                            spec["hours"],
                            "Tarif gratis (shuttle bus kawasan BSD City)",
                        ],
                    }
                ],
                "note": "Jam operasional bersumber dari OpenStreetMap (ODbL). Jadwal rinci per keberangkatan akan ditambahkan setelah jadwal resmi tersedia.",
            }

    bsd_sched_only = {k: sched[k] for k in sorted(sched) if k.startswith("bsd-")}
    prod_sched = filter_production_schedules(sched)
    with open(SCHEDULES_JS, "w", encoding="utf-8") as f:
        f.write(sprefix + json.dumps(prod_sched, ensure_ascii=False, indent=1) + ";\n")

    # Bangun timetable BSD Link & simpan terpisah ke data/bsdlink_compiled.json agar tidak mencemari bundel produksi
    bsd_tt_archive = {"lines": {}, "index": {}}
    if os.path.exists(TIMETABLES_JS) and opt_sched.get("routes"):
        with open(TIMETABLES_JS, encoding="utf-8") as f:
            traw = f.read()
        tprefix = traw[: traw.index("{")]
        tt = json.loads(traw[traw.index("{") : traw.rindex("}") + 1])
        synth = bsd_tt_archive

        # Bersihkan entri bsd-* lama sebelum membangun ulang
        for lid in list(synth["lines"].keys()):
            if lid.startswith("bsd-"):
                del synth["lines"][lid]
        for sid in list(synth["index"].keys()):
            if sid.startswith("bsd-"):
                del synth["index"][sid]
            else:
                synth["index"][sid] = [x for x in synth["index"][sid] if not str(x[0]).startswith("bsd-")]

        bus_mps = 22.0 / 3.6  # kecepatan rata-rata shuttle kawasan BSD (~22 km/jam)
        dwell_s = 30

        def build_offsets(stop_objs):
            offs = [0]
            for i in range(1, len(stop_objs)):
                d = haversine((stop_objs[i - 1]["lat"], stop_objs[i - 1]["lng"]), (stop_objs[i]["lat"], stop_objs[i]["lng"]))
                offs.append(offs[-1] + max(60, int(round(d / bus_mps + dwell_s))))
            return offs

        bsd_line_map = {l["id"]: l for l in bsd_lines}
        for spec in CORRIDORS:
            lid = spec["id"]
            custom = (opt_sched.get("routes") or {}).get(lid)
            line_obj = bsd_line_map.get(lid)
            if not custom or not line_obj:
                continue
            stop_objs = [canonical_stops[sid] for sid in line_obj["stations"] if sid in canonical_stops]
            if len(stop_objs) < 2:
                continue

            # Untuk bsd-D2, urutan halte di OSM berakhir di Terminal Intermoda BSD; balik untuk arah berangkat dari Intermoda
            if lid == "bsd-D2" and stop_objs[-1]["name"] == "Terminal Intermoda BSD":
                fwd_stops = list(reversed(stop_objs))
            else:
                fwd_stops = list(stop_objs)

            fwd_offs = build_offsets(fwd_stops)
            custom_offs = custom.get("stopOffsetsMin") or {}
            if custom_offs:
                fwd_offs = [
                    int(custom_offs[st["name"]]) * 60 if st["name"] in custom_offs else fwd_offs[i]
                    for i, st in enumerate(fwd_stops)
                ]
            # Untuk bsd-AS, jadwal departure berasal dari Terminal Intermoda BSD — geser anchor ke Intermoda
            if lid == "bsd-AS":
                inter_idx = next((i for i, s in enumerate(fwd_stops) if s["name"] == "Terminal Intermoda BSD"), 0)
                anchor = fwd_offs[inter_idx]
                fwd_offs = [max(0, o - anchor) for o in fwd_offs]

            dirs = []
            if custom.get("departures"):
                deps_sec = sorted(hhmm_to_sec(t) for t in custom["departures"])
                dirs.append({"to": custom.get("to", spec["to"]), "deps": {"all": deps_sec}})

                if custom.get("returnDepartures"):
                    ret_deps = sorted(hhmm_to_sec(t) for t in custom["returnDepartures"])
                    ret_to = custom.get("returnTo", custom.get("from", spec["from"]))
                    dirs.append({"to": ret_to, "deps": {"all": ret_deps}})
                    if custom.get("loop"):
                        # Koridor loop dua arah (mis. bsd-GS: Greenwich Park -> Sektor 1.3 -> Greenwich Park)
                        turn_name = custom.get("returnFrom", custom.get("to", spec["to"]))
                        turn_idx = next((i for i, s in enumerate(fwd_stops) if s["name"] == turn_name), len(fwd_stops) // 2)
                        for i in range(0, turn_idx):
                            synth["index"].setdefault(fwd_stops[i]["id"], []).append([lid, 0, fwd_offs[i]])
                        ret_stops = fwd_stops[turn_idx:]
                        ret_offs = build_offsets(ret_stops)
                        for i, st in enumerate(ret_stops):
                            synth["index"].setdefault(st["id"], []).append([lid, 1, ret_offs[i]])
                    else:
                        for i, st in enumerate(fwd_stops):
                            if i == len(fwd_stops) - 1:
                                continue
                            synth["index"].setdefault(st["id"], []).append([lid, 0, fwd_offs[i]])
                        rev_stops = list(reversed(fwd_stops))
                        rev_offs = build_offsets(rev_stops)
                        for i, st in enumerate(rev_stops):
                            if i == len(rev_stops) - 1:
                                continue
                            synth["index"].setdefault(st["id"], []).append([lid, 1, rev_offs[i]])
                else:
                    for i, st in enumerate(fwd_stops):
                        if not custom.get("loop") and i == len(fwd_stops) - 1:
                            continue
                        synth["index"].setdefault(st["id"], []).append([lid, 0, fwd_offs[i]])

                    # Arah balik untuk koridor non-loop tanpa daftar returnDepartures eksplisit (mis. Vanya Park)
                    if not custom.get("loop"):
                        rev_stops = list(reversed(fwd_stops))
                        rev_offs = build_offsets(rev_stops)
                        ret_shift = int(custom.get("returnOffsetMin", 25)) * 60
                        ret_deps = [t + ret_shift for t in deps_sec]
                        dirs.append({"to": custom.get("from", spec["from"]), "deps": {"all": ret_deps}})
                        for i, st in enumerate(rev_stops):
                            if i == len(rev_stops) - 1:
                                continue
                            synth["index"].setdefault(st["id"], []).append([lid, 1, rev_offs[i]])
            elif custom.get("first") and custom.get("last"):
                def make_windows(first_s, last_s, hw_min, no_dep=None, resume_s=None):
                    s0 = hhmm_to_sec(first_s)
                    e0 = hhmm_to_sec(last_s)
                    hw = int(hw_min) * 60
                    if no_dep and len(no_dep) == 2:
                        b0 = hhmm_to_sec(no_dep[0])
                        b1 = hhmm_to_sec(no_dep[1])
                        r0 = hhmm_to_sec(resume_s) if resume_s else (b1 + 60)
                        wins = []
                        if b0 - 60 >= s0:
                            wins.append([s0, min(e0, b0 - 60), hw])
                        if r0 <= e0:
                            wins.append([r0, e0, hw])
                        return wins
                    return [[s0, e0, hw]]

                fwd_wins = make_windows(
                    custom["first"],
                    custom["last"],
                    custom.get("headwayMin", 75),
                    custom.get("noDeparture"),
                    custom.get("resumeAfterBreak"),
                )
                dirs.append({"to": custom.get("to", spec["to"]), "win": {"all": fwd_wins}})
                for i, st in enumerate(fwd_stops):
                    if not custom.get("loop") and i == len(fwd_stops) - 1:
                        continue
                    synth["index"].setdefault(st["id"], []).append([lid, 0, fwd_offs[i]])

                if custom.get("returnFirst") and custom.get("returnLast"):
                    ret_wins = make_windows(
                        custom["returnFirst"],
                        custom["returnLast"],
                        custom.get("returnHeadwayMin", custom.get("headwayMin", 70)),
                        custom.get("returnNoDeparture"),
                        custom.get("returnResumeAfterBreak"),
                    )
                    ret_to = custom.get("returnTo", custom.get("from", spec["from"]))
                    dirs.append({"to": ret_to, "win": {"all": ret_wins}})
                    rev_stops = list(reversed(fwd_stops))
                    rev_offs = build_offsets(rev_stops)
                    for i, st in enumerate(rev_stops):
                        if i == len(rev_stops) - 1:
                            continue
                        synth["index"].setdefault(st["id"], []).append([lid, 1, rev_offs[i]])

            if dirs:
                synth["lines"][lid] = {"dirs": dirs}

        prod_tt = filter_production_timetables(tt)
        with open(TIMETABLES_JS, "w", encoding="utf-8") as f:
            f.write(tprefix + json.dumps(prod_tt, ensure_ascii=False, separators=(",", ":")) + ";\n")
        bsd_compiled_path = os.path.join(ROOT, "data", "bsdlink_compiled.json")
        with open(bsd_compiled_path, "w", encoding="utf-8") as f:
            json.dump(
                {"schedules": bsd_sched_only, "timetables": {"synth": bsd_tt_archive}},
                f,
                ensure_ascii=False,
                separators=(",", ":"),
            )
        print(f"OK arsip BSD Link ({len(bsd_tt_archive['lines'])} koridor) -> {bsd_compiled_path}")

    print(f"OK: {len(bsd_lines)} koridor BSD Link, {len(bsd_stations)} halte unik")
    for l in bsd_lines:
        names = [canonical_stops[sid]["name"] for sid in l["stations"]]
        print(f"  {l['id']} ({l['displayName']}): {len(l['paths'])} path, {len(names)} halte -> {' -> '.join(names[:6])} ... -> {names[-1]}")


if __name__ == "__main__":
    main()
