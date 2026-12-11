// Utilitas data transit, pencarian, papan jadwal (Gapeka 2026 / GTFS TJ / KCI / MRT-LRT),
// dan perencana rute Dari -> Tujuan (Dijkstra lintas moda + jalan kaki transfer).

// Fokus rail-based + Kalayang Bandara Soetta + TransJakarta (BRT Utama, Lintas Koridor, Non-BRT, Mikrotrans) + TransJabodetabek + Royaltrans; BSD Link ("bsd") disembunyikan untuk dikembangkan nanti.
export const MODE_ORDER = [
  "mrt",
  "krl",
  "lrt-jabodebek",
  "lrt-jakarta",
  "kalayang",
  "tj",
  "tj-lintas",
  "nonbrt",
  "mikrotrans",
  "tjb",
  "royaltrans",
];

export function isBusMode(mode) {
  return (
    mode === "tj" ||
    mode === "tj-lintas" ||
    mode === "nonbrt" ||
    mode === "mikrotrans" ||
    mode === "tjb" ||
    mode === "royaltrans" ||
    mode === "bsd"
  );
}

export function isPlangMode(mode) {
  return mode === "nonbrt" || mode === "mikrotrans";
}

// Ikon transportasi umum mengacu pada Material Icons Google Maps (viewBox 0 0 24 24)
export const MODE_ICON_PATH = {
  // directions_transit (ikon umum transportasi publik Google Maps)
  all: "M12 2c-4 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm3.5-6H6V6h5v5zm5.5 6c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6h-5V6h5v5z",
  // directions_subway (MRT / Metro)
  mrt: "M12 2c-4 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm3.5-7H6V6h5v4zm5.5 7c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-7h-5V6h5v4z",
  // directions_railway (KRL Commuter Line)
  krl: "M4 15.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V5c0-3.5-3.58-4-8-4s-8 .5-8 4v10.5zm8 1.5c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm6-7H6V5h12v5z",
  // tram (LRT Jabodebek & LRT Jakarta)
  lrt: "M19 16.94V8.5c0-2.79-2.61-3.4-6.01-3.49l.76-1.51H17V2H7v1.5h4.75l-.76 1.52C7.86 5.11 5 5.73 5 8.5v8.44c0 1.45 1.19 2.66 2.59 2.97L6 21.5v.5h2.23l2-2H14l2 2h2v-.5L16.5 20h-.08c1.69 0 2.58-1.37 2.58-3.06zm-7 1.56c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm5-4.5H7V9h10v5z",
  // Kalayang (Skytrain / APM Bandara Soekarno-Hatta)
  kalayang: "M12 2c-4 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM18 11H6V6h12v5z",
  // directions_bus (TransJakarta, Lintas Koridor, Non-BRT, Mikrotrans, TransJabodetabek, Royaltrans & BSD Link)
  tj: "M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z",
  "tj-lintas": "M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z",
  nonbrt: "M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z",
  mikrotrans: "M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z",
  tjb: "M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z",
  royaltrans: "M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z",
  bsd: "M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z",
};

export function getModeIconPath(mode) {
  if (mode === "lrt-jabodebek" || mode === "lrt-jakarta") return MODE_ICON_PATH.lrt;
  return MODE_ICON_PATH[mode] || MODE_ICON_PATH.all;
}

export const MODE_META = {
  mrt: {
    label: "MRT Jakarta",
    short: "MRT",
    kind: "rail",
    varName: "--chart-1",
    bgClass: "bg-chart-1",
    textClass: "text-chart-1",
    borderClass: "border-chart-1",
  },
  "lrt-jabodebek": {
    label: "LRT Jabodebek",
    short: "LRT Jabodebek",
    kind: "rail",
    varName: "--line-lrt-cb",
    bgClass: "bg-line-lrt-cb",
    textClass: "text-line-lrt-cb",
    borderClass: "border-line-lrt-cb",
  },
  "lrt-jakarta": {
    label: "LRT Jakarta",
    short: "LRT Jakarta",
    kind: "rail",
    varName: "--line-lrt-s",
    bgClass: "bg-line-lrt-s",
    textClass: "text-line-lrt-s",
    borderClass: "border-line-lrt-s",
  },
  lrt: {
    label: "LRT",
    short: "LRT",
    kind: "rail",
    varName: "--chart-2",
    bgClass: "bg-chart-2",
    textClass: "text-chart-2",
    borderClass: "border-chart-2",
  },
  krl: {
    label: "Commuter Line",
    short: "Commuter",
    kind: "rail",
    varName: "--chart-3",
    bgClass: "bg-chart-3",
    textClass: "text-chart-3",
    borderClass: "border-chart-3",
  },
  kalayang: {
    label: "Kalayang Bandara",
    short: "Kalayang",
    kind: "rail",
    varName: "--line-kalayang",
    bgClass: "bg-line-kalayang",
    textClass: "text-line-kalayang",
    borderClass: "border-line-kalayang",
  },
  bsd: {
    label: "BSD Link",
    short: "BSD Link",
    kind: "halte",
    varName: "--chart-4",
    bgClass: "bg-chart-4",
    textClass: "text-chart-4",
    borderClass: "border-chart-4",
  },
  tj: {
    label: "TransJakarta",
    short: "BRT",
    kind: "halte",
    varName: "--chart-4",
    bgClass: "bg-chart-4",
    textClass: "text-chart-4",
    borderClass: "border-chart-4",
  },
  "tj-lintas": {
    label: "BRT Lintas Koridor",
    short: "Lintas Koridor",
    kind: "halte",
    varName: "--line-tj-2",
    bgClass: "bg-line-tj-2",
    textClass: "text-line-tj-2",
    borderClass: "border-line-tj-2",
  },
  nonbrt: {
    label: "Non-BRT Reguler",
    short: "Non-BRT",
    kind: "halte",
    varName: "--line-nonbrt",
    bgClass: "bg-line-nonbrt",
    textClass: "text-line-nonbrt",
    borderClass: "border-line-nonbrt",
  },
  mikrotrans: {
    label: "Mikrotrans",
    short: "Mikrotrans",
    kind: "halte",
    varName: "--line-mikrotrans",
    bgClass: "bg-line-mikrotrans",
    textClass: "text-line-mikrotrans",
    borderClass: "border-line-mikrotrans",
  },
  tjb: {
    label: "TransJabodetabek",
    short: "TransJabodetabek",
    kind: "halte",
    varName: "--line-tjb-s11",
    bgClass: "bg-line-tjb-s11",
    textClass: "text-line-tjb-s11",
    borderClass: "border-line-tjb-s11",
  },
  royaltrans: {
    label: "Royaltrans",
    short: "Royaltrans",
    kind: "halte",
    varName: "--line-rt-brand",
    bgClass: "bg-line-rt-brand",
    textClass: "text-line-rt-brand",
    borderClass: "border-line-rt-brand",
  },
};

export const BSD_LINE_META = {
  "bsd-AS": {
    code: "AS",
    mode: "bsd",
    operator: "BSD Link",
    name: "BSD Link Intermoda – Halte 1.3 (Sektor 1.3)",
    routeLabel: "Intermoda – The Breeze – Eka Hospital – Halte 1.3 (via The Avani)",
    colorName: "Biru Tua",
    shape: "square",
    varName: "--line-bsd-as",
    bgClass: "bg-line-bsd-as",
    textClass: "text-line-bsd-as",
    borderClass: "border-line-bsd-as",
    order: 1,
  },
  "bsd-GS": {
    code: "GS",
    mode: "bsd",
    operator: "BSD Link",
    name: "BSD Link Greenwich Park – Sektor 1.3",
    routeLabel: "Greenwich Park – De Park – Foresta – The Breeze – Sektor 1.3",
    colorName: "Hijau",
    shape: "square",
    varName: "--line-bsd-gs",
    bgClass: "bg-line-bsd-gs",
    textClass: "text-line-bsd-gs",
    borderClass: "border-line-bsd-gs",
    order: 2,
  },
  "bsd-D1": {
    code: "D1",
    mode: "bsd",
    operator: "BSD Link",
    name: "BSD Link Intermoda – De Park (Rute 1)",
    routeLabel: "Intermoda – Q-Big – Greenwich – De Park – The Breeze – Digital Hub – Intermoda",
    colorName: "Merah",
    shape: "square",
    varName: "--line-bsd-d1",
    bgClass: "bg-line-bsd-d1",
    textClass: "text-line-bsd-d1",
    borderClass: "border-line-bsd-d1",
    order: 3,
  },
  "bsd-D2": {
    code: "D2",
    mode: "bsd",
    operator: "BSD Link",
    name: "BSD Link Intermoda – De Park (Rute 2)",
    routeLabel: "Intermoda – De Park – Greenwich – Q-Big – BCA – FBL – ICE BSD – Intermoda",
    colorName: "Pink",
    shape: "square",
    varName: "--line-bsd-d2",
    bgClass: "bg-line-bsd-d2",
    textClass: "text-line-bsd-d2",
    borderClass: "border-line-bsd-d2",
    order: 4,
  },
  "bsd-BA": {
    code: "BA",
    mode: "bsd",
    operator: "BSD Link",
    name: "BSD Link The Breeze – AEON – ICE",
    routeLabel: "The Breeze – AEON Mall BSD – ICE BSD – Navapark 1 – Green Cove",
    colorName: "Ungu",
    shape: "square",
    varName: "--line-bsd-ba",
    bgClass: "bg-line-bsd-ba",
    textClass: "text-line-bsd-ba",
    borderClass: "border-line-bsd-ba",
    order: 5,
  },
  "bsd-TB": {
    code: "EV",
    mode: "bsd",
    operator: "BSD Link (Electric Bus)",
    name: "BSD Link Electric Bus: Intermoda – ICE – The Breeze – AEON Mall",
    routeLabel: "Intermoda – ICE BSD – Q-Big – The Breeze – Digital Hub – AEON Mall – Intermoda",
    colorName: "Kuning",
    shape: "square",
    varName: "--line-bsd-tb",
    bgClass: "bg-line-bsd-tb",
    textClass: "text-line-bsd-tb",
    borderClass: "border-line-bsd-tb",
    order: 6,
  },
  "bsd-E1": {
    code: "E1",
    mode: "bsd",
    operator: "BSD Link",
    name: "BSD Link Intermoda – Eastvara – Vanya Park (Rute 1)",
    routeLabel: "Intermoda – ICE BSD – The Mozia – Eastvara – Vanya Park – Q-Big – Intermoda",
    colorName: "Teal",
    shape: "square",
    varName: "--line-bsd-e1",
    bgClass: "bg-line-bsd-e1",
    textClass: "text-line-bsd-e1",
    borderClass: "border-line-bsd-e1",
    order: 7,
  },
  "bsd-E2": {
    code: "E2",
    mode: "bsd",
    operator: "BSD Link",
    name: "BSD Link Intermoda – Eastvara – Vanya Park (Rute 2)",
    routeLabel: "Intermoda – The Mozia – Tabebuya – West Park – Eastvara – Tanakayu – ICE BSD – Intermoda",
    colorName: "Oranye",
    shape: "square",
    varName: "--line-bsd-e2",
    bgClass: "bg-line-bsd-e2",
    textClass: "text-line-bsd-e2",
    borderClass: "border-line-bsd-e2",
    order: 8,
  },
};

export const KALAYANG_LINE_META = {
  "kalayang-CGK": {
    code: "KL",
    mode: "kalayang",
    operator: "InJourney Airports",
    name: "Kalayang Bandara Soekarno-Hatta",
    routeLabel: "Terminal 1 – Stasiun KA Bandara – Terminal 2 – Terminal 3",
    colorName: "Biru Langit",
    shape: "circle",
    varName: "--line-kalayang",
    bgClass: "bg-line-kalayang",
    textClass: "text-line-kalayang",
    borderClass: "border-line-kalayang",
    order: 1,
  },
};

export const LRT_LINE_META = {
  "lrt-BK": {
    code: "BK",
    mode: "lrt-jabodebek",
    operator: "LRT Jabodebek",
    name: "LRT Jabodebek Lin Bekasi",
    routeLabel: "Dukuh Atas BNI – Jati Mulya",
    colorName: "Hijau",
    shape: "circle",
    varName: "--line-lrt-bk",
    bgClass: "bg-line-lrt-bk",
    textClass: "text-line-lrt-bk",
    borderClass: "border-line-lrt-bk",
    order: 1,
  },
  "lrt-CB": {
    code: "CB",
    mode: "lrt-jabodebek",
    operator: "LRT Jabodebek",
    name: "LRT Jabodebek Lin Cibubur",
    routeLabel: "Dukuh Atas BNI – Harjamukti",
    colorName: "Biru",
    shape: "circle",
    varName: "--line-lrt-cb",
    bgClass: "bg-line-lrt-cb",
    textClass: "text-line-lrt-cb",
    borderClass: "border-line-lrt-cb",
    order: 2,
  },
  "lrt-S": {
    code: "S",
    mode: "lrt-jakarta",
    operator: "LRT Jakarta",
    name: "LRT Jakarta Lin Selatan",
    routeLabel: "Pegangsaan Dua (Kelapa Gading) – Manggarai",
    colorName: "Oranye",
    shape: "circle",
    varName: "--line-lrt-s",
    bgClass: "bg-line-lrt-s",
    textClass: "text-line-lrt-s",
    borderClass: "border-line-lrt-s",
    order: 3,
  },
};

export function isStationOperational(station) {
  return station?.operational !== false;
}

// Lin MRT yang sudah beroperasi (hanya Lin Utara–Selatan; Lin Timur–Barat belum beroperasi).
const ACTIVE_MRT_LINES = new Set(["mrt-M"]);

// 14 Koridor Utama BRT TransJakarta (lintas koridor seperti 2A/3F/10H disembunyikan agar peta tetap bersih).
// Kelas Tailwind ditulis literal agar terbaca static scanner Tailwind v4.
const TJ_COLOR_CLASSES = {
  1: { bgClass: "bg-line-tj-1", textClass: "text-line-tj-1", borderClass: "border-line-tj-1" },
  2: { bgClass: "bg-line-tj-2", textClass: "text-line-tj-2", borderClass: "border-line-tj-2" },
  3: { bgClass: "bg-line-tj-3", textClass: "text-line-tj-3", borderClass: "border-line-tj-3" },
  4: { bgClass: "bg-line-tj-4", textClass: "text-line-tj-4", borderClass: "border-line-tj-4" },
  5: { bgClass: "bg-line-tj-5", textClass: "text-line-tj-5", borderClass: "border-line-tj-5" },
  6: { bgClass: "bg-line-tj-6", textClass: "text-line-tj-6", borderClass: "border-line-tj-6" },
  7: { bgClass: "bg-line-tj-7", textClass: "text-line-tj-7", borderClass: "border-line-tj-7" },
  8: { bgClass: "bg-line-tj-8", textClass: "text-line-tj-8", borderClass: "border-line-tj-8" },
  9: { bgClass: "bg-line-tj-9", textClass: "text-line-tj-9", borderClass: "border-line-tj-9" },
  10: { bgClass: "bg-line-tj-10", textClass: "text-line-tj-10", borderClass: "border-line-tj-10" },
  11: { bgClass: "bg-line-tj-11", textClass: "text-line-tj-11", borderClass: "border-line-tj-11" },
  12: { bgClass: "bg-line-tj-12", textClass: "text-line-tj-12", borderClass: "border-line-tj-12" },
  13: { bgClass: "bg-line-tj-13", textClass: "text-line-tj-13", borderClass: "border-line-tj-13" },
  14: { bgClass: "bg-line-tj-14", textClass: "text-line-tj-14", borderClass: "border-line-tj-14" },
};

export const TJ_LINE_META = Object.fromEntries(
  [
    ["1", "Blok M – Kota", "Merah"],
    ["2", "Pulo Gadung – Monumen Nasional", "Biru Tua"],
    ["3", "Kalideres – Monumen Nasional", "Kuning"],
    ["4", "Pulo Gadung – Galunggung", "Ungu"],
    ["5", "Kampung Melayu – Ancol", "Oranye"],
    ["6", "Ragunan – Galunggung", "Hijau"],
    ["7", "Kampung Rambutan – Kampung Melayu", "Pink"],
    ["8", "Lebak Bulus – Pasar Baru", "Magenta"],
    ["9", "Pinang Ranti – Pluit", "Toska"],
    ["10", "PGC – Tanjung Priok", "Marun"],
    ["11", "Pulogebang – Kampung Melayu", "Biru Muda"],
    ["12", "Pluit – Tanjung Priok", "Hijau Muda"],
    ["13", "Ciledug – Tegal Mampang", "Ungu Tua"],
    ["14", "Senen – JIS", "Oranye Kecokelatan"],
  ].map(([num, routeLabel, colorName], idx) => [
    `tj-${num}`,
    {
      code: num,
      mode: "tj",
      operator: "TransJakarta",
      name: `Koridor ${num}`,
      routeLabel,
      colorName,
      shape: "circle",
      filled: true,
      varName: `--line-tj-${num}`,
      ...TJ_COLOR_CLASSES[num],
      order: idx + 1,
    },
  ])
);

const ACTIVE_TJ_LINES = new Set(Object.keys(TJ_LINE_META));

// 16 Rute TransJabodetabek (pengumpan perbatasan · warna resmi Modul:Adjacent_stations/Transjakarta/NBRT Wikipedia)
const TJB_COLOR_CLASSES = {
  b11: { varName: "--line-tjb-b11", bgClass: "bg-line-tjb-b11", textClass: "text-line-tjb-b11", borderClass: "border-line-tjb-b11" },
  b21: { varName: "--line-tjb-b21", bgClass: "bg-line-tjb-b21", textClass: "text-line-tjb-b21", borderClass: "border-line-tjb-b21" },
  d11: { varName: "--line-tjb-d11", bgClass: "bg-line-tjb-d11", textClass: "text-line-tjb-d11", borderClass: "border-line-tjb-d11" },
  d21: { varName: "--line-tjb-d21", bgClass: "bg-line-tjb-d21", textClass: "text-line-tjb-d21", borderClass: "border-line-tjb-d21" },
  s11: { varName: "--line-tjb-s11", bgClass: "bg-line-tjb-s11", textClass: "text-line-tjb-s11", borderClass: "border-line-tjb-s11" },
  s21: { varName: "--line-tjb-s21", bgClass: "bg-line-tjb-s21", textClass: "text-line-tjb-s21", borderClass: "border-line-tjb-s21" },
  s22: { varName: "--line-tjb-s22", bgClass: "bg-line-tjb-s22", textClass: "text-line-tjb-s22", borderClass: "border-line-tjb-s22" },
  t11: { varName: "--line-tjb-t11", bgClass: "bg-line-tjb-t11", textClass: "text-line-tjb-t11", borderClass: "border-line-tjb-t11" },
  t12: { varName: "--line-tjb-t12", bgClass: "bg-line-tjb-t12", textClass: "text-line-tjb-t12", borderClass: "border-line-tjb-t12" },
  sage: { varName: "--line-tjb-sage", bgClass: "bg-line-tjb-sage", textClass: "text-line-tjb-sage", borderClass: "border-line-tjb-sage" },
};

export const TJB_LINE_META = Object.fromEntries(
  [
    ["B11", "Bekasi Barat – Cawang", "Oranye", "b11"],
    ["B21", "Bekasi Timur – Cawang", "Toska", "b21"],
    ["B25", "Bekasi – Dukuh Atas", "Hijau Sage", "sage"],
    ["B41", "Vida Bekasi – Cawang Sentral via Jatiasih", "Hijau Sage", "sage"],
    ["B51", "Cikarang – Cawang", "Hijau Sage", "sage"],
    ["D11", "Depok – Cawang Sentral via Cibubur", "Hijau Zaitun", "d11"],
    ["D21", "Universitas Indonesia – Lebak Bulus", "Hijau Daun", "d21"],
    ["D41", "Sawangan – Lebak Bulus via Tol Desari", "Hijau Sage", "sage"],
    ["P11", "Bogor – Blok M", "Hijau Sage", "sage"],
    ["S11", "BSD – Jelambar", "Biru Muda", "s11"],
    ["S21", "Ciputat – CSW", "Kuning Emas", "s21"],
    ["S22", "Ciputat – Kampung Rambutan", "Oranye", "s22"],
    ["S61", "Alam Sutera – Blok M", "Hijau Sage", "sage"],
    ["T11", "Poris Plawad – Petamburan", "Ungu", "t11"],
    ["T12", "Poris Plawad – Juanda", "Magenta", "t12"],
    ["T31", "PIK 2 – Blok M", "Hijau Sage", "sage"],
  ].map(([code, routeLabel, colorName, colorKey], idx) => [
    `tjb-${code}`,
    {
      code,
      mode: "tjb",
      operator: "TransJabodetabek",
      name: `Rute ${code}`,
      routeLabel,
      colorName,
      shape: "circle",
      filled: true,
      ...TJB_COLOR_CLASSES[colorKey],
      order: idx + 1,
    },
  ])
);

// 10 Rute Royaltrans (bus premium TransJakarta · warna roundel resmi Modul:Adjacent_stations/Transjakarta/NBRT Wikipedia)
const ROYALTRANS_COLOR_CLASSES = {
  "1k": { varName: "--line-rt-1k", bgClass: "bg-line-rt-1k", textClass: "text-line-rt-1k", borderClass: "border-line-rt-1k" },
  "1t": { varName: "--line-rt-1t", bgClass: "bg-line-rt-1t", textClass: "text-line-rt-1t", borderClass: "border-line-rt-1t" },
  "6p": { varName: "--line-rt-6p", bgClass: "bg-line-rt-6p", textClass: "text-line-rt-6p", borderClass: "border-line-rt-6p" },
  b13: { varName: "--line-rt-b13", bgClass: "bg-line-rt-b13", textClass: "text-line-rt-b13", borderClass: "border-line-rt-b13" },
  b14: { varName: "--line-rt-b14", bgClass: "bg-line-rt-b14", textClass: "text-line-rt-b14", borderClass: "border-line-rt-b14" },
  d31: { varName: "--line-rt-d31", bgClass: "bg-line-rt-d31", textClass: "text-line-rt-d31", borderClass: "border-line-rt-d31" },
  d32: { varName: "--line-rt-d32", bgClass: "bg-line-rt-d32", textClass: "text-line-rt-d32", borderClass: "border-line-rt-d32" },
  s12: { varName: "--line-rt-s12", bgClass: "bg-line-rt-s12", textClass: "text-line-rt-s12", borderClass: "border-line-rt-s12" },
  s14: { varName: "--line-rt-s14", bgClass: "bg-line-rt-s14", textClass: "text-line-rt-s14", borderClass: "border-line-rt-s14" },
  s31: { varName: "--line-rt-s31", bgClass: "bg-line-rt-s31", textClass: "text-line-rt-s31", borderClass: "border-line-rt-s31" },
};

export const ROYALTRANS_LINE_META = Object.fromEntries(
  [
    ["1K", "Cibubur Junction – Blok M", "Merah Muda", "1k"],
    ["1T", "Cibubur – Balai Kota", "Merah Mawar", "1t"],
    ["6P", "Cibubur – Kuningan", "Hijau Mint", "6p"],
    ["B13", "Summarecon Bekasi – Blok M", "Oranye", "b13"],
    ["B14", "Bekasi Barat – Kuningan", "Magenta", "b14"],
    ["D31", "Cinere – Kuningan", "Hijau Daun", "d31"],
    ["D32", "Cinere – Bundaran Senayan", "Hijau Limau", "d32"],
    ["S12", "Terminal BSD – Fatmawati", "Biru Langit", "s12"],
    ["S14", "Summarecon Serpong – Lebak Bulus", "Ungu Indigo", "s14"],
    ["S31", "Bintaro – Fatmawati", "Kuning Emas", "s31"],
  ].map(([code, routeLabel, colorName, colorKey], idx) => [
    `rt-${code}`,
    {
      code,
      mode: "royaltrans",
      operator: "Royaltrans TransJakarta",
      name: `Royaltrans ${code}`,
      routeLabel,
      colorName,
      shape: "circle",
      filled: true,
      ...ROYALTRANS_COLOR_CLASSES[colorKey],
      order: idx + 1,
    },
  ])
);

function resolveLineMode(line) {
  if (!line) return "tj";
  if (LRT_LINE_META[line.id]) return LRT_LINE_META[line.id].mode;
  return line.mode;
}

// Posisi geografis halte tanpa nomor lokal koridor (agar urutan daftar tetap akurat)
const TJ_UNNUMBERED_STOP_RANK = {
  "tj-3": { petojo: 13, "monumen nasional": 14 },
  "tj-8": { pecenongan: 24 },
};

// Koreksi koordinat stasiun rel yang di snapshot OSM/data.js meleset >100 m dari bangunan fisik stasiun
// (mis. Juanda sebelumnya memakai koordinat Halte TJ Juanda 159 m di selatan; Cikoya meleset 904 m).
const RAIL_STATION_COORD_FIX = {
  "11564612311": { lat: -6.166675, lng: 106.830461 }, // Stasiun KRL Juanda (OSM railway=station)
  "11756936777": { lat: -6.23723, lng: 106.782534 },  // Stasiun KRL Kebayoran (OSM railway=station)
  "11567672601": { lat: -6.158642, lng: 106.756572 }, // Stasiun KRL Taman Kota (OSM railway=station)
  "g26-pdr": { lat: -6.460783, lng: 106.824296 },     // Stasiun KRL Pondok Rajeg (OSM railway=station)
  "g26-cky": { lat: -6.335738, lng: 106.411655 },     // Stasiun KRL Cikoya (OSM railway=station)
};

// Koordinat fisik resmi Halte BRT TransJakarta untuk 6 simpul hasil pemisahan rel+TJ (Wikipedia / OSM)
const SPLIT_TJ_HALTE_COORDS = {
  "11564612311": { lat: -6.168042, lng: 106.830707 }, // Halte TJ Juanda (Jl. Ir. H. Juanda)
  "11756936777": { lat: -6.238444, lng: 106.783209 }, // Halte TJ Kebayoran (Jl. Teuku Nyak Arief)
  "11567672601": { lat: -6.15717, lng: 106.7579 },    // Halte TJ Taman Kota (Jl. Daan Mogot)
  "11017228805": { lat: -6.24615, lng: 106.8721 },    // Halte TJ Cawang (Jl. MT Haryono)
  "11613170646": { lat: -6.22084, lng: 106.83218 },   // Halte TJ Rasuna Said (Jl. HR Rasuna Said)
  "11613170647": { lat: -6.22856, lng: 106.83319 },   // Halte TJ Kuningan (Jl. HR Rasuna Said)
};

// Halte koridor utama yang di snapshot OSM hanya ditandai lintas koridor
const TJ_STATION_EXTRA_LINES = {
  "11619467644": ["tj-9"], // 9-16 Petamburan
};

function getTjStopSortRank(station, lineId) {
  const code = getStationLineCode(station, lineId);
  if (code) {
    const n = Number(code.number);
    if (Number.isFinite(n)) return n;
  }
  const norm = normalize(station?.name || "");
  const fallbackTable = TJ_UNNUMBERED_STOP_RANK[lineId];
  if (fallbackTable) {
    for (const [key, rank] of Object.entries(fallbackTable)) {
      if (norm === key || norm.startsWith(`${key} `)) return rank;
    }
  }
  return 999;
}

function getTjStopCanonicalPriority(station, lineId) {
  const norm = normalize(station?.name || "");
  // Untuk 1-2 di Koridor 1, utamakan halte resmi ASEAN dibanding Kejaksaan Agung
  if (lineId === "tj-1" && norm.startsWith("kejaksaan agung")) return 2;
  // Utamakan nama halte utama sebelum varian arah terpisah (Arah Utara/Selatan/Barat/Timur)
  if (/\barah\s+(utara|selatan|barat|timur)\b/.test(norm)) return 1;
  return 0;
}

export function getLineDirections(line) {
  return Array.isArray(line?.directions) ? line.directions : [];
}

export function getDisplayLineStations(line, stationById, directionIdx = 0) {
  if (!line || !stationById) return [];
  const dirs = getLineDirections(line);
  if (dirs.length > 0) {
    const dir = dirs[directionIdx] || dirs[0];
    return (dir?.stations || []).map((id) => stationById[id]).filter(Boolean);
  }
  const raw = (line.stations || []).map((id) => stationById[id]).filter(Boolean);
  if (line.mode !== "tj") return raw;
  const seenKeys = new Set();
  const deduped = [];
  for (const st of raw) {
    const code = getStationLineCode(st, line.id);
    const key = code ? `num:${code.number}` : `name:${normalize(st.name)}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    deduped.push(st);
  }
  return deduped;
}

export function filterTransitData(data, allowedModes = MODE_ORDER) {
  if (!data) return null;
  const allowed = new Set(allowedModes);
  const lines = (data.lines || [])
    .map((l) => ({ ...l, mode: resolveLineMode(l) }))
    .filter((l) => {
      if (!allowed.has(l.mode)) return false;
      if (l.mode === "mrt" && !ACTIVE_MRT_LINES.has(l.id)) return false;
      if (l.mode === "tj" && !ACTIVE_TJ_LINES.has(l.id)) return false;
      return true;
    });
  const lineModeById = Object.create(null);
  const lineById = Object.create(null);
  for (const l of lines) {
    lineModeById[l.id] = l.mode;
    lineById[l.id] = l;
  }

  // Pisahkan simpul yang menggabungkan stasiun rel + halte BRT TransJakarta (mis. Taman Kota, Juanda, Kebayoran)
  // karena halte BRT secara fisik berada di badan jalan koridor, terhubung jalan kaki/JPO — bukan di peron rel.
  const splitTjIdByOriginId = Object.create(null);
  const stations = [];
  for (const s of data.stations || []) {
    const extraLines = TJ_STATION_EXTRA_LINES[s.id] || [];
    const candidateLines = extraLines.length
      ? Array.from(new Set([...(s.lines || []), ...extraLines]))
      : s.lines || [];
    const validLines = candidateLines.filter((id) => Boolean(lineModeById[id]));
    if (validLines.length === 0) continue;
    const railLines = validLines.filter((id) => !isBusMode(lineModeById[id]));
    const tjLines = validLines.filter(
      (id) =>
        lineModeById[id] === "tj" ||
        lineModeById[id] === "tj-lintas" ||
        lineModeById[id] === "nonbrt" ||
        lineModeById[id] === "mikrotrans"
    );

    if (railLines.length > 0 && tjLines.length > 0) {
      const railModes = Array.from(new Set(railLines.map((id) => lineModeById[id])));
      const railPrimary = railModes.includes(s.mode) ? s.mode : railModes[0];
      const railFix = RAIL_STATION_COORD_FIX[s.id];
      const railLat = railFix ? railFix.lat : s.lat;
      const railLng = railFix ? railFix.lng : s.lng;
      stations.push({
        ...s,
        lat: railLat,
        lng: railLng,
        mode: railPrimary,
        modes: Array.from(new Set([railPrimary, ...railModes])).filter((m) => allowed.has(m)),
        lines: railLines,
      });

      const exactTjCoord = SPLIT_TJ_HALTE_COORDS[s.id];
      let tjLat = exactTjCoord ? exactTjCoord.lat : s.lat;
      let tjLng = exactTjCoord ? exactTjCoord.lng : s.lng;
      if (!exactTjCoord) {
        const tjPaths = tjLines.flatMap((id) => lineById[id]?.paths || []);
        const snapped = tjPaths.length ? snapPointToPolylines(s, tjPaths, 600) : null;
        if (snapped?.snapped) {
          tjLat = snapped.lat;
          tjLng = snapped.lng;
        }
      }
      // Bila halte sangat dekat (< 25 m) dengan stasiun layang/rel di atasnya (mis. Kuningan), geser sedikit agar kedua marker bisa diklik terpisah
      if (haversineMeters({ lat: railLat, lng: railLng }, { lat: tjLat, lng: tjLng }) < 25) {
        tjLng += 0.00028;
      }
      const tjId = `${s.id}-tj`;
      splitTjIdByOriginId[s.id] = tjId;
      stations.push({
        ...s,
        id: tjId,
        sourceStationId: s.id,
        lat: tjLat,
        lng: tjLng,
        mode: "tj",
        modes: ["tj"],
        lines: tjLines,
      });
      continue;
    }

    const derivedModes = Array.from(new Set(validLines.map((id) => lineModeById[id])));
    const primaryMode = derivedModes.includes("tj")
      ? "tj"
      : derivedModes.includes(s.mode)
        ? s.mode
        : derivedModes[0];
    if (!primaryMode || !allowed.has(primaryMode)) continue;
    const coordFix = primaryMode !== "tj" ? RAIL_STATION_COORD_FIX[s.id] : null;
    stations.push({
      ...s,
      lat: coordFix ? coordFix.lat : s.lat,
      lng: coordFix ? coordFix.lng : s.lng,
      mode: primaryMode,
      modes: primaryMode === "tj" ? ["tj"] : Array.from(new Set([primaryMode, ...derivedModes])).filter((m) => allowed.has(m)),
      lines: validLines,
    });
  }

  const stationById = Object.create(null);
  const tjStationIdsByLine = Object.create(null);
  for (const s of stations) {
    stationById[s.id] = s;
    if (s.mode === "tj") {
      for (const lid of s.lines || []) {
        if (lineModeById[lid] === "tj") {
          (tjStationIdsByLine[lid] || (tjStationIdsByLine[lid] = [])).push(s.id);
        }
      }
    }
  }

  const cleanLines = lines.map((l) => {
    if (l.mode === "tj") {
      const mergedIds = Array.from(
        new Set([
          ...(l.stations || []).map((id) => splitTjIdByOriginId[id] || id),
          ...(tjStationIdsByLine[l.id] || []),
        ])
      ).filter((id) => stationById[id]?.mode === "tj");

      mergedIds.sort((aId, bId) => {
        const a = stationById[aId];
        const b = stationById[bId];
        const rankDiff = getTjStopSortRank(a, l.id) - getTjStopSortRank(b, l.id);
        if (rankDiff !== 0) return rankDiff;
        const prioDiff = getTjStopCanonicalPriority(a, l.id) - getTjStopCanonicalPriority(b, l.id);
        if (prioDiff !== 0) return prioDiff;
        return a.name.localeCompare(b.name, "id");
      });
      return { ...l, stations: mergedIds };
    }
    if (l.mode === "tj-lintas") {
      const remapped = Array.from(
        new Set((l.stations || []).map((id) => splitTjIdByOriginId[id] || id))
      ).filter((id) => Boolean(stationById[id]));
      return { ...l, stations: remapped };
    }
    return {
      ...l,
      stations: (l.stations || []).filter((id) => Boolean(stationById[id])),
    };
  });
  return { ...data, lines: cleanLines, stations };
}

const lazyModeCache = new Map();
let schedulesPromise = null;
let schedulesReady = false;

export function areSchedulesLoaded() {
  if (schedulesReady) return true;
  if (
    typeof window !== "undefined" &&
    window.TRANSIT_GAPEKA &&
    window.TRANSIT_TIMETABLES &&
    window.TRANSIT_SCHEDULES &&
    window.TRANSIT_RELASI &&
    window.TRANSIT_PLATFORMS
  ) {
    schedulesReady = true;
    return true;
  }
  return false;
}

export function ensureSchedulesLoaded() {
  if (areSchedulesLoaded()) return Promise.resolve(true);
  if (!schedulesPromise) {
    schedulesPromise = Promise.all([
      import("../../js/schedules.js"),
      import("../../js/gapeka.js"),
      import("../../js/relasi.js"),
      import("../../js/timetables.js"),
      import("../../js/platforms.js"),
    ])
      .then(() => {
        schedulesReady = true;
        return true;
      })
      .catch((err) => {
        schedulesPromise = null;
        throw err;
      });
  }
  return schedulesPromise;
}

export async function loadLazyTransitMode(modeId) {
  if (modeId !== "nonbrt" && modeId !== "mikrotrans") return null;
  if (!lazyModeCache.has(modeId)) {
    const loader =
      modeId === "nonbrt"
        ? () => import("../../js/nonbrt.js").then((m) => m.default || m)
        : () => import("../../js/mikrotrans.js").then((m) => m.default || m);
    lazyModeCache.set(
      modeId,
      loader().catch((err) => {
        lazyModeCache.delete(modeId);
        throw err;
      })
    );
  }
  return lazyModeCache.get(modeId);
}

/**
 * Gabungkan bundel lazy-load (Non-BRT Reguler / Mikrotrans) ke data transit utama
 * tanpa menduplikasi halte BRT yang sudah ada (rute Non-BRT yang singgah di halte BRT
 * ditambahkan ke `station.lines` halte BRT terkait).
 */
export function mergeLazyTransitData(baseData, lazyChunks = []) {
  if (!baseData) return null;
  const chunks = (Array.isArray(lazyChunks) ? lazyChunks : [lazyChunks]).filter(Boolean);
  if (chunks.length === 0) return baseData;

  const stations = (baseData.stations || []).map((s) => ({ ...s, lines: [...(s.lines || [])] }));
  const stationById = Object.create(null);
  const splitTjByOrigin = Object.create(null);
  for (const s of stations) {
    stationById[s.id] = s;
    if (s.sourceStationId && s.mode === "tj") {
      splitTjByOrigin[s.sourceStationId] = s.id;
    }
  }

  const lines = [...(baseData.lines || [])];
  const seenLineIds = new Set(lines.map((l) => l.id));

  for (const chunk of chunks) {
    for (const s of chunk.stations || []) {
      if (!s || !s.id || stationById[s.id]) continue;
      const copy = {
        ...s,
        isPlang: s.isPlang !== false && isPlangMode(s.mode),
        lines: [...(s.lines || [])],
        modes: [...(s.modes || [s.mode])],
      };
      stationById[copy.id] = copy;
      stations.push(copy);
    }

    for (const l of chunk.lines || []) {
      if (!l || !l.id || seenLineIds.has(l.id)) continue;
      seenLineIds.add(l.id);
      const remappedStops = [];
      const seenStops = new Set();
      const mapStop = (rawId) => {
        const sid = splitTjByOrigin[rawId] || rawId;
        const st = stationById[sid];
        if (!st) return null;
        if (!seenStops.has(sid)) {
          seenStops.add(sid);
          remappedStops.push(sid);
        }
        if (!st.lines.includes(l.id)) {
          st.lines.push(l.id);
        }
        return sid;
      };
      let remappedDirs;
      if (Array.isArray(l.directions) && l.directions.length > 0) {
        remappedDirs = l.directions
          .map((d) => {
            const dStops = [];
            for (const rawId of d.stations || []) {
              const sid = mapStop(rawId);
              if (sid && (!dStops.length || dStops[dStops.length - 1] !== sid)) {
                dStops.push(sid);
              }
            }
            return { ...d, stations: dStops };
          })
          .filter((d) => d.stations.length > 0);
      }
      for (const rawId of l.stations || []) {
        mapStop(rawId);
      }
      lines.push({
        ...l,
        stations: remappedStops,
        ...(remappedDirs ? { directions: remappedDirs } : {}),
      });
    }
  }

  return { ...baseData, lines, stations };
}

export const KRL_LINE_META = {
  "krl-B": {
    code: "B",
    name: "Commuter Line Bogor",
    routeLabel: "Jakarta Kota – Bogor / Nambo",
    colorName: "Merah",
    varName: "--line-krl-b",
    bgClass: "bg-line-krl-b",
    textClass: "text-line-krl-b",
    borderClass: "border-line-krl-b",
    order: 1,
  },
  "krl-C": {
    code: "C",
    name: "Commuter Line Cikarang",
    routeLabel: "Jatinegara – Manggarai – Cikarang",
    colorName: "Biru",
    varName: "--line-krl-c",
    bgClass: "bg-line-krl-c",
    textClass: "text-line-krl-c",
    borderClass: "border-line-krl-c",
    order: 2,
  },
  "krl-R": {
    code: "R",
    name: "Commuter Line Rangkasbitung",
    routeLabel: "Tanah Abang – Rangkasbitung",
    colorName: "Hijau",
    varName: "--line-krl-r",
    bgClass: "bg-line-krl-r",
    textClass: "text-line-krl-r",
    borderClass: "border-line-krl-r",
    order: 3,
  },
  "krl-T": {
    code: "T",
    name: "Commuter Line Tangerang",
    routeLabel: "Duri – Tangerang",
    colorName: "Cokelat",
    varName: "--line-krl-t",
    bgClass: "bg-line-krl-t",
    textClass: "text-line-krl-t",
    borderClass: "border-line-krl-t",
    order: 4,
  },
  "krl-TP": {
    code: "TP",
    name: "Commuter Line Tanjung Priok",
    routeLabel: "Jakarta Kota – Tanjung Priok",
    colorName: "Pink",
    varName: "--line-krl-tp",
    bgClass: "bg-line-krl-tp",
    textClass: "text-line-krl-tp",
    borderClass: "border-line-krl-tp",
    order: 5,
  },
  "krl-A": {
    code: "A",
    name: "Commuter Line Basoetta",
    routeLabel: "Bogor / Manggarai – Bandara Soekarno-Hatta",
    colorName: "Biru Tua",
    varName: "--line-krl-a",
    bgClass: "bg-line-krl-a",
    textClass: "text-line-krl-a",
    borderClass: "border-line-krl-a",
    order: 6,
  },
  "krl-LM": {
    code: "LM",
    name: "Commuter Line Merak",
    routeLabel: "Rangkasbitung – Merak",
    colorName: "Hijau Tua",
    shape: "square",
    varName: "--line-krl-local",
    bgClass: "bg-line-krl-local",
    textClass: "text-line-krl-local",
    borderClass: "border-line-krl-local",
    order: 7,
  },
  "krl-LJ": {
    code: "LJ",
    name: "Commuter Line Jatiluhur",
    routeLabel: "Cikarang – Cikampek",
    colorName: "Abu-abu Tua",
    shape: "square",
    varName: "--line-krl-lj",
    bgClass: "bg-line-krl-lj",
    textClass: "text-line-krl-lj",
    borderClass: "border-line-krl-lj",
    order: 8,
  },
  "krl-LW": {
    code: "LW",
    name: "Commuter Line Walahar",
    routeLabel: "Cikarang – Purwakarta",
    colorName: "Abu-abu",
    shape: "square",
    varName: "--line-krl-lw",
    bgClass: "bg-line-krl-lw",
    textClass: "text-line-krl-lw",
    borderClass: "border-line-krl-lw",
    order: 9,
  },
};

const KRL_ALIAS_TO_ID = {
  jatiluhur: "krl-LJ",
  walahar: "krl-LW",
  merak: "krl-LM",
};

export function resolveKrlMeta(id) {
  if (!id) return null;
  if (KRL_LINE_META[id]) return KRL_LINE_META[id];
  const alias = KRL_ALIAS_TO_ID[String(id).toLowerCase()];
  return alias ? KRL_LINE_META[alias] : null;
}

export const KRL_PRIMARY_LEGEND = [
  "krl-B",
  "krl-C",
  "krl-R",
  "krl-T",
  "krl-TP",
  "krl-A",
  "krl-LJ",
  "krl-LW",
];

// Penomoran stasiun resmi per lin (standar KAI Commuter, MRT Jakarta, LRT Jabodebek & LRT Jakarta).
// Kunci berupa nama stasiun ternormalisasi (huruf kecil tanpa tanda baca) -> [prefiks, nomor 2 digit].
export const STATION_NUMBERING = {
  "krl-B": {
    "jakarta kota": ["B", "01"],
    jayakarta: ["B", "02"],
    "mangga besar": ["B", "03"],
    "sawah besar": ["B", "04"],
    juanda: ["B", "05"],
    gambir: ["B", "06"],
    gondangdia: ["B", "07"],
    cikini: ["B", "08"],
    manggarai: ["B", "09"],
    tebet: ["B", "10"],
    cawang: ["B", "11"],
    "duren kalibata": ["B", "12"],
    "pasar minggu baru": ["B", "13"],
    "pasar minggu": ["B", "14"],
    "tanjung barat": ["B", "15"],
    "lenteng agung": ["B", "16"],
    "universitas pancasila": ["B", "17"],
    "universitas indonesia": ["B", "18"],
    "pondok cina": ["B", "19"],
    "depok baru": ["B", "20"],
    depok: ["B", "21"],
    citayam: ["B", "22"],
    bojonggede: ["B", "23"],
    "bojong gede": ["B", "23"],
    cilebut: ["B", "24"],
    bogor: ["B", "25"],
    // Cabang Nambo (huruf kecil "b" sesuai standar peta KAI Commuter)
    "pondok rajeg": ["b", "23"],
    cibinong: ["b", "24"],
    "gunung putri": ["b", "25"],
    nambo: ["b", "26"],
  },
  "krl-C": {
    "pondok jati": ["C", "01"],
    kramat: ["C", "02"],
    "gang sentiong": ["C", "03"],
    "pasar senen": ["C", "04"],
    kemayoran: ["C", "05"],
    rajawali: ["C", "06"],
    "kampung bandan": ["C", "07"],
    angke: ["C", "08"],
    duri: ["C", "09"],
    "tanah abang": ["C", "10"],
    "bni city": ["C", "11"],
    sudirman: ["C", "12"],
    manggarai: ["C", "13"],
    matraman: ["C", "14"],
    jatinegara: ["C", "15"],
    klender: ["C", "16"],
    buaran: ["C", "17"],
    "klender baru": ["C", "18"],
    cakung: ["C", "19"],
    kranji: ["C", "20"],
    bekasi: ["C", "21"],
    "bekasi timur": ["C", "22"],
    tambun: ["C", "23"],
    cibitung: ["C", "24"],
    "metland telagamurni": ["C", "25"],
    "metland telaga murni": ["C", "25"],
    cikarang: ["C", "26"],
  },
  "krl-R": {
    "tanah abang": ["R", "01"],
    palmerah: ["R", "02"],
    kebayoran: ["R", "03"],
    "pondok ranji": ["R", "04"],
    jurangmangu: ["R", "05"],
    "jurang mangu": ["R", "05"],
    sudimara: ["R", "06"],
    "rawa buntu": ["R", "07"],
    serpong: ["R", "08"],
    cisauk: ["R", "09"],
    cicayur: ["R", "10"],
    jatake: ["R", "11"],
    parungpanjang: ["R", "12"],
    "parung panjang": ["R", "12"],
    "lumpang parayasa": ["R", "13"],
    cilejit: ["R", "14"],
    daru: ["R", "15"],
    tenjo: ["R", "16"],
    "tigaraksa podomoro": ["R", "17"],
    tigaraksa: ["R", "18"],
    cikoya: ["R", "19"],
    maja: ["R", "20"],
    citeras: ["R", "21"],
    rangkasbitung: ["R", "22"],
  },
  "krl-T": {
    duri: ["T", "01"],
    grogol: ["T", "02"],
    pesing: ["T", "03"],
    "taman kota": ["T", "04"],
    "bojong indah": ["T", "05"],
    "rawa buaya": ["T", "06"],
    kalideres: ["T", "07"],
    poris: ["T", "08"],
    "batu ceper": ["T", "09"],
    batuceper: ["T", "09"],
    "tanah tinggi": ["T", "10"],
    tangerang: ["T", "11"],
  },
  "krl-TP": {
    "jakarta kota": ["TP", "01"],
    "kampung bandan": ["TP", "02"],
    ancol: ["TP", "03"],
    "jakarta international stadium": ["TP", "04"],
    "tanjung priuk": ["TP", "05"],
    "tanjung priok": ["TP", "05"],
  },
  "krl-A": {
    bogor: ["A", ""],
    "depok baru": ["A", ""],
    manggarai: ["A", "01"],
    "bni city": ["A", "02"],
    duri: ["A", "03"],
    "rawa buaya": ["A", "04"],
    "batu ceper": ["A", "05"],
    batuceper: ["A", "05"],
    "bandara soekarno hatta": ["A", "06"],
  },
  "krl-LW": {
    cikarang: ["LW", "01"],
    lemahabang: ["LW", "02"],
    kedunggedeh: ["LW", "03"],
    karawang: ["LW", "04"],
    klari: ["LW", "05"],
    kosambi: ["LW", "06"],
    dawuan: ["LW", "07"],
    cikampek: ["LW", "08"],
    cibungur: ["LW", "09"],
    purwakarta: ["LW", "10"],
  },
  "krl-LJ": {
    cikarang: ["LJ", "01"],
    lemahabang: ["LJ", "02"],
    kedunggedeh: ["LJ", "03"],
    karawang: ["LJ", "04"],
    klari: ["LJ", "05"],
    kosambi: ["LJ", "06"],
    dawuan: ["LJ", "07"],
    cikampek: ["LJ", "08"],
  },
  "krl-LM": {
    rangkasbitung: ["LM", "01"],
    "jambu baru": ["LM", "02"],
    catang: ["LM", "03"],
    cikeusal: ["LM", "04"],
    walantaka: ["LM", "05"],
    serang: ["LM", "06"],
    karangantu: ["LM", "07"],
    "tonjong baru": ["LM", "08"],
    cilegon: ["LM", "09"],
    krenceng: ["LM", "10"],
    merak: ["LM", "11"],
  },
  "mrt-M": {
    "lebak bulus": ["M", "01"],
    fatmawati: ["M", "02"],
    "cipete raya": ["M", "03"],
    "haji nawi": ["M", "04"],
    "blok a": ["M", "05"],
    "blok m": ["M", "06"],
    asean: ["M", "07"],
    senayan: ["M", "08"],
    istora: ["M", "09"],
    "bendungan hilir": ["M", "10"],
    setiabudi: ["M", "11"],
    "dukuh atas": ["M", "12"],
    "bundaran hi": ["M", "13"],
  },
  "lrt-BK": {
    "dukuh atas": ["BK", "01"],
    setiabudi: ["BK", "02"],
    "rasuna said": ["BK", "03"],
    kuningan: ["BK", "04"],
    pancoran: ["BK", "05"],
    cikoko: ["BK", "06"],
    ciliwung: ["BK", "07"],
    cawang: ["BK", "08"],
    halim: ["BK", "09"],
    "jatibening baru": ["BK", "10"],
    "cikunir 1": ["BK", "11"],
    "cikunir 2": ["BK", "12"],
    "bekasi barat": ["BK", "13"],
    jatimulya: ["BK", "14"],
  },
  "lrt-CB": {
    "dukuh atas": ["CB", "01"],
    setiabudi: ["CB", "02"],
    "rasuna said": ["CB", "03"],
    kuningan: ["CB", "04"],
    pancoran: ["CB", "05"],
    cikoko: ["CB", "06"],
    ciliwung: ["CB", "07"],
    cawang: ["CB", "08"],
    "taman mini": ["CB", "09"],
    tmii: ["CB", "09"],
    "kampung rambutan": ["CB", "10"],
    ciracas: ["CB", "11"],
    harjamukti: ["CB", "12"],
  },
  "lrt-S": {
    "pegangsaan dua": ["S", "01"],
    "kelapa gading": ["S", "01"],
    "boulevard utara": ["S", "02"],
    "boulevard selatan": ["S", "03"],
    pulomas: ["S", "04"],
    equestrian: ["S", "05"],
    velodrome: ["S", "06"],
    rawamangun: ["S", "07"],
    pramuka: ["S", "08"],
    "pramuka bpkp": ["S", "08"],
    matraman: ["S", "09"],
    "pasar pramuka": ["S", "09"],
    proklamasi: ["S", "10"],
    manggarai: ["S", "11"],
  },
  "kalayang-CGK": {
    "terminal 1 bandara soetta": ["KL", "01"],
    "stasiun ka bandara kalayang": ["KL", "02"],
    "terminal 2 bandara soetta": ["KL", "03"],
    "terminal 3 bandara soetta": ["KL", "04"],
  },
  // Penomoran resmi Halte BRT TransJakarta (Koridor 1–14 · Wikipedia & Peta Integrasi FDTJ 2026)
  "tj-1": {
    "blok m": ["1", "1"],
    asean: ["1", "2"],
    "kejaksaan agung": ["1", "2"],
    "masjid agung": ["1", "3"],
    "bundaran senayan": ["1", "4"],
    "senayan bank jakarta": ["1", "5"],
    "polda metro jaya": ["1", "6"],
    "bendungan hilir": ["1", "7"],
    karet: ["1", "8"],
    "dukuh atas": ["1", "9"],
    tosari: ["1", "10"],
    "bundaran hi": ["1", "11"],
    "m h thamrin": ["1", "12"],
    "mh thamrin": ["1", "12"],
    "kebon sirih": ["1", "13"],
    "monumen nasional": ["1", "14"],
    harmoni: ["1", "15"],
    "sawah besar": ["1", "16"],
    "mangga besar": ["1", "17"],
    "taman sari": ["1", "18"],
    glodok: ["1", "19"],
    kota: ["1", "20"],
    "kali besar": ["1", "21"],
    "museum sejarah jakarta": ["1", "22"],
  },
  "tj-2": {
    "pulo gadung": ["2", "1"],
    bermis: ["2", "2"],
    "pulo mas": ["2", "3"],
    "perintis kemerdekaan": ["2", "4"],
    pedongkelan: ["2", "5"],
    "cempaka mas": ["2", "6"],
    "sumur batu": ["2", "7"],
    "cempaka baru": ["2", "8"],
    "pasar cempaka putih": ["2", "9"],
    "rawa selatan": ["2", "10"],
    galur: ["2", "11"],
    "senen toyota rangga": ["2", "12"],
    "senen raya": ["2", "13"],
    rspad: ["2", "14"],
    pejambon: ["2", "15"],
    gambir: ["2", "16"],
    istiqlal: ["2", "17"],
    juanda: ["2", "18"],
    pecenongan: ["2", "19"],
    "monumen nasional": ["2", "21"],
    "balai kota": ["2", "22"],
    "gambir 2": ["2", "23"],
    kwitang: ["2", "24"],
  },
  "tj-3": {
    kalideres: ["3", "1"],
    pesakih: ["3", "2"],
    "sumur bor": ["3", "3"],
    "rawa buaya": ["3", "4"],
    "jembatan baru": ["3", "5"],
    "pulo nangka": ["3", "6"],
    "jembatan gantung": ["3", "7"],
    "taman kota": ["3", "8"],
    damai: ["3", "9"],
    jelambar: ["3", "10"],
    grogol: ["3", "11"],
    roxy: ["3", "12"],
    pecenongan: ["3", "14"],
    juanda: ["3", "15"],
    "pasar baru": ["3", "16"],
  },
  "tj-4": {
    "pulo gadung": ["4", "1"],
    "pasar pulogadung": ["4", "2"],
    "pasar pulo gadung": ["4", "2"],
    "pemuda merdeka": ["4", "3"],
    layur: ["4", "4"],
    "pemuda rawamangun": ["4", "5"],
    velodrome: ["4", "6"],
    "kayu jati": ["4", "7"],
    rawamangun: ["4", "8"],
    "simpang pramuka": ["4", "9"],
    "pramuka sari": ["4", "10"],
    "utan kayu": ["4", "11"],
    "pasar genjing": ["4", "12"],
    "flyover pramuka": ["4", "13"],
    manggarai: ["4", "14"],
    "pasar rumput": ["4", "15"],
    halimun: ["4", "16"],
    galunggung: ["4", "17"],
  },
  "tj-5": {
    ancol: ["5", "1"],
    pademangan: ["5", "2"],
    "gunung sahari": ["5", "3"],
    "jembatan merah": ["5", "4"],
    "pasar baru timur": ["5", "5"],
    "lapangan banteng": ["5", "6"],
    "jaga jakarta": ["5", "7"],
    "pal putih": ["5", "8"],
    "kramat sentiong": ["5", "9"],
    salemba: ["5", "10"],
    paseban: ["5", "11"],
    matraman: ["5", "12"],
    tegalan: ["5", "13"],
    kesatrian: ["5", "14"],
    "matraman baru": ["5", "15"],
    "bali mester": ["5", "16"],
    jatinegara: ["5", "17"],
    "kampung melayu": ["5", "18"],
  },
  "tj-6": {
    ragunan: ["6", "1"],
    "simpang ragunan": ["6", "2"],
    "jati barat": ["6", "3"],
    jatipadang: ["6", "4"],
    "jati padang": ["6", "4"],
    pejaten: ["6", "5"],
    "buncit indah": ["6", "6"],
    "warung jati": ["6", "7"],
    "warung buncit": ["6", "8"],
    "duren tiga": ["6", "9"],
    "mampang prapatan": ["6", "10"],
    "underpass kuningan": ["6", "11"],
    "patra kuningan": ["6", "12"],
    kuningan: ["6", "13"],
    "rasuna said": ["6", "14"],
    "karet kuningan": ["6", "15"],
    "kuningan madya": ["6", "16"],
    "setiabudi integritas": ["6", "17"],
    "flyover kuningan": ["6", "18"],
    halimun: ["6", "19"],
    galunggung: ["6", "20"],
  },
  "tj-7": {
    "kampung rambutan": ["7", "1"],
    "tanah merdeka": ["7", "2"],
    "flyover raya bogor": ["7", "3"],
    trikora: ["7", "4"],
    "pasar induk": ["7", "5"],
    "kramat jati": ["7", "6"],
    cililitan: ["7", "7"],
    ciliitan: ["7", "7"],
    "cawang cililitan": ["7", "8"],
    "cawang sentral": ["7", "9"],
    cawang: ["7", "10"],
    "cawang baru": ["7", "11"],
    "gelanggang remaja": ["7", "12"],
    "bidara cina": ["7", "13"],
    "kampung melayu": ["7", "14"],
  },
  "tj-8": {
    "lebak bulus": ["8", "1"],
    "pondok pinang": ["8", "2"],
    "underpass lebak bulus": ["8", "3"],
    "pondok indah": ["8", "4"],
    "tanah kusir": ["8", "5"],
    bungur: ["8", "6"],
    kebayoran: ["8", "7"],
    simprug: ["8", "8"],
    "permata hijau": ["8", "9"],
    arteri: ["8", "10"],
    "pos pengumben": ["8", "11"],
    "kelapa dua sasak": ["8", "12"],
    "kebon jeruk": ["8", "13"],
    "duri kepa": ["8", "14"],
    "kedoya panjang": ["8", "15"],
    kedoya: ["8", "16"],
    damai: ["8", "17"],
    jelambar: ["8", "18"],
    "grogol reformasi": ["8", "19"],
    "tanjung duren": ["8", "20"],
    "tomang raya": ["8", "21"],
    tarakan: ["8", "22"],
    petojo: ["8", "23"],
    juanda: ["8", "25"],
    "pasar baru": ["8", "26"],
  },
  "tj-9": {
    "pinang ranti": ["9", "1"],
    makasar: ["9", "2"],
    "cawang sentral": ["9", "3"],
    cawang: ["9", "4"],
    ciliwung: ["9", "5"],
    cikoko: ["9", "6"],
    "tebet eco park": ["9", "7"],
    "pancoran tugu": ["9", "8"],
    pancoran: ["9", "9"],
    "tegal parang": ["9", "10"],
    "simpang kuningan": ["9", "11"],
    denpasar: ["9", "12"],
    "widya chandra": ["9", "13"],
    semanggi: ["9", "14"],
    "komdak 1": ["9", "14"],
    "gerbang pemuda": ["9", "15"],
    petamburan: ["9", "16"],
    kemanggisan: ["9", "17"],
    "kota bambu": ["9", "18"],
    "tanjung duren": ["9", "19"],
    "grogol reformasi": ["9", "20"],
    "kali grogol": ["9", "21"],
    "jembatan besi": ["9", "22"],
    "jembatan dua": ["9", "23"],
    "jembatan tiga": ["9", "24"],
    penjaringan: ["9", "25"],
    pluit: ["9", "26"],
  },
  "tj-10": {
    "tanjung priok": ["10", "1"],
    mambo: ["10", "2"],
    koja: ["10", "3"],
    "walikota jakarta utara": ["10", "4"],
    plumpang: ["10", "5"],
    "sunter kelapa gading": ["10", "6"],
    kodamar: ["10", "7"],
    "simpang cempaka": ["10", "8"],
    "cempaka putih": ["10", "9"],
    "pulomas bypass": ["10", "10"],
    "pulo mas bypass": ["10", "10"],
    "kayu putih rawasari": ["10", "11"],
    "pemuda pramuka": ["10", "12"],
    "utan kayu rawamangun": ["10", "13"],
    pisangan: ["10", "14"],
    "flyover jatinegara": ["10", "15"],
    "pedati prumpung": ["10", "16"],
    "kebon nanas": ["10", "17"],
    halim: ["10", "18"],
    "simpang cawang": ["10", "19"],
    "cawang sentral": ["10", "20"],
    "cawang cililitan": ["10", "21"],
    pgc: ["10", "22"],
    cililitan: ["10", "22"],
    ciliitan: ["10", "22"],
  },
  "tj-11": {
    "terminal pulogebang": ["11", "1"],
    "pulo gebang": ["11", "1"],
    "walikota jakarta timur": ["11", "2"],
    penggilingan: ["11", "3"],
    "flyover pondok kopi": ["11", "4"],
    "simpang buaran": ["11", "5"],
    buaran: ["11", "6"],
    "kampung sumur": ["11", "7"],
    klender: ["11", "8"],
    "stasiun klender": ["11", "9"],
    cipinang: ["11", "10"],
    "flyover cipinang": ["11", "11"],
    "pasar enjo": ["11", "12"],
    "flyover jatinegara": ["11", "13"],
    "stasiun jatinegara": ["11", "14"],
    jatinegara: ["11", "15"],
    "kampung melayu": ["11", "16"],
  },
  "tj-12": {
    pluit: ["12", "1"],
    "pluit selatan": ["12", "2"],
    pakin: ["12", "3"],
    "gedong panjang": ["12", "4"],
    "museum sejarah jakarta": ["12", "5"],
    kota: ["12", "6"],
    "mangga dua raya": ["12", "7"],
    "mangga dua": ["12", "8"],
    "gunung sahari": ["12", "9"],
    "jembatan merah": ["12", "10"],
    "landasan pacu": ["12", "11"],
    "danau agung": ["12", "12"],
    "danau sunter": ["12", "13"],
    "sunter utara": ["12", "14"],
    "sunter karya": ["12", "15"],
    "sunter boulevard barat": ["12", "16"],
    "sunter kelapa gading": ["12", "17"],
    plumpang: ["12", "18"],
    "walikota jakarta utara": ["12", "19"],
    koja: ["12", "20"],
    mambo: ["12", "21"],
    "tanjung priok": ["12", "22"],
    "kali besar": ["12", "23"],
    bandengan: ["12", "24"],
    penjaringan: ["12", "25"],
  },
  "tj-13": {
    "tegal mampang": ["13", "1"],
    "rawa barat": ["13", "2"],
    "pasar santa": ["13", "3"],
    csw: ["13", "4"],
    mayestik: ["13", "5"],
    velbak: ["13", "6"],
    "kebayoran lama": ["13", "7"],
    seskoal: ["13", "8"],
    cipulir: ["13", "9"],
    swadarma: ["13", "10"],
    jorr: ["13", "11"],
    petukangan: ["13", "12"],
    "puri beta 2": ["13", "13"],
    "puri beta 1": ["13", "14"],
    ciledug: ["13", "15"],
  },
  "tj-14": {
    "senen toyota rangga": ["14", "1"],
    "senen raya": ["14", "2"],
    "tanah tinggi": ["14", "3"],
    kemayoran: ["14", "4"],
    "jiexpo kemayoran": ["14", "5"],
    "landasan pacu": ["14", "6"],
    "danau agung": ["14", "7"],
    "danau sunter": ["14", "8"],
    "jembatan item": ["14", "9"],
    "jakarta international stadium": ["14", "10"],
  },
};

const LINE_ORDER_RANK = {
  "krl-B": 1,
  "krl-C": 2,
  "krl-R": 3,
  "krl-T": 4,
  "krl-TP": 5,
  "krl-A": 6,
  "krl-LM": 7,
  "krl-LW": 8,
  "krl-LJ": 9,
  "mrt-M": 10,
  "lrt-BK": 11,
  "lrt-CB": 12,
  "lrt-S": 13,
  "kalayang-CGK": 14,
  "bsd-AS": 20,
  "bsd-GS": 21,
  "bsd-D1": 22,
  "bsd-D2": 23,
  "bsd-BA": 24,
  "bsd-TB": 25,
  "bsd-E1": 26,
  "bsd-E2": 27,
  "tj-1": 31,
  "tj-2": 32,
  "tj-3": 33,
  "tj-4": 34,
  "tj-5": 35,
  "tj-6": 36,
  "tj-7": 37,
  "tj-8": 38,
  "tj-9": 39,
  "tj-10": 40,
  "tj-11": 41,
  "tj-12": 42,
  "tj-13": 43,
  "tj-14": 44,
};

function inferModeFromLineId(lineId, fallbackMode = "krl") {
  if (!lineId) return fallbackMode;
  if (LRT_LINE_META[lineId]) return LRT_LINE_META[lineId].mode;
  if (KALAYANG_LINE_META[lineId] || lineId.startsWith("kalayang-")) return "kalayang";
  if (BSD_LINE_META[lineId] || lineId.startsWith("bsd-")) return "bsd";
  if (TJB_LINE_META[lineId] || lineId.startsWith("tjb-")) return "tjb";
  if (ROYALTRANS_LINE_META[lineId] || lineId.startsWith("rt-")) return "royaltrans";
  if (lineId.startsWith("mrt-")) return "mrt";
  if (lineId.startsWith("lrt-")) return "lrt-jabodebek";
  if (lineId.startsWith("krl-") || resolveKrlMeta(lineId)) return "krl";
  if (lineId.startsWith("tjx-")) return "tj-lintas";
  if (lineId.startsWith("nbrt-")) return "nonbrt";
  if (lineId.startsWith("mikro-")) return "mikrotrans";
  if (lineId.startsWith("tj-")) return "tj";
  return fallbackMode;
}

export function getStationLineCode(stationOrName, lineId) {
  if (!stationOrName || !lineId) return null;
  const table = STATION_NUMBERING[lineId];
  if (!table) return null;
  const rawName = typeof stationOrName === "string" ? stationOrName : stationOrName.name;
  const norm = normalize(rawName);
  if (!norm) return null;

  let entry = table[norm];
  if (!entry) {
    // Fallback pencocokan prefiks terpanjang (mis. nama dengan hak penamaan seperti "Lebak Bulus Bank Syariah Indonesia")
    let bestLen = 0;
    for (const key of Object.keys(table)) {
      if (key.length > bestLen && (norm === key || norm.startsWith(`${key} `))) {
        bestLen = key.length;
        entry = table[key];
      }
    }
  }
  if (!entry) return null;

  const [prefix, number] = entry;
  const mode = inferModeFromLineId(lineId, typeof stationOrName === "object" ? stationOrName.mode : "krl");
  return {
    lineId,
    mode,
    prefix,
    number,
    code: mode === "tj" ? `${prefix}-${number}` : `${prefix}${number}`,
    visual: getLineVisual(lineId, mode),
  };
}

export function getStationCodes(station) {
  if (!station) return [];
  const lineIds = Array.from(new Set(station.lines || []));
  lineIds.sort((a, b) => {
    const ra = LINE_ORDER_RANK[a] ?? 99;
    const rb = LINE_ORDER_RANK[b] ?? 99;
    if (ra !== rb) return ra - rb;
    return a.localeCompare(b);
  });

  const result = [];
  for (const lineId of lineIds) {
    const item = getStationLineCode(station, lineId);
    if (item) result.push(item);
  }
  return result;
}

export function getLineDisplayName(line) {
  if (!line) return "";
  return (
    resolveKrlMeta(line.id)?.name ||
    LRT_LINE_META[line.id]?.name ||
    KALAYANG_LINE_META[line.id]?.name ||
    BSD_LINE_META[line.id]?.name ||
    TJ_LINE_META[line.id]?.name ||
    TJB_LINE_META[line.id]?.name ||
    ROYALTRANS_LINE_META[line.id]?.name ||
    line.displayName ||
    line.id
  );
}

export function getLineRouteLabel(line) {
  if (!line) return "";
  const krl = resolveKrlMeta(line.id);
  if (krl?.routeLabel) return krl.routeLabel;
  const lrt = LRT_LINE_META[line.id];
  if (lrt?.routeLabel) return lrt.routeLabel;
  const kalayang = KALAYANG_LINE_META[line.id];
  if (kalayang?.routeLabel) return kalayang.routeLabel;
  const bsd = BSD_LINE_META[line.id];
  if (bsd?.routeLabel) return bsd.routeLabel;
  const tj = TJ_LINE_META[line.id];
  if (tj?.routeLabel) return tj.routeLabel;
  const tjb = TJB_LINE_META[line.id];
  if (tjb?.routeLabel) return tjb.routeLabel;
  const rt = ROYALTRANS_LINE_META[line.id];
  if (rt?.routeLabel) return rt.routeLabel;
  if (line.from && line.to) return `${line.from} → ${line.to}`;
  return "";
}

export function getLineVisual(lineOrId, fallbackMode = "tj") {
  const isObj = lineOrId && typeof lineOrId === "object";
  const id = isObj ? lineOrId.id : typeof lineOrId === "string" ? lineOrId : "";
  const krl = id ? resolveKrlMeta(id) : null;
  if (krl) {
    return {
      code: krl.code,
      name: krl.name,
      routeLabel: krl.routeLabel,
      colorName: krl.colorName,
      shape: krl.shape || "circle",
      varName: krl.varName,
      bgClass: krl.bgClass,
      textClass: krl.textClass,
      borderClass: krl.borderClass,
    };
  }
  const lrt = id ? LRT_LINE_META[id] : null;
  if (lrt) {
    return {
      code: lrt.code,
      name: lrt.name,
      routeLabel: lrt.routeLabel,
      colorName: lrt.colorName,
      shape: lrt.shape || "circle",
      varName: lrt.varName,
      bgClass: lrt.bgClass,
      textClass: lrt.textClass,
      borderClass: lrt.borderClass,
    };
  }
  const kalayang = id ? KALAYANG_LINE_META[id] : null;
  if (kalayang) {
    return {
      code: kalayang.code,
      name: kalayang.name,
      routeLabel: kalayang.routeLabel,
      colorName: kalayang.colorName,
      shape: kalayang.shape || "circle",
      varName: kalayang.varName,
      bgClass: kalayang.bgClass,
      textClass: kalayang.textClass,
      borderClass: kalayang.borderClass,
    };
  }
  const bsd = id ? BSD_LINE_META[id] : null;
  if (bsd) {
    return {
      code: bsd.code,
      name: bsd.name,
      routeLabel: bsd.routeLabel,
      colorName: bsd.colorName,
      shape: bsd.shape || "square",
      varName: bsd.varName,
      bgClass: bsd.bgClass,
      textClass: bsd.textClass,
      borderClass: bsd.borderClass,
    };
  }
  const tj = id ? TJ_LINE_META[id] : null;
  if (tj) {
    return {
      code: tj.code,
      name: tj.name,
      routeLabel: tj.routeLabel,
      colorName: tj.colorName,
      shape: tj.shape || "circle",
      filled: Boolean(tj.filled),
      varName: tj.varName,
      bgClass: tj.bgClass,
      textClass: tj.textClass,
      borderClass: tj.borderClass,
    };
  }
  const tjb = id ? TJB_LINE_META[id] : null;
  if (tjb) {
    return {
      code: tjb.code,
      name: tjb.name,
      routeLabel: tjb.routeLabel,
      colorName: tjb.colorName,
      shape: tjb.shape || "square",
      filled: Boolean(tjb.filled),
      varName: tjb.varName,
      bgClass: tjb.bgClass,
      textClass: tjb.textClass,
      borderClass: tjb.borderClass,
    };
  }
  const rt = id ? ROYALTRANS_LINE_META[id] : null;
  if (rt) {
    return {
      code: rt.code,
      name: rt.name,
      routeLabel: rt.routeLabel,
      colorName: rt.colorName,
      shape: rt.shape || "circle",
      filled: Boolean(rt.filled),
      varName: rt.varName,
      bgClass: rt.bgClass,
      textClass: rt.textClass,
      borderClass: rt.borderClass,
    };
  }
  const mode = (isObj ? lineOrId.mode : fallbackMode) || "tj";
  if (mode === "tj-lintas" || (id && id.startsWith("tjx-"))) {
    const ref = (isObj && lineOrId.ref) || (id ? id.replace(/^tjx-/, "") : "");
    const mNum = String(ref).match(/(\d+)/);
    const corrNum = mNum ? Number(mNum[1]) : 1;
    const parentMeta = TJ_LINE_META[`tj-${corrNum}`] || TJ_LINE_META["tj-1"];
    const slug = String(ref || "").toLowerCase();
    return {
      code: ref || "TJ",
      name: isObj ? lineOrId.displayName : `Lintas Koridor ${ref}`,
      routeLabel: isObj && lineOrId.from && lineOrId.to ? `${lineOrId.from} – ${lineOrId.to}` : "",
      colorName: "",
      shape: "circle",
      filled: true,
      varName: slug ? `--line-tjx-${slug}` : parentMeta.varName,
      bgClass: parentMeta.bgClass,
      textClass: parentMeta.textClass,
      borderClass: parentMeta.borderClass,
    };
  }
  if (mode === "nonbrt" || (id && id.startsWith("nbrt-"))) {
    const ref = (isObj && lineOrId.ref) || (id ? id.replace(/^nbrt-/, "") : "");
    const metaNb = MODE_META.nonbrt;
    const slug = String(ref || "").toLowerCase();
    return {
      code: ref || "TJ",
      name: isObj ? lineOrId.displayName || ref : ref,
      routeLabel: isObj && lineOrId.from && lineOrId.to ? `${lineOrId.from} – ${lineOrId.to}` : "",
      colorName: "",
      shape: "circle",
      filled: true,
      varName: slug ? `--line-nbrt-${slug}` : metaNb.varName,
      bgClass: metaNb.bgClass,
      textClass: metaNb.textClass,
      borderClass: metaNb.borderClass,
    };
  }
  if (mode === "mikrotrans" || (id && id.startsWith("mikro-"))) {
    const ref = (isObj && lineOrId.ref) || (id ? id.replace(/^mikro-/, "") : "");
    const metaMk = MODE_META.mikrotrans;
    return {
      code: ref || "JAK",
      name: isObj ? lineOrId.displayName : ref || "Mikrotrans",
      routeLabel: isObj && lineOrId.from && lineOrId.to ? `${lineOrId.from} – ${lineOrId.to}` : "",
      colorName: "",
      shape: "circle",
      filled: true,
      varName: metaMk.varName,
      bgClass: metaMk.bgClass,
      textClass: metaMk.textClass,
      borderClass: metaMk.borderClass,
    };
  }
  const meta = MODE_META[mode] || MODE_META.tj;
  const code =
    mode === "tj"
      ? (isObj && shortRef(lineOrId)) || "TJ"
      : mode === "mrt"
        ? (isObj && shortRef(lineOrId)) || "M"
        : mode === "lrt" || mode === "lrt-jabodebek" || mode === "lrt-jakarta"
          ? (isObj && shortRef(lineOrId)) || "L"
          : (isObj && lineOrId.ref) || "C";
  return {
    code,
    name: isObj ? lineOrId.displayName : meta.label,
    routeLabel: isObj && lineOrId.from && lineOrId.to ? `${lineOrId.from} → ${lineOrId.to}` : "",
    colorName: mode === "mrt" ? "Merah" : "",
    shape: "circle",
    varName: meta.varName,
    bgClass: meta.bgClass,
    textClass: meta.textClass,
    borderClass: meta.borderClass,
  };
}

// Hitung bujur titik rel terdekat dari suatu lin ke stasiun agar urutan titik di kapsul transit
// sejajar kiri-ke-kanan (barat-ke-timur) dengan posisi rel sebenarnya di peta.
function nearestTrackLng(line, st) {
  let bestD = Infinity;
  let bestLng = st.lng;
  const cosLat = Math.cos((st.lat * Math.PI) / 180);
  const px = st.lng * cosLat;
  const py = st.lat;
  for (const path of line?.paths || []) {
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      const ax = a[1] * cosLat;
      const ay = a[0];
      const bx = b[1] * cosLat;
      const by = b[0];
      const dx = bx - ax;
      const dy = by - ay;
      const l2 = dx * dx + dy * dy;
      const u = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
      const qx = ax + u * dx;
      const qy = ay + u * dy;
      const d = (px - qx) ** 2 + (py - qy) ** 2;
      if (d < bestD) {
        bestD = d;
        bestLng = a[1] + u * (b[1] - a[1]);
      }
    }
  }
  return bestLng;
}

// Klasifikasi peran stasiun di peta (transit dalam stasiun, awal/akhir, sambungan jalan kaki)
// hanya dari jaringan rel aktif yang sudah ada — tanpa menambah rute/stasiun baru.
export function getMapTopologyMeta(data) {
  const stationMeta = Object.create(null);
  const connectingLinks = [];
  if (!data) return { stationMeta, connectingLinks };

  const lines = data.lines || [];
  const stations = data.stations || [];
  const lineById = Object.fromEntries(lines.map((l) => [l.id, l]));
  const stById = Object.fromEntries(stations.map((s) => [s.id, s]));

  // 1. Stasiun awal / akhir (terminus) setiap lin rel aktif
  const terminusIds = new Set();
  for (const l of lines) {
    if (isBusMode(l.mode) || !l.stations?.length) continue;
    const first = l.stations[0];
    const last = l.stations[l.stations.length - 1];
    if (first) terminusIds.add(first);
    // Lin Lingkar Cikarang (krl-C) memutar lewat Matraman–Jatinegara, bukan berhenti di Matraman
    if (last && !(l.id === "krl-C" && normalize(stById[last]?.name) === "matraman")) {
      terminusIds.add(last);
    }
    // Lin Bogor (krl-B) bercabang ke Bogor & Nambo; tandai Bogor sebagai terminus juga
    if (l.id === "krl-B") {
      const bogorId = l.stations.find((id) => normalize(stById[id]?.name) === "bogor");
      if (bogorId) terminusIds.add(bogorId);
    }
  }

  // 2. Sambungan lintas moda (perlu keluar bangunan stasiun / jalan kaki <= 450 m)
  const railStations = stations.filter(
    (s) => (!isBusMode(s.mode) || s.mode === "bsd") && isStationOperational(s)
  );
  const connectMap = new Map(); // stationId -> Set(partnerName)
  for (let i = 0; i < railStations.length; i++) {
    for (let j = i + 1; j < railStations.length; j++) {
      const a = railStations[i];
      const b = railStations[j];
      if (a.mode === b.mode) continue;
      const meters = Math.round(haversineMeters(a, b));
      if (meters > 450) continue;
      connectingLinks.push({ a, b, meters });
      if (!connectMap.has(a.id)) connectMap.set(a.id, new Set());
      if (!connectMap.has(b.id)) connectMap.set(b.id, new Set());
      connectMap.get(a.id).add(b.name);
      connectMap.get(b.id).add(a.name);
    }
  }
  connectingLinks.sort((x, y) => x.meters - y.meters);

  // 3. Klasifikasi tiap stasiun (transit multi-warna dalam stasiun vs terminus vs reguler vs belum beroperasi)
  for (const st of stations) {
    const isOperational = isStationOperational(st);
    const sortedLineIds = (st.lines || [])
      .filter((id) => lineById[id])
      .slice()
      .sort((a, b) => (LINE_ORDER_RANK[a] || 99) - (LINE_ORDER_RANK[b] || 99));

    const dots = [];
    const seenKeys = new Set();
    for (const id of sortedLineIds) {
      const vis = getLineVisual(lineById[id], st.mode);
      // Walahar (LW) dan Jatiluhur (LJ) berbagi koridor & layanan lokal Cikarang–Cikampek
      const dedupeKey = id === "krl-LW" || id === "krl-LJ" ? "krl-local-east" : vis.varName;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      dots.push({
        lineId: id,
        varName: vis.varName,
        code: vis.code,
        rank: LINE_ORDER_RANK[id] || 99,
      });
    }
    if (!dots.length) {
      const fallbackVar = MODE_META[st.mode]?.varName || "--muted-foreground";
      dots.push({ lineId: null, varName: fallbackVar, code: "", rank: 99 });
    } else if (dots.length >= 2) {
      // Urutkan titik kapsul dari barat ke timur mengikuti posisi fisik rel bila relnya terpisah (> ~3 m)
      for (const d of dots) d.lng = nearestTrackLng(lineById[d.lineId], st);
      dots.sort((a, b) => (Math.abs(a.lng - b.lng) > 3e-5 ? a.lng - b.lng : a.rank - b.rank));
    }

    const isTransit = isOperational && !isBusMode(st.mode) && dots.length >= 2;
    const isTerminus = isOperational && terminusIds.has(st.id);
    const connectNames = isOperational ? [...(connectMap.get(st.id) || [])] : [];
    const isConnecting = connectNames.length > 0;
    const role = !isOperational ? "inactive" : isTransit ? "transit" : isTerminus ? "terminus" : "regular";

    stationMeta[st.id] = {
      role,
      isOperational,
      isTransit,
      isTerminus,
      isConnecting,
      dots,
      primaryVar: isOperational ? dots[0].varName : "--muted-foreground",
      connectNames,
    };
  }

  return { stationMeta, connectingLinks };
}

export function normalize(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseRouteCodeSort(ref) {
  const s = String(ref || "").trim().toUpperCase();
  const mJak = s.match(/^JAK\.?(\d+)([A-Z]*)$/);
  if (mJak) return [2, Number(mJak[1]), 0, mJak[2], s];
  const mNum = s.match(/^(L?)(\d+)([A-Z]*)$/);
  if (mNum) return [0, Number(mNum[2]), mNum[1] ? 1 : 0, mNum[3], s];
  return [3, 9999, 0, s, s];
}

export function sortLines(a, b) {
  const ka = KRL_LINE_META[a.id];
  const kb = KRL_LINE_META[b.id];
  if (ka && kb) return ka.order - kb.order;
  if (ka) return -1;
  if (kb) return 1;
  const la = LRT_LINE_META[a.id];
  const lb = LRT_LINE_META[b.id];
  if (la && lb) return la.order - lb.order;
  if (la) return -1;
  if (lb) return 1;
  const ba = BSD_LINE_META[a.id];
  const bb = BSD_LINE_META[b.id];
  if (ba && bb) return ba.order - bb.order;
  if (ba) return -1;
  if (bb) return 1;
  const ta = TJ_LINE_META[a.id];
  const tb = TJ_LINE_META[b.id];
  if (ta && tb) return ta.order - tb.order;
  if (ta) return -1;
  if (tb) return 1;
  const tja = TJB_LINE_META[a.id];
  const tjb = TJB_LINE_META[b.id];
  if (tja && tjb) return tja.order - tjb.order;
  if (tja) return -1;
  if (tjb) return 1;
  const rta = ROYALTRANS_LINE_META[a.id];
  const rtb = ROYALTRANS_LINE_META[b.id];
  if (rta && rtb) return rta.order - rtb.order;
  if (rta) return -1;
  if (rtb) return 1;
  const pa = parseRouteCodeSort(a.ref);
  const pb = parseRouteCodeSort(b.ref);
  for (let i = 0; i < 4; i++) {
    if (pa[i] !== pb[i]) {
      return typeof pa[i] === "number" ? pa[i] - pb[i] : String(pa[i]).localeCompare(String(pb[i]));
    }
  }
  return getLineDisplayName(a).localeCompare(getLineDisplayName(b));
}

export function shortRef(line) {
  const r = line.ref || "";
  if (
    line.mode === "tj" ||
    line.mode === "tj-lintas" ||
    line.mode === "nonbrt" ||
    line.mode === "mikrotrans" ||
    line.mode === "tjb" ||
    line.mode === "royaltrans" ||
    line.mode === "krl"
  ) {
    return r;
  }
  return r.length > 4 ? r.slice(0, 4) : r;
}

export function haversineMeters(a, b) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export function buildSearchIndex(data) {
  const items = [];
  for (const s of data.stations || []) {
    const modes = Array.from(new Set([s.mode, ...(s.modes || [])]));
    const isPlang = Boolean(s.isPlang || isPlangMode(s.mode));
    const codes = isPlang ? [] : getStationCodes(s);
    const primaryLineId =
      codes[0]?.lineId || (s.lines || []).find((id) => KRL_LINE_META[id]) || s.lines?.[0] || null;
    const codeTokens = codes.length ? codes.map((c) => `${c.code} ${c.prefix} ${c.number}`).join(" ") : "";
    const operational = isStationOperational(s);
    const kindLabel = isPlang ? "Plang" : MODE_META[s.mode]?.kind === "halte" ? "Halte" : "Stasiun";
    items.push({
      type: "station",
      id: s.id,
      name: s.name,
      sub: `${kindLabel} · ${modes
        .map((m) => MODE_META[m]?.short || m)
        .join(", ")}${operational ? "" : " · Belum beroperasi"}`,
      mode: s.mode,
      modes,
      isPlang,
      operational,
      primaryLineId,
      codes,
      normName: normalize(s.name),
      lowerCodes: codes.map((c) => c.code.toLowerCase()),
      haystack: normalize(
        `${s.name} ${codeTokens} ${modes.map((m) => MODE_META[m]?.label || m).join(" ")} ${
          modes.includes("krl") ? "krl commuter" : ""
        } ${modes.includes("kalayang") ? "kalayang skytrain bandara soekarno hatta soetta cgk" : ""} ${
          isPlang ? "plang bus stop" : ""
        }`
      ),
    });
  }
  for (const l of data.lines || []) {
    const krl = KRL_LINE_META[l.id];
    const lrt = LRT_LINE_META[l.id];
    const kalayang = KALAYANG_LINE_META[l.id];
    const bsd = BSD_LINE_META[l.id];
    const tj = TJ_LINE_META[l.id];
    const tjb = TJB_LINE_META[l.id];
    const rt = ROYALTRANS_LINE_META[l.id];
    const displayName = getLineDisplayName(l);
    const routeLabel = getLineRouteLabel(l);
    items.push({
      type: "line",
      id: l.id,
      name: displayName,
      sub: routeLabel || MODE_META[l.mode]?.label || l.mode,
      mode: l.mode,
      isPlang: false,
      haystack: normalize(
        `${displayName} ${l.displayName || ""} ${l.ref || ""} ${
          krl?.code || lrt?.code || kalayang?.code || bsd?.code || tj?.code || tjb?.code || rt?.code || ""
        } ${
          krl?.colorName ||
          lrt?.colorName ||
          kalayang?.colorName ||
          bsd?.colorName ||
          tj?.colorName ||
          tjb?.colorName ||
          rt?.colorName ||
          ""
        } ${
          lrt?.operator ||
          kalayang?.operator ||
          bsd?.operator ||
          tj?.operator ||
          tjb?.operator ||
          rt?.operator ||
          ""
        } ${routeLabel} ${l.from || ""} ${l.to || ""} ${MODE_META[l.mode]?.label || ""} ${
          l.mode === "krl" ? "krl commuter" : ""
        } ${l.mode === "kalayang" ? "kalayang skytrain apm bandara soekarno hatta soetta cgk" : ""} ${
          l.mode === "bsd" ? "bsd link shuttle bus" : ""
        } ${l.mode === "tj" ? "koridor busway transjakarta brt" : ""} ${
          l.mode === "tj-lintas" ? "lintas koridor brt transjakarta busway" : ""
        } ${l.mode === "nonbrt" ? "non brt reguler transjakarta pengumpan bus" : ""} ${
          l.mode === "mikrotrans" ? "mikrotrans angkot jaklingko jak gratis" : ""
        } ${l.mode === "tjb" ? "transjabodetabek pengumpan perbatasan bus" : ""} ${
          l.mode === "royaltrans" ? "royaltrans bus premium komersial transjakarta" : ""
        }`
      ),
    });
  }
  return items;
}

export function runSearch(
  index,
  q,
  { type = "all", limit = 8, operationalOnly = false, mode = "all" } = {}
) {
  const nq = normalize(q);
  if (!nq) return [];
  const compactQ = nq.replace(/\s+/g, "");
  const activeMode = mode && mode !== "all" ? mode : null;
  const results = [];
  for (const item of index) {
    if (type !== "all" && item.type !== type) continue;
    if (operationalOnly && item.type === "station" && item.operational === false) continue;
    if (activeMode) {
      const itemModes = item.modes || [item.mode];
      if (!itemModes.includes(activeMode)) continue;
    }
    const exactCode =
      item.type === "station" &&
      (item.codes || []).some((c) => c.code.toLowerCase() === compactQ);
    const idx = item.haystack.indexOf(nq);
    if (!exactCode && idx === -1) continue;
    let score = exactCode ? -1 : idx === 0 ? 0 : item.haystack[idx - 1] === " " ? 1 : 2;
    if (item.type === "station" && !exactCode) score -= 0.5;
    // Pencarian global memprioritaskan Stasiun Rel & Halte BRT di atas plang Non-BRT/Mikrotrans
    if (!activeMode && item.type === "station") {
      if (item.isPlang) {
        score += 5;
      } else if (item.mode === "tjb" || item.mode === "royaltrans") {
        score += 1.5;
      } else if (item.mode === "tj") {
        score += 0.1;
      }
    }
    results.push({ item, score });
  }
  results.sort((a, b) => a.score - b.score || a.item.name.length - b.item.name.length);
  return results.slice(0, limit).map((r) => r.item);
}

export function findNearestStation(stations, lat, lng, { operationalOnly = true } = {}) {
  let best = null;
  let bestDist = Infinity;
  for (const s of stations || []) {
    if (operationalOnly && !isStationOperational(s)) continue;
    const d = haversineMeters({ lat, lng }, s);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best ? { station: best, meters: Math.round(bestDist) } : null;
}

/* ───────────────── Route Planner (Dari -> Tujuan) ───────────────── */

const TRANSFER_WALK_MAX_M = 550;
const FEEDER_WALK_MAX_M = 600;
const BOARDING_PENALTY_MIN = 4;
const FEEDER_BOARDING_PENALTY_MIN = 8;
const FEEDER_TO_FEEDER_PENALTY_MIN = 18;
const WALK_PENALTY_MIN = 4;
const WALK_GRID_DEG = 0.006;

// Kecepatan rata-rata konservatif per moda (meter per menit) + jeda berhenti.
// shortcut: estimasi waktu berbasis jarak garis lurus antar stasiun, bukan tabel waktu riil.
function hopMinutes(mode, meters) {
  if (mode === "mrt" || mode === "lrt" || mode === "lrt-jabodebek" || mode === "lrt-jakarta") {
    return Math.max(1.5, meters / 700 + 0.5);
  }
  if (mode === "kalayang") return Math.max(2, meters / 500 + 0.6);
  if (mode === "krl") return Math.max(2, meters / 620 + 0.7);
  if (mode === "tj" || mode === "tj-lintas") return Math.max(1.5, meters / 380 + 0.6);
  if (mode === "nonbrt") return Math.max(1.5, meters / 260 + 0.7);
  if (mode === "mikrotrans") return Math.max(1.5, meters / 220 + 0.6);
  return Math.max(1.5, meters / 350 + 0.5);
}

const graphCache = new WeakMap();

// Topologi non-linear yang tidak terwakili oleh array `stations` linear:
// - krl-C: loop lingkar tertutup antara Matraman (7764926504) <-> Jatinegara (4797813240),
//          serta Pasar Senen (4849162195) hanya melayani arah utara (Gang Sentiong -> Pasar Senen -> Kemayoran);
//          arah timur (Kemayoran -> Gang Sentiong) melintas langsung tanpa berhenti di Pasar Senen.
// - krl-B: cabang Nambo bercabang dari Citayam (318841469), bukan lanjutan Bogor (7880147174).
// - bsd-D1 & bsd-GS: koridor loop BSD Link yang kembali ke terminal awalnya.
const LINE_TOPOLOGY_PATCH = {
  "krl-C": {
    add: [["7764926504", "4797813240"]],
    skip: [
      ["4921653106", "4849162195"], // Gang Sentiong <-> Pasar Senen (diganti searah)
      ["4849162195", "4899822033"], // Pasar Senen <-> Kemayoran (diganti searah)
    ],
    addDirected: [
      ["4921653106", "4849162195"], // Gang Sentiong -> Pasar Senen (arah Kampung Bandan)
      ["4849162195", "4899822033"], // Pasar Senen -> Kemayoran (arah Kampung Bandan)
      ["4899822033", "4921653106"], // Kemayoran -> Gang Sentiong (arah Jatinegara/Bekasi, ls Pasar Senen)
    ],
  },
  "krl-B": {
    add: [["318841469", "g26-pdr"]],
    skip: [["7880147174", "g26-pdr"]],
  },
  "bsd-D1": {
    add: [["bsd-9043791388", "bsd-6745436919"]],
    skip: [],
  },
  "bsd-GS": {
    add: [["bsd-7873055803", "bsd-7873055804"]],
    skip: [],
  },
  "bsd-BA": {
    add: [["bsd-8199319767", "bsd-8199319768"]],
    skip: [],
  },
  "bsd-TB": {
    add: [["bsd-9043791389", "bsd-6745436919"]],
    skip: [],
  },
  "bsd-E1": {
    add: [["bsd-9043791389", "bsd-6745436919"]],
    skip: [],
  },
  "bsd-E2": {
    add: [["bsd-9043791389", "bsd-6745436919"]],
    skip: [],
  },
};

function getGraph(data) {
  let g = graphCache.get(data);
  if (g) return g;

  const stationById = Object.create(null);
  const lineById = Object.create(null);
  const rideAdj = Object.create(null); // stationId -> [{ to, lineId, cost }]
  const walkAdj = Object.create(null); // stationId -> [{ to, meters, cost }]

  for (const s of data.stations || []) {
    stationById[s.id] = s;
    rideAdj[s.id] = [];
    walkAdj[s.id] = [];
  }

  const addRideEdge = (u, v, line, directed = false, dirId = "") => {
    if (!stationById[u] || !stationById[v] || u === v) return;
    const meters = haversineMeters(stationById[u], stationById[v]);
    const cost = hopMinutes(line.mode, meters);
    rideAdj[u].push({ to: v, lineId: line.id, dirId, cost });
    if (!directed) {
      rideAdj[v].push({ to: u, lineId: line.id, dirId, cost });
    }
  };

  for (const l of data.lines || []) {
    lineById[l.id] = l;
    const patch = LINE_TOPOLOGY_PATCH[l.id];
    const isDirected = Boolean(patch?.directed);
    const skipSet = new Set((patch?.skip || []).flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));

    // Rute Non-BRT & Mikrotrans dengan arah terpisah (direction_id 0/1) memakai sisi searah per arah
    // agar tidak melompat antar-arah di tengah jalan.
    if (Array.isArray(l.directions) && l.directions.length > 0) {
      for (const dir of l.directions) {
        const dirStops = (dir.stations || []).filter(
          (id) => stationById[id] && isStationOperational(stationById[id])
        );
        for (let i = 0; i < dirStops.length - 1; i++) {
          addRideEdge(dirStops[i], dirStops[i + 1], l, true, String(dir.id ?? ""));
        }
      }
      continue;
    }

    // Hanya stasiun yang sudah beroperasi yang menjadi titik naik/turun & transit di graf rute
    // (kereta melintas langsung melewati stasiun yang belum beroperasi).
    const stops = (l.stations || []).filter(
      (id) => stationById[id] && isStationOperational(stationById[id])
    );
    for (let i = 0; i < stops.length - 1; i++) {
      const u = stops[i];
      const v = stops[i + 1];
      if (skipSet.has(`${u}|${v}`)) continue;
      addRideEdge(u, v, l, isDirected);
    }
    for (const [u, v] of patch?.add || []) {
      if (isStationOperational(stationById[u]) && isStationOperational(stationById[v])) {
        addRideEdge(u, v, l, isDirected);
      }
    }
    for (const [u, v] of patch?.addDirected || []) {
      if (isStationOperational(stationById[u]) && isStationOperational(stationById[v])) {
        addRideEdge(u, v, l, true);
      }
    }
  }

  // Indeks grid spasial ~660 m agar pembuatan sisi jalan kaki O(N) bahkan dengan 7.000+ plang Non-BRT/Mikrotrans
  const stations = (data.stations || []).filter((s) => isStationOperational(s));
  const grid = new Map();
  const cellKey = (cx, cy) => `${cx},${cy}`;
  for (const s of stations) {
    if (!Number.isFinite(s.lat) || !Number.isFinite(s.lng)) continue;
    const cx = Math.floor(s.lat / WALK_GRID_DEG);
    const cy = Math.floor(s.lng / WALK_GRID_DEG);
    const k = cellKey(cx, cy);
    let bucket = grid.get(k);
    if (!bucket) {
      bucket = [];
      grid.set(k, bucket);
    }
    bucket.push(s);
  }

  const queryNearby = (lat, lng, maxMeters) => {
    const out = [];
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return out;
    const cx = Math.floor(lat / WALK_GRID_DEG);
    const cy = Math.floor(lng / WALK_GRID_DEG);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const bucket = grid.get(cellKey(cx + dx, cy + dy));
        if (!bucket) continue;
        for (const s of bucket) {
          const m = haversineMeters({ lat, lng }, s);
          if (m <= maxMeters) out.push({ station: s, meters: Math.round(m) });
        }
      }
    }
    return out;
  };

  // Sisi jalan kaki global hanya menghubungkan backbone<->backbone (<=550 m) dan plang<->backbone (<=600 m);
  // tidak membuat sisi plang<->plang global agar tidak terjadi rantai jalan kaki antar-angkot.
  for (const a of stations) {
    if (!Number.isFinite(a.lat) || !Number.isFinite(a.lng)) continue;
    const aPlang = Boolean(a.isPlang || isPlangMode(a.mode));
    if (aPlang) continue; // sisi plang<->backbone ditambahkan dua arah dari sisi backbone
    const nearby = queryNearby(a.lat, a.lng, FEEDER_WALK_MAX_M);
    for (const { station: b, meters } of nearby) {
      if (b.id === a.id) continue;
      const bPlang = Boolean(b.isPlang || isPlangMode(b.mode));
      if (!bPlang) {
        if (a.id > b.id || meters > TRANSFER_WALK_MAX_M) continue;
        const cost = meters / 75 + WALK_PENALTY_MIN;
        walkAdj[a.id].push({ to: b.id, meters, cost });
        walkAdj[b.id].push({ to: a.id, meters, cost });
      } else {
        const cost = meters / 75 + WALK_PENALTY_MIN;
        walkAdj[a.id].push({ to: b.id, meters, cost });
        walkAdj[b.id].push({ to: a.id, meters, cost });
      }
    }
  }

  g = { stationById, lineById, rideAdj, walkAdj, queryNearby };
  graphCache.set(data, g);
  return g;
}

class MinHeap {
  constructor() {
    this.a = [];
  }
  push(item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].cost <= a[i].cost) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    if (!a.length) return null;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (; ;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let s = i;
        if (l < a.length && a[l].cost < a[s].cost) s = l;
        if (r < a.length && a[r].cost < a[s].cost) s = r;
        if (s === i) break;
        [a[i], a[s]] = [a[s], a[i]];
        i = s;
      }
    }
    return top;
  }
  get size() {
    return this.a.length;
  }
}

const KRL_A_AIRPORT_ID = "12035137991"; // Bandara Soekarno-Hatta

function isAirportStationId(id) {
  return id === KRL_A_AIRPORT_ID || String(id || "").startsWith("kalayang-");
}

function runDijkstra(graph, fromId, toId, blockedNodes = null, blockedLines = null) {
  const { stationById, lineById, rideAdj, walkAdj, queryNearby } = graph;
  const fromSt = stationById[fromId];
  const toSt = stationById[toId];
  if (!fromSt || !toSt) return null;

  const isAirportTrip = isAirportStationId(fromId) || isAirportStationId(toId);

  // Scope feeder Non-BRT & Mikrotrans: hanya rute yang melintasi radius <= 600 m dari titik awal atau tujuan
  const nearStartStops = new Map([[fromId, 0]]);
  const nearDestStops = new Map([[toId, 0]]);
  const nearStartFeederLines = new Set();
  const nearDestFeederLines = new Set();

  if (queryNearby) {
    for (const { station: s, meters } of queryNearby(fromSt.lat, fromSt.lng, FEEDER_WALK_MAX_M)) {
      nearStartStops.set(s.id, meters);
      for (const lid of s.lines || []) {
        if (isPlangMode(lineById[lid]?.mode)) nearStartFeederLines.add(lid);
      }
    }
    for (const { station: s, meters } of queryNearby(toSt.lat, toSt.lng, FEEDER_WALK_MAX_M)) {
      nearDestStops.set(s.id, meters);
      for (const lid of s.lines || []) {
        if (isPlangMode(lineById[lid]?.mode)) nearDestFeederLines.add(lid);
      }
    }
  }

  // Fase 0: awal / leg feeder pertama (maks 1) · Fase 1: backbone Rel/BRT · Fase 2: leg feeder akhir (maks 1)
  const startKey = `${fromId}|||0`;
  const dist = new Map([[startKey, 0]]);
  const prev = new Map();
  const pq = new MinHeap();
  pq.push({ key: startKey, st: fromId, line: "", dir: "", phase: 0, walked: false, cost: 0 });

  let goalKey = null;

  while (pq.size) {
    const cur = pq.pop();
    if (cur.cost > (dist.get(cur.key) ?? Infinity)) continue;
    if (cur.st === toId) {
      goalKey = cur.key;
      break;
    }

    for (const edge of rideAdj[cur.st] || []) {
      if (blockedNodes && edge.to !== toId && blockedNodes.has(edge.to)) continue;
      if (blockedLines && blockedLines.has(edge.lineId)) continue;

      const edgeDir = edge.dirId || "";
      const sameRide = cur.line === edge.lineId && cur.dir === edgeDir;
      const edgeMode = lineById[edge.lineId]?.mode;
      const isFeeder = isPlangMode(edgeMode);
      let nextPhase = cur.phase;
      let feederSwitchCost = null;

      if (!isFeeder) {
        if (cur.phase === 2) continue; // sudah di feeder akhir menuju tujuan
        nextPhase = 1;
      } else if (cur.phase === 0) {
        if (sameRide) {
          nextPhase = 0;
        } else if (cur.line === "") {
          if (!nearStartFeederLines.has(edge.lineId) || !nearStartStops.has(cur.st)) continue;
          nextPhase = 0;
          feederSwitchCost = FEEDER_BOARDING_PENALTY_MIN;
        } else {
          // Pindah langsung dari feeder awal ke feeder akhir (tanpa backbone) hanya bila menuju tujuan, dengan penalti tinggi
          if (!nearDestFeederLines.has(edge.lineId)) continue;
          nextPhase = 2;
          feederSwitchCost = FEEDER_TO_FEEDER_PENALTY_MIN;
        }
      } else if (cur.phase === 1) {
        if (!nearDestFeederLines.has(edge.lineId)) continue;
        nextPhase = 2;
        feederSwitchCost = FEEDER_BOARDING_PENALTY_MIN;
      } else {
        if (!sameRide) continue; // maks 1 leg feeder akhir & tidak melompat antar-arah
        nextPhase = 2;
      }

      // Pindah koridor sesama BSD Link berheadway lebih panjang daripada kereta; utamakan naik langsung bila ada
      const bsdSwitch = cur.line && cur.line.startsWith("bsd-") && edge.lineId.startsWith("bsd-");
      // KA Bandara (krl-A) bertarif premium & jadwal ke Bogor sangat terbatas (3×/hari),
      // jadi untuk perjalanan non-bandara utamakan KRL reguler sebagai rute utama, sementara
      // opsi Basoetta tetap ditawarkan secara eksplisit di findRouteOptions.
      const basoettaNonAirport = !isAirportTrip && edge.lineId === "krl-A" && cur.line !== "krl-A";
      const switchCost =
        sameRide
          ? 0
          : feederSwitchCost !== null
            ? feederSwitchCost
            : basoettaNonAirport
              ? 24
              : bsdSwitch
                ? 14
                : BOARDING_PENALTY_MIN;
      const nextCost = cur.cost + edge.cost + switchCost;
      const nextKey = `${edge.to}|${edge.lineId}|${edgeDir}|${nextPhase}`;
      if (nextCost < (dist.get(nextKey) ?? Infinity)) {
        dist.set(nextKey, nextCost);
        prev.set(nextKey, {
          fromKey: cur.key,
          type: "ride",
          from: cur.st,
          to: edge.to,
          lineId: edge.lineId,
          dirId: edgeDir,
          minutes: edge.cost,
        });
        pq.push({
          key: nextKey,
          st: edge.to,
          line: edge.lineId,
          dir: edgeDir,
          phase: nextPhase,
          walked: false,
          cost: nextCost,
        });
      }
    }

    if (!cur.walked) {
      const walkNextPhase = cur.phase === 0 && cur.line !== "" ? 1 : cur.phase;
      const pushWalk = (toSid, meters, cost) => {
        if (toSid === cur.st) return;
        if (blockedNodes && toSid !== toId && blockedNodes.has(toSid)) return;
        const nextCost = cur.cost + cost;
        const nextKey = `${toSid}|||${walkNextPhase}`;
        if (nextCost < (dist.get(nextKey) ?? Infinity)) {
          dist.set(nextKey, nextCost);
          prev.set(nextKey, {
            fromKey: cur.key,
            type: "walk",
            from: cur.st,
            to: toSid,
            meters,
            minutes: Math.max(1, Math.round(meters / 75)),
          });
          pq.push({
            key: nextKey,
            st: toSid,
            line: "",
            dir: "",
            phase: walkNextPhase,
            walked: true,
            cost: nextCost,
          });
        }
      };

      if (cur.phase !== 2) {
        for (const edge of walkAdj[cur.st] || []) {
          pushWalk(edge.to, edge.meters, edge.cost);
        }
        // Dari titik awal, izinkan jalan kaki <= 600 m menuju plang feeder terdekat
        if (cur.st === fromId && cur.phase === 0 && cur.line === "") {
          for (const [sid, meters] of nearStartStops) {
            if (sid === fromId || meters <= 0) continue;
            pushWalk(sid, meters, meters / 75 + WALK_PENALTY_MIN);
          }
        }
      }
      // Di sekitar tujuan (<= 600 m), izinkan jalan kaki akhir menuju toId
      const destMeters = nearDestStops.get(cur.st);
      if (destMeters !== undefined && cur.st !== toId) {
        pushWalk(toId, destMeters, destMeters / 75 + WALK_PENALTY_MIN);
      }
    }
  }

  if (!goalKey) return null;

  const steps = [];
  let k = goalKey;
  while (prev.has(k)) {
    const step = prev.get(k);
    steps.push(step);
    k = step.fromKey;
  }
  steps.reverse();

  const legs = [];
  for (const step of steps) {
    const last = legs[legs.length - 1];
    // Di Pasar Senen (searah ke utara), penumpang menuju timur (Bekasi/Cikarang) harus naik 1 stasiun
    // ke Kemayoran lalu pindah peron ke kereta arah timur (Kemayoran -> Gang Sentiong).
    const isKemayoranReversal =
      step.type === "ride" &&
      step.lineId === "krl-C" &&
      last &&
      last.type === "ride" &&
      last.line.id === "krl-C" &&
      last.stops.length >= 2 &&
      last.stops[last.stops.length - 2].id === KRL_C_PSE_ID &&
      last.stops[last.stops.length - 1].id === KRL_C_KMO_ID &&
      step.to === KRL_C_GST_ID;
    if (
      step.type === "ride" &&
      last &&
      last.type === "ride" &&
      last.line.id === step.lineId &&
      !isKemayoranReversal
    ) {
      last.stops.push(stationById[step.to]);
      last.minutes += step.minutes;
    } else if (step.type === "ride") {
      legs.push({
        type: "ride",
        line: lineById[step.lineId],
        stops: [stationById[step.from], stationById[step.to]],
        minutes: step.minutes,
      });
    } else {
      legs.push({
        type: "walk",
        from: stationById[step.from],
        to: stationById[step.to],
        meters: step.meters,
        minutes: step.minutes,
      });
    }
  }

  const rideLegs = legs.filter((l) => l.type === "ride");
  const totalStops = rideLegs.reduce((acc, l) => acc + Math.max(0, l.stops.length - 1), 0);
  const transfers = Math.max(0, rideLegs.length - 1);
  const totalMinutes = Math.max(
    1,
    Math.round(legs.reduce((acc, l) => acc + l.minutes, 0) + transfers * 3)
  );

  for (const leg of legs) {
    leg.minutes = Math.max(1, Math.round(leg.minutes));
  }

  return {
    sameStation: false,
    from: stationById[fromId],
    to: stationById[toId],
    totalMinutes,
    totalStops,
    transfers,
    legs,
  };
}

export function findRoute(data, fromId, toId) {
  if (!data || !fromId || !toId) return null;
  const graph = getGraph(data);
  if (
    !graph.stationById[fromId] ||
    !graph.stationById[toId] ||
    !isStationOperational(graph.stationById[fromId]) ||
    !isStationOperational(graph.stationById[toId])
  ) {
    return null;
  }
  if (fromId === toId) {
    return {
      sameStation: true,
      from: graph.stationById[fromId],
      to: graph.stationById[toId],
      totalMinutes: 0,
      totalStops: 0,
      transfers: 0,
      legs: [],
    };
  }
  return runDijkstra(graph, fromId, toId);
}

/* ─── Opsi Rute Alternatif (Loop Cikarang) & Penjadwalan Per Stasiun ─── */

const KRL_C_JNG_ID = "4797813240"; // Jatinegara
const KRL_C_KPB_ID = "5579655834"; // Kampung Bandan
const KRL_C_PSE_ID = "4849162195"; // Pasar Senen
const KRL_C_POK_ID = "4800675082"; // Pondok Jati
const KRL_C_KMT_ID = "4149249345"; // Kramat
const KRL_C_GST_ID = "4921653106"; // Gang Sentiong
const KRL_C_KMO_ID = "4899822033"; // Kemayoran
const KRL_C_RJW_ID = "4963127710"; // Rajawali
const KRL_C_MTR_ID = "7764926504"; // Matraman
const KRL_C_MRI_ID = "4815286700"; // Manggarai
const KRL_C_SUD_ID = "4925555833"; // Sudirman
const KRL_C_BNC_ID = "4908440160"; // BNI City
const KRL_C_THB_ID = "4836555990"; // Tanah Abang
const KRL_C_DU_ID = "4963295116"; // Duri
const KRL_C_AK_ID = "4961436159"; // Angke
const KRL_C_SOUTH_IDS = new Set([
  KRL_C_MTR_ID,
  KRL_C_MRI_ID,
  KRL_C_SUD_ID,
  KRL_C_BNC_ID,
  KRL_C_THB_ID,
  KRL_C_DU_ID,
  KRL_C_AK_ID,
]);
const KRL_C_NORTH_IDS = new Set([
  KRL_C_POK_ID,
  KRL_C_KMT_ID,
  KRL_C_GST_ID,
  KRL_C_PSE_ID,
  KRL_C_KMO_ID,
  KRL_C_RJW_ID,
]);
// Helper: apakah stasiun berada di segmen timur krl-C (Cikarang s.d. Jatinegara)
function isKrlCEastStation(stationId, lineById) {
  const cLine = lineById?.["krl-C"];
  const list = cLine?.stations || [];
  const jngIdx = list.indexOf(KRL_C_JNG_ID);
  const stIdx = list.indexOf(stationId);
  return jngIdx >= 0 && stIdx >= 0 && stIdx <= jngIdx;
}

// Bangun indeks pasangan kelanjutan KA (Full Racket di Kampung Bandan & catatan "Lanjut sebagai KA XXXX")
function getGapekaContinuationMap(G, RL) {
  if (!G) return null;
  if (G._contMap) return G._contMap;
  const map = new Map();

  // 1. Catatan eksplisit di relasi.js, mis. "Lanjut sebagai KA 5776 ..." atau "Lanjut sebagai KA 2124 ..."
  if (RL) {
    for (const [tid, arr] of Object.entries(RL)) {
      const ket = String(arr?.[2] || "");
      const m = ket.match(/lanjut\s+sebagai\s+KA\s+(\d+F?)/i);
      if (m) {
        map.set(String(tid), { contTid: m[1], explicitNote: ket });
      }
    }
  }

  // 2. Pasangan Full Racket lintas Cikarang di Kampung Bandan (KA ganjil tiba KPB -> KA genap lanjut jalur seberang)
  const kpbGrps = (G.stations?.[KRL_C_KPB_ID] || []).filter((g) => {
    const L = G.lintas?.[g.l];
    const raw = (L && (L.line || L.name)) || g.l;
    return raw === "krl-C";
  });
  const kpbDeps = [];
  for (const g of kpbGrps) {
    for (const [min, tid] of g.r || []) {
      const t = String(tid);
      const rl = RL && (RL[t] || RL[t.toUpperCase()]);
      kpbDeps.push({
        min,
        tid: t,
        dest: g.d,
        racket: Boolean(rl && rl[1]),
        mask: rl ? rl[3] || 0 : 0,
      });
    }
  }
  kpbDeps.sort((a, b) => a.min - b.min);

  const lastBeforeKpb = new Map();
  for (const sid of [KRL_C_AK_ID, KRL_C_RJW_ID]) {
    for (const g of G.stations?.[sid] || []) {
      const L = G.lintas?.[g.l];
      const raw = (L && (L.line || L.name)) || g.l;
      if (raw !== "krl-C" || g.d !== "Kampung Bandan") continue;
      for (const [min, tid] of g.r || []) {
        lastBeforeKpb.set(String(tid), min);
      }
    }
  }

  for (const [tid, baseMin] of lastBeforeKpb) {
    if (map.has(tid)) continue;
    const rl = RL && (RL[tid] || RL[tid.toUpperCase()]);
    if (!rl || !rl[1]) continue; // Hanya Full Racket
    const wantMask = rl[3] === 2 ? 1 : 2;
    const num = parseInt(tid, 10);
    const plus1 = Number.isFinite(num) ? String(num + 1) : "";
    let cont = kpbDeps.find(
      (x) =>
        x.tid === plus1 &&
        x.racket &&
        (x.mask & wantMask) &&
        ((x.min - baseMin + 1440) % 1440) <= 30
    );
    if (!cont) {
      cont = kpbDeps.find(
        (x) =>
          x.racket &&
          (x.mask & wantMask) &&
          ((x.min - baseMin + 1440) % 1440) >= 4 &&
          ((x.min - baseMin + 1440) % 1440) <= 18
      );
    }
    if (cont) {
      map.set(tid, {
        contTid: cont.tid,
        contDest: cont.dest,
        contVia: cont.mask & 1 ? "via Pasar Senen" : cont.mask & 2 ? "via Manggarai" : "",
        contMin: cont.min,
        contTime: clockOf(cont.min * 60),
      });
    }
  }

  G._contMap = map;
  return map;
}

const gapekaKaCache = new WeakMap();

function getGapekaKaIndex(G) {
  let idx = gapekaKaCache.get(G);
  if (idx) return idx;
  idx = new Map(); // `${lineId}|${ka}` -> Map<stationId, depMin>
  for (const [stId, groups] of Object.entries(G.stations || {})) {
    for (const g of groups) {
      const L = G.lintas[g.l];
      const rawLineId = (L && (L.line || L.name)) || g.l;
      const lineId = KRL_ALIAS_TO_ID[String(rawLineId).toLowerCase()] || rawLineId;
      for (const [min, ka] of g.r) {
        const key = `${lineId}|${ka}`;
        let stMap = idx.get(key);
        if (!stMap) {
          stMap = new Map();
          idx.set(key, stMap);
        }
        if (!stMap.has(stId)) stMap.set(stId, min);
      }
    }
  }
  gapekaKaCache.set(G, idx);
  return idx;
}

function formatDotTime(sec) {
  return clockOf(((sec % 86400) + 86400) % 86400).replace(":", ".");
}

function buildFallbackStopTimes(line, stops, startSec) {
  const out = [{ sec: startSec, time: formatDotTime(startSec), exact: false }];
  let cur = startSec;
  for (let i = 1; i < stops.length; i++) {
    const m = haversineMeters(stops[i - 1], stops[i]);
    cur += Math.round(hopMinutes(line.mode, m) * 60);
    out.push({ sec: cur, time: formatDotTime(cur), exact: false });
  }
  return out;
}

function matchGapekaSubLeg(line, stops, earliestSec, dow) {
  const G = typeof window !== "undefined" ? window.TRANSIT_GAPEKA : null;
  if (!G || !stops || stops.length < 2) return null;
  const gSt = G.stations[stops[0].id];
  if (!gSt) return null;

  const RL = typeof window !== "undefined" ? window.TRANSIT_RELASI : null;
  const kaIdx = getGapekaKaIndex(G);
  const wknd = (d) => d === 0 || d === 6;
  const lastNorm = normalize(stops[stops.length - 1].name);

  // Deteksi cabang khusus lingkar Cikarang (via Manggarai vs via Pasar Senen) agar kereta yang dipilih
  // benar-benar lewat cabang rute tersebut, bukan cabang seberangnya.
  const interiorStops = stops.slice(1, -1);
  const cWantsSouth =
    line.id === "krl-C" && interiorStops.some((s) => KRL_C_SOUTH_IDS.has(s.id));
  const cWantsNorth =
    line.id === "krl-C" && interiorStops.some((s) => KRL_C_NORTH_IDS.has(s.id));
  const cMustStopPse =
    line.id === "krl-C" && stops[stops.length - 1].id === KRL_C_PSE_ID;

  const candidates = [];
  for (const g of gSt) {
    const L = G.lintas[g.l];
    const rawLineId = (L && (L.line || L.name)) || g.l;
    const lineId = KRL_ALIAS_TO_ID[String(rawLineId).toLowerCase()] || rawLineId;
    if (lineId !== line.id) continue;

    for (const [depMin, ka] of g.r) {
      const ent = RL && (RL[ka] || RL[String(ka).toUpperCase()]);
      const ket = ent ? ent[2] : "";
      const batalAkhirPekan = ket.indexOf("Sabtu/Minggu") >= 0;

      const stMap = kaIdx.get(`${line.id}|${ka}`);
      if (!stMap) continue;

      if (cMustStopPse && !stMap.has(KRL_C_PSE_ID)) continue;

      // Pastikan cabang lingkar Cikarang cocok (via Manggarai vs via Pasar Senen)
      if (cWantsSouth && !cWantsNorth) {
        const hitsSouth = interiorStops.some((s) => {
          if (!KRL_C_SOUTH_IDS.has(s.id)) return false;
          const m = stMap.get(s.id);
          if (m === undefined) return false;
          let diff = m - depMin;
          if (diff < -720) diff += 1440;
          return diff > 0 && diff < 180;
        });
        if (!hitsSouth) continue;
      } else if (cWantsNorth && !cWantsSouth) {
        const hitsNorth = interiorStops.some((s) => {
          if (!KRL_C_NORTH_IDS.has(s.id)) return false;
          const m = stMap.get(s.id);
          if (m === undefined) return false;
          let diff = m - depMin;
          if (diff < -720) diff += 1440;
          return diff > 0 && diff < 180;
        });
        if (!hitsNorth) continue;
      }

      // Pastikan arah kereta sesuai urutan stops[0] -> stops[1..]
      let forwardOk = false;
      const checkLimit = Math.min(stops.length - 1, 3);
      for (let i = 1; i <= checkLimit; i++) {
        const nextMin = stMap.get(stops[i].id);
        if (nextMin !== undefined) {
          let diff = nextMin - depMin;
          if (diff < -720) diff += 1440;
          if (diff > 0 && diff <= 40) {
            forwardOk = true;
            break;
          }
          if (diff < 0 && diff > -60) break; // Arah berlawanan
        }
      }
      if (!forwardOk && stops.length === 2 && normalize(g.d) === lastNorm) {
        forwardOk = true;
      }
      if (!forwardOk) continue;

      // Cek apakah kereta sampai tujuan akhir leg ini (atau stasiun sebelum terminus)
      const destMatchesEnd =
        normalize(g.d) === lastNorm ||
        stMap.has(stops[stops.length - 1].id) ||
        (stops.length >= 2 &&
          stMap.has(stops[stops.length - 2].id) &&
          (() => {
            let dPrev = stMap.get(stops[stops.length - 2].id) - depMin;
            if (dPrev < -720) dPrev += 1440;
            return dPrev > 0 && dPrev < 240;
          })());

      // Uji hari ini dan besok (untuk lewat tengah malam / setelah kereta terakhir)
      for (const dayOff of [0, 1]) {
        const effDow = (dow + dayOff) % 7;
        if (batalAkhirPekan && wknd(effDow)) continue;
        const depSec = depMin * 60 + dayOff * 86400;
        if (depSec >= earliestSec - 30) {
          candidates.push({
            depSec,
            depMin,
            dayOff,
            ka: String(ka),
            dest: g.d,
            reachesEnd: destMatchesEnd,
            racket: Boolean(ent && ent[1]),
            stMap,
          });
          break;
        }
      }
    }
  }

  if (!candidates.length) return null;
  const reaching = candidates.filter((c) => c.reachesEnd);
  const pool = reaching.length ? reaching : candidates;
  pool.sort((a, b) => a.depSec - b.depSec);
  const best = pool[0];

  return buildGapekaMatch(line, stops, best);
}

function buildGapekaMatch(line, stops, best) {
  const stopTimes = [{ sec: best.depSec, time: formatDotTime(best.depSec), exact: true }];
  let prevSec = best.depSec;
  for (let i = 1; i < stops.length; i++) {
    const rawMin = best.stMap.get(stops[i].id);
    let picked = null;
    if (rawMin !== undefined) {
      let candSec = rawMin * 60 + best.dayOff * 86400;
      if (candSec < prevSec - 6 * 3600) candSec += 86400;
      if (candSec > prevSec && candSec - prevSec <= 45 * 60) {
        picked = candSec;
      }
    }
    if (picked !== null) {
      prevSec = picked;
      stopTimes.push({ sec: picked, time: formatDotTime(picked), exact: true });
    } else {
      const m = haversineMeters(stops[i - 1], stops[i]);
      prevSec += Math.round(hopMinutes(line.mode, m) * 60);
      stopTimes.push({ sec: prevSec, time: formatDotTime(prevSec), exact: false });
    }
  }

  return {
    departSec: best.depSec,
    arriveSec: stopTimes[stopTimes.length - 1].sec,
    trainId: best.ka,
    trainDest: best.dest,
    isFullRacket: best.racket,
    reachesEnd: best.reachesEnd,
    stopTimes,
    scheduleSource: "gapeka",
  };
}

function matchSynthLeg(line, stops, earliestSec, dow) {
  const TT = typeof window !== "undefined" ? window.TRANSIT_TIMETABLES : null;
  const S = TT?.synth;
  if (!S || !stops || stops.length < 2) return null;
  const idx0 = (S.index[stops[0].id] || []).filter((x) => x[0] === line.id);
  if (!idx0.length) return null;

  // Pilih arah yang offset-nya naik ke stops[1] (atau stops[k])
  let chosenDir = null;
  let off0 = 0;
  for (const [, d, o0] of idx0) {
    for (let i = 1; i < stops.length; i++) {
      const hit = (S.index[stops[i].id] || []).find((x) => x[0] === line.id && x[1] === d);
      if (hit) {
        if (hit[2] > o0) {
          chosenDir = d;
          off0 = o0;
        }
        break;
      }
    }
    if (chosenDir !== null) break;
  }
  if (chosenDir === null) return null;

  const dir = S.lines[line.id]?.dirs?.[chosenDir];
  if (!dir) return null;

  let depSec = null;
  for (const dayOff of [0, 1]) {
    const effDow = (dow + dayOff) % 7;
    const weekend = effDow === 0 || effDow === 6;
    if (dir.deps) {
      const deps = dir.deps.all || (weekend ? dir.deps.weekend : dir.deps.weekday) || [];
      for (const t0 of deps) {
        const cand = t0 + off0 + dayOff * 86400;
        if (cand >= earliestSec - 30) {
          depSec = cand;
          break;
        }
      }
    } else if (dir.win) {
      const win = dir.win.all || (weekend ? dir.win.weekend : dir.win.weekday) || [];
      for (const [s, e, hw] of win) {
        const n0 = Math.max(0, Math.ceil((earliestSec - 30 - dayOff * 86400 - off0 - s) / hw));
        const t0 = s + n0 * hw;
        if (t0 <= e) {
          const cand = t0 + off0 + dayOff * 86400;
          if (depSec === null || cand < depSec) depSec = cand;
        }
      }
    }
    if (depSec !== null) break;
  }
  if (depSec === null) return null;

  const stopTimes = [{ sec: depSec, time: formatDotTime(depSec), exact: Boolean(dir.deps) }];
  let prevSec = depSec;
  for (let i = 1; i < stops.length; i++) {
    const hit = (S.index[stops[i].id] || []).find((x) => x[0] === line.id && x[1] === chosenDir);
    if (hit && hit[2] > off0) {
      const t = depSec + (hit[2] - off0);
      prevSec = Math.max(prevSec + 60, t);
      stopTimes.push({ sec: prevSec, time: formatDotTime(prevSec), exact: Boolean(dir.deps) });
    } else {
      const m = haversineMeters(stops[i - 1], stops[i]);
      prevSec += Math.round(hopMinutes(line.mode, m) * 60);
      stopTimes.push({ sec: prevSec, time: formatDotTime(prevSec), exact: false });
    }
  }

  return {
    departSec: depSec,
    arriveSec: stopTimes[stopTimes.length - 1].sec,
    trainId: "",
    trainDest: dir.to || "",
    isFullRacket: false,
    reachesEnd: true,
    stopTimes,
    scheduleSource: dir.deps ? "timetable" : "synth",
  };
}

function scheduleRideLeg(leg, earliestSec, dow) {
  const { line, stops } = leg;
  if (line.mode === "krl") {
    // Cek Full Racket melintas Kampung Bandan (nomor KA berganti di KPB)
    const kpbIdx =
      line.id === "krl-C"
        ? stops.findIndex((s, i) => i > 0 && i < stops.length - 1 && s.id === KRL_C_KPB_ID)
        : -1;
    if (kpbIdx > 0) {
      const firstSub = matchGapekaSubLeg(line, stops.slice(0, kpbIdx + 1), earliestSec, dow);
      if (firstSub) {
        const sub2 = matchGapekaSubLeg(line, stops.slice(kpbIdx), firstSub.arriveSec + 120, dow);
        if (sub2) {
          // Cari kereta terakhir dari stasiun awal yang masih tiba di Kampung Bandan sebelum sub2 berangkat
          // agar penumpang tidak menunggu lama di Kampung Bandan (pasangan Full Racket yang tepat).
          let sub1 = firstSub;
          let probe = firstSub.departSec + 60;
          for (let tries = 0; tries < 6; tries++) {
            const later = matchGapekaSubLeg(line, stops.slice(0, kpbIdx + 1), probe, dow);
            if (!later || later.arriveSec + 120 > sub2.departSec) break;
            sub1 = later;
            probe = later.departSec + 60;
          }
          const trainId =
            sub1.trainId && sub2.trainId && sub1.trainId !== sub2.trainId
              ? `${sub1.trainId} → ${sub2.trainId}`
              : sub1.trainId || sub2.trainId;
          return {
            departSec: sub1.departSec,
            arriveSec: sub2.arriveSec,
            trainId,
            trainDest: sub2.trainDest || sub1.trainDest,
            isFullRacket: true,
            stopTimes: [...sub1.stopTimes.slice(0, -1), ...sub2.stopTimes],
            scheduleSource: "gapeka",
          };
        }
      }
    }
    const direct = matchGapekaSubLeg(line, stops, earliestSec, dow);
    if (direct) return direct;
  } else {
    const synth = matchSynthLeg(line, stops, earliestSec, dow);
    if (synth) return synth;
  }

  const stopTimes = buildFallbackStopTimes(line, stops, earliestSec);
  return {
    departSec: earliestSec,
    arriveSec: stopTimes[stopTimes.length - 1].sec,
    trainId: "",
    trainDest: stops[stops.length - 1]?.name || "",
    isFullRacket: false,
    stopTimes,
    scheduleSource: "est",
  };
}

function classifyRouteVia(route) {
  const rideLegs = route.legs.filter((l) => l.type === "ride");
  if (rideLegs.length === 1 && rideLegs[0].line?.id === "krl-A") {
    return { viaLabel: "Langsung · Basoetta", isFullRacket: false };
  }
  const cLeg = rideLegs.find((l) => l.line.id === "krl-C");
  if (cLeg) {
    const ids = new Set(cLeg.stops.map((s) => s.id));
    const hasKpb = ids.has(KRL_C_KPB_ID);
    const hasPse = cLeg.stops.some((s) => KRL_C_NORTH_IDS.has(s.id));
    const hasMri = ids.has(KRL_C_MRI_ID) || ids.has(KRL_C_MTR_ID);
    const kpbInterior = cLeg.stops.some(
      (s, i) => i > 0 && i < cLeg.stops.length - 1 && s.id === KRL_C_KPB_ID
    );
    if (kpbInterior) {
      return { viaLabel: "via Kampung Bandan (Full Racket)", isFullRacket: true };
    }
    if (hasMri) return { viaLabel: "via Manggarai", isFullRacket: false };
    if (hasPse) return { viaLabel: "via Pasar Senen", isFullRacket: false };
    if (hasKpb) return { viaLabel: "via Kampung Bandan", isFullRacket: false };
  }
  if (rideLegs.length === 1) return { viaLabel: "Langsung", isFullRacket: false };
  const hub = rideLegs[0]?.stops?.at(-1)?.name;
  return { viaLabel: hub ? `Transit ${hub}` : `${rideLegs.length - 1}× transit`, isFullRacket: false };
}

function resolveLegPlatform(boardStationId, line, stops, trainId, trainDest, lineById) {
  if (!boardStationId || !line?.id) return "";
  let viaKey = "";
  if (line.id === "krl-C") {
    const rl =
      trainId && typeof window !== "undefined" && window.TRANSIT_RELASI
        ? window.TRANSIT_RELASI[String(trainId)] ||
          window.TRANSIT_RELASI[String(trainId).toUpperCase()]
        : null;
    if (rl) {
      viaKey = rl[3] & 1 ? "via Pasar Senen" : rl[3] & 2 ? "via Manggarai" : "";
    } else if (Array.isArray(stops)) {
      if (stops.some((s) => KRL_C_NORTH_IDS.has(s.id))) viaKey = "via Pasar Senen";
      else if (stops.some((s) => KRL_C_SOUTH_IDS.has(s.id))) viaKey = "via Manggarai";
    }
  }
  const dest = trainDest || stops?.[stops.length - 1]?.name || "";
  return resolveStationPlatform(boardStationId, line.id, dest, viaKey, lineById);
}

export function scheduleRoute(route, departInfo = null, allLines = null) {
  if (!route || route.sameStation) return route;
  const baseNow = nowWIB();
  const baseSec = departInfo?.sec ?? baseNow.sec;
  const dow = departInfo?.dow ?? baseNow.dow;
  const transferBuffers = departInfo?.transferBuffers || null;
  const fallbackBufferMin = Math.max(3, Number(departInfo?.transferBufferMin) || 3);
  const fallbackStationId = departInfo?.transferBufferStationId || null;
  const lineById = Array.isArray(allLines)
    ? Object.fromEntries(allLines.map((l) => [l.id, l]))
    : null;

  let cursor = baseSec;
  let firstBoardSec = null;
  let prevWasRide = false;

  const scheduledLegs = route.legs.map((leg) => {
    if (leg.type === "walk") {
      const depSec = cursor;
      const arrSec = depSec + leg.minutes * 60;
      cursor = arrSec;
      prevWasRide = false;
      return {
        ...leg,
        departSec: depSec,
        arriveSec: arrSec,
        departTime: formatDotTime(depSec),
        arriveTime: formatDotTime(arrSec),
      };
    }

    const waitOriginSec = cursor;
    const boardStationId = leg.stops?.[0]?.id || null;
    const mappedMin =
      boardStationId && transferBuffers ? Number(transferBuffers[boardStationId]) || 0 : 0;
    const rawBufferMin =
      mappedMin > 3
        ? mappedMin
        : fallbackBufferMin > 3 && (!fallbackStationId || fallbackStationId === boardStationId)
          ? fallbackBufferMin
          : 3;
    const applyCustomBuffer = firstBoardSec !== null && rawBufferMin > 3;
    const effectiveBufferMin = applyCustomBuffer ? rawBufferMin : 3;

    if (prevWasRide) {
      cursor += effectiveBufferMin * 60; // jeda pindah peron / tunggu di stasiun transit
    } else if (applyCustomBuffer) {
      cursor += (effectiveBufferMin - 3) * 60;
    }

    // Pada koridor bersama (mis. Cikarang–Cikampek dilayani Walahar & Jatiluhur,
    // atau Dukuh Atas–Cawang dilayani LRT Bekasi & Cibubur), pilih lin dengan kereta tiba paling awal.
    let chosenLine = leg.line;
    let res = scheduleRideLeg(leg, cursor, dow);
    if (Array.isArray(allLines) && leg.stops.length >= 2) {
      for (const altLine of allLines) {
        if (altLine.id === leg.line.id || altLine.mode !== leg.line.mode) continue;
        // Hindari mengganti KRL reguler dengan KA Bandara (krl-A) secara otomatis karena tarif berbeda.
        if (altLine.id === "krl-A" && leg.line.id !== "krl-A") continue;
        const altSet = new Set(altLine.stations || []);
        if (!leg.stops.every((s) => altSet.has(s.id))) continue;
        const altRes = scheduleRideLeg({ ...leg, line: altLine }, cursor, dow);
        if (altRes.scheduleSource !== "est" && altRes.arriveSec < res.arriveSec) {
          chosenLine = altLine;
          res = altRes;
        }
      }
    }

    const waitBaseSec = applyCustomBuffer ? waitOriginSec : cursor;
    const waitMinutes = Math.max(0, Math.round((res.departSec - waitBaseSec) / 60));
    if (firstBoardSec === null) firstBoardSec = res.departSec;
    cursor = res.arriveSec;
    prevWasRide = true;

    return {
      ...leg,
      line: chosenLine,
      minutes: Math.max(1, Math.round((res.arriveSec - res.departSec) / 60)),
      departSec: res.departSec,
      arriveSec: res.arriveSec,
      departTime: formatDotTime(res.departSec),
      arriveTime: formatDotTime(res.arriveSec),
      waitMinutes,
      trainId: res.trainId,
      trainDest: res.trainDest,
      platform: resolveLegPlatform(
        boardStationId,
        chosenLine,
        leg.stops,
        res.trainId,
        res.trainDest,
        lineById
      ),
      isFullRacket: res.isFullRacket,
      stopTimes: res.stopTimes,
      scheduleSource: res.scheduleSource,
    };
  });

  const departSec = firstBoardSec ?? baseSec;
  const arriveSec = cursor;
  const waitMinutes = Math.max(0, Math.round((departSec - baseSec) / 60));
  const totalMinutes = Math.max(1, Math.round((arriveSec - departSec) / 60));
  const { viaLabel, isFullRacket } = classifyRouteVia(route);
  const hasRealSchedule = scheduledLegs.some(
    (l) => l.type === "ride" && l.scheduleSource && l.scheduleSource !== "est"
  );

  return {
    ...route,
    legs: scheduledLegs,
    totalMinutes,
    departSec,
    arriveSec,
    departTime: formatDotTime(departSec),
    arriveTime: formatDotTime(arriveSec),
    waitMinutes,
    nextDay: departSec >= 86400,
    viaLabel,
    isFullRacket: isFullRacket || scheduledLegs.some((l) => l.isFullRacket),
    hasRealSchedule,
  };
}

function routeSignature(r) {
  return r.legs
    .map((l) => (l.type === "walk" ? `W:${l.from.id}-${l.to.id}` : `${l.line.id}:${l.stops.map((s) => s.id).join(",")}`))
    .join("|");
}

function rideLineChain(r) {
  return (r.legs || [])
    .filter((l) => l.type === "ride")
    .map((l) => l.line?.id || "")
    .join(">");
}

export function findRouteOptions(data, fromId, toId, departInfo = null) {
  if (!data || !fromId || !toId) return [];
  const graph = getGraph(data);
  if (
    !graph.stationById[fromId] ||
    !graph.stationById[toId] ||
    !isStationOperational(graph.stationById[fromId]) ||
    !isStationOperational(graph.stationById[toId])
  ) {
    return [];
  }
  if (fromId === toId) {
    return [findRoute(data, fromId, toId)];
  }

  const primary = runDijkstra(graph, fromId, toId);
  if (!primary) return [];

  const rawOptions = [primary];
  const seen = new Set([routeSignature(primary)]);
  const isAirportTrip = isAirportStationId(fromId) || isAirportStationId(toId);
  const primaryUsesBasoetta = primary.legs.some((l) => l.type === "ride" && l.line.id === "krl-A");

  // Jika rute utama memakai Basoetta padahal bukan perjalanan ke/dari Bandara,
  // sertakan juga rute KRL reguler (tanpa krl-A) agar pengguna punya opsi tarif reguler & jadwal rapat.
  if (primaryUsesBasoetta && !isAirportTrip) {
    const nonBasoetta = runDijkstra(graph, fromId, toId, null, new Set(["krl-A"]));
    if (nonBasoetta && !seen.has(routeSignature(nonBasoetta))) {
      seen.add(routeSignature(nonBasoetta));
      rawOptions.push(nonBasoetta);
    }
  }

  // Sebaliknya, jika kedua stasiun dilayani langsung oleh Commuter Line Basoetta (mis. Duri -> Bogor,
  // Manggarai -> Bogor, Duri -> Depok Baru), tawarkan juga opsi langsung Basoetta.
  if (!primaryUsesBasoetta) {
    const lineA = graph.lineById["krl-A"];
    if (lineA && Array.isArray(lineA.stations)) {
      const aStops = lineA.stations.filter(
        (id) => graph.stationById[id] && isStationOperational(graph.stationById[id])
      );
      const ia = aStops.indexOf(fromId);
      const ib = aStops.indexOf(toId);
      if (ia >= 0 && ib >= 0 && ia !== ib) {
        const sliceIds = ia < ib ? aStops.slice(ia, ib + 1) : aStops.slice(ib, ia + 1).reverse();
        const stops = sliceIds.map((id) => graph.stationById[id]);
        let mins = 0;
        for (let i = 1; i < stops.length; i++) {
          mins += hopMinutes("krl", haversineMeters(stops[i - 1], stops[i]));
        }
        const directBasoetta = {
          sameStation: false,
          from: graph.stationById[fromId],
          to: graph.stationById[toId],
          totalMinutes: Math.max(1, Math.round(mins)),
          totalStops: stops.length - 1,
          transfers: 0,
          legs: [{ type: "ride", line: lineA, stops, minutes: Math.max(1, Math.round(mins)) }],
          _requireRealSchedule: true,
        };
        const sig = routeSignature(directBasoetta);
        if (!seen.has(sig)) {
          seen.add(sig);
          rawOptions.push(directBasoetta);
        }
      }
    }
  }

  // Cek alternatif lingkar Cikarang (via Manggarai <-> via Pasar Senen / Kampung Bandan Full Racket)
  const cBase = rawOptions.find((r) => r.legs.some((l) => l.type === "ride" && l.line.id === "krl-C"));
  const cLeg = cBase?.legs.find((l) => l.type === "ride" && l.line.id === "krl-C");
  if (cLeg) {
    const legIds = new Set(cLeg.stops.map((s) => s.id));
    const usesSouth = [...KRL_C_SOUTH_IDS].some((id) => legIds.has(id) && id !== fromId && id !== toId);
    const usesNorth = [...KRL_C_NORTH_IDS].some((id) => legIds.has(id) && id !== fromId && id !== toId);

    const blockSets = [];
    if (usesSouth) {
      const b = new Set([KRL_C_MTR_ID, KRL_C_MRI_ID].filter((id) => id !== fromId && id !== toId));
      if (b.size) blockSets.push({ blocked: b, expectSide: "north" });
    }
    if (usesNorth) {
      // Blokir hanya koridor Gang Sentiong–Kramat–Pondok Jati supaya rute dipaksa memutar lewat
      // Kampung Bandan. Jangan blokir Pasar Senen/Rajawali: keduanya justru jalan menuju Kampung Bandan
      // (mis. dari Pasar Senen: Pasar Senen -> Kemayoran -> Rajawali -> Kampung Bandan -> Tanah Abang ...).
      const b = new Set(
        [KRL_C_POK_ID, KRL_C_KMT_ID, KRL_C_GST_ID].filter((id) => id !== fromId && id !== toId)
      );
      if (b.size) blockSets.push({ blocked: b, expectSide: "south" });
    }

    const loopBlockedLines = new Set([
      ...(isAirportTrip ? [] : ["krl-A"]),
      ...(data.lines || []).filter((l) => isBusMode(l.mode)).map((l) => l.id),
    ]);
    for (const { blocked, expectSide } of blockSets) {
      const alt = runDijkstra(graph, fromId, toId, blocked, loopBlockedLines);
      if (!alt) continue;
      const sig = routeSignature(alt);
      if (seen.has(sig)) continue;
      if (alt.transfers > cBase.transfers + 1) continue;
      if (alt.totalMinutes > cBase.totalMinutes * 1.75 + 20) continue;
      seen.add(sig);
      // Tandai _loopAlt hanya bila benar-benar mengambil sisi lingkar seberang / Full Racket di krl-C
      // (bukan alternatif lintas moda non-loop seperti Duri -> Bogor yang beralih ke LRT).
      const altCLeg = alt.legs.find((l) => l.type === "ride" && l.line.id === "krl-C");
      const altCIds = new Set((altCLeg?.stops || []).map((s) => s.id));
      const altUsesNorth = [...KRL_C_NORTH_IDS].some((id) => altCIds.has(id) && id !== fromId && id !== toId);
      const altUsesSouth = [...KRL_C_SOUTH_IDS].some((id) => altCIds.has(id) && id !== fromId && id !== toId);
      const altVia = classifyRouteVia(alt);
      alt._loopAlt = Boolean(
        altCLeg &&
          (altVia.isFullRacket ||
            (expectSide === "north" && altUsesNorth) ||
            (expectSide === "south" && altUsesSouth))
      );
      rawOptions.push(alt);
    }
  }

  // Cek juga 1 alternatif lintas moda bila rute utama punya transit (mis. MRT+Commuter vs MRT+LRT)
  if (rawOptions.length < 3 && primary.transfers >= 1) {
    const rideLegs = primary.legs.filter((l) => l.type === "ride");
    const primaryChain = rideLineChain(primary);
    const transferStart = rideLegs[1]?.stops?.[0]?.id;
    if (transferStart && transferStart !== fromId && transferStart !== toId) {
      const alt = runDijkstra(
        graph,
        fromId,
        toId,
        new Set([transferStart]),
        isAirportTrip ? null : new Set(["krl-A"])
      );
      if (
        alt &&
        rideLineChain(alt) !== primaryChain &&
        !seen.has(routeSignature(alt)) &&
        alt.transfers <= primary.transfers + 1 &&
        alt.totalMinutes <= primary.totalMinutes * 1.6 + 15
      ) {
        seen.add(routeSignature(alt));
        rawOptions.push(alt);
      }
    }
  }

  const rawScheduled = rawOptions
    .map((r, idx) => {
      const sched = scheduleRoute(r, departInfo, data.lines);
      if (r._requireRealSchedule && !sched.hasRealSchedule) return null;
      sched.isLoopAlt = Boolean(r._loopAlt);
      return { sched, isPrimary: idx === 0 };
    })
    .filter(Boolean);

  const primarySched = rawScheduled.find((x) => x.isPrimary)?.sched || rawScheduled[0]?.sched || null;
  if (primarySched && !primarySched.isFullRacket) {
    for (const { sched } of rawScheduled) {
      if (sched !== primarySched && sched.isFullRacket) {
        sched.isLoopAlt = true;
      }
    }
  }

  const sortedScheduled = rawScheduled
    .map((x) => x.sched)
    .sort((a, b) => a.arriveSec - b.arriveSec || a.totalMinutes - b.totalMinutes);

  const dedupKeys = new Set();
  const scheduled = [];
  for (const s of sortedScheduled) {
    const key = `${rideLineChain(s)}|${s.viaLabel || ""}|${s.isLoopAlt ? 1 : 0}`;
    if (dedupKeys.has(key)) continue;
    dedupKeys.add(key);
    scheduled.push(s);
  }

  // Label Tercepat/Paling lambat hanya membandingkan pilihan moda/jalur yang benar-benar berbeda.
  // Rute memutar (isLoopAlt) tidak ikut dibandingkan dan tidak diberi label.
  for (const r of scheduled) r.speedTag = null;
  const ranked = scheduled.filter((r) => !r.isLoopAlt);

  if (ranked.length > 1) {
    const minArr = Math.min(...ranked.map((r) => r.arriveSec));
    const maxArr = Math.max(...ranked.map((r) => r.arriveSec));
    const minDur = Math.min(...ranked.map((r) => r.totalMinutes));
    const maxDur = Math.max(...ranked.map((r) => r.totalMinutes));

    for (const r of ranked) {
      const earliest = minArr < maxArr && r.arriveSec === minArr;
      const latest = minArr < maxArr && r.arriveSec === maxArr;
      const shortest = minDur < maxDur && r.totalMinutes === minDur;
      const longest = minDur < maxDur && r.totalMinutes === maxDur;

      if (earliest && (shortest || minDur === maxDur)) r.speedTag = "fastest";
      else if (earliest) r.speedTag = "earliest_arrival";
      else if (shortest) r.speedTag = "shortest_ride";
      else if (latest && (longest || minDur === maxDur)) r.speedTag = "slowest";
      else if (latest) r.speedTag = "slowest";
      else r.speedTag = null;
    }
  }

  return scheduled;
}

// Kumpulkan daftar jadwal keberangkatan yang tersedia dalam 1 hari untuk rute terpilih
// (untuk perencanaan jauh-jauh hari: mis. besok ke Karawang bisa naik 08.05, 11.03, 13.25, 15.34, dst).
export function getRouteDayDepartures(
  data,
  route,
  dow,
  {
    afterSec = 0,
    limit = 8,
    transferBuffers = null,
    transferBufferMin = 3,
    transferBufferStationId = null,
  } = {}
) {
  if (!data || !route || route.sameStation || !route.legs?.length) return [];
  const baseLines = data.lines || [];
  const byArrival = new Map(); // arriveSec -> best scheduled route (berangkat paling akhir agar minim tunggu)
  let probe = Math.max(0, afterSec);
  const maxProbe = 23 * 3600 + 55 * 60;
  const maxGuard = Math.max(120, Math.min(limit * 2, 320));
  let guard = 0;

  while (probe <= maxProbe && guard < maxGuard) {
    guard++;
    const sched = scheduleRoute(
      route,
      { sec: probe, dow, transferBuffers, transferBufferMin, transferBufferStationId },
      baseLines
    );
    if (!sched || sched.nextDay || !sched.hasRealSchedule) break;
    // Buang jadwal yang terjebak menginap di stasiun transit sampai kereta pertama esok pagi.
    if (sched.arriveSec >= 86400 && sched.arriveSec - sched.departSec > 5 * 3600) break;

    const existing = byArrival.get(sched.arriveSec);
    // Jika tiba di jam yang sama (mis. sama-sama mengejar Walahar 08.05), simpan yang berangkat lebih akhir
    // supaya tidak menunggu terlalu lama di stasiun transit.
    if (!existing || sched.departSec > existing.departSec) {
      byArrival.set(sched.arriveSec, sched);
    }

    const nextProbe = Math.max(probe + 60, sched.departSec + 60);
    if (nextProbe <= probe) break;
    probe = nextProbe;

    // Untuk koridor padat (MRT/LRT/KRL tiap 5-15 mnt) hentikan setelah cukup slot berbeda.
    if (byArrival.size >= limit && sched.totalMinutes < 150) {
      const lastRide = sched.legs.filter((l) => l.type === "ride").at(-1);
      const isSparse = lastRide && ["krl-LW", "krl-LJ", "krl-LM"].includes(lastRide.line.id);
      if (!isSparse) break;
    }
  }

  return [...byArrival.values()]
    .sort((a, b) => a.departSec - b.departSec)
    .slice(0, limit);
}

// Memotong polyline rel asli mengikuti urutan stasiun agar garis rute sejajar dengan rel.
function projectOnSegment(st, a, b) {
  const cosLat = Math.cos((st.lat * Math.PI) / 180);
  const px = st.lng * cosLat;
  const py = st.lat;
  const ax = a[1] * cosLat;
  const ay = a[0];
  const bx = b[1] * cosLat;
  const by = b[0];
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  const lat = a[0] + t * (b[0] - a[0]);
  const lng = a[1] + t * (b[1] - a[1]);
  return { t, lat, lng, dist: haversineMeters(st, { lat, lng }) };
}

function findTrackMatches(st, path, cumDist, maxDist = 350) {
  const hits = [];
  let minDist = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const p = projectOnSegment(st, path[i], path[i + 1]);
    if (p.dist < minDist) minDist = p.dist;
    if (p.dist <= maxDist) {
      const segLen = cumDist[i + 1] - cumDist[i];
      hits.push({ idx: i, pos: cumDist[i] + p.t * segLen, lat: p.lat, lng: p.lng, dist: p.dist });
    }
  }
  if (!hits.length) return [];
  const cap = Math.min(maxDist, minDist + 90);
  const kept = [];
  for (const h of hits) {
    if (h.dist > cap) continue;
    const prev = kept[kept.length - 1];
    // Gabungkan hit yang berdekatan di sepanjang rel; simpan titik paling dekat.
    if (prev && Math.abs(h.pos - prev.pos) < 250) {
      if (h.dist < prev.dist) kept[kept.length - 1] = h;
    } else {
      kept.push(h);
    }
  }
  return kept;
}

function sliceAlongPath(path, a, b) {
  const pts = [[a.lat, a.lng]];
  if (a.pos <= b.pos) {
    for (let i = a.idx + 1; i <= b.idx; i++) pts.push(path[i]);
  } else {
    for (let i = a.idx; i >= b.idx + 1; i--) pts.push(path[i]);
  }
  pts.push([b.lat, b.lng]);
  return pts;
}

export function extractLegPath(line, stops, options = {}) {
  if (!stops || stops.length < 2) return (stops || []).map((s) => [s.lat, s.lng]);
  const allPaths = (line?.paths || []).filter((p) => p && p.length >= 2);
  if (!allPaths.length) return stops.map((s) => [s.lat, s.lng]);

  // Kunci geometri ke satu direction_id / pathIdx aktif agar arah berangkat & balik tidak bercampur.
  let lockedPath = null;
  if (Number.isInteger(options?.pathIdx) && line?.paths?.[options.pathIdx]?.length >= 2) {
    lockedPath = line.paths[options.pathIdx];
  } else if (
    options?.directionId !== null &&
    options?.directionId !== undefined &&
    Array.isArray(line?.directions)
  ) {
    const matchedDir = line.directions.find((d) => String(d.id) === String(options.directionId));
    if (matchedDir && Number.isInteger(matchedDir.pathIdx) && line.paths?.[matchedDir.pathIdx]?.length >= 2) {
      lockedPath = line.paths[matchedDir.pathIdx];
    }
  } else if (Array.isArray(line?.directions) && line.directions.length > 1) {
    const stopIds = stops.map((s) => s?.id).filter(Boolean);
    let bestDir = null;
    let bestScore = -1;
    for (const d of line.directions) {
      if (!Array.isArray(d.stations) || !Number.isInteger(d.pathIdx) || !(line.paths?.[d.pathIdx]?.length >= 2)) {
        continue;
      }
      let cursor = -1;
      let matched = 0;
      for (const sid of stopIds) {
        const idx = d.stations.indexOf(sid, cursor + 1);
        if (idx >= 0) {
          cursor = idx;
          matched++;
        }
      }
      if (matched > bestScore) {
        bestScore = matched;
        bestDir = d;
      }
    }
    if (bestDir && bestScore >= Math.min(2, stopIds.length)) {
      lockedPath = line.paths[bestDir.pathIdx];
    }
  }

  const rawPaths = lockedPath ? [lockedPath] : allPaths;
  const enforceForward =
    Boolean(lockedPath) &&
    rawPaths.length === 1 &&
    ((Array.isArray(line?.directions) && line.directions.length > 0) || isBusMode(line?.mode));

  const prepared = rawPaths.map((path) => {
    const cum = new Array(path.length);
    cum[0] = 0;
    for (let i = 1; i < path.length; i++) {
      cum[i] =
        cum[i - 1] +
        haversineMeters(
          { lat: path[i - 1][0], lng: path[i - 1][1] },
          { lat: path[i][0], lng: path[i][1] }
        );
    }
    const total = cum[cum.length - 1];
    const closed =
      total > 500 &&
      haversineMeters(
        { lat: path[0][0], lng: path[0][1] },
        { lat: path[path.length - 1][0], lng: path[path.length - 1][1] }
      ) < 150;
    return { path, cum, total, closed };
  });

  const out = [];
  const appendPts = (pts) => {
    for (const pt of pts) {
      const last = out[out.length - 1];
      if (!last || Math.abs(last[0] - pt[0]) > 1e-6 || Math.abs(last[1] - pt[1]) > 1e-6) {
        out.push(pt);
      }
    }
  };

  let prevPathPos = -Infinity;

  for (let s = 0; s < stops.length - 1; s++) {
    const u = stops[s];
    const v = stops[s + 1];
    const straight = haversineMeters(u, v);
    const maxAllowed = Math.max(straight * 3.5, straight + 1500);

    let bestLen = Infinity;
    let bestPts = null;
    let bestEndPos = prevPathPos;

    for (const { path, cum, total, closed } of prepared) {
      const uHits = findTrackMatches(u, path, cum);
      if (!uHits.length) continue;
      const vHits = findTrackMatches(v, path, cum);
      if (!vHits.length) continue;

      for (const a of uHits) {
        if (enforceForward && Number.isFinite(prevPathPos) && a.pos < prevPathPos - 150) continue;
        for (const b of vHits) {
          if (enforceForward && !closed && b.pos < a.pos - 40) continue;
          const directLen = Math.abs(b.pos - a.pos);
          if (directLen < bestLen) {
            bestLen = directLen;
            bestPts = sliceAlongPath(path, a, b);
            bestEndPos = b.pos;
          }
          if (closed && !enforceForward) {
            const wrapLen = total - directLen;
            if (wrapLen < bestLen) {
              bestLen = wrapLen;
              const startEnd = { idx: 0, pos: 0, lat: path[0][0], lng: path[0][1] };
              const tailEnd = {
                idx: path.length - 2,
                pos: total,
                lat: path[path.length - 1][0],
                lng: path[path.length - 1][1],
              };
              bestPts =
                a.pos <= b.pos
                  ? [...sliceAlongPath(path, a, startEnd), ...sliceAlongPath(path, tailEnd, b)]
                  : [...sliceAlongPath(path, a, tailEnd), ...sliceAlongPath(path, startEnd, b)];
              bestEndPos = b.pos;
            }
          }
        }
      }
    }

    if (bestPts && bestLen <= maxAllowed) {
      appendPts(bestPts);
      if (enforceForward) prevPathPos = bestEndPos;
    } else {
      appendPts([
        [u.lat, u.lng],
        [v.lat, v.lng],
      ]);
    }
  }

  return out;
}

/* ───────────────── Papan Jadwal Stasiun ───────────────── */

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const HORIZON = 45 * 60;

export function nowWIB(dateInput = Date.now()) {
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(dt)
      .map((x) => [x.type, x.value])
  );
  const sec = +p.hour * 3600 + +p.minute * 60 + +p.second;
  const dow = new Date(Date.UTC(+p.year, +p.month - 1, +p.day)).getUTCDay();
  return { sec, dow, d: +p.day, m: +p.month, y: +p.year };
}

const pad2 = (n) => String(n).padStart(2, "0");
export const clockOf = (s) => `${pad2(Math.floor(s / 3600) % 24)}:${pad2(Math.floor(s / 60) % 60)}`;

function effTime(dep, nowSec) {
  if (dep >= nowSec - 30) return dep;
  if (dep >= 86400 && dep - 86400 >= nowSec - 30) return dep - 86400;
  return -1;
}

function krlStopIndex(K) {
  if (!K._idx) {
    K._idx = {};
    K.patterns.forEach((pat, p) => {
      for (let i = 0; i < pat.length; i += 2) {
        (K._idx[pat[i]] || (K._idx[pat[i]] = [])).push([p, pat[i + 1]]);
      }
    });
  }
  return K._idx;
}

const PLATFORM_DEST_ALIASES = {
  "tanjung priok": "tanjung priuk",
  "dukuh atas bni": "dukuh atas",
  "dukuh atas bank syariah indonesia": "dukuh atas",
  "lebak bulus grab": "lebak bulus",
  "lebak bulus bank syariah indonesia": "lebak bulus",
  "bundaran hi bank dki": "bundaran hi",
  "bundaran hi bank jakarta": "bundaran hi",
  "pegangsaan dua": "kelapa gading",
  "parung panjang": "parungpanjang",
  "bojong gede": "bojonggede",
  "metland telaga murni": "metland telagamurni",
  "kp bandan": "kampung bandan",
  "sudirman baru bni city": "bni city",
};

function normPlatformDest(name) {
  const n = normalize(name);
  return PLATFORM_DEST_ALIASES[n] || n;
}

export function resolveStationPlatform(stationId, lineId, dest, viaKey = "", lineById = null) {
  const P = typeof window !== "undefined" ? window.TRANSIT_PLATFORMS : null;
  const rules = P?.stations?.[stationId];
  if (!rules || !rules.length) return "";

  let cands = rules.filter((r) => r.l === lineId);
  if (!cands.length) return "";

  if (viaKey) {
    const byVia = cands.filter((r) => r.v === viaKey);
    if (byVia.length) cands = byVia;
  } else {
    const noVia = cands.filter((r) => !r.v);
    if (noVia.length) cands = noVia;
  }

  const nd = normPlatformDest(dest);
  const effectiveDest = lineId === "krl-C" && nd === "jakarta kota" ? "kampung bandan" : nd;
  const direct = cands.find((r) =>
    (r.d || []).some(
      (d) => d === effectiveDest || (effectiveDest && d && (effectiveDest.includes(d) || d.includes(effectiveDest)))
    )
  );
  if (direct) return direct.p;

  const uniquePlats = [...new Set(cands.map((r) => r.p))];
  if (uniquePlats.length === 1) return uniquePlats[0];

  // Fallback arah koridor untuk stasiun tujuan antara (mis. Depok, Serpong, Tambun)
  const line = lineById?.[lineId];
  const stIds = line?.stations;
  const allStns = typeof window !== "undefined" ? window.TRANSIT_DATA?.stations : null;
  if (Array.isArray(stIds) && Array.isArray(allStns)) {
    const curIdx = stIds.indexOf(stationId);
    if (curIdx >= 0) {
      const idxOfName = (targetNorm) => {
        for (let i = 0; i < stIds.length; i++) {
          const stObj = allStns.find((s) => s.id === stIds[i]);
          if (stObj && normPlatformDest(stObj.name) === targetNorm) return i;
        }
        return -1;
      };
      const destIdx = idxOfName(effectiveDest);
      if (destIdx >= 0 && destIdx !== curIdx) {
        const wantDir = Math.sign(destIdx - curIdx);
        const dirMatch = cands.find((r) =>
          (r.d || []).some((d) => {
            const ri = idxOfName(d);
            return ri >= 0 && Math.sign(ri - curIdx) === wantDir;
          })
        );
        if (dirMatch) return dirMatch.p;
      }
    }
  }
  return "";
}

export function getStationBoard(st, lineById, now = nowWIB()) {
  const dateLabel = `${HARI[now.dow]}, ${now.d} ${BULAN[now.m - 1]} ${now.y}`;
  if (!isStationOperational(st)) {
    return {
      dateLabel,
      hasData: false,
      operational: false,
      items: [],
      extraCount: 0,
      srcText: "",
      hasGapeka: false,
      notes: [],
    };
  }
  const groups = new Map();
  const srcs = new Set();
  const notes = new Set();

  const grp = (lineId, dest, viaKey = "") => {
    const k = `${lineId}\u0001${dest}\u0001${viaKey}`;
    let x = groups.get(k);
    if (!x) {
      x = { lineId, dest, viaKey, next: [], all: [], last: 0, lastTid: "" };
      groups.set(k, x);
    }
    return x;
  };
  const addLast = (lineId, dest, dep, tid = "", viaKey = "") => {
    const x = grp(lineId, dest, viaKey);
    if (dep > x.last) {
      x.last = dep;
      x.lastTid = tid ? String(tid) : "";
      x.lastDest = dest;
    }
  };
  const addAll = (lineId, dest, dep, tid = null, dirIdx = null, viaKey = "") => {
    const sortSec = dep < 4 * 3600 ? dep + 86400 : dep;
    grp(lineId, dest, viaKey).all.push({ depSec: sortSec, tid, dirIdx, dest });
  };
  const addNext = (lineId, dest, dep, tid, dirIdx = null, viaKey = "") => {
    const eff = effTime(dep, now.sec);
    if (eff < 0 || eff - now.sec > HORIZON) return;
    grp(lineId, dest, viaKey).next.push({ eff, tid, dirIdx, dest });
  };

  const TT = typeof window !== "undefined" ? window.TRANSIT_TIMETABLES : null;
  if (!TT) {
    return { dateLabel, items: [], extraCount: 0, srcs: [], notes: [], hasGapeka: false };
  }

  // KRL: Gapeka 2026 (SK KP-DJKA 116/2026 · berlaku 1 Des 2026)
  const G = window.TRANSIT_GAPEKA;
  const gSt = G && G.stations[st.id];
  const isEastCikarang = isKrlCEastStation(st.id, lineById);
  const isKpbStation = st.id === KRL_C_KPB_ID;
  if (gSt) {
    const RL = window.TRANSIT_RELASI;
    // shortcut: libur nasional tak dicek — butuh daftar tanggal, upgrade kalau perlu
    const wknd = (d) => d === 0 || d === 6;
    for (const g of gSt) {
      const L = G.lintas[g.l];
      const rawLineId = (L && (L.line || L.name)) || g.l;
      const lineId = KRL_ALIAS_TO_ID[String(rawLineId).toLowerCase()] || rawLineId;
      // Pisahkan grup papan keberangkatan Blue Line (krl-C) saat cabang via Manggarai & via Pasar Senen
      // bercabang/bertemu secara fisik di stasiun ini (Cikarang..Jatinegara -> KPB, atau KPB/Jatinegara -> Bekasi/Cikarang).
      const shouldSplitByVia =
        lineId === "krl-C" &&
        ((isEastCikarang && g.d === "Kampung Bandan") ||
          ((isKpbStation || st.id === KRL_C_JNG_ID) && (g.d === "Bekasi" || g.d === "Cikarang")));
      for (const r of g.r) {
        const dep = r[0] * 60;
        const ent = RL && (RL[r[1]] || RL[r[1].toUpperCase()]);
        const ket = ent ? ent[2] : "";
        const viaKey = shouldSplitByVia
          ? ent && ent[3] & 1
            ? "via Pasar Senen"
            : ent && ent[3] & 2
              ? "via Manggarai"
              : ""
          : "";
        const batalAkhirPekan = ket.indexOf("Sabtu/Minggu") >= 0;
        if (!(batalAkhirPekan && wknd(now.dow))) {
          addLast(lineId, g.d, dep, r[1], viaKey);
          addAll(lineId, g.d, dep, r[1], null, viaKey);
          addNext(lineId, g.d, dep, r[1], null, viaKey);
        }
        if (dep < 4 * 3600) {
          if (!(batalAkhirPekan && wknd((now.dow + 1) % 7))) {
            addLast(lineId, g.d, dep + 86400, r[1], viaKey);
            addNext(lineId, g.d, dep + 86400, r[1], null, viaKey);
          }
        }
      }
    }
    srcs.add("gapeka");
  }

  // KRL fallback dari snapshot KCI
  const K = TT.krl;
  if (K && !gSt) {
    const si = K.ourIdx[st.id];
    if (si !== undefined) {
      if (now.dow === 6) {
        notes.add("Sabtu memakai pola hari kerja (snapshot KCI hanya menyediakan hari kerja & Minggu).");
      }
      const day = now.dow === 0 ? "sunday" : "weekday";
      let any = false;
      for (const [p, off] of krlStopIndex(K)[si] || []) {
        for (const t of K.patTrains[day][p]) {
          const dep = t[0] + off;
          const lineId = K.lines[t[1]];
          addLast(lineId, K.dest[t[2]], dep);
          addNext(lineId, K.dest[t[2]], dep, t[3]);
          any = true;
        }
      }
      if (any) srcs.add("krl");
    }
  }

  // TransJakarta berbasis headway (tidak punya jadwal keberangkatan tetap per menit),
  // sehingga papan keberangkatan per jam tidak ditampilkan agar tidak menyesatkan.

  // Sintetis / jadwal resmi per-trip: MRT, LRT Jabodebek, LRT Jakarta, KA Bandara
  const S = TT.synth;
  if (S && S.index[st.id]) {
    let anySynth = false;
    for (const [lid, d, off] of S.index[st.id]) {
      if (lid.startsWith("krl-") && window.TRANSIT_GAPEKA) continue;
      const dir = S.lines[lid]?.dirs?.[d];
      if (!dir) continue;
      const weekend = now.dow === 0 || now.dow === 6;

      const stDepsObj = dir.byStation?.[st.id];
      if (stDepsObj || dir.deps) {
        const depsSource = stDepsObj || dir.deps;
        const depOff = stDepsObj ? 0 : off;
        const deps = depsSource.all || (weekend ? depsSource.weekend : depsSource.weekday) || [];
        if (deps.length > 0) {
          addLast(lid, dir.to, deps[deps.length - 1] + depOff);
          for (const t0 of deps) {
            addAll(lid, dir.to, t0 + depOff, null, d);
            addNext(lid, dir.to, t0 + depOff, null, d);
          }
          if (lid === "lrt-BK" || lid === "lrt-CB") srcs.add("lrt-jabodebek");
          else if (lid === "lrt-S") srcs.add("lrt-jakarta");
          else if (lid === "mrt-M") srcs.add("mrt");
          else if (lid.startsWith("kalayang-")) srcs.add("kalayang");
          else if (lid.startsWith("bsd-")) srcs.add("bsd");
          else anySynth = true;
        }
        continue;
      }

      const win = dir.win?.all || (weekend ? dir.win?.weekend : dir.win?.weekday);
      for (const [s, e, hw] of win || []) {
        addLast(lid, dir.to, s + Math.floor((e - s) / hw) * hw + off);
        for (let t0 = s, k = 0; t0 <= e && k < 400; t0 += hw, k++) {
          const dep = t0 + off;
          addAll(lid, dir.to, dep, null, d);
          addNext(lid, dir.to, dep, null, d);
        }
        if (lid.startsWith("bsd-")) srcs.add("bsd");
        else if (lid.startsWith("kalayang-")) srcs.add("kalayang");
        else anySynth = true;
      }
    }
    if (anySynth) srcs.add("synth");
  }

  // Gabungkan grup tujuan yang berbagi lin, peron/jalur, dan cabang via yang sama
  const mergedGroups = new Map();
  for (const g of groups.values()) {
    const sampleTid = g.all[0]?.tid || g.next[0]?.tid || "";
    const sampleRl =
      sampleTid && window.TRANSIT_RELASI
        ? window.TRANSIT_RELASI[String(sampleTid)] ||
        window.TRANSIT_RELASI[String(sampleTid).toUpperCase()]
        : null;
    const inferredVia =
      g.viaKey ||
      (g.lineId === "krl-C" && sampleRl
        ? sampleRl[3] & 1
          ? "via Pasar Senen"
          : sampleRl[3] & 2
            ? "via Manggarai"
            : ""
        : "");
    const platform = resolveStationPlatform(st.id, g.lineId, g.dest, inferredVia, lineById);
    const keepViaSplit = isEastCikarang && st.id !== KRL_C_JNG_ID ? g.viaKey : "";
    const mergeKey = platform
      ? `${g.lineId}\u0001P:${platform}\u0001${keepViaSplit}`
      : `${g.lineId}\u0001D:${g.dest}\u0001${g.viaKey}`;

    let m = mergedGroups.get(mergeKey);
    if (!m) {
      m = {
        lineId: g.lineId,
        viaKey: g.viaKey || (platform && g.lineId === "krl-C" ? inferredVia : ""),
        platform,
        destCounts: new Map(),
        next: [],
        all: [],
        last: 0,
        lastTid: "",
        lastDest: "",
      };
      mergedGroups.set(mergeKey, m);
    }
    const weight = g.all.length || g.next.length || 1;
    m.destCounts.set(g.dest, (m.destCounts.get(g.dest) || 0) + weight);
    m.next.push(...g.next);
    m.all.push(...g.all);
    if (g.last > m.last) {
      m.last = g.last;
      m.lastTid = g.lastTid || "";
      m.lastDest = g.lastDest || g.dest;
    }
  }

  for (const g of mergedGroups.values()) {
    g.dests = [...g.destCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([d]) => d);
    g.dest = g.dests.join(" / ");

    g.next.sort((x, y) => x.eff - y.eff);
    const seen = new Set();
    g.next = g.next.filter((r) => {
      const k = `${r.eff}|${r.tid || ""}|${r.dest || ""}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    g.all.sort((x, y) => x.depSec - y.depSec);
    const seenAll = new Set();
    g.all = g.all.filter((r) => {
      const k = `${r.depSec}|${r.tid || ""}|${r.dest || ""}`;
      if (seenAll.has(k)) return false;
      seenAll.add(k);
      return true;
    });
  }

  const nowOpSec = now.sec < 4 * 3600 ? now.sec + 86400 : now.sec;
  const contMap = getGapekaContinuationMap(window.TRANSIT_GAPEKA, window.TRANSIT_RELASI);
  const formatRow = (depSec, tid, dirIdx, lineId = "", dest = "") => {
    const mins = Math.round((depSec - now.sec) / 60);
    const tidStr = tid ? String(tid) : "";
    const rl =
      tidStr && window.TRANSIT_RELASI
        ? window.TRANSIT_RELASI[tidStr] || window.TRANSIT_RELASI[tidStr.toUpperCase()]
        : null;
    const via = !rl
      ? ""
      : rl[3] & 1
        ? "via Pasar Senen"
        : rl[3] & 2
          ? "via Manggarai"
          : rl[0] === "Kpb" || rl[0] === "Jakk"
            ? "via Kp. Bandan"
            : "";
    const cont = tidStr && contMap ? contMap.get(tidStr) || null : null;
    let ket = rl && rl[2] ? rl[2] : "";
    if (!ket && cont && cont.contTid && dest === "Kampung Bandan" && lineId === "krl-C") {
      ket = `Lanjut dari Kp. Bandan sebagai KA ${cont.contTid} tujuan ${cont.contDest}${cont.contVia ? ` (${cont.contVia})` : ""
        }`;
    } else if (ket === "Lanjut ke Stasiun Jakarta Kota") {
      ket = "Dari Kp. Bandan lanjut ke Stasiun Jakarta Kota (tidak berhenti akhir di Kp. Bandan)";
    }
    return {
      time: clockOf(depSec),
      depSec,
      dirIdx: dirIdx ?? null,
      mins,
      isNow: mins >= 0 && mins < 1,
      passed: depSec < nowOpSec - 30,
      tid: tidStr,
      dest: dest || "",
      via,
      racket: Boolean(rl && rl[1]),
      ket,
      contTid: cont?.contTid || "",
      contDest: cont?.contDest || "",
      contVia: cont?.contVia || "",
      contTime: cont?.contTime || "",
    };
  };

  const toBoardItem = (g, includeAll = false) => {
    const line = lineById[g.lineId];
    const rows = g.next
      .slice(0, 3)
      .map((r) => formatRow(r.eff, r.tid, r.dirIdx, g.lineId, r.dest || g.dest));
    const allRows = includeAll
      ? g.all.map((r) => formatRow(r.depSec, r.tid, r.dirIdx, g.lineId, r.dest || g.dest))
      : [];
    return {
      key: `${g.lineId}-${g.platform || g.dest}${g.viaKey ? `-${g.viaKey}` : ""}`,
      lineId: g.lineId,
      lineName: line ? getLineDisplayName(line) : resolveKrlMeta(g.lineId)?.name || g.lineId,
      mode: line ? line.mode : "krl",
      dest: g.dest,
      dests: g.dests,
      viaGroup: g.viaKey || "",
      platform: g.platform || "",
      firstTime: g.all.length ? clockOf(g.all[0].depSec % 86400) : "",
      lastTime: clockOf(g.last % 86400),
      lastTid: g.lastTid || "",
      lastDest: g.lastDest || g.dest,
      totalCount: g.all.length,
      rows,
      allRows,
    };
  };

  const platformSortNum = (plat) => {
    if (!plat) return Number.POSITIVE_INFINITY;
    const m = String(plat).match(/\d+/);
    return m ? parseInt(m[0], 10) : Number.POSITIVE_INFINITY;
  };

  const sortByPlatform = (a, b) =>
    platformSortNum(a.platform) - platformSortNum(b.platform) ||
    a.platform.localeCompare(b.platform) ||
    (a.next[0]?.eff ?? Number.POSITIVE_INFINITY) - (b.next[0]?.eff ?? Number.POSITIVE_INFINITY) ||
    b.all.length - a.all.length ||
    a.dest.localeCompare(b.dest);

  const list = [...mergedGroups.values()]
    .filter((g) => g.next.length)
    .sort(sortByPlatform);

  const items = list.slice(0, 12).map((g) => toBoardItem(g, false));

  const allItems = [...mergedGroups.values()]
    .filter((g) => g.all.length)
    .sort(
      (a, b) =>
        platformSortNum(a.platform) - platformSortNum(b.platform) ||
        a.platform.localeCompare(b.platform) ||
        b.all.length - a.all.length ||
        a.dest.localeCompare(b.dest)
    )
    .map((g) => toBoardItem(g, true));

  const srcBits = [];
  if (srcs.has("gapeka"))
    srcBits.push("Gapeka 2026 · SK KP-DJKA 116/2026 (PDF resmi KAI Commuter · kci.id)");
  if (srcs.has("krl")) srcBits.push("KCI via open-krl (12 Okt & 11 Okt 2026)");
  if (srcs.has("tj")) srcBits.push("GTFS resmi TransJakarta (16 Nov 2026)");
  if (srcs.has("mrt"))
    srcBits.push("jadwal resmi MRT Jakarta (jakartamrt.co.id/jadwal-keberangkatan)");
  if (srcs.has("lrt-jabodebek"))
    srcBits.push("jadwal resmi LRT Jabodebek (lrtjabodebek.kai.id/jadwal-keberangkatan)");
  if (srcs.has("lrt-jakarta"))
    srcBits.push("jadwal resmi LRT Jakarta (lrtjakarta.co.id/schedule)");
  if (srcs.has("bsd"))
    srcBits.push("jadwal rencana BSD Link (bsdcity.com · estimasi antar-halte)");
  if (srcs.has("kalayang"))
    srcBits.push("jadwal resmi Kalayang / Skytrain Soetta (airportskytrain.angkasapura2.co.id · ±13 mnt)");
  if (srcs.has("synth")) srcBits.push("jam operasi resmi operator (estimasi)");
  if (items.some((g) => g.platform) || allItems.some((g) => g.platform))
    srcBits.push("jalur/peron dari Wikipedia ID");

  return {
    dateLabel,
    hasData: groups.size > 0,
    items,
    allItems,
    extraCount: Math.max(0, list.length - 12),
    srcText: srcBits.join(" · "),
    hasGapeka: srcs.has("gapeka"),
    notes: [...notes],
  };
}

function gapekaTrainIndex(G) {
  if (!G) return null;
  if (!G._trainIdx) {
    const idx = Object.create(null);
    for (const [sid, grps] of Object.entries(G.stations || {})) {
      for (const grp of grps) {
        const L = G.lintas?.[grp.l];
        const rawLineId = (L && (L.line || L.name)) || grp.l || "";
        const lineId = KRL_ALIAS_TO_ID[String(rawLineId).toLowerCase()] || rawLineId;
        const dest = grp.d || "";
        for (const row of grp.r || []) {
          const tid = String(row[1]);
          (idx[tid] || (idx[tid] = [])).push({ sid, min: row[0], lineId, dest });
        }
      }
    }
    G._trainIdx = idx;
  }
  return G._trainIdx;
}

function canonicalStationKey(name) {
  return normalize(name).replace(/\bpriok\b/g, "priuk");
}

/**
 * Bangun peta urutan indeks koridor yang valid dari `startId` ke `destId` untuk jalur linear/bercabang.
 * Mengembalikan `null` untuk jalur loop (mis. `krl-C` atau shuttle loop BSD Link) atau bila ujung tidak cocok.
 */
function buildTripCorridorOrder(line, startId, destId) {
  const stIds = line?.stations;
  if (!Array.isArray(stIds) || stIds.length < 2 || !startId || !destId || startId === destId) {
    return null;
  }
  // Jalur loop (Cikarang Loop & shuttle loop BSD Link) memiliki lebih dari satu lintasan valid.
  if (line.id === "krl-C" || line.mode === "bsd") return null;

  let seq = stIds;
  // Cabang Nambo pada Lin Bogor (krl-B): Citayam (318841469) bercabang ke Bogor vs Pondok Rajeg..Nambo.
  if (line.id === "krl-B") {
    const citayamIdx = stIds.indexOf("318841469");
    const namboStartIdx = stIds.indexOf("g26-pdr");
    if (citayamIdx >= 0 && namboStartIdx > citayamIdx) {
      const startRaw = stIds.indexOf(startId);
      const destRaw = stIds.indexOf(destId);
      const usesNamboBranch = startRaw >= namboStartIdx || destRaw >= namboStartIdx;
      seq = usesNamboBranch
        ? [...stIds.slice(0, citayamIdx + 1), ...stIds.slice(namboStartIdx)]
        : stIds.slice(0, namboStartIdx);
    }
  }

  const iStart = seq.indexOf(startId);
  const iDest = seq.indexOf(destId);
  if (iStart < 0 || iDest < 0 || iStart === iDest) return null;

  const step = iDest > iStart ? 1 : -1;
  const order = new Map();
  for (let i = iStart, pos = 0; ; i += step, pos++) {
    order.set(seq[i], pos);
    if (i === iDest) break;
  }
  return order;
}

function matchStationOnLine(name, line, stationById) {
  const nq = canonicalStationKey(name);
  if (!nq) return null;
  const matchIn = (candidates) => {
    const exact = candidates.find((s) => canonicalStationKey(s.name) === nq);
    if (exact) return exact;
    const compact = nq.replace(/\s+/g, "");
    const bySub =
      candidates.find((s) => canonicalStationKey(s.name).replace(/\s+/g, "") === compact) ||
      candidates.find(
        (s) => canonicalStationKey(s.name).includes(nq) || nq.includes(canonicalStationKey(s.name))
      );
    if (bySub) return bySub;
    // Cocokkan 2 kata awal (mis. "Dukuh Atas BNI" <-> "Dukuh Atas Bank Syariah Indonesia")
    const prefix2 = nq.split(" ").slice(0, 2).join(" ");
    if (prefix2.length >= 6) {
      return candidates.find((s) => canonicalStationKey(s.name).startsWith(prefix2)) || null;
    }
    return null;
  };
  const lineCandidates = (line?.stations || []).map((id) => stationById[id]).filter(Boolean);
  const onLine = matchIn(lineCandidates);
  if (onLine) return onLine;
  // Fallback ke seluruh stasiun operasional (mis. KA 6089/6091/6093 Cikarang yang lanjut ke Jakarta Kota)
  const allOps = Object.values(stationById || []).filter((s) => s && isStationOperational(s));
  return matchIn(allOps);
}

// Bangun urutan jadwal pemberhentian dari stasiun saat ini hingga stasiun akhir kereta/bus
// untuk ditampilkan saat pengguna mengetuk salah satu baris keberangkatan di papan stasiun.
export function getDepartureTripStops(station, row, group, { stationById = {}, lineById = {} } = {}) {
  if (!station || !row || !group) return null;
  const line = lineById[group.lineId] || null;
  const speedKmh =
    line?.mode === "mrt" ? 45 : line?.mode === "lrt-jabodebek" ? 45 : line?.mode === "bsd" ? 22 : 42;
  const estimateHopSec = (a, b) => {
    if (!a || !b) return 180;
    const m = haversineMeters(a, b);
    return Math.max(120, Math.round(m / ((speedKmh * 1000) / 3600) + 35));
  };

  // 1. KRL / Commuter Line via Gapeka 2026 (memiliki nomor KA)
  const G = typeof window !== "undefined" ? window.TRANSIT_GAPEKA : null;
  const destName = row.dest || group.dest;
  const destSt = matchStationOnLine(destName, line, stationById);
  const corridorOrder = buildTripCorridorOrder(line, station.id, destSt?.id);
  const lineStationSet = Array.isArray(line?.stations) && line.stations.length ? new Set(line.stations) : null;
  const destKey = canonicalStationKey(destName);
  const isPlausibleHop = (prevStop, nextSt, nextSec) => {
    if (!prevStop) return true;
    const dt = nextSec - prevStop.sec;
    if (dt < 0) return false;
    const maxHopSec = Math.max(45 * 60, estimateHopSec(prevStop.station, nextSt) * 3);
    return dt <= maxHopSec;
  };

  if (row.tid && G) {
    const idx = gapekaTrainIndex(G);
    const allHits = idx?.[String(row.tid)] || idx?.[String(row.tid).toUpperCase()];
    // Kunci ke satu perjalanan pada jalur (lineId) dan tujuan (dest) yang sama
    const rawHits = (allHits || []).filter((h) => {
      if (group.lineId && h.lineId && h.lineId !== group.lineId) return false;
      if (destKey && h.dest && canonicalStationKey(h.dest) !== destKey) return false;
      return true;
    });
    if (rawHits.length > 0) {
      const startMin = Math.round((row.depSec || 0) / 60) % 1440;
      const normalized = rawHits
        .map((h) => {
          let m = h.min;
          if (m < startMin - 360) m += 1440;
          return { sid: h.sid, min: m };
        })
        .sort((a, b) => a.min - b.min);

      let startIdx = normalized.findIndex(
        (h) => h.sid === station.id && Math.abs(h.min - startMin) <= 3
      );
      if (startIdx < 0) startIdx = normalized.findIndex((h) => h.sid === station.id);
      if (startIdx >= 0) {
        const seen = new Set();
        const stops = [];
        let lastCorridorPos = -1;
        for (let i = startIdx; i < normalized.length; i++) {
          const h = normalized[i];
          if (seen.has(h.sid)) continue;
          const st = stationById[h.sid];
          if (!st || !isStationOperational(st)) continue;

          // Tolak stasiun di luar koridor jalur (kecuali tujuan lanjutan eksplisit, mis. Jakarta Kota dari KPB)
          if (lineStationSet && !lineStationSet.has(h.sid) && h.sid !== destSt?.id) continue;

          // Kunci pada segmen & arah koridor yang valid (asal -> tujuan), tanpa berbalik arah
          if (corridorOrder) {
            const pos = corridorOrder.get(h.sid);
            if (pos === undefined || pos <= lastCorridorPos) continue;
          }

          const sec = h.min * 60;
          const prevStop = stops.length > 0 ? stops[stops.length - 1] : null;
          if (prevStop && !isPlausibleHop(prevStop, st, sec)) continue;

          seen.add(h.sid);
          if (corridorOrder) lastCorridorPos = corridorOrder.get(h.sid);
          stops.push({
            station: st,
            sec,
            time: clockOf(sec),
            exact: true,
          });
          if (destSt && h.sid === destSt.id) break;
        }

        // Lengkapi stasiun tujuan akhir kereta (di Gapeka stasiun akhir tidak punya baris keberangkatan)
        if (destSt && !seen.has(destSt.id) && stops.length > 0) {
          const prev = stops[stops.length - 1];
          // Segmen Kampung Bandan -> Jakarta Kota ~5 menit (sesuai Gapeka 2026: 22.00->22.05, 23.39->23.44)
          const isKpbToJakk = prev.station.id === KRL_C_KPB_ID && normalize(destSt.name) === "jakarta kota";
          const arrSec = prev.sec + (isKpbToJakk ? 5 * 60 : estimateHopSec(prev.station, destSt));
          stops.push({
            station: destSt,
            sec: arrSec,
            time: clockOf(arrSec),
            exact: false,
            continuationStop: isKpbToJakk,
          });
        }

        const contMap = getGapekaContinuationMap(G, window.TRANSIT_RELASI);
        const contRaw = contMap?.get(String(row.tid)) || null;
        const continuation =
          contRaw && contRaw.contTid
            ? {
              tid: contRaw.contTid,
              dest: contRaw.contDest || "",
              via: contRaw.contVia || "",
              time: contRaw.contTime || "",
              note:
                contRaw.explicitNote ||
                `Lanjut dari Kampung Bandan sebagai KA ${contRaw.contTid} tujuan ${contRaw.contDest}${contRaw.contVia ? ` (${contRaw.contVia})` : ""
                }`,
            }
            : null;

        if (stops.length >= 2) {
          return {
            line,
            stops,
            continuation,
            route: line
              ? { legs: [{ type: "ride", line, stops: stops.map((s) => s.station) }] }
              : null,
          };
        }
      }
    }
  }

  // 2. MRT, LRT Jabodebek, LRT Jakarta, BSD Link via TT.synth
  const TT = typeof window !== "undefined" ? window.TRANSIT_TIMETABLES : null;
  const S = TT?.synth;
  if (S?.index && row.dirIdx !== null && row.dirIdx !== undefined) {
    const startEntry = (S.index[station.id] || []).find(
      ([lid, d]) => lid === group.lineId && d === row.dirIdx
    );
    if (startEntry) {
      const startOff = startEntry[2];
      const matches = [];
      for (const [sid, entries] of Object.entries(S.index)) {
        const hit = entries.find(([lid, d]) => lid === group.lineId && d === row.dirIdx);
        if (!hit || hit[2] < startOff) continue;
        const st = stationById[sid];
        if (!st || !isStationOperational(st)) continue;
        if (lineStationSet && !lineStationSet.has(sid) && sid !== destSt?.id) continue;
        matches.push({ station: st, off: hit[2] });
      }
      matches.sort((a, b) => a.off - b.off);
      const seen = new Set();
      const stops = [];
      let lastCorridorPos = -1;
      for (const m of matches) {
        if (seen.has(m.station.id)) continue;
        if (corridorOrder) {
          const pos = corridorOrder.get(m.station.id);
          if (pos === undefined || pos <= lastCorridorPos) continue;
        }
        const sec = (row.depSec || 0) + (m.off - startOff);
        const prevStop = stops.length > 0 ? stops[stops.length - 1] : null;
        if (prevStop && !isPlausibleHop(prevStop, m.station, sec)) continue;
        seen.add(m.station.id);
        if (corridorOrder) lastCorridorPos = corridorOrder.get(m.station.id);
        stops.push({
          station: m.station,
          sec,
          time: clockOf(sec),
          exact: true,
        });
        if (destSt && m.station.id === destSt.id) break;
      }
      // Lengkapi stasiun tujuan akhir (di TT.synth, stasiun akhir arah tersebut tidak masuk indeks keberangkatan)
      if (destSt && !seen.has(destSt.id) && stops.length > 0) {
        const prev = stops[stops.length - 1];
        const arrSec = prev.sec + estimateHopSec(prev.station, destSt);
        stops.push({
          station: destSt,
          sec: arrSec,
          time: clockOf(arrSec),
          exact: false,
        });
      }
      if (stops.length >= 2) {
        return {
          line,
          stops,
          route: line
            ? { legs: [{ type: "ride", line, stops: stops.map((s) => s.station) }] }
            : null,
        };
      }
    }
  }

  return null;
}

export function getLineSchedule(lineId) {
  const SCHED = typeof window !== "undefined" ? window.TRANSIT_SCHEDULES : null;
  if (!SCHED || !SCHED[lineId]) return null;
  const sched = SCHED[lineId];
  if (!Array.isArray(sched.groups) || !sched.groups.length) return null;
  return {
    ...sched,
    disclaimer: (SCHED._meta && SCHED._meta.disclaimer) || "Jadwal rencana, bukan realtime.",
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Tarif & ketentuan saldo minimum tap-in kartu prepaid tiap moda / layanan
// ─────────────────────────────────────────────────────────────────────────────

export const FARE_INFO = {
  mrt: {
    id: "mrt",
    label: "MRT Jakarta",
    fareSummary: "Rp 3.000 – Rp 14.000",
    fareDetail: "Tarif berbasis jarak antarstasiun (Lebak Bulus – Bundaran HI maks Rp 14.000).",
    minFare: 3000,
    maxFare: 14000,
    isFree: false,
    tapPolicy: "prepaid", // "prepaid" | "kmt-or-ticket" | "ticket-only" | "no-tap"
    requiresCardTap: true,
    tapLabel: "Tap-in & tap-out kartu prepaid",
    minBalance: 14000,
    minBalanceLabel: "Rp 14.000",
    roundTripFareSummary: "Rp 6.000 – Rp 28.000",
    roundTripSafeBalanceLabel: "Rp 17.000 – Rp 28.000",
    cards: ["e-Money", "Flazz", "Brizzi", "TapCash", "JakCard / JakLingko"],
    note: "Gate menolak tap-in jika saldo di bawah Rp 14.000 meski perjalanan dekat. Berlaku Tarif Integrasi JakLingko maks Rp 10.000 jika transit dengan LRT Jakarta / TransJakarta (≤180 mnt, kartu sudah diaktivasi).",
  },
  krl: {
    id: "krl",
    label: "Commuter Line Jabodetabek",
    fareSummary: "Mulai Rp 3.000",
    fareDetail: "Rp 3.000 untuk 25 km pertama + Rp 1.000 tiap kelipatan 10 km berikutnya.",
    minFare: 3000,
    maxFare: null,
    isFree: false,
    tapPolicy: "prepaid",
    requiresCardTap: true,
    tapLabel: "Tap-in & tap-out kartu prepaid / KMT",
    minBalance: 5000,
    minBalanceLabel: "Rp 5.000",
    roundTripFareSummary: "Mulai Rp 6.000",
    roundTripSafeBalanceLabel: "Mulai Rp 8.000",
    cards: ["KMT", "e-Money", "Flazz", "Brizzi", "TapCash"],
    note: "Saldo minimum Rp 5.000 untuk buka gate tap-in. Transit antar lin KRL Jabodetabek di dalam area berbayar (tanpa keluar gate) dihitung 1 tarif perjalanan.",
  },
  "krl-A": {
    id: "krl-A",
    label: "Commuter Line Basoetta",
    fareSummary: "Rp 10.000 – Rp 70.000",
    fareDetail:
      "Dalam kota (Manggarai/BNI City/Duri) Rp 10.000 · Batu Ceper–Bandara Rp 35.000 · Rawa Buaya–Bandara Rp 40.000 · Manggarai/BNI City/Duri–Bandara Rp 70.000 (promo Bogor/Depok–Bandara Rp 85.000).",
    minFare: 10000,
    maxFare: 70000,
    isFree: false,
    tapPolicy: "kmt-or-ticket",
    requiresCardTap: false,
    tapLabel: "KMT Tap & Go atau tiket QR (tanpa tap kartu bank)",
    minBalance: 70000,
    minBalanceLabel: "Rp 70.000 (khusus KMT)",
    roundTripFareSummary: "Rp 20.000 – Rp 140.000",
    roundTripSafeBalanceLabel: "Rp 80.000 – Rp 140.000 (khusus KMT)",
    cards: ["KMT (Tap & Go)", "Tiket Access by KAI / C-Access / Vending Machine"],
    note: "Kartu prepaid bank (e-Money, Brizzi, Flazz, TapCash) tidak dipakai tap langsung di gate—beli tiket lewat Access by KAI, C-Access, atau vending machine stasiun. Tap langsung di gate khusus KMT dengan saldo min Rp 70.000.",
  },
  "krl-LM": {
    id: "krl-LM",
    label: "Commuter Line Merak",
    fareSummary: "Rp 3.000",
    fareDetail: "Tarif flat KA Lokal Ekonomi (Rangkasbitung – Merak).",
    minFare: 3000,
    maxFare: 3000,
    isFree: false,
    tapPolicy: "ticket-only",
    requiresCardTap: false,
    tapLabel: "Tidak perlu kartu untuk tap",
    minBalance: null,
    minBalanceLabel: "Tidak perlu kartu untuk tap",
    roundTripFareSummary: "Rp 6.000 (2× tiket)",
    roundTripSafeBalanceLabel: "Tidak perlu kartu untuk tap",
    cards: [],
    note: "KA Lokal tidak menerima tap KMT maupun kartu prepaid bank (e-Money, Brizzi, Flazz, TapCash). Wajib pesan tiket di aplikasi Access by KAI (menu Local Train, mulai H-7) atau loket go-show.",
  },
  "krl-LJ": {
    id: "krl-LJ",
    label: "Commuter Line Jatiluhur",
    fareSummary: "Rp 3.000",
    fareDetail: "Tarif flat KA Lokal Ekonomi (Cikarang – Cikampek).",
    minFare: 3000,
    maxFare: 3000,
    isFree: false,
    tapPolicy: "ticket-only",
    requiresCardTap: false,
    tapLabel: "Tidak perlu kartu untuk tap",
    minBalance: null,
    minBalanceLabel: "Tidak perlu kartu untuk tap",
    roundTripFareSummary: "Rp 6.000 (2× tiket)",
    roundTripSafeBalanceLabel: "Tidak perlu kartu untuk tap",
    cards: [],
    note: "KA Lokal tidak menerima tap KMT maupun kartu prepaid bank (e-Money, Brizzi, Flazz, TapCash). Wajib pesan tiket di aplikasi Access by KAI (menu Local Train, mulai H-7) atau loket go-show.",
  },
  "krl-LW": {
    id: "krl-LW",
    label: "Commuter Line Walahar",
    fareSummary: "Rp 4.000",
    fareDetail: "Tarif flat KA Lokal Ekonomi (Cikarang – Purwakarta).",
    minFare: 4000,
    maxFare: 4000,
    isFree: false,
    tapPolicy: "ticket-only",
    requiresCardTap: false,
    tapLabel: "Tidak perlu kartu untuk tap",
    minBalance: null,
    minBalanceLabel: "Tidak perlu kartu untuk tap",
    roundTripFareSummary: "Rp 8.000 (2× tiket)",
    roundTripSafeBalanceLabel: "Tidak perlu kartu untuk tap",
    cards: [],
    note: "KA Lokal tidak menerima tap KMT maupun kartu prepaid bank (e-Money, Brizzi, Flazz, TapCash). Wajib pesan tiket di aplikasi Access by KAI (menu Local Train, mulai H-7) atau loket go-show.",
  },
  "lrt-jabodebek": {
    id: "lrt-jabodebek",
    label: "LRT Jabodebek",
    fareSummary: "Rp 5.000 – Rp 20.000",
    fareDetail:
      "Rp 5.000 (1 km pertama) + Rp 700/km · Maks Rp 20.000 jam sibuk hari kerja (06.00–08.59 & 16.00–19.59), maks Rp 10.000 di luar jam sibuk & akhir pekan/libur.",
    minFare: 5000,
    maxFare: 20000,
    isFree: false,
    tapPolicy: "prepaid",
    requiresCardTap: true,
    tapLabel: "Tap-in & tap-out kartu prepaid / KMT",
    minBalance: 10000,
    minBalanceLabel: "Rp 10.000",
    roundTripFareSummary: "Rp 10.000 – Rp 40.000",
    roundTripSafeBalanceLabel: "Rp 15.000 – Rp 40.000",
    cards: ["KMT", "e-Money", "Flazz", "Brizzi", "TapCash", "JakCard"],
    note: "Saldo minimum tap-in Rp 10.000 untuk kartu prepaid/KMT (Rp 20.000 untuk LinkAja). Untuk jarak jauh saat jam sibuk, disarankan saldo ≥ Rp 20.000 agar lancar saat tap-out.",
  },
  "lrt-jakarta": {
    id: "lrt-jakarta",
    label: "LRT Jakarta",
    fareSummary: "Rp 5.000",
    fareDetail: "Tarif flat satu kali perjalanan sepanjang rute operasional.",
    minFare: 5000,
    maxFare: 5000,
    isFree: false,
    tapPolicy: "prepaid",
    requiresCardTap: true,
    tapLabel: "Tap-in & tap-out kartu prepaid",
    minBalance: 8500,
    minBalanceLabel: "Rp 8.500",
    roundTripFareSummary: "Rp 10.000",
    roundTripSafeBalanceLabel: "Rp 13.500",
    cards: ["e-Money", "Flazz", "Brizzi", "TapCash", "JakCard / JakLingko"],
    note: "Saldo minimum sistem gate Rp 8.500. Berlaku Tarif Integrasi JakLingko maks Rp 10.000 jika transit dengan MRT Jakarta / TransJakarta (≤180 mnt, kartu sudah diaktivasi).",
  },
  kalayang: {
    id: "kalayang",
    label: "Kalayang Bandara Soetta",
    fareSummary: "Rp 0 (Gratis)",
    fareDetail:
      "Gratis sepenuhnya (Rp 0) untuk penumpang dan pengunjung Bandara Internasional Soekarno-Hatta.",
    minFare: 0,
    maxFare: 0,
    isFree: true,
    tapPolicy: "no-tap",
    requiresCardTap: false,
    tapLabel: "Tidak perlu kartu untuk tap",
    minBalance: null,
    minBalanceLabel: "Tidak perlu kartu untuk tap",
    roundTripFareSummary: "Rp 0 (Gratis)",
    roundTripSafeBalanceLabel: "Tidak perlu kartu untuk tap",
    cards: [],
    note: "Tidak perlu tiket maupun kartu prepaid (e-Money/Brizzi). Langsung naik di peron lantai 2 (Jalur A / Jalur B) di Terminal 1, Stasiun KA Bandara, Terminal 2, atau Terminal 3.",
  },
  bsd: {
    id: "bsd",
    label: "BSD Link",
    fareSummary: "Rp 0 (Gratis)",
    fareDetail: "Gratis sepenuhnya (Rp 0) untuk seluruh koridor shuttle BSD Link.",
    minFare: 0,
    maxFare: 0,
    isFree: true,
    tapPolicy: "no-tap",
    requiresCardTap: false,
    tapLabel: "Tidak perlu kartu untuk tap",
    minBalance: null,
    minBalanceLabel: "Tidak perlu kartu untuk tap",
    roundTripFareSummary: "Rp 0 (Gratis)",
    roundTripSafeBalanceLabel: "Tidak perlu kartu untuk tap",
    cards: [],
    note: "Tidak perlu kartu prepaid (e-Money/Brizzi) maupun scan aplikasi untuk naik. Langsung tunggu di halte resmi atau Terminal Intermoda BSD.",
  },
  tj: {
    id: "tj",
    label: "TransJakarta",
    fareSummary: "Rp 3.500 (Rp 2.000 pagi)",
    fareDetail: "Rp 3.500 reguler (07.01–04.59 WIB) · Rp 2.000 tarif pagi (05.00–07.00 WIB). Mikrotrans Rp 0 (wajib tap).",
    minFare: 2000,
    maxFare: 3500,
    isFree: false,
    tapPolicy: "prepaid",
    requiresCardTap: true,
    tapLabel: "Tap-in & tap-out kartu prepaid",
    minBalance: 5000,
    minBalanceLabel: "Rp 5.000",
    roundTripFareSummary: "Rp 7.000",
    roundTripSafeBalanceLabel: "Rp 8.500",
    cards: ["e-Money", "Flazz", "Brizzi", "TapCash", "JakCard / JakLingko"],
    note: "Wajib 1 kartu untuk 1 penumpang serta tap-in & tap-out agar kartu tidak terblokir.",
  },
  "tj-lintas": {
    id: "tj-lintas",
    label: "BRT Lintas Koridor",
    fareSummary: "Rp 3.500 (Rp 2.000 pagi)",
    fareDetail: "Tarif BRT TransJakarta Rp 3.500 reguler (07.01–04.59 WIB) · Rp 2.000 tarif pagi (05.00–07.00 WIB). Transit di dalam halte BRT tanpa bayar ulang.",
    minFare: 2000,
    maxFare: 3500,
    isFree: false,
    tapPolicy: "prepaid",
    requiresCardTap: true,
    tapLabel: "Tap-in & tap-out gate halte BRT",
    minBalance: 5000,
    minBalanceLabel: "Rp 5.000",
    roundTripFareSummary: "Rp 7.000",
    roundTripSafeBalanceLabel: "Rp 8.500",
    cards: ["e-Money", "Flazz", "Brizzi", "TapCash", "JakCard / JakLingko"],
    note: "Singgah di halte BRT TransJakarta; wajib tap-in & tap-out di gate halte.",
  },
  nonbrt: {
    id: "nonbrt",
    label: "Non-BRT Reguler",
    fareSummary: "Rp 3.500 (wajib tap)",
    fareDetail: "Tarif Non-BRT Reguler Rp 3.500 (Rp 2.000 pukul 05.00–07.00 WIB). Wajib tap-in & tap-out kartu uang elektronik pada mesin TOB di bus.",
    minFare: 2000,
    maxFare: 3500,
    isFree: false,
    tapPolicy: "prepaid",
    requiresCardTap: true,
    tapLabel: "Tap-in & tap-out di mesin TOB bus",
    minBalance: 5000,
    minBalanceLabel: "Rp 5.000",
    roundTripFareSummary: "Rp 7.000",
    roundTripSafeBalanceLabel: "Rp 8.500",
    cards: ["e-Money", "Flazz", "Brizzi", "TapCash", "JakCard / JakLingko"],
    note: "Wajib 1 kartu untuk 1 penumpang serta tap-in & tap-out di mesin Tap-On-Bus (TOB) agar kartu tidak terblokir.",
  },
  mikrotrans: {
    id: "mikrotrans",
    label: "Mikrotrans",
    fareSummary: "Gratis (Rp 0 · wajib tap)",
    fareDetail: "Tarif Mikrotrans JakLingko Rp 0 (gratis), wajib tap-in & tap-out kartu uang elektronik / JakLingko saat naik dan turun.",
    minFare: 0,
    maxFare: 0,
    isFree: true,
    tapPolicy: "prepaid",
    requiresCardTap: true,
    tapLabel: "Wajib tap-in & tap-out di mesin TOB (Rp 0)",
    minBalance: 0,
    minBalanceLabel: "Rp 0 (wajib tap kartu)",
    roundTripFareSummary: "Gratis (Rp 0 · wajib tap)",
    roundTripSafeBalanceLabel: "Rp 0 (wajib tap kartu)",
    cards: ["JakLingko", "e-Money", "Flazz", "Brizzi", "TapCash", "JakCard"],
    note: "Meskipun tarif Rp 0, penumpang tetap wajib melakukan tap-in & tap-out pada mesin TOB di dalam armada Mikrotrans.",
  },
  tjb: {
    id: "tjb",
    label: "TransJabodetabek",
    fareSummary: "Rp 3.500 (Rp 2.000 pagi)",
    fareDetail: "Tarif sama dengan TransJakarta: Rp 3.500 reguler (07.01–04.59 WIB) · Rp 2.000 tarif pagi (05.00–07.00 WIB).",
    minFare: 2000,
    maxFare: 3500,
    isFree: false,
    tapPolicy: "prepaid",
    requiresCardTap: true,
    tapLabel: "Tap-in & tap-out di mesin TOB bus",
    minBalance: 5000,
    minBalanceLabel: "Rp 5.000",
    roundTripFareSummary: "Rp 7.000",
    roundTripSafeBalanceLabel: "Rp 8.500",
    cards: ["e-Money", "Flazz", "Brizzi", "TapCash", "JakCard / JakLingko"],
    note: "Tap-in & tap-out pada mesin Tap-On-Bus (TOB) di dalam bus atau gate halte BRT saat transit.",
  },
  royaltrans: {
    id: "royaltrans",
    label: "Royaltrans",
    fareSummary: "Rp 20.000",
    fareDetail: "Tarif bus premium komersial non-subsidi Rp 20.000 flat sekali jalan (tanpa potongan tarif pagi).",
    minFare: 20000,
    maxFare: 20000,
    isFree: false,
    tapPolicy: "prepaid",
    requiresCardTap: true,
    tapLabel: "Tap-in kartu prepaid / pesan kursi di aplikasi TJ",
    minBalance: 20000,
    minBalanceLabel: "Rp 20.000",
    roundTripFareSummary: "Rp 40.000",
    roundTripSafeBalanceLabel: "Rp 40.000",
    cards: ["e-Money", "Flazz", "Brizzi", "TapCash", "JakCard", "Aplikasi TJ"],
    note: "Layanan bus premium non-subsidi (tidak masuk skema tarif integrasi JakLingko). Reservasi kursi tersedia via aplikasi TJ: Transjakarta.",
  },
};

// Matriks tarif resmi MRT Jakarta (13 stasiun Lin Utara–Selatan, dalam Rupiah)
const MRT_STATION_KEYS = [
  "lebak bulus",
  "fatmawati",
  "cipete raya",
  "haji nawi",
  "blok a",
  "blok m",
  "asean",
  "senayan",
  "istora",
  "bendungan hilir",
  "setiabudi",
  "dukuh atas",
  "bundaran hi",
];

const MRT_FARE_MATRIX = [
  [0, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 13000, 14000, 14000],
  [4000, 0, 4000, 5000, 6000, 7000, 7000, 9000, 9000, 10000, 11000, 12000, 13000],
  [5000, 4000, 0, 4000, 5000, 6000, 7000, 8000, 8000, 9000, 10000, 11000, 12000],
  [6000, 5000, 4000, 0, 4000, 5000, 6000, 7000, 8000, 9000, 9000, 10000, 11000],
  [7000, 6000, 5000, 4000, 0, 4000, 5000, 6000, 7000, 8000, 9000, 9000, 10000],
  [8000, 7000, 6000, 5000, 4000, 0, 4000, 5000, 6000, 7000, 8000, 9000, 9000],
  [9000, 7000, 7000, 6000, 5000, 4000, 0, 4000, 5000, 6000, 7000, 8000, 8000],
  [10000, 9000, 8000, 7000, 6000, 5000, 4000, 0, 4000, 5000, 6000, 7000, 7000],
  [11000, 9000, 8000, 8000, 7000, 6000, 5000, 4000, 0, 4000, 5000, 6000, 6000],
  [12000, 10000, 9000, 9000, 8000, 7000, 6000, 5000, 4000, 0, 4000, 5000, 5000],
  [13000, 11000, 10000, 9000, 9000, 8000, 7000, 6000, 5000, 4000, 0, 4000, 4000],
  [14000, 12000, 11000, 10000, 9000, 9000, 8000, 7000, 6000, 5000, 4000, 0, 3000],
  [14000, 13000, 12000, 11000, 10000, 9000, 8000, 7000, 6000, 5000, 4000, 3000, 0],
];

export function formatRupiah(amount) {
  if (amount == null || Number.isNaN(Number(amount))) return "";
  const n = Math.max(0, Math.round(Number(amount)));
  if (n === 0) return "Rp 0";
  return `Rp ${n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

export function getLineFareInfo(lineOrId, fallbackMode = null) {
  const line = typeof lineOrId === "object" && lineOrId ? lineOrId : null;
  const id = line ? line.id : typeof lineOrId === "string" ? lineOrId : "";
  if (id && FARE_INFO[id]) return FARE_INFO[id];
  if (id && LRT_LINE_META[id]) return FARE_INFO[LRT_LINE_META[id].mode];
  if (id && KALAYANG_LINE_META[id]) return FARE_INFO.kalayang;
  if (id && BSD_LINE_META[id]) return FARE_INFO.bsd;
  const mode = line?.mode || fallbackMode;
  if (mode && FARE_INFO[mode]) return FARE_INFO[mode];
  if (id.startsWith("krl-")) return FARE_INFO.krl;
  if (id.startsWith("mrt-")) return FARE_INFO.mrt;
  if (id.startsWith("kalayang-")) return FARE_INFO.kalayang;
  if (id.startsWith("bsd-")) return FARE_INFO.bsd;
  if (id.startsWith("tjb-")) return FARE_INFO.tjb;
  if (id.startsWith("rt-")) return FARE_INFO.royaltrans;
  if (id.startsWith("tjx-")) return FARE_INFO["tj-lintas"];
  if (id.startsWith("nbrt-")) return FARE_INFO.nonbrt;
  if (id.startsWith("mikro-")) return FARE_INFO.mikrotrans;
  if (id.startsWith("tj-")) return FARE_INFO.tj;
  return FARE_INFO.krl;
}

export function getStationFareGroups(station, lineById = {}) {
  if (!station) return [];
  const seen = new Set();
  const out = [];
  const lines = (station.lines || []).map((id) => lineById[id] || { id, mode: station.mode });
  if (lines.length === 0 && station.mode) {
    lines.push({ id: "", mode: station.mode });
  }
  for (const l of lines) {
    const info = getLineFareInfo(l, station.mode);
    if (info && !seen.has(info.id)) {
      seen.add(info.id);
      out.push(info);
    }
  }
  return out;
}

function findMrtStationIdx(name) {
  const n = normalize(name);
  if (!n) return -1;
  return MRT_STATION_KEYS.findIndex((k) => n.includes(k));
}

function legDistanceKm(leg) {
  const stops = leg?.stops || [];
  if (stops.length < 2) return 0;
  let meters = 0;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    if (a && b && a.lat != null && b.lat != null) {
      meters += haversineMeters(a, b);
    }
  }
  // Faktor kelokan rel rata-rata ~1.12 dari garis lurus antarstasiun
  return (meters * 1.12) / 1000;
}

function isLrtJabodebekPeak(departSec, dow) {
  // Akhir pekan (0=Minggu, 6=Sabtu) selalu off-peak (maks Rp 10.000)
  if (dow === 0 || dow === 6) return false;
  if (departSec == null) return true;
  const h = Math.floor(((departSec % 86400) + 86400) % 86400 / 3600);
  return (h >= 6 && h <= 8) || (h >= 16 && h <= 19);
}

function estimateBasoettaFare(fromName, toName) {
  const a = normalize(fromName);
  const b = normalize(toName);
  const isAirport = (n) => n.includes("bandara") || n.includes("soekarno");
  const isBogor = (n) => n.includes("bogor");
  const isDepok = (n) => n.includes("depok");
  const isWest = (n) =>
    n.includes("batu ceper") || n.includes("batuceper") || n.includes("rawa buaya");

  if (isAirport(a) || isAirport(b)) {
    const other = isAirport(a) ? b : a;
    if (other.includes("batu ceper") || other.includes("batuceper")) return 35000;
    if (other.includes("rawa buaya")) return 40000;
    if (isBogor(other) || isDepok(other)) return 85000;
    return 70000; // Manggarai / BNI City / Sudirman / Duri <-> Bandara Soetta
  }
  // Relasi parsial perluasan Bogor / Depok Baru (berlaku Gapeka 1 Des 2026)
  if (isBogor(a) || isBogor(b)) {
    const other = isBogor(a) ? b : a;
    if (isDepok(other)) return 25000;
    if (isWest(other)) return 55000;
    return 45000; // Bogor <-> Manggarai / BNI City / Duri
  }
  if (isDepok(a) || isDepok(b)) {
    const other = isDepok(a) ? b : a;
    if (isWest(other)) return 45000;
    return 35000; // Depok Baru <-> Manggarai / BNI City / Duri
  }
  // Relasi antarstasiun dalam kota (Manggarai <-> BNI City <-> Duri)
  return isWest(a) || isWest(b) ? 25000 : 10000;
}

function isKrlJabodetabekFare(info) {
  return info?.id === "krl";
}

export function estimateLegFare(leg, departInfo = null) {
  if (!leg || leg.type !== "ride") return null;
  const info = getLineFareInfo(leg.line, leg.line?.mode);
  const first = leg.stops?.[0];
  const last = leg.stops?.[leg.stops.length - 1];

  if (info.isFree) {
    return {
      fare: 0,
      exact: true,
      info,
      fareLabel: info.id === "mikrotrans" ? "Rp 0 · Gratis" : "Rp 0 (Gratis)",
      periodTag: null,
    };
  }

  if (
    info.id === "lrt-jakarta" ||
    info.id === "krl-LM" ||
    info.id === "krl-LJ" ||
    info.id === "krl-LW" ||
    info.id === "royaltrans"
  ) {
    return {
      fare: info.minFare,
      exact: true,
      info,
      fareLabel: formatRupiah(info.minFare),
      periodTag: null,
    };
  }

  if (info.id === "mrt") {
    const i = findMrtStationIdx(first?.name);
    const j = findMrtStationIdx(last?.name);
    if (i >= 0 && j >= 0 && i !== j) {
      const fare = MRT_FARE_MATRIX[i][j];
      return {
        fare,
        exact: true,
        info,
        fareLabel: formatRupiah(fare),
        periodTag: null,
      };
    }
    const hops = Math.max(1, (leg.stops?.length || 2) - 1);
    const fare = Math.min(14000, 3000 + hops * 1000);
    return {
      fare,
      exact: false,
      info,
      fareLabel: `~${formatRupiah(fare)}`,
      periodTag: null,
    };
  }

  if (info.id === "krl-A") {
    const fare = estimateBasoettaFare(first?.name, last?.name);
    return {
      fare,
      exact: true,
      info,
      fareLabel: formatRupiah(fare),
      periodTag: null,
    };
  }

  if (info.id === "lrt-jabodebek") {
    const km = legDistanceKm(leg);
    const refSec = leg.departSec ?? departInfo?.sec ?? nowWIB().sec;
    const refDow = departInfo?.dow ?? nowWIB().dow;
    const peak = isLrtJabodebekPeak(refSec, refDow);
    const cap = peak ? 20000 : 10000;
    const raw = 5000 + Math.max(0, Math.ceil(km - 1)) * 700;
    const fare = Math.min(cap, Math.round(raw / 100) * 100);
    return {
      fare,
      exact: false,
      info,
      fareLabel: `~${formatRupiah(fare)}`,
      periodTag: peak ? "Jam sibuk" : "Non-sibuk",
    };
  }

  if (info.id === "tj" || info.id === "tjb" || info.id === "tj-lintas" || info.id === "nonbrt") {
    const refSec = leg.departSec ?? departInfo?.sec ?? nowWIB().sec;
    const h = Math.floor(((refSec % 86400) + 86400) % 86400 / 3600);
    const isMorning = h >= 5 && h < 7;
    const fare = isMorning ? 2000 : 3500;
    return {
      fare,
      exact: true,
      info,
      fareLabel: formatRupiah(fare),
      periodTag: isMorning ? "Tarif pagi" : null,
    };
  }

  // KRL Commuter Line Jabodetabek: Rp 3.000 (25 km pertama) + Rp 1.000 tiap 10 km berikutnya
  const km = legDistanceKm(leg);
  const extraSteps = km > 25 ? Math.ceil((km - 25) / 10) : 0;
  const fare = 3000 + extraSteps * 1000;
  return {
    fare,
    exact: km <= 20, // jarak pendek <20 km pasti Rp 3.000
    info,
    fareLabel: km <= 20 ? formatRupiah(fare) : `~${formatRupiah(fare)}`,
    periodTag: null,
  };
}

export function estimateRouteFare(route, departInfo = null) {
  if (!route || route.sameStation || !Array.isArray(route.legs) || route.legs.length === 0) {
    return null;
  }

  // Kelompokkan segmen bayar: transit antar lin KRL Jabodetabek tanpa jalan keluar gate dihitung 1 tarif
  const groups = [];
  const legFareByIndex = new Map();
  let currentKrlGroup = null;

  route.legs.forEach((leg, idx) => {
    if (leg.type === "walk") {
      // Jalan kaki antar stasiun keluar gate -> putus grup KRL Jabodetabek
      currentKrlGroup = null;
      return;
    }
    const info = getLineFareInfo(leg.line, leg.line?.mode);
    if (isKrlJabodetabekFare(info)) {
      if (currentKrlGroup) {
        currentKrlGroup.legs.push({ leg, idx });
        currentKrlGroup.km += legDistanceKm(leg);
      } else {
        currentKrlGroup = {
          info,
          legs: [{ leg, idx }],
          km: legDistanceKm(leg),
        };
        groups.push(currentKrlGroup);
      }
    } else {
      currentKrlGroup = null;
      groups.push({
        info,
        legs: [{ leg, idx }],
        km: legDistanceKm(leg),
      });
    }
  });

  if (groups.length === 0) return null;

  const segments = [];
  let totalFare = 0;
  let allExact = true;
  const jakLingkoModes = new Set();

  for (const g of groups) {
    let est;
    if (isKrlJabodetabekFare(g.info) && g.legs.length > 1) {
      const extraSteps = g.km > 25 ? Math.ceil((g.km - 25) / 10) : 0;
      const fare = 3000 + extraSteps * 1000;
      const exact = g.km <= 20;
      est = {
        fare,
        exact,
        info: g.info,
        fareLabel: exact ? formatRupiah(fare) : `~${formatRupiah(fare)}`,
        periodTag: null,
        combinedKrl: true,
      };
    } else {
      est = estimateLegFare(g.legs[0].leg, departInfo);
    }

    totalFare += est.fare;
    if (!est.exact) allExact = false;

    if (g.info.id === "mrt" || g.info.id === "lrt-jakarta" || g.info.id === "tj" || g.info.id === "tjb") {
      jakLingkoModes.add(g.info.id === "tjb" ? "tj" : g.info.id);
    }

    segments.push({
      ...est,
      legIndices: g.legs.map((x) => x.idx),
    });

    g.legs.forEach((item, subIdx) => {
      legFareByIndex.set(item.idx, {
        ...est,
        isContinuation: subIdx > 0 && isKrlJabodetabekFare(g.info),
      });
    });
  }

  const prepaidSegments = segments.filter((s) => s.info.tapPolicy === "prepaid");
  const kmtOrTicketSegments = segments.filter((s) => s.info.tapPolicy === "kmt-or-ticket");
  const ticketOnlySegments = segments.filter((s) => s.info.tapPolicy === "ticket-only");
  const noTapSegments = segments.filter((s) => s.info.tapPolicy === "no-tap");

  // Simulasi mundur & maju untuk menghitung saldo awal paling aman agar setiap gate tap-in
  // (baik saat pindah moda maupun saat perjalanan pulang) berhasil tanpa top-up di tengah jalan.
  const simulateCardPlan = (segEntries) => {
    if (!segEntries.length) {
      return { safeBalance: null, totalCardFare: 0, remainingAfter: 0, steps: [] };
    }
    let need = 0;
    for (let i = segEntries.length - 1; i >= 0; i--) {
      const { seg } = segEntries[i];
      need = Math.max(seg.info.minBalance || 0, seg.fare + need);
    }
    let bal = need;
    let totalCardFare = 0;
    const steps = segEntries.map(({ phase, seg }) => {
      const before = bal;
      const after = Math.max(0, before - seg.fare);
      bal = after;
      totalCardFare += seg.fare;
      return {
        phase,
        label: seg.info.label,
        fare: seg.fare,
        minTap: seg.info.minBalance || 0,
        balanceBefore: before,
        balanceAfter: after,
        tapPolicy: seg.info.tapPolicy,
      };
    });
    return { safeBalance: need, totalCardFare, remainingAfter: bal, steps };
  };

  const buildTripSummary = (isRoundTrip) => {
    const mult = isRoundTrip ? 2 : 1;
    const tripTotalFare = totalFare * mult;
    const prepaidEntries = isRoundTrip
      ? [
        ...prepaidSegments.map((seg) => ({ phase: "Pergi", seg })),
        ...[...prepaidSegments].reverse().map((seg) => ({ phase: "Pulang", seg })),
      ]
      : prepaidSegments.map((seg) => ({ phase: "Pergi", seg }));

    const kmtEntries = isRoundTrip
      ? [
        ...kmtOrTicketSegments.map((seg) => ({ phase: "Pergi", seg })),
        ...[...kmtOrTicketSegments].reverse().map((seg) => ({ phase: "Pulang", seg })),
      ]
      : kmtOrTicketSegments.map((seg) => ({ phase: "Pergi", seg }));

    const prepaidPlan = simulateCardPlan(prepaidEntries);
    const kmtPlan = simulateCardPlan(kmtEntries);
    const ticketFare = ticketOnlySegments.reduce((acc, s) => acc + s.fare, 0) * mult;
    const basoettaFare = kmtOrTicketSegments.reduce((acc, s) => acc + s.fare, 0) * mult;

    return {
      totalFare: tripTotalFare,
      totalFareLabel:
        tripTotalFare === 0
          ? "Rp 0 (Gratis)"
          : allExact
            ? formatRupiah(tripTotalFare)
            : `~${formatRupiah(tripTotalFare)}`,
      prepaidFare: prepaidPlan.totalCardFare,
      ticketFare,
      basoettaFare,
      safePrepaidBalance: prepaidPlan.safeBalance,
      remainingAfterPrepaid: prepaidPlan.remainingAfter,
      prepaidSteps: prepaidPlan.steps,
      safeKmtBalance: kmtPlan.safeBalance,
      remainingAfterKmt: kmtPlan.remainingAfter,
      kmtSteps: kmtPlan.steps,
    };
  };

  const oneWay = buildTripSummary(false);
  const roundTrip = buildTripSummary(true);

  const minPrepaidBalance =
    prepaidSegments.length > 0
      ? Math.max(...prepaidSegments.map((s) => s.info.minBalance || 0))
      : null;

  const recommendedPrepaidBalance = oneWay.safePrepaidBalance;

  const isFree = totalFare === 0;
  const allNoTap = prepaidSegments.length === 0 && kmtOrTicketSegments.length === 0;
  const jakLingkoEligible = jakLingkoModes.size >= 2;

  return {
    totalFare,
    totalFareLabel: oneWay.totalFareLabel,
    exact: allExact,
    isFree,
    hasPrepaidTap: prepaidSegments.length > 0,
    hasKmtOrTicket: kmtOrTicketSegments.length > 0,
    hasTicketOnly: ticketOnlySegments.length > 0,
    hasNoTapOnly: noTapSegments.length === segments.length,
    allNoTap,
    minPrepaidBalance,
    recommendedPrepaidBalance,
    kmtMinBalance: kmtOrTicketSegments.length > 0 ? 70000 : null,
    jakLingkoEligible,
    oneWay,
    roundTrip,
    segments,
    legFareByIndex,
  };
}

/* ───────── Pemisahan Mode Jadwal (Schedule Filter) & Live GPS Tracking ───────── */

export const SCHEDULE_PERIOD_RANGES = {
  pagi: { id: "pagi", label: "Pagi", startSec: 4 * 3600, endSec: 11 * 3600 },
  siang: { id: "siang", label: "Siang", startSec: 11 * 3600, endSec: 15 * 3600 },
  sore: { id: "sore", label: "Sore", startSec: 15 * 3600, endSec: 19 * 3600 },
  malam: { id: "malam", label: "Malam", startSec: 19 * 3600, endSec: 28 * 3600 },
};

export const GPS_LOW_ACCURACY_METERS = 150;
export const GPS_ARRIVAL_RADIUS_METERS = 250;
export const GPS_CORRIDOR_MAX_METERS = 3000;
export const GPS_TRANSIT_RADIUS_METERS = 350;
export const GPS_TRANSIT_APPROACH_METERS = 1500;
export const GPS_HUB_TRANSIT_RADIUS_METERS = 300;
export const GPS_HUB_DEPART_HYSTERESIS_METERS = 200;
export const GPS_SNAP_TOLERANCE_METERS = 250;
export const GPS_STATION_PASS_RADIUS_METERS = 200;
export const QUICK_ONBOARD_GRACE_WINDOW_SEC = 120;
export const GPS_SPEED_STOP_THRESHOLD_KMH = 4;
export const GPS_SPEED_MAX_KMH = 110;
export const GPS_SPEED_WINDOW_SIZE = 4;
export const GPS_SPEED_MIN_DT_SEC = 1;
export const GPS_SPEED_MAX_DT_SEC = 120;
export const GPS_SPEED_ETA_MIN_KMH = 10;
export const GPS_SPEED_ETA_BLEND_WEIGHT = 0.35;

export function formatGpsSpeedLabel(speedKmh) {
  if (!Number.isFinite(speedKmh) || speedKmh < 0) return null;
  if (speedKmh < GPS_SPEED_STOP_THRESHOLD_KMH) return "Berhenti";
  return `~${Math.round(speedKmh)} km/j`;
}

// Menghitung estimasi kecepatan (km/j) dari coords.speed (m/s) atau fallback Haversine/delta-waktu,
// lengkap dengan filter outlier KRL/LRT (<= 110 km/j), moving average, dan threshold berhenti (< 4 km/j).
export function estimateGpsSpeed(gpsFix, previousFix = null, previousSamples = []) {
  const gapSec =
    previousFix &&
    Number.isFinite(previousFix.timestamp) &&
    Number.isFinite(gpsFix?.timestamp)
      ? (gpsFix.timestamp - previousFix.timestamp) / 1000
      : null;
  const isStaleHistory = gapSec !== null && gapSec > GPS_SPEED_MAX_DT_SEC;
  const cleanPrevSamples =
    !isStaleHistory && Array.isArray(previousSamples)
      ? previousSamples
          .filter((v) => Number.isFinite(v) && v >= 0 && v <= GPS_SPEED_MAX_KMH)
          .slice(-GPS_SPEED_WINDOW_SIZE)
      : [];

  const summarize = (samples, { rawSpeedKmh = null, source = null, isOutlier = false } = {}) => {
    if (!samples.length) {
      return {
        speedKmh: null,
        rawSpeedKmh,
        isStopped: false,
        isOutlier,
        source,
        samples,
        speedLabel: null,
      };
    }
    const avg = samples.reduce((sum, v) => sum + v, 0) / samples.length;
    const isStopped = avg < GPS_SPEED_STOP_THRESHOLD_KMH;
    const speedKmh = isStopped ? 0 : Math.round(avg);
    return {
      speedKmh,
      rawSpeedKmh,
      isStopped,
      isOutlier,
      source,
      samples,
      speedLabel: formatGpsSpeedLabel(speedKmh),
    };
  };

  if (!gpsFix || !Number.isFinite(gpsFix.lat) || !Number.isFinite(gpsFix.lng)) {
    return summarize(cleanPrevSamples);
  }
  if (Number.isFinite(gpsFix.accuracy) && gpsFix.accuracy > GPS_LOW_ACCURACY_METERS) {
    return summarize(cleanPrevSamples);
  }

  let rawSpeedKmh = null;
  let source = null;

  if (typeof gpsFix.speed === "number" && Number.isFinite(gpsFix.speed) && gpsFix.speed >= 0) {
    rawSpeedKmh = gpsFix.speed * 3.6;
    source = "coords";
  } else if (
    previousFix &&
    Number.isFinite(previousFix.lat) &&
    Number.isFinite(previousFix.lng) &&
    Number.isFinite(previousFix.timestamp) &&
    Number.isFinite(gpsFix.timestamp)
  ) {
    const dtSec = (gpsFix.timestamp - previousFix.timestamp) / 1000;
    if (dtSec >= GPS_SPEED_MIN_DT_SEC && dtSec <= GPS_SPEED_MAX_DT_SEC) {
      const distMeters = haversineMeters(previousFix, gpsFix);
      rawSpeedKmh = (distMeters / dtSec) * 3.6;
      source = "haversine";
    }
  }

  if (rawSpeedKmh === null) {
    return summarize(cleanPrevSamples);
  }
  if (rawSpeedKmh > GPS_SPEED_MAX_KMH) {
    return summarize(cleanPrevSamples, { rawSpeedKmh, source, isOutlier: true });
  }

  const nextSamples = [...cleanPrevSamples, rawSpeedKmh].slice(-GPS_SPEED_WINDOW_SIZE);
  return summarize(nextSamples, { rawSpeedKmh, source, isOutlier: false });
}

// Memadukan estimasi waktu tempuh normal antar-stasiun dengan kecepatan aktual yang sudah di-smooth
// dan di-clamp agar ETA tetap stabil saat kereta melambat sementara di sinyal.
export function blendNextStopEtaWithSpeed({
  baseRemainingSec,
  distanceMeters,
  speedKmh,
  blendWeight = GPS_SPEED_ETA_BLEND_WEIGHT,
}) {
  if (
    !Number.isFinite(baseRemainingSec) ||
    baseRemainingSec <= 0 ||
    !Number.isFinite(distanceMeters) ||
    distanceMeters <= GPS_STATION_PASS_RADIUS_METERS ||
    !Number.isFinite(speedKmh) ||
    speedKmh < GPS_SPEED_ETA_MIN_KMH
  ) {
    return baseRemainingSec;
  }

  const speedMps = speedKmh / 3.6;
  const speedBasedSec = distanceMeters / speedMps;
  const clampedSpeedSec = Math.max(
    baseRemainingSec * 0.5,
    Math.min(baseRemainingSec * 1.6, speedBasedSec)
  );
  const w = Math.max(0, Math.min(1, blendWeight));
  return Math.max(60, Math.round(baseRemainingSec * (1 - w) + clampedSpeedSec * w));
}

export const GPS_SEQUENTIAL_ARRIVE_RADIUS_METERS = 70;

export function extractRoutePolylines(route) {
  if (!route || !Array.isArray(route.legs)) return [];
  const polylines = [];
  for (const leg of route.legs) {
    if (leg.type === "ride" && leg.line && Array.isArray(leg.stops) && leg.stops.length >= 2) {
      const pts = extractLegPath(leg.line, leg.stops, {
        directionId: leg.directionId ?? null,
        pathIdx: leg.pathIdx ?? null,
      });
      if (pts.length >= 2) polylines.push(pts);
    } else if (
      leg.type === "walk" &&
      Number.isFinite(leg.from?.lat) &&
      Number.isFinite(leg.from?.lng) &&
      Number.isFinite(leg.to?.lat) &&
      Number.isFinite(leg.to?.lng)
    ) {
      polylines.push([
        [leg.from.lat, leg.from.lng],
        [leg.to.lat, leg.to.lng],
      ]);
    }
  }
  return polylines;
}

export function splitPolylineAtPoint(pts, point) {
  if (!Array.isArray(pts) || pts.length < 2 || !Number.isFinite(point?.lat) || !Number.isFinite(point?.lng)) {
    return { passed: [], remaining: Array.isArray(pts) ? pts : [], headingDeg: null };
  }
  const cosLat = Math.cos((point.lat * Math.PI) / 180);
  let bestDistSq = Infinity;
  let bestIdx = 0;
  let bestLat = pts[0][0];
  let bestLng = pts[0][1];

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const abx = (b[1] - a[1]) * cosLat;
    const aby = b[0] - a[0];
    const apx = (point.lng - a[1]) * cosLat;
    const apy = point.lat - a[0];
    const lenSq = abx * abx + aby * aby;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, (apx * abx + apy * aby) / lenSq)) : 0;
    const projLat = a[0] + t * (b[0] - a[0]);
    const projLng = a[1] + t * (b[1] - a[1]);
    const dx = (point.lng - projLng) * cosLat;
    const dy = point.lat - projLat;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestIdx = i;
      bestLat = projLat;
      bestLng = projLng;
    }
  }

  const splitPt = [bestLat, bestLng];
  const passed = [...pts.slice(0, bestIdx + 1), splitPt];
  const remaining = [splitPt, ...pts.slice(bestIdx + 1)];

  const a = pts[bestIdx];
  const b = pts[bestIdx + 1];
  const hx = (b[1] - a[1]) * cosLat;
  const hy = b[0] - a[0];
  const headingDeg =
    Math.hypot(hx, hy) > 1e-9 ? ((Math.atan2(hx, hy) * 180) / Math.PI + 360) % 360 : null;

  return { passed, remaining, headingDeg };
}

export function snapPointToPolylines(
  point,
  polylines,
  { maxDistanceMeters = GPS_SNAP_TOLERANCE_METERS } = {}
) {
  const rawLat = point?.lat;
  const rawLng = point?.lng;
  if (!Number.isFinite(rawLat) || !Number.isFinite(rawLng)) {
    return {
      lat: rawLat,
      lng: rawLng,
      snapped: false,
      distanceMeters: null,
      rawLat,
      rawLng,
    };
  }

  // Terima baik satu polyline ([[lat, lng], ...]) maupun kumpulan polylines ([[[lat, lng], ...], ...])
  const list =
    Array.isArray(polylines) && polylines.length > 0
      ? typeof polylines[0]?.[0] === "number"
        ? [polylines]
        : polylines
      : [];

  let bestDist = Infinity;
  let bestLat = rawLat;
  let bestLng = rawLng;

  for (const poly of list) {
    if (!Array.isArray(poly) || poly.length < 2) continue;
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i];
      const b = poly[i + 1];
      if (
        !Array.isArray(a) ||
        !Array.isArray(b) ||
        !Number.isFinite(a[0]) ||
        !Number.isFinite(a[1]) ||
        !Number.isFinite(b[0]) ||
        !Number.isFinite(b[1])
      ) {
        continue;
      }
      const aLat = a[0];
      const aLng = a[1];
      const bLat = b[0];
      const bLng = b[1];
      const cosLat = Math.cos((aLat * Math.PI) / 180);
      const bx = (bLng - aLng) * cosLat;
      const by = bLat - aLat;
      const px = (rawLng - aLng) * cosLat;
      const py = rawLat - aLat;
      const lenSq = bx * bx + by * by;
      const t = lenSq > 0 ? Math.max(0, Math.min(1, (px * bx + py * by) / lenSq)) : 0;
      const projLat = aLat + t * (bLat - aLat);
      const projLng = aLng + t * (bLng - aLng);
      const d = haversineMeters({ lat: rawLat, lng: rawLng }, { lat: projLat, lng: projLng });
      if (d < bestDist) {
        bestDist = d;
        bestLat = projLat;
        bestLng = projLng;
      }
    }
  }

  if (Number.isFinite(bestDist) && bestDist <= maxDistanceMeters) {
    return {
      lat: bestLat,
      lng: bestLng,
      snapped: true,
      distanceMeters: Math.round(bestDist),
      rawLat,
      rawLng,
    };
  }

  return {
    lat: rawLat,
    lng: rawLng,
    snapped: false,
    distanceMeters: Number.isFinite(bestDist) ? Math.round(bestDist) : null,
    rawLat,
    rawLng,
  };
}

export function isSchedulePeriod(filter) {
  return Boolean(filter && Object.prototype.hasOwnProperty.call(SCHEDULE_PERIOD_RANGES, filter));
}

export function parseClockToSec(clockStr) {
  if (typeof clockStr !== "string") return null;
  const m = clockStr.trim().match(/^(\d{1,2})[:.](\d{2})(?:\+(\d+))?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  const extraDays = m[3] ? Number(m[3]) : 0;
  if (h < 0 || h > 29 || min < 0 || min > 59) return null;
  return h * 3600 + min * 60 + extraDays * 86400;
}

export function matchesSchedulePeriod(departSec, periodId) {
  const range = SCHEDULE_PERIOD_RANGES[periodId];
  if (!range || !Number.isFinite(departSec)) return true;
  const norm = ((departSec % 86400) + 86400) % 86400;
  const eff = norm < 4 * 3600 ? norm + 86400 : norm;
  return eff >= range.startSec && eff < range.endSec;
}

export function resolveScheduleFilterSec(scheduleTimeFilter, { isToday = true, nowSec = nowWIB().sec } = {}) {
  if (scheduleTimeFilter === "any") return 4 * 3600;
  if (isSchedulePeriod(scheduleTimeFilter)) return SCHEDULE_PERIOD_RANGES[scheduleTimeFilter].startSec;
  if (typeof scheduleTimeFilter === "string" && scheduleTimeFilter.trim()) {
    const parsed = parseClockToSec(scheduleTimeFilter);
    if (parsed !== null) return parsed;
  }
  return isToday ? nowSec : 4 * 3600;
}

// Klik item jadwal di daftar keberangkatan hanya memilih preview slot (pickedDeparture)
// tanpa menimpa scheduleTimeFilter (khususnya mode "any" maupun periode pagi/siang/sore/malam).
export function applyScheduleDepartureClick(scheduleTimeFilter, slot) {
  return {
    scheduleTimeFilter,
    pickedDeparture: slot
      ? {
          departSec: slot.departSec,
          arriveSec: slot.arriveSec,
        }
      : null,
  };
}

// Membuka bungkus waktu lintas tengah malam (00:00) secara relatif terhadap departureSec trip terkunci
// agar selisih waktu tidak pernah negatif atau melompat ±24 jam.
export function resolveRelativeTripSec(clockSec, departureSec) {
  if (!Number.isFinite(clockSec) || !Number.isFinite(departureSec)) return clockSec;
  let sec = clockSec;
  if (sec < departureSec) {
    const wrapped = sec + 86400;
    if (wrapped - departureSec <= 12 * 3600) sec = wrapped;
  } else if (sec - departureSec > 12 * 3600) {
    sec -= 86400;
  }
  return sec;
}

function safeClockOf(sec) {
  const norm = ((Math.round(sec) % 86400) + 86400) % 86400;
  return clockOf(norm);
}

function formatTransitNextLegLabel(leg) {
  const lineName = getLineDisplayName(leg?.line) || leg?.line?.id || "koridor lanjutan";
  const dest = leg?.trainDest || leg?.stops?.[leg.stops.length - 1]?.name || "";
  if (dest && !normalize(lineName).includes(normalize(dest))) {
    return `${lineName} (${dest})`;
  }
  return lineName;
}

export function resolveRouteBoardingAnchor(
  route,
  gpsFix,
  {
    maxRadiusMeters = QUICK_ONBOARD_MAX_STATION_METERS,
    now = null,
    stationById = {},
    lineById = {},
  } = {}
) {
  if (
    !route ||
    route.sameStation ||
    !Array.isArray(route.legs) ||
    route.legs.length === 0 ||
    !gpsFix ||
    !Number.isFinite(gpsFix.lat) ||
    !Number.isFinite(gpsFix.lng)
  ) {
    return {
      anchored: false,
      anchoredMidRoute: false,
      boardingStop: null,
      distanceMeters: null,
      route,
    };
  }

  const rideLegIndices = [];
  route.legs.forEach((leg, idx) => {
    if (leg.type === "ride" && Array.isArray(leg.stops) && leg.stops.length >= 2) {
      rideLegIndices.push(idx);
    }
  });
  if (rideLegIndices.length === 0) {
    return {
      anchored: false,
      anchoredMidRoute: false,
      boardingStop: null,
      distanceMeters: null,
      route,
    };
  }
  const lastRideLegIdx = rideLegIndices[rideLegIndices.length - 1];

  let best = null;
  for (const legIndex of rideLegIndices) {
    const leg = route.legs[legIndex];
    const maxStopIdx =
      legIndex === lastRideLegIdx ? leg.stops.length - 2 : leg.stops.length - 1;
    for (let stopIndex = 0; stopIndex <= maxStopIdx; stopIndex++) {
      const st = leg.stops[stopIndex];
      if (!st || !Number.isFinite(st.lat) || !Number.isFinite(st.lng)) continue;
      const dist = haversineMeters(gpsFix, st);
      if (!best || dist < best.dist) {
        best = { legIndex, stopIndex, station: st, dist };
      }
    }
  }

  if (!best || best.dist > maxRadiusMeters) {
    return {
      anchored: false,
      anchoredMidRoute: false,
      boardingStop: null,
      distanceMeters: best ? Math.round(best.dist) : null,
      route,
    };
  }

  const distanceMeters = Math.round(best.dist);
  const anchoredMidRoute = best.legIndex > 0 || best.stopIndex > 0;
  const boardingStop = {
    station: best.station,
    stationId: best.station.id,
    stationName: best.station.name,
    distanceMeters,
    originalOriginId: route.from?.id || null,
    originalOriginName: route.from?.name || null,
    anchoredMidRoute,
  };

  if (!anchoredMidRoute) {
    return {
      anchored: true,
      anchoredMidRoute: false,
      boardingStop,
      distanceMeters,
      route: { ...route, boardingStop },
    };
  }

  const firstLeg = route.legs[best.legIndex];
  let slicedStops = firstLeg.stops.slice(best.stopIndex);
  let slicedStopTimes = Array.isArray(firstLeg.stopTimes)
    ? firstLeg.stopTimes.slice(best.stopIndex)
    : [];
  let legTrainId = firstLeg.trainId || null;
  let legTrainDest = firstLeg.trainDest || null;

  const legDestStation = slicedStops[slicedStops.length - 1];
  const baseFirstSec = Number.isFinite(slicedStopTimes[0]?.sec)
    ? slicedStopTimes[0].sec
    : parseClockToSec(slicedStopTimes[0]?.time);

  // Jika jadwal baseline di stasiun tengah jauh dari jam aktual (> 15 menit),
  // cocokkan ke keberangkatan aktif terdekat di stasiun tengah pada jalur & arah yang sama.
  if (
    now &&
    Number.isFinite(now.sec) &&
    firstLeg.line?.id &&
    legDestStation &&
    lineById &&
    Object.keys(lineById).length > 0
  ) {
    const nowOpSec = now.sec < 4 * 3600 ? now.sec + 86400 : now.sec;
    const baseOpSec =
      Number.isFinite(baseFirstSec)
        ? baseFirstSec < 4 * 3600
          ? baseFirstSec + 86400
          : baseFirstSec
        : null;
    const isBaselineStale = baseOpSec === null || Math.abs(baseOpSec - nowOpSec) > 15 * 60;
    if (isBaselineStale) {
      const boardOpts = getQuickOnboardOptions(best.station, {
        stationById,
        lineById,
        now,
        userCoords: gpsFix,
        distanceMeters,
      });
      const matchedOpt = boardOpts.find(
        (opt) =>
          opt.lineId === firstLeg.line.id &&
          Array.isArray(opt.stops) &&
          opt.stops.some((s, idx) => idx > 0 && s.station?.id === legDestStation.id)
      );
      if (matchedOpt) {
        const destIdx = matchedOpt.stops.findIndex(
          (s, idx) => idx > 0 && s.station?.id === legDestStation.id
        );
        if (destIdx > 0) {
          const optSlice = matchedOpt.stops.slice(0, destIdx + 1);
          slicedStops = optSlice.map((s) => s.station);
          slicedStopTimes = optSlice.map((s) => ({
            sec: s.sec,
            time: s.time || safeClockOf(s.sec),
            exact: Boolean(s.exact),
          }));
          legTrainId = matchedOpt.trainId || legTrainId;
          legTrainDest = matchedOpt.dest || legTrainDest;
        }
      }
    }
  }

  const rawDepSec = Number.isFinite(slicedStopTimes[0]?.sec)
    ? slicedStopTimes[0].sec
    : parseClockToSec(slicedStopTimes[0]?.time) ??
      (Number.isFinite(now?.sec) ? now.sec : firstLeg.departSec ?? route.departSec);
  const newDepSec = Number.isFinite(rawDepSec)
    ? ((Math.round(rawDepSec) % 86400) + 86400) % 86400
    : route.departSec;
  const newDepTime = slicedStopTimes[0]?.time || safeClockOf(newDepSec);

  const lastSlicedTime = slicedStopTimes[slicedStopTimes.length - 1];
  const rawFirstLegArr = Number.isFinite(lastSlicedTime?.sec)
    ? resolveRelativeTripSec(lastSlicedTime.sec, newDepSec)
    : parseClockToSec(lastSlicedTime?.time) !== null
      ? resolveRelativeTripSec(parseClockToSec(lastSlicedTime.time), newDepSec)
      : Number.isFinite(firstLeg.arriveSec)
        ? resolveRelativeTripSec(firstLeg.arriveSec, newDepSec)
        : newDepSec + Math.max(60, (slicedStops.length - 1) * 180);
  const firstLegArrSec = Math.max(newDepSec + 60, rawFirstLegArr);
  const firstLegArrTime = lastSlicedTime?.time || safeClockOf(firstLegArrSec);
  const firstLegMinutes = Math.max(1, Math.round((firstLegArrSec - newDepSec) / 60));

  const nextFirstLeg = {
    ...firstLeg,
    trainId: legTrainId,
    trainDest: legTrainDest,
    departSec: newDepSec,
    departTime: newDepTime,
    arriveSec: firstLegArrSec,
    arriveTime: firstLegArrTime,
    minutes: firstLegMinutes,
    stops: slicedStops,
    stopTimes: slicedStopTimes,
  };

  const nextLegs = [nextFirstLeg, ...route.legs.slice(best.legIndex + 1)];
  const lastLeg = nextLegs[nextLegs.length - 1];
  const rawRouteArr = Number.isFinite(lastLeg?.arriveSec)
    ? resolveRelativeTripSec(lastLeg.arriveSec, newDepSec)
    : parseClockToSec(lastLeg?.arriveTime) !== null
      ? resolveRelativeTripSec(parseClockToSec(lastLeg.arriveTime), newDepSec)
      : firstLegArrSec;
  const routeArrSec = Math.max(firstLegArrSec, rawRouteArr);
  const routeArrTime = lastLeg?.arriveTime || safeClockOf(routeArrSec);
  const nextRideLegs = nextLegs.filter((l) => l.type === "ride");
  const totalStops = nextRideLegs.reduce(
    (sum, l) => sum + Math.max(0, (l.stops?.length || 1) - 1),
    0
  );

  const anchoredRoute = {
    ...route,
    from: best.station,
    departSec: newDepSec,
    departTime: newDepTime,
    arriveSec: routeArrSec,
    arriveTime: routeArrTime,
    totalMinutes: Math.max(1, Math.round((routeArrSec - newDepSec) / 60)),
    totalStops,
    transfers: Math.max(0, nextRideLegs.length - 1),
    legs: nextLegs,
    boardingStop,
  };

  return {
    anchored: true,
    anchoredMidRoute: true,
    boardingStop,
    distanceMeters,
    route: anchoredRoute,
  };
}

export function createTrackingSession(
  route,
  {
    startedAt = Date.now(),
    isFollowingMap = true,
    isQuickOnboard = false,
    confirmedTransfers = {},
    lockedTripIdOverride = null,
    initialTrainId = null,
    originalLegBaselines = null,
    activeTrainIdOverride = null,
    trainAdjustment = null,
    boardingStop = null,
    gpsFix = null,
    now = null,
    stationById = {},
    lineById = {},
    shortTurnWarning = null,
    shortTurnStopId = null,
    corridorStops = null,
  } = {}
) {
  if (!route || route.sameStation || !Array.isArray(route.legs) || route.legs.length === 0) {
    return null;
  }

  let effectiveRoute = route;
  let resolvedBoardingStop = boardingStop || route.boardingStop || null;
  if (!resolvedBoardingStop && gpsFix && Number.isFinite(gpsFix.lat) && Number.isFinite(gpsFix.lng)) {
    const anchor = resolveRouteBoardingAnchor(route, gpsFix, {
      now,
      stationById,
      lineById,
    });
    if (anchor.anchored && anchor.route) {
      effectiveRoute = anchor.route;
      resolvedBoardingStop = anchor.boardingStop;
    }
  }
  route = effectiveRoute;

  const rawDepSec = Number.isFinite(route.departSec)
    ? route.departSec
    : parseClockToSec(route.departTime) ?? nowWIB().sec;
  const departureSec = ((Math.round(rawDepSec) % 86400) + 86400) % 86400;
  const departureTime = route.departTime || safeClockOf(departureSec);

  const legTimings = [];
  const stops = [];
  const transfers = [];
  let prevRideInfo = null;
  let cursorSec = departureSec;

  route.legs.forEach((leg, legIndex) => {
    if (leg.type === "walk") {
      const walkSec = Math.max(60, Math.round((leg.minutes || 2) * 60));
      const rawStart = Number.isFinite(leg.departSec)
        ? resolveRelativeTripSec(leg.departSec, departureSec)
        : parseClockToSec(leg.departTime) !== null
          ? resolveRelativeTripSec(parseClockToSec(leg.departTime), departureSec)
          : cursorSec;
      const startRelSec = Math.max(cursorSec, rawStart);
      const endRelSec = startRelSec + walkSec;
      cursorSec = endRelSec;
      legTimings.push({
        legIndex,
        type: "walk",
        fromId: leg.from?.id || null,
        toId: leg.to?.id || null,
        departRelSec: startRelSec,
        arriveRelSec: endRelSec,
        minutes: Math.round(walkSec / 60),
      });
      return;
    }

    const legStops = Array.isArray(leg.stops) ? leg.stops : [];
    const rawStopTimes = Array.isArray(leg.stopTimes) ? leg.stopTimes : [];
    const legMinSec = Math.max(60, Math.round((leg.minutes || Math.max(2, legStops.length * 2)) * 60));
    const rawLegDep = Number.isFinite(leg.departSec)
      ? resolveRelativeTripSec(leg.departSec, departureSec)
      : parseClockToSec(leg.departTime) !== null
        ? resolveRelativeTripSec(parseClockToSec(leg.departTime), departureSec)
        : cursorSec;
    const legStartSec = Math.max(cursorSec, rawLegDep);

    const stopEntries = [];
    const lastStopIdx = Math.max(1, legStops.length - 1);
    let prevStopSec = legStartSec;
    let boardStopIndex = null;

    legStops.forEach((st, idx) => {
      const stTimeObj = rawStopTimes[idx];
      let relSec;
      if (Number.isFinite(stTimeObj?.sec)) {
        relSec = resolveRelativeTripSec(stTimeObj.sec, departureSec);
      } else if (stTimeObj?.time && parseClockToSec(stTimeObj.time) !== null) {
        relSec = resolveRelativeTripSec(parseClockToSec(stTimeObj.time), departureSec);
      } else {
        relSec = Math.round(legStartSec + (legMinSec * idx) / lastStopIdx);
      }
      if (idx === 0) relSec = Math.max(legStartSec, relSec);
      else if (relSec < prevStopSec) relSec = prevStopSec + 60;
      prevStopSec = relSec;

      const entry = {
        station: st,
        stationId: st.id,
        stationName: st.name,
        legIndex,
        stopIndex: idx,
        relSec,
        relMinutes: Math.round((relSec - departureSec) / 60),
        time: stTimeObj?.time || safeClockOf(relSec),
        lineId: leg.line?.id || null,
        lineName: getLineDisplayName(leg.line),
      };
      stopEntries.push(entry);

      // Hindari duplikasi stasiun transit berurutan yang sama persis
      if (!stops.length || stops[stops.length - 1].stationId !== st.id) {
        stops.push(entry);
        if (idx === 0) boardStopIndex = stops.length - 1;
      } else {
        stops[stops.length - 1] = {
          ...stops[stops.length - 1],
          relSec: Math.max(stops[stops.length - 1].relSec, relSec),
          relMinutes: Math.round((Math.max(stops[stops.length - 1].relSec, relSec) - departureSec) / 60),
          isTransfer: true,
        };
        if (idx === 0) boardStopIndex = stops.length - 1;
      }
    });

    if (prevRideInfo && legStops.length >= 2 && boardStopIndex !== null) {
      const boardStation = legStops[0];
      const alightStation = prevRideInfo.alightStation || boardStation;
      transfers.push({
        transferIndex: transfers.length,
        fromLegIndex: prevRideInfo.legIndex,
        toLegIndex: legIndex,
        alightStation,
        boardStation,
        transitStation: boardStation,
        transitStationName: boardStation.name,
        alightStopIndex: prevRideInfo.alightStopIndex,
        stopIndex: boardStopIndex,
        prevIncomingStop: prevRideInfo.prevIncomingStop || null,
        nextLegFirstStop: legStops[1] || null,
        nextLegEndStop: legStops[legStops.length - 1] || null,
        nextLeg: leg,
        nextLegLabel: formatTransitNextLegLabel(leg),
      });
    }

    if (legStops.length >= 1) {
      prevRideInfo = {
        legIndex,
        alightStation: legStops[legStops.length - 1],
        prevIncomingStop: legStops.length >= 2 ? legStops[legStops.length - 2] : null,
        alightStopIndex: stops.length - 1,
      };
    }

    const legEndSec = stopEntries.length ? stopEntries[stopEntries.length - 1].relSec : legStartSec + legMinSec;
    cursorSec = Math.max(cursorSec, legEndSec);

    legTimings.push({
      legIndex,
      type: "ride",
      lineId: leg.line?.id || null,
      trainId: leg.trainId || null,
      departRelSec: legStartSec,
      arriveRelSec: legEndSec,
      stopTimings: stopEntries.map((e) => ({
        stationId: e.stationId,
        stationName: e.stationName,
        relSec: e.relSec,
        relMinutes: e.relMinutes,
        time: e.time,
      })),
    });
  });

  const rawArrSec = Number.isFinite(route.arriveSec)
    ? resolveRelativeTripSec(route.arriveSec, departureSec)
    : parseClockToSec(route.arriveTime) !== null
      ? resolveRelativeTripSec(parseClockToSec(route.arriveTime), departureSec)
      : cursorSec;
  const arriveSec = Math.max(cursorSec, rawArrSec, departureSec);
  const arriveTime = route.arriveTime || safeClockOf(arriveSec);

  const trainSig = route.legs
    .filter((l) => l.type === "ride")
    .map((l) => `${l.line?.id || ""}:${l.trainId || ""}`)
    .join(">");
  const lockedTripId =
    lockedTripIdOverride ||
    `${route.from?.id || ""}|${route.to?.id || ""}|${departureSec}|${route.viaLabel || ""}|${trainSig}`;

  const firstRideLeg = route.legs.find((l) => l.type === "ride") || null;
  const activeTrainId = activeTrainIdOverride ?? firstRideLeg?.trainId ?? null;
  const resolvedInitialTrainId = initialTrainId ?? firstRideLeg?.trainId ?? null;
  const resolvedOriginalLegBaselines =
    originalLegBaselines ||
    Object.fromEntries(
      route.legs
        .map((leg, legIndex) => {
          if (leg.type !== "ride") return null;
          const timing = legTimings.find((t) => t.legIndex === legIndex);
          const stopTimes = (leg.stops || []).map((st, idx) => {
            const raw = leg.stopTimes?.[idx];
            const tEntry = timing?.stopTimings?.[idx];
            const sec = Number.isFinite(raw?.sec)
              ? raw.sec
              : Number.isFinite(tEntry?.relSec)
                ? ((Math.round(tEntry.relSec) % 86400) + 86400) % 86400
                : null;
            return {
              stationId: st.id,
              sec,
              time: raw?.time || tEntry?.time || (Number.isFinite(sec) ? safeClockOf(sec) : null),
              exact: Boolean(raw?.exact),
            };
          });
          return [
            legIndex,
            {
              legIndex,
              trainId: leg.trainId || null,
              departSec: Number.isFinite(leg.departSec) ? leg.departSec : departureSec,
              departTime: leg.departTime || safeClockOf(Number.isFinite(leg.departSec) ? leg.departSec : departureSec),
              arriveSec: Number.isFinite(leg.arriveSec) ? leg.arriveSec : arriveSec,
              arriveTime: leg.arriveTime || safeClockOf(Number.isFinite(leg.arriveSec) ? leg.arriveSec : arriveSec),
              stopTimes,
            },
          ];
        })
        .filter(Boolean)
    );

  const defaultBoardingStop =
    resolvedBoardingStop ||
    (stops[0]?.station
      ? {
          station: stops[0].station,
          stationId: stops[0].stationId,
          stationName: stops[0].stationName,
          distanceMeters: null,
          originalOriginId: route.from?.id || null,
          originalOriginName: route.from?.name || null,
          anchoredMidRoute: false,
        }
      : null);

  return {
    lockedTripId,
    departureTime,
    departureSec,
    arriveTime,
    arriveSec,
    trainId: activeTrainId,
    initialTrainId: resolvedInitialTrainId,
    originalLegBaselines: resolvedOriginalLegBaselines,
    trainAdjustment: trainAdjustment || null,
    boardingStop: defaultBoardingStop,
    shortTurnWarning: shortTurnWarning || null,
    shortTurnStopId: shortTurnStopId || null,
    corridorStops: Array.isArray(corridorStops) ? corridorStops : null,
    legTimings,
    stops,
    transfers,
    polylines: extractRoutePolylines(route),
    confirmedTransfers: { ...confirmedTransfers },
    isQuickOnboard: Boolean(isQuickOnboard),
    startedAt,
    isFollowingMap: Boolean(isFollowingMap),
    route,
  };
}

export function getTransitHandoffDepartures(
  transfer,
  {
    stationById = {},
    lineById = {},
    now = nowWIB(),
    limit = 3,
    includeRecentMinutes = 5,
    maxFutureMinutes = 180,
  } = {}
) {
  if (!transfer || !transfer.boardStation || !transfer.nextLeg?.line) return [];
  const boardStation = transfer.boardStation;
  const targetLineId = transfer.nextLeg.line.id;
  const nextFirstId = transfer.nextLegFirstStop?.id || null;
  const nextEndId = transfer.nextLegEndStop?.id || null;
  const nowSec = Number.isFinite(now?.sec) ? now.sec : nowWIB().sec;
  const nowOpSec = nowSec < 4 * 3600 ? nowSec + 86400 : nowSec;
  const minOpSec = nowOpSec - Math.max(0, includeRecentMinutes) * 60;
  const maxOpSec = nowOpSec + Math.max(1, maxFutureMinutes) * 60;

  const board = getStationBoard(boardStation, lineById, now);
  const groups = (board?.allItems || board?.items || []).filter((g) => g.lineId === targetLineId);

  const rawCandidates = [];
  const seen = new Set();
  for (const g of groups) {
    const rows = g.allRows?.length ? g.allRows : g.rows || [];
    for (const r of rows) {
      if (!r || !Number.isFinite(r.depSec)) continue;
      const rowOpSec = r.depSec < 4 * 3600 ? r.depSec + 86400 : r.depSec;
      if (rowOpSec < minOpSec || rowOpSec > maxOpSec) {
        continue;
      }
      const key = `${r.depSec}|${r.tid || ""}|${g.viaKey || r.via || ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      rawCandidates.push({ row: r, group: g, rowOpSec });
    }
  }
  rawCandidates.sort((a, b) => a.rowOpSec - b.rowOpSec);

  const results = [];
  for (const cand of rawCandidates) {
    if (results.length >= limit) break;
    const trip = getDepartureTripStops(boardStation, cand.row, cand.group, {
      stationById,
      lineById,
    });
    const tripStops = trip?.stops || [];
    const matchesFirst = nextFirstId
      ? tripStops.some((s, i) => i > 0 && s.station?.id === nextFirstId)
      : true;
    const matchesEnd = nextEndId
      ? tripStops.some((s, i) => i > 0 && s.station?.id === nextEndId)
      : false;
    if (!matchesFirst && !matchesEnd) continue;

    const legStops = transfer.nextLeg.stops || [];
    const byId = new Map(tripStops.map((s) => [s.station?.id, s]));
    const stopTimes = legStops.map((st, idx) => {
      const matched = byId.get(st.id);
      if (matched) {
        return {
          sec: matched.sec,
          time: matched.time || safeClockOf(matched.sec),
          exact: Boolean(matched.exact),
        };
      }
      const fallbackDur = Math.max(60, Math.round((transfer.nextLeg.minutes || legStops.length * 2) * 60));
      const estSec = Math.round(cand.row.depSec + (fallbackDur * idx) / Math.max(1, legStops.length - 1));
      return { sec: estSec, time: safeClockOf(estSec), exact: false };
    });
    const arriveSec = stopTimes[stopTimes.length - 1]?.sec ?? cand.row.depSec + (transfer.nextLeg.minutes || 10) * 60;

    results.push({
      id: `${targetLineId}|${cand.row.depSec}|${cand.row.tid || ""}`,
      departSec: cand.row.depSec,
      departTime: cand.row.time || safeClockOf(cand.row.depSec),
      arriveSec,
      arriveTime: safeClockOf(arriveSec),
      trainId: cand.row.tid || null,
      dest: cand.row.dest || cand.group.dest || transfer.nextLeg.trainDest || transfer.nextLegEndStop?.name || "",
      platform: cand.row.platform || cand.group.platform || transfer.nextLeg.platform || null,
      deltaMinutes: Math.round((cand.rowOpSec - nowOpSec) / 60),
      stopTimes,
    });
  }

  if (results.length === 0) {
    const leg = transfer.nextLeg;
    const rawDep = Number.isFinite(leg.departSec)
      ? leg.departSec
      : parseClockToSec(leg.departTime);
    if (Number.isFinite(rawDep)) {
      const depSec = ((Math.round(rawDep) % 86400) + 86400) % 86400;
      const rowOpSec = depSec < 4 * 3600 ? depSec + 86400 : depSec;
      if (rowOpSec >= minOpSec && rowOpSec <= maxOpSec) {
        const arrSec = Number.isFinite(leg.arriveSec)
          ? leg.arriveSec
          : depSec + Math.max(60, Math.round((leg.minutes || 10) * 60));
        results.push({
          id: `${targetLineId}|${depSec}|${leg.trainId || "planned"}`,
          departSec: depSec,
          departTime: leg.departTime || safeClockOf(depSec),
          arriveSec: arrSec,
          arriveTime: leg.arriveTime || safeClockOf(arrSec),
          trainId: leg.trainId || null,
          dest: leg.trainDest || transfer.nextLegEndStop?.name || "",
          platform: leg.platform || null,
          deltaMinutes: Math.round((rowOpSec - nowOpSec) / 60),
          stopTimes: Array.isArray(leg.stopTimes) ? leg.stopTimes : null,
        });
      }
    }
  }

  return results;
}

export const HUB_TRANSIT_MAX_FUTURE_MINUTES = 30;
export const HUB_TRANSIT_PREVIEW_MAX_STOPS = 2;
export const OFFICIAL_HUB_CROSS_MODE_MAX_METERS = 550;
export const GPS_HUB_CRUISE_SPEED_KMH = 15;

export function getOfficialCrossModePartners(
  station,
  allStations = [],
  maxMeters = OFFICIAL_HUB_CROSS_MODE_MAX_METERS
) {
  if (!station || !isStationOperational(station)) return [];
  if (!Number.isFinite(station.lat) || !Number.isFinite(station.lng)) return [];
  if (!Array.isArray(allStations) || allStations.length === 0) return [];
  if (isBusMode(station.mode)) return [];

  const partners = [];
  for (const st of allStations) {
    if (!st || st.id === station.id || !isStationOperational(st)) continue;
    if (isBusMode(st.mode) || st.mode === station.mode) continue;
    if (!Number.isFinite(st.lat) || !Number.isFinite(st.lng)) continue;
    const meters = Math.round(haversineMeters(station, st));
    if (meters <= maxMeters) {
      partners.push({ station: st, meters });
    }
  }
  partners.sort((a, b) => a.meters - b.meters || a.station.name.localeCompare(b.station.name, "id"));
  return partners.map((p) => p.station);
}

const HUB_LINE_SHORT_LABELS = {
  "krl-B": "Lin Bogor",
  "krl-C": "Lin Cikarang",
  "krl-R": "Lin Rangkas",
  "krl-T": "Lin Tangerang",
  "krl-TP": "Lin Priok",
  "krl-A": "Basoetta",
  "krl-LW": "Walahar",
  "krl-LJ": "Jatiluhur",
  "krl-LM": "Merak",
  "mrt-M": "MRT",
  "lrt-BK": "LRT Bekasi",
  "lrt-CB": "LRT Cibubur",
  "lrt-S": "LRT Jakarta",
  "kalayang-CGK": "Kalayang",
};

export function buildHubTransitPreview(option, fallbackStation = null) {
  if (!option || !Array.isArray(option.stops) || option.stops.length < 2) return null;
  const stops = option.stops
    .filter((s) => s?.station)
    .map((s) => ({
      station: s.station,
      stationId: s.station.id,
      stationName: s.station.name,
      sec: Number.isFinite(s.sec) ? s.sec : null,
      time: s.time || (Number.isFinite(s.sec) ? safeClockOf(s.sec) : null),
      exact: Boolean(s.exact),
    }));
  if (stops.length < 2) return null;
  const originStation = option.sourceStation || stops[0].station || fallbackStation;
  const destStation = stops[stops.length - 1].station;
  return {
    option,
    lineId: option.lineId || option.line?.id || null,
    line: option.line || null,
    lineName: option.lineName || getLineDisplayName(option.line) || "",
    trainId: option.trainId || "",
    originStation,
    originName: originStation?.name || stops[0].stationName,
    dest: option.terminusName || option.dest || destStation?.name || "",
    departureTime: option.departureTime || stops[0].time || "",
    arriveTime: stops[stops.length - 1].time || "",
    totalStops: stops.length - 1,
    stops,
  };
}

export function getHubTransitGroups(
  station,
  {
    partnerStations = [],
    currentLineId = null,
    stationById = {},
    lineById = {},
    now = nowWIB(),
    maxFutureMinutes = HUB_TRANSIT_MAX_FUTURE_MINUTES,
    perLineLimit = 2,
  } = {}
) {
  if (!station || !isStationOperational(station)) return [];

  const stationsToScan = [];
  const primaryHasOtherLine = !currentLineId || (station.lines || []).some((id) => id !== currentLineId);
  if (primaryHasOtherLine) {
    stationsToScan.push({ station, excludeLineId: currentLineId, isCrossMode: false });
  }
  const seenStationIds = new Set([station.id]);
  for (const partner of partnerStations || []) {
    if (!partner || seenStationIds.has(partner.id) || !isStationOperational(partner)) continue;
    seenStationIds.add(partner.id);
    stationsToScan.push({
      station: partner,
      excludeLineId: null,
      isCrossMode: partner.mode !== station.mode,
    });
  }

  const byLine = new Map();
  for (const src of stationsToScan) {
    const opts = getUpcomingHubTransitOptions(src.station, {
      currentLineId: src.excludeLineId,
      stationById,
      lineById,
      now,
      maxFutureMinutes,
      limit: 12,
    });
    for (const opt of opts) {
      if (src.excludeLineId && opt.lineId === src.excludeLineId) continue;
      let bucket = byLine.get(opt.lineId);
      if (!bucket) {
        const vis = getLineVisual(opt.line || opt.lineId, opt.line?.mode);
        bucket = {
          id: opt.lineId,
          lineId: opt.lineId,
          line: opt.line,
          mode: opt.line?.mode || src.station.mode,
          code: vis.code,
          shortLabel: HUB_LINE_SHORT_LABELS[opt.lineId] || opt.lineName || opt.lineId,
          station: src.station,
          stationName: src.station.name,
          isCrossMode: src.isCrossMode,
          items: [],
          seenItemIds: new Set(),
        };
        byLine.set(opt.lineId, bucket);
      }
      if (!bucket.seenItemIds.has(opt.id)) {
        bucket.seenItemIds.add(opt.id);
        bucket.items.push({ ...opt, sourceStation: src.station });
      }
    }
  }

  return Array.from(byLine.values())
    .sort((a, b) => {
      const ra = LINE_ORDER_RANK[a.lineId] ?? 99;
      const rb = LINE_ORDER_RANK[b.lineId] ?? 99;
      if (ra !== rb) return ra - rb;
      return a.shortLabel.localeCompare(b.shortLabel, "id");
    })
    .map((g) => ({
      id: g.id,
      lineId: g.lineId,
      line: g.line,
      mode: g.mode,
      code: g.code,
      shortLabel: g.shortLabel,
      station: g.station,
      stationName: g.stationName,
      isCrossMode: g.isCrossMode,
      totalCount: g.items.length,
      items: g.items.slice(0, Math.max(1, perLineLimit)),
    }));
}

export function resolveTransitLookupNow(now = nowWIB(), arrivalSec = null) {
  const base = now || nowWIB();
  if (!Number.isFinite(arrivalSec)) return base;
  const baseSec = Number.isFinite(base.sec) ? base.sec : nowWIB().sec;
  const baseOpSec = baseSec < 4 * 3600 ? baseSec + 86400 : baseSec;
  const arrNorm = ((Math.round(arrivalSec) % 86400) + 86400) % 86400;
  const arrOpSec = arrNorm < 4 * 3600 ? arrNorm + 86400 : arrNorm;
  if (arrOpSec <= baseOpSec) return base;
  return { ...base, sec: arrNorm };
}

// Ambil kereta lanjutan terdekat di stasiun hub untuk pratinjau langsung:
// hanya yang belum lewat (>= now) dan tidak terlalu jauh (<= maxFutureMinutes).
export function getUpcomingHubTransitOptions(
  station,
  {
    currentLineId = null,
    stationById = {},
    lineById = {},
    now = nowWIB(),
    maxFutureMinutes = HUB_TRANSIT_MAX_FUTURE_MINUTES,
    limit = 3,
  } = {}
) {
  if (!station || !isStationOperational(station)) return [];
  const board = getStationBoard(station, lineById, now);
  const allGroups = board?.allItems || board?.items || [];
  if (!allGroups.length) return [];

  const otherLineGroups = currentLineId
    ? allGroups.filter((g) => g.lineId !== currentLineId)
    : allGroups;
  const groups = otherLineGroups.length > 0 ? otherLineGroups : allGroups;

  const nowSec = Number.isFinite(now?.sec) ? now.sec : nowWIB().sec;
  const nowOpSec = nowSec < 4 * 3600 ? nowSec + 86400 : nowSec;
  const maxOpSec = nowOpSec + Math.max(1, maxFutureMinutes) * 60;

  const raw = [];
  const seen = new Set();
  for (const g of groups) {
    const rows = g.allRows?.length ? g.allRows : g.rows || [];
    for (const r of rows) {
      if (!r || !Number.isFinite(r.depSec)) continue;
      const rowOpSec = r.depSec < 4 * 3600 ? r.depSec + 86400 : r.depSec;
      if (rowOpSec < nowOpSec || rowOpSec > maxOpSec) continue;
      const destLabel = r.dest || g.dest || "";
      const viaLabel = g.viaKey || r.via || "";
      const key = `${g.lineId}|${destLabel}|${r.depSec}|${r.tid || ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      raw.push({ row: r, group: g, rowOpSec, destLabel, viaLabel });
    }
  }

  raw.sort(
    (a, b) =>
      a.rowOpSec - b.rowOpSec ||
      String(a.row.tid || "").localeCompare(String(b.row.tid || ""), "id") ||
      a.destLabel.localeCompare(b.destLabel, "id")
  );

  const results = [];
  for (const cand of raw) {
    if (results.length >= limit) break;
    const trip = getDepartureTripStops(station, cand.row, cand.group, {
      stationById,
      lineById,
    });
    const stops = trip?.stops?.length >= 2 ? trip.stops : [];
    const line = trip?.line || lineById[cand.group.lineId] || null;
    if (!stops.length || !line) continue;
    const defaultDestStation = stops[stops.length - 1].station;
    if (!defaultDestStation || defaultDestStation.id === station.id) continue;

    const deltaMinutes = Math.max(0, Math.round((cand.rowOpSec - nowOpSec) / 60));
    results.push({
      id: `${cand.group.lineId}|${cand.destLabel}|${cand.viaLabel}|${cand.row.depSec}|${cand.row.tid || ""}`,
      lineId: cand.group.lineId,
      line,
      lineName: getLineDisplayName(line) || cand.group.lineId,
      dest: cand.destLabel || defaultDestStation.name,
      terminusName: defaultDestStation.name,
      viaLabel: cand.viaLabel,
      departureTime: cand.row.time || safeClockOf(cand.row.depSec),
      departSec: cand.row.depSec,
      deltaMinutes,
      platform: cand.row.platform || cand.group.platform || null,
      trainId: cand.row.tid || "",
      stops,
      defaultDestStation,
      row: cand.row,
      group: cand.group,
    });
  }

  return results;
}

export function pickNearestTransitDeparture(departures, actualDepartSec) {
  if (!Array.isArray(departures) || departures.length === 0) return null;
  if (!Number.isFinite(actualDepartSec)) return departures[0];
  const actualOpSec = actualDepartSec < 4 * 3600 ? actualDepartSec + 86400 : actualDepartSec;
  let best = departures[0];
  let bestDiff = Infinity;
  for (const dep of departures) {
    if (!Number.isFinite(dep?.departSec)) continue;
    const depOpSec = dep.departSec < 4 * 3600 ? dep.departSec + 86400 : dep.departSec;
    const diff = Math.abs(depOpSec - actualOpSec);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = dep;
    }
  }
  return best;
}

export function confirmTransitHandoff(
  session,
  transferIndex,
  selectedDeparture = null,
  { mode = "manual", confirmedAt = Date.now(), nowSec = null } = {}
) {
  if (!session || !Array.isArray(session.transfers)) return session;
  const transfer = session.transfers[transferIndex];
  if (!transfer) return session;

  const origLegs = session.route?.legs || [];
  const targetLeg = origLegs[transfer.toLegIndex];
  if (!targetLeg) return session;

  const oldDepSec = Number.isFinite(targetLeg.departSec)
    ? targetLeg.departSec
    : parseClockToSec(targetLeg.departTime) ?? session.departureSec;
  const newDepSec = Number.isFinite(selectedDeparture?.departSec)
    ? selectedDeparture.departSec
    : Number.isFinite(nowSec)
      ? nowSec
      : oldDepSec;
  const newDepTime = selectedDeparture?.departTime || safeClockOf(newDepSec);
  const deltaSec = resolveRelativeTripSec(newDepSec, session.departureSec) -
    resolveRelativeTripSec(oldDepSec, session.departureSec);

  const shiftStopTimes = (stopTimes, shift) =>
    Array.isArray(stopTimes)
      ? stopTimes.map((st) => {
          const baseSec = Number.isFinite(st?.sec) ? st.sec : parseClockToSec(st?.time);
          if (!Number.isFinite(baseSec)) return st;
          const shifted = ((Math.round(baseSec + shift) % 86400) + 86400) % 86400;
          return { ...st, sec: shifted, time: safeClockOf(shifted) };
        })
      : stopTimes;

  const updatedLegs = origLegs.map((leg, idx) => {
    if (idx < transfer.toLegIndex) return leg;
    if (idx === transfer.toLegIndex) {
      const hasExactStopTimes =
        Array.isArray(selectedDeparture?.stopTimes) &&
        selectedDeparture.stopTimes.length === (leg.stops?.length || 0);
      const nextStopTimes = hasExactStopTimes
        ? selectedDeparture.stopTimes
        : shiftStopTimes(leg.stopTimes, deltaSec);
      const nextArrSec = Number.isFinite(selectedDeparture?.arriveSec)
        ? selectedDeparture.arriveSec
        : Number.isFinite(leg.arriveSec)
          ? ((Math.round(leg.arriveSec + deltaSec) % 86400) + 86400) % 86400
          : ((Math.round(newDepSec + Math.max(60, (leg.minutes || 10) * 60)) % 86400) + 86400) % 86400;
      const nextArrTime = selectedDeparture?.arriveTime || safeClockOf(nextArrSec);
      const durMin = Math.max(
        1,
        Math.round((resolveRelativeTripSec(nextArrSec, newDepSec) - newDepSec) / 60)
      );
      return {
        ...leg,
        departSec: newDepSec,
        departTime: newDepTime,
        arriveSec: nextArrSec,
        arriveTime: nextArrTime,
        minutes: durMin,
        trainId: selectedDeparture?.trainId ?? leg.trainId ?? null,
        platform: selectedDeparture?.platform ?? leg.platform ?? null,
        stopTimes: nextStopTimes,
      };
    }
    if (!deltaSec) return leg;
    const legDep = Number.isFinite(leg.departSec)
      ? ((Math.round(leg.departSec + deltaSec) % 86400) + 86400) % 86400
      : leg.departSec;
    const legArr = Number.isFinite(leg.arriveSec)
      ? ((Math.round(leg.arriveSec + deltaSec) % 86400) + 86400) % 86400
      : leg.arriveSec;
    return {
      ...leg,
      departSec: legDep,
      departTime: Number.isFinite(legDep) ? safeClockOf(legDep) : leg.departTime,
      arriveSec: legArr,
      arriveTime: Number.isFinite(legArr) ? safeClockOf(legArr) : leg.arriveTime,
      stopTimes: shiftStopTimes(leg.stopTimes, deltaSec),
    };
  });

  const lastLeg = updatedLegs[updatedLegs.length - 1];
  const updatedArriveSec = Number.isFinite(lastLeg?.arriveSec) ? lastLeg.arriveSec : session.arriveSec;
  const updatedRoute = {
    ...session.route,
    legs: updatedLegs,
    arriveSec: updatedArriveSec,
    arriveTime: lastLeg?.arriveTime || safeClockOf(updatedArriveSec),
  };

  const statusText = `Berangkat dari ${transfer.transitStationName} ke ${transfer.nextLegLabel}.`;
  return createTrackingSession(updatedRoute, {
    startedAt: session.startedAt,
    isFollowingMap: session.isFollowingMap,
    isQuickOnboard: session.isQuickOnboard,
    lockedTripIdOverride: session.lockedTripId,
    initialTrainId: session.initialTrainId,
    originalLegBaselines: session.originalLegBaselines,
    activeTrainIdOverride: selectedDeparture?.trainId ?? targetLeg.trainId ?? session.trainId ?? null,
    trainAdjustment: null,
    confirmedTransfers: {
      ...(session.confirmedTransfers || {}),
      [transferIndex]: {
        transferIndex,
        mode,
        departSec: newDepSec,
        departTime: newDepTime,
        trainId: selectedDeparture?.trainId ?? targetLeg.trainId ?? null,
        transitStationName: transfer.transitStationName,
        nextLegLabel: transfer.nextLegLabel,
        confirmedAt,
        statusText,
      },
    },
  });
}

function toOpSec(sec) {
  const norm = ((Math.round(sec) % 86400) + 86400) % 86400;
  return norm < 4 * 3600 ? norm + 86400 : norm;
}

export function resolveActiveTrainAnchor(session, progress = null) {
  if (!session || !Array.isArray(session.stops) || session.stops.length < 2) return null;
  if (progress?.isArrived) return null;

  const stops = session.stops;
  const lastIdx = stops.length - 1;
  let anchorStopIndex = Math.min(lastIdx, Math.max(0, progress?.passedStopIndex ?? 0));

  // Jika pengguna sudah berada di radius stasiun berikutnya (mis. peron hub Manggarai) namun indeks GPS belum maju, jangkar ke stasiun tersebut.
  if (anchorStopIndex < lastIdx && progress?.coords && Number.isFinite(progress.coords.lat) && Number.isFinite(progress.coords.lng)) {
    const currStop = stops[anchorStopIndex];
    const nextStop = stops[anchorStopIndex + 1];
    if (
      nextStop?.station &&
      nextStop.legIndex === currStop?.legIndex &&
      Number.isFinite(nextStop.station.lat) &&
      Number.isFinite(nextStop.station.lng) &&
      haversineMeters(progress.coords, nextStop.station) <= GPS_TRANSIT_RADIUS_METERS
    ) {
      anchorStopIndex += 1;
    }
  }

  const anchorStop = stops[anchorStopIndex];
  const legIndex = anchorStop?.legIndex;
  const leg = Number.isFinite(legIndex) ? session.route?.legs?.[legIndex] : null;
  if (!anchorStop || !leg || leg.type !== "ride" || !Array.isArray(leg.stops)) return null;

  const legStopOffset = leg.stops.findIndex((s) => s.id === anchorStop.stationId);
  if (legStopOffset < 0 || legStopOffset >= leg.stops.length - 1) return null;

  return {
    anchorStopIndex,
    anchorStop,
    anchorStation: anchorStop.station,
    legIndex,
    leg,
    legStopOffset,
    remainingLegStops: leg.stops.slice(legStopOffset),
  };
}

export function getActiveLegTrainCandidates(
  session,
  progress = null,
  {
    stationById = {},
    lineById = {},
    now = nowWIB(),
    includeRecentMinutes = 15,
    maxFutureMinutes = 30,
    limit = 5,
  } = {}
) {
  const anchor = resolveActiveTrainAnchor(session, progress);
  if (!anchor || !anchor.anchorStation || !anchor.leg?.line) return null;

  const { anchorStation, anchorStopIndex, legIndex, leg, legStopOffset, remainingLegStops } = anchor;
  const targetLineId = leg.line.id;
  const nextStopId = remainingLegStops[1]?.id || null;
  const legEndId = remainingLegStops[remainingLegStops.length - 1]?.id || null;
  const nowSec = Number.isFinite(now?.sec) ? now.sec : nowWIB().sec;
  const nowOpSec = toOpSec(nowSec);
  const minOpSec = nowOpSec - Math.max(0, includeRecentMinutes) * 60;
  const maxOpSec = nowOpSec + Math.max(1, maxFutureMinutes) * 60;

  const origBaseline = session.originalLegBaselines?.[legIndex] || null;
  const origAnchorEntry = origBaseline?.stopTimes?.[legStopOffset] || null;
  const originalAnchorSec = Number.isFinite(origAnchorEntry?.sec) ? origAnchorEntry.sec : null;
  const originalAnchorOpSec = Number.isFinite(originalAnchorSec) ? toOpSec(originalAnchorSec) : null;
  const originalTrainId = origBaseline?.trainId || session.initialTrainId || null;

  const board = getStationBoard(anchorStation, lineById, now);
  const groups = (board?.allItems || board?.items || []).filter((g) => g.lineId === targetLineId);

  const rawCandidates = [];
  const seen = new Set();
  for (const g of groups) {
    const rows = g.allRows?.length ? g.allRows : g.rows || [];
    for (const r of rows) {
      if (!r || !Number.isFinite(r.depSec)) continue;
      const rowOpSec = toOpSec(r.depSec);
      if (rowOpSec < minOpSec || rowOpSec > maxOpSec) continue;
      const key = `${r.depSec}|${r.tid || ""}|${g.viaKey || r.via || ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      rawCandidates.push({ row: r, group: g, rowOpSec });
    }
  }

  rawCandidates.sort(
    (a, b) =>
      Math.abs(a.rowOpSec - nowOpSec) - Math.abs(b.rowOpSec - nowOpSec) ||
      a.rowOpSec - b.rowOpSec
  );

  const candidates = [];
  for (const cand of rawCandidates) {
    if (candidates.length >= limit) break;
    const trip = getDepartureTripStops(anchorStation, cand.row, cand.group, {
      stationById,
      lineById,
    });
    const tripStops = trip?.stops || [];
    const matchesNext = nextStopId
      ? tripStops.some((s, i) => i > 0 && s.station?.id === nextStopId)
      : true;
    const matchesEnd = legEndId
      ? tripStops.some((s, i) => i > 0 && s.station?.id === legEndId)
      : false;
    if (!matchesNext && !matchesEnd) continue;

    const byId = new Map(tripStops.map((s) => [s.station?.id, s]));
    const fallbackDur = Math.max(60, Math.round((leg.minutes || remainingLegStops.length * 2) * 60));
    const stopTimes = remainingLegStops.map((st, idx) => {
      const matched = byId.get(st.id);
      if (matched && Number.isFinite(matched.sec)) {
        return {
          sec: matched.sec,
          time: matched.time || safeClockOf(matched.sec),
          exact: Boolean(matched.exact),
        };
      }
      const estSec = ((Math.round(cand.row.depSec + (fallbackDur * idx) / Math.max(1, remainingLegStops.length - 1)) % 86400) + 86400) % 86400;
      return { sec: estSec, time: safeClockOf(estSec), exact: false };
    });

    const deltaMinutes = Math.round((cand.rowOpSec - nowOpSec) / 60);
    const willReanchor = nowOpSec > cand.rowOpSec + 60;
    const effectiveAnchorOpSec = willReanchor ? nowOpSec : cand.rowOpSec;
    const effectiveAnchorSec = ((Math.round(effectiveAnchorOpSec) % 86400) + 86400) % 86400;
    const alignsWithOriginal =
      originalAnchorOpSec !== null && Math.abs(effectiveAnchorOpSec - originalAnchorOpSec) <= 90;
    const trainId = cand.row.tid || null;
    const isCurrentTrain = Boolean(leg.trainId && trainId && String(leg.trainId) === String(trainId));
    const isOriginalTrain = Boolean(originalTrainId && trainId && String(originalTrainId) === String(trainId));

    candidates.push({
      id: `${targetLineId}|${cand.row.depSec}|${trainId || ""}`,
      lineId: targetLineId,
      line: leg.line,
      trainId,
      departSec: cand.row.depSec,
      departTime: cand.row.time || safeClockOf(cand.row.depSec),
      effectiveDepartSec: effectiveAnchorSec,
      effectiveDepartTime: safeClockOf(effectiveAnchorSec),
      willReanchor,
      dest: cand.row.dest || cand.group.dest || leg.trainDest || remainingLegStops[remainingLegStops.length - 1]?.name || "",
      platform: cand.row.platform || cand.group.platform || leg.platform || null,
      deltaMinutes,
      isCurrentTrain,
      isOriginalTrain,
      alignsWithOriginal,
      stopTimes,
    });
  }

  return {
    anchorStation,
    anchorStopIndex,
    legIndex,
    legStopOffset,
    line: leg.line,
    currentTrainId: leg.trainId || session.trainId || null,
    originalTrainId,
    originalAnchorSec,
    originalAnchorTime: Number.isFinite(originalAnchorSec) ? safeClockOf(originalAnchorSec) : null,
    candidates,
  };
}

export function reconcileTrackingTrainSwitch(
  session,
  progress = null,
  selection = null,
  {
    nowSec = null,
    adjustedAt = Date.now(),
    gpsFix = null,
    allStations = null,
  } = {}
) {
  const anchor = resolveActiveTrainAnchor(session, progress);
  if (!anchor || !selection) {
    return { session, progress, reconciliation: null };
  }

  const { anchorStation, anchorStopIndex, legIndex, leg, legStopOffset, remainingLegStops } = anchor;
  const effectiveNowSec = Number.isFinite(nowSec) ? nowSec : nowWIB().sec;
  const nowOpSec = toOpSec(effectiveNowSec);
  const origBaseline = session.originalLegBaselines?.[legIndex] || null;
  const origAnchorSec = origBaseline?.stopTimes?.[legStopOffset]?.sec;
  const origAnchorOpSec = Number.isFinite(origAnchorSec) ? toOpSec(origAnchorSec) : null;
  const originalTrainId = origBaseline?.trainId || session.initialTrainId || null;
  const previousTrainId = leg.trainId || session.trainId || null;

  const mode =
    selection.mode ||
    (Array.isArray(selection.stopTimes) || Number.isFinite(selection.departSec) ? "candidate" : "sync_now");
  const candidate = selection.candidate || (mode === "candidate" ? selection : null);

  const shiftTimes = (list, shiftSec) =>
    list.map((st) => {
      const base = Number.isFinite(st?.sec) ? st.sec : parseClockToSec(st?.time);
      if (!Number.isFinite(base)) return st;
      const shifted = ((Math.round(base + shiftSec) % 86400) + 86400) % 86400;
      return { ...st, sec: shifted, time: safeClockOf(shifted) };
    });

  const existingStopTimes = (leg.stops || []).map((st, idx) => {
    const raw = leg.stopTimes?.[idx];
    const sec = Number.isFinite(raw?.sec) ? raw.sec : parseClockToSec(raw?.time);
    return {
      sec: Number.isFinite(sec) ? sec : session.departureSec + idx * 180,
      time: raw?.time || (Number.isFinite(sec) ? safeClockOf(sec) : safeClockOf(session.departureSec + idx * 180)),
      exact: Boolean(raw?.exact),
    };
  });

  let nextRemainingStopTimes = existingStopTimes.slice(legStopOffset);
  let nextTrainId = previousTrainId;
  let nextPlatform = leg.platform || null;
  let reanchorShiftSec = 0;
  let alignedWithOriginal = false;

  if (mode === "realign_original" && origBaseline?.stopTimes?.length === leg.stops.length) {
    nextRemainingStopTimes = origBaseline.stopTimes.slice(legStopOffset).map((st) => ({
      sec: st.sec,
      time: st.time || safeClockOf(st.sec),
      exact: Boolean(st.exact),
    }));
    nextTrainId = originalTrainId || previousTrainId;
    alignedWithOriginal = true;
  } else if (mode === "candidate" && candidate) {
    const candStopTimes =
      Array.isArray(candidate.stopTimes) && candidate.stopTimes.length === remainingLegStops.length
        ? candidate.stopTimes
        : nextRemainingStopTimes;
    const rawCandDep = Number.isFinite(candidate.departSec)
      ? candidate.departSec
      : candStopTimes[0]?.sec;
    const candDepOpSec = Number.isFinite(rawCandDep) ? toOpSec(rawCandDep) : nowOpSec;
    // Jika kereta pengganti sudah lewat jadwal di stasiun ini (kereta telat yang baru berangkat), re-anchor ke jam sekarang agar ETA tidak melompat ke masa lalu.
    if (nowOpSec > candDepOpSec + 60) {
      reanchorShiftSec = nowOpSec - candDepOpSec;
      nextRemainingStopTimes = shiftTimes(candStopTimes, reanchorShiftSec);
    } else {
      nextRemainingStopTimes = candStopTimes.map((st) => ({
        sec: st.sec,
        time: st.time || safeClockOf(st.sec),
        exact: Boolean(st.exact),
      }));
    }
    nextTrainId = candidate.trainId ?? previousTrainId;
    nextPlatform = candidate.platform ?? leg.platform ?? null;
    const effectiveAnchorOpSec = toOpSec(nextRemainingStopTimes[0]?.sec ?? effectiveNowSec);
    alignedWithOriginal =
      Boolean(originalTrainId && nextTrainId && String(originalTrainId) === String(nextTrainId)) ||
      (origAnchorOpSec !== null && Math.abs(effectiveAnchorOpSec - origAnchorOpSec) <= 90);
  } else {
    // mode === "sync_now": jangkar ulang sisa perjalanan dari stasiun sekarang ke jam aktual tanpa mereset rute utama.
    const currentAnchorOpSec = toOpSec(existingStopTimes[legStopOffset]?.sec ?? effectiveNowSec);
    reanchorShiftSec = nowOpSec - currentAnchorOpSec;
    nextRemainingStopTimes = shiftTimes(existingStopTimes.slice(legStopOffset), reanchorShiftSec);
    alignedWithOriginal = origAnchorOpSec !== null && Math.abs(nowOpSec - origAnchorOpSec) <= 90;
    if (alignedWithOriginal && originalTrainId) {
      nextTrainId = originalTrainId;
    }
  }

  const mergedStopTimes = [
    ...existingStopTimes.slice(0, legStopOffset),
    ...nextRemainingStopTimes,
  ];
  const newLegEndSec = mergedStopTimes[mergedStopTimes.length - 1]?.sec ?? leg.arriveSec;
  const oldLegEndSec = existingStopTimes[existingStopTimes.length - 1]?.sec ?? leg.arriveSec;
  const downstreamDeltaSec =
    Number.isFinite(newLegEndSec) && Number.isFinite(oldLegEndSec)
      ? toOpSec(newLegEndSec) - toOpSec(oldLegEndSec)
      : 0;

  const updatedLegs = (session.route?.legs || []).map((item, idx) => {
    if (idx < legIndex) return item;
    if (idx === legIndex) {
      const nextDepSec = legStopOffset === 0 ? mergedStopTimes[0].sec : item.departSec;
      const nextArrSec = mergedStopTimes[mergedStopTimes.length - 1].sec;
      const durMin = Math.max(
        1,
        Math.round((resolveRelativeTripSec(nextArrSec, nextDepSec) - nextDepSec) / 60)
      );
      return {
        ...item,
        departSec: nextDepSec,
        departTime: safeClockOf(nextDepSec),
        arriveSec: nextArrSec,
        arriveTime: safeClockOf(nextArrSec),
        minutes: durMin,
        trainId: nextTrainId,
        platform: nextPlatform,
        stopTimes: mergedStopTimes,
      };
    }
    if (!downstreamDeltaSec) return item;
    const shiftedDep = Number.isFinite(item.departSec)
      ? ((Math.round(item.departSec + downstreamDeltaSec) % 86400) + 86400) % 86400
      : item.departSec;
    const shiftedArr = Number.isFinite(item.arriveSec)
      ? ((Math.round(item.arriveSec + downstreamDeltaSec) % 86400) + 86400) % 86400
      : item.arriveSec;
    return {
      ...item,
      departSec: shiftedDep,
      departTime: Number.isFinite(shiftedDep) ? safeClockOf(shiftedDep) : item.departTime,
      arriveSec: shiftedArr,
      arriveTime: Number.isFinite(shiftedArr) ? safeClockOf(shiftedArr) : item.arriveTime,
      stopTimes: Array.isArray(item.stopTimes) ? shiftTimes(item.stopTimes, downstreamDeltaSec) : item.stopTimes,
    };
  });

  const firstLeg = updatedLegs[0];
  const lastLeg = updatedLegs[updatedLegs.length - 1];
  const updatedDepSec = Number.isFinite(firstLeg?.departSec) ? firstLeg.departSec : session.departureSec;
  const updatedArrSec = Number.isFinite(lastLeg?.arriveSec) ? lastLeg.arriveSec : session.arriveSec;
  const updatedRoute = {
    ...session.route,
    legs: updatedLegs,
    departSec: updatedDepSec,
    departTime: firstLeg?.departTime || safeClockOf(updatedDepSec),
    arriveSec: updatedArrSec,
    arriveTime: lastLeg?.arriveTime || safeClockOf(updatedArrSec),
  };

  let summaryText;
  if (mode === "realign_original" && originalTrainId) {
    summaryText = `Selaras kembali jadwal KA ${originalTrainId} dari ${anchorStation.name}`;
  } else if (alignedWithOriginal && originalTrainId && nextTrainId && String(nextTrainId) !== String(originalTrainId)) {
    summaryText = `KA ${nextTrainId} di ${anchorStation.name} · selaras ritme KA ${originalTrainId}`;
  } else if (alignedWithOriginal && originalTrainId) {
    summaryText = `Selaras ritme KA ${originalTrainId} dari ${anchorStation.name}`;
  } else if (nextTrainId) {
    summaryText = `Pindah ke KA ${nextTrainId} di ${anchorStation.name}`;
  } else {
    summaryText = `Jadwal diselaraskan dari ${anchorStation.name}`;
  }

  const trainAdjustment = {
    mode,
    stationId: anchorStation.id,
    stationName: anchorStation.name,
    anchorStopIndex,
    legIndex,
    fromTrainId: previousTrainId,
    toTrainId: nextTrainId,
    originalTrainId,
    reanchorShiftMinutes: Math.round(reanchorShiftSec / 60),
    alignedWithOriginal,
    adjustedAt,
    summaryText,
  };

  const nextSession = createTrackingSession(updatedRoute, {
    startedAt: session.startedAt,
    isFollowingMap: session.isFollowingMap,
    isQuickOnboard: session.isQuickOnboard,
    confirmedTransfers: session.confirmedTransfers,
    lockedTripIdOverride: session.lockedTripId,
    initialTrainId: session.initialTrainId,
    originalLegBaselines: session.originalLegBaselines,
    activeTrainIdOverride: nextTrainId,
    trainAdjustment,
  });

  // Reset offset telat, sampel kecepatan lama, dan debounce agar tidak ada sisa offset dari kereta sebelumnya.
  const sanitizedPrevProgress = progress
    ? {
        ...progress,
        passedStopIndex: Math.max(progress.passedStopIndex ?? 0, anchorStopIndex),
        pendingStopAdvanceIdx: null,
        delayOffsetMinutes: 0,
        hasDelayCalibration: false,
        delayStatusLabel: null,
        speedKmh: null,
        speedLabel: null,
        speedSamples: [],
        lastSpeedFix: null,
        firstEvalRelSec: resolveRelativeTripSec(effectiveNowSec, nextSession.departureSec),
      }
    : {
        passedStopIndex: anchorStopIndex,
        pendingStopAdvanceIdx: null,
        delayOffsetMinutes: 0,
        hasDelayCalibration: false,
        delayStatusLabel: null,
        speedSamples: [],
        lastSpeedFix: null,
        firstEvalRelSec: resolveRelativeTripSec(effectiveNowSec, nextSession.departureSec),
      };

  const evalFix =
    gpsFix ||
    (progress?.coords
      ? {
          lat: progress.coords.lat,
          lng: progress.coords.lng,
          accuracy: Number.isFinite(progress.accuracy) ? progress.accuracy : 15,
          timestamp: adjustedAt,
        }
      : null);

  const nextProgress = evaluateTrackingProgress(
    nextSession,
    evalFix,
    sanitizedPrevProgress,
    effectiveNowSec,
    { allStations }
  );

  return {
    session: nextSession,
    progress: nextProgress,
    reconciliation: trainAdjustment,
  };
}

export function evaluateTrackingProgress(
  session,
  gpsFix = null,
  previousProgress = null,
  nowSec = null,
  options = {}
) {
  if (!session || !Array.isArray(session.stops) || session.stops.length === 0) return null;

  const stops = session.stops;
  const lastIdx = stops.length - 1;
  const effectiveNowSec = Number.isFinite(nowSec) ? nowSec : nowWIB().sec;
  const relNowSec = resolveRelativeTripSec(effectiveNowSec, session.departureSec);

  const hasValidCoords = Boolean(
    gpsFix && Number.isFinite(gpsFix.lat) && Number.isFinite(gpsFix.lng)
  );
  const accuracy = Number.isFinite(gpsFix?.accuracy) ? gpsFix.accuracy : null;
  const isLowSignal = !hasValidCoords || (accuracy !== null && accuracy > GPS_LOW_ACCURACY_METERS);

  let passedStopIndex = Math.min(lastIdx, Math.max(0, previousProgress?.passedStopIndex ?? 0));
  let pendingStopAdvanceIdx = previousProgress?.pendingStopAdvanceIdx ?? null;
  let arrivedStopIdx = Number.isInteger(previousProgress?.arrivedStopIdx)
    ? previousProgress.arrivedStopIdx
    : null;
  let arrivedStopMinDist = Number.isFinite(previousProgress?.arrivedStopMinDist)
    ? previousProgress.arrivedStopMinDist
    : null;
  let isArrived = Boolean(previousProgress?.isArrived);
  let shouldAutoStop = false;
  let distanceToNearestMeters = previousProgress?.distanceToNearestMeters ?? null;
  let distanceToDestinationMeters = previousProgress?.distanceToDestinationMeters ?? null;
  let coords = previousProgress?.coords ?? null;
  let signalStatus = isLowSignal ? "low" : "good";
  let speedKmh = Number.isFinite(previousProgress?.speedKmh) ? previousProgress.speedKmh : null;
  let speedLabel = previousProgress?.speedLabel ?? null;
  let isStopped = Boolean(previousProgress?.isStopped);
  let speedSamples = Array.isArray(previousProgress?.speedSamples)
    ? previousProgress.speedSamples
    : [];
  let lastSpeedFix = previousProgress?.lastSpeedFix ?? null;
  let delayOffsetMinutes = Number.isFinite(previousProgress?.delayOffsetMinutes)
    ? previousProgress.delayOffsetMinutes
    : 0;
  let hasDelayCalibration = Boolean(previousProgress?.hasDelayCalibration);
  const firstEvalRelSec = Number.isFinite(previousProgress?.firstEvalRelSec)
    ? previousProgress.firstEvalRelSec
    : relNowSec;
  const elapsedTrackingSec = Math.max(0, relNowSec - firstEvalRelSec);
  const hasGoodPrev = Boolean(previousProgress && previousProgress.signalStatus === "good");

  const originStation = stops[0]?.station || session.route?.from || null;
  const destStation = stops[lastIdx]?.station || session.route?.to || null;
  const hasDistinctDestination = Boolean(
    originStation && destStation && originStation.id !== destStation.id && stops.length >= 2
  );

  const pendingTransfer =
    (session.transfers || []).find((t) => !session.confirmedTransfers?.[t.transferIndex]) || null;
  let transitHandoff = null;
  let quickHubTransit = null;

  if (!isLowSignal) {
    const rawCoords = { lat: gpsFix.lat, lng: gpsFix.lng };
    const snappedPos =
      session.polylines?.length > 0
        ? snapPointToPolylines(rawCoords, session.polylines)
        : { lat: rawCoords.lat, lng: rawCoords.lng, snapped: false };
    coords = { lat: snappedPos.lat, lng: snappedPos.lng };
    const speedInputFix = {
      lat: coords.lat,
      lng: coords.lng,
      accuracy,
      speed: gpsFix.speed,
      timestamp: gpsFix.timestamp,
    };
    const speedResult = estimateGpsSpeed(speedInputFix, lastSpeedFix, speedSamples);
    speedKmh = speedResult.speedKmh;
    speedLabel = speedResult.speedLabel;
    isStopped = speedResult.isStopped;
    speedSamples = speedResult.samples;
    if (Number.isFinite(gpsFix.timestamp) && !speedResult.isOutlier) {
      lastSpeedFix = { lat: coords.lat, lng: coords.lng, timestamp: gpsFix.timestamp };
    }
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < stops.length; i++) {
      const st = stops[i].station;
      if (!st || !Number.isFinite(st.lat) || !Number.isFinite(st.lng)) continue;
      const d = haversineMeters(coords, st);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    distanceToNearestMeters = Number.isFinite(bestDist) ? Math.round(bestDist) : null;

    const distToDest =
      destStation && Number.isFinite(destStation.lat) && Number.isFinite(destStation.lng)
        ? haversineMeters(coords, destStation)
        : Infinity;
    const distToOrigin =
      originStation && Number.isFinite(originStation.lat) && Number.isFinite(originStation.lng)
        ? haversineMeters(coords, originStation)
        : Infinity;
    distanceToDestinationMeters = Number.isFinite(distToDest) ? Math.round(distToDest) : null;

    const activeStopLeg = session.route?.legs?.[stops[passedStopIndex]?.legIndex];
    const isStrictSequential = Boolean(activeStopLeg?.line && isBusMode(activeStopLeg.line.mode));

    if (isStrictSequential) {
      // Progresi stop berurutan ketat (+1) untuk rute bus/plang yang berputar/paralel:
      // hanya naik +1 setelah GPS masuk radius kedatangan stop berikutnya (<= 70m) lalu mulai menjauhinya.
      const nextIdx = passedStopIndex + 1;
      pendingStopAdvanceIdx = null;
      if (nextIdx <= lastIdx) {
        const nextSt = stops[nextIdx]?.station;
        if (nextSt && Number.isFinite(nextSt.lat) && Number.isFinite(nextSt.lng)) {
          const distToNext = haversineMeters(coords, nextSt);
          if (distToNext <= GPS_SEQUENTIAL_ARRIVE_RADIUS_METERS) {
            if (arrivedStopIdx !== nextIdx) {
              arrivedStopIdx = nextIdx;
              arrivedStopMinDist = distToNext;
            } else {
              const prevMin = Number.isFinite(arrivedStopMinDist) ? arrivedStopMinDist : distToNext;
              if (distToNext < prevMin) {
                arrivedStopMinDist = distToNext;
              } else if (distToNext >= prevMin + 15) {
                passedStopIndex = nextIdx;
                arrivedStopIdx = null;
                arrivedStopMinDist = null;
              }
            }
          } else if (arrivedStopIdx === nextIdx) {
            // Sudah sempat masuk <= 70m dan kini menjauhi (> 70m) -> lanjut ke stop berikutnya (+1).
            passedStopIndex = nextIdx;
            arrivedStopIdx = null;
            arrivedStopMinDist = null;
          }
        }
      }
    } else if (bestDist <= GPS_CORRIDOR_MAX_METERS) {
      // Maju indeks stasiun secara berurutan setelah snap-to-line dengan debounce di tepi segmen
      // agar noise GPS tidak memicu bolak-balik maupun melompati stasiun antara.
      let resolvedPassedIdx = previousProgress
        ? Math.min(lastIdx, Math.max(0, previousProgress.passedStopIndex ?? 0))
        : 0;
      pendingStopAdvanceIdx = null;
      for (let i = resolvedPassedIdx + 1; i <= lastIdx; i++) {
        const st = stops[i]?.station;
        if (!st || !Number.isFinite(st.lat) || !Number.isFinite(st.lng)) continue;
        const prevSt = stops[i - 1]?.station;
        const nextSt = i < lastIdx ? stops[i + 1]?.station : null;
        const prevDist =
          prevSt && Number.isFinite(prevSt.lat) && Number.isFinite(prevSt.lng)
            ? haversineMeters(prevSt, st)
            : Infinity;
        const nextDist =
          nextSt && Number.isFinite(nextSt.lat) && Number.isFinite(nextSt.lng)
            ? haversineMeters(st, nextSt)
            : Infinity;
        const minAdjDist = Math.min(prevDist, nextDist);
        const adaptivePassRadius = Number.isFinite(minAdjDist)
          ? Math.max(80, Math.min(GPS_STATION_PASS_RADIUS_METERS, Math.round(minAdjDist * 0.35)))
          : GPS_STATION_PASS_RADIUS_METERS;

        const distToStop = haversineMeters(coords, st);
        const reachedStop = distToStop <= adaptivePassRadius;

        let passedTowardNext = false;
        let passedRawT = -1;
        if (!reachedStop && nextSt && Number.isFinite(nextSt.lat) && Number.isFinite(nextSt.lng)) {
          const segLen = nextDist;
          if (segLen > 0) {
            const cosLat = Math.cos((st.lat * Math.PI) / 180);
            const abx = (nextSt.lng - st.lng) * cosLat;
            const aby = nextSt.lat - st.lat;
            const apx = (coords.lng - st.lng) * cosLat;
            const apy = coords.lat - st.lat;
            const lenSq = abx * abx + aby * aby;
            const rawT = lenSq > 0 ? (apx * abx + apy * aby) / lenSq : -1;
            if (rawT >= 0.25 && rawT <= 1.15) {
              const clampedT = Math.min(1, rawT);
              const projLat = st.lat + clampedT * (nextSt.lat - st.lat);
              const projLng = st.lng + clampedT * (nextSt.lng - st.lng);
              const crossTrack = haversineMeters(coords, { lat: projLat, lng: projLng });
              const maxCrossTrack = Math.min(600, Math.max(250, segLen * 0.35));
              if (crossTrack <= maxCrossTrack && haversineMeters(coords, nextSt) < segLen) {
                passedTowardNext = true;
                passedRawT = rawT;
              }
            }
          }
        }

        if (reachedStop) {
          resolvedPassedIdx = i;
          pendingStopAdvanceIdx = null;
        } else if (passedTowardNext) {
          const needsDebounce = hasGoodPrev && passedRawT < 0.45;
          if (!needsDebounce || previousProgress?.pendingStopAdvanceIdx === i) {
            resolvedPassedIdx = i;
            pendingStopAdvanceIdx = null;
          } else {
            pendingStopAdvanceIdx = i;
            break;
          }
        } else if (hasGoodPrev) {
          break;
        }
      }
      passedStopIndex = resolvedPassedIdx;
    }

    // Evaluasi Smart Transit Handoff untuk sesi multi-leg dengan transit belum terkonfirmasi
    if (pendingTransfer) {
      const boardSt = pendingTransfer.boardStation;
      const alightSt = pendingTransfer.alightStation || boardSt;
      const distToBoard =
        boardSt && Number.isFinite(boardSt.lat) && Number.isFinite(boardSt.lng)
          ? haversineMeters(coords, boardSt)
          : Infinity;
      const distToAlight =
        alightSt && Number.isFinite(alightSt.lat) && Number.isFinite(alightSt.lng)
          ? haversineMeters(coords, alightSt)
          : Infinity;
      const distToTransit = Math.min(distToBoard, distToAlight);

      const nextFirst = pendingTransfer.nextLegFirstStop;
      const prevIncoming = pendingTransfer.prevIncomingStop;
      let isMovingTowardNextLeg = false;
      if (
        nextFirst &&
        Number.isFinite(nextFirst.lat) &&
        Number.isFinite(nextFirst.lng) &&
        Number.isFinite(distToBoard) &&
        distToBoard > GPS_TRANSIT_RADIUS_METERS
      ) {
        const segLen = haversineMeters(boardSt, nextFirst);
        const distToNextFirst = haversineMeters(coords, nextFirst);
        const cosLat = Math.cos((boardSt.lat * Math.PI) / 180);
        const dx = (coords.lng - boardSt.lng) * cosLat;
        const dy = coords.lat - boardSt.lat;
        const nx = (nextFirst.lng - boardSt.lng) * cosLat;
        const ny = nextFirst.lat - boardSt.lat;
        const dMag = Math.hypot(dx, dy);
        const nMag = Math.hypot(nx, ny);
        const cosAngleNext = dMag > 0 && nMag > 0 ? (dx * nx + dy * ny) / (dMag * nMag) : -1;

        let moreAlignedWithNextThanIncoming = true;
        if (
          prevIncoming &&
          Number.isFinite(prevIncoming.lat) &&
          Number.isFinite(prevIncoming.lng)
        ) {
          const px = (prevIncoming.lng - boardSt.lng) * cosLat;
          const py = prevIncoming.lat - boardSt.lat;
          const pMag = Math.hypot(px, py);
          const cosAnglePrev = dMag > 0 && pMag > 0 ? (dx * px + dy * py) / (dMag * pMag) : -1;
          moreAlignedWithNextThanIncoming = cosAngleNext > cosAnglePrev + 0.15;
        }

        isMovingTowardNextLeg =
          segLen > 0 &&
          distToNextFirst < segLen &&
          cosAngleNext >= 0.75 &&
          moreAlignedWithNextThanIncoming;
      }

      const jumpedOntoNextLeg =
        bestIdx > pendingTransfer.stopIndex &&
        distToBoard > GPS_TRANSIT_RADIUS_METERS &&
        bestDist <= GPS_CORRIDOR_MAX_METERS;

      if (distToTransit <= GPS_TRANSIT_RADIUS_METERS) {
        // Tahan status pada fase tunggu transit selama masih di area stasiun/peron (<= 350m)
        passedStopIndex = Math.min(
          pendingTransfer.stopIndex,
          Math.max(passedStopIndex, pendingTransfer.stopIndex)
        );
        transitHandoff = {
          transferIndex: pendingTransfer.transferIndex,
          phase: "at_station",
          transitStation: pendingTransfer.transitStation,
          transitStationName: pendingTransfer.transitStationName,
          nextLegLabel: pendingTransfer.nextLegLabel,
          distanceMeters: Math.round(distToTransit),
          promptText: `Di ${pendingTransfer.transitStationName} — lanjut ke ${pendingTransfer.nextLegLabel}?`,
          statusText: null,
          shouldAutoConfirm: false,
          actualDepartSec: null,
        };
      } else if (isMovingTowardNextLeg || jumpedOntoNextLeg) {
        // GPS valid sudah menjauhi stasiun transit (> 350m) menuju stasiun pertama leg lanjutan -> auto-confirm
        if (bestIdx > pendingTransfer.stopIndex) {
          passedStopIndex = Math.max(passedStopIndex, bestIdx);
        } else {
          passedStopIndex = Math.max(passedStopIndex, pendingTransfer.stopIndex);
        }
        const statusText = `Berangkat dari ${pendingTransfer.transitStationName} ke ${pendingTransfer.nextLegLabel}.`;
        transitHandoff = {
          transferIndex: pendingTransfer.transferIndex,
          phase: "auto_confirmed",
          transitStation: pendingTransfer.transitStation,
          transitStationName: pendingTransfer.transitStationName,
          nextLegLabel: pendingTransfer.nextLegLabel,
          distanceMeters: Math.round(distToBoard),
          promptText: null,
          statusText,
          shouldAutoConfirm: true,
          actualDepartSec: effectiveNowSec,
        };
      } else {
        // Belum melewati stasiun transit: cegah lonjakan indeks melewati stasiun transit
        passedStopIndex = Math.min(passedStopIndex, pendingTransfer.stopIndex);
        const upcomingStopId = stops[passedStopIndex + 1]?.stationId;
        const nextStopIsTransit =
          upcomingStopId === alightSt?.id || upcomingStopId === boardSt?.id;
        if (distToTransit <= GPS_TRANSIT_APPROACH_METERS || nextStopIsTransit) {
          transitHandoff = {
            transferIndex: pendingTransfer.transferIndex,
            phase: "approaching",
            transitStation: pendingTransfer.transitStation,
            transitStationName: pendingTransfer.transitStationName,
            nextLegLabel: pendingTransfer.nextLegLabel,
            distanceMeters: Math.round(distToTransit),
            promptText: `Menuju ${pendingTransfer.transitStationName} — siap transit ke ${pendingTransfer.nextLegLabel}?`,
            statusText: null,
            shouldAutoConfirm: false,
            actualDepartSec: null,
          };
        }
      }
    }

    const movedTowardDest = isStrictSequential
      ? passedStopIndex >= lastIdx - 1 || stops.length <= 2
      : passedStopIndex > 0 || distToDest < distToOrigin;
    const arrivalRadius = isStrictSequential ? GPS_SEQUENTIAL_ARRIVE_RADIUS_METERS : GPS_ARRIVAL_RADIUS_METERS;
    if (hasDistinctDestination && movedTowardDest && distToDest <= arrivalRadius) {
      passedStopIndex = lastIdx;
      isArrived = true;
      shouldAutoStop = true;
    } else {
      isArrived = false;
      shouldAutoStop = false;
    }

    // Kalibrasi selisih waktu aktual (delayOffsetMinutes) di stasiun perantara maupun progres segmen berjalan
    const isWaitingAtAdjustedAnchor =
      Number.isFinite(session.trainAdjustment?.anchorStopIndex) &&
      passedStopIndex === session.trainAdjustment.anchorStopIndex &&
      Number.isFinite(stops[passedStopIndex]?.relSec) &&
      relNowSec < stops[passedStopIndex].relSec;
    let calibratedAtStation = false;
    if (!isArrived && passedStopIndex > 0 && !isWaitingAtAdjustedAnchor) {
      const passedSt = stops[passedStopIndex]?.station;
      if (passedSt && Number.isFinite(passedSt.lat) && Number.isFinite(passedSt.lng)) {
        const distToPassed = haversineMeters(coords, passedSt);
        if (distToPassed <= GPS_STATION_PASS_RADIUS_METERS) {
          const scheduledSec = stops[passedStopIndex]?.relSec;
          if (Number.isFinite(scheduledSec)) {
            const rawDelayMin = Math.round((relNowSec - scheduledSec) / 60);
            // Toleransi ±1 menit agar jeda berhenti/sinkronisasi jam tidak memicu false-positive telat
            delayOffsetMinutes = Math.abs(rawDelayMin) <= 1 ? 0 : rawDelayMin;
            hasDelayCalibration = true;
            calibratedAtStation = true;
          }
        }
      }
    }

    const inQuickOnboardGrace =
      Boolean(session.isQuickOnboard) &&
      passedStopIndex === 0 &&
      elapsedTrackingSec <= QUICK_ONBOARD_GRACE_WINDOW_SEC;
    if (!isArrived && !calibratedAtStation && passedStopIndex < lastIdx) {
      const activeFrom = stops[passedStopIndex];
      const activeTo = stops[passedStopIndex + 1];
      const fromSt = activeFrom?.station;
      const toSt = activeTo?.station;
      if (
        fromSt &&
        toSt &&
        Number.isFinite(fromSt.lat) &&
        Number.isFinite(fromSt.lng) &&
        Number.isFinite(toSt.lat) &&
        Number.isFinite(toSt.lng) &&
        Number.isFinite(activeFrom.relSec) &&
        Number.isFinite(activeTo.relSec)
      ) {
        const segLen = haversineMeters(fromSt, toSt);
        if (segLen > 0) {
          const cosLat = Math.cos((fromSt.lat * Math.PI) / 180);
          const abx = (toSt.lng - fromSt.lng) * cosLat;
          const aby = toSt.lat - fromSt.lat;
          const apx = (coords.lng - fromSt.lng) * cosLat;
          const apy = coords.lat - fromSt.lat;
          const lenSq = abx * abx + aby * aby;
          const rawT = lenSq > 0 ? (apx * abx + apy * aby) / lenSq : -1;
          if (rawT >= 0 && rawT <= 1.05) {
            const clampedT = Math.max(0, Math.min(1, rawT));
            const projLat = fromSt.lat + clampedT * (toSt.lat - fromSt.lat);
            const projLng = fromSt.lng + clampedT * (toSt.lng - fromSt.lng);
            const crossTrack = haversineMeters(coords, { lat: projLat, lng: projLng });
            const maxCrossTrack = Math.min(600, Math.max(250, segLen * 0.35));
            const canCalibrateSegment =
              crossTrack <= maxCrossTrack &&
              (passedStopIndex > 0
                ? clampedT >= 0.2
                : !inQuickOnboardGrace && Boolean(previousProgress) && clampedT >= 0.25);
            if (canCalibrateSegment) {
              const segDurSec = Math.max(60, activeTo.relSec - activeFrom.relSec);
              const expectedRelSec = activeFrom.relSec + clampedT * segDurSec;
              const rawDelayMin = Math.round((relNowSec - expectedRelSec) / 60);
              delayOffsetMinutes = Math.abs(rawDelayMin) <= 1 ? 0 : rawDelayMin;
              hasDelayCalibration = true;
            }
          }
        }
      }
    }

    // Opsi transit cepat untuk sesi single-leg "Udah di kereta":
    // Hanya evaluasi stasiun pada rute aktif (stasiun saat ini / berikutnya) dan simpul integrasi resmi (<= 450m),
    // bukan kedekatan koordinat mentah saat kereta sedang aktif melaju di petak antar-stasiun.
    if (!isArrived && session.isQuickOnboard && (session.transfers?.length || 0) === 0) {
      const currentRideLeg = session.route?.legs?.find((l) => l.type === "ride") || null;
      const currentLineId = currentRideLeg?.line?.id || null;
      const currentIsBus = isBusMode(currentRideLeg?.line?.mode);
      const allStationsPool = Array.isArray(options.allStations) ? options.allStations : [];
      const currRouteSt = stops[passedStopIndex]?.station || null;
      const nextRouteSt = passedStopIndex < lastIdx ? stops[passedStopIndex + 1]?.station : null;
      const isActivelyCruising =
        Number.isFinite(speedKmh) && speedKmh >= GPS_HUB_CRUISE_SPEED_KMH && !isStopped;

      const findNearestRailForBusStop = (busSt, maxMeters = 600) => {
        if (!busSt || !Number.isFinite(busSt.lat) || !Number.isFinite(busSt.lng)) return null;
        let best = null;
        let bestDist = Infinity;
        for (const cand of allStationsPool) {
          if (!cand || cand.id === busSt.id || !isStationOperational(cand)) continue;
          if (isBusMode(cand.mode)) continue;
          if (!Number.isFinite(cand.lat) || !Number.isFinite(cand.lng)) continue;
          const d = haversineMeters(busSt, cand);
          if (d <= maxMeters && d < bestDist) {
            bestDist = d;
            best = { station: cand, meters: Math.round(d) };
          }
        }
        return best;
      };

      const routeHubCandidates = [];
      if (currRouteSt && isStationOperational(currRouteSt) && Number.isFinite(currRouteSt.lat) && Number.isFinite(currRouteSt.lng)) {
        const dCurr = haversineMeters(coords, currRouteSt);
        // Hysteresis keberangkatan hub: pertahankan selama berada di area stasiun hingga kereta
        // benar-benar melaju meninggalkan stasiun (> 200 m dan bergerak).
        const maxCurrDist = isActivelyCruising
          ? GPS_HUB_DEPART_HYSTERESIS_METERS
          : GPS_HUB_TRANSIT_RADIUS_METERS;
        if (dCurr <= maxCurrDist) {
          routeHubCandidates.push({ station: currRouteSt, dist: dCurr });
        }
      }
      if (nextRouteSt && isStationOperational(nextRouteSt) && Number.isFinite(nextRouteSt.lat) && Number.isFinite(nextRouteSt.lng)) {
        const dNext = haversineMeters(coords, nextRouteSt);
        if (dNext <= GPS_HUB_TRANSIT_RADIUS_METERS) {
          routeHubCandidates.push({ station: nextRouteSt, dist: dNext });
        }
      }

      routeHubCandidates.sort((a, b) => a.dist - b.dist);
      for (const cand of routeHubCandidates) {
        const st = cand.station;
        if (currentIsBus) {
          const nearRail = findNearestRailForBusStop(st, 600);
          if (!nearRail) continue;
          const walkMinutes = Math.max(2, Math.ceil(nearRail.meters / 75) + 2);
          quickHubTransit = {
            station: nearRail.station,
            stationId: nearRail.station.id,
            stationName: nearRail.station.name,
            distanceMeters: Math.round(cand.dist),
            partnerStations: [],
            isBusToRail: true,
            walkMeters: nearRail.meters,
            walkMinutes,
            alightStopName: st.name,
            promptText: `Dekat ${nearRail.station.name} (jalan ~${walkMinutes} mnt). Cek kereta lanjutan.`,
          };
          break;
        }
        const hasOtherCorridor = (st.lines || []).some((id) => id !== currentLineId);
        const partnerStations = getOfficialCrossModePartners(st, allStationsPool);
        if (!hasOtherCorridor && partnerStations.length === 0) continue;
        quickHubTransit = {
          station: st,
          stationId: st.id,
          stationName: st.name,
          distanceMeters: Math.round(cand.dist),
          partnerStations,
          promptText: `Transit di ${st.name}? Pilih arah lanjutan.`,
        };
        break;
      }
    }
  } else {
    // Sinyal rendah: pertahankan status transit terakhir tanpa memicu auto-confirm palsu
    if (previousProgress?.transitHandoff) {
      transitHandoff = {
        ...previousProgress.transitHandoff,
        shouldAutoConfirm: false,
      };
    }
    if (previousProgress?.quickHubTransit) {
      quickHubTransit = previousProgress.quickHubTransit;
    }
  }

  // Jika semua transfer yang sedang dilewati sudah dikonfirmasi, tampilkan status keberangkatan leg lanjutan
  if (!transitHandoff && !isArrived && session.confirmedTransfers) {
    const confirmedList = Object.values(session.confirmedTransfers).sort(
      (a, b) => (b.confirmedAt || 0) - (a.confirmedAt || 0)
    );
    const latest = confirmedList[0];
    if (latest) {
      transitHandoff = {
        transferIndex: latest.transferIndex,
        phase: "confirmed",
        transitStation: session.transfers?.[latest.transferIndex]?.transitStation || null,
        transitStationName: latest.transitStationName,
        nextLegLabel: latest.nextLegLabel,
        distanceMeters: null,
        promptText: null,
        statusText: latest.statusText,
        departTime: latest.departTime,
        mode: latest.mode,
        shouldAutoConfirm: false,
        actualDepartSec: null,
      };
    }
  }

  const currentStop = stops[passedStopIndex];
  const nextStop = passedStopIndex < lastIdx ? stops[passedStopIndex + 1] : null;
  const remainingStops = Math.max(0, lastIdx - passedStopIndex);

  const destRelSec = session.arriveSec;
  const delayOffsetSec = delayOffsetMinutes * 60;

  let etaSec;
  let remainingMinutes;
  let nextStopEtaSec = null;
  let nextStopRemainingMinutes = null;

  if (isArrived) {
    etaSec = relNowSec;
    remainingMinutes = 0;
  } else if (hasDelayCalibration) {
    if (nextStop && Number.isFinite(nextStop.relSec)) {
      nextStopEtaSec = Math.max(relNowSec + 60, nextStop.relSec + delayOffsetSec);
      nextStopRemainingMinutes = Math.max(1, Math.round((nextStopEtaSec - relNowSec) / 60));
    }
    const adjustedDestSec = destRelSec + delayOffsetSec;
    etaSec = Math.max(nextStopEtaSec ?? relNowSec + 60, adjustedDestSec);
    remainingMinutes = Math.max(1, Math.round((etaSec - relNowSec) / 60));
  } else if (relNowSec < session.departureSec) {
    etaSec = destRelSec;
    remainingMinutes = Math.max(0, Math.round((destRelSec - relNowSec) / 60));
    if (nextStop && Number.isFinite(nextStop.relSec)) {
      nextStopEtaSec = nextStop.relSec;
      nextStopRemainingMinutes = Math.max(1, Math.round((nextStopEtaSec - relNowSec) / 60));
    }
  } else if (nextStop && Number.isFinite(nextStop.relSec)) {
    if (relNowSec <= nextStop.relSec) {
      // Masih berada di rentang jadwal normal antar stasiun -> jangan tambahkan keterlambatan semu
      nextStopEtaSec = nextStop.relSec;
      nextStopRemainingMinutes = Math.max(1, Math.round((nextStopEtaSec - relNowSec) / 60));
      etaSec = Math.max(nextStopEtaSec, destRelSec);
      remainingMinutes = Math.max(1, Math.round((etaSec - relNowSec) / 60));
    } else {
      const overrunSec = relNowSec - nextStop.relSec;
      nextStopEtaSec = relNowSec + 60;
      nextStopRemainingMinutes = 1;
      etaSec = Math.max(nextStopEtaSec, destRelSec + overrunSec);
      remainingMinutes = Math.max(1, Math.round((etaSec - relNowSec) / 60));
    }
  } else {
    etaSec = Math.max(relNowSec, destRelSec);
    remainingMinutes = Math.max(0, Math.round((etaSec - relNowSec) / 60));
  }

  // Sinyal bantu kecepatan aktual untuk ETA stasiun berikutnya (hanya saat GPS akurat, kereta melaju, dan sudah masuk waktu jalan)
  if (
    !isArrived &&
    !isLowSignal &&
    relNowSec >= session.departureSec &&
    nextStop?.station &&
    Number.isFinite(nextStop.station.lat) &&
    Number.isFinite(nextStop.station.lng) &&
    coords &&
    Number.isFinite(nextStopEtaSec) &&
    Number.isFinite(speedKmh) &&
    speedKmh >= GPS_SPEED_ETA_MIN_KMH
  ) {
    const distToNextMeters = haversineMeters(coords, nextStop.station);
    const baseNextRemainingSec = Math.max(60, nextStopEtaSec - relNowSec);
    const blendedNextSec = blendNextStopEtaWithSpeed({
      baseRemainingSec: baseNextRemainingSec,
      distanceMeters: distToNextMeters,
      speedKmh,
    });
    nextStopRemainingMinutes = Math.max(1, Math.round(blendedNextSec / 60));
    nextStopEtaSec = relNowSec + nextStopRemainingMinutes * 60;
    if (passedStopIndex + 1 === lastIdx) {
      etaSec = nextStopEtaSec;
      remainingMinutes = nextStopRemainingMinutes;
    } else if (etaSec < nextStopEtaSec) {
      etaSec = nextStopEtaSec;
      remainingMinutes = Math.max(1, Math.round((etaSec - relNowSec) / 60));
    }
  }

  const delayStatusLabel =
    !isArrived && hasDelayCalibration && delayOffsetMinutes > 0
      ? `Estimasi +${delayOffsetMinutes} mnt dari jadwal ${session.departureTime}`
      : !isArrived && hasDelayCalibration && delayOffsetMinutes < 0
        ? `Estimasi ${delayOffsetMinutes} mnt dari jadwal ${session.departureTime}`
        : null;
  const nextStopEtaTime = Number.isFinite(nextStopEtaSec) ? safeClockOf(nextStopEtaSec) : null;

  // Pratinjau ringkas kereta/leg lanjutan sebelum tiba di titik transit (tanpa membuka panel penuh)
  let upcomingTransitPreview = null;
  if (!isArrived) {
    if (pendingTransfer) {
      const nextLeg = pendingTransfer.nextLeg;
      const nextLineName = getLineDisplayName(nextLeg?.line) || nextLeg?.line?.id || "Lanjutan";
      const shortLineName = nextLineName.replace(/^Commuter Line\s+/i, "Lin ");
      const destName = nextLeg?.trainDest || pendingTransfer.nextLegEndStop?.name || "";
      const rawNextDep = Number.isFinite(nextLeg?.departSec)
        ? resolveRelativeTripSec(nextLeg.departSec, session.departureSec)
        : parseClockToSec(nextLeg?.departTime) !== null
          ? resolveRelativeTripSec(parseClockToSec(nextLeg.departTime), session.departureSec)
          : null;
      const estDepSec = Number.isFinite(rawNextDep)
        ? rawNextDep + (hasDelayCalibration ? delayOffsetSec : 0)
        : null;
      const departTime = Number.isFinite(estDepSec)
        ? safeClockOf(estDepSec)
        : nextLeg?.departTime || null;
      const fromLegTiming = session.legTimings?.find(
        (l) => l.legIndex === pendingTransfer.fromLegIndex
      );
      const walkLegTiming = session.legTimings?.find(
        (l) =>
          l.type === "walk" &&
          l.legIndex > pendingTransfer.fromLegIndex &&
          l.legIndex < pendingTransfer.toLegIndex
      );
      const transitStopEntry =
        stops[pendingTransfer.alightStopIndex ?? pendingTransfer.stopIndex] || null;
      const rawTransitArrivalSec =
        walkLegTiming?.arriveRelSec ?? fromLegTiming?.arriveRelSec ?? transitStopEntry?.relSec;
      const estArrivalSec = Number.isFinite(rawTransitArrivalSec)
        ? rawTransitArrivalSec + (hasDelayCalibration ? delayOffsetSec : 0)
        : null;
      upcomingTransitPreview = {
        kind: "transfer",
        transferIndex: pendingTransfer.transferIndex,
        transitStation: pendingTransfer.transitStation,
        transitStationName: pendingTransfer.transitStationName,
        lineName: nextLineName,
        shortLineName,
        dest: destName,
        nextLegLabel: pendingTransfer.nextLegLabel,
        departTime,
        arrivalSec: estArrivalSec,
        arrivalTime: Number.isFinite(estArrivalSec)
          ? safeClockOf(estArrivalSec)
          : transitStopEntry?.time || null,
        stopsUntilTransit: Math.max(0, pendingTransfer.stopIndex - passedStopIndex),
        phase: transitHandoff?.phase || "upcoming",
      };
    } else if (session.isQuickOnboard && (session.transfers?.length || 0) === 0 && !quickHubTransit) {
      const currentRideLeg = session.route?.legs?.find((l) => l.type === "ride") || null;
      const currentLineId = currentRideLeg?.line?.id || null;
      const currentIsBus = isBusMode(currentRideLeg?.line?.mode);
      const allStationsPool = Array.isArray(options.allStations) ? options.allStations : [];
      // Hysteresis jarak stasiun: untuk rel scan <= 2 stasiun di depan; untuk bus/Mikrotrans scan <= 4 pemberhentian
      // agar jadwal stasiun rel di depan (mis. Stasiun Jatinegara) muncul cukup awal untuk cek "keburu gak ya?".
      const lookaheadStops = currentIsBus ? 4 : HUB_TRANSIT_PREVIEW_MAX_STOPS;
      const maxScanIdx = Math.min(stops.length - 1, passedStopIndex + lookaheadStops);

      for (let i = passedStopIndex + 1; i <= maxScanIdx; i++) {
        const candidateStop = stops[i];
        const st = candidateStop?.station;
        if (!st || !isStationOperational(st)) continue;

        if (currentIsBus) {
          let bestRail = null;
          let bestRailDist = Infinity;
          for (const cand of allStationsPool) {
            if (!cand || cand.id === st.id || !isStationOperational(cand) || isBusMode(cand.mode)) continue;
            if (!Number.isFinite(cand.lat) || !Number.isFinite(cand.lng)) continue;
            const d = haversineMeters(st, cand);
            if (d <= 600 && d < bestRailDist) {
              bestRailDist = d;
              bestRail = { station: cand, meters: Math.round(d) };
            }
          }
          if (!bestRail) continue;
          const walkMinutes = Math.max(2, Math.ceil(bestRail.meters / 75) + 2);
          const estBusSec = Number.isFinite(candidateStop.relSec)
            ? candidateStop.relSec + (hasDelayCalibration ? delayOffsetSec : 0)
            : null;
          const readyAtRailSec = Number.isFinite(estBusSec) ? estBusSec + walkMinutes * 60 : null;
          const readyAtRailTime = Number.isFinite(readyAtRailSec)
            ? safeClockOf(readyAtRailSec)
            : candidateStop.time || null;
          upcomingTransitPreview = {
            kind: "hub_option",
            transferIndex: null,
            transitStation: bestRail.station,
            transitStationName: bestRail.station.name,
            partnerStations: [],
            isBusToRail: true,
            walkMeters: bestRail.meters,
            walkMinutes,
            alightStopName: st.name,
            lineName: null,
            shortLineName: null,
            dest: null,
            nextLegLabel: null,
            departTime: readyAtRailTime,
            arrivalSec: readyAtRailSec,
            arrivalTime: readyAtRailTime,
            stopsUntilTransit: i - passedStopIndex,
            otherLineCount: (bestRail.station.lines || []).length,
            phase: "upcoming",
          };
          break;
        }

        const otherLines = (st.lines || []).filter((id) => id !== currentLineId);
        const partnerStations = getOfficialCrossModePartners(st, allStationsPool);
        if (otherLines.length === 0 && partnerStations.length === 0) continue;
        const estHubSec = Number.isFinite(candidateStop.relSec)
          ? candidateStop.relSec + (hasDelayCalibration ? delayOffsetSec : 0)
          : null;
        const estHubTime = Number.isFinite(estHubSec)
          ? safeClockOf(estHubSec)
          : candidateStop.time || null;
        upcomingTransitPreview = {
          kind: "hub_option",
          transferIndex: null,
          transitStation: st,
          transitStationName: st.name,
          partnerStations,
          lineName: null,
          shortLineName: null,
          dest: null,
          nextLegLabel: null,
          departTime: estHubTime,
          arrivalSec: estHubSec,
          arrivalTime: estHubTime,
          stopsUntilTransit: i - passedStopIndex,
          otherLineCount: otherLines.length + partnerStations.length,
          phase: "upcoming",
        };
        break;
      }
    }
  }

  // Auto-recovery short-turn: bila kereta ternyata melaju melewati stasiun short-turn,
  // hapus peringatan short-turn otomatis karena rangkaian terbukti lanjut.
  let activeShortTurnWarning = session.shortTurnWarning || null;
  if (activeShortTurnWarning && session.shortTurnStopId) {
    const shortTurnIdx = stops.findIndex((s) => s.stationId === session.shortTurnStopId);
    if (shortTurnIdx >= 0 && passedStopIndex > shortTurnIdx) {
      activeShortTurnWarning = null;
    }
  }

  return {
    lockedTripId: session.lockedTripId,
    signalStatus,
    accuracy,
    coords,
    passedStopIndex,
    pendingStopAdvanceIdx,
    arrivedStopIdx,
    arrivedStopMinDist,
    firstEvalRelSec,
    currentStop,
    nextStop,
    nextStopEtaSec,
    nextStopEtaTime,
    nextStopRemainingMinutes,
    destinationStationName: destStation?.name || null,
    remainingStops,
    totalStops: stops.length,
    distanceToNearestMeters,
    distanceToDestinationMeters,
    isArrived,
    shouldAutoStop,
    arrivedStationName: isArrived ? destStation?.name || null : null,
    transitHandoff,
    upcomingTransitPreview,
    quickHubTransit,
    shortTurnWarning: activeShortTurnWarning,
    delayOffsetMinutes,
    hasDelayCalibration,
    delayStatusLabel,
    speedKmh,
    speedLabel,
    isStopped,
    speedSamples,
    lastSpeedFix,
    etaSec,
    etaTime: safeClockOf(etaSec),
    remainingMinutes,
    updatedAt: gpsFix?.timestamp ?? Date.now(),
  };
}

export const TRACKING_MAX_FUTURE_MINUTES = 120;
export const TRACKING_MAX_PAST_MINUTES = 45;
export const TRACKING_SNAPSHOT_STORAGE_KEY = "ptj-tracking-session-v1";
export const TRACKING_SNAPSHOT_VERSION = 1;
export const TRACKING_SNAPSHOT_MAX_AGE_MS = 4 * 60 * 60 * 1000;

export function serializeTrackingSnapshot(
  session,
  progress = null,
  { savedAt = Date.now() } = {}
) {
  if (!session || !session.route || !Array.isArray(session.route.legs) || session.route.legs.length === 0) {
    return null;
  }

  const legs = [];
  for (const leg of session.route.legs) {
    if (leg.type === "walk") {
      legs.push({
        type: "walk",
        fromId: leg.from?.id || null,
        toId: leg.to?.id || null,
        minutes: leg.minutes ?? null,
        meters: leg.meters ?? null,
        departSec: Number.isFinite(leg.departSec) ? leg.departSec : null,
        departTime: leg.departTime ?? null,
        arriveSec: Number.isFinite(leg.arriveSec) ? leg.arriveSec : null,
        arriveTime: leg.arriveTime ?? null,
      });
    } else if (leg.type === "ride") {
      const stopIds = (leg.stops || []).map((s) => s?.id).filter(Boolean);
      if (!leg.line?.id || stopIds.length < 2) return null;
      legs.push({
        type: "ride",
        lineId: leg.line.id,
        stopIds,
        stopTimes: Array.isArray(leg.stopTimes)
          ? leg.stopTimes.map((st) => ({
              sec: Number.isFinite(st?.sec) ? st.sec : null,
              time: st?.time ?? null,
              exact: Boolean(st?.exact),
            }))
          : [],
        departSec: Number.isFinite(leg.departSec) ? leg.departSec : null,
        departTime: leg.departTime ?? null,
        arriveSec: Number.isFinite(leg.arriveSec) ? leg.arriveSec : null,
        arriveTime: leg.arriveTime ?? null,
        minutes: leg.minutes ?? null,
        trainId: leg.trainId ?? null,
        trainDest: leg.trainDest ?? null,
        platform: leg.platform ?? null,
        waitMinutes: leg.waitMinutes ?? null,
        isFullRacket: Boolean(leg.isFullRacket),
      });
    }
  }
  if (legs.length === 0) return null;

  const passedStopIndex = Number.isFinite(progress?.passedStopIndex)
    ? Math.max(0, progress.passedStopIndex)
    : 0;
  const activeLegIndex =
    progress?.currentStop?.legIndex ?? session.stops?.[passedStopIndex]?.legIndex ?? 0;
  const updatedAt = Number.isFinite(progress?.updatedAt) ? progress.updatedAt : savedAt;

  return {
    version: TRACKING_SNAPSHOT_VERSION,
    savedAt,
    updatedAt,
    activeLegIndex,
    route: {
      fromId: session.route.from?.id || null,
      toId: session.route.to?.id || null,
      viaLabel: session.route.viaLabel ?? null,
      departSec: Number.isFinite(session.route.departSec)
        ? session.route.departSec
        : session.departureSec,
      departTime: session.route.departTime ?? session.departureTime,
      arriveSec: Number.isFinite(session.route.arriveSec)
        ? session.route.arriveSec
        : session.arriveSec,
      arriveTime: session.route.arriveTime ?? session.arriveTime,
      transfers: session.route.transfers ?? 0,
      totalMinutes: session.route.totalMinutes ?? null,
      isLoopAlt: Boolean(session.route.isLoopAlt),
      isFullRacket: Boolean(session.route.isFullRacket),
      legs,
    },
    session: {
      lockedTripId: session.lockedTripId,
      startedAt: session.startedAt,
      isFollowingMap: Boolean(session.isFollowingMap),
      isQuickOnboard: Boolean(session.isQuickOnboard),
      trainId: session.trainId ?? null,
      initialTrainId: session.initialTrainId ?? null,
      confirmedTransfers: session.confirmedTransfers || {},
      originalLegBaselines: session.originalLegBaselines || null,
      trainAdjustment: session.trainAdjustment || null,
    },
    progress: {
      passedStopIndex,
      activeLegIndex,
      pendingStopAdvanceIdx: progress?.pendingStopAdvanceIdx ?? null,
      firstEvalRelSec: Number.isFinite(progress?.firstEvalRelSec)
        ? progress.firstEvalRelSec
        : null,
      delayOffsetMinutes: Number.isFinite(progress?.delayOffsetMinutes)
        ? progress.delayOffsetMinutes
        : 0,
      hasDelayCalibration: Boolean(progress?.hasDelayCalibration),
      delayStatusLabel: progress?.delayStatusLabel ?? null,
      speedKmh: Number.isFinite(progress?.speedKmh) ? progress.speedKmh : null,
      speedLabel: progress?.speedLabel ?? null,
      isStopped: Boolean(progress?.isStopped),
      speedSamples: Array.isArray(progress?.speedSamples)
        ? progress.speedSamples
            .filter((v) => Number.isFinite(v) && v >= 0 && v <= GPS_SPEED_MAX_KMH)
            .slice(-GPS_SPEED_WINDOW_SIZE)
        : [],
      lastSpeedFix:
        progress?.lastSpeedFix &&
        Number.isFinite(progress.lastSpeedFix.lat) &&
        Number.isFinite(progress.lastSpeedFix.lng) &&
        Number.isFinite(progress.lastSpeedFix.timestamp)
          ? {
              lat: progress.lastSpeedFix.lat,
              lng: progress.lastSpeedFix.lng,
              timestamp: progress.lastSpeedFix.timestamp,
            }
          : null,
      coords:
        progress?.coords &&
        Number.isFinite(progress.coords.lat) &&
        Number.isFinite(progress.coords.lng)
          ? { lat: progress.coords.lat, lng: progress.coords.lng }
          : null,
      accuracy: Number.isFinite(progress?.accuracy) ? progress.accuracy : null,
      updatedAt,
    },
  };
}

// Re-sync instan setelah layar terkunci / tab kembali visible / reload:
// hitung ulang proyeksi ETA terhadap jam sekarang dan reset window sampel kecepatan bila jeda > 120 detik.
export function resyncTrackingAfterResume(
  session,
  progress = null,
  {
    nowMs = Date.now(),
    nowSec = null,
    lastActiveAt = null,
    allStations = null,
  } = {}
) {
  if (!session) {
    return { progress: null, didResetSpeedWindow: false, inactivitySec: 0 };
  }

  const speedRefTs = Number.isFinite(progress?.lastSpeedFix?.timestamp)
    ? progress.lastSpeedFix.timestamp
    : Number.isFinite(progress?.updatedAt)
      ? progress.updatedAt
      : lastActiveAt;
  const activeGapSec = Number.isFinite(lastActiveAt)
    ? Math.max(0, (nowMs - lastActiveAt) / 1000)
    : 0;
  const speedGapSec = Number.isFinite(speedRefTs)
    ? Math.max(0, (nowMs - speedRefTs) / 1000)
    : 0;
  const inactivitySec = Math.max(activeGapSec, speedGapSec);
  const didResetSpeedWindow = inactivitySec > GPS_SPEED_MAX_DT_SEC;

  const baseProgress = progress
    ? didResetSpeedWindow
      ? {
          ...progress,
          speedKmh: null,
          speedLabel: null,
          isStopped: false,
          speedSamples: [],
          lastSpeedFix: null,
        }
      : progress
    : null;

  const effectiveNowSec = Number.isFinite(nowSec) ? nowSec : nowWIB(nowMs).sec;
  const evaluated = evaluateTrackingProgress(session, null, baseProgress, effectiveNowSec, {
    allStations,
  });

  return {
    progress: evaluated
      ? {
          ...evaluated,
          updatedAt: Number.isFinite(progress?.updatedAt) ? progress.updatedAt : nowMs,
        }
      : null,
    didResetSpeedWindow,
    inactivitySec,
  };
}

export function restoreTrackingSnapshot(
  rawSnapshot,
  {
    stationById = {},
    lineById = {},
    nowMs = Date.now(),
    nowSec = null,
    allStations = null,
    maxAgeMs = TRACKING_SNAPSHOT_MAX_AGE_MS,
  } = {}
) {
  if (!rawSnapshot) return null;
  let snap = rawSnapshot;
  if (typeof rawSnapshot === "string") {
    try {
      snap = JSON.parse(rawSnapshot);
    } catch {
      return null;
    }
  }
  if (
    !snap ||
    typeof snap !== "object" ||
    snap.version !== TRACKING_SNAPSHOT_VERSION ||
    !snap.route ||
    !snap.session ||
    !Array.isArray(snap.route.legs) ||
    snap.route.legs.length === 0
  ) {
    return null;
  }

  const refTs = Number.isFinite(snap.updatedAt) ? snap.updatedAt : snap.savedAt;
  if (!Number.isFinite(refTs) || nowMs - refTs >= maxAgeMs) {
    return null;
  }

  const from = snap.route.fromId ? stationById[snap.route.fromId] : null;
  const to = snap.route.toId ? stationById[snap.route.toId] : null;
  if (!from || !to) return null;

  const rehydratedLegs = [];
  for (const leg of snap.route.legs) {
    if (leg.type === "walk") {
      const legFrom = leg.fromId ? stationById[leg.fromId] : null;
      const legTo = leg.toId ? stationById[leg.toId] : null;
      if (!legFrom || !legTo) return null;
      rehydratedLegs.push({
        type: "walk",
        from: legFrom,
        to: legTo,
        minutes: leg.minutes ?? 2,
        meters: leg.meters ?? 0,
        departSec: Number.isFinite(leg.departSec) ? leg.departSec : undefined,
        departTime: leg.departTime ?? undefined,
        arriveSec: Number.isFinite(leg.arriveSec) ? leg.arriveSec : undefined,
        arriveTime: leg.arriveTime ?? undefined,
      });
    } else if (leg.type === "ride") {
      const line = leg.lineId ? lineById[leg.lineId] : null;
      const stops = Array.isArray(leg.stopIds)
        ? leg.stopIds.map((id) => stationById[id]).filter(Boolean)
        : [];
      if (!line || stops.length < 2 || stops.length !== leg.stopIds.length) return null;
      rehydratedLegs.push({
        type: "ride",
        line,
        stops,
        stopTimes: Array.isArray(leg.stopTimes) ? leg.stopTimes : [],
        departSec: Number.isFinite(leg.departSec) ? leg.departSec : undefined,
        departTime: leg.departTime ?? undefined,
        arriveSec: Number.isFinite(leg.arriveSec) ? leg.arriveSec : undefined,
        arriveTime: leg.arriveTime ?? undefined,
        minutes: leg.minutes ?? undefined,
        trainId: leg.trainId ?? null,
        trainDest: leg.trainDest ?? null,
        platform: leg.platform ?? null,
        waitMinutes: leg.waitMinutes ?? 0,
        isFullRacket: Boolean(leg.isFullRacket),
      });
    }
  }
  if (rehydratedLegs.length === 0) return null;

  const rehydratedRoute = {
    sameStation: false,
    from,
    to,
    viaLabel: snap.route.viaLabel ?? null,
    departSec: Number.isFinite(snap.route.departSec) ? snap.route.departSec : undefined,
    departTime: snap.route.departTime ?? undefined,
    arriveSec: Number.isFinite(snap.route.arriveSec) ? snap.route.arriveSec : undefined,
    arriveTime: snap.route.arriveTime ?? undefined,
    transfers: snap.route.transfers ?? 0,
    totalMinutes: snap.route.totalMinutes ?? undefined,
    isLoopAlt: Boolean(snap.route.isLoopAlt),
    isFullRacket: Boolean(snap.route.isFullRacket),
    legs: rehydratedLegs,
  };

  const session = createTrackingSession(rehydratedRoute, {
    startedAt: Number.isFinite(snap.session.startedAt) ? snap.session.startedAt : refTs,
    isFollowingMap: snap.session.isFollowingMap ?? true,
    isQuickOnboard: Boolean(snap.session.isQuickOnboard),
    confirmedTransfers: snap.session.confirmedTransfers || {},
    lockedTripIdOverride: snap.session.lockedTripId || null,
    initialTrainId: snap.session.initialTrainId ?? null,
    originalLegBaselines: snap.session.originalLegBaselines || null,
    activeTrainIdOverride: snap.session.trainId ?? null,
    trainAdjustment: snap.session.trainAdjustment || null,
  });
  if (!session) return null;

  const sp = snap.progress || {};
  const seedProgress = {
    passedStopIndex: Number.isFinite(sp.passedStopIndex) ? sp.passedStopIndex : 0,
    pendingStopAdvanceIdx: sp.pendingStopAdvanceIdx ?? null,
    firstEvalRelSec: Number.isFinite(sp.firstEvalRelSec) ? sp.firstEvalRelSec : undefined,
    delayOffsetMinutes: Number.isFinite(sp.delayOffsetMinutes) ? sp.delayOffsetMinutes : 0,
    hasDelayCalibration: Boolean(sp.hasDelayCalibration),
    delayStatusLabel: sp.delayStatusLabel ?? null,
    speedKmh: Number.isFinite(sp.speedKmh) ? sp.speedKmh : null,
    speedLabel: sp.speedLabel ?? null,
    isStopped: Boolean(sp.isStopped),
    speedSamples: Array.isArray(sp.speedSamples) ? sp.speedSamples : [],
    lastSpeedFix: sp.lastSpeedFix || null,
    coords: sp.coords || null,
    accuracy: Number.isFinite(sp.accuracy) ? sp.accuracy : null,
    updatedAt: Number.isFinite(sp.updatedAt) ? sp.updatedAt : refTs,
  };

  const { progress, didResetSpeedWindow } = resyncTrackingAfterResume(session, seedProgress, {
    nowMs,
    nowSec,
    allStations,
  });

  return {
    session,
    progress,
    activeLegIndex: progress?.currentStop?.legIndex ?? snap.activeLegIndex ?? 0,
    didResetSpeedWindow,
    restoredFromAt: refTs,
  };
}

export function getTrackingTripId(route) {
  if (!route || route.sameStation || !Array.isArray(route.legs) || route.legs.length === 0) {
    return null;
  }
  const rawDepSec = Number.isFinite(route.departSec)
    ? route.departSec
    : parseClockToSec(route.departTime);
  if (!Number.isFinite(rawDepSec)) return null;
  const departureSec = ((Math.round(rawDepSec) % 86400) + 86400) % 86400;
  const trainSig = route.legs
    .filter((l) => l.type === "ride")
    .map((l) => `${l.line?.id || ""}:${l.trainId || ""}`)
    .join(">");
  return `${route.from?.id || ""}|${route.to?.id || ""}|${departureSec}|${route.viaLabel || ""}|${trainSig}`;
}

// Memastikan live GPS tracking hanya mengunci keberangkatan hari ini yang relevan dengan jam sekarang.
// Pada mode "any" (Kapan saja), memilih keberangkatan terdekat dengan `now` tanpa mengubah scheduleTimeFilter.
export function resolveTrackableRoute(
  route,
  {
    scheduleTimeFilter = "",
    isToday = true,
    dayDepartures = [],
    data = null,
    transferBuffers = {},
    now = nowWIB(),
    maxFutureMinutes = TRACKING_MAX_FUTURE_MINUTES,
    maxPastMinutes = TRACKING_MAX_PAST_MINUTES,
  } = {}
) {
  if (!route || route.sameStation || !Array.isArray(route.legs) || route.legs.length === 0) {
    return {
      canTrack: false,
      reason: "Pilih rute perjalanan terlebih dahulu",
      targetRoute: null,
      resolvedFromAnytime: false,
    };
  }

  if (!isToday) {
    return {
      canTrack: false,
      reason: "Live GPS hanya untuk keberangkatan hari ini",
      targetRoute: null,
      resolvedFromAnytime: false,
    };
  }

  const nowSec = Number.isFinite(now?.sec) ? now.sec : nowWIB().sec;
  const maxFutureSec = maxFutureMinutes * 60;
  const maxPastSec = maxPastMinutes * 60;

  if (scheduleTimeFilter === "any") {
    let candidates = Array.isArray(dayDepartures) && dayDepartures.length > 0 ? dayDepartures : [];
    if (candidates.length === 0 && data) {
      candidates = getRouteDayDepartures(data, route, now?.dow ?? nowWIB().dow, {
        afterSec: 4 * 3600,
        limit: 200,
        transferBuffers,
      });
    }

    let best = null;
    let bestScore = Infinity;

    for (const slot of candidates) {
      if (!slot || slot.nextDay) continue;
      const rawDep = Number.isFinite(slot.departSec) ? slot.departSec : parseClockToSec(slot.departTime);
      if (!Number.isFinite(rawDep)) continue;
      const depSec = ((Math.round(rawDep) % 86400) + 86400) % 86400;
      const relNow = resolveRelativeTripSec(nowSec, depSec);
      const rawArr = Number.isFinite(slot.arriveSec)
        ? resolveRelativeTripSec(slot.arriveSec, depSec)
        : depSec + Math.max(60, Math.round((slot.totalMinutes || 15) * 60));
      const relArr = Math.max(depSec, rawArr);

      const isUpcoming = depSec >= relNow && depSec - relNow <= maxFutureSec;
      const isInProgress = relNow >= depSec && relNow <= relArr && relNow - depSec <= Math.max(maxPastSec, relArr - depSec);
      if (!isUpcoming && !isInProgress) continue;

      // Utamakan keberangkatan paling dekat dengan jam sekarang (sedikit prioritaskan yang akan segera berangkat)
      const dist = Math.abs(depSec - relNow) + (isUpcoming ? 0 : 120);
      if (dist < bestScore) {
        bestScore = dist;
        best = slot;
      }
    }

    if (best) {
      return {
        canTrack: true,
        reason: "",
        targetRoute: best,
        resolvedFromAnytime: true,
      };
    }

    return {
      canTrack: false,
      reason: "Tidak ada keberangkatan dekat jam sekarang",
      targetRoute: null,
      resolvedFromAnytime: false,
    };
  }

  if (route.nextDay) {
    return {
      canTrack: false,
      reason: "Live GPS hanya untuk keberangkatan hari ini",
      targetRoute: null,
      resolvedFromAnytime: false,
    };
  }

  const rawDep = Number.isFinite(route.departSec) ? route.departSec : parseClockToSec(route.departTime);
  if (!Number.isFinite(rawDep)) {
    return {
      canTrack: true,
      reason: "",
      targetRoute: route,
      resolvedFromAnytime: false,
    };
  }

  const depSec = ((Math.round(rawDep) % 86400) + 86400) % 86400;
  const relNow = resolveRelativeTripSec(nowSec, depSec);
  const rawArr = Number.isFinite(route.arriveSec)
    ? resolveRelativeTripSec(route.arriveSec, depSec)
    : depSec + Math.max(60, Math.round((route.totalMinutes || 15) * 60));
  const relArr = Math.max(depSec, rawArr);

  if (relNow > relArr + 5 * 60) {
    return {
      canTrack: false,
      reason: "Jadwal keberangkatan ini sudah lewat",
      targetRoute: null,
      resolvedFromAnytime: false,
    };
  }

  if (depSec - relNow > maxFutureSec) {
    return {
      canTrack: false,
      reason: "Jadwal terlalu jauh dari jam sekarang",
      targetRoute: null,
      resolvedFromAnytime: false,
    };
  }

  return {
    canTrack: true,
    reason: "",
    targetRoute: route,
    resolvedFromAnytime: false,
  };
}

/* ───────────────── Quick Onboard ("Sudah di transportasi") ───────────────── */

export const QUICK_ONBOARD_MAX_STATION_METERS = 1500;
export const QUICK_ONBOARD_CLUSTER_RADIUS_METERS = 600;
export const QUICK_ONBOARD_CLUSTER_DELTA_METERS = 350;
export const QUICK_ONBOARD_CLUSTER_MAX_STATIONS = 6;
export const QUICK_ONBOARD_WINDOW_MINUTES = 15;
export const QUICK_ONBOARD_RECENT_PAST_MINUTES = 12;
export const QUICK_ONBOARD_FALLBACK_MINUTES = 60;
export const QUICK_ONBOARD_DEPARTED_MIN_METERS = 180;
export const QUICK_ONBOARD_DEPARTED_TOLERANCE_MINUTES = 6;

export function formatQuickOnboardTimeStatus(
  deltaMinutes,
  {
    hasPassedStation = false,
    distanceMeters = null,
    movedTowardNextStop = false,
    maxOnTimeMinutes = QUICK_ONBOARD_DEPARTED_TOLERANCE_MINUTES,
  } = {}
) {
  if (!Number.isFinite(deltaMinutes)) {
    return { kind: "upcoming", label: "" };
  }
  if (deltaMinutes < 0) {
    const elapsedMin = Math.abs(deltaMinutes);
    const passedOrigin =
      Boolean(hasPassedStation) ||
      Boolean(movedTowardNextStop) ||
      (Number.isFinite(distanceMeters) && distanceMeters >= QUICK_ONBOARD_DEPARTED_MIN_METERS);
    const toleranceMin = Number.isFinite(maxOnTimeMinutes)
      ? Math.max(2, Math.round(maxOnTimeMinutes))
      : QUICK_ONBOARD_DEPARTED_TOLERANCE_MINUTES;
    if (passedOrigin && elapsedMin <= toleranceMin) {
      return {
        kind: "departed",
        label: `Berangkat ${elapsedMin} mnt lalu`,
      };
    }
    return {
      kind: "past",
      label: `Lewat ${elapsedMin} mnt (jika kereta telat)`,
    };
  }
  if (deltaMinutes === 0) {
    return {
      kind: "now",
      label: "Berangkat sekarang",
    };
  }
  return {
    kind: "upcoming",
    label: `Dlm ${deltaMinutes} mnt`,
  };
}

export function shortOnboardModeLabel(mode) {
  if (mode === "krl") return "KRL";
  if (mode === "mrt") return "MRT";
  if (mode === "lrt-jabodebek" || mode === "lrt-jakarta" || mode === "lrt") return "LRT";
  if (mode === "kalayang") return "Kalayang";
  return MODE_META[mode]?.short || String(mode || "").toUpperCase();
}

export function findQuickOnboardStation(
  stations,
  lat,
  lng,
  {
    maxMeters = QUICK_ONBOARD_MAX_STATION_METERS,
    clusterRadiusMeters = QUICK_ONBOARD_CLUSTER_RADIUS_METERS,
    clusterDeltaMeters = QUICK_ONBOARD_CLUSTER_DELTA_METERS,
    maxClusterStations = QUICK_ONBOARD_CLUSTER_MAX_STATIONS,
  } = {}
) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return {
      ok: false,
      tooFar: false,
      reason: "Koordinat GPS tidak valid. Pilih stasiun saat ini secara manual.",
      station: null,
      meters: null,
      nearbyStations: [],
    };
  }

  const ranked = [];
  for (const s of stations || []) {
    if (!isStationOperational(s)) continue;
    if (!Number.isFinite(s.lat) || !Number.isFinite(s.lng)) continue;
    ranked.push({
      station: s,
      meters: Math.round(haversineMeters({ lat, lng }, s)),
      modeLabel: shortOnboardModeLabel(s.mode),
    });
  }
  ranked.sort((a, b) => a.meters - b.meters || a.station.name.localeCompare(b.station.name, "id"));

  const nearest = ranked[0] || null;
  if (!nearest) {
    return {
      ok: false,
      tooFar: false,
      reason: "Tidak ada stasiun atau halte operasional ditemukan.",
      station: null,
      meters: null,
      nearbyStations: [],
    };
  }
  if (nearest.meters > maxMeters) {
    const km = (nearest.meters / 1000).toFixed(1).replace(".", ",");
    return {
      ok: false,
      tooFar: true,
      reason: `Jarak ke titik transit terdekat (${nearest.station.name}) terlalu jauh (~${km} km). Pilih titik secara manual.`,
      station: nearest.station,
      meters: nearest.meters,
      nearbyStations: [],
    };
  }

  // Pilih klaster beragam moda: titik terdekat dulu, lalu 1 wakil terdekat per moda
  // (prioritaskan rel agar TOD Sudirman/Manggarai tidak tertutup halte bus pinggir jalan),
  // lalu isi slot sisa dengan deduplikasi set rute bus/Mikrotrans.
  const busRouteKey = (st) =>
    isBusMode(st.mode) ? `${st.mode}|${(st.lines || []).slice().sort().join(",")}` : null;

  const nearbyStations = [nearest];
  const pickedIds = new Set([nearest.station.id]);
  const seenModes = new Set([nearest.station.mode]);
  const seenBusKey = new Set();
  const nearestBusKey = busRouteKey(nearest.station);
  if (nearestBusKey) seenBusKey.add(nearestBusKey);

  const isInCluster = (item) =>
    item.meters <= clusterRadiusMeters ||
    item.meters - nearest.meters <= clusterDeltaMeters ||
    (item.meters <= maxMeters &&
      nearbyStations.some((p) => haversineMeters(p.station, item.station) <= clusterRadiusMeters));

  // Pass 1: 1 wakil terdekat per moda dalam klaster (rel dulu, lalu bus/Mikrotrans)
  for (const onlyRail of [true, false]) {
    for (let idx = 1; idx < ranked.length && nearbyStations.length < maxClusterStations; idx++) {
      const item = ranked[idx];
      if (pickedIds.has(item.station.id) || seenModes.has(item.station.mode)) continue;
      const isRail = MODE_META[item.station.mode]?.kind === "rail";
      if (onlyRail && !isRail) continue;
      if (!isInCluster(item)) continue;
      const bKey = busRouteKey(item.station);
      if (bKey && seenBusKey.has(bKey)) continue;
      nearbyStations.push(item);
      pickedIds.add(item.station.id);
      seenModes.add(item.station.mode);
      if (bKey) seenBusKey.add(bKey);
    }
  }

  // Pass 2: isi slot tersisa dalam radius klaster (tetap deduplikasi rute bus sama)
  for (let idx = 1; idx < ranked.length && nearbyStations.length < maxClusterStations; idx++) {
    const item = ranked[idx];
    if (pickedIds.has(item.station.id)) continue;
    if (!isInCluster(item)) continue;
    const bKey = busRouteKey(item.station);
    if (bKey && seenBusKey.has(bKey)) continue;
    nearbyStations.push(item);
    pickedIds.add(item.station.id);
    if (bKey) seenBusKey.add(bKey);
  }

  nearbyStations.sort(
    (a, b) => a.meters - b.meters || a.station.name.localeCompare(b.station.name, "id")
  );

  return {
    ok: true,
    tooFar: false,
    reason: "",
    station: nearbyStations[0].station,
    meters: nearbyStations[0].meters,
    nearbyStations,
  };
}

export function getQuickOnboardOptions(
  station,
  {
    stationById = {},
    lineById = {},
    now = nowWIB(),
    windowMinutes = QUICK_ONBOARD_WINDOW_MINUTES,
    fallbackMinutes = QUICK_ONBOARD_FALLBACK_MINUTES,
    userCoords = null,
    distanceMeters = null,
  } = {}
) {
  if (!station || !isStationOperational(station)) return [];

  const hasUserCoords = Boolean(
    userCoords &&
      Number.isFinite(userCoords.lat) &&
      Number.isFinite(userCoords.lng) &&
      Number.isFinite(station.lat) &&
      Number.isFinite(station.lng)
  );
  const distFromOrigin = hasUserCoords
    ? Math.round(haversineMeters(userCoords, station))
    : Number.isFinite(distanceMeters)
      ? Math.round(distanceMeters)
      : null;

  const nowSec = Number.isFinite(now?.sec) ? now.sec : nowWIB().sec;

  // Untuk halte/plang bus (BRT, Lintas Koridor, Non-BRT, Mikrotrans, TransJabodetabek, Royaltrans),
  // bangun opsi tracking per rute & arah perjalanan menggunakan estimasi waktu tempuh berbasis jarak.
  if (isBusMode(station.mode)) {
    const busOptions = [];
    const lines = (station.lines || [])
      .map((id) => lineById[id])
      .filter(Boolean)
      .slice()
      .sort(sortLines);

    const buildBusOption = (line, stopList, dirLabel, dirKey, dirMeta = null) => {
      if (!stopList || stopList.length < 2) return null;
      const defaultDestStation = stopList[stopList.length - 1];
      if (!defaultDestStation || defaultDestStation.id === station.id) return null;
      const timedStops = [];
      let curSec = nowSec;
      for (let i = 0; i < stopList.length; i++) {
        if (i > 0) {
          const m = haversineMeters(stopList[i - 1], stopList[i]);
          curSec += Math.round(hopMinutes(line.mode, m) * 60);
        }
        timedStops.push({
          station: stopList[i],
          sec: curSec,
          time: safeClockOf(curSec),
          exact: false,
        });
      }
      const nextStopStation = stopList[1] || null;
      let movedTowardNextStop = false;
      if (
        hasUserCoords &&
        nextStopStation &&
        Number.isFinite(nextStopStation.lat) &&
        Number.isFinite(nextStopStation.lng) &&
        Number.isFinite(distFromOrigin) &&
        distFromOrigin >= 80
      ) {
        const segLen = haversineMeters(station, nextStopStation);
        const distToNext = haversineMeters(userCoords, nextStopStation);
        const cosLat = Math.cos((station.lat * Math.PI) / 180);
        const dx = (userCoords.lng - station.lng) * cosLat;
        const dy = userCoords.lat - station.lat;
        const nx = (nextStopStation.lng - station.lng) * cosLat;
        const ny = nextStopStation.lat - station.lat;
        const dMag = Math.hypot(dx, dy);
        const nMag = Math.hypot(nx, ny);
        const cosAngle = dMag > 0 && nMag > 0 ? (dx * nx + dy * ny) / (dMag * nMag) : -1;
        movedTowardNextStop = segLen > 0 && distToNext < segLen && cosAngle >= 0.45;
      }
      const destText = dirLabel || defaultDestStation.name;
      return {
        id: `${line.id}|${dirKey}|${defaultDestStation.id}`,
        lineId: line.id,
        line,
        lineName: getLineDisplayName(line) || line.id,
        dest: destText,
        terminusName: destText,
        viaLabel: "Langsung",
        departureTime: safeClockOf(nowSec),
        departSec: nowSec,
        deltaMinutes: 0,
        timeStatus: "Estimasi GPS",
        timeStatusKind: "now",
        hasPassedStation: movedTowardNextStop,
        movedTowardNextStop,
        trainId: "",
        isWithinWindow: true,
        isBusOption: true,
        directionId: dirMeta?.id ?? null,
        pathIdx: Number.isInteger(dirMeta?.pathIdx) ? dirMeta.pathIdx : null,
        stops: timedStops,
        defaultDestStation,
      };
    };

    for (const line of lines) {
      const dirs = getLineDirections(line);
      if (dirs.length > 0) {
        for (const d of dirs) {
          const stopObjs = (d.stations || [])
            .map((sid) => stationById[sid])
            .filter((s) => s && isStationOperational(s));
          const idx = stopObjs.findIndex((s) => s.id === station.id);
          if (idx >= 0 && idx < stopObjs.length - 1) {
            const opt = buildBusOption(line, stopObjs.slice(idx), d.headsign || stopObjs.at(-1).name, `d${d.id}`, d);
            if (opt) busOptions.push(opt);
          }
        }
      } else {
        const stopObjs = getDisplayLineStations(line, stationById).filter((s) => isStationOperational(s));
        const idx = stopObjs.findIndex((s) => s.id === station.id);
        if (idx >= 0) {
          if (idx < stopObjs.length - 1) {
            const fwd = stopObjs.slice(idx);
            const opt = buildBusOption(line, fwd, fwd.at(-1).name, "fwd");
            if (opt) busOptions.push(opt);
          }
          if (idx > 0) {
            const rev = stopObjs.slice(0, idx + 1).reverse();
            const opt = buildBusOption(line, rev, rev.at(-1).name, "rev");
            if (opt) busOptions.push(opt);
          }
        }
      }
    }

    busOptions.sort((a, b) => {
      if (a.movedTowardNextStop !== b.movedTowardNextStop) return a.movedTowardNextStop ? -1 : 1;
      return sortLines(a.line, b.line) || a.dest.localeCompare(b.dest, "id");
    });
    return busOptions;
  }

  const board = getStationBoard(station, lineById, now);
  const groups = board?.allItems || board?.items || [];
  if (!groups.length) return [];

  const nowOpSec = nowSec < 4 * 3600 ? nowSec + 86400 : nowSec;
  const bucketMap = new Map();

  for (const g of groups) {
    const rows = g.allRows?.length ? g.allRows : g.rows || [];
    for (const r of rows) {
      if (!r || !Number.isFinite(r.depSec)) continue;
      const viaLabel = g.viaKey || r.via || "";
      const destLabel = r.dest || g.dest || "";
      const key = `${g.lineId}|${destLabel}|${viaLabel}`;
      let bucket = bucketMap.get(key);
      if (!bucket) {
        bucket = {
          lineId: g.lineId,
          dest: destLabel,
          viaLabel,
          group: g,
          rows: [],
        };
        bucketMap.set(key, bucket);
      }
      bucket.rows.push(r);
    }
  }

  const options = [];
  for (const bucket of bucketMap.values()) {
    let nearestPast = null;
    let nearestUpcoming = null;
    let closestFallback = null;

    for (const r of bucket.rows) {
      const rowOpSec = r.depSec < 4 * 3600 ? r.depSec + 86400 : r.depSec;
      const deltaMin = Math.round((rowOpSec - nowOpSec) / 60);
      const absMin = Math.abs(deltaMin);
      if (absMin > fallbackMinutes) continue;

      if (
        !closestFallback ||
        absMin < closestFallback.absMin ||
        (absMin === closestFallback.absMin && deltaMin >= 0 && closestFallback.deltaMin < 0)
      ) {
        closestFallback = { row: r, deltaMin, absMin };
      }

      if (deltaMin < 0 && absMin <= QUICK_ONBOARD_RECENT_PAST_MINUTES) {
        if (!nearestPast || absMin < nearestPast.absMin) {
          nearestPast = { row: r, deltaMin, absMin };
        }
      } else if (deltaMin >= 0 && deltaMin <= windowMinutes) {
        if (!nearestUpcoming || deltaMin < nearestUpcoming.deltaMin) {
          nearestUpcoming = { row: r, deltaMin, absMin };
        }
      }
    }

    const pickedCandidates = [];
    if (nearestPast && nearestUpcoming) {
      pickedCandidates.push(nearestUpcoming, nearestPast);
    } else if (nearestUpcoming) {
      pickedCandidates.push(nearestUpcoming);
    } else if (nearestPast) {
      pickedCandidates.push(nearestPast);
    } else if (closestFallback) {
      pickedCandidates.push(closestFallback);
    }

    for (const cand of pickedCandidates) {
      const { row: bestRow, deltaMin: bestDeltaMin, absMin: bestAbs } = cand;
      const trip = getDepartureTripStops(station, bestRow, bucket.group, {
        stationById,
        lineById,
      });
      const stops = trip?.stops?.length >= 2 ? trip.stops : [];
      const line = trip?.line || lineById[bucket.lineId] || null;
      if (!stops.length || !line) continue;

      const defaultDestStation = stops[stops.length - 1].station;
      if (!defaultDestStation || defaultDestStation.id === station.id) continue;

      const nextStopObj = stops[1] || null;
      const nextStopStation = nextStopObj?.station || null;
      const segmentMinutes =
        nextStopObj && Number.isFinite(stops[0]?.sec) && Number.isFinite(nextStopObj.sec)
          ? Math.max(
              2,
              Math.min(12, Math.round((resolveRelativeTripSec(nextStopObj.sec, stops[0].sec) - stops[0].sec) / 60))
            )
          : 4;

      let movedTowardNextStop = false;
      if (
        hasUserCoords &&
        nextStopStation &&
        Number.isFinite(nextStopStation.lat) &&
        Number.isFinite(nextStopStation.lng) &&
        Number.isFinite(distFromOrigin) &&
        distFromOrigin >= QUICK_ONBOARD_DEPARTED_MIN_METERS
      ) {
        const segLen = haversineMeters(station, nextStopStation);
        const distToNext = haversineMeters(userCoords, nextStopStation);
        const cosLat = Math.cos((station.lat * Math.PI) / 180);
        const dx = (userCoords.lng - station.lng) * cosLat;
        const dy = userCoords.lat - station.lat;
        const nx = (nextStopStation.lng - station.lng) * cosLat;
        const ny = nextStopStation.lat - station.lat;
        const dMag = Math.hypot(dx, dy);
        const nMag = Math.hypot(nx, ny);
        const cosAngle = dMag > 0 && nMag > 0 ? (dx * nx + dy * ny) / (dMag * nMag) : -1;
        movedTowardNextStop = segLen > 0 && distToNext < segLen && cosAngle >= 0.45;
      }

      const hasPassedStation =
        movedTowardNextStop ||
        (Number.isFinite(distFromOrigin) && distFromOrigin >= QUICK_ONBOARD_DEPARTED_MIN_METERS);
      const maxOnTimeMinutes = movedTowardNextStop
        ? Math.max(4, segmentMinutes + 2)
        : Math.max(3, Math.min(segmentMinutes + 1, QUICK_ONBOARD_DEPARTED_TOLERANCE_MINUTES));

      const timeMeta = formatQuickOnboardTimeStatus(bestDeltaMin, {
        hasPassedStation,
        distanceMeters: distFromOrigin,
        movedTowardNextStop,
        maxOnTimeMinutes,
      });

      options.push({
        id: `${bucket.lineId}|${bucket.dest}|${bucket.viaLabel}|${bestRow.depSec}|${bestRow.tid || ""}`,
        lineId: bucket.lineId,
        line,
        lineName: getLineDisplayName(line) || bucket.lineId,
        dest: bucket.dest || defaultDestStation.name,
        terminusName: defaultDestStation.name,
        viaLabel: bucket.viaLabel,
        departureTime: bestRow.time || safeClockOf(bestRow.depSec),
        departSec: bestRow.depSec,
        deltaMinutes: bestDeltaMin,
        timeStatus: timeMeta.label,
        timeStatusKind: timeMeta.kind,
        hasPassedStation,
        movedTowardNextStop,
        trainId: bestRow.tid || "",
        isWithinWindow: bestAbs <= windowMinutes,
        stops,
        defaultDestStation,
        row: bestRow,
        group: bucket.group,
      });
    }
  }

  options.sort((a, b) => {
    if (a.isWithinWindow !== b.isWithinWindow) return a.isWithinWindow ? -1 : 1;
    const aAlignedDeparted = a.movedTowardNextStop && a.timeStatusKind === "departed";
    const bAlignedDeparted = b.movedTowardNextStop && b.timeStatusKind === "departed";
    if (aAlignedDeparted !== bAlignedDeparted) return aAlignedDeparted ? -1 : 1;
    const da = Math.abs(a.deltaMinutes);
    const db = Math.abs(b.deltaMinutes);
    if (da !== db) return da - db;
    if ((a.deltaMinutes >= 0) !== (b.deltaMinutes >= 0)) return a.deltaMinutes >= 0 ? -1 : 1;
    return (
      a.lineName.localeCompare(b.lineName, "id") ||
      a.dest.localeCompare(b.dest, "id") ||
      a.viaLabel.localeCompare(b.viaLabel, "id")
    );
  });

  return options;
}

export function groupQuickOnboardByCorridor(options = [], { targetDestId = null } = {}) {
  if (!Array.isArray(options) || options.length === 0) return [];

  const buckets = new Map();
  for (const opt of options) {
    if (!opt || !Array.isArray(opt.stops) || opt.stops.length < 2) continue;
    const nextStop = opt.stops[1]?.station || null;
    const nextStopId = nextStop?.id || opt.dest || "";
    const key = `${opt.lineId || opt.line?.id || ""}|${nextStopId}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        key,
        lineId: opt.lineId || opt.line?.id || "",
        line: opt.line || null,
        lineName: opt.lineName || "",
        nextStop,
        nextStopName: nextStop?.name || "",
        options: [],
        terminiSet: new Set(),
        termini: [],
        movedTowardNextStop: false,
      };
      buckets.set(key, bucket);
    }
    bucket.options.push(opt);
    if (opt.movedTowardNextStop) bucket.movedTowardNextStop = true;
    const term = opt.terminusName || opt.dest || "";
    if (term && !bucket.terminiSet.has(term)) {
      bucket.terminiSet.add(term);
      bucket.termini.push(term);
    }
  }

  const groups = [];
  for (const b of buckets.values()) {
    const longestOption = b.options.reduce(
      (best, cur) => ((cur.stops?.length || 0) > (best.stops?.length || 0) ? cur : best),
      b.options[0]
    );
    const primaryOption = b.options[0];
    let selectedOption = primaryOption;
    let shortTurnWarning = null;
    let shortTurnStopId = null;

    if (targetDestId) {
      const reachesTarget = (opt) =>
        Array.isArray(opt.stops) &&
        opt.stops.some((s, idx) => idx > 0 && s.station?.id === targetDestId);

      const primaryReaches = reachesTarget(primaryOption);
      const matchingOption = primaryReaches
        ? primaryOption
        : b.options.find((opt) => reachesTarget(opt)) || null;

      if (!matchingOption) continue; // Koridor ini tidak melewati stasiun tujuan user
      selectedOption = matchingOption;

      if (!primaryReaches) {
        const shortEnd = primaryOption.stops[primaryOption.stops.length - 1]?.station || null;
        const shortName = shortEnd?.name || primaryOption.terminusName || primaryOption.dest;
        shortTurnStopId = shortEnd?.id || null;
        shortTurnWarning = `Kereta terdekat berakhir di ${shortName} · cek pengumuman`;
      }
    }

    // Urutkan label terminus: ambil 2 terminus paling representatif (terpanjang dulu agar Bekasi / Cikarang rapi)
    const terminiRanked = Array.from(b.termini).sort((a, c) => {
      const lenA = Math.max(
        ...b.options.filter((o) => (o.terminusName || o.dest) === a).map((o) => o.stops.length)
      );
      const lenC = Math.max(
        ...b.options.filter((o) => (o.terminusName || o.dest) === c).map((o) => o.stops.length)
      );
      return lenA - lenC || a.localeCompare(c, "id");
    });
    const corridorLabel =
      terminiRanked.length > 1
        ? terminiRanked.slice(-2).join(" / ")
        : terminiRanked[0] || primaryOption.dest || b.lineName;

    groups.push({
      key: b.key,
      lineId: b.lineId,
      line: b.line,
      lineName: b.lineName,
      nextStop: b.nextStop,
      nextStopName: b.nextStopName,
      corridorLabel,
      termini: terminiRanked,
      movedTowardNextStop: b.movedTowardNextStop,
      primaryOption,
      selectedOption,
      longestOption,
      options: b.options,
      shortTurnWarning,
      shortTurnStopId,
    });
  }

  groups.sort((a, b) => {
    if (a.movedTowardNextStop !== b.movedTowardNextStop) {
      return a.movedTowardNextStop ? -1 : 1;
    }
    const da = Math.abs(a.primaryOption?.deltaMinutes ?? 999);
    const db = Math.abs(b.primaryOption?.deltaMinutes ?? 999);
    if (da !== db) return da - db;
    return a.corridorLabel.localeCompare(b.corridorLabel, "id");
  });

  return groups;
}

export function updateTrackingDestination(session, destStationId) {
  if (!session || !destStationId || !session.route?.legs?.length) return session;
  const rideLegs = session.route.legs.filter((l) => l.type === "ride");
  if (rideLegs.length !== 1) return session; // Khusus sesi single-leg / quick onboard

  const legIdx = session.route.legs.findIndex((l) => l.type === "ride");
  const leg = session.route.legs[legIdx];
  const baseStops =
    Array.isArray(session.corridorStops) && session.corridorStops.length >= (leg.stops?.length || 0)
      ? session.corridorStops
      : (leg.stops || []).map((st, idx) => ({
          station: st,
          sec: leg.stopTimes?.[idx]?.sec ?? session.stops?.[idx]?.relSec ?? null,
          time: leg.stopTimes?.[idx]?.time ?? session.stops?.[idx]?.time ?? null,
          exact: Boolean(leg.stopTimes?.[idx]?.exact),
        }));

  const targetIdx = baseStops.findIndex((s, idx) => idx > 0 && s.station?.id === destStationId);
  if (targetIdx <= 0) return session;

  const sliced = baseStops.slice(0, targetIdx + 1);
  const first = sliced[0];
  const last = sliced[sliced.length - 1];
  const depSec = Number.isFinite(first?.sec) ? first.sec : session.departureSec;
  const arrSec = Number.isFinite(last?.sec)
    ? resolveRelativeTripSec(last.sec, depSec)
    : depSec + Math.max(60, targetIdx * 180);
  const totalMinutes = Math.max(1, Math.round((arrSec - depSec) / 60));

  const nextLeg = {
    ...leg,
    arriveSec: arrSec,
    arriveTime: last?.time || safeClockOf(arrSec),
    minutes: totalMinutes,
    stops: sliced.map((s) => s.station),
    stopTimes: sliced.map((s) => ({
      sec: s.sec,
      time: s.time || safeClockOf(s.sec),
      exact: Boolean(s.exact),
    })),
  };

  const nextRoute = {
    ...session.route,
    to: last.station,
    arriveSec: arrSec,
    arriveTime: last?.time || safeClockOf(arrSec),
    totalMinutes,
    totalStops: sliced.length - 1,
    legs: session.route.legs.map((l, idx) => (idx === legIdx ? nextLeg : l)),
  };

  return createTrackingSession(nextRoute, {
    startedAt: session.startedAt,
    isFollowingMap: session.isFollowingMap,
    isQuickOnboard: session.isQuickOnboard,
    confirmedTransfers: session.confirmedTransfers,
    lockedTripIdOverride: session.lockedTripId,
    initialTrainId: session.initialTrainId,
    activeTrainIdOverride: session.trainId,
    trainAdjustment: session.trainAdjustment,
    boardingStop: session.boardingStop,
    shortTurnWarning: session.shortTurnWarning,
    shortTurnStopId: session.shortTurnStopId,
    corridorStops: baseStops,
  });
}

export function buildQuickOnboardRoute(option, destStationId = null) {
  if (!option || !Array.isArray(option.stops) || option.stops.length < 2 || !option.line) {
    return null;
  }
  let endIdx = option.stops.length - 1;
  if (destStationId) {
    const foundIdx = option.stops.findIndex((s, i) => i > 0 && s.station?.id === destStationId);
    if (foundIdx > 0) endIdx = foundIdx;
  }
  const slice = option.stops.slice(0, endIdx + 1);
  if (slice.length < 2) return null;

  const first = slice[0];
  const last = slice[slice.length - 1];
  const depSec = first.sec;
  const arrSec = resolveRelativeTripSec(last.sec, depSec);
  const totalMinutes = Math.max(1, Math.round((arrSec - depSec) / 60));

  return {
    from: first.station,
    to: last.station,
    sameStation: false,
    viaLabel: option.viaLabel || "Langsung",
    departSec: depSec,
    departTime: first.time || safeClockOf(depSec),
    arriveSec: arrSec,
    arriveTime: last.time || safeClockOf(arrSec),
    totalMinutes,
    totalStops: slice.length - 1,
    transfers: 0,
    waitMinutes: 0,
    hasRealSchedule: !option.isBusOption,
    legs: [
      {
        type: "ride",
        line: option.line,
        directionId: option.directionId ?? null,
        pathIdx: Number.isInteger(option.pathIdx) ? option.pathIdx : null,
        trainId: option.trainId || null,
        trainDest: option.dest,
        departSec: depSec,
        departTime: first.time || safeClockOf(depSec),
        arriveSec: arrSec,
        arriveTime: last.time || safeClockOf(arrSec),
        minutes: totalMinutes,
        stops: slice.map((s) => s.station),
        stopTimes: slice.map((s) => ({
          sec: s.sec,
          time: s.time || safeClockOf(s.sec),
          exact: Boolean(s.exact),
        })),
      },
    ],
  };
}

/* ───────────────── Radar Stasiun Terdekat (Papan Keberangkatan Instan) ───────────────── */

export const NEARBY_RADAR_SECONDARY_MAX_METERS = 600;
export const NEARBY_RADAR_MULTIMODE_MAX_METERS = 2000;
export const NEARBY_RADAR_DEFAULT_LIMIT = 4;

export function findNearbyRadarStations(
  stations,
  lat,
  lng,
  {
    operationalOnly = true,
    secondaryMaxMeters = NEARBY_RADAR_SECONDARY_MAX_METERS,
    crossModeMaxMeters = NEARBY_RADAR_MULTIMODE_MAX_METERS,
    maxStations = 5,
    mode = "all",
  } = {}
) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const activeMode = mode && mode !== "all" ? mode : null;
  const ranked = [];
  for (const s of stations || []) {
    if (operationalOnly && !isStationOperational(s)) continue;
    if (!Number.isFinite(s?.lat) || !Number.isFinite(s?.lng)) continue;
    if (activeMode === "tj-lintas") {
      if (!(s.lines || []).some((id) => id.startsWith("tjx-"))) continue;
    } else if (activeMode) {
      const sModes = [s.mode, ...(s.modes || [])];
      if (!sModes.includes(activeMode)) continue;
    }
    ranked.push({
      station: s,
      meters: Math.round(haversineMeters({ lat, lng }, s)),
    });
  }
  if (!ranked.length) return null;
  ranked.sort((a, b) => a.meters - b.meters || a.station.name.localeCompare(b.station.name, "id"));

  const busRouteKey = (st) =>
    isBusMode(st.mode) ? `${st.mode}|${(st.lines || []).slice().sort().join(",")}` : null;

  const primary = ranked[0];
  const picked = [primary];
  const pickedIds = new Set([primary.station.id]);
  const seenModes = new Set([primary.station.mode]);
  const seenBusKeys = new Set();
  const primaryBusKey = busRouteKey(primary.station);
  if (primaryBusKey) seenBusKeys.add(primaryBusKey);

  if (maxStations > 1 && ranked.length > 1) {
    // 1) Sertakan moda berbeda terdekat dalam radius akses (<= 2 km), prioritaskan rel dulu lalu bus/Mikrotrans
    for (const onlyRail of [true, false]) {
      for (let i = 1; i < ranked.length && picked.length < maxStations; i++) {
        const cand = ranked[i];
        if (pickedIds.has(cand.station.id) || seenModes.has(cand.station.mode)) continue;
        const isRail = MODE_META[cand.station.mode]?.kind === "rail";
        if (onlyRail && !isRail) continue;
        const bKey = busRouteKey(cand.station);
        if (bKey && seenBusKeys.has(bKey)) continue;
        const gapFromUser = cand.meters - primary.meters;
        if (cand.meters <= crossModeMaxMeters || gapFromUser <= secondaryMaxMeters) {
          picked.push(cand);
          pickedIds.add(cand.station.id);
          seenModes.add(cand.station.mode);
          if (bKey) seenBusKeys.add(bKey);
        }
      }
    }

    // 2) Isi slot tersisa dengan titik terdekat lain (klaster < 600 m atau rute berbeda saat filter moda aktif)
    for (let i = 1; i < ranked.length && picked.length < maxStations; i++) {
      const cand = ranked[i];
      if (pickedIds.has(cand.station.id)) continue;
      const bKey = busRouteKey(cand.station);
      if (bKey && seenBusKeys.has(bKey)) continue;
      const gapFromUser = cand.meters - primary.meters;
      const distBetween = haversineMeters(primary.station, cand.station);
      const allowMoreInMode = Boolean(activeMode && cand.meters <= crossModeMaxMeters);
      if (
        allowMoreInMode ||
        cand.meters < secondaryMaxMeters ||
        (gapFromUser < secondaryMaxMeters && distBetween < secondaryMaxMeters)
      ) {
        picked.push(cand);
        pickedIds.add(cand.station.id);
        if (bKey) seenBusKeys.add(bKey);
      }
    }
  }

  picked.sort((a, b) => a.meters - b.meters || a.station.name.localeCompare(b.station.name, "id"));

  return {
    primary: picked[0],
    secondary: picked[1] || null,
    stations: picked,
  };
}

export function getNearbyStationDepartures(
  station,
  { lineById = {}, now = nowWIB(), limit = NEARBY_RADAR_DEFAULT_LIMIT } = {}
) {
  if (!station || !isStationOperational(station)) {
    return { departures: [], hasData: false, isOperationalEnded: false, dateLabel: "" };
  }
  const resolvedNow =
    now && Number.isFinite(now.sec)
      ? now
      : { ...nowWIB(), ...(now || {}) };
  const board = getStationBoard(station, lineById, resolvedNow);
  const groups = board?.allItems?.length ? board.allItems : board?.items || [];
  const nowOpSec = resolvedNow.sec < 4 * 3600 ? resolvedNow.sec + 86400 : resolvedNow.sec;

  const upcoming = [];
  const seen = new Set();
  for (const g of groups) {
    const rows = g.allRows?.length ? g.allRows : g.rows || [];
    for (const r of rows) {
      if (!r || !Number.isFinite(r.depSec)) continue;
      const depOpSec = r.depSec < 4 * 3600 ? r.depSec + 86400 : r.depSec;
      if (depOpSec < nowOpSec - 30) continue;
      const minutesLeft = Math.max(0, Math.round((depOpSec - nowOpSec) / 60));
      const dest = r.dest || g.dest || "";
      const trainId = r.tid ? String(r.tid) : "";
      const via = r.via || g.viaKey || "";
      const key = `${g.lineId}|${depOpSec}|${trainId}|${dest}`;
      if (seen.has(key)) continue;
      seen.add(key);

      upcoming.push({
        id: key,
        lineId: g.lineId,
        lineName: g.lineName || getLineDisplayName(lineById[g.lineId]) || g.lineId,
        mode: g.mode || station.mode,
        trainId,
        dest,
        via,
        platform: g.platform || "",
        time: r.time || clockOf(depOpSec),
        depSec: r.depSec,
        depOpSec,
        minutesLeft,
        isNow: minutesLeft === 0,
        row: r,
        group: g,
      });
    }
  }

  upcoming.sort(
    (a, b) =>
      a.depOpSec - b.depOpSec ||
      a.lineId.localeCompare(b.lineId) ||
      a.dest.localeCompare(b.dest, "id")
  );

  const maxCount = Math.max(1, limit);
  const departures = upcoming.slice(0, maxCount);
  const hasData = Boolean(board?.hasData || groups.length > 0);

  return {
    departures,
    totalUpcoming: upcoming.length,
    hasData,
    isOperationalEnded: hasData && departures.length === 0,
    dateLabel: board?.dateLabel || "",
  };
}

export function getNearestStationRadar(
  data,
  lat,
  lng,
  {
    lineById = null,
    now = nowWIB(),
    limit = NEARBY_RADAR_DEFAULT_LIMIT,
    secondaryMaxMeters = NEARBY_RADAR_SECONDARY_MAX_METERS,
    crossModeMaxMeters = NEARBY_RADAR_MULTIMODE_MAX_METERS,
    maxStations = 5,
    mode = "all",
    stationId = null,
  } = {}
) {
  const nearby = findNearbyRadarStations(data?.stations, lat, lng, {
    secondaryMaxMeters,
    crossModeMaxMeters,
    maxStations,
    mode,
  });
  if (!nearby) {
    const modeLabel = mode && mode !== "all" ? MODE_META[mode]?.label || mode : null;
    return {
      ok: false,
      isEmptyState: true,
      canShowAllModes: Boolean(modeLabel),
      reason: modeLabel
        ? `Belum ada titik ${modeLabel} yang ditemukan di sekitar lokasi ini.`
        : "Titik transportasi terdekat tidak ditemukan.",
      primary: null,
      secondary: null,
      stations: [],
      active: null,
      departures: [],
      hasData: false,
      isOperationalEnded: false,
      dateLabel: "",
    };
  }
  const resolvedLineById =
    lineById || Object.fromEntries((data?.lines || []).map((l) => [l.id, l]));
  const enrichedStations = nearby.stations.map((item) => {
    if (isBusMode(item.station.mode)) {
      const lines = (item.station.lines || [])
        .map((id) => resolvedLineById[id])
        .filter((l) => Boolean(l) && (mode === "all" || mode === "tj-lintas" ? true : l.mode === mode || item.station.mode === mode))
        .slice()
        .sort(sortLines);
      const routes = lines.map((l) => ({
        id: l.id,
        line: l,
        mode: l.mode,
        name: getLineDisplayName(l),
        routeLabel: getLineRouteLabel(l),
        fareSummary: getLineFareInfo(l, l.mode)?.fareSummary || "",
      }));
      return {
        ...item,
        kind: "bus",
        routes,
        departures: [],
        totalUpcoming: 0,
        hasData: routes.length > 0,
        isOperationalEnded: false,
        dateLabel: "",
      };
    }
    const info = getNearbyStationDepartures(item.station, {
      lineById: resolvedLineById,
      now,
      limit,
    });
    return {
      ...item,
      kind: "rail",
      routes: [],
      ...info,
    };
  });
  const active =
    (stationId && enrichedStations.find((item) => item.station.id === stationId)) ||
    enrichedStations[0];

  return {
    ok: true,
    isEmptyState: false,
    canShowAllModes: false,
    reason: "",
    primary: enrichedStations[0],
    secondary: enrichedStations[1] || null,
    stations: enrichedStations,
    active,
    departures: active.departures,
    routes: active.routes || [],
    totalUpcoming: active.totalUpcoming,
    hasData: active.hasData,
    isOperationalEnded: active.isOperationalEnded,
    dateLabel: active.dateLabel,
  };
}

export function buildNearbyDepartureRoute(
  station,
  departure,
  { stationById = {}, lineById = {} } = {}
) {
  if (!station || !departure?.row || !departure?.group) return null;
  const trip = getDepartureTripStops(station, departure.row, departure.group, {
    stationById,
    lineById,
  });
  const stops = trip?.stops?.length >= 2 ? trip.stops : [];
  const line = trip?.line || lineById[departure.lineId] || null;
  if (!stops.length || !line) return null;
  return buildQuickOnboardRoute({
    line,
    trainId: departure.trainId || "",
    dest: departure.dest || stops[stops.length - 1].station?.name || "",
    viaLabel: departure.via || "Langsung",
    stops,
  });
}

/* ───────────────── Simulasi Panduan Naik Transportasi Umum ───────────────── */

function simStationPrefix(mode) {
  return MODE_META[mode]?.kind === "halte" ? "Halte" : "Stasiun";
}

function simPaymentTip(fareInfo, legFare) {
  if (!fareInfo) return "";
  if (fareInfo.isFree || fareInfo.tapPolicy === "no-tap") return "Gratis (Rp 0), tanpa tap kartu.";
  if (fareInfo.tapPolicy === "ticket-only") {
    const price = legFare?.fareLabel || fareInfo.fareSummary || "";
    const media = fareInfo.cards?.slice(0, 2).join(" / ") || "Access by KAI";
    return `Wajib tiket ${media}${price ? ` (${price})` : ""}. Siapkan barcode tiket di gate boarding.`;
  }
  if (fareInfo.tapPolicy === "kmt-or-ticket") {
    const price = legFare?.fareLabel || fareInfo.fareSummary || "";
    return `Gunakan tiket KA Bandara / Tap KMT${price ? ` (${price})` : ""}.`;
  }
  const minBal = fareInfo.minBalance ? `min. saldo ${formatRupiah(fareInfo.minBalance)}` : "";
  const media = fareInfo.cards?.slice(0, 2).join(" / ") || "KMT / e-money";
  return `Tap-in pakai ${media}${minBal ? ` (${minBal})` : ""}.`;
}

export function buildRideSimulationSteps(route, fareEstimate = null) {
  if (!route || route.sameStation || !Array.isArray(route.legs) || route.legs.length === 0) {
    return [];
  }

  const fare = fareEstimate || estimateRouteFare(route);
  const steps = [];
  let prevRideLeg = null;
  let prevWasWalk = false;

  route.legs.forEach((leg, legIdx) => {
    if (leg.type === "walk") {
      const fromName = leg.from?.name || "stasiun asal";
      const toName = leg.to?.name || "stasiun tujuan";
      const fromPrefix = simStationPrefix(leg.from?.mode);
      const toPrefix = simStationPrefix(leg.to?.mode);
      const prevFareInfo = prevRideLeg ? getLineFareInfo(prevRideLeg.line, prevRideLeg.line?.mode) : null;
      const needTapOut = Boolean(prevFareInfo?.requiresCardTap);
      const metersText = leg.meters ? `${leg.meters} m` : "";
      const minsText = leg.minutes ? `±${leg.minutes} mnt` : "";
      const distMeta = [metersText, minsText].filter(Boolean).join(" · ");

      steps.push({
        id: `walk-${legIdx}`,
        kind: "walk",
        badge: "Jalan Kaki",
        title: `Jalan kaki ke ${toPrefix} ${toName}`,
        subtitle: distMeta || "Pindah antar moda",
        instruction: `${needTapOut ? `Tap-out & keluar dari ${fromPrefix} ${fromName}, lalu ` : `Keluar dari ${fromPrefix} ${fromName}, lalu `}jalan kaki${metersText ? ` ±${metersText}` : ""} menuju ${toPrefix} ${toName}.`,
        tips: [
          needTapOut ? "Pastikan tap-out berhasil sebelum keluar area berbayar." : null,
          "Ikuti papan penunjuk arah integrasi / JPO menuju moda lanjutan.",
        ].filter(Boolean),
        line: null,
        mode: leg.to?.mode || null,
        focusPoint: leg.to && Number.isFinite(leg.to.lat) ? { lat: leg.to.lat, lng: leg.to.lng, name: toName } : null,
      });
      prevWasWalk = true;
      return;
    }

    if (leg.type !== "ride" || !leg.stops?.length) return;

    const firstStop = leg.stops[0];
    const lastStop = leg.stops[leg.stops.length - 1];
    const lineName = getLineDisplayName(leg.line);
    const fareInfo = getLineFareInfo(leg.line, leg.line?.mode);
    const legFare = fare?.legFareByIndex?.get(legIdx) || null;
    const prefix = simStationPrefix(leg.line?.mode);
    const direction = leg.trainDest || lastStop?.name || "";
    const trainLabel = leg.trainId ? `KA ${leg.trainId}` : lineName;
    const isSameStationTransfer = Boolean(prevRideLeg) && !prevWasWalk;
    const isCombinedKrl = Boolean(legFare?.combinedKrl && legFare?.isContinuation);
    const isSameHalteTj = isSameStationTransfer && prevRideLeg.line?.mode === "tj" && leg.line?.mode === "tj";
    const isNoTapTransfer = isSameStationTransfer && (isCombinedKrl || isSameHalteTj);

    if (isSameStationTransfer) {
      const prevFareInfo = getLineFareInfo(prevRideLeg.line, prevRideLeg.line?.mode);
      const prevNeedsTapOut = Boolean(prevFareInfo?.requiresCardTap);
      const transferTitle = isNoTapTransfer
        ? `Transit di ${prefix} ${firstStop.name} (tanpa tap-out)`
        : `Transit & ganti tiket di ${prefix} ${firstStop.name}`;
      const transferInstruction = isCombinedKrl
        ? `Tetap di dalam area stasiun (tidak perlu tap-out). Pindah ke ${leg.platform || "peron tujuan"} untuk naik ${trainLabel}${direction ? ` arah ${direction}` : ""}.`
        : isSameHalteTj
          ? `Tetap di dalam halte (tanpa tap-out). Pindah dermaga ke ${lineName}${direction ? ` arah ${direction}` : ""}.`
          : `${prevNeedsTapOut ? "Tap-out dari gate sebelumnya, lalu " : ""}masuk gate ${lineName}${leg.platform ? ` menuju ${leg.platform}` : ""} untuk naik ${trainLabel}${direction ? ` arah ${direction}` : ""}.`;

      steps.push({
        id: `transfer-${legIdx}`,
        kind: "transfer",
        badge: isNoTapTransfer ? "Transit Dalam Stasiun" : "Transit & Ganti Gate",
        title: transferTitle,
        subtitle: [leg.platform, leg.departTime ? `Berangkat ${leg.departTime}` : ""].filter(Boolean).join(" · "),
        instruction: transferInstruction,
        tips: [
          isNoTapTransfer ? "Tarif terhitung terusan — jangan keluar gate." : simPaymentTip(fareInfo, legFare),
          leg.platform ? `Perhatikan papan petunjuk menuju ${leg.platform}.` : null,
          leg.trainId ? `Cocokkan nomor kereta ${trainLabel} arah ${direction} di layar PID.` : null,
        ].filter(Boolean),
        line: leg.line,
        mode: leg.line?.mode || null,
        focusPoint: Number.isFinite(firstStop?.lat)
          ? { lat: firstStop.lat, lng: firstStop.lng, name: firstStop.name }
          : null,
      });
    } else {
      steps.push({
        id: `board-${legIdx}`,
        kind: "board",
        badge: legIdx === 0 ? "Persiapan & Naik" : "Tap-in & Naik",
        title: `Naik ${lineName} di ${prefix} ${firstStop.name}`,
        subtitle: [leg.platform, leg.trainId ? `KA ${leg.trainId}` : "", leg.departTime ? `Berangkat ${leg.departTime}` : ""]
          .filter(Boolean)
          .join(" · "),
        instruction: `Masuk ${prefix} ${firstStop.name}${leg.platform ? `, menuju ${leg.platform}` : ""}. Naik ${trainLabel}${direction ? ` tujuan ${direction}` : ""}.`,
        tips: [
          simPaymentTip(fareInfo, legFare),
          legIdx === 0 && fare?.hasTicketOnly && fareInfo?.tapPolicy !== "ticket-only"
            ? "Rute ini memakai KA Lokal di segmen lanjutan — pastikan tiket Access by KAI sudah dipesan sebelum berangkat."
            : null,
          leg.departTime ? `Jadwal berangkat ${leg.departTime} WIB; tiba di peron minimal 5 menit sebelumnya.` : null,
        ].filter(Boolean),
        line: leg.line,
        mode: leg.line?.mode || null,
        focusPoint: Number.isFinite(firstStop?.lat)
          ? { lat: firstStop.lat, lng: firstStop.lng, name: firstStop.name }
          : null,
      });
    }

    const stopCount = Math.max(0, leg.stops.length - 1);
    const midStop = leg.stops[Math.floor(leg.stops.length / 2)] || lastStop;
    steps.push({
      id: `ride-${legIdx}`,
      kind: "ride",
      badge: "Di Perjalanan",
      title: `${firstStop.name} → ${lastStop.name}`,
      subtitle: [
        `${stopCount} pemberhentian`,
        leg.minutes ? `±${leg.minutes} mnt` : "",
        leg.arriveTime ? `Tiba ${leg.arriveTime}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
      instruction: `Naik ${lineName} melewati ${stopCount} pemberhentian dan bersiap turun di ${prefix} ${lastStop.name}.`,
      stops: leg.stops.map((s) => s.name),
      tips: [
        leg.stops.length >= 3
          ? `Bersiap berdiri setelah melewati ${leg.stops[leg.stops.length - 2].name}.`
          : null,
      ].filter(Boolean),
      line: leg.line,
      mode: leg.line?.mode || null,
      focusPoint: Number.isFinite(midStop?.lat)
        ? { lat: midStop.lat, lng: midStop.lng, name: lastStop.name }
        : null,
    });

    prevRideLeg = leg;
    prevWasWalk = false;
  });

  const dest = route.to || prevRideLeg?.stops?.at(-1) || null;
  if (dest) {
    const lastFareInfo = prevRideLeg ? getLineFareInfo(prevRideLeg.line, prevRideLeg.line?.mode) : null;
    const needFinalTapOut = Boolean(lastFareInfo?.requiresCardTap);
    const destPrefix = simStationPrefix(dest.mode);
    steps.push({
      id: "arrive",
      kind: "arrive",
      badge: "Tiba di Tujuan",
      title: `Tiba di ${destPrefix} ${dest.name}`,
      subtitle: [
        route.arriveTime ? `Estimasi tiba ${route.arriveTime}` : "",
        route.totalMinutes ? `Total ±${route.totalMinutes} mnt` : "",
        fare?.totalFareLabel || "",
      ]
        .filter(Boolean)
        .join(" · "),
      instruction: `${needFinalTapOut ? `Turun di ${destPrefix} ${dest.name} lalu tap-out di gate keluar.` : `Turun di ${destPrefix} ${dest.name} dan keluar menuju pintu keluar.`} Perjalanan selesai.`,
      tips: [
        fare?.totalFareLabel ? `Estimasi total biaya satu arah: ${fare.totalFareLabel}.` : null,
      ].filter(Boolean),
      line: prevRideLeg?.line || null,
      mode: dest.mode || null,
      focusPoint: Number.isFinite(dest.lat) ? { lat: dest.lat, lng: dest.lng, name: dest.name } : null,
    });
  }

  return steps;
}

export function buildSimulationTrack(route, fareEstimate = null) {
  if (!route || route.sameStation || !Array.isArray(route.legs) || route.legs.length === 0) {
    return null;
  }

  const steps = buildRideSimulationSteps(route, fareEstimate);
  const points = [];
  const cumMeters = [];
  const legRanges = []; // { legIdx, type, startDist, endDist, stopDists: [{ station, dist }] }
  let totalDist = 0;

  const pushPt = (lat, lng) => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const prev = points[points.length - 1];
    if (prev) {
      const d = haversineMeters(prev, { lat, lng });
      if (d < 0.5) return;
      totalDist += d;
    }
    points.push({ lat, lng });
    cumMeters.push(totalDist);
  };

  route.legs.forEach((leg, legIdx) => {
    const startDist = totalDist;
    const stopDists = [];
    if (leg.type === "walk") {
      if (leg.from) pushPt(leg.from.lat, leg.from.lng);
      if (leg.to) pushPt(leg.to.lat, leg.to.lng);
      if (leg.from) stopDists.push({ station: leg.from, dist: startDist });
      if (leg.to) stopDists.push({ station: leg.to, dist: totalDist });
    } else if (leg.type === "ride" && leg.stops?.length) {
      const pathPts = extractLegPath(leg.line, leg.stops);
      if (pathPts?.length >= 2) {
        for (const [lat, lng] of pathPts) pushPt(lat, lng);
      } else {
        for (const s of leg.stops) pushPt(s.lat, s.lng);
      }
      // Petakan tiap stasiun pada leg ke jarak terdekat secara monoton di sepanjang segmen leg ini
      let searchFrom = Math.max(0, points.length - (pathPts?.length || leg.stops.length) - 1);
      for (const s of leg.stops) {
        let bestIdx = searchFrom;
        let bestD = Infinity;
        for (let i = searchFrom; i < points.length; i++) {
          const d = haversineMeters(points[i], s);
          if (d < bestD) {
            bestD = d;
            bestIdx = i;
          }
        }
        searchFrom = bestIdx;
        stopDists.push({ station: s, dist: cumMeters[bestIdx] ?? totalDist });
      }
    }
    legRanges.push({ legIdx, type: leg.type, startDist, endDist: totalDist, stopDists });
  });

  if (points.length < 2 || totalDist <= 0) return null;

  const departSec = Number.isFinite(route.departSec) ? route.departSec : 8 * 3600;
  const fallbackSec = Math.max(120, Math.round(totalDist / 12));
  const rawDurSec =
    Number.isFinite(route.arriveSec) && route.arriveSec > departSec
      ? route.arriveSec - departSec
      : route.totalMinutes
        ? route.totalMinutes * 60
        : fallbackSec;
  const totalSimSec = Math.max(120, rawDurSec);
  const arriveSec = departSec + totalSimSec;

  // Petakan tiap langkah panduan ke rentang jarak [startRatio, endRatio] agar panduan otomatis berganti saat bergerak
  const stepWindows = [];
  const legByIdx = new Map(legRanges.map((r) => [r.legIdx, r]));
  const transferMargin = Math.min(350, totalDist * 0.04);

  for (const step of steps) {
    if (step.id === "arrive") {
      stepWindows.push({ step, start: 0.985, end: 1.01 });
      continue;
    }
    const m = String(step.id).match(/^(board|ride|transfer|walk)-(\d+)$/);
    if (!m) continue;
    const [, kind, idxStr] = m;
    const range = legByIdx.get(Number(idxStr));
    if (!range) continue;

    if (kind === "walk") {
      stepWindows.push({
        step,
        start: Math.max(0, (range.startDist - transferMargin * 0.5) / totalDist),
        end: Math.min(1, (range.endDist + transferMargin * 0.5) / totalDist),
      });
    } else if (kind === "board" || kind === "transfer") {
      const center = range.startDist;
      stepWindows.push({
        step,
        start: Math.max(0, (center - transferMargin) / totalDist),
        end: Math.min(1, (center + transferMargin) / totalDist),
      });
    } else if (kind === "ride") {
      stepWindows.push({
        step,
        start: range.startDist / totalDist,
        end: range.endDist / totalDist,
      });
    }
  }

  const stopRatios = [];
  for (const r of legRanges) {
    for (const sd of r.stopDists) {
      const ratio = sd.dist / totalDist;
      if (!stopRatios.length || ratio - stopRatios[stopRatios.length - 1] > 0.004) {
        stopRatios.push(ratio);
      }
    }
  }

  return {
    points,
    cumMeters,
    totalMeters: totalDist,
    totalSimSec,
    departSec,
    arriveSec,
    steps,
    stepWindows,
    stopRatios,
  };
}

export const SIM_DEFAULT_DURATION_SEC = 38;
export const SIM_DWELL_MS = 2500;

function computeBearingDeg(a, b) {
  if (!a || !b) return null;
  const dLat = b.lat - a.lat;
  const dLng = (b.lng - a.lng) * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  if (Math.hypot(dLat, dLng) < 1e-7) return null;
  return ((Math.atan2(dLng, dLat) * 180) / Math.PI + 360) % 360;
}

export function sampleSimulationTrack(track, rawProgress) {
  if (!track || !track.points?.length) return null;
  const progress = Math.max(0, Math.min(1, Number(rawProgress) || 0));
  const targetDist = progress * track.totalMeters;
  const { points, cumMeters } = track;

  let lo = 0;
  let hi = cumMeters.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cumMeters[mid] < targetDist) lo = mid + 1;
    else hi = mid;
  }

  let lat = points[lo].lat;
  let lng = points[lo].lng;
  if (lo > 0) {
    const d0 = cumMeters[lo - 1];
    const d1 = cumMeters[lo];
    const span = d1 - d0;
    const t = span > 0 ? Math.max(0, Math.min(1, (targetDist - d0) / span)) : 0;
    lat = points[lo - 1].lat + (points[lo].lat - points[lo - 1].lat) * t;
    lng = points[lo - 1].lng + (points[lo].lng - points[lo - 1].lng) * t;
  }

  // Look-ahead ~250 m di sepanjang rel agar sudut kamera 3D halus dan tidak bergetar di tiap simpul OSM
  const lookAheadDist = Math.min(track.totalMeters, targetDist + Math.min(250, track.totalMeters * 0.05));
  let la = lo;
  while (la < cumMeters.length - 1 && cumMeters[la] < lookAheadDist) la++;
  const bearing =
    computeBearingDeg({ lat, lng }, points[la]) ??
    computeBearingDeg(points[Math.max(0, lo - 1)], points[Math.min(points.length - 1, lo + 1)]);

  const simClockSec = Math.round(track.departSec + progress * track.totalSimSec);
  const speedMps = track.totalSimSec > 0 ? track.totalMeters / track.totalSimSec : 12;

  // Prioritaskan panduan aksi spesifik (arrive > transfer/board/walk > ride) pada posisi saat ini
  let guidance = track.steps[0] || null;
  const priority = { arrive: 4, transfer: 3, board: 3, walk: 3, ride: 1 };
  let bestPrio = -1;
  for (const w of track.stepWindows || []) {
    if (progress >= w.start && progress <= w.end) {
      const p = priority[w.step.kind] || 0;
      if (p >= bestPrio) {
        bestPrio = p;
        guidance = w.step;
      }
    }
  }

  return {
    lat,
    lng,
    bearing,
    progress,
    simClockSec,
    speedMps,
    guidance,
  };
}
