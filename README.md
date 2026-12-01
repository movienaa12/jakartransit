# 🗺️ Peta Transit Jakarta

Peta transportasi umum Jabodetabek yang ramah dan mudah dipakai, dibangun di atas
data **OpenStreetMap** dengan basemap Leaflet (Esri Canvas + tile OSM).

![Status](https://img.shields.io/badge/status-self%20made%20project-blue)

## Fitur

- **42 lin transit** dalam 4 moda: MRT Jakarta, LRT (Jakarta & Jabodebek),
  KRL Commuter Line, dan TransJakarta BRT (koridor 1–14 + varian)
- **370 stasiun & halte** dengan popup berisi daftar lin yang melayani,
  tautan Google Maps, dan tombol salin koordinat
- **Pencarian** stasiun, halte, dan lin (toleran tanda baca & kapitalisasi)
- **Saringan moda** sekali klik dengan fokus otomatis ke jaringan terpilih
- **Detail lin** — daftar perhentian, tombol "Fokus ke rute"
- **Jadwal tiap lin** (rencana, bukan realtime): TransJakarta dari GTFS resmi,
  KRL dari **Gapeka 2026** (SK KP-DJKA 116/2026), MRT & LRT dari kanal resmi
  operator — tampil di panel detail lengkap dengan sumber & tanggal datanya
- **Papan jadwal stasiun** — klik stasiun/halte (atau buka `#stasiun=…`)
  untuk melihat keberangkatan berikutnya per arah beserta hitung mundur
  & nomor kereta KRL, plus "kereta terakhir"; KRL memakai **Gapeka 2026**
  (berlaku 1 Des 2026), sumber & tanggal ikut ditampilkan,
  diperbarui otomatis tiap 30 detik
- **Tema terang/gelap** (tersimpan di perangkat) + pilihan basemap
  Terang / Gelap / OpenStreetMap
- **Tampilan peta** (`#lin=…`, `#stasiun=…`) — bisa dibagikan
- **Lokasi saya** (geolokasi), tombol seluruh jaringan, legenda
- **Responsif**: sidebar jadi bottom sheet di layar ≤ 900 px
- **Aksesibel**: ARIA pada saringan/kombo pencarian, dukungan
  `prefers-reduced-motion`

## Menjalankan

Situs statis tanpa build step. Cukup buka `index.html` di browser, atau
(untuk hasil paling andal) jalankan server lokal:

```bash
cd jakarta-transit-map
python -m http.server 8765
# buka http://127.0.0.1:8765
```

Kebutuhan jaringan saat pertama buka: Leaflet (CDN unpkg), tile peta
(Esri Canvas / OSM), dan Google Fonts. Data lin & stasiun di-embed lokal
(`js/data.js`) sehingga peta transit tetap tampil walau data peta gagal dimuat.

## Struktur

```
jakarta-transit-map/
├── index.html          # kerangka halaman (sidebar, pencarian, legenda, dialog)
├── css/style.css       # tema terang/gelap, responsif, aksesibilitas
├── js/app.js           # logika peta Leaflet, pencarian, filter, deep-link
├── js/data.js          # data transit ter-generate (window.TRANSIT_DATA)
├── js/gapeka.js        # papan stasiun KRL Gapeka 2026 (window.TRANSIT_GAPEKA)
├── js/relasi.js        # relasi & Full Racket per nomor KA (window.TRANSIT_RELASI)
├── js/schedules.js     # jadwal per lin (window.TRANSIT_SCHEDULES)
├── js/timetables.js    # papan stasiun TJ/MRT/LRT + fallback KCI (window.TRANSIT_TIMETABLES)
├── build_gapeka.py     # pembangun js/gapeka.js dari gapeka2026/*.html
├── build_relasi.py     # pembangun js/relasi.js dari g26_jabodetabek.pdf (butuh pdfplumber)
├── validate_gapeka.py  # validasi js/gapeka.js vs PDF (jam, kolom, keberangkatan)
├── build_schedules.py  # pembangun js/schedules.js (GTFS + lintas Gapeka + manual)
├── build_timetables.py # pembangun js/timetables.js (trip-level KRL + GTFS + sintetis)
├── gapeka2026/         # arsip HTML stasiun & lintas Gapeka 2026 (168railway)
└── data/transit.json   # salinan JSON untuk referensi
```

## Sumber data & lisensi

- **Data transit**: diambil dari **OpenStreetMap** melalui Overpass API
  (relasi rute `type=route` untuk MRT, LRT, KRL, dan TransJakarta BRT).
  Lisensi **ODbL** — https://www.openstreetmap.org/copyright
- **Basemap**: © [Esri](https://www.esri.com/), HERE, Garmin & ©
  [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors
  (pilihan "Terang"/"Gelap" memakai Esri World Canvas — tanpa API key;
  pilihan "OpenStreetMap" memakai tile OSM)
- **Jadwal** (sumber lengkap ikut ditampilkan di panel detail tiap lin
  dan papan jadwal stasiun):
  - *TransJakarta*: **GTFS resmi** https://gtfs.transjakarta.co.id/files/file_gtfs.zip
    (CC BY 4.0) — keberangkatan pertama/terakhir + headway per hari & arah
    dihitung dari `stop_times`, `frequencies`, dan `calendar`
  - *KRL*: **Gapeka 2026** — SK KP-DJKA No. 116 Tahun 2026 yang berlaku
    1 Des 2026, diolah dari halaman jadwal `168railway.com/gapeka-2026/krl`
    (diarsipkan lokal di `gapeka2026/`). Papan stasiun memakai baris
    keberangkatan per stasiun — jam yang tidak dicantumkan memakai estimasi
    menit dari sumber; jadwal lin dihitung per grup relasi. Papan KCI
    (arsip [`open-krl/pipeline`](https://github.com/open-krl/pipeline),
    snapshot 12/11 Okt 2026) tetap tersimpan sebagai fallback bila data
    Gapeka kosong
  - *MRT, LRT Jakarta, LRT Jabodebek, KA Bandara Basoetta*: fakta resmi
    operator dari kanal resminya (dikumpulkan manual, per 16 Nov 2026);
    untuk papan stasiun, jam operasi disintesis jadi keberangkatan per
    10 menit dengan offset mengikuti geometri rute
- **Font**: Plus Jakarta Sans (SIL Open Font License)

Warna lin pada peta (`MRT #2563eb`, `LRT #7c3aed`, `KRL #d97706`,
`TransJakarta #e11d48`) adalah pembeda visual, **bukan** warna merek resmi.

## Memperbarui data

Pipeline ETL ada di `etl.py` (arsip kerja). Alurnya:

1. Fetch relasi rute + geometri via Overpass API (query tag + bbox)
2. Jalankan `python -u etl.py` — deduplikasi segmen, penyusunan jalur,
   snap perhentian, decimate polyline
3. Hasil ditulis ke `js/data.js` dan `data/transit.json`
4. Bump versi cache pada tag `<script>` di `index.html` (mis. `?v=…`)

Untuk **jadwal lin**, jalankan `python -u build_schedules.py` (butuh hasil
ekstraksi `file_gtfs.zip` di `gtfs_tj/` serta halaman lintas Gapeka di
`gapeka2026/`) — menulis ulang `js/schedules.js`, lalu bump versi cache
seperti langkah 4.

Untuk **papan jadwal stasiun KRL**, jalankan `python -u build_gapeka.py`
(membaca halaman stasiun di `gapeka2026/`) — menulis ulang `js/gapeka.js`.

Untuk **relasi, penanda Full Racket & keterangan KETERANGAN** per nomor KA (chip
"via Kp. Bandan" / catatan di papan stasiun), jalankan `python -u build_relasi.py` — membaca
`gapeka2026/pdf/g26_jabodetabek.pdf` **seluruh 13 halaman** (Bogor, Bekasi/Cikarang,
Rangkasbitung, Tangerang, Tanjung Priok; arsip HTML 168railway tidak memuat kolom
RELASI/KETERANGAN), butuh `pip install pdfplumber` — menulis ulang `js/relasi.js`,
lalu bump versi cache seperti langkah 4. Keterangan
"Sabtu/Minggu/Libur Nasional Batal" (KA F) dipakai app.js untuk menyembunyikan
KA tsb dari papan saat Sabtu/Minggu.

Untuk **validasi papan vs PDF** (semua stasiun: jam, kolom, keberangkatan),
jalankan `python -u validate_gapeka.py` — lulus = 0 selisih (baris interpolasi
build_gapeka dan lintas di luar PDF diketahui & dikecualikan).

Untuk **papan jadwal stasiun TJ/MRT/LRT & fallback KRL**, jalankan
`python -u build_timetables.py`.
Script ini membaca GTFS TJ dari `<TEMP>/opencode/jakarta-transit/gtfs_tj`,
snapshot board KCI dari clone [`open-krl/pipeline`](https://github.com/open-krl/pipeline)
(capture 7 = hari kerja, capture 6 = Minggu), dan `data/transit.json`
(untuk offset geometri lin sintetis MRT/LRT/Bandara) — menulis ulang
`js/timetables.js`, lalu bump versi cache seperti langkah 4.

## Disclaimer

Proyek independen, **bukan** produk resmi MRT Jakarta, PT KAI, LRT Jabodebek,
maupun TransJakarta. Jadwal, rute, dan status layanan dapat berubah — selalu
verifikasi ke operator resmi. Perubahan rute di OSM mungkin belum terwakili
di sini hingga data diperbarui.

## Kontribusi

Issues dan PR selamat datang — terutama untuk koreksi geometri rute
di OpenStreetMap (sumber utama), yang otomatis memperkaya semua pemakai.
