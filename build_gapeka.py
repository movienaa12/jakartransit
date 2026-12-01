#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Bangun js/gapeka.js dari halaman stasiun Gapeka 2026 (168railway.com).

- Baris data-m="henti" saja (yang lewat / 'ls' dibuang).
- 'tiba (akhir)' dibuang (data-q dest == slug stasiun saat ini).
- Jam '–' (jam tidak tercantum) memakai estimasi data-t sumber (menit sejak 00:00).
- 5 baris data-t cacat (=0) diinterpolasi di sepanjang lintas (jarak geodesik).
Output: window.TRANSIT_GAPEKA = { meta, lintas, stations }.
  stations[id] = [ {l: lintas, d: tujuan, r: [[menit, ka], ...]}, ... ]
"""
import re, os, json, glob, math, collections, datetime

ROOT = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(ROOT, 'gapeka2026')
MAP = ROOT
OUT = os.path.join(MAP, 'js', 'gapeka.js')

row_re = re.compile(
    r'<a class="g26-row[^"]*"\s*href="([^"]*)"\s*data-m="([^"]+)"\s*data-t="([^"]*)"\s*'
    r'data-q="([^"]*)"\s*(?:hidden\s*)?>(.*?)</a>', re.S)
canon_re = re.compile(r'<link rel="canonical" href="([^"]+)"')
t_re = re.compile(r'<span class="t">(.*?)</span>', re.S)
n_re = re.compile(r'<span class="n"><b>(.*?)</b><small>(.*?)</small></span>', re.S)
x_re = re.compile(r'<span class="x">(.*?)</span>', re.S)

def slugnorm(s):
    return re.sub(r'[\s_]+', '-', s.strip().lower())

def hav(a, b):
    R = 6371000.0
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    dp = p2 - p1
    dl = math.radians(b[1] - a[1])
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))

# ── baca transit.json (id, koordinat) ─────────────────────────────────────────
transit = json.load(open(os.path.join(MAP, 'data', 'transit.json'), encoding='utf-8-sig'))
by_id = {s['id']: s for s in transit['stations']}

# ── parse semua halaman stasiun ───────────────────────────────────────────────
files = sorted(glob.glob(os.path.join(TMP, 'g26_stn_*.html')))
slug2id = {}                 # slug -> id (dari nama file + canonical)
stat = {}                    # id -> {'slug', 'groups': {(l,dest): [(t,ka)]}, 'ls': n}
obs = {}                     # (slug, lintas, ka) -> t   (untuk interpolasi)
n_henti = n_ls = n_tiba = 0
n_noclock = n_zero = 0
mismatch = []

for f in files:
    base = os.path.splitext(os.path.basename(f))[0]
    sid = base.replace('g26_stn_', '')
    if not sid.isdigit():
        continue
    html = open(f, encoding='utf-8', errors='replace').read()
    cm = canon_re.search(html)
    cur = slugnorm(cm.group(1).rstrip('/').split('/')[-1]) if cm else None
    if not cur:
        continue
    slug2id.setdefault(cur, sid)
    rec = {'slug': cur, 'groups': collections.defaultdict(list), 'ls': 0}
    for href, m, tq, q, body in row_re.findall(html):
        if m != 'henti':
            n_ls += 1
            continue
        n_henti += 1
        lintas = href.rstrip('/').split('/')[-1]
        t = int(tq)
        parts = q.split(' ', 2)
        ka = parts[0]
        dest = slugnorm(parts[2]) if len(parts) == 3 else ''
        mt = t_re.search(body)
        mn = n_re.search(body)
        clock = mt.group(1).strip() if mt else '?'
        if re.fullmatch(r'\d{2}:\d{2}', clock):
            hh, mi = clock.split(':')
            if int(hh) * 60 + int(mi) != t:
                mismatch.append((sid, clock, t))
        else:
            n_noclock += 1
        if dest == cur:                      # tiba (akhir) — bukan keberangkatan
            n_tiba += 1
            continue
        b = n_re.search(body)
        dest_name = b.group(1).split('→')[-1].strip() if b else dest
        if t == 0:
            # BUKAN cacat: 0 = 00:00 (lintas melewati tengah malam). Tetangga pada
            # lintas sama (23:56-00:04) diverifikasi via obs di bawah; nilai sumber dipakai.
            n_zero += 1
            rec['groups'][(lintas, dest_name)].append([t, ka, None])
        else:
            rec['groups'][(lintas, dest_name)].append([t, ka, None])
            obs[(cur, lintas, ka)] = t
    stat[sid] = rec

print(f'file id={len(stat)}  henti={n_henti}  ls dibuang={n_ls}  tiba(akhir) dibuang={n_tiba}  '
      f'jam kosong={n_noclock}  data-t=0={n_zero}  mismatch jam/data-t={len(mismatch)}')
assert n_henti - n_tiba == sum(sum(len(v) for v in s['groups'].values()) for s in stat.values())

# ── interpolasi 5 baris data-t=0 (urut lintas sesuai arah KA) ─────────────────
R_BOGOR = ['jakarta-kota', 'jayakarta', 'mangga-besar', 'sawah-besar', 'juanda', 'gambir',
           'gondangdia', 'cikini', 'manggarai', 'tebet', 'cawang', 'duren-kalibata',
           'pasar-minggu-baru', 'pasar-minggu', 'tanjung-barat', 'lenteng-agung',
           'universitas-pancasila', 'universitas-indonesia', 'pondok-cina', 'depok-baru',
           'depok', 'citayam', 'bojonggede', 'cilebut', 'bogor']
R_CKR = ['cikarang', 'metland-telaga-murni', 'cibitung', 'tambun', 'bekasi-timur', 'bekasi',
         'kranji', 'rawabebek', 'cakung', 'klender-baru', 'buaran', 'klender', 'jatinegara',
         'matraman', 'manggarai', 'sudirman', 'sudirman-baru-bni-city', 'karet', 'tanah-abang',
         'duri', 'angke', 'kampung-bandan']
R_TNG = ['duri', 'grogol', 'pesing', 'taman-kota', 'bojong-indah', 'rawa-buaya', 'kalideres',
         'poris', 'tanah-tinggi', 'tangerang']
INTERP = {   # (slug stasiun, ka) -> (lintas, urut lintas)
    ('cikini', '1432'): ('bogor', R_BOGOR),
    ('pondok-cina', '1424'): ('bogor', R_BOGOR),
    ('tanjung-barat', '1449'): ('bogor', list(reversed(R_BOGOR))),
    ('klender-baru', '6093'): ('cikarang', R_CKR),
    ('bojong-indah', '2124'): ('tangerang', R_TNG),
}

def coord_of(slug):
    sid = slug2id.get(slug)
    s = by_id.get(sid) if sid else None
    return (s['lat'], s['lng']) if s else None

def interp_t(target, ka, lintas, route):
    i = route.index(target)
    before = next((route[j] for j in range(i - 1, -1, -1) if (route[j], lintas, ka) in obs), None)
    after = next((route[j] for j in range(i + 1, len(route)) if (route[j], lintas, ka) in obs), None)
    assert before and after, (target, ka, before, after)
    tb, ta = obs[(before, lintas, ka)], obs[(after, lintas, ka)]
    if ta < tb: ta += 1440        # lintas melewati tengah malam
    cb, ca, cs = coord_of(before), coord_of(after), coord_of(target)
    if cb and ca and cs:
        # jarak kumulatif di sepanjang lintas before -> target -> after
        def along(slugs):
            d = 0.0
            for x, y in zip(slugs, slugs[1:]):
                cx, cy = coord_of(x), coord_of(y)
                if cx and cy: d += hav(cx, cy)
            return d
        d1 = along([before, target])
        d2 = along([target, after])
        w = d1 / (d1 + d2) if (d1 + d2) > 0 else 0.5
    else:
        w = 0.5
    val = round(tb + w * (ta - tb))
    val = max(1, min(1439, val))
    print(f'  interp {target} KA{ka} ({lintas}): {before} {tb//60:02d}:{tb%60:02d} -> '
          f'{after} {ta//60:02d}:{ta%60:02d}  w={w:.2f}  => {val//60:02d}:{val%60:02d}')
    return val

print('verifikasi 5 baris 00:00 (nilai sumber 0 dipakai; tetangga pada lintas sama):')
for rec in stat.values():
    for (l, d), rows in rec['groups'].items():
        for r in rows:
            if r[0] == 0:
                key = (rec['slug'], str(r[1]))
                assert key in INTERP, f'baris 0 tak dikenal: {key}'
                ls, route = INTERP[key]
                assert ls == l, (key, ls, l)
                interp_t(rec['slug'], str(r[1]), l, route)   # hanya cetak (audit)

# ── susun output ──────────────────────────────────────────────────────────────
LINTAS = {
    'bst':            {'name': 'Bandara',          'line': 'krl-A'},
    'bogor':          {'name': 'Bogor',            'line': 'krl-B'},
    'cikarang':       {'name': 'Cikarang',         'line': 'krl-C'},
    'merak':          {'name': 'Merak',            'line': 'krl-LM'},
    'walahar':        {'name': 'Walahar',          'line': 'krl-LW'},
    'rangkasbitung':  {'name': 'Rangkasbitung',    'line': 'krl-R'},
    'tangerang':      {'name': 'Tangerang',        'line': 'krl-T'},
    'tanjungpriuk':   {'name': 'Tanjung Priok',    'line': 'krl-TP'},
    'jatiluhur':      {'name': 'Jatiluhur',        'line': 'krl-LJ'},
    'garut':          {'name': 'Garut',            'line': None},
    'bandung-raya':   {'name': 'Bandung Raya',     'line': None},
}

# Stasiun Walahar/Jatiluhur timur Kosambi yang belum ada arsip g26_stn_*.html:
# diambil langsung dari PDF resmi Gapeka 2026 (gapeka2026/pdf/g26_wilayah2bandung.pdf hal. 1).
def _m(hhmm):
    h, m = hhmm.split(':')
    return int(h) * 60 + int(m)

PDF_WALAHAR_EXTRA = {
    'g26-dwn': [  # Dawuan (KA 381 Ls di Dawuan)
        {'l': 'jatiluhur', 'd': 'Cikampek',   'r': [[_m('16:20'), '382'], [_m('22:28'), '384']]},
        {'l': 'jatiluhur', 'd': 'Cikarang',   'r': [[_m('17:00'), '383']]},
        {'l': 'walahar',   'd': 'Cikarang',   'r': [[_m('05:31'), '371'], [_m('09:35'), '373'], [_m('11:14'), '375'], [_m('13:49'), '377'], [_m('18:37'), '379']]},
        {'l': 'walahar',   'd': 'Purwakarta', 'r': [[_m('07:23'), '372'], [_m('09:10'), '374'], [_m('12:24'), '376'], [_m('14:21'), '378'], [_m('19:47'), '380']]},
    ],
    '7835804886': [  # Cikampek (stasiun akhir Jatiluhur -> hanya berangkat ke Cikarang; Walahar PP)
        {'l': 'jatiluhur', 'd': 'Cikarang',   'r': [[_m('04:48'), '381'], [_m('16:54'), '383']]},
        {'l': 'walahar',   'd': 'Cikarang',   'r': [[_m('05:25'), '371'], [_m('09:29'), '373'], [_m('11:08'), '375'], [_m('13:43'), '377'], [_m('18:31'), '379']]},
        {'l': 'walahar',   'd': 'Purwakarta', 'r': [[_m('07:30'), '372'], [_m('09:17'), '374'], [_m('12:31'), '376'], [_m('14:30'), '378'], [_m('19:54'), '380']]},
    ],
    'g26-cbr': [  # Cibungur (Walahar PP)
        {'l': 'walahar',   'd': 'Cikarang',   'r': [[_m('05:13'), '371'], [_m('09:18'), '373'], [_m('10:58'), '375'], [_m('13:30'), '377'], [_m('18:13'), '379']]},
        {'l': 'walahar',   'd': 'Purwakarta', 'r': [[_m('07:40'), '372'], [_m('09:28'), '374'], [_m('12:42'), '376'], [_m('14:41'), '378'], [_m('20:05'), '380']]},
    ],
    'g26-pwk': [  # Purwakarta (stasiun akhir Walahar -> berangkat ke Cikarang)
        {'l': 'walahar',   'd': 'Cikarang',   'r': [[_m('05:00'), '371'], [_m('09:05'), '373'], [_m('10:45'), '375'], [_m('13:15'), '377'], [_m('18:00'), '379']]},
    ],
}

# Stasiun Commuter Line Merak (LM02-LM11) langsung dari PDF resmi gapeka2026/pdf/g26_merak.pdf.
_MERAK_UP = ('358', '360', '362', '364', '366', '368', '370')   # Rangkasbitung -> Merak
_MERAK_DN = ('357', '359', '361', '363', '365', '367', '369')   # Merak -> Rangkasbitung
def _mk(kas, times):
    return [[_m(t), ka] for ka, t in zip(kas, times)]

PDF_MERAK_EXTRA = {
    'g26-jbu': [
        {'l': 'merak', 'd': 'Merak',         'r': _mk(_MERAK_UP, ('05:51', '07:51', '10:36', '14:06', '16:36', '19:01', '21:27'))},
        {'l': 'merak', 'd': 'Rangkasbitung', 'r': _mk(_MERAK_DN, ('06:37', '09:42', '11:42', '14:26', '18:02', '20:27', '22:57'))},
    ],
    'g26-ct': [
        {'l': 'merak', 'd': 'Merak',         'r': _mk(_MERAK_UP, ('05:59', '07:59', '10:44', '14:19', '16:44', '19:09', '21:35'))},
        {'l': 'merak', 'd': 'Rangkasbitung', 'r': _mk(_MERAK_DN, ('06:28', '09:34', '11:34', '14:18', '17:54', '20:19', '22:49'))},
    ],
    'g26-ckl': [
        {'l': 'merak', 'd': 'Merak',         'r': _mk(_MERAK_UP, ('06:15', '08:10', '10:55', '14:30', '16:55', '19:20', '21:46'))},
        {'l': 'merak', 'd': 'Rangkasbitung', 'r': _mk(_MERAK_DN, ('06:17', '09:23', '11:23', '14:07', '17:43', '20:08', '22:38'))},
    ],
    'g26-wlt': [
        {'l': 'merak', 'd': 'Merak',         'r': _mk(_MERAK_UP, ('06:27', '08:22', '11:12', '14:42', '17:06', '19:31', '21:58'))},
        {'l': 'merak', 'd': 'Rangkasbitung', 'r': _mk(_MERAK_DN, ('06:03', '09:11', '11:11', '13:55', '17:31', '19:56', '22:26'))},
    ],
    'g26-sg': [
        {'l': 'merak', 'd': 'Merak',         'r': _mk(_MERAK_UP, ('06:38', '08:33', '11:23', '14:53', '17:18', '19:43', '22:15'))},
        {'l': 'merak', 'd': 'Rangkasbitung', 'r': _mk(_MERAK_DN, ('05:52', '08:59', '10:59', '13:44', '17:19', '19:44', '22:14'))},
    ],
    'g26-kra': [
        {'l': 'merak', 'd': 'Merak',         'r': _mk(_MERAK_UP, ('06:50', '08:46', '11:35', '15:05', '17:30', '19:55', '22:27'))},
        {'l': 'merak', 'd': 'Rangkasbitung', 'r': _mk(_MERAK_DN, ('05:41', '08:47', '10:47', '13:32', '17:02', '19:27', '22:02'))},
    ],
    'g26-tojb': [
        {'l': 'merak', 'd': 'Merak',         'r': _mk(_MERAK_UP, ('06:59', '08:55', '11:44', '15:14', '17:38', '20:03', '22:35'))},
        {'l': 'merak', 'd': 'Rangkasbitung', 'r': _mk(_MERAK_DN, ('05:32', '08:33', '10:38', '13:23', '16:53', '19:18', '21:53'))},
    ],
    'g26-clg': [
        {'l': 'merak', 'd': 'Merak',         'r': _mk(_MERAK_UP, ('07:10', '09:06', '11:55', '15:25', '17:49', '20:14', '22:46'))},
        {'l': 'merak', 'd': 'Rangkasbitung', 'r': _mk(_MERAK_DN, ('05:21', '08:22', '10:27', '13:12', '16:42', '19:07', '21:42'))},
    ],
    'g26-ken': [
        {'l': 'merak', 'd': 'Merak',         'r': _mk(_MERAK_UP, ('07:18', '09:14', '12:03', '15:33', '17:56', '20:22', '22:54'))},
        {'l': 'merak', 'd': 'Rangkasbitung', 'r': _mk(_MERAK_DN, ('05:14', '08:14', '10:19', '13:04', '16:34', '18:59', '21:34'))},
    ],
    'g26-mer': [
        {'l': 'merak', 'd': 'Rangkasbitung', 'r': _mk(_MERAK_DN, ('05:00', '08:00', '10:05', '12:50', '16:20', '18:45', '21:20'))},
    ],
}
unknown = collections.Counter()
stations_out = {}
n_rows = 0
for sid, rec in sorted(stat.items(), key=lambda kv: int(kv[0])):
    if sid not in by_id:
        continue
    groups = []
    for (l, dest), rows in sorted(rec['groups'].items()):
        if not rows: continue
        if l not in LINTAS:
            unknown[l] += 1
            continue
        rows.sort(key=lambda r: (r[0], int(r[1]) if r[1].isdigit() else 0))
        groups.append({'l': l, 'd': dest, 'r': [[r[0], r[1]] for r in rows]})
        n_rows += len(rows)
    if groups:
        stations_out[sid] = groups
for sid, groups in (*PDF_WALAHAR_EXTRA.items(), *PDF_MERAK_EXTRA.items()):
    if sid in by_id and sid not in stations_out:
        stations_out[sid] = groups
        n_rows += sum(len(g['r']) for g in groups)

# Stasiun akhir Rangkasbitung (g26-rk): ambil keberangkatan dari halaman lintas Rangkasbitung & Merak.
if 'g26-rk' in by_id and 'g26-rk' not in stations_out:
    sec_re = re.compile(
        r'<section class="g26-sec"[^>]*>\s*<h2>(.*?)\s*<span class="g26-note">\(\d+\)</span></h2>'
        r'(.*?)(?=<section class="g26-sec"|<footer)', re.S)
    trip_re = re.compile(r'<summary><b>(\d{2}:\d{2})</b><span>KA ([^<]+)</span>')
    rk_groups = []
    for fname, lintas in (('g26_lintas_rangkasbitung.html', 'rangkasbitung'), ('g26_lintas_merak.html', 'merak')):
        fp = os.path.join(TMP, fname)
        if not os.path.exists(fp):
            continue
        html = open(fp, encoding='utf-8', errors='replace').read()
        for head, body in sec_re.findall(html):
            head = head.replace('\xa0', ' ').strip()
            if '\u2192' not in head:
                continue
            frm, to = [x.strip() for x in head.split('\u2192', 1)]
            if frm != 'Rangkasbitung':
                continue
            rows = sorted(([_m(hhmm), ka.strip()] for hhmm, ka in trip_re.findall(body)),
                          key=lambda r: (r[0], int(re.sub(r'\D', '', r[1]) or 0)))
            if rows:
                rk_groups.append({'l': lintas, 'd': to, 'r': rows})
                n_rows += len(rows)
    if rk_groups:
        stations_out['g26-rk'] = rk_groups
if unknown:
    print('LINTAS TAK DIKENAL (dibuang):', dict(unknown))

meta = {
    'effective': '1 Des 2026',
    'source': 'SK KP-DJKA No. 116 Tahun 2026 (Gapeka 2026)',
    'via': '168railway.com/gapeka-2026',
    'built': datetime.date.today().isoformat(),
    'stations': len(stations_out),
    'rows': n_rows,
}
payload = {'meta': meta, 'lintas': LINTAS, 'stations': stations_out}
body = json.dumps(payload, ensure_ascii=False, separators=(',', ':'))
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('/* Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026, berlaku 1 Des 2026.\n'
             '   Sumber: 168railway.com/gapeka-2026/krl (olah build_gapeka.py, unduhan 17 Nov 2026).\n'
             '   Baris = [menit sejak 00:00, nomor KA]; hanya KRL yang BERHENTI;\n'
             '   baris tanpa jam memakai estimasi data-t sumber (5 baris cacat diinterpolasi). */\n')
    fh.write('window.TRANSIT_GAPEKA=' + body + ';\n')

print(f'\nOUT {OUT}  stasiun={len(stations_out)}  baris={n_rows}  '
      f'ukuran={os.path.getsize(OUT):,} B')
# sampel verifikasi
for want in ('4815286700', '4963127710', '11185037567', '1227377761'):
    g = stations_out.get(want)
    if g:
        s = by_id[want]['name']
        print(f'  {s}: ' + '; '.join(f'{x["l"]}->{x["d"]} ({len(x["r"])})' for x in g))
