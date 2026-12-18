# Peta Transit Jakarta (JakarTransit)

Aplikasi web PWA peta & jadwal transportasi umum Jabodetabek (MRT Jakarta, Commuter Line KRL, LRT Jabodebek, LRT Jakarta, Kalayang Bandara, TransJakarta BRT/Lintas Koridor/Non-BRT/Mikrotrans, TransJabodetabek, dan Royaltrans). Dibangun dengan **React 19**, **Vite 8**, **Tailwind CSS 4 + shadcn/ui**, **MapLibre GL JS** (2D/3D), dan **vite-plugin-pwa** (offline-ready).

## Fitur Utama

- **Peta interaktif 2D/3D (MapLibre GL):** basemap OpenFreeMap (`liberty`, `dark`, `positron`, `bright`, `fiord`) & OSM raster, badge stasiun/halte resmi, gedung 3D, serta mode terang/gelap.
- **Pencarian & saringan moda:** pencarian stasiun, halte, plang, kode stasiun, dan jalur (toleran tanda baca & kapitalisasi) dengan pemuatan malas (*lazy-load*) untuk Non-BRT dan Mikrotrans.
- **Perencana rute & estimasi tarif:** routing lintas moda (rel + BRT + feeder) beserta estimasi tarif, saldo minimum kartu, panduan peron, dan opsi lintas memutar (Full Racket).
- **Papan jadwal stasiun:** KRL berbasis **Gapeka 2026** (SK KP-DJKA 116/2026), TransJakarta dari GTFS resmi, serta MRT/LRT/Kalayang dari jadwal operator.
- **Live GPS Tracking, Quick Onboard & Simulasi 3D:** fitur *"Sudah di transportasi"* (fusi koridor rel/BRT, arah gerak GPS, dan kecocokan jadwal), radar stasiun terdekat, smart transit handoff, pola PIDS CLI-125, pemulihan sesi pasca-reload, dan simulasi perjalanan 3D.
- **PWA offline-ready:** aset inti, topologi, dan jadwal dicache oleh Workbox; mendukung deep-link `#lin=…`, `#stasiun=…`, dan `#tab=…`.

## Menjalankan Secara Lokal

Prasyarat: **Node.js 22+** (dan **Python 3** jika ingin menjalankan skrip ETL data).

```bash
npm install
npm run dev      # server pengembangan Vite
npm test         # jalankan unit test (node --test)
npm run build    # build produksi + generate service worker PWA ke dist/
npm run preview  # pratinjau hasil build produksi
```

Deployment otomatis ke GitHub Pages berjalan melalui `.github/workflows/deploy.yml` (`npm ci` -> `npm test` -> `npm run build`).

## Struktur Proyek

```text
jakartransit/
├── index.html                  # titik masuk HTML Vite
├── vite.config.js              # konfigurasi Vite + Tailwind + VitePWA
├── src/
│   ├── main.jsx                # bootstrap React + registrasi SW + data inti
│   ├── App.jsx                 # layout peta, HUD tracking, simulasi 3D, overlay
│   ├── index.css               # token warna shadcn, gaya peta & marker
│   ├── components/             # RoutePlanner, DetailPanels, QuickOnboardCard, NearbyRadarCard, ui/
│   └── lib/
│       ├── geo.js              # helper geometri murni tanpa dependensi (haversine, snap polyline)
│       ├── transitCore.js      # domain transit inti: data, pencarian, papan jadwal, routing & tarif
│       ├── tracking.js         # live GPS tracking, Quick Onboard, PIDS, snapshot
│       ├── simulation.js       # simulasi perjalanan & panduan langkah demi langkah
│       ├── transit.js          # barrel publik asiklik (geo + transitCore + tracking + simulation)
│       ├── map.js              # kontroler MapLibre GL (2D/3D, layer, marker)
│       ├── transit.test.js     # unit test domain transit & tracking
│       └── map.test.js         # unit test kontroler peta
├── js/                         # bundel data & jadwal hasil generate (data, gapeka, schedules, timetables, relasi, platforms, nonbrt, mikrotrans)
├── data/                       # referensi JSON sumber & hasil olahan
├── gtfs_tj/                    # arsip ekstraksi GTFS TransJakarta
├── gapeka2026/                 # arsip HTML & PDF Gapeka 2026
└── build_*.py                  # skrip ETL Python pembuat bundel di js/
```

## Skrip ETL Data (Python)

Semua skrip memakai path relatif terhadap root repo secara default, dan dapat di-override lewat variabel lingkungan bila sumber berada di lokasi lain:

- `build_schedules.py` — membangun `js/schedules.js` (ringkasan jadwal per lin dari GTFS + Gapeka + operator resmi).
- `build_gapeka.py` & `build_gapeka_pdf.py` — membangun `js/gapeka.js` dari arsip HTML/PDF Gapeka 2026 (`GAPEKA_PDF_DIR`, `GAPEKA_EXCEL_PATH`, `GAPEKA_OLD_PATH`).
- `build_relasi.py` — membangun `js/relasi.js` (relasi, penanda Full Racket, & keterangan KA dari PDF Gapeka; butuh `pdfplumber`).
- `build_timetables.py` — membangun `js/timetables.js` dari GTFS TransJakarta, snapshot KCI, dan jadwal sintetis MRT/LRT (`GTFS_TJ_DIR`, `KRL_CAPTURES_DIR`).
- `build_platforms.py` — membangun `js/platforms.js` (panduan peron & jalur stasiun).
- `build_tj_extended.py`, `build_transjabodetabek.py`, `build_royaltrans.py`, `build_kalayang.py`, `build_bsdlink.py` — membangun/memperbarui bundel rute bus & moda tambahan (`js/data.js`, `js/nonbrt.js`, `js/mikrotrans.js`).
- `snap_routes_osm.py`, `path_geometry.py`, `validate_gapeka.py` — penyelarasan geometri jalur ke jalan/rel OSM dan validasi Gapeka terhadap PDF.

## Sumber Data & Disclaimer

- **Geometri & stasiun:** OpenStreetMap (ODbL) & basemap OpenFreeMap / OSM contributors.
- **Jadwal:** Gapeka 2026 (DJKA / KAI Commuter), GTFS TransJakarta (CC BY 4.0), dan kanal resmi MRT Jakarta, LRT Jabodebek, LRT Jakarta, serta Bandara Soekarno-Hatta.
- Proyek independen, **bukan** produk resmi MRT Jakarta, PT KAI / KAI Commuter, LRT, maupun TransJakarta. Selalu verifikasi jadwal dan status operasional ke operator resmi.
