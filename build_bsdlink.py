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
import json
import math
import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))
OSM_PATH = os.path.join(ROOT, "data", "bsdlink_osm.json")
SCHED_OPT_PATH = os.path.join(ROOT, "data", "bsdlink_schedule.json")
TRANSIT_JSON = os.path.join(ROOT, "data", "transit.json")
DATA_JS = os.path.join(ROOT, "js", "data.js")
SCHEDULES_JS = os.path.join(ROOT, "js", "schedules.js")
TIMETABLES_JS = os.path.join(ROOT, "js", "timetables.js")


def hhmm_to_sec(s: str) -> int:
    h, m = (int(x) for x in s.strip().split(":"))
    return h * 3600 + m * 60

# Definisi 5 koridor resmi BSD Link yang tersedia lengkap pada relasi OpenStreetMap.
# Setiap koridor menggabungkan relasi arah pergi + pulang dari OSM.
CORRIDORS = [
    {
        "id": "bsd-D1",
        "ref": "D1",
        "displayName": "Intermoda – De Park 1",
        "from": "Terminal Intermoda BSD",
        "to": "De Park / The Breeze",
        "relIds": [13154339, 13154338],
        "loop": True,
        "hours": "05:30 – 21:10 WIB",
    },
    {
        "id": "bsd-D2",
        "ref": "D2",
        "displayName": "De Park 2 – Intermoda",
        "from": "De Park (De Frangipani)",
        "to": "Terminal Intermoda BSD",
        "relIds": [13154336],
        "loop": False,
        "hours": "05:30 – 21:13 WIB",
    },
    {
        "id": "bsd-VP",
        "ref": "VP",
        "displayName": "Intermoda – Vanya Park",
        "from": "Terminal Intermoda BSD",
        "to": "Vanya Park",
        "relIds": [13154340, 13154341],
        "loop": False,
        "hours": "05:15 – 21:29 WIB",
    },
    {
        "id": "bsd-AS",
        "ref": "AS",
        "displayName": "The Avani – Sektor 1.3",
        "from": "The Avani (Chadna)",
        "to": "Sektor 1.3 (Griyaloka)",
        "relIds": [13154332, 13154333],
        "loop": False,
        "hours": "05:00 – 20:25 WIB",
    },
    {
        "id": "bsd-GS",
        "ref": "GS",
        "displayName": "Greenwich Park – Sektor 1.3",
        "from": "Greenwich Park Office",
        "to": "Sektor 1.3 (Griyaloka)",
        "relIds": [13154330, 13154331],
        "loop": True,
        "hours": "05:00 – 20:29 WIB",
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
        "hours": "10:00 – 20:00 WIB",
    },
]

# Penyatuan hanya untuk halte bernomor berpasangan dengan nama dasar yang sama
# (mis. Simplicity 1 & 2, Q-Big 1/2/3). Halte dengan nama berbeda di sisi jalan berlawanan
# (seperti Edutown vs Central Business District, Astra vs BCA, De Maja vs De Brassia)
# tetap dipisah sesuai daftar halte resmi BSD Link.
CANONICAL_NAME = {
    "Terminal Shuttle Bus Trans BSD": "Terminal Intermoda BSD",
    "Griyaloka 1": "Sektor 1.3 (Griyaloka)",
    "Griyaloka 2": "Sektor 1.3 (Griyaloka)",
    "Simplicity 1": "Simplicity",
    "Simplicity 2": "Simplicity",
    "ICE 1": "ICE BSD",
    "ICE 5": "ICE BSD",
    "The Mozia 1": "The Mozia",
    "The Mozia 2": "The Mozia",
    "Grand Lucky 1": "Grand Lucky",
    "Grand Lucky 2": "Grand Lucky",
    "De Heliconia 1": "De Heliconia",
    "De Heliconia 2": "De Heliconia",
    "De Park 1": "De Park",
    "De Park 2": "De Park",
    "Jadeite 1": "Jadeite",
    "Jadeite 2": "Jadeite",
    "Greenwich 1": "Greenwich Park",
    "Greenwich 2": "Greenwich Park",
    "Q-Big 1": "Q-Big",
    "Q-Big 2": "Q-Big",
    "Q-Big 3": "Q-Big",
    "Casa de Parco 1": "Casa de Parco",
    "Casa de Parco 2": "Casa de Parco",
    "Digital Hub 1": "Digital Hub",
    "Digital Hub 2": "Digital Hub",
    "GOP 1": "Green Office Park (GOP)",
    "GOP 2": "Green Office Park (GOP)",
    "SWA 1": "SWA",
    "SWA 2": "SWA",
    "Santa Ursula": "Santa Ursula",
    "Santa Ursula 2": "Santa Ursula",
    "Studento 1": "Studento",
    "Studento 2": "Studento",
    "Foresta 1": "Foresta 1",
    "Foresta 2": "Foresta 2",
    "Chadna": "The Avani (Chadna)",
    "Pasar Modern": "Pasar Modern BSD",
    "Extreme Park": "BSD Extreme Park",
    "AEON": "AEON Mall BSD",
    "AEON 2": "AEON Mall BSD",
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
    if len(pts) <= 2:
        return pts
    out = [pts[0]]
    for p in pts[1:-1]:
        if haversine(out[-1], p) >= min_step_m:
            out.append(p)
    out.append(pts[-1])
    return out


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
    flat = [p for ch in chains for p in ch]
    if len(flat) < 2:
        return []
    i1 = min(range(len(flat)), key=lambda i: haversine(flat[i], p1))
    i2 = min(range(len(flat)), key=lambda i: haversine(flat[i], p2))
    seg = flat[i1 : i2 + 1] if i1 <= i2 else list(reversed(flat[i2 : i1 + 1]))
    return simplify_path(seg)


def build_breeze_aeon_ice(canonical_stops, nodes, ways, rels):
    """Susun koridor The Breeze – AEON Mall BSD – ICE BSD memakai irisan jalan OSM
    yang sudah ada ditambah segmen penghubung halte OSM di depan AEON Mall & ICE 2/6."""
    by_name = {s["name"]: s for s in canonical_stops.values()}
    stop_names = [
        "The Breeze",
        "SML Plaza",
        "CBD Timur 1",
        "Green Office Park (GOP)",
        "AEON Mall BSD",
        "Edutown",
        "ICE BSD",
        "ICE 6",
        "ICE 2",
        "ICE Business Park",
        "Central Business District",
        "Green Cove",
    ]
    ordered_ids = [by_name[n]["id"] for n in stop_names if n in by_name]

    def pt(name):
        s = by_name[name]
        return [round(s["lat"], 5), round(s["lng"], 5)]

    paths = []
    if 13154332 in rels and 13154333 in rels and 13154340 in rels:
        ch_as_out = chain_relation_ways(rels[13154332], nodes, ways)
        ch_as_in = chain_relation_ways(rels[13154333], nodes, ways)
        ch_vp_out = chain_relation_ways(rels[13154340], nodes, ways)

        # 1. The Breeze -> SML Plaza -> CBD Timur 1 -> GOP (irisan OSM) -> belok masuk AEON Mall BSD -> Edutown
        breeze_to_gop = slice_between(ch_as_out, pt("The Breeze"), pt("Green Office Park (GOP)"))
        if breeze_to_gop:
            paths.append(breeze_to_gop + [pt("AEON Mall BSD"), pt("Edutown")])

        # 2. Edutown -> ICE BSD (irisan OSM) -> ICE 6 -> ICE 2 -> ICE Business Park -> Central Business District -> AEON Mall BSD
        edu_to_ice = slice_between(ch_vp_out, pt("Edutown"), pt("ICE BSD"))
        if edu_to_ice:
            paths.append(
                edu_to_ice
                + [
                    pt("ICE 6"),
                    pt("ICE 2"),
                    pt("ICE Business Park"),
                    [-6.30502, 106.64144],  # titik simpang Jl. BSD Raya Utama dari OSM
                    pt("Central Business District"),
                    pt("AEON Mall BSD"),
                ]
            )

        # 3. Central Business District -> Green Cove (irisan OSM) -> The Breeze
        cbd_to_gc = slice_between(ch_as_in, pt("Central Business District"), pt("Green Cove"))
        if cbd_to_gc:
            paths.append(cbd_to_gc + [pt("The Breeze")])
    else:
        paths.append([pt(n) for n in stop_names if n in by_name] + [pt("The Breeze")])

    return paths, ordered_ids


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
        cname = CANONICAL_NAME.get(n["tags"]["name"], n["tags"]["name"])
        grouped.setdefault(cname, []).append(n)

    canonical_stops = {}
    for cname, members in grouped.items():
        # Pilih ID terkecil yang stabil & pakai koordinat halte utama asli (bukan rata-rata agar tetap menempel di jalan)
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

    bsd_lines = []
    used_stop_ids = set()

    for spec in CORRIDORS:
        paths = []
        ordered_ids = []
        seen_on_line = set()

        if spec.get("customRoute") == "breeze-aeon-ice":
            paths, ordered_ids = build_breeze_aeon_ice(canonical_stops, nodes, ways, rels)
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

            # Ambang 19.5 m terhadap titik halte OSM asli agar tiap arah jalan terpisah hanya menangkap halte di sisi jalannya
            # (mis. Edutown di sisi berangkat vs Central Business District di sisi balik) sekaligus menjaga halte seperti Q-Big & Eka Hospital.
            hits = project_stops_on_chains(chains, all_canon_list, max_dist_m=19.5)
            if rid == 13154330:
                gpo = next((s for s in all_canon_list if s["name"] == "Greenwich Park Office"), None)
                if gpo and all(s["id"] != gpo["id"] for _, _, s in hits):
                    hits.insert(0, (0.0, 0.0, gpo))
            if not ordered_ids:
                for _, _, st in hits:
                    if st["id"] not in seen_on_line:
                        seen_on_line.add(st["id"])
                        ordered_ids.append(st["id"])
            elif spec["loop"]:
                for _, _, st in hits:
                    if st["id"] not in seen_on_line:
                        seen_on_line.add(st["id"])
                        # Khusus Green Cove pada bsd-GS: sisipkan antara Nava Park & SWA agar urutan rapi
                        if st["name"] == "Green Cove":
                            swa_idx = next(
                                (i for i, x in enumerate(ordered_ids) if canonical_stops[x]["name"] == "SWA"),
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
    with open(DATA_JS, "w", encoding="utf-8") as f:
        f.write("window.TRANSIT_DATA=" + compact + ";\n")

    # Perbarui js/schedules.js untuk lin bsd-*
    with open(SCHEDULES_JS, encoding="utf-8") as f:
        sraw = f.read()
    sprefix = sraw[: sraw.index("{")]
    sched = json.loads(sraw[sraw.index("{") : sraw.rindex("}") + 1])

    opt_sched = {}
    if os.path.exists(SCHED_OPT_PATH):
        with open(SCHED_OPT_PATH, encoding="utf-8") as f:
            opt_sched = json.load(f)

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

    ordered_sched = {"_meta": sched["_meta"], **{k: sched[k] for k in sorted(sched) if k != "_meta"}}
    with open(SCHEDULES_JS, "w", encoding="utf-8") as f:
        f.write(sprefix + json.dumps(ordered_sched, ensure_ascii=False, indent=1) + ";\n")

    # Perbarui js/timetables.js (synth.lines & synth.index untuk bsd-*)
    if os.path.exists(TIMETABLES_JS) and opt_sched.get("routes"):
        with open(TIMETABLES_JS, encoding="utf-8") as f:
            traw = f.read()
        tprefix = traw[: traw.index("{")]
        tt = json.loads(traw[traw.index("{") : traw.rindex("}") + 1])
        synth = tt.setdefault("synth", {"lines": {}, "index": {}})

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
            # Untuk bsd-AS, jadwal departure berasal dari Terminal Intermoda BSD (stop #3) — geser anchor ke Intermoda
            if lid == "bsd-AS":
                inter_idx = next((i for i, s in enumerate(fwd_stops) if s["name"] == "Terminal Intermoda BSD"), 0)
                anchor = fwd_offs[inter_idx]
                fwd_offs = [max(0, o - anchor) for o in fwd_offs]

            dirs = []
            if custom.get("departures"):
                deps_sec = sorted(hhmm_to_sec(t) for t in custom["departures"])
                dirs.append({"to": custom.get("to", spec["to"]), "deps": {"all": deps_sec}})
                for i, st in enumerate(fwd_stops):
                    if not custom.get("loop") and i == len(fwd_stops) - 1:
                        continue
                    synth["index"].setdefault(st["id"], []).append([lid, 0, fwd_offs[i]])

                # Arah balik untuk koridor non-loop (mis. Vanya Park -> Intermoda, Sektor 1.3 -> Avani/Intermoda)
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
                s0 = hhmm_to_sec(custom["first"])
                e0 = hhmm_to_sec(custom["last"])
                hw = int(custom.get("headwayMin", 45)) * 60
                dirs.append({"to": custom.get("to", spec["to"]), "win": {"all": [[s0, e0, hw]]}})
                for i, st in enumerate(fwd_stops):
                    synth["index"].setdefault(st["id"], []).append([lid, 0, fwd_offs[i]])

            if dirs:
                synth["lines"][lid] = {"dirs": dirs}

        with open(TIMETABLES_JS, "w", encoding="utf-8") as f:
            f.write(tprefix + json.dumps(tt, ensure_ascii=False, separators=(",", ":")) + ";\n")
        print(f"OK timetables: {sum(1 for k in synth['lines'] if k.startswith('bsd-'))} koridor BSD Link di {TIMETABLES_JS}")

    print(f"OK: {len(bsd_lines)} koridor BSD Link, {len(bsd_stations)} halte unik")
    for l in bsd_lines:
        names = [canonical_stops[sid]["name"] for sid in l["stations"]]
        print(f"  {l['id']} ({l['displayName']}): {len(l['paths'])} path, {len(names)} halte -> {' -> '.join(names[:6])} ... -> {names[-1]}")


if __name__ == "__main__":
    main()
