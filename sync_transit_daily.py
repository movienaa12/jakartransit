#!/usr/bin/env python3
"""Daily zero-AI transit sync: LRT Jakarta API + Google News RSS alerts."""

import argparse
import datetime as dt
import email.utils
import json
import os
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.abspath(__file__))
TRANSIT_JSON = os.path.join(ROOT, "data", "transit.json")
DATA_JS = os.path.join(ROOT, "js", "data.js")
LRT_OFFICIAL_JSON = os.path.join(ROOT, "data", "lrt_official.json")
SCHEDULES_JS = os.path.join(ROOT, "js", "schedules.js")
TIMETABLES_JS = os.path.join(ROOT, "js", "timetables.js")
SPECIAL_JS = os.path.join(ROOT, "js", "specialSchedules.js")

LRT_SCHEDULE_URL = "https://www.lrtjakarta.co.id/schedule"
LRT_API_URL = "https://www.lrtjakarta.co.id/api/schedules/get"
WIB = dt.timezone(dt.timedelta(hours=7))
UA = {"User-Agent": "Mozilla/5.0 (compatible; jakartransit-sync/1.0)"}

NEWS_QUERIES = [
    (
        "Stasiun KRL & MRT",
        '("Lumpang Parayasa" OR "Tigaraksa Podomoro" OR "Stasiun Gunung Putri" OR "Stasiun Karet" OR "Stasiun Gambir" OR "MRT Fase 2A") (dibuka OR beroperasi OR diresmikan OR ditutup)',
    ),
    (
        "Jadwal Khusus MRT & Gapeka KRL",
        '("MRT Jakarta" ("jam operasional" OR "jadwal khusus" OR "diperpanjang")) OR ("KAI Commuter" "Gapeka")',
    ),
]


def http_get(url, timeout=20):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", "ignore")


def parse_hm_sec(hm):
    h, m = map(int, hm.split(":")[:2])
    return h * 3600 + m * 60


def fmt_hm(sec):
    sec = sec % 86400
    return f"{sec // 3600:02d}:{(sec % 3600) // 60:02d}"


def load_js_json(path):
    raw = open(path, encoding="utf-8").read()
    start = raw.index("{")
    end = raw.rindex("}") + 1
    return raw[:start], json.loads(raw[start:end]), raw[end:]


def save_js_json(path, prefix, obj, suffix, indent=None):
    sep = None if indent is not None else (",", ":")
    body = json.dumps(obj, ensure_ascii=False, indent=indent, separators=sep)
    with open(path, "w", encoding="utf-8") as f:
        f.write(prefix + body + suffix)


def classify_lrt_trips(rows):
    """Detect special 1-day schedules (e.g. midnight/NYE trips or shifted night headway)."""
    times = [r["time_at"] for r in rows if r.get("time_at")]
    secs = [parse_hm_sec(t) for t in times]
    has_midnight = any(s < 4 * 3600 + 1800 for s in secs)
    has_late = any(s >= 23 * 3600 for s in secs)
    day_secs = sorted(s for s in secs if 5 * 3600 <= s <= 23 * 3600)
    gaps = [(day_secs[i + 1] - day_secs[i]) // 60 for i in range(len(day_secs) - 1)]
    headways = set(gaps)
    is_special = has_midnight or has_late or len(headways) > 2
    return {
        "is_special": is_special,
        "times": times,
        "secs": secs,
        "day_secs": day_secs,
        "headways": sorted(headways),
    }


def extract_daytime_offsets(rows):
    """Return consistent station offsets (minutes from origin) from daytime trips."""
    day_rows = [r for r in rows if "05:30" <= (r.get("time_at") or "") <= "20:55" and r.get("stop_detail")]
    if not day_rows:
        return None
    tuples = set()
    for r in day_rows:
        t0 = parse_hm_sec(r["time_at"]) // 60
        pairs = []
        for sd in r["stop_detail"]:
            t_str = sd.get("start_at") or sd.get("arrival_at")
            if not t_str or not sd.get("name"):
                continue
            off = (parse_hm_sec(t_str) // 60 - t0) % 1440
            pairs.append((sd["name"].strip().lower(), off))
        tuples.add(tuple(pairs))
    if len(tuples) != 1:
        return None
    return dict(next(iter(tuples)))


def prune_and_upsert_special_event(special_obj, today_iso, event=None):
    """Drop expired events (< today_iso) and optionally upsert one event for (lineId, date)."""
    events = [
        e for e in (special_obj.get("events") or [])
        if isinstance(e, dict) and str(e.get("date", "")) >= today_iso
    ]
    if event:
        events = [
            e for e in events
            if not (e.get("lineId") == event["lineId"] and e.get("date") == event["date"])
        ]
        events.append(event)
    special_obj["events"] = events
    return special_obj


def sync_lrt_jakarta(today_iso):
    html = http_get(LRT_SCHEDULE_URL)
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        raise RuntimeError("LRT Jakarta __NEXT_DATA__ not found")
    stations = json.loads(m.group(1))["props"]["pageProps"].get("stations") or []
    if len(stations) < 6:
        raise RuntimeError(f"Unexpected LRT station count: {len(stations)}")

    active_names = {s["name"].strip().lower() for s in stations if s.get("status") == 1}
    kpg = stations[0]
    mgi = stations[-1]

    # 1. Activate any lrt-S station marked operational:false if official API reports status==1
    td = json.load(open(TRANSIT_JSON, encoding="utf-8"))
    activated = []
    for st in td["stations"]:
        if "lrt-S" in (st.get("lines") or []) and st.get("operational") is False:
            if st["name"].strip().lower() in active_names:
                del st["operational"]
                activated.append(st["name"])
    if activated:
        with open(TRANSIT_JSON, "w", encoding="utf-8") as f:
            json.dump(td, f, ensure_ascii=False, indent=2)
            f.write("\n")
        d_pre, d_obj, d_suf = load_js_json(DATA_JS)
        for st in d_obj["stations"]:
            if "lrt-S" in (st.get("lines") or []) and st.get("operational") is False:
                if st["name"].strip().lower() in active_names:
                    del st["operational"]
        save_js_json(DATA_JS, d_pre, d_obj, d_suf)

    # 2. Fetch both directions from official schedule API
    south = json.loads(http_get(f"{LRT_API_URL}?src_station_id={kpg['id']}&dst_station_id={mgi['id']}"))["data"]
    north = json.loads(http_get(f"{LRT_API_URL}?src_station_id={mgi['id']}&dst_station_id={kpg['id']}"))["data"]
    if len(south) < 30 or len(north) < 30:
        raise RuntimeError(f"Unexpected LRT trip counts: south={len(south)}, north={len(north)}")

    s_info = classify_lrt_trips(south)
    n_info = classify_lrt_trips(north)
    s_off = extract_daytime_offsets(south)
    n_off = extract_daytime_offsets(north)

    changes = []
    if activated:
        changes.append(f"Activated LRT stations: {', '.join(activated)}")

    # 3. Always prune expired events; if special schedule detected today, store as date override only
    sp_pre, sp_obj, sp_suf = load_js_json(SPECIAL_JS)
    before_sp = json.dumps(sp_obj, sort_keys=True)
    if s_info["is_special"] or n_info["is_special"]:
        # Convert midnight trips (< 04:30) to post-midnight seconds (+86400) for same-day rollover
        to_rollover = lambda secs: sorted(s + 86400 if s < 4 * 3600 + 1800 else s for s in secs)
        s_deps = to_rollover(s_info["secs"])
        n_deps = to_rollover(n_info["secs"])
        last_hm = fmt_hm(max(s_deps[-1], n_deps[-1]))
        event = {
            "lineId": "lrt-S",
            "date": today_iso,
            "label": "Jadwal Khusus LRT Jakarta",
            "note": f"Keberangkatan terakhir hingga {last_hm} WIB (sinkron otomatis dari lrtjakarta.co.id)",
            "deps": {"0": s_deps, "1": n_deps},
        }
        prune_and_upsert_special_event(sp_obj, today_iso, event)
        changes.append(f"Recorded special LRT Jakarta schedule override for {today_iso} (until {last_hm})")
    else:
        prune_and_upsert_special_event(sp_obj, today_iso, None)
        # Update regular baseline only if offsets or regular departures actually changed
        lrt_off = json.load(open(LRT_OFFICIAL_JSON, encoding="utf-8"))
        lrt_s = lrt_off["lrt-S"]
        old_s_deps = lrt_s["dirs"][0]["deps"]["all"]
        old_n_deps = lrt_s["dirs"][1]["deps"]["all"]
        old_s_off = lrt_s["dirs"][0]["offsetsMin"]
        old_n_off = lrt_s["dirs"][1]["offsetsMin"]

        new_s_deps = sorted(s_info["secs"])
        new_n_deps = sorted(n_info["secs"])
        changed_regular = (
            new_s_deps != old_s_deps
            or new_n_deps != old_n_deps
            or (s_off and s_off != old_s_off)
            or (n_off and n_off != old_n_off)
        )
        if changed_regular:
            lrt_s["fetched"] = today_iso
            lrt_s["dirs"][0]["deps"]["all"] = new_s_deps
            lrt_s["dirs"][1]["deps"]["all"] = new_n_deps
            if s_off:
                lrt_s["dirs"][0]["offsetsMin"] = s_off
            if n_off:
                lrt_s["dirs"][1]["offsetsMin"] = n_off
            hw_min = s_info["headways"][0] if s_info["headways"] else 12
            lrt_s["stats"]["all"] = [
                {
                    "from": kpg["name"],
                    "to": mgi["name"],
                    "first": fmt_hm(new_s_deps[0]),
                    "last": fmt_hm(new_s_deps[-1]),
                    "hw": f"±{hw_min} mnt",
                    "peak": None,
                    "n": len(new_s_deps),
                },
                {
                    "from": mgi["name"],
                    "to": kpg["name"],
                    "first": fmt_hm(new_n_deps[0]),
                    "last": fmt_hm(new_n_deps[-1]),
                    "hw": f"±{hw_min} mnt",
                    "peak": None,
                    "n": len(new_n_deps),
                },
            ]
            with open(LRT_OFFICIAL_JSON, "w", encoding="utf-8") as f:
                json.dump(lrt_off, f, ensure_ascii=False, indent=2)
                f.write("\n")

            # Sync js/schedules.js
            sc_pre, sc_obj, sc_suf = load_js_json(SCHEDULES_JS)
            dur = max((s_off or old_s_off).values())
            sc_obj["lrt-S"]["src"] = f"{lrt_s['src']} · diunduh {today_iso}"
            sc_obj["lrt-S"]["groups"][0]["dirs"] = [
                {**lrt_s["stats"]["all"][0], "times": [fmt_hm(t) for t in new_s_deps]},
                {**lrt_s["stats"]["all"][1], "times": [fmt_hm(t) for t in new_n_deps]},
            ]
            sc_obj["lrt-S"]["note"] = (
                f"Jadwal resmi dari lrtjakarta.co.id/schedule (headway tetap {hw_min} mnt, "
                f"waktu tempuh Kelapa Gading – Manggarai {dur} mnt)."
            )
            save_js_json(SCHEDULES_JS, sc_pre, sc_obj, sc_suf, indent=1)

            # Sync js/timetables.js
            tt_pre, tt_obj, tt_suf = load_js_json(TIMETABLES_JS)
            tt_obj["synth"]["lines"]["lrt-S"]["dirs"] = [
                {"to": mgi["name"], "deps": {"all": new_s_deps}},
                {"to": kpg["name"], "deps": {"all": new_n_deps}},
            ]
            st_by_id = {s["id"]: s for s in td["stations"]}
            lrt_line = next(l for l in td["lines"] if l["id"] == "lrt-S")
            for sid in lrt_line["stations"]:
                tt_obj["synth"]["index"][sid] = [
                    row for row in tt_obj["synth"]["index"].get(sid, []) if row[0] != "lrt-S"
                ]
            for d_idx, offs in enumerate([s_off or old_s_off, n_off or old_n_off]):
                max_off = max(offs.values())
                for sid in lrt_line["stations"]:
                    off_min = offs.get(st_by_id[sid]["name"].strip().lower())
                    if off_min is not None and off_min != max_off:
                        tt_obj["synth"]["index"][sid].append(["lrt-S", d_idx, off_min * 60])
            save_js_json(TIMETABLES_JS, tt_pre, tt_obj, tt_suf)
            changes.append(f"Updated regular LRT Jakarta schedule ({len(new_s_deps)}/{len(new_n_deps)} trips, {dur} min)")

    if json.dumps(sp_obj, sort_keys=True) != before_sp:
        save_js_json(SPECIAL_JS, sp_pre, sp_obj, sp_suf, indent=2)
        if not any("special LRT" in c for c in changes):
            changes.append("Pruned expired special schedule events")

    return changes


def parse_rss_items(xml_text, now_utc, max_age_days=3):
    root = ET.fromstring(xml_text)
    items = []
    cutoff = now_utc - dt.timedelta(days=max_age_days)
    for item in root.findall("./channel/item"):
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        pub_raw = (item.findtext("pubDate") or "").strip()
        if not title or not link:
            continue
        try:
            pub_dt = email.utils.parsedate_to_datetime(pub_raw)
            if pub_dt.tzinfo is None:
                pub_dt = pub_dt.replace(tzinfo=dt.timezone.utc)
            if pub_dt < cutoff:
                continue
            pub_str = pub_dt.astimezone(WIB).strftime("%Y-%m-%d %H:%M WIB")
        except Exception:
            pub_str = pub_raw
        items.append({"title": title, "link": link, "published": pub_str})
    return items


def check_news_rss(out_path, existing_issues_path=None):
    existing_blob = ""
    if existing_issues_path and os.path.exists(existing_issues_path):
        existing_blob = open(existing_issues_path, encoding="utf-8").read().lower()

    now_utc = dt.datetime.now(dt.timezone.utc)
    sections = []
    seen_titles = set()
    for label, query in NEWS_QUERIES:
        url = (
            "https://news.google.com/rss/search?"
            + urllib.parse.urlencode({"q": query, "hl": "id", "gl": "ID", "ceid": "ID:id"})
        )
        try:
            xml_text = http_get(url, timeout=15)
            fresh = []
            for it in parse_rss_items(xml_text, now_utc, max_age_days=3):
                norm = re.sub(r"\s+", " ", it["title"].lower()).strip()
                if norm in seen_titles or norm[:50] in existing_blob or it["link"].lower() in existing_blob:
                    continue
                seen_titles.add(norm)
                fresh.append(it)
            if fresh:
                lines = [f"### {label}"]
                for it in fresh[:5]:
                    lines.append(f"- [{it['title']}]({it['link']}) ({it['published']})")
                sections.append("\n".join(lines))
        except Exception as err:
            print(f"WARN RSS ({label}): {err}")

    if sections:
        with open(out_path, "w", encoding="utf-8") as f:
            f.write("\n\n".join(sections) + "\n")
        return len(sections)
    if os.path.exists(out_path):
        os.remove(out_path)
    return 0


def self_test():
    reg_rows = [{"time_at": fmt_hm(19800 + i * 720)} for i in range(86)]
    assert classify_lrt_trips(reg_rows)["is_special"] is False

    nye_rows = [{"time_at": "00:07"}, {"time_at": "05:30"}, {"time_at": "23:52"}]
    assert classify_lrt_trips(nye_rows)["is_special"] is True

    sp = {"holidays": ["2027-01-01"], "events": [
        {"lineId": "mrt-M", "date": "2026-12-30", "label": "Old"},
        {"lineId": "mrt-M", "date": "2026-12-31", "label": "Today"},
    ]}
    prune_and_upsert_special_event(sp, "2026-12-31", {"lineId": "lrt-S", "date": "2026-12-31", "label": "NYE"})
    assert [e["lineId"] for e in sp["events"]] == ["mrt-M", "lrt-S"]
    assert all(e["date"] >= "2026-12-31" for e in sp["events"])

    now_utc = dt.datetime(2026, 12, 31, 7, 0, tzinfo=dt.timezone.utc)
    sample_xml = """<rss><channel>
      <item><title>MRT Jakarta Perpanjang Jam Operasional</title><link>https://example.com/1</link><pubDate>Wed, 30 Dec 2026 10:00:00 GMT</pubDate></item>
      <item><title>Berita Lama</title><link>https://example.com/old</link><pubDate>Mon, 01 Dec 2026 10:00:00 GMT</pubDate></item>
    </channel></rss>"""
    parsed = parse_rss_items(sample_xml, now_utc, max_age_days=3)
    assert len(parsed) == 1 and parsed[0]["title"] == "MRT Jakarta Perpanjang Jam Operasional"
    print("OK: sync_transit_daily.py self-test passed")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sync-lrt", action="store_true")
    ap.add_argument("--check-news", metavar="OUT_MD")
    ap.add_argument("--existing-issues", metavar="JSON_PATH")
    ap.add_argument("--self-test", action="store_true")
    args = ap.parse_args()

    if args.self_test:
        self_test()
        return

    today_iso = dt.datetime.now(WIB).strftime("%Y-%m-%d")
    if args.sync_lrt:
        changes = sync_lrt_jakarta(today_iso)
        print("LRT sync:", "; ".join(changes) if changes else "no changes")
    if args.check_news:
        n = check_news_rss(args.check_news, args.existing_issues)
        print(f"RSS alerts: {n} section(s)")


if __name__ == "__main__":
    main()
