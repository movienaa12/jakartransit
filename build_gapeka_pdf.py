#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Bangun js/gapeka.js dari 5 PDF resmi Gapeka 2026 + Excel Breakdown 2026.

Sumber:
  g26_jabodetabek.pdf, g26_basoetta.pdf, g26_merak.pdf, g26_nambo.pdf,
  g26_wilayah2bandung.pdf  (di gapeka2026/pdf/, identik dgn lampiran resmi)
  Breakdown_Relasi_Line_Stasiun_Commuter_Line_2026.xlsx (kode stasiun per line)

Aturan (hasil recon; cocok dgn data lama):
  - Tiap blok tabel: baris header ('NO.','NOMOR KA','RELASI','STASIUN',...) ->
    baris kolom stasiun -> data. Satu halaman bisa berisi beberapa blok
    (nambo 2 arah, merak 2 blok, bandung 2 blok); hal13 dua band berdampingan.
  - Waktu HH.MM / HH:MM -> menit sejak 00:00; 'Ls' (lewat) dilewati; sel kosong =
    tak melayani; sel stasiun == tujuan dibuang (tiba-akhir).
  - dest = token terakhir relasi. Baris basoetta (2 kolom NOMOR KA) memakai PIVOT DURI:
    ka1 = sel SEBELUM kolom DURI (dest Duri), ka2 = sel DARI kolom DURI (dest = token
    terakhir sesudah DU).
  - Baris ka 'A - B' (2 KA / Full Racket): hanya ka1 yang diparse (segmen relasi
    pertama, semua waktu baris); ka2 punya baris sendiri di halaman arah berlawanan.
  - Stasiun dipetakan via kode Excel (per line) + nama -> transit.json; stasiun yang
    tak ada di peta dilewati (dilaporkan).
  - Lintas per halaman, KECUALI 5747/5776/2115/2124 -> tangerang, 5701/5004/
    6089/6091/6093 -> cikarang, dan Bandung hal1 difilter lewat kolom NAMA KA
    (hanya Commuter Line Walahar & Jatiluhur). Bandung hal2/hal3 (Garut, Bandung
    Raya, tabel transposed) tidak dipakai.

Output: window.TRANSIT_GAPEKA = { meta, lintas, stations }.
  stations[id] = [ {l: lintas, d: tujuan, r: [[menit, ka], ...]}, ... ]
Jalankan: python -u build_gapeka_pdf.py
"""
import re
import os
import json
import collections
import datetime
from pathlib import Path

import pdfplumber
import openpyxl

ROOT = Path(__file__).resolve().parent
PDFDIR = Path(os.environ.get("GAPEKA_PDF_DIR") or (ROOT / "gapeka2026" / "pdf"))
EXCEL = Path(
    os.environ.get("GAPEKA_EXCEL_PATH")
    or (ROOT / "gapeka2026" / "Breakdown_Relasi_Line_Stasiun_Commuter_Line_2026.xlsx")
)
OUT = ROOT / "js" / "gapeka.js"
OLD = Path(os.environ.get("GAPEKA_OLD_PATH") or (ROOT / "data" / "gapeka_old.js"))

TIME_RE = re.compile(r'(\d{2})[.:](\d{2})$')
KA_RE = re.compile(r'\d{3,4}[A-Z]?$')
PAIR_RE = re.compile(r'(\d{3,4}[A-Z]?)\s*-\s*(\d{3,4}[A-Z]?)$')
NAME_CODE_RE = re.compile(r'^(.+?)\s*\(([A-Za-z]{2,5})\)$')

# kode yang tak ada di Excel (dipakai PDF) / nama Excel yang perlu dibetulkan
CODE_EXTRA = {
    'POK': 'Pondok Jati',                  # p5-8 (Excel C memakai PDJ)
    'SUDB': 'BNI City',                    # p5-8 (Sudirman Baru)
    'JIS': 'Jakarta International Stadium',  # p13 (Excel TP belum ada)
    'JMU': 'Jurangmangu',                  # p9-10 (Excel R menulis JMG)
    'JTK': 'Jatake',                       # p9-10
    'RU': 'Rawa Buntu',                    # p9-10 (Excel R menulis RWB)
    'PDRG': 'Pondok Rajeg',                # nambo
    'JAY': 'Jayakarta',                    # p1-4
    'GMR': 'Gambir',                       # p1-4 (selalu Ls)
    'GPI': 'Gunung Putri',                 # cabang nambo
}

# norm(nama) -> norm(nama transit.json)
NORM_ALIAS = {
    'tanjungpriok': 'tanjungpriuk',
}

DEST_FALLBACK = {
    'merak': 'Merak',
    'rangkasbitung': 'Rangkasbitung',
    'cikampek': 'Cikampek',
    'purwakarta': 'Purwakarta',
    'garut': 'Garut',
}

PAGES = {
    'g26_jabodetabek.pdf': {1: 'bogor', 2: 'bogor', 3: 'bogor', 4: 'bogor',
                            5: 'cikarang', 6: 'cikarang', 7: 'cikarang',
                            8: 'cikarang', 9: 'rangkasbitung',
                            10: 'rangkasbitung', 11: 'tangerang',
                            12: 'tangerang', 13: 'tanjungpriuk'},
    'g26_nambo.pdf': {1: 'bogor'},
    'g26_merak.pdf': {1: 'merak'},
    'g26_basoetta.pdf': {1: 'bst', 2: 'bst'},
    'g26_wilayah2bandung.pdf': {1: 'bandung'},
}

# baris yang lintasnya beda dari halaman
KA_OVERRIDE = {
    '5747': 'tangerang', '5776': 'tangerang',
    '2115': 'tangerang', '2124': 'tangerang',
    '5701': 'cikarang', '5004': 'cikarang',
    '6089': 'cikarang', '6091': 'cikarang', '6093': 'cikarang',
}

LINE_OF = {
    'bst': 'A', 'bogor': 'B', 'cikarang': 'C', 'merak': 'LM',
    'walahar': 'LW', 'jatiluhur': 'LJ', 'rangkasbitung': 'R',
    'tangerang': 'T', 'tanjungpriuk': 'TP',
}

LINTAS = {
    'bst':           {'name': 'Bandara',        'line': 'krl-A'},
    'bogor':         {'name': 'Bogor',          'line': 'krl-B'},
    'cikarang':      {'name': 'Cikarang',       'line': 'krl-C'},
    'merak':         {'name': 'Merak',          'line': 'krl-LM'},
    'walahar':       {'name': 'Walahar',        'line': 'krl-LW'},
    'rangkasbitung': {'name': 'Rangkasbitung',  'line': 'krl-R'},
    'tangerang':     {'name': 'Tangerang',      'line': 'krl-T'},
    'tanjungpriuk':  {'name': 'Tanjung Priok',  'line': 'krl-TP'},
    'jatiluhur':     {'name': 'Jatiluhur',      'line': 'krl-LJ'},
    'garut':         {'name': 'Garut',          'line': None},
    'bandung-raya':  {'name': 'Bandung Raya',   'line': None},
}

# ----------------------------------------------------------------- util

def cell(v):
    if v is None:
        return ''
    return re.sub(r'\s+', ' ', str(v)).strip()


def norm(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())


def parse_time(v):
    m = TIME_RE.match(cell(v))
    if not m:
        return None
    h, mm = int(m.group(1)), int(m.group(2))
    if h > 23 or mm > 59:
        return None
    return h * 60 + mm


def relasi_tokens(rel):
    """Token kode/nama stasiun dlm relasi: 'Kpb-Pse-Ckr' -> [Kpb, Pse, Ckr]."""
    return [t.strip() for t in re.split(r'[-–]', rel) if t.strip()]


def ka_fmt(ka):
    """'805F' -> '805f' (data lama memakai sufiks huruf kecil)."""
    return ka.lower()


# ------------------------------------------------------- Excel: kode->nama

def clean_excel_name(n):
    return re.sub(r'\s*\(Cabang[^)]*\)', '', n).strip()


def load_excel():
    """Kode stasiun -> nama resmi PER LINE + urutan stasiun + nama global."""
    wb = openpyxl.load_workbook(EXCEL, data_only=True, read_only=True)
    ws = wb['Daftar Stasiun']
    rows = list(ws.iter_rows(values_only=True))
    hdr = None
    for r in rows[:10]:
        vals = [cell(c).upper() for c in r]
        if 'KODE STASIUN' in vals and 'NAMA STASIUN' in vals:
            hdr = vals
            break
    assert hdr, 'header Daftar Stasiun tak ditemukan'
    code_i = hdr.index('KODE STASIUN')
    name_i = hdr.index('NAMA STASIUN')
    line_i = hdr.index('KODE LINE')
    urut_i = hdr.index('URUTAN')
    per_line = collections.defaultdict(dict)
    urut = collections.defaultdict(list)
    global_name = {}
    for r in rows[3:]:
        code = cell(r[code_i]).upper()
        nama = clean_excel_name(cell(r[name_i]))
        line = cell(r[line_i]).upper()
        if not code or not nama:
            continue
        per_line[line][code] = nama
        urut[line].append((int(r[urut_i]) if isinstance(r[urut_i], (int, float)) else len(urut[line]) + 1, code))
        global_name.setdefault(code, nama)
    wb.close()
    return per_line, global_name, urut


def load_transit():
    t = json.load(open(os.path.join(ROOT, 'data', 'transit.json'),
                       encoding='utf-8-sig'))
    names = {st['id']: st['name'] for st in t['stations']}
    cand = collections.defaultdict(list)
    for st in t['stations']:
        cand[norm(st['name'])].append(st)
    by_norm = {}
    for n, lst in cand.items():
        # utamakan simpul KRL (satu nama bisa punya simpul KRL & TJ)
        krl = [s for s in lst if any(x.startswith('krl-') for x in (s.get('lines') or []))]
        by_norm[n] = (krl or lst)[0]['id']
    return names, by_norm


# --------------------------------------------------------------- parsing

def table_rows(page):
    out = []
    for tb in page.extract_tables() or []:
        rows = [[cell(c) for c in r] for r in tb]
        if rows:
            out.append(rows)
    return out


def split_hal13(rows):
    """Hal13: dua blok berdampingan dlm tabel sama (idx 0-9 & 11-20)."""
    left, right = [], []
    for r in rows:
        pad = r + [''] * 22
        left.append(pad[0:10])
        right.append(pad[11:21])
    return [left, right]


def split_stacked(rows):
    """Pisahkan blok ber-header sendiri yg bertumpuk dlm satu tabel."""
    hdrs = [i for i, r in enumerate(rows)
            if sum(1 for c in r if c == 'NOMOR KA') == 1]
    segs = []
    for n, h in enumerate(hdrs):
        start = h - 1 if h > 0 and 'RELASI' in rows[h - 1] else h
        end = hdrs[n + 1] if n + 1 < len(hdrs) else len(rows)
        segs.append(rows[start:end])
    return segs


def find_header(rows):
    for i, r in enumerate(rows[:6]):
        for j, c in enumerate(r):
            if c == 'NOMOR KA':
                return i, j
    return None, None


def find_colrow(rows, h_i):
    for i in range(h_i + 1, min(h_i + 4, len(rows))):
        filled = [c for c in rows[i][3:] if c]
        if len(filled) >= 4 and not any(TIME_RE.match(c) for c in filled):
            return i
    return None


def parse_block(rows, lintas_hint):
    """Parse satu blok -> list of dict(ka, pair, rel, times{col: menit}, nama)."""
    h_i, kai = find_header(rows)
    if h_i is None:
        return None
    hdr = rows[h_i]
    if 'RELASI' not in hdr:
        return None
    rel_j = hdr.index('RELASI')
    nama_j = hdr.index('NAMA KA') if 'NAMA KA' in hdr else None
    colrow_i = find_colrow(rows, h_i)
    if colrow_i is None:
        return None
    colrow = rows[colrow_i]

    out = []
    for r in rows[h_i + 1:]:
        pad = r + [''] * (len(colrow) + 2)
        ka = pad[kai] if kai < len(pad) else ''
        if not ka:
            continue
        m = PAIR_RE.match(ka)
        if m:
            ka1, ka2, pair = m.group(1), m.group(2), True
            rel = pad[rel_j] if rel_j < len(pad) else ''
            rel = re.split(r'\s+-\s+', rel)[0] if rel else rel
        elif KA_RE.match(ka):
            ka1, ka2, pair = ka, None, False
            rel = pad[rel_j] if rel_j < len(pad) else ''
        else:
            continue
        if not rel:
            continue
        times = {}
        for j, c in enumerate(colrow):
            if not c or j < 3:
                continue
            mn = parse_time(pad[j]) if j < len(pad) else None
            if mn is not None:
                times[j] = mn
        nama = pad[nama_j] if nama_j is not None and nama_j < len(pad) else ''
        out.append({'ka': ka_fmt(ka1), 'pair': pair, 'rel': rel,
                    'times': times, 'nama': nama, 'names': False,
                    'colrow': colrow})
    return out


def parse_basoetta(rows):
    """Baris basoetta: 2 kolom NOMOR KA, pivot DURI (lihat docstring)."""
    h_i, kai = find_header(rows)
    if h_i is None:
        return None
    hdr = rows[h_i]
    rel_j = hdr.index('RELASI')
    colrow_i = find_colrow(rows, h_i)
    if colrow_i is None:
        return None
    colrow = rows[colrow_i]
    pivot = None
    for j, c in enumerate(colrow):
        if c and norm(c) == 'duri':
            pivot = j
            break
    if pivot is None:
        return None
    out = []
    for r in rows[h_i + 1:]:
        pad = r + [''] * (len(colrow) + 2)
        ka1 = pad[kai] if kai < len(pad) else ''
        ka2 = pad[kai + 1] if kai + 1 < len(pad) else ''
        if not KA_RE.match(ka1):
            continue
        rel = pad[rel_j] if rel_j < len(pad) else ''
        if not rel:
            continue
        tokens = relasi_tokens(rel)
        du_i = None
        for i, t in enumerate(tokens):
            if t.upper() in ('DU', 'DRI', 'DURI') or norm(t) == 'duri':
                du_i = i
                break
        # ka1: sel sebelum kolom DURI -> tujuan Duri
        t1 = {}
        for j in range(3, pivot):
            if j < len(pad):
                mn = parse_time(pad[j])
                if mn is not None:
                    t1[j] = mn
        if t1 or du_i is None:
            out.append({'ka': ka_fmt(ka1), 'rel': rel, 'times': t1,
                        'dest': 'Duri', 'names': True, 'colrow': colrow})
        # ka2: sel dari kolom DURI -> tujuan token terakhir sesudah DU
        if du_i is not None and du_i < len(tokens) - 1:
            t2 = {}
            for j in range(pivot, len(colrow)):
                if j < len(pad):
                    mn = parse_time(pad[j])
                    if mn is not None:
                        t2[j] = mn
            out.append({'ka': ka_fmt(ka2), 'rel': rel, 'times': t2,
                        'dest': tokens[-1], 'names': True, 'colrow': colrow})
    return out


# --------------------------------------------------------------- main

per_line, global_name, urut = load_excel()
names, by_norm = load_transit()
ID_BY_NORM = dict(by_norm)


def station_id(name):
    n = norm(name)
    n = NORM_ALIAS.get(n, n)
    return ID_BY_NORM.get(n)


def resolve_code(c, line):
    """Sel kolom stasiun -> nama stasiun (belum tentu ada di transit.json)."""
    c = c.strip()
    if not c:
        return None
    m = NAME_CODE_RE.match(c)
    if m:
        code, hint = m.group(2).upper(), m.group(1).strip()
    else:
        code, hint = c.upper(), None
    if code in CODE_EXTRA:
        return CODE_EXTRA[code]
    if code in per_line.get(line, {}):
        return per_line[line][code]
    if code in global_name:
        return global_name[code]
    if hint:
        return hint
    if len(code) > 4 or ' ' in c:
        return c
    return None


def resolve_dest(token, line):
    """Token relasi -> nama tujuan (display transit.json bila ada)."""
    token = token.strip()
    if not token:
        return None
    up = token.upper()
    if up in CODE_EXTRA:
        name = CODE_EXTRA[up]
    elif up in per_line.get(line, {}):
        name = per_line[line][up]
    elif up in global_name:
        name = global_name[up]
    else:
        name = token
    sid = station_id(name)
    if sid:
        return 'Parung Panjang' if names[sid] == 'Parungpanjang' else names[sid]
    res = DEST_FALLBACK.get(norm(name), name)
    return 'Parung Panjang' if res == 'Parungpanjang' else res


records = []
skipped = collections.Counter()
block_sizes = []
unresolved = collections.Counter()
dest_unresolved = collections.Counter()


def add_records(recs, lintas):
    for rec in recs:
        if lintas == 'bandung':
            nm = rec.get('nama', '').lower()
            if 'walahar' in nm:
                l = 'walahar'
            elif 'jatiluh' in nm:
                l = 'jatiluhur'
            else:
                skipped['bandung: NAMA KA lain'] += 1
                continue
        else:
            l = lintas
        l = KA_OVERRIDE.get(rec['ka'], l)
        line = LINE_OF.get(l)
        if 'dest' in rec:
            dest = resolve_dest(rec['dest'], line) if rec['dest'] else None
        else:
            toks = relasi_tokens(rec['rel'])
            dest = resolve_dest(toks[-1], line) if toks else None
        if not dest:
            dest_unresolved[(l, rec['rel'])] += 1
            continue
        times = {}
        for j, mn in rec['times'].items():
            raw = rec['colrow'][j] if j < len(rec['colrow']) else ''
            cname = raw if rec['names'] else resolve_code(raw, line)
            if not cname:
                unresolved[(l, raw or '?')] += 1
                continue
            times[cname] = mn
        records.append({'lintas': l, 'ka': rec['ka'], 'dest': dest,
                        'times': times, 'src': rec['rel']})


for fname, pages in PAGES.items():
    path = os.path.join(PDFDIR, fname)
    with pdfplumber.open(path) as pdf:
        for pno, lintas in pages.items():
            page = pdf.pages[pno - 1]
            for rows in table_rows(page):
                if fname == 'g26_basoetta.pdf':
                    recs = parse_basoetta(rows)
                    if recs is None:
                        skipped[f'{fname} p{pno}: header?'] += 1
                        continue
                    block_sizes.append((fname, pno, len(recs)))
                    add_records(recs, lintas)
                elif pno == 13 and fname == 'g26_jabodetabek.pdf':
                    for half in split_hal13(rows):
                        recs = parse_block(half, lintas)
                        if recs is None:
                            skipped[f'{fname} p{pno} half'] += 1
                            continue
                        block_sizes.append((fname, pno, len(recs)))
                        add_records(recs, lintas)
                else:
                    for seg in split_stacked(rows):
                        recs = parse_block(seg, lintas)
                        if recs is None:
                            skipped[f'{fname} p{pno} seg'] += 1
                            continue
                        block_sizes.append((fname, pno, len(recs)))
                        add_records(recs, lintas)

print('=== blok ===')
for (f, p, n) in block_sizes:
    print(f'  {f:26} p{p:<3} {n:>3} baris')

# ------------------------------------------------- dedup (lintas, ka, dest)
uniq = {}
n_dup = 0
conflicts = []
for rec in records:
    key = (rec['lintas'], rec['ka'], rec['dest'])
    prev = uniq.get(key)
    if prev is None:
        uniq[key] = rec
        continue
    a = sorted((j, m) for j, m in prev['times'].items())
    b = sorted((j, m) for j, m in rec['times'].items())
    if a == b:
        n_dup += 1
    else:
        conflicts.append((key, len(prev['times']), len(rec['times'])))
records = list(uniq.values())

# --------------------------------------------- susun stations[id]
groups = collections.defaultdict(list)
for rec in records:
    dest_id = station_id(rec['dest'])
    for cname, mn in rec['times'].items():
        sid = station_id(cname)
        if sid is None:
            unresolved[(rec['lintas'], cname)] += 1
            continue
        if sid == dest_id:
            continue
        groups[(sid, rec['lintas'], rec['dest'])].append([mn, rec['ka']])

stations_out = {}
n_rows = 0
for (sid, l, d), rows in groups.items():
    rows.sort(key=lambda r: (r[0], int(re.sub(r'\D', '', r[1]) or 0)))
    stations_out.setdefault(sid, []).append({'l': l, 'd': d, 'r': rows})
    n_rows += len(rows)
for sid in stations_out:
    stations_out[sid].sort(key=lambda g: (g['l'], g['d']))
stations_out = {k: stations_out[k]
                for k in sorted(stations_out, key=lambda x: int(x) if x.isdigit() else 0)}

# ---------------------------------------------------------------- laporan
print(f'\nrecords={len(records)}  dup(identik)={n_dup}  konflik={len(conflicts)}')
if conflicts:
    for c in conflicts[:20]:
        print('  KONFLIK', c)
print('dilewati:', dict(skipped))
if unresolved:
    print('\nstasiun tak terpetakan (lintas, nama, jumlah):')
    for (l, nm), n in unresolved.most_common(40):
        print(f'  {l:14} {nm:34} {n}')
if dest_unresolved:
    print('tujuan tak terpetakan:', dict(dest_unresolved))

# perbandingan dgn data lama
if os.path.exists(OLD):
    s = open(OLD, encoding='utf-8').read()
    k = 'window.TRANSIT_GAPEKA='
    old = json.loads(s[s.index(k) + len(k):s.rindex(';')])
    old_dest = collections.defaultdict(collections.Counter)
    for sid, gs in old['stations'].items():
        for g in gs:
            old_dest[g['l']][g['d']] += len(g['r'])
    new_dest = collections.defaultdict(collections.Counter)
    for sid, gs in stations_out.items():
        for g in gs:
            new_dest[g['l']][g['d']] += len(g['r'])
    print('\n=== dest per lintas: baru vs lama ===')
    for l in sorted(set(old_dest) | set(new_dest)):
        o, n = old_dest.get(l, {}), new_dest.get(l, {})
        if o == n:
            continue
        print(f'  {l}:')
        for d in sorted(set(o) | set(n)):
            if o.get(d) != n.get(d):
                print(f'     {d:32} lama={o.get(d, 0):>6}  baru={n.get(d, 0):>6}')
    old_names = {names.get(i, i) for i in old['stations']}
    new_names = {names.get(i, i) for i in stations_out}
    print('stasiun hanya di lama:', sorted(old_names - new_names))
    print('stasiun hanya di baru:', sorted(new_names - old_names))
    print('id hanya di lama:', sorted(set(old['stations']) - set(stations_out)))
    print('id hanya di baru:', sorted(set(stations_out) - set(old['stations'])))

# ---------------------------------------------------------------- output
meta = {
    'effective': '1 Des 2026',
    'source': 'SK KP-DJKA No. 116 Tahun 2026 (Gapeka 2026)',
    'via': 'PDF resmi Gapeka 2026 (DJKA) + Excel Breakdown Relasi Line Stasiun Commuter Line 2026',
    'built': datetime.date.today().isoformat(),
    'stations': len(stations_out),
    'rows': n_rows,
}
payload = {'meta': meta, 'lintas': LINTAS, 'stations': stations_out}
body = json.dumps(payload, ensure_ascii=False, separators=(',', ':'))
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('/* Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026, berlaku 1 Des 2026.\n'
             '   Sumber: 5 PDF resmi jadwal Gapeka 2026 (DJKA) + Breakdown Relasi Line\n'
             '   Stasiun Commuter Line 2026 (kode & urutan stasiun). Olah build_gapeka_pdf.py.\n'
             '   Baris = [menit sejak 00:00, nomor KA]; hanya KRL yang BERHENTI. */\n')
    fh.write('window.TRANSIT_GAPEKA=' + body + ';\n')

print(f'\nOUT {OUT}  stasiun={len(stations_out)}  baris={n_rows}  '
      f'ukuran={os.path.getsize(OUT):,} B')

# --------------------------------------------------- verifikasi sampel
def chk(st_name, l, dest, ka, mn):
    sid = station_id(st_name)
    ok = False
    for g in stations_out.get(sid, []):
        if g['l'] == l and g['d'] == dest and [mn, ka] in g['r']:
            ok = True
    print(('  OK   ' if ok else '  GAGAL') + f' {st_name} {l} {dest} {ka} {mn // 60:02d}:{mn % 60:02d}')
    return ok

print('\nverifikasi sampel:')
chk('Manggarai', 'bst', 'Duri', '801', 300)
chk('Duri', 'bst', 'Bandara Soekarno-Hatta', '802', 318)
chk('Duri', 'bst', 'Bogor', '812', 448)
chk('Bandara Soekarno-Hatta', 'bst', 'Duri', '803', 357)
chk('BNI City', 'bst', 'Manggarai', '804', 397)
chk('Manggarai', 'cikarang', 'Kampung Bandan', '5701', 255)
chk('Nambo', 'bogor', 'Jakarta Kota', '1501', 295)
chk('Cikarang', 'walahar', 'Purwakarta', '372', 374)
chk('Cikarang', 'jatiluhur', 'Cikampek', '382', 934)
