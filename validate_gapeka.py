#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Validasi js/gapeka.js (papan stasiun, sumber HTML 168railway) vs PDF Gapeka 2026.

Cara kerja:
  1. Parse PDF â†’ per nomor KA (baris posisi-pertama): sel per kode kolom stasiun.
  2. Tiap baris papan (stasiun, KA, jam) dicocokkan ke sel PDF yang sama persis,
     lalu stasiun "memilih" kolomnya sendiri (voting) â€” kode kolom tak perlu
     dipetakan manual.
  3. Arah balik: tiap berhenti di PDF (sel jam, bukan 'Ls') harus ada di papan,
     kecuali stasiun tujuan akhir (tiba = bukan keberangkatan) dan stasiun yang
     memang tak punya halaman di sumber HTML (mis. Pasar Senen).

Lulus = 0 kecuali: baris interpolasi build_gapeka (5, sudah diketahui) dan
lintas di luar PDF (bandara/merak/walahar/jatiluhur/garut/bandung-raya).
Butuh: pip install pdfplumber
"""
import os, re, json, collections
import pdfplumber

ROOT = os.path.dirname(os.path.abspath(__file__))
PDF = os.path.join(ROOT, 'gapeka2026', 'pdf', 'g26_jabodetabek.pdf')
GAPEKA = os.path.join(ROOT, 'js', 'gapeka.js')
TIME_RE = re.compile(r'\d\d\.\d\d|Ls')
KA_RE = re.compile(r'\d+F?')
PDF_LINTAS = {'bogor', 'cikarang', 'rangkasbitung', 'tangerang', 'tanjungpriuk'}
# 5 baris build_gapeka diinterpolasi (data-t cacat) â€” jam papan = estimasi, bukan PDF
INTERP = {('cikini', '1432'), ('pondok-cina', '1424'), ('tanjung-barat', '1449'),
          ('klender-baru', '6093'), ('bojong-indah', '2124')}


def lines_of(words, tol=3):
    out = []
    for w in sorted(words, key=lambda w: (w['top'], w['x0'])):
        if out and abs(w['top'] - out[-1][0]['top']) <= tol:
            out[-1].append(w)
        else:
            out.append([w])
    return [sorted(ln, key=lambda w: w['x0']) for ln in out]


# â”€â”€ 1. parse PDF: KA pertama pada baris = pemilik jam baris itu â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
pdf_rows = {}      # tid -> {code: 'HH.MM'|'Ls'}
pdf_rel = {}       # tid -> relasi (potongan, buat stasiun tujuan akhir)
with pdfplumber.open(PDF) as pdf:
    for pi in range(13):
        lines = lines_of(pdf.pages[pi].extract_words())
        ket_xs, no_xs = [], []
        for ln in lines:
            toks = [w['text'] for w in ln]
            if any(t.lower().startswith('keterangan') for t in toks):
                for w in ln:
                    if w['text'].lower().startswith('keterangan'):
                        ket_xs.append(w['x0'])
                    if w['text'] == 'NO.':
                        no_xs.append(w['x0'])
        assert ket_xs, pi
        bounds = [0] + ([no_xs[1] - 5] if len(ket_xs) > 1 else []) + [10 ** 9]
        codes = []
        for ln in lines:
            toks = [w['text'] for w in ln]
            up = [t for t in toks if re.fullmatch(r'[A-Z]{2,4}', t)]
            if len(up) >= 5 and not any(re.search(r'\d', t) for t in toks):
                codes = [((w['x0'] + w['x1']) / 2, w['text']) for w in ln]
                break
        assert codes, pi
        for ln in lines:
            for si in range(len(bounds) - 1):
                seg = [w for w in ln if bounds[si] <= w['x0'] < bounds[si + 1]]
                toks = [w['text'] for w in seg]
                if len(toks) < 4 or not toks[0].isdigit() or not KA_RE.fullmatch(toks[1]):
                    continue
                tid = toks[1]                      # baris posisi-pertama
                pair = len(toks) > 3 and toks[2] == '-'
                i = 2
                if pair:
                    i += 2                          # baris pasangan: milik KA pertama
                j = i
                while i < len(toks) and not TIME_RE.fullmatch(toks[i]):
                    i += 1
                rel = ' '.join(toks[j:i])
                if pair:
                    rel = rel.split(' - ')[0]       # kaki pertama = milik KA ini
                cells = {}
                for k in range(i, len(toks)):
                    if TIME_RE.fullmatch(toks[k]):
                        w = seg[k]
                        cx = (w['x0'] + w['x1']) / 2
                        assert min(abs(c[0] - cx) for c in codes) < 6, (pi, toks[k])
                        code = min(codes, key=lambda c: abs(c[0] - cx))[1]
                        cells[code] = toks[k]
                assert tid not in pdf_rows or pdf_rows[tid] == cells, tid
                pdf_rows[tid] = cells
                pdf_rel[tid] = rel

# â”€â”€ 2. baca papan + voting kolom per stasiun â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
raw = open(GAPEKA, encoding='utf-8').read()
G = json.loads(raw[raw.index('{'):raw.rindex('}') + 1])
transit = json.load(open(os.path.join(ROOT, 'data', 'transit.json'), encoding='utf-8-sig'))
name = {s['id']: s['name'] for s in transit['stations']}

votes = collections.defaultdict(collections.Counter)   # sid -> code -> n
total_rows = skipped_lintas = 0
mismatch = []          # (sid, tid, jam, kode, sel PDF)
no_tid = []            # (sid, tid) â€” KA tak ada di PDF
for sid, groups in G['stations'].items():
    for g in groups:
        if g['l'] not in PDF_LINTAS:
            skipped_lintas += 1
            continue
        for mn, tid in g['r']:
            total_rows += 1
            cells = pdf_rows.get(tid.upper())
            if cells is None:
                no_tid.append((sid, tid))
                continue
            t = f'{mn // 60:02d}.{mn % 60:02d}'
            cands = [c for c, v in cells.items() if v == t]
            for c in cands:
                votes[sid][c] += 1
            if not cands:
                mismatch.append((sid, tid, t, None, None))

# kode resmi tiap stasiun = voting terbanyak
st_code = {}
for sid, cnt in votes.items():
    st_code[sid] = cnt.most_common(1)[0][0]

# â”€â”€ 3. cek ulang tiap baris terhadap kode resmi stasiunnya â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
bad_rows = []         # jam papan tak cocok di kolom stasiun tsb
for sid, groups in G['stations'].items():
    code = st_code.get(sid)
    if not code:
        continue
    slug = (name.get(sid) or '').lower().replace(' ', '-')
    for g in groups:
        if g['l'] not in PDF_LINTAS:
            continue
        for mn, tid in g['r']:
            cells = pdf_rows.get(tid.upper())
            if not cells:
                continue
            t = f'{mn // 60:02d}.{mn % 60:02d}'
            if cells.get(code) != t:
                exp = (slug, tid) in INTERP
                bad_rows.append((sid, tid, t, cells.get(code), exp))

# â”€â”€ 4. arah balik: tiap berhenti PDF harus ada di papan â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
board = collections.defaultdict(set)    # tid -> {(sid, jam)}
for sid, groups in G['stations'].items():
    for g in groups:
        if g['l'] not in PDF_LINTAS:
            continue
        for mn, tid in g['r']:
            board[tid.upper()].add((sid, f'{mn // 60:02d}.{mn % 60:02d}'))

rev_missing = []      # (tid, code, jam) â€” berhenti PDF tanpa baris papan
for tid, cells in pdf_rows.items():
    # stasiun pemisah kadang padat ("Ckr-Mri-Kpb") kadang berspasi ("Boo - Jakk")
    dest_code = re.split(r'\s*-\s*', pdf_rel[tid].strip())[-1].upper()
    for c, v in cells.items():
        if not TIME_RE.fullmatch(v) or v == 'Ls':
            continue
        if c == dest_code:
            continue                    # tiba (akhir) â€” papan hanya keberangkatan
        owners = [sid for sid, cc in st_code.items() if cc == c]
        if not owners:
            continue                    # stasiun tanpa halaman HTML (mis. Pasar Senen)
        if not any((sid, v) in board.get(tid, ()) for sid in owners):
            rev_missing.append((tid, c, v))

# â”€â”€ laporan â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
no_code = [sid for sid in G['stations']
           if sid not in st_code and any(g['l'] in PDF_LINTAS for g in G['stations'][sid])]
print(f'baris papan diperiksa={total_rows}  dilewati (lintas di luar PDF)={skipped_lintas}')
print(f'stasiun dengan kolom PDF={len(st_code)}  tanpa kolom={len(no_code)}')
for sid in no_code:
    print(f'   tanpa kolom: {name.get(sid, sid)}')
print(f'KA di papan tapi tak ada di PDF={len(no_tid)}')
for x in no_tid[:10]:
    print('   ', name.get(x[0], x[0]), x[1])
print(f'baris papan â‰  kolom stasiun={len(bad_rows)} '
      f'(dari itu interpolasi diketahui={sum(1 for b in bad_rows if b[4])})')
for sid, tid, t, exp, isexp in bad_rows:
    print(f'   {name.get(sid, sid)} KA{tid} papan={t} PDF={exp} '
          f'{"= interpolasi build_gapeka (diketahui)" if isexp else "*** SELISIH ***"}')
print(f'berhenti PDF tanpa baris papan={len(rev_missing)}')
for x in rev_missing[:20]:
    print('   ', x)

hard = [b for b in bad_rows if not b[4]]
ok = not hard and not rev_missing and not no_tid
print('\nHASIL:', 'LULUS âœ“' if ok else 'GAGAL âœ—')
raise SystemExit(0 if ok else 1)

