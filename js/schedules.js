// Dihasilkan build_schedules.py — jadwal rencana (bukan realtime).
window.TRANSIT_SCHEDULES = {
 "_meta": {
  "generated": "2026-12-04",
  "disclaimer": "Jadwal rencana, bukan realtime. Dapat berubah sewaktu-waktu.",
  "sources": {
   "krl": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (kci.id/layanan/info-pelanggan/jadwalcommuterline-gapeka2026)",
   "mrt": "PT MRT Jakarta (jakartamrt.co.id/jadwal-keberangkatan)",
   "lrt_jabodebek": "LRT Jabodebek / KAI (lrtjabodebek.kai.id/jadwal-keberangkatan)",
   "lrt_jakarta": "PT LRT Jakarta (lrtjakarta.co.id/schedule)",
   "kalayang": "InJourney Airports / Angkasa Pura II (airportskytrain.angkasapura2.co.id)",
   "tj": "GTFS resmi PT Transportasi Jakarta (CC BY 4.0)"
  },
  "notes": [
   "86 perjalanan TransJakarta dengan frequencies ber-window penuh 00:00–23:59:59 dinormalkan mulai pukul 05:00 (jam mulai dominan pada feed & template keberangkatan pertama)."
  ]
 },
 "bsd-AS": {
  "src": "Papan Jadwal & Rute Resmi Terminal Intermoda BSD (Sinarmas Land / OneSmile) · 2026-12-04",
  "srcUrl": "https://www.bsdcity.com/access/shuttle-bus-bus-station/",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Terminal Intermoda BSD",
      "to": "Sektor 1.3 (Halte 1.3)",
      "first": "06:00",
      "last": "19:50",
      "hw": "70 mnt",
      "noDep": "17:30–18:38 WIB"
     },
     {
      "from": "Sektor 1.3 (Halte 1.3)",
      "to": "Terminal Intermoda BSD (via The Avani)",
      "first": "07:00",
      "last": "19:50",
      "hw": "70 mnt",
      "noDep": "08:10–09:19 WIB"
     }
    ]
   }
  ],
  "note": "Tarif gratis · Jadwal resmi papan Terminal Intermoda BSD: Intermoda – Halte 1.3 (06:00–19:50 WIB, tiap 70 mnt, tidak ada keberangkatan 17:30–18:38 WIB) & Halte 1.3 – Intermoda (07:00–19:50 WIB, tiap 70 mnt, tidak ada keberangkatan 08:10–09:19 WIB). Cek live tracking di aplikasi OneSmile."
 },
 "bsd-BA": {
  "src": "Papan Jadwal & Rute Resmi Terminal Intermoda BSD (Sinarmas Land / OneSmile) · 2026-12-04",
  "srcUrl": "https://www.bsdcity.com/access/shuttle-bus-bus-station/",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "The Breeze",
      "to": "AEON Mall BSD – ICE BSD – The Breeze (Loop)",
      "first": "09:00",
      "last": "19:30",
      "hw": "±30 mnt",
      "peak": "±30 mnt",
      "n": 22,
      "times": [
       "09:00",
       "09:30",
       "10:00",
       "10:30",
       "11:00",
       "11:30",
       "12:00",
       "12:30",
       "13:00",
       "13:30",
       "14:00",
       "14:30",
       "15:00",
       "15:30",
       "16:00",
       "16:30",
       "17:00",
       "17:30",
       "18:00",
       "18:30",
       "19:00",
       "19:30"
      ]
     }
    ]
   }
  ],
  "note": "Tarif gratis · Rute non-Intermoda (The Breeze – AEON Mall BSD – ICE BSD – The Breeze): 22 trip loop tiap 30 menit (09:00–20:15 WIB). Cek live tracking di aplikasi OneSmile."
 },
 "bsd-D1": {
  "src": "Papan Jadwal & Rute Resmi Terminal Intermoda BSD (Sinarmas Land / OneSmile) · 2026-12-04",
  "srcUrl": "https://www.bsdcity.com/access/shuttle-bus-bus-station/",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Terminal Intermoda BSD",
      "to": "De Park – Intermoda (Rute 1)",
      "first": "06:00",
      "last": "20:00",
      "hw": "75 mnt",
      "noDep": "07:40–08:19 WIB"
     }
    ]
   }
  ],
  "note": "Tarif gratis · Jadwal resmi papan Terminal Intermoda BSD: Intermoda – De Park – Intermoda (Rute 1), 06:00–20:00 WIB tiap 75 menit. Tidak ada keberangkatan pukul 07:40–08:19 WIB. Cek live tracking di aplikasi OneSmile."
 },
 "bsd-D2": {
  "src": "Papan Jadwal & Rute Resmi Terminal Intermoda BSD (Sinarmas Land / OneSmile) · 2026-12-04",
  "srcUrl": "https://www.bsdcity.com/access/shuttle-bus-bus-station/",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Terminal Intermoda BSD",
      "to": "De Park – Intermoda (Rute 2)",
      "first": "06:00",
      "last": "19:45",
      "hw": "75 mnt",
      "noDep": "07:45–08:29 WIB"
     }
    ]
   }
  ],
  "note": "Tarif gratis · Jadwal resmi papan Terminal Intermoda BSD: Intermoda – De Park – Intermoda (Rute 2), 06:00–19:45 WIB tiap 75 menit. Tidak ada keberangkatan pukul 07:45–08:29 WIB. Cek live tracking di aplikasi OneSmile."
 },
 "bsd-E1": {
  "src": "Papan Jadwal & Rute Resmi Terminal Intermoda BSD (Sinarmas Land / OneSmile) · 2026-12-04",
  "srcUrl": "https://www.bsdcity.com/access/shuttle-bus-bus-station/",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Terminal Intermoda BSD",
      "to": "Eastvara – Vanya Park – Intermoda (Rute 1)",
      "first": "06:00",
      "last": "20:15",
      "hw": "80 mnt"
     }
    ]
   }
  ],
  "note": "Tarif gratis · Jadwal resmi papan Terminal Intermoda BSD: Intermoda – Eastvara – Vanya Park – Intermoda (Rute 1), 06:00–20:15 WIB tiap 80 menit. Tetap beroperasional normal tanpa jeda keberangkatan. Cek live tracking di aplikasi OneSmile."
 },
 "bsd-E2": {
  "src": "Papan Jadwal & Rute Resmi Terminal Intermoda BSD (Sinarmas Land / OneSmile) · 2026-12-04",
  "srcUrl": "https://www.bsdcity.com/access/shuttle-bus-bus-station/",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Terminal Intermoda BSD",
      "to": "Eastvara – Vanya Park – Intermoda (Rute 2)",
      "first": "06:15",
      "last": "19:55",
      "hw": "80 mnt"
     }
    ]
   }
  ],
  "note": "Tarif gratis · Jadwal resmi papan Terminal Intermoda BSD: Intermoda – Eastvara – Vanya Park – Intermoda (Rute 2), 06:15–19:55 WIB tiap 80 menit. Tetap beroperasional normal tanpa jeda keberangkatan. Cek live tracking di aplikasi OneSmile."
 },
 "bsd-GS": {
  "src": "Papan Jadwal & Rute Resmi Terminal Intermoda BSD (Sinarmas Land / OneSmile) · 2026-12-04",
  "srcUrl": "https://www.bsdcity.com/access/shuttle-bus-bus-station/",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Greenwich Park Office",
      "to": "Sektor 1.3 (Griya Loka 1)",
      "first": "06:00",
      "last": "19:05",
      "hw": "±90 mnt",
      "peak": "±30 mnt",
      "n": 14,
      "times": [
       "06:00",
       "06:30",
       "08:10",
       "08:40",
       "10:15",
       "10:45",
       "12:20",
       "12:50",
       "14:25",
       "14:55",
       "16:20",
       "17:00",
       "18:35",
       "19:05"
      ]
     },
     {
      "from": "Sektor 1.3 (Griya Loka 1)",
      "to": "Greenwich Park Office",
      "first": "07:05",
      "last": "19:30",
      "hw": "±90 mnt",
      "peak": "±30 mnt",
      "n": 13,
      "times": [
       "07:05",
       "07:35",
       "09:15",
       "09:45",
       "11:20",
       "11:50",
       "13:25",
       "13:55",
       "15:30",
       "16:00",
       "17:25",
       "18:05",
       "19:30"
      ]
     }
    ]
   }
  ],
  "note": "Tarif gratis · Rute non-Intermoda (Greenwich Park – Sektor 1.3 PP): 14 trip berangkat (06:00–19:53 WIB) & 13 trip kembali (07:05–20:13 WIB). Cek estimasi kedatangan & live tracking di aplikasi OneSmile."
 },
 "bsd-TB": {
  "src": "Papan Jadwal & Rute Resmi Terminal Intermoda BSD (Sinarmas Land / OneSmile) · 2026-12-04",
  "srcUrl": "https://www.bsdcity.com/access/shuttle-bus-bus-station/",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Terminal Intermoda BSD",
      "to": "ICE – The Breeze – AEON Mall – Intermoda (Electric Bus)",
      "first": "06:00",
      "last": "20:00",
      "hw": "80 mnt",
      "noDep": "17:40–18:49 WIB"
     }
    ]
   }
  ],
  "note": "Tarif gratis · Electric Bus (jadwal resmi papan Terminal Intermoda BSD): Intermoda – ICE – The Breeze – AEON Mall – Intermoda, 06:00–20:00 WIB tiap 80 menit. Tidak ada keberangkatan pukul 17:40–18:49 WIB. Cek live tracking di aplikasi OneSmile."
 },
 "kalayang-CGK": {
  "src": "InJourney Airports / Angkasa Pura II (airportskytrain.angkasapura2.co.id) · diverifikasi 2026-12-04",
  "srcUrl": "https://airportskytrain.angkasapura2.co.id/skytrain/home/display/0/1",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Terminal 1",
      "to": "Terminal 3",
      "first": "04:27",
      "last": "00:10+1",
      "hw": "±13 mnt",
      "n": 92,
      "times": [
       "04:27",
       "04:40",
       "04:53",
       "05:06",
       "05:19",
       "05:32",
       "05:45",
       "05:58",
       "06:11",
       "06:24",
       "06:37",
       "06:50",
       "07:03",
       "07:16",
       "07:29",
       "07:42",
       "07:55",
       "08:08",
       "08:21",
       "08:34",
       "08:47",
       "09:00",
       "09:13",
       "09:26",
       "09:39",
       "09:52",
       "10:05",
       "10:18",
       "10:31",
       "10:44",
       "10:57",
       "11:10",
       "11:23",
       "11:36",
       "11:49",
       "12:02",
       "12:15",
       "12:28",
       "12:41",
       "12:54",
       "13:07",
       "13:20",
       "13:33",
       "13:46",
       "13:59",
       "14:12",
       "14:25",
       "14:38",
       "14:51",
       "15:04",
       "15:17",
       "15:30",
       "15:43",
       "15:56",
       "16:09",
       "16:22",
       "16:35",
       "16:48",
       "17:01",
       "17:14",
       "17:27",
       "17:40",
       "17:53",
       "18:06",
       "18:19",
       "18:32",
       "18:45",
       "18:58",
       "19:11",
       "19:24",
       "19:37",
       "19:50",
       "20:03",
       "20:16",
       "20:29",
       "20:42",
       "20:55",
       "21:08",
       "21:21",
       "21:34",
       "21:47",
       "22:00",
       "22:13",
       "22:26",
       "22:39",
       "22:52",
       "23:05",
       "23:18",
       "23:31",
       "23:44",
       "23:57",
       "00:10+1"
      ]
     },
     {
      "from": "Terminal 3",
      "to": "Terminal 1",
      "first": "04:27",
      "last": "00:10+1",
      "hw": "±13 mnt",
      "n": 92,
      "times": [
       "04:27",
       "04:40",
       "04:53",
       "05:06",
       "05:19",
       "05:32",
       "05:45",
       "05:58",
       "06:11",
       "06:24",
       "06:37",
       "06:50",
       "07:03",
       "07:16",
       "07:29",
       "07:42",
       "07:55",
       "08:08",
       "08:21",
       "08:34",
       "08:47",
       "09:00",
       "09:13",
       "09:26",
       "09:39",
       "09:52",
       "10:05",
       "10:18",
       "10:31",
       "10:44",
       "10:57",
       "11:10",
       "11:23",
       "11:36",
       "11:49",
       "12:02",
       "12:15",
       "12:28",
       "12:41",
       "12:54",
       "13:07",
       "13:20",
       "13:33",
       "13:46",
       "13:59",
       "14:12",
       "14:25",
       "14:38",
       "14:51",
       "15:04",
       "15:17",
       "15:30",
       "15:43",
       "15:56",
       "16:09",
       "16:22",
       "16:35",
       "16:48",
       "17:01",
       "17:14",
       "17:27",
       "17:40",
       "17:53",
       "18:06",
       "18:19",
       "18:32",
       "18:45",
       "18:58",
       "19:11",
       "19:24",
       "19:37",
       "19:50",
       "20:03",
       "20:16",
       "20:29",
       "20:42",
       "20:55",
       "21:08",
       "21:21",
       "21:34",
       "21:47",
       "22:00",
       "22:13",
       "22:26",
       "22:39",
       "22:52",
       "23:05",
       "23:18",
       "23:31",
       "23:44",
       "23:57",
       "00:10+1"
      ]
     }
    ]
   }
  ],
  "note": "Gratis (Rp 0) & tidak perlu kartu tap. Beroperasi bergantian di Jalur A dan Jalur B (waktu tempuh T1–T3 ±12 mnt sesuai jadwal resmi airportskytrain.angkasapura2.co.id). Di luar jam Kalayang tersedia shuttle bus bandara gratis."
 },
 "krl-A": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (5 PDF resmi KAI Commuter · kci.id)",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Duri",
      "to": "Bandara Soekarno Hatta",
      "first": "05:18",
      "last": "22:18",
      "hw": "±30 mnt",
      "peak": null,
      "n": 35,
      "times": [
       "05:18",
       "05:48",
       "06:18",
       "06:48",
       "07:18",
       "07:48",
       "08:18",
       "08:48",
       "09:18",
       "09:48",
       "10:18",
       "10:48",
       "11:18",
       "11:48",
       "12:18",
       "12:48",
       "13:18",
       "13:48",
       "14:18",
       "14:48",
       "15:18",
       "15:48",
       "16:18",
       "16:48",
       "17:18",
       "17:48",
       "18:18",
       "18:48",
       "19:18",
       "19:48",
       "20:18",
       "20:48",
       "21:18",
       "21:48",
       "22:18"
      ]
     },
     {
      "from": "Bandara Soekarno Hatta",
      "to": "Duri",
      "first": "05:57",
      "last": "22:57",
      "hw": "±30 mnt",
      "peak": null,
      "n": 35,
      "times": [
       "05:57",
       "06:27",
       "06:57",
       "07:27",
       "07:57",
       "08:27",
       "08:57",
       "09:27",
       "09:57",
       "10:27",
       "10:57",
       "11:27",
       "11:57",
       "12:27",
       "12:57",
       "13:27",
       "13:57",
       "14:27",
       "14:57",
       "15:27",
       "15:57",
       "16:27",
       "16:57",
       "17:27",
       "17:57",
       "18:27",
       "18:57",
       "19:27",
       "19:57",
       "20:27",
       "20:57",
       "21:27",
       "21:57",
       "22:27",
       "22:57"
      ]
     },
     {
      "from": "Manggarai",
      "to": "Duri",
      "first": "05:00",
      "last": "22:00",
      "hw": "±30 mnt",
      "peak": null,
      "n": 32,
      "times": [
       "05:00",
       "05:30",
       "06:30",
       "07:00",
       "07:30",
       "08:00",
       "08:30",
       "09:00",
       "09:30",
       "10:30",
       "11:00",
       "11:30",
       "12:00",
       "12:30",
       "13:00",
       "13:30",
       "14:00",
       "14:30",
       "15:00",
       "15:30",
       "16:00",
       "16:30",
       "17:00",
       "17:30",
       "18:00",
       "18:30",
       "19:00",
       "19:30",
       "20:00",
       "20:30",
       "21:30",
       "22:00"
      ]
     },
     {
      "from": "Duri",
      "to": "Manggarai",
      "first": "06:28",
      "last": "23:28",
      "hw": "±30 mnt",
      "peak": null,
      "n": 32,
      "times": [
       "06:28",
       "06:58",
       "07:58",
       "08:28",
       "08:58",
       "09:28",
       "09:58",
       "10:28",
       "10:58",
       "11:28",
       "11:58",
       "12:28",
       "12:58",
       "13:28",
       "13:58",
       "14:28",
       "14:58",
       "15:28",
       "15:58",
       "16:28",
       "16:58",
       "17:28",
       "17:58",
       "18:58",
       "19:28",
       "19:58",
       "20:58",
       "21:28",
       "21:58",
       "22:28",
       "22:58",
       "23:28"
      ]
     },
     {
      "from": "Bogor",
      "to": "Duri",
      "first": "04:52",
      "last": "20:00",
      "hw": null,
      "peak": null,
      "n": 3,
      "times": [
       "04:52",
       "09:00",
       "20:00"
      ]
     },
     {
      "from": "Duri",
      "to": "Bogor",
      "first": "07:28",
      "last": "20:28",
      "hw": null,
      "peak": null,
      "n": 3,
      "times": [
       "07:28",
       "18:28",
       "20:28"
      ]
     }
    ]
   }
  ],
  "note": "Jadwal & tarif resmi: airport-train.kci.id.",
  "srcUrl": "https://www.kci.id/layanan/info-pelanggan/jadwalcommuterline-gapeka2026"
 },
 "krl-B": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (5 PDF resmi KAI Commuter · kci.id)",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Jakarta Kota",
      "to": "Bogor",
      "first": "04:37",
      "last": "23:55",
      "hw": "±9 mnt",
      "peak": null,
      "n": 126,
      "times": [
       "04:37",
       "05:00",
       "05:11",
       "05:17",
       "05:33",
       "05:38",
       "05:43",
       "05:53",
       "06:01",
       "06:09",
       "06:19",
       "06:29",
       "06:35",
       "06:44",
       "06:48",
       "06:57",
       "07:01",
       "07:09",
       "07:18",
       "07:32",
       "07:43",
       "07:49",
       "08:05",
       "08:09",
       "08:13",
       "08:17",
       "08:26",
       "08:50",
       "08:59",
       "09:08",
       "09:16",
       "09:23",
       "09:28",
       "09:40",
       "09:53",
       "10:09",
       "10:17",
       "10:29",
       "10:33",
       "10:47",
       "10:56",
       "11:03",
       "11:14",
       "11:19",
       "11:24",
       "11:32",
       "11:37",
       "11:42",
       "11:57",
       "12:03",
       "12:13",
       "12:23",
       "12:32",
       "12:38",
       "12:50",
       "13:02",
       "13:12",
       "13:22",
       "13:30",
       "13:45",
       "14:00",
       "14:05",
       "14:11",
       "14:22",
       "14:27",
       "14:33",
       "14:38",
       "14:48",
       "14:58",
       "15:12",
       "15:18",
       "15:26",
       "15:32",
       "15:38",
       "15:44",
       "15:54",
       "16:12",
       "16:16",
       "16:24",
       "16:28",
       "16:37",
       "16:43",
       "16:53",
       "17:10",
       "17:15",
       "17:23",
       "17:32",
       "17:40",
       "17:45",
       "17:50",
       "18:00",
       "18:14",
       "18:18",
       "18:29",
       "18:33",
       "18:39",
       "18:51",
       "19:07",
       "19:12",
       "19:19",
       "19:23",
       "19:34",
       "19:38",
       "19:45",
       "20:04",
       "20:13",
       "20:24",
       "20:30",
       "20:34",
       "20:42",
       "20:50",
       "20:56",
       "21:01",
       "21:06",
       "21:26",
       "21:38",
       "21:43",
       "21:57",
       "22:15",
       "22:33",
       "22:43",
       "22:56",
       "23:07",
       "23:21",
       "23:40",
       "23:55"
      ]
     },
     {
      "from": "Bogor",
      "to": "Jakarta Kota",
      "first": "04:00",
      "last": "23:13",
      "hw": "±9 mnt",
      "peak": "±6 mnt",
      "n": 124,
      "times": [
       "04:00",
       "04:05",
       "04:10",
       "04:15",
       "04:20",
       "04:30",
       "04:40",
       "04:45",
       "05:01",
       "05:08",
       "05:24",
       "05:41",
       "05:51",
       "06:01",
       "06:11",
       "06:17",
       "06:22",
       "06:39",
       "06:45",
       "06:50",
       "06:55",
       "07:14",
       "07:19",
       "07:24",
       "07:29",
       "07:35",
       "07:40",
       "07:45",
       "07:50",
       "08:05",
       "08:10",
       "08:15",
       "08:24",
       "08:34",
       "08:39",
       "08:44",
       "08:54",
       "09:03",
       "09:12",
       "09:17",
       "09:23",
       "09:34",
       "09:40",
       "09:48",
       "09:54",
       "10:04",
       "10:15",
       "10:25",
       "10:30",
       "10:35",
       "10:40",
       "10:50",
       "10:56",
       "11:06",
       "11:22",
       "11:28",
       "11:35",
       "11:47",
       "11:57",
       "12:11",
       "12:22",
       "12:30",
       "12:36",
       "12:42",
       "12:52",
       "13:00",
       "13:05",
       "13:15",
       "13:25",
       "13:35",
       "13:40",
       "13:45",
       "13:56",
       "14:09",
       "14:25",
       "14:45",
       "15:00",
       "15:05",
       "15:19",
       "15:34",
       "15:49",
       "15:56",
       "16:01",
       "16:06",
       "16:17",
       "16:21",
       "16:31",
       "16:42",
       "16:53",
       "16:59",
       "17:05",
       "17:12",
       "17:17",
       "17:34",
       "17:40",
       "17:51",
       "17:56",
       "18:01",
       "18:08",
       "18:18",
       "18:23",
       "18:33",
       "18:45",
       "18:58",
       "19:03",
       "19:13",
       "19:20",
       "19:33",
       "19:53",
       "20:05",
       "20:10",
       "20:15",
       "20:20",
       "20:32",
       "20:52",
       "21:00",
       "21:10",
       "21:24",
       "21:37",
       "21:48",
       "22:04",
       "22:13",
       "22:41",
       "23:13"
      ]
     },
     {
      "from": "Manggarai",
      "to": "Bogor",
      "first": "05:15",
      "last": "20:39",
      "hw": "±36 mnt",
      "peak": null,
      "n": 23,
      "times": [
       "05:15",
       "05:45",
       "06:27",
       "06:55",
       "07:16",
       "07:36",
       "08:23",
       "09:05",
       "09:48",
       "10:03",
       "12:40",
       "14:00",
       "15:06",
       "15:31",
       "15:45",
       "16:30",
       "16:55",
       "17:28",
       "17:58",
       "18:48",
       "19:27",
       "20:14",
       "20:39"
      ]
     },
     {
      "from": "Bogor",
      "to": "Manggarai",
      "first": "04:25",
      "last": "19:27",
      "hw": "±37 mnt",
      "peak": null,
      "n": 21,
      "times": [
       "04:25",
       "05:14",
       "05:35",
       "06:06",
       "06:27",
       "07:06",
       "07:55",
       "08:29",
       "08:49",
       "11:13",
       "12:47",
       "13:51",
       "14:15",
       "14:35",
       "15:42",
       "16:12",
       "16:46",
       "17:29",
       "18:13",
       "18:50",
       "19:27"
      ]
     },
     {
      "from": "Nambo",
      "to": "Jakarta Kota",
      "first": "04:55",
      "last": "21:53",
      "hw": "±62 mnt",
      "peak": "±56 mnt",
      "n": 17,
      "times": [
       "04:55",
       "05:55",
       "07:00",
       "08:00",
       "09:07",
       "10:08",
       "11:16",
       "12:15",
       "13:29",
       "14:30",
       "15:30",
       "16:37",
       "17:45",
       "18:38",
       "19:38",
       "20:40",
       "21:53"
      ]
     },
     {
      "from": "Bogor",
      "to": "Depok",
      "first": "19:08",
      "last": "23:18",
      "hw": "±14 mnt",
      "peak": null,
      "n": 16,
      "times": [
       "19:08",
       "19:43",
       "19:48",
       "20:37",
       "20:47",
       "21:05",
       "21:14",
       "21:19",
       "21:43",
       "22:08",
       "22:22",
       "22:28",
       "22:33",
       "22:57",
       "23:03",
       "23:18"
      ]
     },
     {
      "from": "Jakarta Kota",
      "to": "Nambo",
      "first": "05:28",
      "last": "21:15",
      "hw": "±64 mnt",
      "peak": null,
      "n": 16,
      "times": [
       "05:28",
       "06:13",
       "07:28",
       "08:35",
       "09:36",
       "10:40",
       "11:47",
       "12:55",
       "13:55",
       "15:03",
       "16:02",
       "16:59",
       "18:05",
       "19:00",
       "19:59",
       "21:15"
      ]
     },
     {
      "from": "Depok",
      "to": "Bogor",
      "first": "04:05",
      "last": "03:52+1",
      "hw": "±10 mnt",
      "peak": null,
      "n": 13,
      "times": [
       "04:05",
       "04:22",
       "04:29",
       "04:36",
       "04:46",
       "04:52",
       "05:00",
       "05:07",
       "05:28",
       "06:05",
       "06:42",
       "07:01",
       "03:52+1"
      ]
     },
     {
      "from": "Depok",
      "to": "Jakarta Kota",
      "first": "04:05",
      "last": "17:50",
      "hw": "±26 mnt",
      "peak": null,
      "n": 12,
      "times": [
       "04:05",
       "04:10",
       "04:20",
       "05:03",
       "05:59",
       "07:01",
       "14:27",
       "14:47",
       "15:07",
       "15:19",
       "15:51",
       "17:50"
      ]
     },
     {
      "from": "Jakarta Kota",
      "to": "Depok",
      "first": "07:38",
      "last": "23:27",
      "hw": "±20 mnt",
      "peak": null,
      "n": 12,
      "times": [
       "07:38",
       "07:57",
       "09:04",
       "09:48",
       "09:57",
       "10:05",
       "10:25",
       "12:08",
       "21:51",
       "22:05",
       "22:25",
       "23:27"
      ]
     },
     {
      "from": "Bojonggede",
      "to": "Jakarta Kota",
      "first": "05:34",
      "last": "06:01",
      "hw": "±27 mnt",
      "peak": null,
      "n": 2,
      "times": [
       "05:34",
       "06:01"
      ]
     },
     {
      "from": "Depok",
      "to": "Nambo",
      "first": "04:10",
      "last": "05:18",
      "hw": "±68 mnt",
      "peak": null,
      "n": 2,
      "times": [
       "04:10",
       "05:18"
      ]
     },
     {
      "from": "Depok",
      "to": "Manggarai",
      "first": "15:39",
      "last": "15:39",
      "hw": null,
      "peak": null,
      "n": 1,
      "times": [
       "15:39"
      ]
     },
     {
      "from": "Nambo",
      "to": "Depok",
      "first": "22:50",
      "last": "22:50",
      "hw": null,
      "peak": null,
      "n": 1,
      "times": [
       "22:50"
      ]
     }
    ]
   }
  ],
  "srcUrl": "https://www.kci.id/layanan/info-pelanggan/jadwalcommuterline-gapeka2026"
 },
 "krl-C": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (5 PDF resmi KAI Commuter · kci.id)",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Kampung Bandan",
      "to": "Bekasi",
      "first": "04:57",
      "last": "23:08",
      "hw": "±17 mnt",
      "peak": null,
      "n": 55,
      "times": [
       "04:57",
       "05:53",
       "05:55",
       "06:24",
       "06:35",
       "06:53",
       "06:59",
       "07:10",
       "07:19",
       "07:36",
       "07:53",
       "07:55",
       "08:09",
       "08:34",
       "08:54",
       "09:22",
       "09:28",
       "09:54",
       "09:59",
       "10:06",
       "10:28",
       "10:54",
       "11:25",
       "12:13",
       "12:37",
       "12:49",
       "13:16",
       "13:18",
       "13:57",
       "14:22",
       "14:25",
       "14:50",
       "14:53",
       "15:17",
       "16:02",
       "16:35",
       "16:48",
       "16:54",
       "17:10",
       "17:45",
       "18:17",
       "18:48",
       "18:48",
       "19:03",
       "19:07",
       "19:17",
       "19:45",
       "20:01",
       "20:06",
       "20:22",
       "20:31",
       "21:25",
       "22:10",
       "22:55",
       "23:08"
      ]
     },
     {
      "from": "Bekasi",
      "to": "Kampung Bandan",
      "first": "05:01",
      "last": "22:10",
      "hw": "±18 mnt",
      "peak": null,
      "n": 53,
      "times": [
       "05:01",
       "05:18",
       "05:23",
       "05:38",
       "05:54",
       "06:06",
       "06:33",
       "06:46",
       "07:00",
       "07:32",
       "07:38",
       "07:43",
       "08:00",
       "08:19",
       "08:43",
       "09:01",
       "09:14",
       "09:23",
       "09:41",
       "10:47",
       "10:53",
       "11:53",
       "12:02",
       "12:17",
       "12:40",
       "13:03",
       "13:22",
       "13:49",
       "14:07",
       "14:21",
       "14:42",
       "15:04",
       "15:33",
       "15:53",
       "16:15",
       "16:45",
       "16:57",
       "17:07",
       "17:40",
       "17:58",
       "18:10",
       "18:44",
       "19:05",
       "19:35",
       "19:42",
       "20:19",
       "20:36",
       "21:03",
       "21:16",
       "21:22",
       "21:38",
       "22:02",
       "22:10"
      ]
     },
     {
      "from": "Bekasi",
      "to": "Angke",
      "first": "04:25",
      "last": "22:41",
      "hw": "±21 mnt",
      "peak": null,
      "n": 41,
      "times": [
       "04:25",
       "04:47",
       "06:01",
       "07:19",
       "08:05",
       "08:26",
       "08:38",
       "09:48",
       "10:10",
       "10:19",
       "10:38",
       "10:58",
       "11:19",
       "11:27",
       "11:47",
       "12:23",
       "12:48",
       "13:30",
       "13:42",
       "14:02",
       "14:37",
       "14:49",
       "15:14",
       "15:20",
       "15:48",
       "16:05",
       "16:21",
       "16:39",
       "17:18",
       "17:29",
       "17:53",
       "18:17",
       "18:30",
       "18:51",
       "19:26",
       "19:54",
       "20:06",
       "20:14",
       "20:43",
       "22:29",
       "22:41"
      ]
     },
     {
      "from": "Angke",
      "to": "Bekasi",
      "first": "05:17",
      "last": "22:43",
      "hw": "±23 mnt",
      "peak": null,
      "n": 37,
      "times": [
       "05:17",
       "05:25",
       "06:05",
       "08:11",
       "08:40",
       "09:01",
       "10:12",
       "10:50",
       "11:08",
       "11:17",
       "11:38",
       "11:56",
       "12:14",
       "12:45",
       "13:17",
       "13:37",
       "14:02",
       "14:10",
       "14:39",
       "14:57",
       "15:18",
       "15:49",
       "16:04",
       "16:12",
       "16:37",
       "17:06",
       "17:16",
       "17:37",
       "18:06",
       "18:32",
       "19:27",
       "20:31",
       "20:44",
       "21:01",
       "21:26",
       "21:42",
       "22:43"
      ]
     },
     {
      "from": "Cikarang",
      "to": "Kampung Bandan",
      "first": "04:10",
      "last": "21:54",
      "hw": "±28 mnt",
      "peak": "±26 mnt",
      "n": 37,
      "times": [
       "04:10",
       "04:28",
       "04:33",
       "05:13",
       "05:20",
       "05:44",
       "05:55",
       "06:30",
       "06:38",
       "06:45",
       "07:27",
       "07:49",
       "08:42",
       "09:26",
       "09:42",
       "10:03",
       "10:42",
       "10:48",
       "11:15",
       "12:07",
       "12:35",
       "13:12",
       "14:00",
       "15:04",
       "15:35",
       "16:40",
       "16:49",
       "17:25",
       "18:00",
       "18:13",
       "18:44",
       "18:55",
       "19:39",
       "20:02",
       "20:29",
       "21:25",
       "21:54"
      ]
     },
     {
      "from": "Kampung Bandan",
      "to": "Cikarang",
      "first": "05:35",
      "last": "23:23",
      "hw": "±29 mnt",
      "peak": "±20 mnt",
      "n": 36,
      "times": [
       "05:35",
       "06:22",
       "07:02",
       "07:20",
       "07:30",
       "08:14",
       "08:27",
       "08:57",
       "10:19",
       "10:20",
       "10:50",
       "11:16",
       "11:46",
       "11:59",
       "12:27",
       "13:40",
       "13:48",
       "15:09",
       "15:25",
       "15:47",
       "16:19",
       "16:34",
       "17:08",
       "17:41",
       "18:01",
       "18:11",
       "18:59",
       "19:30",
       "20:43",
       "21:03",
       "21:35",
       "21:56",
       "22:12",
       "22:25",
       "22:25",
       "23:23"
      ]
     },
     {
      "from": "Angke",
      "to": "Manggarai",
      "first": "05:45",
      "last": "19:48",
      "hw": "±42 mnt",
      "peak": "±33 mnt",
      "n": 21,
      "times": [
       "05:45",
       "07:05",
       "07:38",
       "07:56",
       "08:49",
       "09:32",
       "09:50",
       "10:32",
       "10:42",
       "11:31",
       "12:25",
       "13:47",
       "15:05",
       "16:17",
       "16:46",
       "17:12",
       "18:02",
       "18:19",
       "19:03",
       "19:12",
       "19:48"
      ]
     },
     {
      "from": "Angke",
      "to": "Cikarang",
      "first": "05:36",
      "last": "23:55",
      "hw": "±47 mnt",
      "peak": null,
      "n": 18,
      "times": [
       "05:36",
       "06:42",
       "07:31",
       "09:20",
       "09:40",
       "09:45",
       "13:04",
       "14:20",
       "14:49",
       "15:34",
       "17:31",
       "18:50",
       "19:32",
       "20:00",
       "20:16",
       "21:09",
       "23:44",
       "23:55"
      ]
     },
     {
      "from": "Manggarai",
      "to": "Angke",
      "first": "04:37",
      "last": "19:42",
      "hw": "±43 mnt",
      "peak": "±19 mnt",
      "n": 18,
      "times": [
       "04:37",
       "05:33",
       "06:44",
       "07:21",
       "07:40",
       "08:25",
       "08:38",
       "09:19",
       "09:55",
       "11:04",
       "12:33",
       "13:03",
       "13:46",
       "16:45",
       "16:55",
       "18:11",
       "19:07",
       "19:42"
      ]
     },
     {
      "from": "Cikarang",
      "to": "Angke",
      "first": "04:16",
      "last": "21:00",
      "hw": "±49 mnt",
      "peak": null,
      "n": 17,
      "times": [
       "04:16",
       "04:59",
       "06:17",
       "07:01",
       "08:23",
       "08:59",
       "11:41",
       "12:46",
       "13:35",
       "13:47",
       "14:28",
       "15:15",
       "16:04",
       "16:26",
       "17:39",
       "19:22",
       "21:00"
      ]
     },
     {
      "from": "Manggarai",
      "to": "Kampung Bandan",
      "first": "04:15",
      "last": "18:46",
      "hw": "±40 mnt",
      "peak": "±38 mnt",
      "n": 16,
      "times": [
       "04:15",
       "06:15",
       "06:55",
       "08:05",
       "09:06",
       "09:26",
       "10:54",
       "11:40",
       "14:40",
       "15:33",
       "16:05",
       "16:38",
       "17:15",
       "17:53",
       "18:33",
       "18:46"
      ]
     },
     {
      "from": "Kampung Bandan",
      "to": "Manggarai",
      "first": "06:08",
      "last": "22:48",
      "hw": "±51 mnt",
      "peak": "±25 mnt",
      "n": 16,
      "times": [
       "06:08",
       "06:16",
       "06:30",
       "07:58",
       "08:21",
       "08:48",
       "09:19",
       "09:49",
       "11:40",
       "13:01",
       "15:30",
       "17:35",
       "18:26",
       "18:32",
       "21:07",
       "22:48"
      ]
     },
     {
      "from": "Manggarai",
      "to": "Bekasi",
      "first": "04:19",
      "last": "05:09",
      "hw": "±12 mnt",
      "peak": null,
      "n": 5,
      "times": [
       "04:19",
       "04:29",
       "04:36",
       "04:55",
       "05:09"
      ]
     },
     {
      "from": "Manggarai",
      "to": "Cikarang",
      "first": "04:10",
      "last": "05:02",
      "hw": "±26 mnt",
      "peak": null,
      "n": 3,
      "times": [
       "04:10",
       "04:49",
       "05:02"
      ]
     },
     {
      "from": "Bekasi",
      "to": "Manggarai",
      "first": "21:49",
      "last": "23:13",
      "hw": "±42 mnt",
      "peak": null,
      "n": 3,
      "times": [
       "21:49",
       "22:59",
       "23:13"
      ]
     },
     {
      "from": "Cikarang",
      "to": "Manggarai",
      "first": "22:42",
      "last": "23:54",
      "hw": "±36 mnt",
      "peak": null,
      "n": 3,
      "times": [
       "22:42",
       "22:54",
       "23:54"
      ]
     },
     {
      "from": "Cikarang",
      "to": "Jakarta Kota",
      "first": "20:43",
      "last": "23:20",
      "hw": null,
      "peak": null,
      "n": 3,
      "times": [
       "20:43",
       "22:17",
       "23:20"
      ]
     },
     {
      "from": "Jakarta Kota",
      "to": "Cikarang",
      "first": "04:20",
      "last": "05:20",
      "hw": "±60 mnt",
      "peak": null,
      "n": 2,
      "times": [
       "04:20",
       "05:20"
      ]
     },
     {
      "from": "Bekasi",
      "to": "Cikarang",
      "first": "04:22",
      "last": "04:22",
      "hw": null,
      "peak": null,
      "n": 1,
      "times": [
       "04:22"
      ]
     },
     {
      "from": "Manggarai",
      "to": "Tambun",
      "first": "05:22",
      "last": "05:22",
      "hw": null,
      "peak": null,
      "n": 1,
      "times": [
       "05:22"
      ]
     },
     {
      "from": "Jakarta Kota",
      "to": "Bekasi",
      "first": "04:55",
      "last": "04:55",
      "hw": null,
      "peak": null,
      "n": 1,
      "times": [
       "04:55"
      ]
     },
     {
      "from": "Tambun",
      "to": "Kampung Bandan",
      "first": "06:15",
      "last": "06:15",
      "hw": null,
      "peak": null,
      "n": 1,
      "times": [
       "06:15"
      ]
     }
    ]
   }
  ],
  "srcUrl": "https://www.kci.id/layanan/info-pelanggan/jadwalcommuterline-gapeka2026"
 },
 "krl-LJ": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (5 PDF resmi KAI Commuter · kci.id)",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Cikampek",
      "to": "Cikarang",
      "first": "04:48",
      "last": "16:54",
      "hw": null,
      "peak": null,
      "n": 2,
      "times": [
       "04:48",
       "16:54"
      ]
     },
     {
      "from": "Cikarang",
      "to": "Cikampek",
      "first": "15:34",
      "last": "21:05",
      "hw": null,
      "peak": null,
      "n": 2,
      "times": [
       "15:34",
       "21:05"
      ]
     }
    ]
   }
  ],
  "srcUrl": "https://www.kci.id/layanan/info-pelanggan/jadwalcommuterline-gapeka2026"
 },
 "krl-LM": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (5 PDF resmi KAI Commuter · kci.id)",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Merak",
      "to": "Rangkasbitung",
      "first": "05:00",
      "last": "21:20",
      "hw": null,
      "peak": null,
      "n": 7,
      "times": [
       "05:00",
       "08:00",
       "10:05",
       "12:50",
       "16:20",
       "18:45",
       "21:20"
      ]
     },
     {
      "from": "Rangkasbitung",
      "to": "Merak",
      "first": "05:40",
      "last": "21:15",
      "hw": null,
      "peak": null,
      "n": 7,
      "times": [
       "05:40",
       "07:40",
       "10:25",
       "13:55",
       "16:25",
       "18:50",
       "21:15"
      ]
     }
    ]
   }
  ],
  "srcUrl": "https://www.kci.id/layanan/info-pelanggan/jadwalcommuterline-gapeka2026"
 },
 "krl-LW": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (5 PDF resmi KAI Commuter · kci.id)",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Purwakarta",
      "to": "Cikarang",
      "first": "05:00",
      "last": "18:00",
      "hw": null,
      "peak": null,
      "n": 5,
      "times": [
       "05:00",
       "09:05",
       "10:45",
       "13:15",
       "18:00"
      ]
     },
     {
      "from": "Cikarang",
      "to": "Purwakarta",
      "first": "06:14",
      "last": "18:50",
      "hw": null,
      "peak": null,
      "n": 5,
      "times": [
       "06:14",
       "08:05",
       "11:03",
       "13:25",
       "18:50"
      ]
     }
    ]
   }
  ],
  "srcUrl": "https://www.kci.id/layanan/info-pelanggan/jadwalcommuterline-gapeka2026"
 },
 "krl-R": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (5 PDF resmi KAI Commuter · kci.id)",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Tanah Abang",
      "to": "Rangkasbitung",
      "first": "04:48",
      "last": "23:30",
      "hw": "±20 mnt",
      "peak": null,
      "n": 55,
      "times": [
       "04:48",
       "05:10",
       "05:23",
       "05:50",
       "06:10",
       "06:30",
       "06:50",
       "07:10",
       "07:30",
       "07:51",
       "08:11",
       "08:35",
       "08:57",
       "09:17",
       "09:37",
       "09:57",
       "10:17",
       "10:37",
       "10:59",
       "11:19",
       "11:37",
       "12:03",
       "12:27",
       "12:52",
       "13:19",
       "13:43",
       "13:56",
       "14:19",
       "14:39",
       "15:00",
       "15:13",
       "15:36",
       "16:00",
       "16:20",
       "16:40",
       "17:00",
       "17:20",
       "17:41",
       "18:00",
       "18:20",
       "18:47",
       "19:07",
       "19:27",
       "19:49",
       "20:10",
       "20:23",
       "20:43",
       "21:10",
       "21:25",
       "21:41",
       "22:10",
       "22:24",
       "22:59",
       "23:10",
       "23:30"
      ]
     },
     {
      "from": "Rangkasbitung",
      "to": "Tanah Abang",
      "first": "04:14",
      "last": "03:55+1",
      "hw": "±20 mnt",
      "peak": null,
      "n": 52,
      "times": [
       "04:14",
       "04:34",
       "04:54",
       "05:14",
       "05:34",
       "05:54",
       "06:14",
       "06:40",
       "07:01",
       "07:21",
       "07:41",
       "08:01",
       "08:22",
       "08:42",
       "09:04",
       "09:24",
       "09:42",
       "10:08",
       "10:32",
       "10:57",
       "11:14",
       "11:44",
       "12:10",
       "12:34",
       "12:54",
       "13:10",
       "13:27",
       "13:50",
       "14:03",
       "14:23",
       "14:52",
       "15:12",
       "15:34",
       "15:54",
       "16:14",
       "16:34",
       "16:52",
       "17:12",
       "17:32",
       "17:52",
       "18:12",
       "18:32",
       "18:52",
       "19:13",
       "19:34",
       "19:54",
       "20:12",
       "20:38",
       "20:58",
       "21:22",
       "21:57",
       "03:55+1"
      ]
     },
     {
      "from": "Tanah Abang",
      "to": "Parung Panjang",
      "first": "06:40",
      "last": "23:56",
      "hw": "±40 mnt",
      "peak": null,
      "n": 27,
      "times": [
       "06:40",
       "07:20",
       "08:01",
       "08:47",
       "09:27",
       "10:07",
       "11:09",
       "11:53",
       "12:17",
       "12:37",
       "13:09",
       "14:06",
       "14:29",
       "14:50",
       "15:23",
       "15:49",
       "16:10",
       "16:50",
       "17:30",
       "18:10",
       "18:30",
       "18:57",
       "20:33",
       "20:55",
       "22:38",
       "23:19",
       "23:56"
      ]
     },
     {
      "from": "Parung Panjang",
      "to": "Tanah Abang",
      "first": "04:18",
      "last": "03:45+1",
      "hw": "±37 mnt",
      "peak": null,
      "n": 26,
      "times": [
       "04:18",
       "04:30",
       "05:36",
       "06:36",
       "07:43",
       "08:23",
       "09:04",
       "11:14",
       "12:16",
       "12:52",
       "13:15",
       "13:36",
       "14:30",
       "15:05",
       "15:33",
       "15:54",
       "16:16",
       "16:36",
       "16:56",
       "17:16",
       "17:54",
       "18:34",
       "19:14",
       "19:54",
       "20:15",
       "03:45+1"
      ]
     },
     {
      "from": "Tigaraksa",
      "to": "Tanah Abang",
      "first": "04:53",
      "last": "21:38",
      "hw": "±44 mnt",
      "peak": "±40 mnt",
      "n": 14,
      "times": [
       "04:53",
       "05:54",
       "06:56",
       "07:40",
       "08:21",
       "09:02",
       "09:44",
       "10:28",
       "11:12",
       "17:51",
       "18:31",
       "19:11",
       "20:52",
       "21:38"
      ]
     },
     {
      "from": "Tanah Abang",
      "to": "Tigaraksa",
      "first": "05:34",
      "last": "19:59",
      "hw": "±40 mnt",
      "peak": null,
      "n": 13,
      "times": [
       "05:34",
       "06:00",
       "07:00",
       "07:40",
       "08:21",
       "09:07",
       "09:47",
       "16:30",
       "17:10",
       "17:50",
       "19:17",
       "19:37",
       "19:59"
      ]
     },
     {
      "from": "Serpong",
      "to": "Tanah Abang",
      "first": "04:21",
      "last": "15:41",
      "hw": "±59 mnt",
      "peak": null,
      "n": 5,
      "times": [
       "04:21",
       "05:13",
       "06:12",
       "07:12",
       "15:41"
      ]
     },
     {
      "from": "Rangkasbitung",
      "to": "Serpong",
      "first": "22:10",
      "last": "23:01",
      "hw": "±26 mnt",
      "peak": null,
      "n": 3,
      "times": [
       "22:10",
       "22:23",
       "23:01"
      ]
     },
     {
      "from": "Serpong",
      "to": "Rangkasbitung",
      "first": "04:57",
      "last": "03:55+1",
      "hw": null,
      "peak": null,
      "n": 2,
      "times": [
       "04:57",
       "03:55+1"
      ]
     },
     {
      "from": "Tanah Abang",
      "to": "Serpong",
      "first": "06:20",
      "last": "21:56",
      "hw": null,
      "peak": null,
      "n": 2,
      "times": [
       "06:20",
       "21:56"
      ]
     },
     {
      "from": "Rangkasbitung",
      "to": "Parung Panjang",
      "first": "22:36",
      "last": "23:32",
      "hw": "±56 mnt",
      "peak": null,
      "n": 2,
      "times": [
       "22:36",
       "23:32"
      ]
     },
     {
      "from": "Parung Panjang",
      "to": "Rangkasbitung",
      "first": "04:35",
      "last": "04:35",
      "hw": null,
      "peak": null,
      "n": 1,
      "times": [
       "04:35"
      ]
     },
     {
      "from": "Parung Panjang",
      "to": "Tigaraksa",
      "first": "05:24",
      "last": "05:24",
      "hw": null,
      "peak": null,
      "n": 1,
      "times": [
       "05:24"
      ]
     },
     {
      "from": "Parung Panjang",
      "to": "Serpong",
      "first": "09:46",
      "last": "09:46",
      "hw": null,
      "peak": null,
      "n": 1,
      "times": [
       "09:46"
      ]
     },
     {
      "from": "Tigaraksa",
      "to": "Serpong",
      "first": "21:18",
      "last": "21:18",
      "hw": null,
      "peak": null,
      "n": 1,
      "times": [
       "21:18"
      ]
     },
     {
      "from": "Manggarai",
      "to": "Angke",
      "first": "14:04",
      "last": "14:04",
      "hw": null,
      "peak": null,
      "n": 1,
      "times": [
       "14:04"
      ]
     }
    ]
   }
  ],
  "srcUrl": "https://www.kci.id/layanan/info-pelanggan/jadwalcommuterline-gapeka2026"
 },
 "krl-T": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (5 PDF resmi KAI Commuter · kci.id)",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Tangerang",
      "to": "Duri",
      "first": "04:27",
      "last": "22:37",
      "hw": "±17 mnt",
      "peak": "±13 mnt",
      "n": 61,
      "times": [
       "04:27",
       "04:50",
       "05:07",
       "05:20",
       "05:37",
       "05:50",
       "06:07",
       "06:20",
       "06:37",
       "06:50",
       "07:07",
       "07:20",
       "07:37",
       "07:50",
       "08:07",
       "08:20",
       "08:37",
       "08:50",
       "09:07",
       "09:20",
       "09:37",
       "09:50",
       "10:07",
       "10:37",
       "11:07",
       "11:37",
       "12:07",
       "12:37",
       "13:07",
       "13:37",
       "14:07",
       "14:37",
       "14:50",
       "15:20",
       "15:37",
       "15:50",
       "16:07",
       "16:20",
       "16:37",
       "16:50",
       "17:07",
       "17:20",
       "17:37",
       "17:50",
       "18:07",
       "18:20",
       "18:37",
       "18:50",
       "19:07",
       "19:20",
       "19:37",
       "19:50",
       "20:07",
       "20:20",
       "20:37",
       "20:50",
       "21:07",
       "21:20",
       "21:50",
       "22:07",
       "22:37"
      ]
     },
     {
      "from": "Duri",
      "to": "Tangerang",
      "first": "05:10",
      "last": "23:50",
      "hw": "±16 mnt",
      "peak": "±14 mnt",
      "n": 61,
      "times": [
       "05:10",
       "05:24",
       "05:40",
       "05:54",
       "06:10",
       "06:24",
       "06:40",
       "06:54",
       "07:10",
       "07:24",
       "07:40",
       "07:54",
       "08:10",
       "08:24",
       "08:40",
       "08:54",
       "09:10",
       "09:24",
       "09:40",
       "09:54",
       "10:24",
       "10:40",
       "11:10",
       "11:40",
       "12:10",
       "12:40",
       "13:10",
       "13:40",
       "14:10",
       "14:40",
       "15:10",
       "15:24",
       "15:40",
       "15:54",
       "16:10",
       "16:24",
       "16:40",
       "16:54",
       "17:10",
       "17:24",
       "17:40",
       "17:54",
       "18:10",
       "18:24",
       "18:40",
       "18:54",
       "19:10",
       "19:24",
       "19:40",
       "19:54",
       "20:10",
       "20:24",
       "20:40",
       "20:54",
       "21:10",
       "21:24",
       "21:54",
       "22:24",
       "22:54",
       "23:15",
       "23:50"
      ]
     },
     {
      "from": "Manggarai",
      "to": "Duri",
      "first": "23:20",
      "last": "23:20",
      "hw": null,
      "peak": null,
      "n": 1,
      "times": [
       "23:20"
      ]
     },
     {
      "from": "Duri",
      "to": "Manggarai",
      "first": "21:41",
      "last": "21:41",
      "hw": null,
      "peak": null,
      "n": 1,
      "times": [
       "21:41"
      ]
     }
    ]
   }
  ],
  "srcUrl": "https://www.kci.id/layanan/info-pelanggan/jadwalcommuterline-gapeka2026"
 },
 "krl-TP": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (5 PDF resmi KAI Commuter · kci.id)",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Jakarta Kota",
      "to": "Tanjung Priok",
      "first": "05:00",
      "last": "20:30",
      "hw": "±30 mnt",
      "peak": null,
      "n": 32,
      "times": [
       "05:00",
       "05:30",
       "06:00",
       "06:30",
       "07:00",
       "07:30",
       "08:00",
       "08:30",
       "09:00",
       "09:30",
       "10:00",
       "10:30",
       "11:00",
       "11:30",
       "12:00",
       "12:30",
       "13:00",
       "13:30",
       "14:00",
       "14:30",
       "15:00",
       "15:30",
       "16:00",
       "16:30",
       "17:00",
       "17:30",
       "18:00",
       "18:30",
       "19:00",
       "19:30",
       "20:00",
       "20:30"
      ]
     },
     {
      "from": "Tanjung Priok",
      "to": "Jakarta Kota",
      "first": "05:30",
      "last": "21:00",
      "hw": "±30 mnt",
      "peak": null,
      "n": 32,
      "times": [
       "05:30",
       "06:00",
       "06:30",
       "07:00",
       "07:30",
       "08:00",
       "08:30",
       "09:00",
       "09:30",
       "10:00",
       "10:30",
       "11:00",
       "11:30",
       "12:00",
       "12:30",
       "13:00",
       "13:30",
       "14:00",
       "14:30",
       "15:00",
       "15:30",
       "16:00",
       "16:30",
       "17:00",
       "17:30",
       "18:00",
       "18:30",
       "19:00",
       "19:30",
       "20:00",
       "20:30",
       "21:00"
      ]
     }
    ]
   }
  ],
  "srcUrl": "https://www.kci.id/layanan/info-pelanggan/jadwalcommuterline-gapeka2026"
 },
 "lrt-BK": {
  "src": "LRT Jabodebek / KAI (lrtjabodebek.kai.id/jadwal-keberangkatan) · diunduh 2026-12-01",
  "srcUrl": "https://lrtjabodebek.kai.id/jadwal-keberangkatan",
  "groups": [
   {
    "day": "Hari biasa (Sen–Jum)",
    "dirs": [
     {
      "from": "Jati Mulya",
      "to": "Dukuh Atas BNI",
      "first": "05:12",
      "last": "22:03",
      "hw": "±9 mnt",
      "peak": "±8 mnt",
      "n": 107,
      "times": [
       "05:12",
       "05:20",
       "05:29",
       "05:37",
       "05:45",
       "05:53",
       "06:02",
       "06:10",
       "06:18",
       "06:26",
       "06:35",
       "06:43",
       "06:51",
       "06:59",
       "07:08",
       "07:16",
       "07:24",
       "07:32",
       "07:41",
       "07:49",
       "07:57",
       "08:05",
       "08:14",
       "08:22",
       "08:30",
       "08:38",
       "08:47",
       "08:56",
       "09:07",
       "09:18",
       "09:29",
       "09:40",
       "09:51",
       "10:02",
       "10:13",
       "10:24",
       "10:35",
       "10:46",
       "10:57",
       "11:08",
       "11:19",
       "11:30",
       "11:41",
       "11:52",
       "12:03",
       "12:14",
       "12:25",
       "12:36",
       "12:47",
       "12:58",
       "13:09",
       "13:20",
       "13:31",
       "13:42",
       "13:53",
       "14:04",
       "14:15",
       "14:26",
       "14:37",
       "14:48",
       "14:59",
       "15:10",
       "15:26",
       "15:34",
       "15:42",
       "15:51",
       "15:59",
       "16:07",
       "16:15",
       "16:24",
       "16:32",
       "16:40",
       "16:48",
       "16:57",
       "17:05",
       "17:13",
       "17:21",
       "17:30",
       "17:38",
       "17:46",
       "17:54",
       "18:03",
       "18:11",
       "18:19",
       "18:27",
       "18:36",
       "18:44",
       "18:52",
       "19:00",
       "19:09",
       "19:17",
       "19:25",
       "19:33",
       "19:42",
       "19:50",
       "19:58",
       "20:06",
       "20:15",
       "20:27",
       "20:39",
       "20:51",
       "21:03",
       "21:15",
       "21:27",
       "21:39",
       "21:51",
       "22:03"
      ]
     },
     {
      "from": "Dukuh Atas BNI",
      "to": "Jati Mulya",
      "first": "06:05",
      "last": "22:56",
      "hw": "±9 mnt",
      "peak": "±8 mnt",
      "n": 107,
      "times": [
       "06:05",
       "06:13",
       "06:21",
       "06:29",
       "06:38",
       "06:46",
       "06:54",
       "07:02",
       "07:11",
       "07:19",
       "07:27",
       "07:35",
       "07:44",
       "07:52",
       "08:00",
       "08:08",
       "08:17",
       "08:25",
       "08:33",
       "08:46",
       "08:54",
       "09:02",
       "09:10",
       "09:19",
       "09:27",
       "09:35",
       "09:44",
       "09:55",
       "10:06",
       "10:17",
       "10:28",
       "10:39",
       "10:50",
       "11:01",
       "11:12",
       "11:23",
       "11:34",
       "11:45",
       "11:56",
       "12:07",
       "12:18",
       "12:29",
       "12:40",
       "12:51",
       "13:02",
       "13:13",
       "13:24",
       "13:35",
       "13:46",
       "13:57",
       "14:08",
       "14:19",
       "14:30",
       "14:41",
       "14:52",
       "15:03",
       "15:14",
       "15:25",
       "15:36",
       "15:47",
       "15:58",
       "16:09",
       "16:18",
       "16:27",
       "16:35",
       "16:43",
       "16:51",
       "17:00",
       "17:08",
       "17:16",
       "17:24",
       "17:33",
       "17:41",
       "17:49",
       "17:57",
       "18:06",
       "18:14",
       "18:22",
       "18:30",
       "18:39",
       "18:47",
       "18:55",
       "19:03",
       "19:12",
       "19:20",
       "19:28",
       "19:36",
       "19:45",
       "19:53",
       "20:01",
       "20:09",
       "20:18",
       "20:26",
       "20:34",
       "20:42",
       "20:51",
       "20:59",
       "21:08",
       "21:20",
       "21:32",
       "21:44",
       "21:56",
       "22:08",
       "22:20",
       "22:32",
       "22:44",
       "22:56"
      ]
     }
    ]
   },
   {
    "day": "Akhir pekan / hari libur",
    "dirs": [
     {
      "from": "Jati Mulya",
      "to": "Dukuh Atas BNI",
      "first": "05:25",
      "last": "22:13",
      "hw": "±13 mnt",
      "peak": null,
      "n": 69,
      "times": [
       "05:25",
       "05:44",
       "06:03",
       "06:22",
       "06:41",
       "07:00",
       "07:19",
       "07:38",
       "07:57",
       "08:16",
       "08:35",
       "08:54",
       "09:08",
       "09:21",
       "09:33",
       "09:46",
       "09:58",
       "10:11",
       "10:23",
       "10:36",
       "10:48",
       "11:01",
       "11:13",
       "11:26",
       "11:38",
       "11:51",
       "12:03",
       "12:16",
       "12:28",
       "12:41",
       "12:53",
       "13:06",
       "13:18",
       "13:31",
       "13:43",
       "13:56",
       "14:08",
       "14:21",
       "14:33",
       "14:46",
       "14:58",
       "15:11",
       "15:23",
       "15:36",
       "15:48",
       "16:01",
       "16:13",
       "16:26",
       "16:38",
       "16:51",
       "17:03",
       "17:16",
       "17:28",
       "17:41",
       "17:53",
       "18:06",
       "18:25",
       "18:44",
       "19:03",
       "19:22",
       "19:41",
       "20:00",
       "20:19",
       "20:38",
       "20:57",
       "21:16",
       "21:35",
       "21:54",
       "22:13"
      ]
     },
     {
      "from": "Dukuh Atas BNI",
      "to": "Jati Mulya",
      "first": "06:21",
      "last": "22:31",
      "hw": "±13 mnt",
      "peak": null,
      "n": 67,
      "times": [
       "06:21",
       "06:40",
       "06:59",
       "07:18",
       "07:37",
       "07:56",
       "08:15",
       "08:34",
       "08:53",
       "09:12",
       "09:31",
       "09:50",
       "10:04",
       "10:17",
       "10:29",
       "10:42",
       "10:54",
       "11:07",
       "11:19",
       "11:32",
       "11:44",
       "11:57",
       "12:09",
       "12:22",
       "12:34",
       "12:47",
       "12:59",
       "13:12",
       "13:24",
       "13:37",
       "13:49",
       "14:02",
       "14:14",
       "14:27",
       "14:39",
       "14:52",
       "15:04",
       "15:17",
       "15:29",
       "15:42",
       "15:54",
       "16:07",
       "16:19",
       "16:32",
       "16:44",
       "16:57",
       "17:09",
       "17:22",
       "17:34",
       "17:47",
       "17:59",
       "18:12",
       "18:24",
       "18:37",
       "18:49",
       "19:02",
       "19:21",
       "19:40",
       "19:59",
       "20:18",
       "20:37",
       "20:56",
       "21:15",
       "21:34",
       "21:53",
       "22:12",
       "22:31"
      ]
     }
    ]
   }
  ],
  "note": "Jadwal resmi per stasiun dari lrtjabodebek.kai.id; pada lintas bersama Cawang – Dukuh Atas BNI headway gabungan ~4 mnt (hari biasa) / ~7 mnt (akhir pekan)."
 },
 "lrt-CB": {
  "src": "LRT Jabodebek / KAI (lrtjabodebek.kai.id/jadwal-keberangkatan) · diunduh 2026-12-01",
  "srcUrl": "https://lrtjabodebek.kai.id/jadwal-keberangkatan",
  "groups": [
   {
    "day": "Hari biasa (Sen–Jum)",
    "dirs": [
     {
      "from": "Harjamukti",
      "to": "Dukuh Atas BNI",
      "first": "05:18",
      "last": "22:12",
      "hw": "±9 mnt",
      "peak": "±8 mnt",
      "n": 109,
      "times": [
       "05:18",
       "05:26",
       "05:35",
       "05:43",
       "05:51",
       "05:59",
       "06:08",
       "06:16",
       "06:24",
       "06:32",
       "06:41",
       "06:49",
       "06:57",
       "07:05",
       "07:14",
       "07:22",
       "07:30",
       "07:38",
       "07:47",
       "07:55",
       "08:03",
       "08:11",
       "08:20",
       "08:28",
       "08:36",
       "08:37",
       "08:44",
       "08:54",
       "09:05",
       "09:16",
       "09:27",
       "09:38",
       "09:49",
       "10:00",
       "10:11",
       "10:22",
       "10:33",
       "10:44",
       "10:55",
       "11:06",
       "11:17",
       "11:28",
       "11:39",
       "11:50",
       "12:01",
       "12:12",
       "12:23",
       "12:34",
       "12:45",
       "12:56",
       "13:07",
       "13:18",
       "13:29",
       "13:40",
       "13:51",
       "14:02",
       "14:13",
       "14:24",
       "14:35",
       "14:46",
       "14:57",
       "15:08",
       "15:19",
       "15:24",
       "15:32",
       "15:40",
       "15:49",
       "15:57",
       "16:05",
       "16:13",
       "16:22",
       "16:30",
       "16:38",
       "16:46",
       "16:55",
       "17:03",
       "17:11",
       "17:19",
       "17:28",
       "17:36",
       "17:44",
       "17:52",
       "18:01",
       "18:09",
       "18:17",
       "18:25",
       "18:34",
       "18:42",
       "18:50",
       "18:58",
       "19:07",
       "19:15",
       "19:23",
       "19:31",
       "19:40",
       "19:48",
       "19:56",
       "20:04",
       "20:12",
       "20:24",
       "20:36",
       "20:48",
       "21:00",
       "21:12",
       "21:24",
       "21:36",
       "21:48",
       "22:00",
       "22:12"
      ]
     },
     {
      "from": "Dukuh Atas BNI",
      "to": "Harjamukti",
      "first": "06:09",
      "last": "23:02",
      "hw": "±9 mnt",
      "peak": "±8 mnt",
      "n": 107,
      "times": [
       "06:09",
       "06:17",
       "06:25",
       "06:34",
       "06:42",
       "06:50",
       "06:58",
       "07:07",
       "07:15",
       "07:23",
       "07:31",
       "07:40",
       "07:48",
       "07:56",
       "08:04",
       "08:13",
       "08:21",
       "08:29",
       "08:41",
       "08:50",
       "08:58",
       "09:06",
       "09:14",
       "09:23",
       "09:31",
       "09:39",
       "09:48",
       "09:59",
       "10:10",
       "10:21",
       "10:32",
       "10:43",
       "10:54",
       "11:05",
       "11:16",
       "11:27",
       "11:38",
       "11:49",
       "12:00",
       "12:11",
       "12:22",
       "12:33",
       "12:44",
       "12:55",
       "13:06",
       "13:17",
       "13:28",
       "13:39",
       "13:50",
       "14:01",
       "14:12",
       "14:23",
       "14:34",
       "14:45",
       "14:56",
       "15:07",
       "15:18",
       "15:29",
       "15:40",
       "15:51",
       "16:02",
       "16:14",
       "16:23",
       "16:31",
       "16:39",
       "16:47",
       "16:56",
       "17:04",
       "17:12",
       "17:20",
       "17:29",
       "17:37",
       "17:45",
       "17:53",
       "18:02",
       "18:10",
       "18:18",
       "18:26",
       "18:35",
       "18:43",
       "18:51",
       "18:59",
       "19:08",
       "19:16",
       "19:24",
       "19:32",
       "19:41",
       "19:49",
       "19:57",
       "20:05",
       "20:14",
       "20:22",
       "20:30",
       "20:38",
       "20:47",
       "20:55",
       "21:02",
       "21:14",
       "21:26",
       "21:38",
       "21:50",
       "22:02",
       "22:14",
       "22:26",
       "22:38",
       "22:50",
       "23:02"
      ]
     }
    ]
   },
   {
    "day": "Akhir pekan / hari libur",
    "dirs": [
     {
      "from": "Harjamukti",
      "to": "Dukuh Atas BNI",
      "first": "05:35",
      "last": "21:46",
      "hw": "±13 mnt",
      "peak": null,
      "n": 67,
      "times": [
       "05:35",
       "05:54",
       "06:13",
       "06:32",
       "06:51",
       "07:10",
       "07:29",
       "07:48",
       "08:07",
       "08:26",
       "08:45",
       "09:04",
       "09:16",
       "09:29",
       "09:41",
       "09:54",
       "10:06",
       "10:19",
       "10:31",
       "10:44",
       "10:56",
       "11:09",
       "11:21",
       "11:34",
       "11:46",
       "11:59",
       "12:11",
       "12:24",
       "12:36",
       "12:49",
       "13:01",
       "13:14",
       "13:26",
       "13:39",
       "13:51",
       "14:04",
       "14:16",
       "14:29",
       "14:41",
       "14:54",
       "15:06",
       "15:19",
       "15:31",
       "15:44",
       "15:56",
       "16:09",
       "16:21",
       "16:34",
       "16:46",
       "16:59",
       "17:11",
       "17:24",
       "17:36",
       "17:49",
       "18:01",
       "18:17",
       "18:36",
       "18:55",
       "19:14",
       "19:33",
       "19:52",
       "20:11",
       "20:30",
       "20:49",
       "21:08",
       "21:27",
       "21:46"
      ]
     },
     {
      "from": "Dukuh Atas BNI",
      "to": "Harjamukti",
      "first": "06:28",
      "last": "22:39",
      "hw": "±13 mnt",
      "peak": null,
      "n": 67,
      "times": [
       "06:28",
       "06:47",
       "07:06",
       "07:25",
       "07:44",
       "08:03",
       "08:22",
       "08:41",
       "09:00",
       "09:19",
       "09:38",
       "09:57",
       "10:09",
       "10:22",
       "10:34",
       "10:47",
       "10:59",
       "11:12",
       "11:24",
       "11:37",
       "11:49",
       "12:02",
       "12:14",
       "12:27",
       "12:39",
       "12:52",
       "13:04",
       "13:17",
       "13:29",
       "13:42",
       "13:54",
       "14:07",
       "14:19",
       "14:32",
       "14:44",
       "14:57",
       "15:09",
       "15:22",
       "15:34",
       "15:47",
       "15:59",
       "16:12",
       "16:24",
       "16:37",
       "16:49",
       "17:02",
       "17:14",
       "17:27",
       "17:39",
       "17:52",
       "18:04",
       "18:17",
       "18:29",
       "18:42",
       "18:54",
       "19:10",
       "19:29",
       "19:48",
       "20:07",
       "20:26",
       "20:45",
       "21:04",
       "21:23",
       "21:42",
       "22:01",
       "22:20",
       "22:39"
      ]
     }
    ]
   }
  ],
  "note": "Jadwal resmi per stasiun dari lrtjabodebek.kai.id; pada lintas bersama Cawang – Dukuh Atas BNI headway gabungan ~4 mnt (hari biasa) / ~7 mnt (akhir pekan)."
 },
 "lrt-S": {
  "src": "PT LRT Jakarta (lrtjakarta.co.id/schedule) · diunduh 2026-12-01",
  "srcUrl": "https://www.lrtjakarta.co.id/schedule",
  "groups": [
   {
    "day": "Setiap hari",
    "dirs": [
     {
      "from": "Kelapa Gading",
      "to": "Manggarai",
      "first": "05:30",
      "last": "22:30",
      "hw": "±12 mnt",
      "peak": null,
      "n": 86,
      "times": [
       "05:30",
       "05:42",
       "05:54",
       "06:06",
       "06:18",
       "06:30",
       "06:42",
       "06:54",
       "07:06",
       "07:18",
       "07:30",
       "07:42",
       "07:54",
       "08:06",
       "08:18",
       "08:30",
       "08:42",
       "08:54",
       "09:06",
       "09:18",
       "09:30",
       "09:42",
       "09:54",
       "10:06",
       "10:18",
       "10:30",
       "10:42",
       "10:54",
       "11:06",
       "11:18",
       "11:30",
       "11:42",
       "11:54",
       "12:06",
       "12:18",
       "12:30",
       "12:42",
       "12:54",
       "13:06",
       "13:18",
       "13:30",
       "13:42",
       "13:54",
       "14:06",
       "14:18",
       "14:30",
       "14:42",
       "14:54",
       "15:06",
       "15:18",
       "15:30",
       "15:42",
       "15:54",
       "16:06",
       "16:18",
       "16:30",
       "16:42",
       "16:54",
       "17:06",
       "17:18",
       "17:30",
       "17:42",
       "17:54",
       "18:06",
       "18:18",
       "18:30",
       "18:42",
       "18:54",
       "19:06",
       "19:18",
       "19:30",
       "19:42",
       "19:54",
       "20:06",
       "20:18",
       "20:30",
       "20:42",
       "20:54",
       "21:06",
       "21:18",
       "21:30",
       "21:42",
       "21:54",
       "22:06",
       "22:18",
       "22:30"
      ]
     },
     {
      "from": "Manggarai",
      "to": "Kelapa Gading",
      "first": "05:31",
      "last": "22:43",
      "hw": "±12 mnt",
      "peak": null,
      "n": 87,
      "times": [
       "05:31",
       "05:43",
       "05:55",
       "06:07",
       "06:19",
       "06:31",
       "06:43",
       "06:55",
       "07:07",
       "07:19",
       "07:31",
       "07:43",
       "07:55",
       "08:07",
       "08:19",
       "08:31",
       "08:43",
       "08:55",
       "09:07",
       "09:19",
       "09:31",
       "09:43",
       "09:55",
       "10:07",
       "10:19",
       "10:31",
       "10:43",
       "10:55",
       "11:07",
       "11:19",
       "11:31",
       "11:43",
       "11:55",
       "12:07",
       "12:19",
       "12:31",
       "12:43",
       "12:55",
       "13:07",
       "13:19",
       "13:31",
       "13:43",
       "13:55",
       "14:07",
       "14:19",
       "14:31",
       "14:43",
       "14:55",
       "15:07",
       "15:19",
       "15:31",
       "15:43",
       "15:55",
       "16:07",
       "16:19",
       "16:31",
       "16:43",
       "16:55",
       "17:07",
       "17:19",
       "17:31",
       "17:43",
       "17:55",
       "18:07",
       "18:19",
       "18:31",
       "18:43",
       "18:55",
       "19:07",
       "19:19",
       "19:31",
       "19:43",
       "19:55",
       "20:07",
       "20:19",
       "20:31",
       "20:43",
       "20:55",
       "21:07",
       "21:19",
       "21:31",
       "21:43",
       "21:55",
       "22:07",
       "22:19",
       "22:31",
       "22:43"
      ]
     }
    ]
   }
  ],
  "note": "Jadwal resmi dari lrtjakarta.co.id/schedule (headway tetap 12 mnt, waktu tempuh Kelapa Gading – Manggarai 27 mnt)."
 },
 "mrt-M": {
  "src": "PT MRT Jakarta (jakartamrt.co.id/jadwal-keberangkatan) · diunduh 2026-12-04",
  "srcUrl": "https://jakartamrt.co.id/jadwal-keberangkatan",
  "groups": [
   {
    "day": "Hari biasa (Sen–Jum)",
    "dirs": [
     {
      "from": "Lebak Bulus",
      "to": "Bundaran HI",
      "first": "05:00",
      "last": "23:27",
      "hw": "±5–10 mnt",
      "n": 142,
      "times": [
       "05:00",
       "05:12",
       "05:24",
       "05:36",
       "05:46",
       "05:55",
       "06:03",
       "06:10",
       "06:17",
       "06:24",
       "06:31",
       "06:38",
       "06:44",
       "06:49",
       "06:54",
       "06:59",
       "07:04",
       "07:09",
       "07:14",
       "07:19",
       "07:24",
       "07:29",
       "07:34",
       "07:39",
       "07:45",
       "07:50",
       "07:55",
       "08:00",
       "08:05",
       "08:10",
       "08:15",
       "08:20",
       "08:25",
       "08:30",
       "08:35",
       "08:40",
       "08:45",
       "08:51",
       "08:58",
       "09:05",
       "09:12",
       "09:19",
       "09:27",
       "09:35",
       "09:42",
       "09:50",
       "10:00",
       "10:10",
       "10:20",
       "10:30",
       "10:40",
       "10:50",
       "11:00",
       "11:10",
       "11:20",
       "11:30",
       "11:40",
       "11:50",
       "12:00",
       "12:10",
       "12:20",
       "12:30",
       "12:40",
       "12:50",
       "13:00",
       "13:10",
       "13:20",
       "13:30",
       "13:40",
       "13:50",
       "14:00",
       "14:10",
       "14:20",
       "14:30",
       "14:40",
       "14:50",
       "15:00",
       "15:09",
       "15:17",
       "15:26",
       "15:34",
       "15:41",
       "15:48",
       "15:55",
       "16:00",
       "16:06",
       "16:11",
       "16:16",
       "16:21",
       "16:26",
       "16:31",
       "16:36",
       "16:41",
       "16:46",
       "16:51",
       "16:56",
       "17:01",
       "17:06",
       "17:11",
       "17:17",
       "17:22",
       "17:27",
       "17:32",
       "17:37",
       "17:42",
       "17:47",
       "17:52",
       "17:57",
       "18:02",
       "18:07",
       "18:12",
       "18:18",
       "18:25",
       "18:33",
       "18:41",
       "18:50",
       "19:00",
       "19:10",
       "19:20",
       "19:30",
       "19:40",
       "19:50",
       "20:00",
       "20:10",
       "20:20",
       "20:30",
       "20:40",
       "20:50",
       "21:00",
       "21:10",
       "21:20",
       "21:30",
       "21:40",
       "21:50",
       "22:00",
       "22:10",
       "22:21",
       "22:33",
       "22:45",
       "22:57",
       "23:12",
       "23:27"
      ]
     },
     {
      "from": "Bundaran HI",
      "to": "Lebak Bulus",
      "first": "05:06",
      "last": "23:31",
      "hw": "±5–10 mnt",
      "n": 142,
      "times": [
       "05:06",
       "05:21",
       "05:33",
       "05:45",
       "05:57",
       "06:09",
       "06:20",
       "06:30",
       "06:39",
       "06:46",
       "06:53",
       "07:01",
       "07:08",
       "07:14",
       "07:19",
       "07:24",
       "07:29",
       "07:34",
       "07:39",
       "07:44",
       "07:49",
       "07:54",
       "07:59",
       "08:04",
       "08:09",
       "08:14",
       "08:19",
       "08:24",
       "08:29",
       "08:34",
       "08:39",
       "08:45",
       "08:50",
       "08:55",
       "09:00",
       "09:05",
       "09:10",
       "09:15",
       "09:20",
       "09:26",
       "09:31",
       "09:38",
       "09:45",
       "09:53",
       "10:00",
       "10:08",
       "10:16",
       "10:24",
       "10:33",
       "10:43",
       "10:53",
       "11:03",
       "11:13",
       "11:23",
       "11:33",
       "11:43",
       "11:53",
       "12:03",
       "12:13",
       "12:23",
       "12:33",
       "12:43",
       "12:53",
       "13:03",
       "13:13",
       "13:23",
       "13:33",
       "13:43",
       "13:53",
       "14:03",
       "14:13",
       "14:23",
       "14:33",
       "14:43",
       "14:53",
       "15:03",
       "15:13",
       "15:23",
       "15:33",
       "15:42",
       "15:51",
       "15:59",
       "16:06",
       "16:14",
       "16:22",
       "16:29",
       "16:35",
       "16:41",
       "16:46",
       "16:51",
       "16:56",
       "17:01",
       "17:06",
       "17:11",
       "17:16",
       "17:21",
       "17:26",
       "17:31",
       "17:36",
       "17:41",
       "17:46",
       "17:51",
       "17:56",
       "18:01",
       "18:06",
       "18:11",
       "18:16",
       "18:21",
       "18:26",
       "18:31",
       "18:36",
       "18:41",
       "18:48",
       "18:55",
       "19:02",
       "19:10",
       "19:17",
       "19:25",
       "19:33",
       "19:43",
       "19:53",
       "20:03",
       "20:13",
       "20:23",
       "20:33",
       "20:43",
       "20:53",
       "21:03",
       "21:13",
       "21:23",
       "21:33",
       "21:43",
       "21:53",
       "22:03",
       "22:13",
       "22:23",
       "22:33",
       "22:44",
       "22:55",
       "23:07",
       "23:19",
       "23:31"
      ]
     }
    ]
   },
   {
    "day": "Akhir pekan / hari libur",
    "dirs": [
     {
      "from": "Lebak Bulus",
      "to": "Bundaran HI",
      "first": "05:00",
      "last": "23:27",
      "hw": "±10 mnt",
      "n": 109,
      "times": [
       "05:00",
       "05:12",
       "05:24",
       "05:36",
       "05:48",
       "05:59",
       "06:10",
       "06:20",
       "06:30",
       "06:40",
       "06:50",
       "07:00",
       "07:10",
       "07:20",
       "07:30",
       "07:40",
       "07:50",
       "08:00",
       "08:10",
       "08:20",
       "08:30",
       "08:40",
       "08:50",
       "09:00",
       "09:10",
       "09:20",
       "09:30",
       "09:40",
       "09:50",
       "10:00",
       "10:10",
       "10:20",
       "10:30",
       "10:40",
       "10:50",
       "11:00",
       "11:10",
       "11:20",
       "11:30",
       "11:40",
       "11:50",
       "12:00",
       "12:10",
       "12:20",
       "12:30",
       "12:40",
       "12:50",
       "13:00",
       "13:10",
       "13:20",
       "13:30",
       "13:40",
       "13:50",
       "14:00",
       "14:10",
       "14:20",
       "14:30",
       "14:40",
       "14:50",
       "15:00",
       "15:10",
       "15:20",
       "15:30",
       "15:40",
       "15:50",
       "16:00",
       "16:10",
       "16:20",
       "16:30",
       "16:40",
       "16:50",
       "17:00",
       "17:10",
       "17:20",
       "17:30",
       "17:40",
       "17:50",
       "18:00",
       "18:10",
       "18:20",
       "18:30",
       "18:40",
       "18:50",
       "19:00",
       "19:10",
       "19:20",
       "19:30",
       "19:40",
       "19:50",
       "20:00",
       "20:10",
       "20:20",
       "20:30",
       "20:40",
       "20:50",
       "21:00",
       "21:10",
       "21:20",
       "21:30",
       "21:40",
       "21:50",
       "22:00",
       "22:10",
       "22:21",
       "22:33",
       "22:45",
       "22:57",
       "23:12",
       "23:27"
      ]
     },
     {
      "from": "Bundaran HI",
      "to": "Lebak Bulus",
      "first": "05:06",
      "last": "23:31",
      "hw": "±10 mnt",
      "n": 109,
      "times": [
       "05:06",
       "05:21",
       "05:33",
       "05:45",
       "05:57",
       "06:09",
       "06:21",
       "06:32",
       "06:43",
       "06:53",
       "07:03",
       "07:13",
       "07:23",
       "07:33",
       "07:43",
       "07:53",
       "08:03",
       "08:13",
       "08:23",
       "08:33",
       "08:43",
       "08:53",
       "09:03",
       "09:13",
       "09:23",
       "09:33",
       "09:43",
       "09:53",
       "10:03",
       "10:13",
       "10:23",
       "10:33",
       "10:43",
       "10:53",
       "11:03",
       "11:13",
       "11:23",
       "11:33",
       "11:43",
       "11:53",
       "12:03",
       "12:13",
       "12:23",
       "12:33",
       "12:43",
       "12:53",
       "13:03",
       "13:13",
       "13:23",
       "13:33",
       "13:43",
       "13:53",
       "14:03",
       "14:13",
       "14:23",
       "14:33",
       "14:43",
       "14:53",
       "15:03",
       "15:13",
       "15:23",
       "15:33",
       "15:43",
       "15:53",
       "16:03",
       "16:13",
       "16:23",
       "16:33",
       "16:43",
       "16:53",
       "17:03",
       "17:13",
       "17:23",
       "17:33",
       "17:43",
       "17:53",
       "18:03",
       "18:13",
       "18:23",
       "18:33",
       "18:43",
       "18:53",
       "19:03",
       "19:13",
       "19:23",
       "19:33",
       "19:43",
       "19:53",
       "20:03",
       "20:13",
       "20:23",
       "20:33",
       "20:43",
       "20:53",
       "21:03",
       "21:13",
       "21:23",
       "21:33",
       "21:43",
       "21:53",
       "22:03",
       "22:13",
       "22:23",
       "22:33",
       "22:44",
       "22:55",
       "23:06",
       "23:19",
       "23:31"
      ]
     }
    ]
   }
  ],
  "note": "Jam keberangkatan resmi per stasiun (termasuk jadwal hari biasa & hari libur) diambil langsung dari jakartamrt.co.id/jadwal-keberangkatan."
 },
 "mrt-TB": {
  "src": "MRT Jakarta (informasi proyek Fase 2) · 16 Nov 2026",
  "groups": [
   {
    "day": "Lin Timur–Barat",
    "lines": [
     "Belum beroperasi — masih dalam pembangunan (Fase 2)",
     "Jadwal akan tersedia saat layanan dibuka"
    ]
   }
  ],
  "srcUrl": "https://jakartamrt.co.id/"
 },
 "tj-1": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Blok M",
      "first": "05:00",
      "last": "23:54",
      "hw": "±2 mnt",
      "peak": null,
      "n": 715
     },
     {
      "to": "Kali Besar",
      "first": "05:00",
      "last": "23:54",
      "hw": "±6 mnt",
      "peak": null,
      "n": 377
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Blok M",
      "first": "05:00",
      "last": "23:54",
      "hw": "±2 mnt",
      "peak": null,
      "n": 715
     },
     {
      "to": "Kali Besar",
      "first": "05:00",
      "last": "23:54",
      "hw": "±6 mnt",
      "peak": null,
      "n": 377
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Blok M",
      "first": "05:00",
      "last": "23:54",
      "hw": "±2 mnt",
      "peak": null,
      "n": 715
     },
     {
      "to": "Kali Besar",
      "first": "05:00",
      "last": "23:54",
      "hw": "±6 mnt",
      "peak": null,
      "n": 393
     }
    ]
   }
  ]
 },
 "tj-10": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Tanjung Priok",
      "first": "05:00",
      "last": "23:57",
      "hw": "±2 mnt",
      "peak": null,
      "n": 587
     },
     {
      "to": "PGC",
      "first": "05:00",
      "last": "23:57",
      "hw": "±3 mnt",
      "peak": null,
      "n": 362
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Tanjung Priok",
      "first": "05:00",
      "last": "23:57",
      "hw": "±2 mnt",
      "peak": null,
      "n": 587
     },
     {
      "to": "PGC",
      "first": "05:00",
      "last": "23:57",
      "hw": "±3 mnt",
      "peak": null,
      "n": 362
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Tanjung Priok",
      "first": "05:00",
      "last": "23:57",
      "hw": "±2 mnt",
      "peak": null,
      "n": 587
     },
     {
      "to": "PGC",
      "first": "05:00",
      "last": "23:57",
      "hw": "±3 mnt",
      "peak": null,
      "n": 362
     }
    ]
   }
  ]
 },
 "tj-10H": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Tanjung Priok",
      "first": "05:00",
      "last": "22:00",
      "hw": "±5 mnt",
      "peak": null,
      "n": 267
     },
     {
      "to": "Bundaran Senayan",
      "first": "05:00",
      "last": "07:00",
      "hw": "±60 mnt",
      "peak": null,
      "n": 3
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Tanjung Priok",
      "first": "05:00",
      "last": "22:00",
      "hw": "±5 mnt",
      "peak": null,
      "n": 267
     },
     {
      "to": "Bundaran Senayan",
      "first": "05:00",
      "last": "07:00",
      "hw": "±60 mnt",
      "peak": null,
      "n": 3
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Tanjung Priok",
      "first": "05:00",
      "last": "22:00",
      "hw": "±5 mnt",
      "peak": null,
      "n": 267
     },
     {
      "to": "Bundaran Senayan",
      "first": "05:00",
      "last": "07:00",
      "hw": "±60 mnt",
      "peak": null,
      "n": 3
     }
    ]
   }
  ]
 },
 "tj-11": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Pulo Gebang",
      "first": "05:00",
      "last": "23:52",
      "hw": "±8 mnt",
      "peak": null,
      "n": 152
     },
     {
      "to": "Kampung Melayu",
      "first": "05:00",
      "last": "23:55",
      "hw": "±5 mnt",
      "peak": null,
      "n": 228
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Pulo Gebang",
      "first": "05:00",
      "last": "23:52",
      "hw": "±8 mnt",
      "peak": null,
      "n": 152
     },
     {
      "to": "Kampung Melayu",
      "first": "05:00",
      "last": "23:55",
      "hw": "±5 mnt",
      "peak": null,
      "n": 228
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Pulo Gebang",
      "first": "05:00",
      "last": "23:52",
      "hw": "±8 mnt",
      "peak": null,
      "n": 152
     },
     {
      "to": "Kampung Melayu",
      "first": "05:00",
      "last": "23:55",
      "hw": "±5 mnt",
      "peak": null,
      "n": 228
     }
    ]
   }
  ]
 },
 "tj-12": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Penjaringan",
      "first": "05:00",
      "last": "23:45",
      "hw": "±15 mnt",
      "peak": null,
      "n": 152
     },
     {
      "to": "Sunter Boulevard Barat",
      "first": "05:00",
      "last": "23:53",
      "hw": "±11 mnt",
      "peak": "±10 mnt",
      "n": 110
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Penjaringan",
      "first": "05:00",
      "last": "23:45",
      "hw": "±15 mnt",
      "peak": null,
      "n": 152
     },
     {
      "to": "Sunter Boulevard Barat",
      "first": "05:00",
      "last": "23:53",
      "hw": "±11 mnt",
      "peak": "±10 mnt",
      "n": 110
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Penjaringan",
      "first": "05:00",
      "last": "23:45",
      "hw": "±15 mnt",
      "peak": null,
      "n": 152
     },
     {
      "to": "Sunter Boulevard Barat",
      "first": "05:00",
      "last": "23:53",
      "hw": "±11 mnt",
      "peak": "±10 mnt",
      "n": 110
     }
    ]
   }
  ]
 },
 "tj-13": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "CBD Ciledug",
      "first": "05:00",
      "last": "23:57",
      "hw": "±3 mnt",
      "peak": null,
      "n": 355
     },
     {
      "to": "Tegal Mampang",
      "first": "05:00",
      "last": "23:54",
      "hw": "±22 mnt",
      "peak": null,
      "n": 65
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "CBD Ciledug",
      "first": "05:00",
      "last": "23:57",
      "hw": "±3 mnt",
      "peak": null,
      "n": 355
     },
     {
      "to": "Tegal Mampang",
      "first": "05:00",
      "last": "23:54",
      "hw": "±22 mnt",
      "peak": null,
      "n": 65
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "CBD Ciledug",
      "first": "05:00",
      "last": "23:57",
      "hw": "±3 mnt",
      "peak": null,
      "n": 355
     },
     {
      "to": "Tegal Mampang",
      "first": "05:00",
      "last": "23:54",
      "hw": "±22 mnt",
      "peak": null,
      "n": 65
     }
    ]
   }
  ]
 },
 "tj-13B": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Puri Beta 2",
      "first": "05:00",
      "last": "22:00",
      "hw": "±5 mnt",
      "peak": null,
      "n": 205
     },
     {
      "to": "Pancoran",
      "first": "05:00",
      "last": "21:47",
      "hw": "±13 mnt",
      "peak": null,
      "n": 79
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Puri Beta 2",
      "first": "05:00",
      "last": "22:00",
      "hw": "±5 mnt",
      "peak": null,
      "n": 205
     },
     {
      "to": "Pancoran",
      "first": "05:00",
      "last": "21:47",
      "hw": "±13 mnt",
      "peak": null,
      "n": 79
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Puri Beta 2",
      "first": "05:00",
      "last": "22:00",
      "hw": "±5 mnt",
      "peak": null,
      "n": 205
     },
     {
      "to": "Pancoran",
      "first": "05:00",
      "last": "21:47",
      "hw": "±13 mnt",
      "peak": null,
      "n": 79
     }
    ]
   }
  ]
 },
 "tj-14": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Jakarta International Stadium",
      "first": "05:00",
      "last": "23:52",
      "hw": "±8 mnt",
      "peak": null,
      "n": 209
     },
     {
      "to": "Senen TOYOTA Rangga",
      "first": "05:00",
      "last": "23:40",
      "hw": "±20 mnt",
      "peak": null,
      "n": 57
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Jakarta International Stadium",
      "first": "05:00",
      "last": "23:52",
      "hw": "±8 mnt",
      "peak": null,
      "n": 209
     },
     {
      "to": "Senen TOYOTA Rangga",
      "first": "05:00",
      "last": "23:40",
      "hw": "±20 mnt",
      "peak": null,
      "n": 57
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Jakarta International Stadium",
      "first": "05:00",
      "last": "23:52",
      "hw": "±8 mnt",
      "peak": null,
      "n": 209
     },
     {
      "to": "Senen TOYOTA Rangga",
      "first": "05:00",
      "last": "23:40",
      "hw": "±20 mnt",
      "peak": null,
      "n": 57
     }
    ]
   }
  ]
 },
 "tj-2": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Pulo Gadung",
      "first": "05:00",
      "last": "23:54",
      "hw": "±6 mnt",
      "peak": null,
      "n": 360
     },
     {
      "to": "Monumen Nasional",
      "first": "05:00",
      "last": "06:00",
      "hw": "±3 mnt",
      "peak": null,
      "n": 19
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Pulo Gadung",
      "first": "05:00",
      "last": "23:54",
      "hw": "±6 mnt",
      "peak": null,
      "n": 360
     },
     {
      "to": "Monumen Nasional",
      "first": "05:00",
      "last": "06:00",
      "hw": "±3 mnt",
      "peak": null,
      "n": 19
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Pulo Gadung",
      "first": "05:00",
      "last": "23:54",
      "hw": "±6 mnt",
      "peak": null,
      "n": 360
     },
     {
      "to": "Monumen Nasional",
      "first": "05:00",
      "last": "06:00",
      "hw": "±3 mnt",
      "peak": null,
      "n": 19
     }
    ]
   }
  ]
 },
 "tj-2A": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Pulo Gadung",
      "first": "05:00",
      "last": "22:00",
      "hw": "±8 mnt",
      "peak": null,
      "n": 218
     },
     {
      "to": "Rawa Buaya",
      "first": "05:00",
      "last": "06:30",
      "hw": "±10 mnt",
      "peak": null,
      "n": 10
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Pulo Gadung",
      "first": "05:00",
      "last": "22:00",
      "hw": "±8 mnt",
      "peak": null,
      "n": 218
     },
     {
      "to": "Rawa Buaya",
      "first": "05:00",
      "last": "06:30",
      "hw": "±10 mnt",
      "peak": null,
      "n": 10
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Pulo Gadung",
      "first": "05:00",
      "last": "22:00",
      "hw": "±8 mnt",
      "peak": null,
      "n": 218
     },
     {
      "to": "Rawa Buaya",
      "first": "05:00",
      "last": "06:30",
      "hw": "±10 mnt",
      "peak": null,
      "n": 10
     }
    ]
   }
  ]
 },
 "tj-3": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Kalideres",
      "first": "05:00",
      "last": "23:53",
      "hw": "±3 mnt",
      "peak": null,
      "n": 393
     },
     {
      "to": "Juanda",
      "first": "05:00",
      "last": "23:40",
      "hw": "±20 mnt",
      "peak": null,
      "n": 69
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Kalideres",
      "first": "05:00",
      "last": "23:53",
      "hw": "±3 mnt",
      "peak": null,
      "n": 393
     },
     {
      "to": "Juanda",
      "first": "05:00",
      "last": "23:40",
      "hw": "±20 mnt",
      "peak": null,
      "n": 69
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Kalideres",
      "first": "05:00",
      "last": "23:53",
      "hw": "±3 mnt",
      "peak": null,
      "n": 507
     },
     {
      "to": "Juanda",
      "first": "05:00",
      "last": "23:40",
      "hw": "±20 mnt",
      "peak": null,
      "n": 69
     }
    ]
   }
  ]
 },
 "tj-3F": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Kalideres",
      "first": "05:00",
      "last": "22:00",
      "hw": "±6 mnt",
      "peak": null,
      "n": 238
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Kalideres",
      "first": "05:00",
      "last": "22:00",
      "hw": "±6 mnt",
      "peak": null,
      "n": 238
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Kalideres",
      "first": "05:00",
      "last": "22:00",
      "hw": "±6 mnt",
      "peak": null,
      "n": 238
     },
     {
      "to": "Rawa Barat",
      "first": "05:00",
      "last": "22:00",
      "hw": "±41 mnt",
      "peak": null,
      "n": 26
     }
    ]
   }
  ]
 },
 "tj-3H": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Damai",
      "first": "05:00",
      "last": "22:00",
      "hw": "±15 mnt",
      "peak": "±10 mnt",
      "n": 87
     },
     {
      "to": "Kota",
      "first": "05:00",
      "last": "22:00",
      "hw": "±20 mnt",
      "peak": null,
      "n": 56
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Damai",
      "first": "05:00",
      "last": "22:00",
      "hw": "±30 mnt",
      "peak": null,
      "n": 35
     },
     {
      "to": "Kota",
      "first": "05:00",
      "last": "06:00",
      "hw": "±20 mnt",
      "peak": null,
      "n": 4
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Damai",
      "first": "05:00",
      "last": "22:00",
      "hw": "±30 mnt",
      "peak": null,
      "n": 35
     },
     {
      "to": "Kota",
      "first": "05:00",
      "last": "06:00",
      "hw": "±20 mnt",
      "peak": null,
      "n": 4
     }
    ]
   }
  ]
 },
 "tj-4": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Pulo Gadung",
      "first": "05:00",
      "last": "23:53",
      "hw": "±5 mnt",
      "peak": null,
      "n": 316
     },
     {
      "to": "Galunggung",
      "first": "05:00",
      "last": "23:52",
      "hw": "±8 mnt",
      "peak": null,
      "n": 179
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Pulo Gadung",
      "first": "05:00",
      "last": "23:53",
      "hw": "±5 mnt",
      "peak": null,
      "n": 316
     },
     {
      "to": "Galunggung",
      "first": "05:00",
      "last": "23:52",
      "hw": "±8 mnt",
      "peak": null,
      "n": 179
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Pulo Gadung",
      "first": "05:00",
      "last": "23:53",
      "hw": "±5 mnt",
      "peak": null,
      "n": 373
     },
     {
      "to": "Galunggung",
      "first": "05:00",
      "last": "23:52",
      "hw": "±5 mnt",
      "peak": null,
      "n": 236
     }
    ]
   }
  ]
 },
 "tj-4D": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Pulo Gadung",
      "first": "05:00",
      "last": "22:00",
      "hw": "±15 mnt",
      "peak": null,
      "n": 69
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Pulo Gadung",
      "first": "05:00",
      "last": "22:00",
      "hw": "±15 mnt",
      "peak": null,
      "n": 69
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Pulo Gadung",
      "first": "05:00",
      "last": "22:00",
      "hw": "±15 mnt",
      "peak": null,
      "n": 69
     }
    ]
   }
  ]
 },
 "tj-5": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Kampung Melayu",
      "first": "05:00",
      "last": "23:59",
      "hw": "±2 mnt",
      "peak": null,
      "n": 514
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Kampung Melayu",
      "first": "05:00",
      "last": "23:59",
      "hw": "±3 mnt",
      "peak": null,
      "n": 400
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Kampung Melayu",
      "first": "05:00",
      "last": "23:59",
      "hw": "±3 mnt",
      "peak": null,
      "n": 400
     }
    ]
   }
  ]
 },
 "tj-5C": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Cililitan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±3 mnt",
      "peak": null,
      "n": 587
     },
     {
      "to": "Juanda",
      "first": "05:00",
      "last": "22:00",
      "hw": "±20 mnt",
      "peak": null,
      "n": 68
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Cililitan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±3 mnt",
      "peak": null,
      "n": 587
     },
     {
      "to": "Juanda",
      "first": "05:00",
      "last": "22:00",
      "hw": "±20 mnt",
      "peak": null,
      "n": 68
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Cililitan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±3 mnt",
      "peak": null,
      "n": 587
     },
     {
      "to": "Juanda",
      "first": "05:00",
      "last": "22:00",
      "hw": "±20 mnt",
      "peak": null,
      "n": 68
     }
    ]
   }
  ]
 },
 "tj-6": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Ragunan",
      "first": "05:00",
      "last": "23:40",
      "hw": "±6 mnt",
      "peak": null,
      "n": 228
     },
     {
      "to": "Galunggung",
      "first": "05:00",
      "last": "23:57",
      "hw": "±3 mnt",
      "peak": null,
      "n": 380
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Ragunan",
      "first": "05:00",
      "last": "23:40",
      "hw": "±6 mnt",
      "peak": null,
      "n": 228
     },
     {
      "to": "Galunggung",
      "first": "05:00",
      "last": "23:57",
      "hw": "±3 mnt",
      "peak": null,
      "n": 380
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Ragunan",
      "first": "05:00",
      "last": "23:40",
      "hw": "±6 mnt",
      "peak": null,
      "n": 228
     },
     {
      "to": "Galunggung",
      "first": "05:00",
      "last": "23:57",
      "hw": "±3 mnt",
      "peak": null,
      "n": 380
     }
    ]
   }
  ]
 },
 "tj-6A": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Ragunan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±7 mnt",
      "peak": null,
      "n": 237
     },
     {
      "to": "Balai Kota",
      "first": "05:00",
      "last": "21:50",
      "hw": "±10 mnt",
      "peak": null,
      "n": 107
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Ragunan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±7 mnt",
      "peak": null,
      "n": 237
     },
     {
      "to": "Balai Kota",
      "first": "05:00",
      "last": "21:50",
      "hw": "±10 mnt",
      "peak": null,
      "n": 107
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Ragunan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±7 mnt",
      "peak": null,
      "n": 237
     },
     {
      "to": "Balai Kota",
      "first": "05:00",
      "last": "21:50",
      "hw": "±10 mnt",
      "peak": null,
      "n": 107
     }
    ]
   }
  ]
 },
 "tj-6B": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Ragunan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±7 mnt",
      "peak": null,
      "n": 236
     },
     {
      "to": "Balai Kota",
      "first": "05:00",
      "last": "21:59",
      "hw": "±9 mnt",
      "peak": null,
      "n": 111
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Ragunan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±7 mnt",
      "peak": null,
      "n": 236
     },
     {
      "to": "Balai Kota",
      "first": "05:00",
      "last": "21:59",
      "hw": "±9 mnt",
      "peak": null,
      "n": 111
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Ragunan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±7 mnt",
      "peak": null,
      "n": 236
     },
     {
      "to": "Balai Kota",
      "first": "05:00",
      "last": "21:59",
      "hw": "±9 mnt",
      "peak": null,
      "n": 111
     }
    ]
   }
  ]
 },
 "tj-6V": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Ragunan",
      "first": "05:00",
      "last": "21:52",
      "hw": "±11 mnt",
      "peak": null,
      "n": 186
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Ragunan",
      "first": "05:00",
      "last": "21:52",
      "hw": "±11 mnt",
      "peak": null,
      "n": 186
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Ragunan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±11 mnt",
      "peak": null,
      "n": 212
     },
     {
      "to": "Rawa Barat",
      "first": "05:00",
      "last": "22:00",
      "hw": "±6 mnt",
      "peak": null,
      "n": 171
     }
    ]
   }
  ]
 },
 "tj-7": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Kampung Rambutan",
      "first": "05:00",
      "last": "23:58",
      "hw": "±2 mnt",
      "peak": null,
      "n": 657
     },
     {
      "to": "Kampung Melayu",
      "first": "05:00",
      "last": "23:53",
      "hw": "±7 mnt",
      "peak": null,
      "n": 171
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Kampung Melayu",
      "first": "05:00",
      "last": "23:58",
      "hw": "±3 mnt",
      "peak": null,
      "n": 399
     },
     {
      "to": "Kampung Melayu",
      "first": "05:00",
      "last": "23:53",
      "hw": "±7 mnt",
      "peak": null,
      "n": 171
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Kampung Melayu",
      "first": "05:00",
      "last": "23:58",
      "hw": "±3 mnt",
      "peak": null,
      "n": 399
     },
     {
      "to": "Kampung Melayu",
      "first": "05:00",
      "last": "23:53",
      "hw": "±7 mnt",
      "peak": null,
      "n": 171
     }
    ]
   }
  ]
 },
 "tj-7F": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Kampung Rambutan",
      "first": "05:00",
      "last": "20:20",
      "hw": "±20 mnt",
      "peak": "±10 mnt",
      "n": 60
     },
     {
      "to": "Juanda",
      "first": "05:00",
      "last": "06:00",
      "hw": "±10 mnt",
      "peak": null,
      "n": 7
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Kampung Rambutan",
      "first": "05:00",
      "last": "20:20",
      "hw": "±20 mnt",
      "peak": "±10 mnt",
      "n": 60
     },
     {
      "to": "Juanda",
      "first": "05:00",
      "last": "06:00",
      "hw": "±10 mnt",
      "peak": null,
      "n": 7
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Kampung Rambutan",
      "first": "05:00",
      "last": "20:20",
      "hw": "±20 mnt",
      "peak": "±10 mnt",
      "n": 60
     },
     {
      "to": "Juanda",
      "first": "05:00",
      "last": "06:00",
      "hw": "±10 mnt",
      "peak": null,
      "n": 7
     }
    ]
   }
  ]
 },
 "tj-8": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Lebak Bulus",
      "first": "05:00",
      "last": "23:56",
      "hw": "±4 mnt",
      "peak": null,
      "n": 469
     },
     {
      "to": "Pasar Baru",
      "first": "05:00",
      "last": "23:54",
      "hw": "±6 mnt",
      "peak": null,
      "n": 241
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Lebak Bulus",
      "first": "05:00",
      "last": "23:56",
      "hw": "±4 mnt",
      "peak": null,
      "n": 469
     },
     {
      "to": "Pasar Baru",
      "first": "05:00",
      "last": "23:54",
      "hw": "±6 mnt",
      "peak": null,
      "n": 241
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Lebak Bulus",
      "first": "05:00",
      "last": "23:57",
      "hw": "±2 mnt",
      "peak": null,
      "n": 601
     },
     {
      "to": "Pasar Baru",
      "first": "05:00",
      "last": "23:59",
      "hw": "±2 mnt",
      "peak": null,
      "n": 446
     }
    ]
   }
  ]
 },
 "tj-9": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Pinang Ranti",
      "first": "05:00",
      "last": "23:56",
      "hw": "±2 mnt",
      "peak": null,
      "n": 756
     },
     {
      "to": "Pluit",
      "first": "05:00",
      "last": "23:53",
      "hw": "±3 mnt",
      "peak": null,
      "n": 342
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Pinang Ranti",
      "first": "05:00",
      "last": "23:56",
      "hw": "±2 mnt",
      "peak": null,
      "n": 704
     },
     {
      "to": "Pluit",
      "first": "05:00",
      "last": "23:53",
      "hw": "±3 mnt",
      "peak": null,
      "n": 342
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Pinang Ranti",
      "first": "05:00",
      "last": "23:56",
      "hw": "±2 mnt",
      "peak": null,
      "n": 704
     },
     {
      "to": "Pluit",
      "first": "05:00",
      "last": "23:53",
      "hw": "±3 mnt",
      "peak": null,
      "n": 342
     }
    ]
   }
  ]
 },
 "tj-9A": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Cililitan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±5 mnt",
      "peak": null,
      "n": 257
     },
     {
      "to": "Grogol Reformasi",
      "first": "05:00",
      "last": "21:55",
      "hw": "±5 mnt",
      "peak": null,
      "n": 221
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Cililitan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±5 mnt",
      "peak": null,
      "n": 257
     },
     {
      "to": "Grogol Reformasi",
      "first": "05:00",
      "last": "21:55",
      "hw": "±5 mnt",
      "peak": null,
      "n": 221
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Cililitan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±5 mnt",
      "peak": null,
      "n": 257
     },
     {
      "to": "Grogol Reformasi",
      "first": "05:00",
      "last": "21:55",
      "hw": "±5 mnt",
      "peak": null,
      "n": 221
     }
    ]
   }
  ]
 },
 "tj-9C": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Pinang Ranti",
      "first": "05:00",
      "last": "21:54",
      "hw": "±6 mnt",
      "peak": null,
      "n": 179
     },
     {
      "to": "Bundaran Senayan",
      "first": "05:00",
      "last": "21:59",
      "hw": "±54 mnt",
      "peak": null,
      "n": 20
     }
    ]
   },
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Pinang Ranti",
      "first": "05:00",
      "last": "21:54",
      "hw": "±6 mnt",
      "peak": null,
      "n": 179
     },
     {
      "to": "Bundaran Senayan",
      "first": "05:00",
      "last": "21:59",
      "hw": "±54 mnt",
      "peak": null,
      "n": 20
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Pinang Ranti",
      "first": "05:00",
      "last": "21:54",
      "hw": "±6 mnt",
      "peak": null,
      "n": 179
     },
     {
      "to": "Rawa Barat",
      "first": "05:00",
      "last": "22:00",
      "hw": "±6 mnt",
      "peak": null,
      "n": 191
     }
    ]
   }
  ]
 },
 "tj-9N": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sabtu",
    "dirs": [
     {
      "to": "Pinang Ranti",
      "first": "05:00",
      "last": "22:00",
      "hw": "±17 mnt",
      "peak": null,
      "n": 61
     }
    ]
   },
   {
    "day": "Minggu",
    "dirs": [
     {
      "to": "Pinang Ranti",
      "first": "05:00",
      "last": "22:00",
      "hw": "±17 mnt",
      "peak": null,
      "n": 61
     }
    ]
   }
  ]
 },
 "tj-L13E": {
  "src": "GTFS resmi TransJakarta (CC BY 4.0) · diunduh 16 Nov 2026",
  "srcUrl": "https://gtfs.transjakarta.co.id/files/file_gtfs.zip",
  "groups": [
   {
    "day": "Sen–Jum",
    "dirs": [
     {
      "to": "Puri Beta 2",
      "first": "05:00",
      "last": "22:00",
      "hw": "±2 mnt",
      "peak": null,
      "n": 447
     },
     {
      "to": "Flyover Kuningan",
      "first": "05:00",
      "last": "22:00",
      "hw": "±3 mnt",
      "peak": null,
      "n": 392
     }
    ]
   }
  ]
 }
};
