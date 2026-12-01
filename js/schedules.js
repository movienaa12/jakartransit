// Dihasilkan build_schedules.py — jadwal rencana (bukan realtime).
window.TRANSIT_SCHEDULES = {
 "_meta": {
  "generated": "2026-11-17",
  "disclaimer": "Jadwal rencana, bukan realtime. Dapat berubah sewaktu-waktu.",
  "sources": {
   "tj": "GTFS resmi PT Transportasi Jakarta (CC BY 4.0)",
   "krl": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (via 168railway.com)",
   "mrt_lrt": "Kanal resmi operator (dikumpulkan manual)"
  },
  "notes": [
   "86 perjalanan TransJakarta dengan frequencies ber-window penuh 00:00–23:59:59 dinormalkan mulai pukul 05:00 (jam mulai dominan pada feed & template keberangkatan pertama)."
  ]
 },
 "krl-A": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (berlaku 1 Des 2026) · via 168railway.com · diunduh 17 Nov 2026",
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
      "n": 35
     },
     {
      "from": "Bandara Soekarno Hatta",
      "to": "Duri",
      "first": "05:57",
      "last": "22:57",
      "hw": "±30 mnt",
      "peak": null,
      "n": 35
     },
     {
      "from": "Manggarai",
      "to": "Duri",
      "first": "05:00",
      "last": "22:00",
      "hw": "±30 mnt",
      "peak": null,
      "n": 32
     },
     {
      "from": "Duri",
      "to": "Manggarai",
      "first": "06:28",
      "last": "23:28",
      "hw": "±30 mnt",
      "peak": null,
      "n": 32
     },
     {
      "from": "Bogor",
      "to": "Duri",
      "first": "04:52",
      "last": "20:00",
      "hw": null,
      "peak": null,
      "n": 3
     },
     {
      "from": "Duri",
      "to": "Bogor",
      "first": "07:28",
      "last": "20:28",
      "hw": null,
      "peak": null,
      "n": 3
     }
    ]
   }
  ],
  "note": "Jadwal & tarif resmi: airport-train.kci.id."
 },
 "krl-B": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (berlaku 1 Des 2026) · via 168railway.com · diunduh 17 Nov 2026",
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
      "n": 126
     },
     {
      "from": "Bogor",
      "to": "Jakarta Kota",
      "first": "04:00",
      "last": "23:13",
      "hw": "±9 mnt",
      "peak": "±6 mnt",
      "n": 124
     },
     {
      "from": "Manggarai",
      "to": "Bogor",
      "first": "05:15",
      "last": "20:39",
      "hw": "±36 mnt",
      "peak": null,
      "n": 23
     },
     {
      "from": "Bogor",
      "to": "Manggarai",
      "first": "04:25",
      "last": "19:27",
      "hw": "±37 mnt",
      "peak": null,
      "n": 21
     },
     {
      "from": "Nambo",
      "to": "Jakarta Kota",
      "first": "04:55",
      "last": "21:53",
      "hw": "±62 mnt",
      "peak": "±56 mnt",
      "n": 17
     },
     {
      "from": "Bogor",
      "to": "Depok",
      "first": "19:08",
      "last": "23:18",
      "hw": "±14 mnt",
      "peak": null,
      "n": 16
     },
     {
      "from": "Jakarta Kota",
      "to": "Nambo",
      "first": "05:28",
      "last": "21:15",
      "hw": "±64 mnt",
      "peak": null,
      "n": 16
     },
     {
      "from": "Depok",
      "to": "Bogor",
      "first": "04:05",
      "last": "03:52+1",
      "hw": "±10 mnt",
      "peak": null,
      "n": 13
     },
     {
      "from": "Depok",
      "to": "Jakarta Kota",
      "first": "04:05",
      "last": "17:50",
      "hw": "±26 mnt",
      "peak": null,
      "n": 12
     },
     {
      "from": "Jakarta Kota",
      "to": "Depok",
      "first": "07:38",
      "last": "23:27",
      "hw": "±20 mnt",
      "peak": null,
      "n": 12
     },
     {
      "from": "Bojonggede",
      "to": "Jakarta Kota",
      "first": "05:34",
      "last": "06:01",
      "hw": "±27 mnt",
      "peak": null,
      "n": 2
     },
     {
      "from": "Depok",
      "to": "Nambo",
      "first": "04:10",
      "last": "05:18",
      "hw": "±68 mnt",
      "peak": null,
      "n": 2
     },
     {
      "from": "Depok",
      "to": "Manggarai",
      "first": "15:39",
      "last": "15:39",
      "hw": null,
      "peak": null,
      "n": 1
     },
     {
      "from": "Nambo",
      "to": "Depok",
      "first": "22:50",
      "last": "22:50",
      "hw": null,
      "peak": null,
      "n": 1
     }
    ]
   }
  ]
 },
 "krl-C": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (berlaku 1 Des 2026) · via 168railway.com · diunduh 17 Nov 2026",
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
      "n": 55
     },
     {
      "from": "Bekasi",
      "to": "Kampung Bandan",
      "first": "05:01",
      "last": "22:10",
      "hw": "±18 mnt",
      "peak": null,
      "n": 53
     },
     {
      "from": "Bekasi",
      "to": "Angke",
      "first": "04:25",
      "last": "22:41",
      "hw": "±21 mnt",
      "peak": null,
      "n": 41
     },
     {
      "from": "Angke",
      "to": "Bekasi",
      "first": "05:17",
      "last": "22:43",
      "hw": "±23 mnt",
      "peak": null,
      "n": 37
     },
     {
      "from": "Cikarang",
      "to": "Kampung Bandan",
      "first": "04:10",
      "last": "21:54",
      "hw": "±28 mnt",
      "peak": "±26 mnt",
      "n": 37
     },
     {
      "from": "Kampung Bandan",
      "to": "Cikarang",
      "first": "05:35",
      "last": "23:23",
      "hw": "±29 mnt",
      "peak": "±20 mnt",
      "n": 36
     },
     {
      "from": "Angke",
      "to": "Manggarai",
      "first": "05:45",
      "last": "19:48",
      "hw": "±42 mnt",
      "peak": "±33 mnt",
      "n": 21
     },
     {
      "from": "Angke",
      "to": "Cikarang",
      "first": "05:36",
      "last": "23:55",
      "hw": "±47 mnt",
      "peak": null,
      "n": 18
     },
     {
      "from": "Manggarai",
      "to": "Angke",
      "first": "04:37",
      "last": "19:42",
      "hw": "±43 mnt",
      "peak": "±19 mnt",
      "n": 18
     },
     {
      "from": "Cikarang",
      "to": "Angke",
      "first": "04:16",
      "last": "21:00",
      "hw": "±49 mnt",
      "peak": null,
      "n": 17
     },
     {
      "from": "Manggarai",
      "to": "Kampung Bandan",
      "first": "04:15",
      "last": "18:46",
      "hw": "±40 mnt",
      "peak": "±38 mnt",
      "n": 16
     },
     {
      "from": "Kampung Bandan",
      "to": "Manggarai",
      "first": "06:08",
      "last": "22:48",
      "hw": "±51 mnt",
      "peak": "±25 mnt",
      "n": 16
     },
     {
      "from": "Manggarai",
      "to": "Bekasi",
      "first": "04:19",
      "last": "05:09",
      "hw": "±12 mnt",
      "peak": null,
      "n": 5
     },
     {
      "from": "Manggarai",
      "to": "Cikarang",
      "first": "04:10",
      "last": "05:02",
      "hw": "±26 mnt",
      "peak": null,
      "n": 3
     },
     {
      "from": "Bekasi",
      "to": "Manggarai",
      "first": "21:49",
      "last": "23:13",
      "hw": "±42 mnt",
      "peak": null,
      "n": 3
     },
     {
      "from": "Cikarang",
      "to": "Manggarai",
      "first": "22:42",
      "last": "23:54",
      "hw": "±36 mnt",
      "peak": null,
      "n": 3
     },
     {
      "from": "Cikarang",
      "to": "Jakarta Kota",
      "first": "20:43",
      "last": "23:20",
      "hw": null,
      "peak": null,
      "n": 3
     },
     {
      "from": "Jakarta Kota",
      "to": "Cikarang",
      "first": "04:20",
      "last": "05:20",
      "hw": "±60 mnt",
      "peak": null,
      "n": 2
     },
     {
      "from": "Bekasi",
      "to": "Cikarang",
      "first": "04:22",
      "last": "04:22",
      "hw": null,
      "peak": null,
      "n": 1
     },
     {
      "from": "Manggarai",
      "to": "Tambun",
      "first": "05:22",
      "last": "05:22",
      "hw": null,
      "peak": null,
      "n": 1
     },
     {
      "from": "Jakarta Kota",
      "to": "Bekasi",
      "first": "04:55",
      "last": "04:55",
      "hw": null,
      "peak": null,
      "n": 1
     },
     {
      "from": "Tambun",
      "to": "Kampung Bandan",
      "first": "06:15",
      "last": "06:15",
      "hw": null,
      "peak": null,
      "n": 1
     }
    ]
   }
  ]
 },
 "krl-LJ": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (berlaku 1 Des 2026) · via 168railway.com · diunduh 17 Nov 2026",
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
      "n": 2
     },
     {
      "from": "Cikarang",
      "to": "Cikampek",
      "first": "15:34",
      "last": "21:05",
      "hw": null,
      "peak": null,
      "n": 2
     }
    ]
   }
  ]
 },
 "krl-LM": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (berlaku 1 Des 2026) · via 168railway.com · diunduh 17 Nov 2026",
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
      "n": 7
     },
     {
      "from": "Rangkasbitung",
      "to": "Merak",
      "first": "05:40",
      "last": "21:15",
      "hw": null,
      "peak": null,
      "n": 7
     }
    ]
   }
  ]
 },
 "krl-LW": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (berlaku 1 Des 2026) · via 168railway.com · diunduh 17 Nov 2026",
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
      "n": 5
     },
     {
      "from": "Cikarang",
      "to": "Purwakarta",
      "first": "06:14",
      "last": "18:50",
      "hw": null,
      "peak": null,
      "n": 5
     }
    ]
   }
  ]
 },
 "krl-R": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (berlaku 1 Des 2026) · via 168railway.com · diunduh 17 Nov 2026",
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
      "n": 55
     },
     {
      "from": "Rangkasbitung",
      "to": "Tanah Abang",
      "first": "04:14",
      "last": "03:55+1",
      "hw": "±20 mnt",
      "peak": null,
      "n": 52
     },
     {
      "from": "Tanah Abang",
      "to": "Parung Panjang",
      "first": "06:40",
      "last": "23:56",
      "hw": "±40 mnt",
      "peak": null,
      "n": 27
     },
     {
      "from": "Parung Panjang",
      "to": "Tanah Abang",
      "first": "04:18",
      "last": "03:45+1",
      "hw": "±37 mnt",
      "peak": null,
      "n": 26
     },
     {
      "from": "Tigaraksa",
      "to": "Tanah Abang",
      "first": "04:53",
      "last": "21:38",
      "hw": "±44 mnt",
      "peak": "±40 mnt",
      "n": 14
     },
     {
      "from": "Tanah Abang",
      "to": "Tigaraksa",
      "first": "05:34",
      "last": "19:59",
      "hw": "±40 mnt",
      "peak": null,
      "n": 13
     },
     {
      "from": "Serpong",
      "to": "Tanah Abang",
      "first": "04:21",
      "last": "15:41",
      "hw": "±59 mnt",
      "peak": null,
      "n": 5
     },
     {
      "from": "Rangkasbitung",
      "to": "Serpong",
      "first": "22:10",
      "last": "23:01",
      "hw": "±26 mnt",
      "peak": null,
      "n": 3
     },
     {
      "from": "Serpong",
      "to": "Rangkasbitung",
      "first": "04:57",
      "last": "03:55+1",
      "hw": null,
      "peak": null,
      "n": 2
     },
     {
      "from": "Tanah Abang",
      "to": "Serpong",
      "first": "06:20",
      "last": "21:56",
      "hw": null,
      "peak": null,
      "n": 2
     },
     {
      "from": "Rangkasbitung",
      "to": "Parung Panjang",
      "first": "22:36",
      "last": "23:32",
      "hw": "±56 mnt",
      "peak": null,
      "n": 2
     },
     {
      "from": "Parung Panjang",
      "to": "Rangkasbitung",
      "first": "04:35",
      "last": "04:35",
      "hw": null,
      "peak": null,
      "n": 1
     },
     {
      "from": "Parung Panjang",
      "to": "Tigaraksa",
      "first": "05:24",
      "last": "05:24",
      "hw": null,
      "peak": null,
      "n": 1
     },
     {
      "from": "Parung Panjang",
      "to": "Serpong",
      "first": "09:46",
      "last": "09:46",
      "hw": null,
      "peak": null,
      "n": 1
     },
     {
      "from": "Tigaraksa",
      "to": "Serpong",
      "first": "21:18",
      "last": "21:18",
      "hw": null,
      "peak": null,
      "n": 1
     },
     {
      "from": "Manggarai",
      "to": "Angke",
      "first": "14:04",
      "last": "14:04",
      "hw": null,
      "peak": null,
      "n": 1
     }
    ]
   }
  ]
 },
 "krl-T": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (berlaku 1 Des 2026) · via 168railway.com · diunduh 17 Nov 2026",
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
      "n": 61
     },
     {
      "from": "Duri",
      "to": "Tangerang",
      "first": "05:10",
      "last": "23:50",
      "hw": "±16 mnt",
      "peak": "±14 mnt",
      "n": 61
     },
     {
      "from": "Manggarai",
      "to": "Duri",
      "first": "23:20",
      "last": "23:20",
      "hw": null,
      "peak": null,
      "n": 1
     },
     {
      "from": "Duri",
      "to": "Manggarai",
      "first": "21:41",
      "last": "21:41",
      "hw": null,
      "peak": null,
      "n": 1
     }
    ]
   }
  ]
 },
 "krl-TP": {
  "src": "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (berlaku 1 Des 2026) · via 168railway.com · diunduh 17 Nov 2026",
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
      "n": 32
     },
     {
      "from": "Tanjung Priok",
      "to": "Jakarta Kota",
      "first": "05:30",
      "last": "21:00",
      "hw": "±30 mnt",
      "peak": null,
      "n": 32
     }
    ]
   }
  ]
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
      "n": 107
     },
     {
      "from": "Dukuh Atas BNI",
      "to": "Jati Mulya",
      "first": "06:05",
      "last": "22:56",
      "hw": "±9 mnt",
      "peak": "±8 mnt",
      "n": 107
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
      "n": 69
     },
     {
      "from": "Dukuh Atas BNI",
      "to": "Jati Mulya",
      "first": "06:21",
      "last": "22:31",
      "hw": "±13 mnt",
      "peak": null,
      "n": 67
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
      "n": 109
     },
     {
      "from": "Dukuh Atas BNI",
      "to": "Harjamukti",
      "first": "06:09",
      "last": "23:02",
      "hw": "±9 mnt",
      "peak": "±8 mnt",
      "n": 107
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
      "n": 67
     },
     {
      "from": "Dukuh Atas BNI",
      "to": "Harjamukti",
      "first": "06:28",
      "last": "22:39",
      "hw": "±13 mnt",
      "peak": null,
      "n": 67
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
      "n": 86
     },
     {
      "from": "Manggarai",
      "to": "Kelapa Gading",
      "first": "05:31",
      "last": "22:43",
      "hw": "±12 mnt",
      "peak": null,
      "n": 87
     }
    ]
   }
  ],
  "note": "Jadwal resmi dari lrtjakarta.co.id/schedule (headway tetap 12 mnt, waktu tempuh Kelapa Gading – Manggarai 27 mnt)."
 },
 "mrt-M": {
  "src": "MRT Jakarta (kantor berita & kanal resmi @mrtjakarta) · 16 Nov 2026",
  "groups": [
   {
    "day": "Hari biasa (Sen–Jum)",
    "lines": [
     "05:00 – 24:00 WIB",
     "Jam sibuk (07–09 & 17–19) ±5 mnt",
     "Di luar jam sibuk ±10 mnt"
    ]
   },
   {
    "day": "Akhir pekan / hari libur",
    "lines": [
     "05:00 – 24:00 WIB",
     "Seluruh hari ±10 mnt"
    ]
   }
  ]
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
  ]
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
