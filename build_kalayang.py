# -*- coding: utf-8 -*-
"""
Menambahkan / memperbarui data Kalayang (Skytrain) Bandara Internasional Soekarno-Hatta
dari geometri OpenStreetMap (data/kalayang_osm.json, lisensi ODbL) ke:
  - data/transit.json & js/data.js
  - js/schedules.js
  - js/timetables.js

Sumber jadwal & tarif:
  - InJourney Airports / PT Angkasa Pura Indonesia (soekarnohatta-airport.co.id / jakartaairportcgk.com)
  - Jam operasional: 04:30 – 00:20 WIB setiap hari, headway ±13 menit (Jalur A & Jalur B)
  - Tarif: Rp 0 (Gratis, tidak perlu kartu tap)

Jalankan:
  python -u build_kalayang.py
"""
import json
import os

ROOT = os.path.dirname(os.path.abspath(__file__))
OSM_PATH = os.path.join(ROOT, "data", "kalayang_osm.json")
TRANSIT_JSON = os.path.join(ROOT, "data", "transit.json")
DATA_JS = os.path.join(ROOT, "js", "data.js")
SCHEDULES_JS = os.path.join(ROOT, "js", "schedules.js")
TIMETABLES_JS = os.path.join(ROOT, "js", "timetables.js")

LINE_ID = "kalayang-CGK"
MODE_ID = "kalayang"

# Jam operasional Kalayang: 04:30 (16200 dtk) s.d. 00:16+1 (87360 dtk), headway 13 menit (780 dtk)
START_SEC = 4 * 3600 + 30 * 60   # 04:30
END_SEC = 24 * 3600 + 20 * 60    # 00:20 (+1)
HEADWAY_SEC = 13 * 60            # 13 menit


def sec_to_hhmm(sec: int) -> str:
    h, rem = divmod(sec, 3600)
    m = rem // 60
    suffix = "+1" if h >= 24 else ""
    return f"{h % 24:02d}:{m:02d}{suffix}"


def load_js_json(path: str):
    with open(path, encoding="utf-8") as f:
        txt = f.read()
    eq = txt.index("=")
    prefix = txt[: eq + 1]
    body = txt[eq + 1 :].strip()
    if body.endswith(";"):
        body = body[:-1].strip()
    return prefix, json.loads(body)


def write_js_json(path: str, prefix: str, obj, indent=None):
    with open(path, "w", encoding="utf-8") as f:
        f.write(prefix)
        if indent is not None:
            f.write(" ")
            json.dump(obj, f, ensure_ascii=False, indent=indent)
        else:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")


def main():
    with open(OSM_PATH, encoding="utf-8") as f:
        osm = json.load(f)

    stations_in = osm["stations"]
    station_ids = [s["id"] for s in stations_in]
    path = osm["path"]

    line_obj = {
        "id": LINE_ID,
        "mode": MODE_ID,
        "ref": "KL",
        "displayName": "Kalayang Bandara Soekarno-Hatta",
        "from": stations_in[0]["name"],
        "to": stations_in[-1]["name"],
        "stations": station_ids,
        "paths": [path],
    }

    station_objs = [
        {
            "id": s["id"],
            "name": s["name"],
            "lat": s["lat"],
            "lng": s["lng"],
            "mode": MODE_ID,
            "modes": [MODE_ID],
            "lines": [LINE_ID],
        }
        for s in stations_in
    ]

    # 1. Perbarui data/transit.json
    with open(TRANSIT_JSON, encoding="utf-8") as f:
        transit = json.load(f)

    transit["lines"] = [l for l in transit["lines"] if l.get("id") != LINE_ID] + [line_obj]
    kalayang_st_ids = set(station_ids)
    transit["stations"] = [s for s in transit["stations"] if s.get("id") not in kalayang_st_ids] + station_objs

    with open(TRANSIT_JSON, "w", encoding="utf-8") as f:
        json.dump(transit, f, ensure_ascii=False, separators=(",", ":"))

    # 2. Perbarui js/data.js
    with open(DATA_JS, "w", encoding="utf-8") as f:
        f.write("window.TRANSIT_DATA=")
        json.dump(transit, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    # 3. Perbarui js/schedules.js
    sched_prefix, sched = load_js_json(SCHEDULES_JS)
    deps = list(range(START_SEC, END_SEC + 1, HEADWAY_SEC))
    times_list = [sec_to_hhmm(t) for t in deps]
    sched[LINE_ID] = {
        "src": "InJourney Airports / Bandara Soekarno-Hatta (jadwal operasional Kalayang / Skytrain)",
        "srcUrl": "https://soekarnohatta-airport.co.id/",
        "groups": [
            {
                "day": "Setiap hari",
                "dirs": [
                    {
                        "from": "Terminal 1",
                        "to": "Terminal 3",
                        "first": times_list[0],
                        "last": times_list[-1],
                        "hw": "±13 mnt",
                        "n": len(times_list),
                        "times": times_list,
                    },
                    {
                        "from": "Terminal 3",
                        "to": "Terminal 1",
                        "first": times_list[0],
                        "last": times_list[-1],
                        "hw": "±13 mnt",
                        "n": len(times_list),
                        "times": times_list,
                    },
                ],
            }
        ],
        "note": "Gratis (Rp 0) & tidak perlu kartu tap. Beroperasi bergantian di Jalur A dan Jalur B (waktu tempuh T1–T3 ±9–10 mnt). Di luar jam Kalayang tersedia shuttle bus bandara gratis.",
    }
    write_js_json(SCHEDULES_JS, sched_prefix, sched, indent=1)

    # 4. Perbarui js/timetables.js
    tt_prefix, tt = load_js_json(TIMETABLES_JS)
    synth = tt.setdefault("synth", {"lines": {}, "index": {}})
    synth["lines"][LINE_ID] = {
        "dirs": [
            {
                "to": "Terminal 3 Bandara Soetta",
                "win": {"all": [[START_SEC, END_SEC, HEADWAY_SEC]]},
            },
            {
                "to": "Terminal 1 Bandara Soetta",
                "win": {"all": [[START_SEC, END_SEC, HEADWAY_SEC]]},
            },
        ]
    }
    # Offset detik per stasiun:
    # Arah 0 (T1 -> T3): T1 (0) -> Stasiun KA Bandara (+120s) -> T2 (+240s) -> [T3 terminus ~+540s]
    # Arah 1 (T3 -> T1): T3 (0) -> T2 (+300s) -> Stasiun KA Bandara (+420s) -> [T1 terminus ~+540s]
    idx = synth["index"]
    idx["kalayang-t1"] = [[LINE_ID, 0, 0]]
    idx["kalayang-st"] = [[LINE_ID, 0, 120], [LINE_ID, 1, 420]]
    idx["kalayang-t2"] = [[LINE_ID, 0, 240], [LINE_ID, 1, 300]]
    idx["kalayang-t3"] = [[LINE_ID, 1, 0]]

    write_js_json(TIMETABLES_JS, tt_prefix, tt, indent=None)

    print(
        f"OK: {LINE_ID} ({len(station_objs)} stasiun, {len(path)} titik OSM, "
        f"{len(times_list)} perjalanan/arah) -> transit.json, data.js, schedules.js, timetables.js"
    )


if __name__ == "__main__":
    main()
