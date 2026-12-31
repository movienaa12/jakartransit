import { computeBearingDeg, haversineMeters, snapPointToPolylines } from "./geo.js";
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
const MODE_ICON_PATH = {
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

const ONE_WAY_STATION_INFO = {
  "krl:pasar senen": {
    shortTag: "1 arah",
    directionLabel: "Gang Sentiong / Jatinegara / Cikarang",
    bypassLabel: "Kemayoran / Kampung Bandan",
    summary: "Hanya berhenti arah Gang Sentiong / Jatinegara / Cikarang.",
    detail: "Kereta arah sebaliknya (menuju Kemayoran / Kampung Bandan) melintas langsung tanpa berhenti.",
    alternative: "Ingin menuju Kemayoran / Kampung Bandan? Naik dari Stasiun Gang Sentiong atau Kemayoran.",
    bearingDeg: 170,
  },
};

export function getStationOneWayInfo(station) {
  if (!station || !isStationOperational(station)) return null;
  if (station.oneWay && typeof station.oneWay === "object") return station.oneWay;
  const mode = String(station.mode || "").toLowerCase();
  const nameKey = String(station.name || "").trim().toLowerCase();
  return ONE_WAY_STATION_INFO[`${mode}:${nameKey}`] || null;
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
      import("../../js/specialSchedules.js"),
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

function resolveKrlMeta(id) {
  if (!id) return null;
  if (KRL_LINE_META[id]) return KRL_LINE_META[id];
  const alias = KRL_ALIAS_TO_ID[String(id).toLowerCase()];
  return alias ? KRL_LINE_META[alias] : null;
}

const KRL_PRIMARY_LEGEND = [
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
const STATION_NUMBERING = {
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

export const LINE_ORDER_RANK = {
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

function shortRef(line) {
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
    const kindLabel = isPlang ? "Bus stop" : MODE_META[s.mode]?.kind === "halte" ? "Halte" : "Stasiun";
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
        `${s.name} ${codeTokens} ${modes.map((m) => MODE_META[m]?.label || m).join(" ")} ${modes.includes("krl") ? "krl commuter" : ""
        } ${modes.includes("kalayang") ? "kalayang skytrain bandara soekarno hatta soetta cgk" : ""} ${isPlang ? "plang bus stop" : ""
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
        `${displayName} ${l.displayName || ""} ${l.ref || ""} ${krl?.code || lrt?.code || kalayang?.code || bsd?.code || tj?.code || tjb?.code || rt?.code || ""
        } ${krl?.colorName ||
        lrt?.colorName ||
        kalayang?.colorName ||
        bsd?.colorName ||
        tj?.colorName ||
        tjb?.colorName ||
        rt?.colorName ||
        ""
        } ${lrt?.operator ||
        kalayang?.operator ||
        bsd?.operator ||
        tj?.operator ||
        tjb?.operator ||
        rt?.operator ||
        ""
        } ${routeLabel} ${l.from || ""} ${l.to || ""} ${MODE_META[l.mode]?.label || ""} ${l.mode === "krl" ? "krl commuter" : ""
        } ${l.mode === "kalayang" ? "kalayang skytrain apm bandara soekarno hatta soetta cgk" : ""} ${l.mode === "bsd" ? "bsd link shuttle bus" : ""
        } ${l.mode === "tj" ? "koridor busway transjakarta brt" : ""} ${l.mode === "tj-lintas" ? "lintas koridor brt transjakarta busway" : ""
        } ${l.mode === "nonbrt" ? "non brt reguler transjakarta pengumpan bus" : ""} ${l.mode === "mikrotrans" ? "mikrotrans angkot jaklingko jak gratis" : ""
        } ${l.mode === "tjb" ? "transjabodetabek pengumpan perbatasan bus" : ""} ${l.mode === "royaltrans" ? "royaltrans bus premium komersial transjakarta" : ""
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
export function hopMinutes(mode, meters) {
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
// - krl-TP: Jakarta International Stadium (5726702622) hanya melayani arah barat (Tanjung Priuk -> JIS -> Ancol -> Jakarta Kota);
//           arah timur (Ancol -> Tanjung Priuk) melintas langsung tanpa berhenti di JIS.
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
    serviceNotes: {
      "4849162195": {
        toward: "Kampung Bandan",
        skipped: "Kereta arah Jatinegara/Bekasi melintas langsung tanpa berhenti di sini",
      },
    },
  },
  "krl-TP": {
    skip: [
      ["5023480157", "5726702622"], // Tanjung Priuk <-> JIS (diganti searah)
      ["5726702622", "5124126895"], // JIS <-> Ancol (diganti searah)
    ],
    addDirected: [
      ["5023480157", "5726702622"], // Tanjung Priuk -> JIS (arah Jakarta Kota)
      ["5726702622", "5124126895"], // JIS -> Ancol (arah Jakarta Kota)
      ["5124126895", "5023480157"], // Ancol -> Tanjung Priuk (arah Tanjung Priuk, ls JIS)
    ],
    serviceNotes: {
      "5726702622": {
        toward: "Jakarta Kota",
        skipped: "Kereta arah Tanjung Priuk melintas langsung tanpa berhenti di sini",
      },
    },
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

const serviceInfoCache = new WeakMap();

/**
 * Informasi arah layanan per rute pada sebuah stasiun/halte/plang.
 * Menyatukan deteksi searah dari `LINE_TOPOLOGY_PATCH` (mis. Pasar Senen, JIS)
 * dan `line.directions` (Non-BRT & Mikrotrans).
 */
export function getStationServiceInfo(data, stationId) {
  if (!data || !stationId) return [];
  let cache = serviceInfoCache.get(data);
  if (!cache) {
    cache = new Map();
    serviceInfoCache.set(data, cache);
  }
  if (cache.has(stationId)) return cache.get(stationId);

  const g = getGraph(data);
  const st = g.stationById[stationId];
  if (!st) {
    cache.set(stationId, []);
    return [];
  }

  const out = [];
  for (const lineId of st.lines || []) {
    const line = g.lineById[lineId];
    if (!line) continue;

    if (Array.isArray(line.directions) && line.directions.length > 0) {
      const matchingDirs = [];
      for (const dir of line.directions) {
        const stops = dir.stations || [];
        const idx = stops.indexOf(stationId);
        if (idx === -1) continue;
        const nextStationId = idx < stops.length - 1 ? stops[idx + 1] : null;
        const prevStationId = idx > 0 ? stops[idx - 1] : null;
        const bearingDeg = nextStationId
          ? computeBearingDeg(st, g.stationById[nextStationId])
          : prevStationId
            ? computeBearingDeg(g.stationById[prevStationId], st)
            : null;
        matchingDirs.push({
          dirId: dir.id != null ? String(dir.id) : null,
          headsign: dir.headsign || dir.label || "",
          nextStationId,
          prevStationId,
          bearingDeg,
          isTerminusEnd: !nextStationId && Boolean(prevStationId),
        });
      }
      if (!matchingDirs.length) continue;
      const isSingleDirLine = line.directions.length === 1;
      const isOneWay = isSingleDirLine || matchingDirs.length === 1;
      out.push({
        lineId,
        mode: line.mode,
        isOneWay,
        toward: isOneWay ? matchingDirs[0].headsign || line.to || null : null,
        skippedNote: isSingleDirLine ? "Rute ekspres satu arah" : null,
        directions: matchingDirs,
      });
      continue;
    }

    const patch = LINE_TOPOLOGY_PATCH[lineId];
    const note = patch?.serviceNotes?.[stationId];
    if (note) {
      const outEdge = (g.rideAdj[stationId] || []).find((e) => e.lineId === lineId);
      const nextStationId = outEdge?.to || null;
      const bearingDeg = nextStationId ? computeBearingDeg(st, g.stationById[nextStationId]) : null;
      out.push({
        lineId,
        mode: line.mode,
        isOneWay: true,
        toward: note.toward,
        skippedNote: note.skipped || null,
        directions: [
          {
            dirId: null,
            headsign: note.toward,
            nextStationId,
            prevStationId: null,
            bearingDeg,
            isTerminusEnd: false,
          },
        ],
      });
      continue;
    }

    out.push({
      lineId,
      mode: line.mode,
      isOneWay: false,
      toward: null,
      skippedNote: null,
      directions: [],
    });
  }

  cache.set(stationId, out);
  return out;
}

/**
 * Cari plang arah sebaliknya terdekat (seberang jalan) dalam radius `maxMeters`.
 * Bila `lineId` diberikan, hanya mencari pada rute itu; bila tidak, mencari plang lawan terdekat
 * di antara seluruh rute searah yang melintasi `stationId`.
 */
export function findOppositePlang(data, stationId, lineId = null, maxMeters = 250) {
  if (!data || !stationId) return null;
  const g = getGraph(data);
  const st = g.stationById[stationId];
  if (!st || !Number.isFinite(st.lat) || !Number.isFinite(st.lng)) return null;

  const candidateLineIds = lineId ? [lineId] : st.lines || [];
  const byOppId = new Map(); // oppStationId -> { station, meters, matchedLines: [{ lineId, headsign }] }

  for (const lid of candidateLineIds) {
    const line = g.lineById[lid];
    if (!line || !Array.isArray(line.directions) || line.directions.length < 2) continue;
    const dirsWithStop = line.directions
      .map((d, idx) => ({ d, idx }))
      .filter(({ d }) => (d.stations || []).includes(stationId));
    if (dirsWithStop.length !== 1) continue; // terminal / dilayani 2 arah

    const activeIdx = dirsWithStop[0].idx;
    let bestOpp = null;
    let bestMeters = Infinity;
    let bestHeadsign = "";
    for (let oi = 0; oi < line.directions.length; oi++) {
      if (oi === activeIdx) continue;
      const oppDir = line.directions[oi];
      for (const oppId of oppDir.stations || []) {
        if (oppId === stationId) continue;
        const oppSt = g.stationById[oppId];
        if (!oppSt || !Number.isFinite(oppSt.lat) || !Number.isFinite(oppSt.lng)) continue;
        const m = haversineMeters(st, oppSt);
        if (m <= maxMeters && m < bestMeters) {
          bestMeters = m;
          bestOpp = oppSt;
          bestHeadsign = oppDir.headsign || oppDir.label || "";
        }
      }
    }
    if (bestOpp) {
      const rounded = Math.round(bestMeters);
      let entry = byOppId.get(bestOpp.id);
      if (!entry) {
        entry = {
          station: bestOpp,
          meters: rounded,
          lineId: lid,
          headsign: bestHeadsign,
          matchedLines: [],
        };
        byOppId.set(bestOpp.id, entry);
      }
      entry.matchedLines.push({ lineId: lid, headsign: bestHeadsign });
    }
  }

  if (!byOppId.size) return null;
  let best = null;
  for (const entry of byOppId.values()) {
    if (!best || entry.meters < best.meters) best = entry;
  }
  return best;
}

/**
 * Daftar ruas searah untuk layer panah pada peta:
 * - Ruas `addDirected` yang menyentuh stasiun `serviceNotes` (Pasar Senen, JIS) → selalu tampil (zoom >= 13)
 * - Rute Non-BRT ekspres 1 arah (`directions.length === 1`, mis. 7R/7T/7U) → tampil saat dipilih
 */
export function getOneWaySegments(data) {
  if (!data) return [];
  const g = getGraph(data);
  const segments = [];

  for (const [lineId, patch] of Object.entries(LINE_TOPOLOGY_PATCH)) {
    const line = g.lineById[lineId];
    if (!line || !patch.serviceNotes || !Array.isArray(patch.addDirected)) continue;
    for (const [fromId, toId] of patch.addDirected) {
      const noteId = patch.serviceNotes[fromId] ? fromId : patch.serviceNotes[toId] ? toId : null;
      if (!noteId) continue;
      const fromSt = g.stationById[fromId];
      const toSt = g.stationById[toId];
      if (!fromSt || !toSt) continue;
      segments.push({
        lineId,
        mode: line.mode,
        fromId,
        toId,
        stationId: noteId,
        toward: patch.serviceNotes[noteId].toward,
        bearingDeg: computeBearingDeg(fromSt, toSt),
        alwaysVisible: true,
      });
    }
  }

  for (const line of data.lines || []) {
    if (Array.isArray(line.directions) && line.directions.length === 1) {
      const d = line.directions[0];
      segments.push({
        lineId: line.id,
        mode: line.mode,
        isWholeLine: true,
        pathIdx: Number.isInteger(d.pathIdx) ? d.pathIdx : 0,
        toward: d.headsign || line.to || "",
        alwaysVisible: false,
      });
    }
  }

  return segments;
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

const KRL_C_BKS_ID = "3469731328"; // Bekasi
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

function matchGapekaSubLeg(
  line,
  stops,
  earliestSec,
  dow,
  preferredTrainId = null,
  { includeAlternatives = true } = {}
) {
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
  const boardId = stops[0].id;
  const isEastBeforeJng =
    line.id === "krl-C" &&
    boardId !== KRL_C_JNG_ID &&
    boardId !== KRL_C_KPB_ID &&
    !KRL_C_SOUTH_IDS.has(boardId) &&
    !KRL_C_NORTH_IDS.has(boardId);
  const isJngHeadingEast =
    line.id === "krl-C" && boardId === KRL_C_JNG_ID && !cWantsSouth && !cWantsNorth;
  const jngIdxInStops = isEastBeforeJng
    ? stops.findIndex((s, i) => i > 0 && s.id === KRL_C_JNG_ID)
    : -1;
  const canCrossBranchFeed =
    isEastBeforeJng &&
    jngIdxInStops > 0 &&
    ((cWantsSouth && !cWantsNorth) || (cWantsNorth && !cWantsSouth));

  const candidates = [];
  const crossBranchCandidates = [];
  for (const g of gSt) {
    const L = G.lintas[g.l];
    const rawLineId = (L && (L.line || L.name)) || g.l;
    const lineId = KRL_ALIAS_TO_ID[String(rawLineId).toLowerCase()] || rawLineId;
    if (lineId !== line.id) continue;

    for (const [depMin, ka] of g.r) {
      const ent = RL && (RL[ka] || RL[String(ka).toUpperCase()]);
      const ket = ent ? ent[2] : "";
      const batalAkhirPekan = ket.indexOf("Sabtu/Minggu") >= 0;
      const rlMask = ent ? ent[3] || 0 : 0;
      const rawViaKey =
        rlMask & 1 ? "via Pasar Senen" : rlMask & 2 ? "via Manggarai" : "";
      const viaLabel = isEastBeforeJng
        ? rawViaKey
        : isJngHeadingEast
          ? rlMask & 1
            ? "dari Pasar Senen"
            : rlMask & 2
              ? "dari Manggarai"
              : ""
          : "";
      const optionPlatform = isJngHeadingEast
        ? resolveStationPlatform(boardId, "krl-C", g.d, rawViaKey)
        : "";

      const stMap = kaIdx.get(`${line.id}|${ka}`);
      if (!stMap) continue;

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

      // Pastikan cabang lingkar Cikarang cocok (via Manggarai vs via Pasar Senen);
      // di stasiun timur sebelum Jatinegara, simpan kereta cabang seberang sebagai saran alternatif.
      let branchMatched = !cMustStopPse || stMap.has(KRL_C_PSE_ID);
      if (branchMatched && cWantsSouth && !cWantsNorth) {
        branchMatched = interiorStops.some((s) => {
          if (!KRL_C_SOUTH_IDS.has(s.id)) return false;
          const m = stMap.get(s.id);
          if (m === undefined) return false;
          let diff = m - depMin;
          if (diff < -720) diff += 1440;
          return diff > 0 && diff < 180;
        });
      } else if (branchMatched && cWantsNorth && !cWantsSouth) {
        branchMatched = interiorStops.some((s) => {
          if (!KRL_C_NORTH_IDS.has(s.id)) return false;
          const m = stMap.get(s.id);
          if (m === undefined) return false;
          let diff = m - depMin;
          if (diff < -720) diff += 1440;
          return diff > 0 && diff < 180;
        });
      }
      if (!branchMatched && !canCrossBranchFeed) continue;

      // Cek apakah kereta sampai tujuan akhir leg ini (atau stasiun sebelum terminus)
      const destMatchesEnd =
        branchMatched &&
        (normalize(g.d) === lastNorm ||
          stMap.has(stops[stops.length - 1].id) ||
          (stops.length >= 2 &&
            stMap.has(stops[stops.length - 2].id) &&
            (() => {
              let dPrev = stMap.get(stops[stops.length - 2].id) - depMin;
              if (dPrev < -720) dPrev += 1440;
              return dPrev > 0 && dPrev < 240;
            })()));

      // Uji hari ini dan besok (untuk lewat tengah malam / setelah kereta terakhir)
      for (const dayOff of [0, 1]) {
        const effDow = (dow + dayOff) % 7;
        if (batalAkhirPekan && wknd(effDow)) continue;
        const depSec = depMin * 60 + dayOff * 86400;
        if (depSec >= earliestSec - 30) {
          const item = {
            depSec,
            depMin,
            dayOff,
            ka: String(ka),
            dest: g.d,
            via: viaLabel,
            platform: optionPlatform,
            reachesEnd: destMatchesEnd,
            racket: Boolean(ent && ent[1]),
            crossBranch: !branchMatched,
            stMap,
          };
          if (branchMatched) candidates.push(item);
          else if (viaLabel) crossBranchCandidates.push(item);
          break;
        }
      }
    }
  }

  if (!candidates.length) return null;
  const reaching = candidates.filter((c) => c.reachesEnd);
  const pool = reaching.length ? reaching : candidates;
  pool.sort((a, b) => a.depSec - b.depSec);
  const best =
    (preferredTrainId &&
      pool.find(
        (c) => String(c.ka) === String(preferredTrainId) && Math.abs(c.depSec - earliestSec) <= 90
      )) ||
    pool[0];

  if (!includeAlternatives) {
    return { ...buildGapekaMatch(line, stops, best), nextDepartures: [] };
  }

  const directBackups = [];
  const seenBackup = new Set([`${best.depSec}|${best.ka}`]);
  for (let i = 0; i < pool.length && directBackups.length < 2; i++) {
    const c = pool[i];
    const deltaSec = c.depSec - best.depSec;
    if (deltaSec <= 0 || deltaSec > 45 * 60) continue;
    const key = `${c.depSec}|${c.ka}`;
    if (seenBackup.has(key)) continue;
    seenBackup.add(key);
    directBackups.push({
      departSec: c.depSec,
      departTime: formatDotTime(c.depSec),
      deltaMinutes: Math.max(1, Math.round(deltaSec / 60)),
      trainId: c.ka,
      trainDest: c.dest,
      via: c.via || "",
      platform: c.platform || "",
      crossBranch: false,
    });
  }

  const nextDepartures = [...directBackups];
  if (canCrossBranchFeed && crossBranchCandidates.length) {
    crossBranchCandidates.sort((a, b) => a.depSec - b.depSec);
    const maxCrossDepSec =
      directBackups.length >= 2 ? directBackups[1].departSec : best.depSec + 45 * 60;
    const crossPick = crossBranchCandidates.find((c) => {
      if (
        c.depSec <= best.depSec ||
        c.depSec > Math.min(best.depSec + 45 * 60, maxCrossDepSec) ||
        seenBackup.has(`${c.depSec}|${c.ka}`)
      ) {
        return false;
      }
      // Pastikan di Jatinegara benar-benar masih ada kereta lanjutan yang masuk akal (<= 35 mnt, tidak menginap)
      const legAMatch = buildGapekaMatch(line, stops.slice(0, jngIdxInStops + 1), c);
      const onward = matchGapekaSubLeg(
        line,
        stops.slice(jngIdxInStops),
        legAMatch.arriveSec + 180,
        dow,
        null,
        { includeAlternatives: false }
      );
      if (!onward || onward.trainId === c.ka) return false;
      const hubWaitSec = onward.departSec - legAMatch.arriveSec;
      return hubWaitSec >= 180 && hubWaitSec <= 35 * 60;
    });
    if (crossPick) {
      seenBackup.add(`${crossPick.depSec}|${crossPick.ka}`);
      nextDepartures.push({
        departSec: crossPick.depSec,
        departTime: formatDotTime(crossPick.depSec),
        deltaMinutes: Math.max(1, Math.round((crossPick.depSec - best.depSec) / 60)),
        trainId: crossPick.ka,
        trainDest: crossPick.dest,
        via: crossPick.via || "",
        crossBranch: true,
      });
    }
  }

  // Kereta short-turn pada koridor yang sama (mis. tujuan Bekasi saat ke Cikarang, Depok saat ke Bogor,
  // Parung Panjang saat ke Rangkasbitung) HANYA disarankan jika di stasiun ujungnya (atau Jatinegara)
  // benar-benar ada kereta lanjutan berbeda yang tiba >= 2 menit lebih awal daripada menunggu kereta langsung berikutnya.
  if (reaching.length > 0 && stops.length >= 3) {
    const compactNorm = (s) => normalize(s).replace(/\s+/g, "");
    const stopIdxByNorm = new Map();
    for (let i = 1; i < stops.length - 1; i++) {
      stopIdxByNorm.set(compactNorm(stops[i].name), i);
    }
    const shortTurns = candidates
      .filter((c) => !c.reachesEnd && stopIdxByNorm.has(compactNorm(c.dest)))
      .sort((a, b) => a.depSec - b.depSec);
    const maxShortDepSec =
      directBackups.length >= 2 ? directBackups[1].departSec : best.depSec + 45 * 60;
    const jngMidIdx =
      line.id === "krl-C"
        ? stops.findIndex((s, i) => i > 0 && i < stops.length - 1 && s.id === KRL_C_JNG_ID)
        : -1;

    let stPick = null;
    let stPickHubIdx = -1;
    for (const c of shortTurns) {
      if (c.depSec === best.depSec || c.depSec > Math.min(best.depSec + 45 * 60, maxShortDepSec)) {
        continue;
      }
      if (seenBackup.has(`${c.depSec}|${c.ka}`)) continue;
      const termIdx = stopIdxByNorm.get(compactNorm(c.dest));
      const nextDirect = pool.find((d) => d.depSec > c.depSec);
      const nextDirectMatch = nextDirect ? buildGapekaMatch(line, stops, nextDirect) : null;

      // Cek koneksi lanjutan di terminus short-turn (dan di Jatinegara jika dilewati sebelumnya pada krl-C)
      const checkIndices =
        jngMidIdx > 0 && jngMidIdx < termIdx ? [termIdx, jngMidIdx] : [termIdx];
      let beatsDirect = false;
      let chosenHubIdx = termIdx;
      for (const hIdx of checkIndices) {
        const legAMatch = buildGapekaMatch(line, stops.slice(0, hIdx + 1), c);
        const onward = matchGapekaSubLeg(
          line,
          stops.slice(hIdx),
          legAMatch.arriveSec + 180,
          dow,
          null,
          { includeAlternatives: false }
        );
        if (!onward || onward.trainId === c.ka) continue;
        if (nextDirectMatch && onward.trainId === nextDirectMatch.trainId) continue;
        const hubWaitSec = onward.departSec - legAMatch.arriveSec;
        if (hubWaitSec < 180 || hubWaitSec > 30 * 60) continue;
        if (!nextDirectMatch || onward.arriveSec <= nextDirectMatch.arriveSec - 120) {
          beatsDirect = true;
          chosenHubIdx = hIdx;
          break;
        }
      }
      if (beatsDirect) {
        stPick = c;
        stPickHubIdx = chosenHubIdx;
        break;
      }
    }

    if (stPick && stPickHubIdx > 0) {
      const deltaMin = Math.round((stPick.depSec - best.depSec) / 60);
      nextDepartures.push({
        departSec: stPick.depSec,
        departTime: formatDotTime(stPick.depSec),
        deltaMinutes: deltaMin === 0 ? (stPick.depSec < best.depSec ? -1 : 1) : deltaMin,
        trainId: stPick.ka,
        trainDest: stPick.dest,
        via: stPick.via || "",
        crossBranch: false,
        shortTurnStopId: stops[stPickHubIdx].id,
        shortTurnStopName: stops[stPickHubIdx].name,
      });
    }
  }

  nextDepartures.sort((a, b) => a.departSec - b.departSec);

  return { ...buildGapekaMatch(line, stops, best), nextDepartures };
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
    trainVia: best.via || "",
    isFullRacket: best.racket,
    reachesEnd: best.reachesEnd,
    stopTimes,
    scheduleSource: "gapeka",
  };
}

function dateIsoWithOffset(dateRef, dayOff = 0) {
  if (!dateRef || !Number.isFinite(dateRef.y) || !Number.isFinite(dateRef.m) || !Number.isFinite(dateRef.d)) {
    return "";
  }
  const dt = new Date(Date.UTC(dateRef.y, dateRef.m - 1, dateRef.d + dayOff));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isHolidayDate(dateRef, dayOff = 0) {
  const iso = dateIsoWithOffset(dateRef, dayOff);
  if (!iso) return false;
  const holidays = typeof window !== "undefined" ? window.TRANSIT_SPECIAL_SCHEDULES?.holidays : null;
  return Array.isArray(holidays) && holidays.includes(iso);
}

function isHolidayOrWeekend(dow, dateRef = null, dayOff = 0) {
  return dow === 0 || dow === 6 || isHolidayDate(dateRef, dayOff);
}

export function getSpecialScheduleEvent(lineId, dateRef, dayOff = 0) {
  const iso = dateIsoWithOffset(dateRef, dayOff);
  if (!iso || !lineId) return null;
  const events = typeof window !== "undefined" ? window.TRANSIT_SPECIAL_SCHEDULES?.events : null;
  if (!Array.isArray(events)) return null;
  return events.find((e) => e && e.lineId === lineId && e.date === iso) || null;
}

function matchSynthLeg(line, stops, earliestSec, dow, dateRef = null) {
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

  const candSecs = [];
  for (const dayOff of [0, 1]) {
    const effDow = (dow + dayOff) % 7;
    const weekend = isHolidayOrWeekend(effDow, dateRef, dayOff);
    const special = getSpecialScheduleEvent(line.id, dateRef, dayOff);
    const specialDeps = special?.deps?.[chosenDir] ?? special?.deps?.[String(chosenDir)];
    const specialWin = Array.isArray(special?.windows) ? special.windows : null;
    if (Array.isArray(specialDeps) && specialDeps.length) {
      for (const t0 of specialDeps) {
        const cand = t0 + off0 + dayOff * 86400;
        if (cand >= earliestSec - 30) {
          candSecs.push(cand);
          if (candSecs.length >= 3) break;
        }
      }
    } else if (specialWin) {
      for (const [s, e, hw] of specialWin) {
        const n0 = Math.max(0, Math.ceil((earliestSec - 30 - dayOff * 86400 - off0 - s) / hw));
        for (let k = 0; k < 3; k++) {
          const t0 = s + (n0 + k) * hw;
          if (t0 > e) break;
          candSecs.push(t0 + off0 + dayOff * 86400);
        }
      }
    } else if (dir.deps) {
      const deps = dir.deps.all || (weekend ? dir.deps.weekend : dir.deps.weekday) || [];
      for (const t0 of deps) {
        const cand = t0 + off0 + dayOff * 86400;
        if (cand >= earliestSec - 30) {
          candSecs.push(cand);
          if (candSecs.length >= 3) break;
        }
      }
    } else if (dir.win) {
      const win = dir.win.all || (weekend ? dir.win.weekend : dir.win.weekday) || [];
      for (const [s, e, hw] of win) {
        const n0 = Math.max(0, Math.ceil((earliestSec - 30 - dayOff * 86400 - off0 - s) / hw));
        for (let k = 0; k < 3; k++) {
          const t0 = s + (n0 + k) * hw;
          if (t0 > e) break;
          candSecs.push(t0 + off0 + dayOff * 86400);
        }
      }
    }
    if (candSecs.length >= 3) break;
  }
  if (!candSecs.length) return null;
  candSecs.sort((a, b) => a - b);
  const depSec = candSecs[0];
  const nextDepartures = [];
  for (let i = 1; i < candSecs.length && nextDepartures.length < 2; i++) {
    const deltaSec = candSecs[i] - depSec;
    if (deltaSec <= 0 || deltaSec > 45 * 60) continue;
    if (nextDepartures.some((x) => x.departSec === candSecs[i])) continue;
    nextDepartures.push({
      departSec: candSecs[i],
      departTime: formatDotTime(candSecs[i]),
      deltaMinutes: Math.max(1, Math.round(deltaSec / 60)),
      trainId: "",
      trainDest: dir.to || "",
    });
  }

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
    nextDepartures,
    scheduleSource: dir.deps ? "timetable" : "synth",
  };
}

function scheduleRideLeg(leg, earliestSec, dow, dateRef = null) {
  const { line, stops } = leg;
  const preferredTrainId = leg._preferredTrainId || null;
  if (line.mode === "krl") {
    // Cek Full Racket melintas Kampung Bandan (nomor KA berganti di KPB)
    const kpbIdx =
      line.id === "krl-C"
        ? stops.findIndex((s, i) => i > 0 && i < stops.length - 1 && s.id === KRL_C_KPB_ID)
        : -1;
    if (kpbIdx > 0) {
      const firstSub = matchGapekaSubLeg(line, stops.slice(0, kpbIdx + 1), earliestSec, dow, preferredTrainId);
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
            trainVia: sub1.trainVia || "",
            isFullRacket: true,
            stopTimes: [...sub1.stopTimes.slice(0, -1), ...sub2.stopTimes],
            nextDepartures: sub1.nextDepartures || [],
            scheduleSource: "gapeka",
          };
        }
      }
    }
    const direct = matchGapekaSubLeg(line, stops, earliestSec, dow, preferredTrainId);
    if (direct) return direct;
  } else {
    const synth = matchSynthLeg(line, stops, earliestSec, dow, dateRef);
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
    nextDepartures: [],
    scheduleSource: "est",
  };
}

function classifyRouteVia(route) {
  const rideLegs = route.legs.filter((l) => l.type === "ride");
  if (rideLegs.length === 1 && rideLegs[0].line?.id === "krl-A") {
    return { viaLabel: "Langsung · Basoetta", isFullRacket: false };
  }
  if (route._intraTransferHub) {
    const cStops = rideLegs
      .filter((l) => l.line.id === "krl-C")
      .flatMap((l) => l.stops || []);
    const hasMri = cStops.some((s) => s.id === KRL_C_MRI_ID || s.id === KRL_C_MTR_ID);
    const hasPse = cStops.some((s) => KRL_C_NORTH_IDS.has(s.id));
    const branch = hasMri ? " · via Manggarai" : hasPse ? " · via Pasar Senen" : "";
    return { viaLabel: `Transit ${route._intraTransferHub}${branch}`, isFullRacket: false };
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
  const dateRef = departInfo
    ? Number.isFinite(departInfo.y) && Number.isFinite(departInfo.m) && Number.isFinite(departInfo.d)
      ? departInfo
      : null
    : baseNow;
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
    let res = scheduleRideLeg(leg, cursor, dow, dateRef);
    if (Array.isArray(allLines) && leg.stops.length >= 2) {
      for (const altLine of allLines) {
        if (altLine.id === leg.line.id || altLine.mode !== leg.line.mode) continue;
        // Hindari mengganti KRL reguler dengan KA Bandara (krl-A) secara otomatis karena tarif berbeda.
        if (altLine.id === "krl-A" && leg.line.id !== "krl-A") continue;
        const altSet = new Set(altLine.stations || []);
        if (!leg.stops.every((s) => altSet.has(s.id))) continue;
        const altRes = scheduleRideLeg({ ...leg, line: altLine }, cursor, dow, dateRef);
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

    const nextDeps = res.nextDepartures || [];
    const boardPlatform = resolveLegPlatform(
      boardStationId,
      chosenLine,
      leg.stops,
      res.trainId,
      res.trainDest,
      lineById
    );
    const anchorOptions =
      nextDeps.length > 0
        ? [
            {
              departSec: res.departSec,
              departTime: formatDotTime(res.departSec),
              deltaMinutes: 0,
              trainId: res.trainId || "",
              trainDest: res.trainDest || "",
              via: res.trainVia || "",
              platform:
                chosenLine.id === "krl-C" && boardStationId === KRL_C_JNG_ID ? boardPlatform : "",
              crossBranch: false,
              isBase: true,
            },
            ...nextDeps,
          ].sort((a, b) => a.departSec - b.departSec)
        : [];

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
      trainVia: res.trainVia || "",
      platform: boardPlatform,
      isFullRacket: res.isFullRacket,
      stopTimes: res.stopTimes,
      nextDepartures: nextDeps,
      anchorOptions,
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

// Jadwalkan ulang rute mulai dari segmen tertentu (mis. saat kereta pertama penuh/terlewat)
// tanpa mengubah segmen sebelumnya. Mendukung kereta cabang seberang (mis. via Pasar Senen -> pindah sebelum JNG).
export function rescheduleRouteFromLeg(
  route,
  legIndex,
  departSec,
  departInfo = null,
  allLines = null,
  options = null
) {
  if (
    !route ||
    route.sameStation ||
    !Array.isArray(route.legs) ||
    !Number.isInteger(legIndex) ||
    legIndex < 0 ||
    legIndex >= route.legs.length ||
    !Number.isFinite(departSec)
  ) {
    return route;
  }

  const rawTargetLeg = route.legs[legIndex];
  const preservedAnchorOptions =
    Array.isArray(rawTargetLeg?.anchorOptions) && rawTargetLeg.anchorOptions.length > 0
      ? rawTargetLeg.anchorOptions
      : null;

  // Jika segmen ini sebelumnya dipecah sementara (mis. karena memilih KA via Pasar Senen / pindah tengah),
  // satukan kembali dengan segmen lanjutan di lin yang sama sebelum menjadwalkan pilihan kereta baru.
  const nextSameLeg = route.legs[legIndex + 1];
  const canUnmergeSplit = Boolean(
    rawTargetLeg?._isCustomSplit &&
      rawTargetLeg.type === "ride" &&
      nextSameLeg?.type === "ride" &&
      nextSameLeg.line?.id === rawTargetLeg.line?.id &&
      nextSameLeg.stops?.[0]?.id === rawTargetLeg.stops?.[rawTargetLeg.stops.length - 1]?.id
  );
  const targetLeg = canUnmergeSplit
    ? {
        ...rawTargetLeg,
        stops: [...rawTargetLeg.stops, ...nextSameLeg.stops.slice(1)],
        minutes: (rawTargetLeg.minutes || 10) + (nextSameLeg.minutes || 10),
        _isCustomSplit: false,
      }
    : rawTargetLeg;
  const tailAfterTarget = route.legs.slice(legIndex + (canUnmergeSplit ? 2 : 1));

  const splitStopId = options?.crossBranch
    ? KRL_C_JNG_ID
    : options?.shortTurnStopId || null;
  if (splitStopId && targetLeg?.type === "ride" && targetLeg.line?.mode === "krl") {
    const splitIdx = (targetLeg.stops || []).findIndex(
      (s, i) => i > 0 && i < targetLeg.stops.length - 1 && s.id === splitStopId
    );
    if (splitIdx > 0) {
      const dow = departInfo?.dow ?? nowWIB().dow;
      const lineById = Array.isArray(allLines)
        ? Object.fromEntries(allLines.map((l) => [l.id, l]))
        : null;
      const stopsA = targetLeg.stops.slice(0, splitIdx + 1);
      const stopsB = targetLeg.stops.slice(splitIdx);
      const matchA = matchGapekaSubLeg(
        targetLeg.line,
        stopsA,
        departSec,
        dow,
        options.trainId || null
      );
      if (matchA) {
        const legA = {
          ...targetLeg,
          stops: stopsA,
          minutes: Math.max(1, Math.round((matchA.arriveSec - matchA.departSec) / 60)),
          departSec: matchA.departSec,
          arriveSec: matchA.arriveSec,
          departTime: formatDotTime(matchA.departSec),
          arriveTime: formatDotTime(matchA.arriveSec),
          waitMinutes: Math.max(0, Math.round((matchA.departSec - (departInfo?.sec ?? matchA.departSec)) / 60)),
          trainId: matchA.trainId,
          trainDest: matchA.trainDest,
          trainVia: matchA.trainVia || "",
          platform: resolveLegPlatform(
            stopsA[0]?.id,
            targetLeg.line,
            stopsA,
            matchA.trainId,
            matchA.trainDest,
            lineById
          ),
          isFullRacket: matchA.isFullRacket,
          stopTimes: matchA.stopTimes,
          nextDepartures: matchA.nextDepartures || [],
          anchorOptions: preservedAnchorOptions || targetLeg.anchorOptions || [],
          _isCustomSplit: true,
          scheduleSource: matchA.scheduleSource,
        };
        const legB = {
          type: "ride",
          line: targetLeg.line,
          stops: stopsB,
          minutes: Math.max(1, (targetLeg.minutes || 15) - legA.minutes),
        };
        const tailScheduled = scheduleRoute(
          { ...route, legs: [legB, ...tailAfterTarget] },
          { ...(departInfo || {}), sec: legA.arriveSec + 180 },
          allLines
        );
        if (tailScheduled) {
          const mergedLegs = [...route.legs.slice(0, legIndex), legA, ...tailScheduled.legs];
          const firstRide = mergedLegs.find((l) => l.type === "ride");
          const finalDepartSec = firstRide?.departSec ?? legA.departSec;
          const finalArriveSec = tailScheduled.arriveSec;
          const baseSec = departInfo?.sec ?? finalDepartSec;
          return {
            ...route,
            legs: mergedLegs,
            transfers: Math.max(0, mergedLegs.filter((l) => l.type === "ride").length - 1),
            departSec: finalDepartSec,
            arriveSec: finalArriveSec,
            departTime: formatDotTime(finalDepartSec),
            arriveTime: formatDotTime(finalArriveSec),
            totalMinutes: Math.max(1, Math.round((finalArriveSec - finalDepartSec) / 60)),
            waitMinutes:
              legIndex === 0 ? Math.max(0, Math.round((finalDepartSec - baseSec) / 60)) : route.waitMinutes,
            nextDay: finalDepartSec >= 86400,
          };
        }
      }
    }
  }

  const lockedTargetLeg = options?.trainId
    ? { ...targetLeg, _preferredTrainId: options.trainId }
    : targetLeg;
  const tailScheduled = scheduleRoute(
    { ...route, legs: [lockedTargetLeg, ...tailAfterTarget] },
    { ...(departInfo || {}), sec: departSec },
    allLines
  );
  if (!tailScheduled) return route;
  const rescheduledHead = {
    ...tailScheduled.legs[0],
    _preferredTrainId: undefined,
    _isCustomSplit: false,
    ...(preservedAnchorOptions ? { anchorOptions: preservedAnchorOptions } : {}),
  };
  const mergedLegs = [
    ...route.legs.slice(0, legIndex),
    rescheduledHead,
    ...tailScheduled.legs.slice(1),
  ];
  const firstRide = mergedLegs.find((l) => l.type === "ride");
  const finalDepartSec = firstRide?.departSec ?? tailScheduled.departSec;
  const finalArriveSec = tailScheduled.arriveSec;
  const baseSec = departInfo?.sec ?? finalDepartSec;
  return {
    ...route,
    legs: mergedLegs,
    transfers: Math.max(0, mergedLegs.filter((l) => l.type === "ride").length - 1),
    departSec: finalDepartSec,
    arriveSec: finalArriveSec,
    departTime: formatDotTime(finalDepartSec),
    arriveTime: formatDotTime(finalArriveSec),
    totalMinutes: Math.max(1, Math.round((finalArriveSec - finalDepartSec) / 60)),
    waitMinutes:
      legIndex === 0 ? Math.max(0, Math.round((finalDepartSec - baseSec) / 60)) : route.waitMinutes,
    nextDay: finalDepartSec >= 86400,
  };
}

// Pecah segmen di stasiun antara (mis. turun & pindah di Kranji) lalu cari kereta lanjutan setelah turun;
// jika segmen berikutnya pada lin yang sama, titik pindah cukup digeser ke stasiun pilihan tanpa membuat 3 segmen.
export function splitRouteAtLegStop(route, legIndex, stopIndex, departInfo = null, allLines = null) {
  if (
    !route ||
    route.sameStation ||
    !Array.isArray(route.legs) ||
    !Number.isInteger(legIndex) ||
    legIndex < 0 ||
    legIndex >= route.legs.length
  ) {
    return route;
  }
  const leg = route.legs[legIndex];
  if (
    !leg ||
    leg.type !== "ride" ||
    !Array.isArray(leg.stops) ||
    !Number.isInteger(stopIndex) ||
    stopIndex <= 0 ||
    stopIndex >= leg.stops.length - 1
  ) {
    return route;
  }

  const stopsA = leg.stops.slice(0, stopIndex + 1);
  const stopTimesA = Array.isArray(leg.stopTimes) ? leg.stopTimes.slice(0, stopIndex + 1) : [];
  const legAEndSec =
    stopTimesA[stopTimesA.length - 1]?.sec ??
    (Number.isFinite(leg.departSec)
      ? leg.departSec + Math.round(((leg.minutes || 10) * 60 * stopIndex) / (leg.stops.length - 1))
      : departInfo?.sec ?? nowWIB().sec);
  const legA = {
    ...leg,
    stops: stopsA,
    stopTimes: stopTimesA,
    arriveSec: legAEndSec,
    arriveTime: formatDotTime(legAEndSec),
    minutes: Number.isFinite(leg.departSec)
      ? Math.max(1, Math.round((legAEndSec - leg.departSec) / 60))
      : Math.max(1, Math.round(((leg.minutes || 10) * stopIndex) / (leg.stops.length - 1))),
    _isCustomSplit: true,
  };

  const nextLeg = route.legs[legIndex + 1];
  const mergeWithNextSameLine = Boolean(
    nextLeg?.type === "ride" &&
      nextLeg.line?.id === leg.line?.id &&
      nextLeg.stops?.[0]?.id === leg.stops[leg.stops.length - 1]?.id
  );
  const stopsB = mergeWithNextSameLine
    ? [...leg.stops.slice(stopIndex), ...nextLeg.stops.slice(1)]
    : leg.stops.slice(stopIndex);
  const restLegs = route.legs.slice(legIndex + (mergeWithNextSameLine ? 2 : 1));
  const legB = {
    type: "ride",
    line: leg.line,
    stops: stopsB,
    minutes: Math.max(1, (leg.minutes || 10) - legA.minutes + (mergeWithNextSameLine ? nextLeg.minutes || 0 : 0)),
  };

  const transferStationId = stopsA[stopsA.length - 1]?.id;
  const bufMin = Math.max(3, Number(departInfo?.transferBuffers?.[transferStationId]) || 3);
  const tailScheduled = scheduleRoute(
    { ...route, legs: [legB, ...restLegs] },
    { ...(departInfo || {}), sec: legAEndSec + bufMin * 60 },
    allLines
  );
  if (!tailScheduled) return route;

  const mergedLegs = [...route.legs.slice(0, legIndex), legA, ...tailScheduled.legs];
  const firstRide = mergedLegs.find((l) => l.type === "ride");
  const finalDepartSec = firstRide?.departSec ?? legA.departSec;
  const finalArriveSec = tailScheduled.arriveSec;
  return {
    ...route,
    legs: mergedLegs,
    transfers: Math.max(0, mergedLegs.filter((l) => l.type === "ride").length - 1),
    departSec: finalDepartSec,
    arriveSec: finalArriveSec,
    departTime: formatDotTime(finalDepartSec),
    arriveTime: formatDotTime(finalArriveSec),
    totalMinutes: Math.max(1, Math.round((finalArriveSec - finalDepartSec) / 60)),
    nextDay: finalDepartSec >= 86400,
  };
}

// Cek apakah jam keberangkatan hari ini sudah lewat dari waktu sekarang (dengan jeda toleransi).
export function isDepartureMissed(departSec, nowSec, graceSec = 60) {
  if (!Number.isFinite(departSec) || !Number.isFinite(nowSec)) return false;
  if (departSec >= 86400) return false;
  return nowSec - departSec > graceSec;
}

const VALID_MID_TRANSFER_STOPS = {
  "krl-B": new Set(["manggarai", "depok", "citayam"]),
  "krl-R": new Set(["serpong", "parungpanjang", "tigaraksa"]),
};

// Stasiun antara yang masuk akal untuk turun & pindah kereta pada lin yang sama:
// - krl-C: hanya segmen bersama Jatinegara..Cikarang (dan Kampung Bandan), bukan BNI City/Sudirman/Matraman
// - krl-B / krl-R: hanya hub percabangan atau terminus short-turn
export function canSplitTransferAtStop(lineId, station) {
  if (!lineId || !station) return false;
  if (lineId === "krl-C") {
    const id = station.id;
    return Boolean(
      id &&
        !KRL_C_SOUTH_IDS.has(id) &&
        !KRL_C_NORTH_IDS.has(id)
    );
  }
  const allowed = VALID_MID_TRANSFER_STOPS[lineId];
  if (!allowed) return false;
  return allowed.has(normalize(station.name).replace(/\s+/g, ""));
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

  // P3: Opsi transit intra-koridor krl-C dua arah (timur -> barat via Bekasi/Jatinegara,
  // dan barat/selatan -> timur via Jatinegara/Bekasi untuk mencegat KA Cikarang dari Pasar Senen)
  // hanya bila tiba minimal 3 menit lebih awal dari rute langsung.
  const primarySchedEntry = rawScheduled.find((x) => x.isPrimary) || rawScheduled[0] || null;
  if (primarySchedEntry && !primarySchedEntry.sched.isLoopAlt) {
    const baseSched = primarySchedEntry.sched;
    const cLegIdx = baseSched.legs.findIndex((l) => l.type === "ride" && l.line?.id === "krl-C");
    const cLegRef = cLegIdx >= 0 ? baseSched.legs[cLegIdx] : null;
    const passesKpbInterior = Boolean(
      cLegRef?.stops?.some((s, i) => i > 0 && i < cLegRef.stops.length - 1 && s.id === KRL_C_KPB_ID)
    );
    const startsEast = Boolean(cLegRef && isKrlCEastStation(cLegRef.stops[0].id, graph.lineById));
    const endsEast = Boolean(
      cLegRef && isKrlCEastStation(cLegRef.stops[cLegRef.stops.length - 1].id, graph.lineById)
    );
    if (
      cLegRef &&
      !passesKpbInterior &&
      cLegRef.stops?.length >= 3 &&
      (startsEast || endsEast) &&
      cLegRef.stops.some((s) => KRL_C_SOUTH_IDS.has(s.id) || KRL_C_NORTH_IDS.has(s.id))
    ) {
      const hubOrder = startsEast ? [KRL_C_BKS_ID, KRL_C_JNG_ID] : [KRL_C_JNG_ID, KRL_C_BKS_ID];
      let bestSplit = null;
      for (const hubId of hubOrder) {
        const hubIdx = cLegRef.stops.findIndex(
          (s, i) => i > 0 && i < cLegRef.stops.length - 1 && s.id === hubId
        );
        if (hubIdx < 0) continue;
        const stopsA = cLegRef.stops.slice(0, hubIdx + 1);
        const stopsB = cLegRef.stops.slice(hubIdx);
        const legA = {
          type: "ride",
          line: cLegRef.line,
          stops: stopsA,
          minutes: Math.max(1, Math.round((cLegRef.minutes || 10) * (hubIdx / (cLegRef.stops.length - 1)))),
        };
        const legB = {
          type: "ride",
          line: cLegRef.line,
          stops: stopsB,
          minutes: Math.max(1, (cLegRef.minutes || 10) - legA.minutes),
        };
        const splitRoute = {
          ...primary,
          legs: [
            ...primary.legs.slice(0, cLegIdx),
            legA,
            legB,
            ...primary.legs.slice(cLegIdx + 1),
          ],
          transfers: (primary.transfers || 0) + 1,
          _intraTransferHub: cLegRef.stops[hubIdx].name,
        };
        const splitSched = scheduleRoute(splitRoute, departInfo, data.lines);
        if (!splitSched || !splitSched.hasRealSchedule || splitSched.nextDay) continue;
        const schedA = splitSched.legs[cLegIdx];
        const schedB = splitSched.legs[cLegIdx + 1];
        if (
          schedA?.scheduleSource !== "gapeka" ||
          schedB?.scheduleSource !== "gapeka" ||
          !schedA.trainId ||
          !schedB.trainId ||
          schedA.trainId === schedB.trainId
        ) {
          continue;
        }
        const hubWaitSec = schedB.departSec - schedA.arriveSec;
        if (hubWaitSec < 180 || hubWaitSec > 25 * 60) continue;
        if (splitSched.arriveSec > baseSched.arriveSec - 180) continue;
        if (splitSched.totalMinutes > baseSched.totalMinutes + 25) continue;
        splitSched.isLoopAlt = false;
        if (!bestSplit || splitSched.arriveSec < bestSplit.arriveSec) {
          bestSplit = splitSched;
        }
      }
      if (bestSplit) {
        rawScheduled.push({ sched: bestSplit, isPrimary: false });
      }
    }
  }

  const primarySched = rawScheduled.find((x) => x.isPrimary)?.sched || rawScheduled[0]?.sched || null;
  if (primarySched && !primarySched.isFullRacket) {
    for (const { sched } of rawScheduled) {
      if (sched !== primarySched && sched.isFullRacket && !sched._intraTransferHub) {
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

const WIB_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export function nowWIB(dateInput = Date.now()) {
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const p = Object.fromEntries(WIB_FMT.formatToParts(dt).map((x) => [x.type, x.value]));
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

function resolveStationPlatform(stationId, lineId, dest, viaKey = "", lineById = null) {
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
    let seq = stIds;
    if (lineId === "krl-C") {
      const jng = stIds.indexOf(KRL_C_JNG_ID);
      const kpb = stIds.indexOf(KRL_C_KPB_ID);
      const rawIdx = stIds.indexOf(stationId);
      if (jng >= 0 && kpb > jng && rawIdx >= 0 && (rawIdx >= kpb || rawIdx <= jng)) {
        // Lintasan selatan krl-C melingkar: KPB -> Angke..Matraman -> Jatinegara..Cikarang
        seq = [...stIds.slice(kpb), ...stIds.slice(0, jng + 1).reverse()];
      }
    }
    const curIdx = seq.indexOf(stationId);
    if (curIdx >= 0) {
      const idxOfName = (targetNorm) => {
        for (let i = 0; i < seq.length; i++) {
          const stObj = allStns.find((s) => s.id === seq[i]);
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
    const wknd = (dayOff) => isHolidayOrWeekend((now.dow + dayOff) % 7, now, dayOff);
    if (isHolidayDate(now, 0) && now.dow >= 1 && now.dow <= 5) {
      notes.add("Hari libur nasional — memakai pola jadwal akhir pekan.");
    }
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
        if (!(batalAkhirPekan && wknd(0))) {
          addLast(lineId, g.d, dep, r[1], viaKey);
          addAll(lineId, g.d, dep, r[1], null, viaKey);
          addNext(lineId, g.d, dep, r[1], null, viaKey);
        }
        if (dep < 4 * 3600) {
          if (!(batalAkhirPekan && wknd(1))) {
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
      const isWeekdayHoliday = isHolidayDate(now, 0) && now.dow >= 1 && now.dow <= 5;
      const weekend = isHolidayOrWeekend(now.dow, now, 0);
      const special = getSpecialScheduleEvent(lid, now, 0);
      if (special) {
        notes.add(special.note ? `${special.label}: ${special.note}` : special.label);
      } else if (isWeekdayHoliday) {
        notes.add("Hari libur nasional — memakai pola jadwal akhir pekan.");
      }

      const specialDeps = special?.deps?.[d] ?? special?.deps?.[String(d)];
      const specialWin = Array.isArray(special?.windows) ? special.windows : null;
      const addSynthSrc = () => {
        if (lid === "lrt-BK" || lid === "lrt-CB") srcs.add("lrt-jabodebek");
        else if (lid === "lrt-S") srcs.add("lrt-jakarta");
        else if (lid === "mrt-M") srcs.add("mrt");
        else if (lid.startsWith("kalayang-")) srcs.add("kalayang");
        else if (lid.startsWith("bsd-")) srcs.add("bsd");
        else anySynth = true;
      };

      if (Array.isArray(specialDeps) && specialDeps.length > 0) {
        addLast(lid, dir.to, specialDeps[specialDeps.length - 1] + off);
        for (const t0 of specialDeps) {
          addAll(lid, dir.to, t0 + off, null, d);
          addNext(lid, dir.to, t0 + off, null, d);
        }
        addSynthSrc();
        continue;
      }

      if (specialWin) {
        for (const [s, e, hw] of specialWin) {
          addLast(lid, dir.to, s + Math.floor((e - s) / hw) * hw + off);
          for (let t0 = s, k = 0; t0 <= e && k < 400; t0 += hw, k++) {
            const dep = t0 + off;
            addAll(lid, dir.to, dep, null, d);
            addNext(lid, dir.to, dep, null, d);
          }
        }
        addSynthSrc();
        continue;
      }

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
          addSynthSrc();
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
export function getDepartureTripStops(
  station,
  row,
  group,
  { stationById = {}, lineById = {}, includeContinuation = false } = {}
) {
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

        // Sambungkan kelanjutan Full Racket KRL Cikarang melewati Kampung Bandan menuju lintas
        // Pasar Senen/Jatinegara/Klender/Cikarang saat diminta (mis. Quick Onboard / Live Tracking).
        if (
          includeContinuation &&
          line?.id === "krl-C" &&
          continuation?.tid &&
          stops.length > 0 &&
          stops[stops.length - 1].station.id === KRL_C_KPB_ID
        ) {
          const contAllHits =
            idx?.[String(continuation.tid)] || idx?.[String(continuation.tid).toUpperCase()] || [];
          const contDestSt = matchStationOnLine(continuation.dest, line, stationById);
          const contDestKey = canonicalStationKey(continuation.dest);
          const contRawHits = contAllHits.filter((h) => {
            if (h.lineId && h.lineId !== "krl-C") return false;
            if (contDestKey && h.dest && canonicalStationKey(h.dest) !== contDestKey) return false;
            return true;
          });
          if (contRawHits.length > 0) {
            const kpbStop = stops[stops.length - 1];
            const kpbMin = Math.round(kpbStop.sec / 60) % 1440;
            const contNorm = contRawHits
              .map((h) => {
                let m = h.min;
                if (m < kpbMin - 360) m += 1440;
                return { sid: h.sid, min: m };
              })
              .sort((a, b) => a.min - b.min);
            const kpbContIdx = contNorm.findIndex((h) => h.sid === KRL_C_KPB_ID);
            const startContIdx = kpbContIdx >= 0 ? kpbContIdx + 1 : 0;
            const contStops = [];
            const contSeen = new Set(seen);
            contSeen.add(KRL_C_KPB_ID);
            for (let i = startContIdx; i < contNorm.length; i++) {
              const h = contNorm[i];
              if (contSeen.has(h.sid)) break;
              const st = stationById[h.sid];
              if (!st || !isStationOperational(st)) continue;
              if (lineStationSet && !lineStationSet.has(h.sid) && h.sid !== contDestSt?.id) continue;
              const prevStop = contStops.length > 0 ? contStops[contStops.length - 1] : kpbStop;
              let sec = h.min * 60;
              if (sec < prevStop.sec) sec += 86400;
              if (!isPlausibleHop(prevStop, st, sec)) continue;
              contSeen.add(h.sid);
              contStops.push({
                station: st,
                sec,
                time: clockOf(sec),
                exact: true,
                continuationStop: true,
                continuationTrainId: continuation.tid,
              });
              if (contDestSt && h.sid === contDestSt.id) break;
            }
            if (contDestSt && !contSeen.has(contDestSt.id) && contStops.length > 0) {
              const prev = contStops[contStops.length - 1];
              const arrSec = prev.sec + estimateHopSec(prev.station, contDestSt);
              contStops.push({
                station: contDestSt,
                sec: arrSec,
                time: clockOf(arrSec),
                exact: false,
                continuationStop: true,
                continuationTrainId: continuation.tid,
              });
            }
            if (contStops.length > 0) {
              stops.push(...contStops);
              continuation.stops = contStops;
            }
          }
        }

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

export function isAirportDestination(dest, lineId = "") {
  const text = String(dest || "");
  if (/soekarno[\s-]*hatta|soetta|bandara|\bcgk\b/i.test(text)) return true;
  return String(lineId || "").startsWith("kalayang-") && /terminal\s*[123]/i.test(text);
}

// Ambil maksimal `limit` stasiun perantara terdekat untuk petunjuk arah papan peron.
export function getBoardNextStopNames(
  station,
  group,
  { stationById = {}, lineById = {}, limit = 3 } = {}
) {
  if (!station || !group) return [];
  const pool = group.rows?.length ? group.rows : group.allRows || [];
  const primaryDest = group.dests?.[0] || group.dest;
  const sampleRow = pool.find((r) => !primaryDest || r.dest === primaryDest) || pool[0];
  if (!sampleRow) return [];
  const trip = getDepartureTripStops(station, sampleRow, group, { stationById, lineById });
  if (!trip || trip.stops.length < 3) return [];
  const destSet = new Set(
    [group.dest, ...(group.dests || []), sampleRow.dest].filter(Boolean).map(canonicalStationKey)
  );
  const out = [];
  for (const s of trip.stops.slice(1, -1)) {
    const name = s.station?.name;
    if (!name || destSet.has(canonicalStationKey(name))) continue;
    out.push(name);
    if (out.length >= limit) break;
  }
  return out;
}

// Kelompokkan arah papan stasiun berdasarkan nomor peron/jalur untuk kartu "Panduan peron".
export function getStationPlatformGuide(
  station,
  boardItems,
  { stationById = {}, lineById = {} } = {}
) {
  if (!station || !Array.isArray(boardItems) || boardItems.length === 0) return [];
  const byPlatform = new Map();
  for (const g of boardItems) {
    if (!g?.platform) continue;
    let bucket = byPlatform.get(g.platform);
    if (!bucket) {
      bucket = { platform: g.platform, entries: [] };
      byPlatform.set(g.platform, bucket);
    }
    const dedupKey = `${g.lineId}|${g.dest}|${g.viaGroup || ""}`;
    if (bucket.entries.some((e) => e.dedupKey === dedupKey)) continue;
    bucket.entries.push({
      key: g.key || dedupKey,
      dedupKey,
      lineId: g.lineId,
      mode: g.mode,
      lineName: g.lineName,
      dest: g.dest,
      viaGroup: g.viaGroup || "",
      nextStops: getBoardNextStopNames(station, g, { stationById, lineById, limit: 3 }),
      isAirport: isAirportDestination(g.dest, g.lineId),
    });
  }
  return [...byPlatform.values()];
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

function isLrtJabodebekPeak(departSec, dow, dateRef = null) {
  // Akhir pekan & hari libur nasional selalu off-peak (maks Rp 10.000)
  if (isHolidayOrWeekend(dow, dateRef, 0)) return false;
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

function estimateLegFare(leg, departInfo = null) {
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
    const refNow = nowWIB();
    const refSec = leg.departSec ?? departInfo?.sec ?? refNow.sec;
    const refDow = departInfo?.dow ?? refNow.dow;
    const refDate = departInfo
      ? Number.isFinite(departInfo.y) && Number.isFinite(departInfo.m) && Number.isFinite(departInfo.d)
        ? departInfo
        : null
      : refNow;
    const peak = isLrtJabodebekPeak(refSec, refDow, refDate);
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



