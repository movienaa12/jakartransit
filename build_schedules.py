# -*- coding: utf-8 -*-
"""
Membangun js/schedules.js (window.TRANSIT_SCHEDULES) untuk Peta Transit Jakarta.

Sumber:
  1. TransJakarta  : GTFS resmi  https://gtfs.transjakarta.co.id/files/file_gtfs.zip (CC BY 4.0)
                    -> stop_times + trips + calendar + frequencies -> first/last/headway
  2. KRL           : Gapeka 2026 (SK KP-DJKA No. 116 Tahun 2026, berlaku 1 Des 2026)
                     -> halaman lintas 168railway.com/gapeka-2026 (arsip lokal gapeka2026/)
                     -> first/last/headway per grup relasi, "Setiap hari"
  3. MRT/LRT/KA Bandara : fakta resmi operator (ditulis manual, lihat _meta.sources)

Output: jakarta-transit-map/js/schedules.js
Jalankan: python -u build_schedules.py   (tanpa jaringan — semua input lokal)
"""
import csv
import json
import os
import re
import statistics
from collections import defaultdict

# trip frequencies ber-window penuh yang dinormalkan (lihat build_tj)
CLAMPED_TRIPS = set()

ROOT = os.path.dirname(os.path.abspath(__file__))
GTFS = os.path.join(ROOT, "gtfs_tj")
OUT = os.path.join(ROOT, "js", "schedules.js")

ASOF_TJ = "16 Nov 2026"          # tanggal unduh GTFS
ASOF_GAPEKA_EFF = "1 Des 2026"   # tanggal berlaku Gapeka 2026
ASOF_GAPEKA_DL = "17 Nov 2026"   # tanggal unduh halaman lintas

# ---------------------------------------------------------------------------
# util waktu
# ---------------------------------------------------------------------------

def t2s(t: str) -> int:
    h, m, s = (int(x) for x in t.split(":"))
    return h * 3600 + m * 60 + s


def s2t(sec: int) -> str:
    h, rem = divmod(sec, 3600)
    m, rem = divmod(rem, 60)
    suffix = ""
    if h >= 24:
        h -= 24
        suffix = "+1"
    return f"{h:02d}:{m:02d}{suffix}"


def median_gap(times) -> int | None:
    ts = sorted(times)
    if len(ts) < 2:
        return None
    gaps = [b - a for a, b in zip(ts, ts[1:]) if 0 < (b - a) <= 3600 * 3]
    if not gaps:
        return None
    return int(round(statistics.median(gaps)))


def fmt_hw(gap) -> str | None:
    if gap is None:
        return None
    mins = max(1, round(gap / 60))
    return f"±{mins} mnt"


def clean_terminal(name: str) -> str:
    """'Pancoran Arah Barat' -> 'Pancoran' (suffix arah hanya penanda peron)."""
    return re.sub(r"\s+Arah (Utara|Selatan|Timur|Barat)$", "", name)


def stats(times, peak=True):
    """first, last, headway umum, (opsional) headway jam sibuk."""
    ts = sorted(times)
    if not ts:
        return None
    first, last = s2t(ts[0]), s2t(ts[-1])
    gap = median_gap(ts)
    # lin sangat jarang (mis. Merak): headway median tak bermakna — tampilkan n saja
    hw = fmt_hw(gap) if (gap is not None and gap <= 75 * 60) else None
    pk = None
    if peak and hw:
        def in_peak(s):
            h = s // 3600
            return 7 <= h < 9 or 17 <= h < 19
        peak_ts = [t for t in ts if in_peak(t)]
        g = median_gap(peak_ts)
        if g is not None and hw:
            if g + 60 < int(hw.split()[0].replace("±", "")) * 60:
                pk = fmt_hw(g)
    return {"first": first, "last": last, "hw": hw, "peak": pk, "n": len(ts)}


# ---------------------------------------------------------------------------
# 1) TRANSJAKARTA — GTFS
# ---------------------------------------------------------------------------

TJ_OUR_REFS = ["1", "10", "10H", "11", "12", "13", "13B", "14", "2", "2A", "3",
               "3F", "3H", "4", "4D", "5", "5C", "6", "6A", "6B", "6V", "7",
               "7F", "8", "9", "9A", "9C", "9N", "L13E"]

# referensi tanggal uji per hari (dalam rentang calendar.txt 2004–2027)
DAYS = [("Sen–Jum", [0, 1, 2, 3, 4], "2026-11-16"),
        ("Sabtu", [5], "2026-11-21"),
        ("Minggu", [6], "2026-11-15")]


def read_gtfs():
    def rd(name):
        with open(os.path.join(GTFS, name), encoding="utf-8-sig", newline="") as f:
            return list(csv.DictReader(f))
    return (rd("routes.txt"), rd("trips.txt"), rd("stop_times.txt"),
            rd("calendar.txt"), rd("frequencies.txt"), rd("stops.txt"))


def build_tj():
    routes, trips, stop_times, calendar, freqs, stops = read_gtfs()

    # route_short_name -> route_id(s); utamakan route_id == ref
    by_short = defaultdict(list)
    for r in routes:
        by_short[r["route_short_name"]].append(r["route_id"])

    # stop pertama tiap trip (urut stop_sequence)
    first_stop = {}
    st_by_trip = defaultdict(list)
    for s in stop_times:
        st_by_trip[s["trip_id"]].append((int(s["stop_sequence"]), s["stop_id"],
                                         s["departure_time"] or s["arrival_time"]))
    for tid, rows in st_by_trip.items():
        rows.sort()
        first_stop[tid] = rows[0]

    # frequencies: trip -> [(start, end, headway)]
    freq_by_trip = defaultdict(list)
    for f in freqs:
        freq_by_trip[f["trip_id"]].append((t2s(f["start_time"]), t2s(f["end_time"]),
                                           int(f["headway_secs"])))

    # trip -> (route_id, service_id, direction, headsign)
    trip_meta = {}
    for t in trips:
        trip_meta[t["trip_id"]] = (t["route_id"], t["service_id"],
                                   t.get("direction_id", "0"),
                                   t.get("trip_headsign", ""))

    # service -> dow flags + rentang tanggal
    svc = {}
    for c in calendar:
        svc[c["service_id"]] = {
            "dows": [int(c[k]) for k in ("monday", "tuesday", "wednesday",
                                         "thursday", "friday", "saturday", "sunday")],
            "start": c["start_date"], "end": c["end_date"],
        }

    def active_services(dows, ref_iso):
        ref = ref_iso.replace("-", "")
        out = set()
        for sid, s in svc.items():
            if s["start"] <= ref <= s["end"] and all(s["dows"][d] for d in dows):
                out.add(sid)
        return out

    out = {}
    warn = []
    for ref in TJ_OUR_REFS:
        cand = by_short.get(ref, [])
        if not cand:
            warn.append(f"ref {ref} tidak ada di GTFS")
            continue
        rid = ref if ref in cand else cand[0]
        if len(cand) > 1 and ref not in cand:
            warn.append(f"ref {ref} ambigu: {cand}")

        line_trips = [tid for tid, m in trip_meta.items() if m[0] == rid]
        if not line_trips:
            warn.append(f"route {rid} (ref {ref}) tanpa trip")
            continue

        groups = []
        for day_label, dows, ref_iso in DAYS:
            act = active_services(dows, ref_iso)
            # direction -> departures (detik) & terminal dominan
            dep = defaultdict(list)
            term_votes = defaultdict(lambda: defaultdict(int))
            for tid in line_trips:
                rcode, sid, ddir, _ = trip_meta[tid]
                if sid not in act or tid not in first_stop:
                    continue
                seq, sid_stop, timestr = first_stop[tid]
                if tid in freq_by_trip:
                    times = []
                    for st, en, hw in freq_by_trip[tid]:
                        if hw <= 0:
                            continue
                        if st == 0:
                            # 88 baris pada koridor BRT memakai window penuh
                            # 00:00–23:59:59; feed memakai 05:00 sebagai jam mulai
                            # dominan & template keberangkatan pertama juga 05:00.
                            CLAMPED_TRIPS.add(tid)
                            st = 5 * 3600
                        x = st
                        while x <= en:
                            times.append(x)
                            x += hw
                else:
                    times = [t2s(timestr)]
                dep[ddir].extend(times)
                term_votes[ddir][stops_name(stops, sid_stop)] += len(times)
            dirs = []
            for ddir in sorted(dep.keys()):
                if not dep[ddir]:
                    continue
                term = clean_terminal(max(term_votes[ddir].items(), key=lambda kv: kv[1])[0])
                stt = stats(dep[ddir])
                if stt:
                    dirs.append({"to": term, **stt})
            if dirs:
                groups.append({"day": day_label, "dirs": dirs})

        if groups:
            out[f"tj-{ref}"] = {
                "src": f"GTFS resmi TransJakarta (CC BY 4.0) · diunduh {ASOF_TJ}",
                "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
                "groups": groups,
            }
    return out, warn


_stops_cache = None


def stops_name(stops, stop_id):
    global _stops_cache
    if _stops_cache is None:
        _stops_cache = {s["stop_id"]: s["stop_name"] for s in stops}
    return _stops_cache.get(stop_id, stop_id)


# ---------------------------------------------------------------------------
# 2) KRL — Gapeka 2026 (SK KP-DJKA No. 116 Tahun 2026 · via 168railway.com)
# ---------------------------------------------------------------------------

GAPEKA_DIR = os.path.join(ROOT, "gapeka2026")
GAPEKA_LINES = [  # (berkas halaman lintas, id lin peta)
    ("g26_bst.html", "krl-A"),
    ("g26_lintas_bogor.html", "krl-B"),
    ("g26_lintas_cikarang.html", "krl-C"),
    ("g26_lintas_jatiluhur.html", "krl-LJ"),
    ("g26_lintas_merak.html", "krl-LM"),
    ("g26_walahar.html", "krl-LW"),
    ("g26_lintas_rangkasbitung.html", "krl-R"),
    ("g26_lintas_tangerang.html", "krl-T"),
    ("g26_lintas_tanjungpriuk.html", "krl-TP"),
]

SEC_RE = re.compile(
    r'<section class="g26-sec"[^>]*>\s*<h2>(.*?)\s*<span class="g26-note">\((\d+)\)</span>'
    r'</h2>(.*?)(?=<section class="g26-sec"|<footer)', re.S)
TRIP_RE = re.compile(r'<summary><b>(\d{2}:\d{2})</b><span>KA ([^<]+)</span>')
GAPEKA_SRC = (f"Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (berlaku {ASOF_GAPEKA_EFF})"
              f" · via 168railway.com · diunduh {ASOF_GAPEKA_DL}")


def build_krl():
    """Satu grup 'Setiap hari' per lin; tiap relasi halaman = satu dir."""
    out = {}
    warn = []
    for fname, line_id in GAPEKA_LINES:
        path = os.path.join(GAPEKA_DIR, fname)
        if not os.path.exists(path):
            warn.append(f"{line_id}: berkas {fname} tidak ada")
            continue
        html = open(path, encoding="utf-8", errors="replace").read()
        dirs = []
        for head, cnt, body in SEC_RE.findall(html):
            head = head.replace("\xa0", " ").strip()
            if "\u2192" not in head:
                warn.append(f"{line_id}: heading aneh {head!r}")
                continue
            to = head.split("\u2192")[-1].strip()
            frm = head.split("\u2192")[0].strip()
            trips = TRIP_RE.findall(body)
            if not trips:
                warn.append(f"{line_id}: grup {head!r} tanpa trip")
                continue
            if len(trips) != int(cnt):
                warn.append(f"{line_id}: grup {head!r} heading={cnt} trip={len(trips)}")
            times = []
            for hhmm, _ka in trips:
                s = t2s(hhmm + ":00")
                if s < 4 * 3600:      # keberangkatan lewat tengah malam -> +1 hari
                    s += 86400
                times.append(s)
            stt = stats(times)
            if stt:
                row = {"from": frm, "to": to, **stt, "times": [s2t(t) for t in sorted(times)]}
                dirs.append(row)
        if not dirs:
            warn.append(f"{line_id}: tanpa grup")
            continue
        entry = {"src": GAPEKA_SRC, "groups": [{"day": "Setiap hari", "dirs": dirs}]}
        if line_id == "krl-A":
            entry["note"] = "Jadwal & tarif resmi: airport-train.kci.id."
        out[line_id] = entry
    return out, warn


# ---------------------------------------------------------------------------
# 3) MRT / LRT / KA Bandara — fakta resmi operator (ringkas)
# ---------------------------------------------------------------------------

def build_manual():
    lrt_path = os.path.join(ROOT, "data", "lrt_official.json")
    lrt_off = {}
    if os.path.exists(lrt_path):
        with open(lrt_path, encoding="utf-8") as f:
            lrt_off = json.load(f)
    lrt_fetched = lrt_off.get("fetched", "2026-12-01")

    def lrt_entry(lid, fallback_groups, note):
        info = lrt_off.get(lid)
        if not info:
            return {"src": "Kanal resmi operator LRT", "groups": fallback_groups, "note": note}
        st = info.get("stats", {})
        deps_by_to = {d["to"]: d.get("deps", {}) for d in info.get("dirs", [])}

        def attach_times(dir_list, day_key):
            out_dirs = []
            for d in dir_list:
                row = dict(d)
                deps = deps_by_to.get(d.get("to"), {}).get(day_key)
                if deps:
                    row["times"] = [s2t(t) for t in sorted(deps)]
                out_dirs.append(row)
            return out_dirs

        groups = []
        if "weekday" in st:
            groups.append({"day": "Hari biasa (Sen–Jum)", "dirs": attach_times(st["weekday"], "weekday")})
        if "weekend" in st:
            groups.append({"day": "Akhir pekan / hari libur", "dirs": attach_times(st["weekend"], "weekend")})
        if "all" in st:
            groups.append({"day": "Setiap hari", "dirs": attach_times(st["all"], "all")})
        return {
            "src": f"{info['src']} · diunduh {lrt_fetched}",
            "srcUrl": info["srcUrl"],
            "groups": groups or fallback_groups,
            "note": note,
        }

    return {
        "mrt-M": {
            "src": "MRT Jakarta (kantor berita & kanal resmi @mrtjakarta) · 16 Nov 2026",
            "groups": [
                {"day": "Hari biasa (Sen–Jum)", "lines": [
                    "05:00 – 24:00 WIB",
                    "Jam sibuk (07–09 & 17–19) ±5 mnt",
                    "Di luar jam sibuk ±10 mnt",
                ]},
                {"day": "Akhir pekan / hari libur", "lines": [
                    "05:00 – 24:00 WIB",
                    "Seluruh hari ±10 mnt",
                ]},
            ],
        },
        "mrt-TB": {
            "src": "MRT Jakarta (informasi proyek Fase 2) · 16 Nov 2026",
            "groups": [
                {"day": "Lin Timur–Barat", "lines": [
                    "Belum beroperasi — masih dalam pembangunan (Fase 2)",
                    "Jadwal akan tersedia saat layanan dibuka",
                ]},
            ],
        },
        "lrt-BK": lrt_entry(
            "lrt-BK",
            [{"day": "Setiap hari", "lines": ["05:12 – 22:56 WIB"]}],
            "Jadwal resmi per stasiun dari lrtjabodebek.kai.id; pada lintas bersama Cawang – Dukuh Atas BNI headway gabungan ~4 mnt (hari biasa) / ~7 mnt (akhir pekan).",
        ),
        "lrt-CB": lrt_entry(
            "lrt-CB",
            [{"day": "Setiap hari", "lines": ["05:18 – 23:02 WIB"]}],
            "Jadwal resmi per stasiun dari lrtjabodebek.kai.id; pada lintas bersama Cawang – Dukuh Atas BNI headway gabungan ~4 mnt (hari biasa) / ~7 mnt (akhir pekan).",
        ),
        "lrt-S": lrt_entry(
            "lrt-S",
            [{"day": "Setiap hari", "lines": ["05:30 – 22:43 WIB", "Headway 12 mnt"]}],
            "Jadwal resmi dari lrtjakarta.co.id/schedule (headway tetap 12 mnt, waktu tempuh Kelapa Gading – Manggarai 27 mnt).",
        ),
        # krl-A (KA Bandara) kini dibangun dari Gapeka 2026 — lihat build_krl
    }


# ---------------------------------------------------------------------------
# main
# ---------------------------------------------------------------------------

def main():
    sched, warn = build_tj()
    krl, krl_warn = build_krl()
    warn += krl_warn
    manual = build_manual()
    sched.update(krl)
    sched.update(manual)

    meta = {
        "generated": "2026-11-17",
        "disclaimer": "Jadwal rencana, bukan realtime. Dapat berubah sewaktu-waktu.",
        "sources": {
            "tj": "GTFS resmi PT Transportasi Jakarta (CC BY 4.0)",
            "krl": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (via 168railway.com)",
            "mrt_lrt": "Kanal resmi operator (dikumpulkan manual)",
        },
    }
    if CLAMPED_TRIPS:
        meta["notes"] = [
            f"{len(CLAMPED_TRIPS)} perjalanan TransJakarta dengan frequencies ber-window "
            "penuh 00:00–23:59:59 dinormalkan mulai pukul 05:00 (jam mulai dominan "
            "pada feed & template keberangkatan pertama)."
        ]

    payload = {"_meta": meta, **{k: sched[k] for k in sorted(sched)}}

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("// Dihasilkan build_schedules.py — jadwal rencana (bukan realtime).\n")
        f.write("window.TRANSIT_SCHEDULES = ")
        json.dump(payload, f, ensure_ascii=False, indent=1)
        f.write(";\n")

    print(f"OK: {len(payload)-1} lin berjadwal -> {OUT}")
    if warn:
        print("PERINGATAN:")
        for w in warn:
            print("  -", w)


if __name__ == "__main__":
    main()
