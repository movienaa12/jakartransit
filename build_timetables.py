# -*- coding: utf-8 -*-
"""
Membangun js/timetables.js (window.TRANSIT_TIMETABLES) — tabel jadwal level
per-perjalanan (trip) untuk papan keberangkatan per stasiun.

Sumber:
  1. KRL  : snapshot papan keberangkatan resmi KCI dari github.com/open-krl/pipeline
           (capture 7 = weekday 2026-10-12, capture 6 = sunday 2026-10-11,
            93 stasiun) — trip direkonstruksi dari gabungan board antar-stasiun.
  2. TJ   : GTFS resmi TransJakarta (gtfs_tj/ hasil ekstraksi file_gtfs.zip)
           — pola perjalanan + jendela frequencies (tanpa expand).
  3. Sintetis (MRT, LRT Jakarta, LRT Jabodebek, KRL Bandara):
           jam operasi/headway dari js/schedules.js (kanal resmi operator),
           offset antar-stasiun diestimasi dari geometri rute (kecepatan + dwell).

Input lokal saja (tanpa jaringan). Jalankan:
    python -u build_timetables.py

Output: js/timetables.js
"""
import csv
import json
import math
import os
import re
import statistics
from collections import defaultdict

ROOT = os.path.dirname(os.path.abspath(__file__))
TEMP = r"C:\Users\Fathan\AppData\Local\Temp\opencode\jakarta-transit"
GTFS = os.path.join(TEMP, "gtfs_tj")
KRLCAP = os.path.join(TEMP, "open-krl-pipeline", "data", "raw", "2", "captures")
TRANSIT = os.path.join(ROOT, "data", "transit.json")
OUT = os.path.join(ROOT, "js", "timetables.js")

ASOF_KRL_WD = "12 Okt 2026"
ASOF_KRL_SU = "11 Okt 2026"
ASOF_TJ = "16 Nov 2026"

TJ_OUR_REFS = ["1", "10", "10H", "11", "12", "13", "13B", "14", "2", "2A", "3",
               "3F", "3H", "4", "4D", "5", "5C", "6", "6A", "6B", "6V", "7",
               "7F", "8", "9", "9A", "9C", "9N", "L13E"]

KA_LINE = {
    "COMMUTER LINE BOGOR": "krl-B",
    "COMMUTER LINE CIKARANG": "krl-C",
    "COMMUTER LINE TANGERANG": "krl-T",
    "COMMUTER LINE RANGKASBITUNG": "krl-R",
    "COMMUTER LINE TANJUNGPRIUK": "krl-TP",
    "COMMUTER LINE WALAHAR": "krl-LW",
    "COMMUTERLINE MERAK": "krl-LM",
    # "COMMUTER LINE JATILUHUR" tidak ada di peta — dibuang
}

# lin sintetis: lineId -> (kecepatan km/jam, dwell detik, parameter jendela)
SYNTH_SPEED = {
    "mrt-M": (45.0, 30),
    "lrt-S": (40.0, 30),
    "lrt-BK": (45.0, 30),
    "lrt-CB": (45.0, 30),
    "krl-A": (55.0, 60),
}

log = {"krl_unmatched_stn": [], "krl_dest_raw": set(), "tj_unmatched": [],
       "tj_far_match": [], "synth_missing": [], "krl_codes_no_station": [],
       "synth_far": []}


def norm(name: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", str(name).upper())


def t2s(t: str) -> int:
    h, m, s = (int(x) for x in t.split(":"))
    return h * 3600 + m * 60 + s


def haversine(a, b) -> float:
    R = 6371000.0
    la1, lo1, la2, lo2 = map(math.radians, [a[0], a[1], b[0], b[1]])
    dla, dlo = la2 - la1, lo2 - lo1
    h = math.sin(dla / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin(dlo / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))


def titleize(s: str) -> str:
    fixes = {
        "JAKARTAKOTA": "Jakarta Kota", "KAMPUNGBANDAN": "Kampung Bandan",
        "TANJUNGPRIUK": "Tanjung Priok", "PSENGSEN": "Pasar Senen",
        "PASARSENEN": "Pasar Senen", "RANGKASBITUNG": "Rangkasbitung",
        "DUKUHATAS": "Dukuh Atas", "BNI CITY": "BNI City",
    }
    up = str(s).strip().upper()
    if up in fixes:
        return fixes[up]
    return " ".join(w.capitalize() for w in up.split())


# ═══════════════════════════════════════════════════════════════
# Data dasar peta kita
# ═══════════════════════════════════════════════════════════════

def load_transit():
    with open(TRANSIT, encoding="utf-8") as f:
        d = json.load(f)
    stn = {s["id"]: s for s in d["stations"]}
    line = {l["id"]: l for l in d["lines"]}
    return stn, line


# ═══════════════════════════════════════════════════════════════
# 1) KRL — rekonstruksi trip dari board KCI
# ═══════════════════════════════════════════════════════════════

def build_krl(stn_by_id, line_by_id):
    # peta nama KCI -> id stasiun kita
    kci_stn = {}
    with open(os.path.join(KRLCAP, "7", "stations.json"), encoding="utf-8") as f:
        master = json.load(f)
    master = master if isinstance(master, list) else master.get("data", [])
    for s in master:
        kci_stn[s["sta_id"]] = s["sta_name"]

    our_krl = {norm(s["name"]): sid for sid, s in stn_by_id.items()
               if s["mode"] == "krl" or "krl" in (s.get("modes") or [])}
    code_of = {}      # our station id -> kci code
    # alias nama resmi KCI -> nama di peta kita
    KCI_ALIAS = {"UI": "Universitas Indonesia", "UP": "Universitas Pancasila",
                 "TPK": "Tanjung Priuk"}
    name_to_id = {s["name"]: sid for sid, s in stn_by_id.items()}
    for code, name in kci_stn.items():
        n = norm(name)
        if n in our_krl and our_krl[n] not in code_of:
            code_of[our_krl[n]] = code
    for code, our_name in KCI_ALIAS.items():
        if code in kci_stn and our_name in name_to_id:
            code_of[name_to_id[our_name]] = code
    matched_codes = set(code_of.values())
    for sid, s in stn_by_id.items():
        if (s["mode"] == "krl" or "krl" in (s.get("modes") or [])) and sid not in code_of:
            log["krl_unmatched_stn"].append(s["name"])

    our_line_ids = set(line_by_id)

    def read_capture(cap):
        base = os.path.join(KRLCAP, str(cap), "boards")
        trains = defaultdict(list)
        for fn in sorted(os.listdir(base)):
            if not fn.endswith(".json"):
                continue
            code = fn[:-5]
            with open(os.path.join(base, fn), encoding="utf-8") as f:
                rows = json.load(f).get("data", [])
            for r in rows:
                ka = r.get("ka_name", "")
                lid = KA_LINE.get(ka)
                if lid is None or lid not in our_line_ids:
                    continue
                if not r.get("time_est"):
                    continue
                trains[r["train_id"]].append(
                    (code, t2s(r["time_est"]), lid, r.get("dest", "")))
        # bersihkan: dedupe stasiun, urutkan waktu
        clean = {}
        for tid, rows in trains.items():
            seen, seq = set(), []
            for code, sec, lid, dest in sorted(rows, key=lambda x: x[1]):
                if code in seen:
                    continue
                seen.add(code)
                seq.append((code, sec, lid, dest))
            if seq:
                clean[tid] = seq
        return clean

    caps = {"weekday": read_capture(7), "sunday": read_capture(6)}

    # gabungkan pola lintasan (identik utk semua hari)
    pat_key_to_idx = {}
    patterns = []            # [[code, off, code, off, ...]]
    pat_codes = []           # [[code,...]]
    pat_trains = {"weekday": defaultdict(list), "sunday": defaultdict(list)}
    dest_vals = set()

    for day, trains in caps.items():
        for tid, seq in trains.items():
            key = tuple(c for c, _, _, _ in seq)
            if key not in pat_key_to_idx:
                pat_key_to_idx[key] = len(patterns)
                pat_codes.append(list(key))
                patterns.append(None)  # diisi setelah semua train terkumpul
            p = pat_key_to_idx[key]
            start = seq[0][1]
            dest = seq[0][3] or seq[-1][0]   # field dest resmi (pola bisa terpotong)
            dest_vals.add(dest)
            pat_trains[day][p].append(
                [start, seq[0][2], dest, tid])

    # tabel stasiun (kode perantara juga ikut) — dibangun dulu agar pola
    # bisa disimpan sebagai indeks tabel (lebih ringkas utk JSON)
    stn_table, stn_idx = [], {}
    for codes in pat_codes:
        for c in codes:
            if c not in stn_idx:
                stn_idx[c] = len(stn_table)
                stn_table.append(c)

    # offset median per posisi pola (gabungan kedua hari)
    offsets = defaultdict(lambda: defaultdict(list))
    for day, trains in caps.items():
        for tid, seq in trains.items():
            p = pat_key_to_idx[tuple(c for c, _, _, _ in seq)]
            start = seq[0][1]
            for i, (_, sec, _, _) in enumerate(seq):
                offsets[p][i].append(sec - start)
    for p, per_pos in offsets.items():
        flat = []
        for i in range(len(pat_codes[p])):
            flat += [stn_idx[pat_codes[p][i]],
                     int(round(statistics.median(per_pos[i])))]
        patterns[p] = flat
    # id stasiun kita -> indeks (untuk query papan)
    our_idx = {}
    for sid, code in code_of.items():
        if code in stn_idx:
            our_idx[sid] = stn_idx[code]

    # nama tujuan: cocokkan nilai dest (nama KCI huruf besar tanpa spasi) dgn master
    dest_by_norm = {}
    for code, name in kci_stn.items():
        disp = None
        for sid, c in code_of.items():
            if c == code:
                disp = stn_by_id[sid]["name"]
                break
        dest_by_norm[norm(name)] = disp or titleize(name)

    def dest_display(val):
        base, sep, via = str(val).partition(" VIA ")
        disp = dest_by_norm.get(norm(base)) or titleize(base)
        if sep:
            vcode = via.strip().upper()
            vname = titleize(kci_stn.get(vcode, vcode))
            disp = f"{disp} via {vname}"
        return disp

    dest_names = {v: dest_display(v) for v in sorted(dest_vals)}

    line_ids = sorted({t[2] for day in caps.values() for seq in day.values()
                       for t in seq})
    line_pos = {lid: i for i, lid in enumerate(line_ids)}

    out = {
        "lines": line_ids,
        "stn": stn_table,
        "ourIdx": our_idx,
        "patterns": patterns,
        "patTrains": {},
        "dest": dest_names,
        "snapshots": {"weekday": ASOF_KRL_WD, "sunday": ASOF_KRL_SU},
    }
    for day in ("weekday", "sunday"):
        per_pat = []
        for p in range(len(patterns)):
            rows = sorted(pat_trains[day].get(p, []))
            per_pat.append([[start, line_pos[lid], dest, tid]
                            for start, lid, dest, tid in rows])
        out["patTrains"][day] = per_pat
    return out


# ═══════════════════════════════════════════════════════════════
# 2) TransJakarta — pola + jendela frequencies dari GTFS
# ═══════════════════════════════════════════════════════════════

def build_tj(stn_by_id):
    def rd(name):
        with open(os.path.join(GTFS, name), encoding="utf-8-sig", newline="") as f:
            return list(csv.DictReader(f))

    routes, trips, stop_times, calendar, freqs, stops = (
        rd("routes.txt"), rd("trips.txt"), rd("stop_times.txt"),
        rd("calendar.txt"), rd("frequencies.txt"), rd("stops.txt"))

    by_short = defaultdict(list)
    for r in routes:
        by_short[r["route_short_name"]].append(r["route_id"])
    our_rids = {}
    for ref in TJ_OUR_REFS:
        cand = by_short.get(ref, [])
        if cand:
            our_rids[ref if ref in cand else cand[0]] = "tj-" + ref

    st_by_trip = defaultdict(list)
    for s in stop_times:
        st_by_trip[s["trip_id"]].append(
            (int(s["stop_sequence"]), s["stop_id"],
             t2s(s["departure_time"] or s["arrival_time"] or "00:00:00")))
    for k in st_by_trip:
        st_by_trip[k].sort()

    freq_by_trip = defaultdict(list)
    clamped = 0
    for f in freqs:
        st, en = t2s(f["start_time"]), t2s(f["end_time"])
        if st == 0:
            st = 5 * 3600          # normalisasi window penuh (lihat build_schedules)
            clamped += 1
        hw = int(f["headway_secs"])
        if hw > 0:
            freq_by_trip[f["trip_id"]].append((st, en, hw))

    trip_meta = {t["trip_id"]: (t["route_id"], t["service_id"]) for t in trips}

    svc = {}
    for c in calendar:
        svc[c["service_id"]] = (
            [int(c[k]) for k in ("monday", "tuesday", "wednesday", "thursday",
                                 "friday", "saturday", "sunday")],
            c["start_date"], c["end_date"])

    def active(dows, ref_iso):
        ref = ref_iso.replace("-", "")
        return {sid for sid, (d, s, e) in svc.items()
                if s <= ref <= e and all(d[x] for x in dows)}

    DAYREF = [(0, [0, 1, 2, 3, 4], "2026-11-16"),
              (1, [5], "2026-11-21"),
              (2, [6], "2026-11-15")]
    act = [active(dows, ref) for _, dows, ref in DAYREF]

    # stop GTFS yang dipakai rute kita + koordinat
    our_trips = [tid for tid, (rid, _) in trip_meta.items() if rid in our_rids]
    used_stops = {row[1] for tid in our_trips for row in st_by_trip[tid]}
    gtfs_stops = {s["stop_id"]: s for s in stops if s["stop_id"] in used_stops}

    # cocokkan stasiun halte TJ kita <-> stop GTFS (jarak <=150 m);
    # stnMap menyimpan stop_id langsung agar sejajar dgn key stopIndex
    stn_map = {}
    for sid, s in stn_by_id.items():
        if s["mode"] != "tj":
            continue
        best = []
        for gid, gs in gtfs_stops.items():
            d = haversine((s["lat"], s["lng"]),
                          (float(gs["stop_lat"]), float(gs["stop_lon"])))
            if d <= 150:
                best.append((d, gid))
        if best:
            stn_map[sid] = sorted({g for _, g in best})
            if max(d for d, _ in best) > 100:
                log["tj_far_match"].append(
                    (s["name"], round(max(d for d, _ in best))))
        else:
            log["tj_unmatched"].append(s["name"])

    # pola: (ref, urutan stop) -> jendela per hari
    pat_idx = {}
    patterns, pat_line, pat_dest, pat_win = [], [], [], []

    def clean_dest(name):
        return re.sub(r"\s+Arah (Utara|Selatan|Timur|Barat)$", "", name)

    for tid in our_trips:
        rid, sid_svc = trip_meta[tid]
        ref = our_rids[rid]
        rows = st_by_trip[tid]
        if not rows:
            continue
        t0 = rows[0][2]
        seq = tuple(r[1] for r in rows)
        key = (ref, seq)
        if key not in pat_idx:
            pat_idx[key] = len(patterns)
            p = len(patterns)
            patterns.append([])
            for i, r in enumerate(rows):
                patterns[p] += [r[1], r[2] - t0]
            pat_line.append(ref)
            pat_dest.append(clean_dest(gtfs_stops[rows[-1][1]]["stop_name"]))
            pat_win.append([set(), set(), set()])
        p = pat_idx[key]
        wins = freq_by_trip.get(tid)
        if not wins:
            wins = [(t0, t0, 3600)]
        for gi in range(3):
            if sid_svc not in act[gi]:
                continue
            for w in wins:
                pat_win[p][gi].add(w)

    stop_index = defaultdict(list)
    for p, flat in enumerate(patterns):
        for i in range(0, len(flat), 2):
            stop_index[flat[i]].append([p, flat[i + 1]])

    return {
        "stnMap": stn_map,
        "patterns": patterns,
        "line": pat_line,
        "dest": pat_dest,
        "win": [[[list(w) for w in sorted(ws)] for ws in per]
                for per in pat_win],
        "stopIndex": {k: v for k, v in stop_index.items()},
    }, clamped


# ═══════════════════════════════════════════════════════════════
# 3) Sintetis MRT / LRT / KRL Bandara
# ═══════════════════════════════════════════════════════════════

def _proj_seg(a, b, p):
    """proyeksi titik p ke segmen a-b -> (jarak meter, parameter t 0..1)."""
    lat0 = math.radians((a[0] + b[0]) / 2)
    c = math.cos(lat0)
    ax, ay = a[1] * c, a[0]
    bx, by = b[1] * c, b[0]
    px, py = p[1] * c, p[0]
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        t = 0.0
    else:
        t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) /
                (dx * dx + dy * dy)))
    cx, cy = ax + t * dx, ay + t * dy
    return math.hypot(px - cx, py - cy) * 111000.0, t


def _trunc_loop(path):
    """Potong jalur tertutup (out-and-back) di titik baliknya.
    Geometri OSM utk lin kita tersimpan bolak-balik: ujung kembali ke awal.
    Titik balik = argmax jarak geodesik dari awal (simpangan ujung), lalu
    sisa leg pulang dibuang dengan margin 400 m."""
    if len(path) < 10 or haversine(path[0], path[-1]) > 1500:
        return path
    ds = [haversine(path[0], p) for p in path]
    mi = max(range(len(ds)), key=lambda i: ds[i])
    maxd = ds[mi]
    if maxd < 1000 or mi > len(path) * 0.9:
        return path
    cut = len(path)
    for i in range(mi + 1, len(path)):
        if ds[i] < maxd - 400:
            cut = i
            break
    return path[:max(mi + 1, cut)]


def _chain_paths(paths, stations):
    """Gabungkan potongan geometri (beberapa `paths`) mengikuti rute:
    mulai dari potongan terdekat stasiun pertama, sambung potongan yang
    ujungnya dekat titik akhir berjalan (maks 2 km), membalik orientasi
    bila perlu."""
    pieces = [_trunc_loop(p) for p in paths]
    used = [False] * len(pieces)
    st0 = (stations[0]["lat"], stations[0]["lng"])

    def pick(point):
        best = None
        for i, pc in enumerate(pieces):
            if used[i]:
                continue
            d0, d1 = haversine(pc[0], point), haversine(pc[-1], point)
            if best is None or min(d0, d1) < best[0]:
                best = (min(d0, d1), i, d0 <= d1)
        return best

    first = min((min(haversine(pc[0], st0), haversine(pc[-1], st0)), i)
                for i, pc in enumerate(pieces))
    _, i0 = first
    d0 = haversine(pieces[i0][0], st0)
    d1 = haversine(pieces[i0][-1], st0)
    seq = [pieces[i0] if d0 <= d1 else pieces[i0][::-1]]
    used[i0] = True

    def flat(s):
        out = []
        for pc in s:
            if out:
                out.append(pc[0])
            out.extend(pc)
        return out

    def uncovered(pts):
        return max(min(haversine(pt, (st["lat"], st["lng"])) for pt in pts)
                   for st in stations)

    # sambung potongan berikutnya hanya sampai semua stasiun tercakup
    # (mencegah potongan balik/paralel ikut masuk dan mengacak offset)
    while uncovered(flat(seq)) > 1000:
        nxt = pick(seq[-1][-1])
        if not nxt or nxt[0] > 2000:
            break
        _, i, fwd = nxt
        seq.append(pieces[i] if fwd else pieces[i][::-1])
        used[i] = True

    return flat(seq)


def project_offsets(paths, stations):
    """jarak kumulatif (m) tiap stasiun sepanjang rute — proyeksi berurutan
    (monoton) supaya jalur pulang-pergi & multi-potongan tidak salah leg."""
    path = _chain_paths(paths, stations)
    cum = [0.0]
    for i in range(1, len(path)):
        cum.append(cum[-1] + haversine(path[i - 1], path[i]))
    prev = -1.0
    out = []
    for st in stations:
        p = (st["lat"], st["lng"])
        cands = []
        for i in range(1, len(path)):
            d, t = _proj_seg(path[i - 1], path[i], p)
            cands.append((d, cum[i - 1] + t * (cum[i] - cum[i - 1])))
        ok = [x for x in cands if x[1] >= prev - 1.0]
        d, c = min(ok or cands, key=lambda x: x[0])
        if d > 300:
            log["synth_far"].append((st["name"], round(d)))
        v = max(int(round(c)), int(prev))
        out.append(v)
        prev = float(v)
    return out


def _match_official_offset(st_name, offsets_min):
    low = re.sub(r"[^a-z0-9\s]", " ", str(st_name).lower())
    low = re.sub(r"\s+", " ", low).strip()
    if low in offsets_min:
        return offsets_min[low]
    best_len, best_val = 0, None
    for k, v in offsets_min.items():
        if len(k) > best_len and (low == k or low.startswith(k + " ")):
            best_len, best_val = len(k), v
    return best_val


def build_synth(stn_by_id, line_by_id):
    H = 3600
    lrt_path = os.path.join(ROOT, "data", "lrt_official.json")
    lrt_off = {}
    if os.path.exists(lrt_path):
        with open(lrt_path, encoding="utf-8") as f:
            lrt_off = json.load(f)

    # jendela [mulai, akhir, headway] detik — day type dipilih saat query
    params = {
        "mrt-M": {
            "weekday": [[5*H, 7*H, 600], [7*H, 9*H, 300],
                        [9*H, 17*H, 600], [17*H, 19*H, 300],
                        [19*H, 24*H, 600]],
            "weekend": [[5*H, 24*H, 600]],
        },
        "lrt-BK": {"all": [[5*H+1800, 7*H, 660], [7*H, 9*H, 330],
                           [9*H, 17*H, 660], [17*H, 19*H, 330],
                           [19*H, 23*H, 660]]},
        "lrt-CB": {"all": [[5*H+1800, 7*H, 660], [7*H, 9*H, 330],
                           [9*H, 17*H, 660], [17*H, 19*H, 330],
                           [19*H, 23*H, 660]]},
        "lrt-S": {"all": [[5*H+1800, 22*H+1800, 720]]},
    }
    # KRL Bandara: dua daftar jam per arah (perkiraan, tiap ±2 jam)
    krl_a_hours = {
        0: list(range(5*H + 1800, 21*H + 1800 + 1, 2*H)),   # Bandara -> Manggarai
        1: list(range(6*H + 1620, 22*H + 1620 + 1, 2*H)),   # Manggarai -> Bandara
    }

    lines_out, index = {}, defaultdict(list)
    for lid in ("mrt-M", "lrt-S", "lrt-BK", "lrt-CB", "krl-A"):
        line = line_by_id.get(lid)
        if not line or not line.get("stations"):
            log["synth_missing"].append(lid)
            continue
        sts = [stn_by_id[s] for s in line["stations"] if s in stn_by_id]
        if len(sts) < 2:
            log["synth_missing"].append(lid + " (<2 stasiun)")
            continue

        # Gunakan jadwal resmi per-trip & offset menit resmi untuk LRT Jabodebek & LRT Jakarta
        if lid in lrt_off and lrt_off[lid].get("dirs"):
            dirs = []
            for d_idx, d_spec in enumerate(lrt_off[lid]["dirs"]):
                offsets_min = d_spec["offsetsMin"]
                max_off = max(offsets_min.values())
                dirs.append({"to": d_spec["to"], "deps": d_spec["deps"]})
                for st in sts:
                    off_min = _match_official_offset(st["name"], offsets_min)
                    if off_min is None:
                        continue
                    # Jangan tampilkan keberangkatan arah X pada stasiun terminus X itu sendiri
                    if off_min == max_off:
                        continue
                    index[st["id"]].append([lid, d_idx, off_min * 60])
            lines_out[lid] = {"dirs": dirs}
            continue

        paths = line.get("paths") or []
        if not paths:
            log["synth_missing"].append(lid + " (tanpa geometri)")
            continue
        offs = project_offsets(paths, sts)
        speed, dwell = SYNTH_SPEED[lid]
        mps = speed / 3.6
        # detik sejak stasiun pertama (arah0)
        times = [int(round(offs[i] / mps + i * dwell)) for i in range(len(sts))]

        dirs = []
        for d in (0, 1):
            order = list(range(len(sts))) if d == 0 else list(range(len(sts)))[::-1]
            base = times[order[0]]
            dest = sts[order[-1]]["name"]
            if lid == "krl-A":
                win = {"all": [[h, h, 3600] for h in krl_a_hours[d]]}
            elif lid == "mrt-M":
                win = {"weekday": params["mrt-M"]["weekday"],
                       "weekend": params["mrt-M"]["weekend"]}
            else:
                win = {"all": params[lid]["all"]}
            dirs.append({"to": dest, "win": win})
            for i in order:
                if i == order[-1]:
                    continue
                off = times[i] - base if d == 0 else base - times[i]
                index[sts[i]["id"]].append([lid, d, off])
        lines_out[lid] = {"dirs": dirs}

    return {"lines": lines_out, "index": {k: v for k, v in index.items()}}


# ═══════════════════════════════════════════════════════════════
# main
# ═══════════════════════════════════════════════════════════════

def main():
    stn_by_id, line_by_id = load_transit()

    krl = build_krl(stn_by_id, line_by_id)
    tj, clamped = build_tj(stn_by_id)
    synth = build_synth(stn_by_id, line_by_id)

    notes = []
    if clamped:
        notes.append(f"{clamped} jendela frequencies TransJakarta ber-window penuh "
                     "dinormalkan mulai 05:00.")
    notes.append("KRL Sabtu memakai pola hari kerja (snapshot KCI hanya menyediakan "
                 "hari kerja & Minggu).")
    notes.append("MRT/LRT/Bandara: jadwal disintesis dari jam operasi & headway resmi; "
                 "waktu antar-stasiun diestimasi dari geometri rute — perkiraan, bukan "
                 "resmi.")
    notes.append("Posisi/keberangkatan menurut jadwal rencana, bukan realtime.")

    payload = {
        "_meta": {
            "generated": "2026-11-16",
            "disclaimer": "Jadwal rencana, bukan realtime. Dapat berubah sewaktu-waktu.",
            "sources": {
                "krl": f"Papan keberangkatan resmi KCI (via open-krl/pipeline) · "
                       f"weekday {ASOF_KRL_WD} · minggu {ASOF_KRL_SU}",
                "tj": f"GTFS resmi TransJakarta (CC BY 4.0) · {ASOF_TJ}",
                "synth": "Kanal resmi operator MRT/LRT/KAI (lihat js/schedules.js)",
            },
            "notes": notes,
        },
        "krl": krl,
        "tj": tj,
        "synth": synth,
    }

    with open(OUT, "w", encoding="utf-8") as f:
        f.write("// Dihasilkan build_timetables.py — jadwal rencana (bukan realtime).\n")
        f.write("window.TRANSIT_TIMETABLES = ")
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    size = os.path.getsize(OUT) / 1024
    print(f"OK -> {OUT} ({size:.0f} KB)")
    print(f"KRL: {len(krl['patterns'])} pola, "
          f"{sum(len(x) for x in krl['patTrains']['weekday'])} trip weekday, "
          f"{sum(len(x) for x in krl['patTrains']['sunday'])} trip sunday, "
          f"{len(krl['ourIdx'])} stasiun kita terpetakan")
    print(f"TJ : {len(tj['patterns'])} pola, {len(tj['stnMap'])} halte terpetakan")
    print(f"Synth: {list(synth['lines'])}, {len(synth['index'])} entri stasiun")
    for k, v in log.items():
        if v:
            print(f"LOG {k}: {v}")


if __name__ == "__main__":
    main()
