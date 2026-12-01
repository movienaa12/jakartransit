#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Bangun js/relasi.js dari PDF Gapeka 2026 (gapeka2026/pdf/g26_jabodetabek.pdf).

Arsip HTML 168railway TIDAK memuat kolom RELASI & KETERANGAN, jadi informasi
"via Kp. Bandan" (asal relasi), penanda Full Racket, dan catatan keterangan
per nomor KA hanya ada di PDF resmi. Parser memakai posisi x teks PDF (bukan
urutan baris) karena baris datanya kadang diurutkan beda dari header kolom.

Butuh: pip install pdfplumber
Cakupan: seluruh 13 halaman — Bogor (1-4), Bekasi/Cikarang (5-8),
Rangkasbitung (9-10), Tangerang (11-12), Tanjung Priok (13, dua tabel).
Lintas di luar PDF (bandara, merak, walahar, ...) tanpa entri.

Output: window.TRANSIT_RELASI = { "5506": ["Kpb", 1, "", 1], ... }
        # [asal relasi, full-racket?, keterangan lain, mask rute]
        # mask: 1 = lewat Pasar Senen (jalur utara), 2 = lewat Manggarai/Matraman (jalur selatan)
        # keterangan "Sabtu/Minggu/Libur Nasional Batal" = KA F, jalan Senin-Jumat
"""
import os, re, json, datetime
import pdfplumber

ROOT = os.path.dirname(os.path.abspath(__file__))
PDF = os.path.join(ROOT, 'gapeka2026', 'pdf', 'g26_jabodetabek.pdf')
OUT = os.path.join(ROOT, 'js', 'relasi.js')
PAGES = range(13)          # semua halaman (0-based)
TIME_RE = re.compile(r'\d\d\.\d\d|Ls')
KA_RE = re.compile(r'\d+F?')          # nomor KA; F = KA nasional (batal Sabtu/Minggu)


def lines_of(words, tol=3):
    """Kelompokkan kata jadi baris, lalu urutkan per baris berdasar x kolom."""
    out = []
    for w in sorted(words, key=lambda w: (w['top'], w['x0'])):
        if out and abs(w['top'] - out[-1][0]['top']) <= tol:
            out[-1].append(w)
        else:
            out.append([w])
    return [sorted(ln, key=lambda w: w['x0']) for ln in out]


relasi = {}     # ka -> [asal, racket, keterangan]
conflict = []
n_rows = n_pair = n_notime = 0

with pdfplumber.open(PDF) as pdf:
    for pi in PAGES:
        lines = lines_of(pdf.pages[pi].extract_words())
        # posisi semua header KETERANGAN (hal 13 = dua tabel berdampingan)
        ket_xs, no_xs = [], []
        hdr = None
        for ln in lines:
            toks = [w['text'] for w in ln]
            if any(t.lower().startswith('keterangan') for t in toks):
                hdr = ln
                for w in ln:
                    if w['text'].lower().startswith('keterangan'):
                        ket_xs.append(w['x0'])
                    if w['text'] == 'NO.':
                        no_xs.append(w['x0'])
        assert ket_xs, f'header KETERANGAN tidak ditemukan di halaman {pi}'
        # batas segmen per tabel; dua tabel => pisah di NO. kedua
        bounds = [0] + ([no_xs[1] - 5] if len(ket_xs) > 1 else []) + [10 ** 9]
        # baris kode kolom stasiun: token huruf besar murni terbanyak
        codes = []
        for ln in lines:
            toks = [w['text'] for w in ln]
            up = [t for t in toks if re.fullmatch(r'[A-Z]{2,4}', t)]
            if len(up) >= 5 and not any(re.search(r'\d', t) for t in toks):
                codes = [((w['x0'] + w['x1']) / 2, w['text']) for w in ln]
                break
        assert codes, f'header kolom tidak ditemukan di halaman {pi}'

        for idx, ln in enumerate(lines):
            for si in range(len(bounds) - 1):
                seg = [w for w in ln if bounds[si] <= w['x0'] < bounds[si + 1]]
                toks = [w['text'] for w in seg]
                if len(toks) < 4 or not toks[0].isdigit() or not KA_RE.fullmatch(toks[1]):
                    continue
                kas = [toks[1]]
                i = 2
                if i < len(toks) and toks[i] == '-':
                    kas.append(toks[i + 1])
                    i += 2
                    n_pair += 1
                j = i
                while i < len(toks) and not TIME_RE.fullmatch(toks[i]):
                    i += 1
                legs = [x.split('-') for x in ' '.join(toks[j:i]).split(' - ')]
                # validasi: jam/ls benar-benar jatuh ke kolom stasiun yang dikenal
                for k in range(i, len(toks)):
                    if TIME_RE.fullmatch(toks[k]):
                        w = seg[k]
                        cx = (w['x0'] + w['x1']) / 2
                        assert min(abs(c[0] - cx) for c in codes) < 6, (pi, toks[k])
                # KETERANGAN = teks SETELAH jam terakhir di baris. Pakai jam terakhir
                # (bukan x header) karena kata pertama catatan bisa mulai di kiri
                # header, mis. "Lanjut sebagai KA 2124 tujuan Tangerang".
                t_idx = [k for k in range(i, len(toks)) if TIME_RE.fullmatch(toks[k])]
                ket = ' '.join(toks[t_idx[-1] + 1:]) if t_idx else ''
                if not t_idx:
                    n_notime += 1
                # catatan terpotong baris: baris berikutnya hanya kurung "(...)"
                if ket and idx + 1 < len(lines):
                    nxt = lines[idx + 1]
                    if nxt and nxt[0]['text'].startswith('('):
                        ket += ' ' + ' '.join(w['text'] for w in nxt)
                assert not re.search(r'\d\d\.\d\d', ket), (pi, ket)  # bukan tabel kedua nyampur
                racket = 1 if 'Full Racket' in ket else 0
                note = '' if ket.strip() == 'Full Racket' else ket.strip()
                # pasangan nomor (5505 - 5506) berbagi satu baris: satu kaki tiap nomor
                for ka, leg in zip(kas, legs):
                    # [asal, racket, keterangan, mask rute: 1=via Pasar Senen, 2=via Manggarai/Matraman]
                    mask = int('Pse' in leg) | 2 * int(bool({'Mri', 'Mtr'} & set(leg)))
                    val = [leg[0], racket, note, mask]
                    if ka in relasi and relasi[ka] != val:
                        conflict.append((ka, relasi[ka], val))
                    relasi[ka] = val
                n_rows += 1

assert not conflict, f'relasi bertentangan: {conflict[:5]}'
print(f'baris={n_rows} (pasangan={n_pair}, tanpa jam={n_notime})  nomor KA unik={len(relasi)}')
n_via = sum(1 for v in relasi.values() if v[0] in ('Kpb', 'Jakk'))
n_rk = sum(1 for v in relasi.values() if v[1])
n_note = sum(1 for v in relasi.values() if v[2])
n_f = sum(1 for k in relasi if k.endswith('F'))
print(f'via Kp. Bandan (asal Jakk/Kpb)={n_via}  full-racket={n_rk}  '
      f'keterangan lain={n_note}  KA F={n_f}')
for k, v in relasi.items():
    if v[2] and 'Full Racket' not in v[2]:
        print('   ', k, v)

body = json.dumps(relasi, ensure_ascii=False, separators=(',', ':'))
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write('/* Relasi, Full Racket & keterangan per nomor KA — Gapeka 2026, semua lintas.\n'
             '   Sumber: gapeka2026/pdf/g26_jabodetabek.pdf (arsip HTML 168railway tidak\n'
             '   memuat kolom RELASI/KETERANGAN). Diolah build_relasi.py (butuh pdfplumber).\n'
             '   window.TRANSIT_RELASI = { "5506": ["Kpb", 1, "", 1] } =\n'
             '   [asal relasi, full-racket?, keterangan lain, mask rute]\n'
             '   (1 = via Pasar Senen, 2 = via Manggarai/Matraman);\n'
             '   keterangan "Sabtu/Minggu/Libur Nasional Batal" = KA F, hanya Senin-Jumat */\n')
    fh.write('window.TRANSIT_RELASI=' + body + ';\n')
print(f'OUT {OUT}  {os.path.getsize(OUT):,} B  built {datetime.date.today().isoformat()}')
