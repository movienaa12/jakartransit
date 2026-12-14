#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Bangun js/platforms.js (window.TRANSIT_PLATFORMS) dari tabel tata letak stasiun Wikipedia ID.

Sumber: id.wikipedia.org (bagian Bangunan dan tata letak tiap stasiun KRL, MRT, LRT).
Output: js/platforms.js -> window.TRANSIT_PLATFORMS = { meta, stations }
  stations[stationId] = [ { l: lineId, d: [destNorm, ...], v: viaKey, p: "Jalur 6" }, ... ]
"""
import collections
import concurrent.futures
import datetime
import html
import json
import os
import re
import urllib.parse
import urllib.request
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.abspath(__file__))
TRANSIT_JSON = os.path.join(ROOT, "data", "transit.json")
OUT = os.path.join(ROOT, "js", "platforms.js")

UA = "JakartransitPlatformBot/1.0 (https://github.com/jakartransit)"

# Override judul artikel Wikipedia untuk nama dengan sponsor / ejaan khusus
WIKI_OVERRIDES = {
    # MRT
    ("mrt", "ASEAN Headquarters"): "Stasiun MRT ASEAN",
    ("mrt", "Blok A VISA"): "Stasiun MRT Blok A",
    ("mrt", "Blok M BCA"): "Stasiun MRT Blok M",
    ("mrt", "Bundaran HI Bank Jakarta"): "Stasiun MRT Bundaran HI",
    ("mrt", "Cipete Raya TUKU"): "Stasiun MRT Cipete Raya",
    ("mrt", "Dukuh Atas BNI"): "Stasiun MRT Dukuh Atas",
    ("mrt", "Fatmawati Indomaret"): "Stasiun MRT Fatmawati",
    ("mrt", "Istora Mandiri"): "Stasiun MRT Istora",
    ("mrt", "Lebak Bulus Bank Syariah Indonesia"): "Stasiun MRT Lebak Bulus",
    ("mrt", "Senayan Mastercard"): "Stasiun MRT Senayan",
    ("mrt", "Setiabudi Astra"): "Stasiun MRT Setiabudi",
    # LRT
    ("lrt", "Boulevard Utara Summarecon Mall"): "Stasiun LRT Boulevard Utara",
    ("lrt", "Dukuh Atas Bank Syariah Indonesia"): "Stasiun LRT Dukuh Atas",
    ("lrt", "Kelapa Gading"): "Stasiun LRT Pegangsaan Dua",
    ("lrt", "Cawang"): "Stasiun LRT Cawang",
    ("lrt", "Manggarai"): "Stasiun LRT Manggarai",
    ("lrt", "Matraman"): "Stasiun LRT Matraman",
    # KRL
    ("krl", "Metland Telagamurni"): "Stasiun Metland Telaga Murni",
    ("krl", "Tanjung Priuk"): "Stasiun Tanjung Priok",
    ("krl", "Parungpanjang"): "Stasiun Parung Panjang",
    ("krl", "Bojonggede"): "Stasiun Bojong Gede",
    ("krl", "Tigaraksa Podomoro"): "Stasiun Tigaraksa",
    ("krl", "Lumpang Parayasa"): "Stasiun Parayasa",
}

# Override operasional untuk stasiun hub yang tabel Wikipedia-nya menyatukan jalur berbeda / salah sunting
STATION_PLATFORM_OVERRIDES = {
    # Stasiun Manggarai: tabel Wikipedia lantai dasar (Jalur 1) salah menulis Lin Bogor Jakarta Kota;
    # Lin Bogor arah Jakarta Kota hanya beroperasi di lantai 2 (Jalur 9, 10).
    "4815286700": [
        {"l": "krl-A", "d": ["bandara soekarno hatta"], "p": "Jalur 7, 8"},
        {"l": "krl-B", "d": ["jakarta kota"], "p": "Jalur 9, 10"},
        {"l": "krl-B", "d": ["bogor", "nambo"], "p": "Jalur 11, 12"},
        {"l": "krl-C", "d": ["angke", "kampung bandan"], "p": "Jalur 2"},
        {"l": "krl-C", "d": ["bekasi", "cikarang"], "p": "Jalur 3, 4"},
    ],
    # Stasiun Tanah Abang: Jalur 5 ke Rangkasbitung/Maja, Jalur 6 ke Serpong/Parungpanjang/Tigaraksa
    "4836555990": [
        {"l": "krl-C", "d": ["angke", "kampung bandan"], "p": "Jalur 1"},
        {"l": "krl-C", "d": ["bekasi", "cikarang", "manggarai"], "p": "Jalur 2"},
        {"l": "krl-R", "d": ["maja", "rangkasbitung"], "p": "Jalur 5"},
        {"l": "krl-R", "d": ["parungpanjang", "serpong", "tigaraksa"], "p": "Jalur 6"},
    ],
}

LINE_PATTERNS = [
    (re.compile(r"commuter\s+line\s+cikarang|lin\s+lingkar\s+cikarang", re.I), "krl-C"),
    (re.compile(r"commuter\s+line\s+bogor|lin\s+bogor", re.I), "krl-B"),
    (re.compile(r"commuter\s+line\s+rangkasbitung|lin\s+rangkasbitung", re.I), "krl-R"),
    (re.compile(r"commuter\s+line\s+tangerang|lin\s+tangerang", re.I), "krl-T"),
    (re.compile(r"commuter\s+line\s+tanjung\s+prio?u?k|lin\s+tanjung\s+prio?u?k", re.I), "krl-TP"),
    (re.compile(r"commuter\s+line\s+basoetta|kereta\s+api\s+bandara|lin\s+soekarno", re.I), "krl-A"),
    (re.compile(r"commuter\s+line\s+merak|lin\s+merak|ka\s+lokal\s+merak", re.I), "krl-LM"),
    (re.compile(r"commuter\s+line\s+walahar|walahar", re.I), "krl-LW"),
    (re.compile(r"commuter\s+line\s+jatiluhur|jatiluhur", re.I), "krl-LJ"),
    (re.compile(r"utara[–-]selatan|mrt\s+jakarta", re.I), "mrt-M"),
    (re.compile(r"lin\s+bekasi|jalur\s+bekasi", re.I), "lrt-BK"),
    (re.compile(r"lin\s+cibubur|jalur\s+cibubur", re.I), "lrt-CB"),
    (re.compile(r"lin\s+selatan|lrt\s+jakarta|pegangsaan\s+dua\s*[–-]\s*velodrome", re.I), "lrt-S"),
]

TRACK_RE = re.compile(r"^\s*(Jalur|Peron)\s*(\d+[A-Z]?)\b", re.I)

DEST_ALIASES = {
    "tanjung priok": "tanjung priuk",
    "dukuh atas bni": "dukuh atas",
    "dukuh atas bank syariah indonesia": "dukuh atas",
    "lebak bulus grab": "lebak bulus",
    "lebak bulus bank syariah indonesia": "lebak bulus",
    "bundaran hi bank dki": "bundaran hi",
    "bundaran hi bank jakarta": "bundaran hi",
    "pegangsaan dua": "kelapa gading",
    "shia": "bandara soekarno hatta",
    "soekarno hatta": "bandara soekarno hatta",
    "bandara internasional soekarno hatta": "bandara soekarno hatta",
    "parung panjang": "parungpanjang",
    "bojong gede": "bojonggede",
    "metland telaga murni": "metland telagamurni",
    "kp bandan": "kampung bandan",
    "jakarta": "jakarta kota",
    "sudirman baru": "bni city",
    "sudirman baru bni city": "bni city",
}


def norm_text(s):
    s = html.unescape(s or "").lower()
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    return DEST_ALIASES.get(s, s)


class TableParser(HTMLParser):
    """Parse semua <table> menjadi list baris; tiap sel menyimpan (text, rowspan, colspan)."""

    def __init__(self):
        super().__init__()
        self.tables = []
        self._stack = []
        self._in_cell = False
        self._cell_buf = []
        self._cell_rs = 1
        self._cell_cs = 1
        self._skip_depth = 0

    def handle_starttag(self, tag, attrs):
        ad = dict(attrs)
        if tag in ("style", "script", "sup"):
            self._skip_depth += 1
            return
        if self._skip_depth:
            return
        if tag == "table":
            self._stack.append([])
        elif tag == "tr" and self._stack:
            self._stack[-1].append([])
        elif tag in ("td", "th") and self._stack and self._stack[-1]:
            self._in_cell = True
            self._cell_buf = []
            try:
                self._cell_rs = max(1, int(re.sub(r"\D", "", ad.get("rowspan", "1")) or "1"))
            except ValueError:
                self._cell_rs = 1
            try:
                self._cell_cs = max(1, int(re.sub(r"\D", "", ad.get("colspan", "1")) or "1"))
            except ValueError:
                self._cell_cs = 1
        elif tag == "br" and self._in_cell:
            self._cell_buf.append("\n")

    def handle_endtag(self, tag):
        if tag in ("style", "script", "sup"):
            self._skip_depth = max(0, self._skip_depth - 1)
            return
        if self._skip_depth:
            return
        if tag in ("td", "th") and self._in_cell:
            txt = "".join(self._cell_buf)
            txt = re.sub(r"[ \t\r\xa0]+", " ", txt)
            txt = re.sub(r"\s*\n\s*", "\n", txt).strip()
            self._stack[-1][-1].append((txt, self._cell_rs, self._cell_cs))
            self._in_cell = False
        elif tag == "table" and self._stack:
            self.tables.append(self._stack.pop())

    def handle_data(self, data):
        if self._in_cell and not self._skip_depth:
            self._cell_buf.append(data)


def expand_table(rows):
    """Expand rowspan/colspan menjadi grid 2D string."""
    grid = []
    spans = {}  # (r, c) -> text
    for r_idx, row in enumerate(rows):
        out_row = []
        c_idx = 0
        for txt, rs, cs in row:
            while (r_idx, c_idx) in spans:
                out_row.append(spans.pop((r_idx, c_idx)))
                c_idx += 1
            for dr in range(rs):
                for dc in range(cs):
                    if dr == 0:
                        out_row.append(txt)
                    else:
                        spans[(r_idx + dr, c_idx + dc)] = txt
            c_idx += cs
        while (r_idx, c_idx) in spans:
            out_row.append(spans.pop((r_idx, c_idx)))
            c_idx += 1
        grid.append(out_row)
    return grid


def fetch_wiki_html(title):
    url = (
        "https://id.wikipedia.org/w/api.php?action=parse&prop=text&redirects=1&format=json&page="
        + urllib.parse.quote(title)
    )
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    if "error" in data:
        return None, None
    return data["parse"]["title"], data["parse"]["text"]["*"]


def candidate_titles(mode, name):
    ov = WIKI_OVERRIDES.get((mode, name))
    out = []
    if ov:
        out.append(ov)
    if mode == "mrt":
        out.append(f"Stasiun MRT {name}")
    elif mode == "lrt":
        out.append(f"Stasiun LRT {name}")
    out.append(f"Stasiun {name}")
    return list(dict.fromkeys(out))


def parse_service_segments(text, station_lines):
    """Ekstrak [(lineId, viaKey, [destNorm, ...])] dari satu sel deskripsi jalur."""
    out = []
    # Pisah per baris atau tanda koma/titik koma bila ada beberapa layanan dalam satu sel
    # Pertama gabungkan baris "Commuter Line X\nmenuju Y" agar tidak terputus
    lines = [ln.strip() for ln in text.split("\n") if ln.strip()]
    merged = []
    for ln in lines:
        if merged and re.match(r"^(←|→|↔)?\s*(menuju|tujuan|dari/tujuan|arah)\b", ln, re.I):
            merged[-1] = merged[-1] + " " + ln
        else:
            merged.append(ln)

    for seg in merged:
        low = seg.lower()
        if any(
            skip in low
            for skip in (
                "khusus penurunan",
                "penurunan penumpang",
                "rencana",
                "sepur lurus",
                "berjalan langsung",
                "antarkota",
                "langsir",
                "sepur belok",
                "sepur simpan",
                "tidak digunakan",
                "nonaktif",
                "hanya penurunan",
            )
        ) or re.search(r"\bdepo\b", low):
            continue

        # Deteksi lineId (bisa lebih dari satu, mis. "Lin Cibubur tujuan Harjamukti, Lin Bekasi tujuan Jatimulya")
        matches = []
        for pat, lid in LINE_PATTERNS:
            for m in pat.finditer(seg):
                if lid in station_lines:
                    matches.append((m.start(), m.end(), lid))
        if not matches:
            continue
        matches.sort()

        for idx, (st_pos, en_pos, lid) in enumerate(matches):
            next_pos = matches[idx + 1][0] if idx + 1 < len(matches) else len(seg)
            chunk = seg[st_pos:next_pos]
            clow = chunk.lower()
            if "khusus penurunan" in clow or "rencana" in clow:
                continue

            via = ""
            if lid == "krl-C":
                if "pasar senen" in clow:
                    via = "via Pasar Senen"
                elif "manggarai" in clow:
                    via = "via Manggarai"
                if "via tanah abang" in clow:
                    # Jalur utara (Kramat/Pondok Jati) arah Kampung Bandan Full Racket via Tanah Abang
                    out.append((lid, via, ["kampung bandan"]))
                    continue

            # Ekstrak tujuan setelah menuju / tujuan / arah / dari dan ke
            dm = re.search(
                r"(?:dari\s+dan\s+ke|(?:dari\s*/\s*)?(?:menuju|tujuan|arah))\s+([^\n]+)",
                chunk,
                re.I,
            )
            if not dm:
                continue
            dest_raw = dm.group(1)
            # Buang catatan dalam kurung seperti (Klender), (rencana), panah, dll.
            dest_raw = re.sub(r"\([^)]*\)", "", dest_raw)
            dest_raw = re.sub(r"[←→↔•·]", "", dest_raw)
            dest_raw = re.sub(r"\bvia\s+(?:pasar\s+senen|manggarai|tanah\s+abang)\b", "", dest_raw, flags=re.I)
            dest_raw = dest_raw.strip(" ,.;:-")

            dests = []
            for part in re.split(r"[/,;]|\bdan\b|\batau\b", dest_raw):
                part = re.sub(r"^\s*(?:menuju|tujuan|arah|dari|ke)\s+", "", part, flags=re.I)
                d = norm_text(part)
                if d and len(d) >= 3 and d not in ("sebagainya", "dll", "feeder", "stasiun", "kedua arah"):
                    dests.append(d)
            if dests:
                out.append((lid, via, dests))
    return out


def extract_platforms_from_html(page_html, station_lines):
    tp = TableParser()
    tp.feed(page_html)

    # (lineId, destNorm, viaKey) -> set of (label_kind, track_num_str)
    found = collections.defaultdict(set)

    for raw_table in tp.tables:
        grid = expand_table(raw_table)
        has_track = any(TRACK_RE.match(cell) for row in grid for cell in row)
        if not has_track:
            continue

        for row in grid:
            track_label = None
            for cell in row:
                m = TRACK_RE.match(cell)
                if m:
                    kind = "Peron" if m.group(1).lower() == "peron" else "Jalur"
                    track_label = (kind, m.group(2).upper())
                    break
            if not track_label:
                continue

            row_text = "\n".join(c for c in row if c and not TRACK_RE.match(c))
            for lid, via, dests in parse_service_segments(row_text, station_lines):
                for d in dests:
                    found[(lid, d, via)].add(track_label)

    # Kelompokkan kembali per (lineId, viaKey, formatted_platform) -> sorted dests
    by_rule = collections.defaultdict(set)
    for (lid, d, via), tracks in found.items():
        kinds = {k for k, _ in tracks}
        kind = "Peron" if kinds == {"Peron"} else "Jalur"
        nums = sorted(
            {n for _, n in tracks},
            key=lambda x: (int(re.sub(r"\D", "", x) or "0"), x),
        )
        plat = f"{kind} {', '.join(nums)}"
        by_rule[(lid, via, plat)].add(d)

    rules = []
    for (lid, via, plat), dests in sorted(by_rule.items()):
        rec = {"l": lid, "d": sorted(dests), "p": plat}
        if via:
            rec["v"] = via
        rules.append(rec)
    return rules


def main():
    transit = json.load(open(TRANSIT_JSON, encoding="utf-8-sig"))
    st_by_id = {s["id"]: s for s in transit["stations"]}

    st_lines = collections.defaultdict(set)
    st_mode = {}
    for l in transit["lines"]:
        if l["mode"] not in ("krl", "mrt", "lrt"):
            continue
        for sid in l["stations"]:
            if sid in st_by_id:
                st_lines[sid].add(l["id"])
                st_mode.setdefault(sid, l["mode"])

    def process_one(sid):
        name = st_by_id[sid]["name"]
        if sid in STATION_PLATFORM_OVERRIDES:
            return sid, name, "override", STATION_PLATFORM_OVERRIDES[sid], 0, None
        mode = st_mode[sid]
        lines = st_lines[sid]
        err_count = 0
        last_err = None
        for title in candidate_titles(mode, name):
            try:
                resolved, page_html = fetch_wiki_html(title)
            except Exception as exc:
                err_count += 1
                last_err = f"{type(exc).__name__}: {exc}"
                continue
            if not page_html:
                continue
            rules = extract_platforms_from_html(page_html, lines)
            if rules:
                return sid, name, resolved, rules, err_count, last_err
        return sid, name, None, [], err_count, last_err

    stations_out = {}
    missing = []
    fetch_errors = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        futs = [ex.submit(process_one, sid) for sid in sorted(st_lines)]
        for fut in concurrent.futures.as_completed(futs):
            sid, name, title, rules, err_count, last_err = fut.result()
            if err_count:
                fetch_errors.append((sid, name, err_count, last_err))
                print(f"  [WARN] {sid} ({name}): {err_count} kegagalan unduh Wikipedia ({last_err})")
            if rules:
                stations_out[sid] = rules
            else:
                missing.append((sid, st_mode[sid], name))

    stations_sorted = dict(sorted(stations_out.items()))
    payload = {
        "meta": {
            "source": "Wikipedia bahasa Indonesia (tata letak stasiun)",
            "built": datetime.date.today().isoformat(),
            "stations": len(stations_sorted),
        },
        "stations": stations_sorted,
    }
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    with open(OUT, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(
            "/* Informasi jalur/peron per stasiun dari Wikipedia bahasa Indonesia.\n"
            "   Dihasilkan oleh build_platforms.py. */\n"
        )
        fh.write("window.TRANSIT_PLATFORMS=" + body + ";\n")

    print(f"OUT {OUT}  matched={len(stations_sorted)}/{len(st_lines)}  missing={len(missing)}")
    if fetch_errors:
        total_err = sum(e[2] for e in fetch_errors)
        print(f"PERINGATAN: {total_err} kegagalan unduh Wikipedia pada {len(fetch_errors)} stasiun.")
    if missing:
        print("Missing:", ", ".join(f"{m}:{n}" for _, m, n in sorted(missing)))
    for sample_id in ("4797813240", "4815286700", "5579655834"):
        if sample_id in stations_sorted:
            print(f"  {st_by_id[sample_id]['name']}: {stations_sorted[sample_id]}")


if __name__ == "__main__":
    main()
