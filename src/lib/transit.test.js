import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  analyzeQuickOnboardMotion,
  applyScheduleDepartureClick,
  blendNextStopEtaWithSpeed,
  buildHubTransitPreview,
  buildNearbyDepartureRoute,
  buildPidsRouteStripWindow,
  buildQuickOnboardRoute,
  buildRideSimulationSteps,
  buildSearchIndex,
  buildSimulationTrack,
  canSplitTransferAtStop,
  computeBearingDeg,
  confirmTransitHandoff,
  createTrackingSession,
  detectQuickOnboardCorridor,
  estimateGpsSpeed,
  estimateRouteFare,
  estimateTrackingStopEtaSec,
  evaluateTrackingProgress,
  extractLegPath,
  extractRoutePolylines,
  FARE_INFO,
  filterTransitData,
  findNearbyRadarStations,
  findNearestStation,
  findOppositePlang,
  findQuickOnboardStation,
  findRoute,
  findRouteOptions,
  formatDistanceLabel,
  formatGpsSpeedLabel,
  formatQuickOnboardTimeStatus,
  formatRupiah,
  getActiveLegTrainCandidates,
  getBoardNextStopNames,
  getDepartureTripStops,
  getDisplayLineStations,
  getHubTransitGroups,
  getLineDirections,
  getLineDisplayName,
  getLineFareInfo,
  getLineVisual,
  getMapTopologyMeta,
  getNearbyStationDepartures,
  getNearestStationRadar,
  getOfficialCrossModePartners,
  getOneWaySegments,
  getQuickOnboardOptions,
  getRouteDayDepartures,
  getStationBoard,
  getStationCodes,
  getStationFareGroups,
  getStationLineCode,
  getStationPlatformGuide,
  getStationServiceInfo,
  getTrackingTripId,
  getTrackingStopStatus,
  getTransitHandoffDepartures,
  getUpcomingHubTransitOptions,
  groupQuickOnboardByCorridor,
  GPS_HUB_DEPART_HYSTERESIS_METERS,
  GPS_HUB_TRANSIT_RADIUS_METERS,
  GPS_LOW_ACCURACY_METERS,
  GPS_SEQUENTIAL_ARRIVE_RADIUS_METERS,
  GPS_SNAP_TOLERANCE_METERS,
  GPS_SOFT_SNAP_MAX_METERS,
  GPS_SPEED_MAX_KMH,
  GPS_SPEED_STOP_THRESHOLD_KMH,
  GPS_STALL_MAX_ACCURACY_METERS,
  GPS_STALL_MIN_DURATION_SEC,
  GPS_STATION_PASS_RADIUS_METERS,
  GPS_TRANSIT_AUTO_ADVANCE_METERS,
  GPS_TRANSIT_RADIUS_METERS,
  haversineMeters,
  HUB_TRANSIT_MAX_FUTURE_MINUTES,
  HUB_TRANSIT_PREVIEW_MAX_STOPS,
  isAirportDestination,
  isDepartureMissed,
  isSchedulePeriod,
  isStationOperational,
  loadLazyTransitMode,
  matchesSchedulePeriod,
  mergeLazyTransitData,
  MODE_META,
  MODE_ORDER,
  pickNearestTransitDeparture,
  reconcileTrackingTrainSwitch,
  rescheduleRouteFromLeg,
  resolveRelativeTripSec,
  resolveRouteBoardingAnchor,
  resolveScheduleFilterSec,
  resolveTrackableRoute,
  resolveTrackingStopWindow,
  resolveTransitLookupNow,
  requestCurrentPositionWithFallback,
  restoreTrackingSnapshot,
  resyncTrackingAfterResume,
  runSearch,
  sampleSimulationTrack,
  serializeTrackingSnapshot,
  snapPointToPolylines,
  softSnapGpsToRouteSegment,
  sortLines,
  splitPolylineAtPoint,
  splitRouteAtLegStop,
  TRACKING_SNAPSHOT_MAX_AGE_MS,
  updateTrackingDestination,
} from "./transit.js";

const masterData = JSON.parse(
  fs.readFileSync(new URL("../../data/transit.json", import.meta.url), "utf8")
);
const rawData = JSON.parse(
  fs
    .readFileSync(new URL("../../js/data.js", import.meta.url), "utf8")
    .replace(/^window\.TRANSIT_DATA=/, "")
    .replace(/;?\s*$/, "")
);
const data = filterTransitData(rawData);

const byName = (q) => data.stations.find((s) => s.name.toLowerCase().includes(q.toLowerCase()));
const lineById = Object.fromEntries(data.lines.map((l) => [l.id, l]));

test("findRoute finds direct MRT route with zero transfers", () => {
  const from = byName("Lebak Bulus");
  const to = byName("Bundaran HI");
  const route = findRoute(data, from.id, to.id);

  assert.ok(route);
  assert.equal(route.sameStation, false);
  assert.equal(route.transfers, 0);
  assert.equal(route.legs.length, 1);
  assert.equal(route.legs[0].type, "ride");
  assert.equal(route.legs[0].line.mode, "mrt");
  assert.equal(route.legs[0].stops[0].id, from.id);
  assert.equal(route.legs[0].stops.at(-1).id, to.id);
});

test("findRoute connects cross-mode stations via walking transfer", () => {
  const from = byName("Blok M");
  const to = byName("Manggarai");
  const route = findRoute(data, from.id, to.id);

  assert.ok(route);
  assert.equal(route.transfers, 1);
  assert.ok(route.legs.some((l) => l.type === "walk" && l.meters <= 550));
  assert.equal(route.legs.filter((l) => l.type === "ride").length, 2);
});

test("findRoute handles same station and unknown IDs safely", () => {
  const s = data.stations[0];
  const same = findRoute(data, s.id, s.id);
  assert.equal(same.sameStation, true);
  assert.equal(same.legs.length, 0);
  assert.equal(findRoute(data, "does-not-exist", s.id), null);
  assert.equal(findRoute(data, null, s.id), null);
});

test("search index filters stations vs lines and finds nearest station", () => {
  const idx = buildSearchIndex(data);
  const stations = runSearch(idx, "blok m", { type: "station" });
  assert.ok(stations.length > 0 && stations.every((s) => s.type === "station"));

  const commuter = runSearch(idx, "commuter", { type: "line" });
  assert.ok(commuter.length > 0 && commuter.every((it) => it.mode === "krl"));
  const krlAlias = runSearch(idx, "krl", { type: "line" });
  assert.ok(krlAlias.length > 0 && krlAlias.every((it) => it.mode === "krl"));

  const nearest = findNearestStation(data.stations, -6.195, 106.823);
  assert.ok(nearest && nearest.meters < 500);
});

test("filterTransitData includes 14 main TransJakarta corridors, 17 Lintas Koridor, 16 TransJabodetabek, and 10 Royaltrans routes, hides BSD Link, renames KRL to Commuter, separates LRT Jabodebek & Jakarta, includes Kalayang, and scrubs cross-mode refs", () => {
  assert.deepEqual(MODE_ORDER, [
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
  ]);
  assert.equal(MODE_META.krl.short, "Commuter");
  assert.equal(MODE_META.krl.label, "Commuter Line");
  assert.equal(MODE_META["lrt-jabodebek"].label, "LRT Jabodebek");
  assert.equal(MODE_META["lrt-jakarta"].label, "LRT Jakarta");
  assert.equal(MODE_META.kalayang.label, "Kalayang Bandara");
  assert.equal(MODE_META.bsd.label, "BSD Link");
  assert.equal(MODE_META.tj.label, "TransJakarta");
  assert.equal(MODE_META.tjb.label, "TransJabodetabek");
  assert.equal(MODE_META.royaltrans.label, "Royaltrans");

  const tjLines = data.lines.filter((l) => l.mode === "tj");
  assert.equal(tjLines.length, 14);
  const tjIds = new Set(tjLines.map((l) => l.id));
  for (let i = 1; i <= 14; i++) {
    assert.ok(tjIds.has(`tj-${i}`), `expected Koridor ${i} (tj-${i})`);
  }
  assert.equal(tjLines.some((l) => !/^tj-(?:[1-9]|1[0-4])$/.test(l.id)), false);
  assert.equal(data.stations.some((s) => s.mode === "tj"), true);

  assert.equal(data.lines.some((l) => l.mode === "bsd"), false);
  assert.equal(data.stations.some((s) => s.mode === "bsd"), false);
  for (const s of data.stations) {
    assert.equal((s.modes || []).includes("bsd"), false);
    assert.equal((s.lines || []).some((id) => id.startsWith("bsd-")), false);
    assert.equal(
      (s.lines || []).some((id) => id.startsWith("tj-") && !/^tj-(?:[1-9]|1[0-4])$/.test(id)),
      false
    );
  }

  const k1Vis = getLineVisual(lineById["tj-1"]);
  assert.equal(k1Vis.code, "1");
  assert.equal(k1Vis.shape, "circle");
  assert.equal(k1Vis.filled, true);
  assert.equal(k1Vis.varName, "--line-tj-1");
});

test("rail geometry excludes Bandung/Garut outliers and extractLegPath hugs real tracks", () => {
  for (const id of ["krl-B", "krl-C"]) {
    const line = lineById[id];
    assert.ok(line && line.paths.length > 0);
    for (const path of line.paths) {
      for (const [, lng] of path) {
        assert.ok(lng <= 107.3, `${id} has outlier lng ${lng}`);
      }
    }
  }

  const route = findRoute(data, byName("Lebak Bulus").id, byName("Bundaran HI").id);
  const leg = route.legs[0];
  const pts = extractLegPath(leg.line, leg.stops);
  assert.ok(pts.length > leg.stops.length * 4, `expected curved rail geometry, got ${pts.length} pts`);
  assert.ok(haversineMeters(leg.stops[0], { lat: pts[0][0], lng: pts[0][1] }) < 80);
  assert.ok(haversineMeters(leg.stops.at(-1), { lat: pts.at(-1)[0], lng: pts.at(-1)[1] }) < 80);

  // Cek juga rute Commuter (double-track loop) dan LRT
  const bogorRoute = findRoute(data, byName("Dukuh Atas").id, byName("Bogor").id);
  for (const rLeg of bogorRoute.legs.filter((l) => l.type === "ride")) {
    const rPts = extractLegPath(rLeg.line, rLeg.stops);
    assert.ok(rPts.length > rLeg.stops.length, `${rLeg.line.id} should follow rail path`);
  }
});

test("getStationBoard filters weekend-cancelled KA F and handles midnight rollover", () => {
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_TIMETABLES: {},
    TRANSIT_GAPEKA: {
      lintas: { B: { line: "krl-B", name: "Lin Bogor" } },
      stations: {
        st1: [
          {
            l: "B",
            d: "Bogor",
            r: [
              [23 * 60 + 50, "1001"],
              [23 * 60 + 55, "1150F"],
              [0 * 60 + 10, "1003"],
            ],
          },
        ],
      },
    },
    TRANSIT_RELASI: {
      "1150F": ["Jakk", 0, "Sabtu/Minggu/Libur Nasional Batal", 0],
    },
  };

  try {
    const st = { id: "st1", mode: "krl", name: "Test" };

    // Jumat 23:45 WIB -> ketiga kereta muncul termasuk 00:10 besok (rolling past midnight)
    const fri = getStationBoard(st, lineById, { sec: 23 * 3600 + 45 * 60, dow: 5, d: 4, m: 12, y: 2026 });
    assert.equal(fri.items.length, 1);
    assert.deepEqual(
      fri.items[0].rows.map((r) => [r.time, r.tid]),
      [
        ["23:50", "1001"],
        ["23:55", "1150F"],
        ["00:10", "1003"],
      ]
    );

    // Sabtu 23:45 WIB -> 1150F batal di akhir pekan
    const sat = getStationBoard(st, lineById, { sec: 23 * 3600 + 45 * 60, dow: 6, d: 5, m: 12, y: 2026 });
    assert.deepEqual(
      sat.items[0].rows.map((r) => r.tid),
      ["1001", "1003"]
    );
  } finally {
    globalThis.window = prevWindow;
  }
});

test("KRL official names, codes, and semantic line tokens match KAI Commuter standard", () => {
  const expected = [
    ["krl-B", "B", "Commuter Line Bogor", "--line-krl-b", "circle"],
    ["krl-C", "C", "Commuter Line Cikarang", "--line-krl-c", "circle"],
    ["krl-R", "R", "Commuter Line Rangkasbitung", "--line-krl-r", "circle"],
    ["krl-T", "T", "Commuter Line Tangerang", "--line-krl-t", "circle"],
    ["krl-TP", "TP", "Commuter Line Tanjung Priok", "--line-krl-tp", "circle"],
    ["krl-A", "A", "Commuter Line Basoetta", "--line-krl-a", "circle"],
    ["krl-LJ", "LJ", "Commuter Line Jatiluhur", "--line-krl-lj", "square"],
    ["krl-LW", "LW", "Commuter Line Walahar", "--line-krl-lw", "square"],
  ];
  for (const [id, code, name, varName, shape] of expected) {
    const line = lineById[id];
    assert.ok(line, `line ${id} should exist`);
    const vis = getLineVisual(line, "krl");
    assert.equal(vis.code, code);
    assert.equal(vis.varName, varName);
    assert.equal(vis.shape, shape);
    assert.equal(getLineDisplayName(line), name);
  }

  // Commuter Line Jatiluhur (LJ) via Gapeka alias maupun ID resmi
  const lj = getLineVisual("jatiluhur", "krl");
  assert.equal(lj.code, "LJ");
  assert.equal(lj.name, "Commuter Line Jatiluhur");
  assert.equal(lj.varName, "--line-krl-lj");
  assert.equal(lj.shape, "square");
});

test("Plered removed; Walahar (10 stasiun) and Jatiluhur (8 stasiun) match Gapeka 2026 PDF", () => {
  assert.equal(data.stations.some((s) => s.id === "1227377761" || s.name === "Plered"), false);
  assert.equal(lineById["krl-B"].stations.includes("1227377761"), false);
  assert.equal(lineById["krl-C"].stations.includes("1227377761"), false);

  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const lwNames = lineById["krl-LW"].stations.map((id) => stById[id]?.name);
  const ljNames = lineById["krl-LJ"].stations.map((id) => stById[id]?.name);
  assert.deepEqual(lwNames, [
    "Cikarang",
    "Lemahabang",
    "Kedunggedeh",
    "Karawang",
    "Klari",
    "Kosambi",
    "Dawuan",
    "Cikampek",
    "Cibungur",
    "Purwakarta",
  ]);
  assert.deepEqual(ljNames, lwNames.slice(0, 8));

  const idx = buildSearchIndex(data);
  const jatiHits = runSearch(idx, "line jati", { type: "line" });
  assert.ok(jatiHits.some((x) => x.id === "krl-LJ"));

  const schedTxt = fs.readFileSync(new URL("../../js/schedules.js", import.meta.url), "utf8");
  const sched = JSON.parse(schedTxt.slice(schedTxt.indexOf("{"), schedTxt.lastIndexOf("}") + 1));
  assert.ok(sched["krl-LJ"] && sched["krl-LW"] && sched["krl-LM"]);
  assert.equal(sched["krl-LM"].groups[0].dirs[0].times.length, 7);
  assert.equal(sched["krl-LM"].groups[0].dirs[1].times.length, 7);
  assert.equal(sched["krl-LW"].groups[0].dirs[0].times.length, 5);
  assert.equal(sched["krl-LJ"].groups[0].dirs[0].times.length, 2);

  const gapekaTxt = fs.readFileSync(new URL("../../js/gapeka.js", import.meta.url), "utf8");
  const gapeka = JSON.parse(gapekaTxt.slice(gapekaTxt.indexOf("{"), gapekaTxt.lastIndexOf("}") + 1));
  assert.equal(gapeka.lintas.jatiluhur.line, "krl-LJ");
  assert.equal(gapeka.stations["1227377761"], undefined);
  for (const id of ["g26-dwn", "7835804886", "g26-cbr", "g26-pwk"]) {
    assert.ok(gapeka.stations[id]?.length > 0, `expected Gapeka board for ${id}`);
  }
});

test("findRoute closes Cikarang loop (Jatinegara -> Matraman -> Tanah Abang) and Nambo branch (Citayam -> Cibinong)", () => {
  const jngToThb = findRoute(data, "4797813240", byName("Tanah Abang").id);
  assert.ok(jngToThb);
  assert.equal(jngToThb.transfers, 0);
  assert.equal(jngToThb.legs.length, 1);
  assert.deepEqual(
    jngToThb.legs[0].stops.map((s) => s.name),
    ["Jatinegara", "Matraman", "Manggarai", "Sudirman", "BNI City", "Tanah Abang"]
  );
  const trackPts = extractLegPath(jngToThb.legs[0].line, jngToThb.legs[0].stops);
  assert.ok(trackPts.length > 20, `expected real curved rail track, got ${trackPts.length} pts`);

  const ctaToNmo = findRoute(data, "318841469", "1228345071");
  assert.ok(ctaToNmo);
  assert.equal(ctaToNmo.transfers, 0);
  assert.deepEqual(
    ctaToNmo.legs[0].stops.map((s) => s.name),
    ["Citayam", "Pondok Rajeg", "Cibinong", "Nambo"]
  );
});

test("official station numbering resolves multi-line hubs, branches, MRT/LRT, and code search", () => {
  const cikarang = byName("Cikarang");
  assert.deepEqual(
    getStationCodes(cikarang).map((c) => c.code),
    ["C26", "LW01", "LJ01"]
  );
  assert.equal(getStationLineCode(cikarang, "krl-C")?.prefix, "C");
  assert.equal(getStationLineCode(cikarang, "krl-C")?.number, "26");
  assert.equal(getStationLineCode(cikarang, "krl-LW")?.visual.shape, "square");
  assert.equal(getStationLineCode(cikarang, "krl-LJ")?.visual.shape, "square");

  const manggarai = byName("Manggarai");
  assert.deepEqual(
    getStationCodes(manggarai).map((c) => c.code),
    ["B09", "C13", "A01"]
  );

  const duri = byName("Duri");
  assert.deepEqual(
    getStationCodes(duri).map((c) => c.code),
    ["C09", "T01", "A03"]
  );

  const nambo = byName("Nambo");
  assert.deepEqual(
    getStationCodes(nambo).map((c) => c.code),
    ["b26"]
  );

  const lebakBulus = byName("Lebak Bulus");
  const bundaranHi = byName("Bundaran HI");
  assert.equal(getStationLineCode(lebakBulus, "mrt-M")?.code, "M01");
  assert.equal(getStationLineCode(bundaranHi, "mrt-M")?.code, "M13");
  assert.equal(getStationLineCode(lebakBulus, "mrt-M")?.visual.shape, "circle");
  assert.equal(getStationLineCode(lebakBulus, "mrt-M")?.visual.varName, "--chart-1");

  // Hanya MRT Lin Utara-Selatan (mrt-M) yang beroperasi; Lin Timur-Barat (mrt-TB) disembunyikan
  assert.deepEqual(
    data.lines.filter((l) => l.mode === "mrt").map((l) => l.id),
    ["mrt-M"]
  );
  assert.equal(
    data.stations.some((s) => s.mode === "mrt" && s.name.includes("Tanjung Duren")),
    false
  );
  assert.equal(
    data.stations.filter(
      (s) => s.mode !== "bsd" && s.mode !== "tjb" && s.mode !== "royaltrans" && getStationCodes(s).length === 0
    ).length,
    0
  );

  // Penomoran resmi halte TransJakarta sesuai Wikipedia & Peta Integrasi FDTJ 2026
  const bundaranHiTj = data.stations.find((s) => s.mode === "tj" && s.name === "Bundaran HI ASTRA");
  assert.deepEqual(
    getStationCodes(bundaranHiTj).map((c) => c.code),
    ["1-11"]
  );
  const monasTj = data.stations.find((s) => s.mode === "tj" && s.name === "Monumen Nasional");
  assert.deepEqual(
    getStationCodes(monasTj).map((c) => c.code),
    ["1-14", "2-21"]
  );
  const cawangSentralTj = data.stations.find((s) => s.mode === "tj" && s.name === "Cawang Sentral");
  assert.deepEqual(
    getStationCodes(cawangSentralTj).map((c) => c.code),
    ["7-9", "9-3", "10-20"]
  );

  // Stasiun rel dan halte BRT TransJakarta tidak boleh menyatu di 1 simpul (mis. Taman Kota KRL vs BRT Koridor 3)
  assert.equal(
    data.stations.some((s) => s.mode !== "tj" && (s.lines || []).some((id) => id.startsWith("tj-"))),
    false
  );
  const tkKrl = data.stations.find((s) => s.mode === "krl" && s.name === "Taman Kota");
  const tkTj = data.stations.find((s) => s.mode === "tj" && s.name === "Taman Kota");
  assert.ok(tkKrl && tkTj);
  assert.deepEqual(getStationCodes(tkKrl).map((c) => c.code), ["T04"]);
  assert.deepEqual(getStationCodes(tkTj).map((c) => c.code), ["3-8"]);
  assert.ok(Math.abs(tkKrl.lat - tkTj.lat) > 0.001, "Halte BRT Taman Kota must sit on Jl. Daan Mogot separate from KRL");

  // Koreksi koordinat stasiun KRL sesuai posisi fisik OSM (Juanda, Kebayoran, Taman Kota, Pondok Rajeg, Cikoya)
  const juandaKrl = data.stations.find((s) => s.mode === "krl" && s.name === "Juanda");
  const juandaTj = data.stations.find((s) => s.mode === "tj" && s.name === "Juanda");
  assert.ok(juandaKrl && juandaTj);
  assert.ok(juandaKrl.lat > juandaTj.lat + 0.001, "Stasiun KRL Juanda must sit ~150m north of Halte TJ Juanda");
  assert.ok(Math.abs(data.stations.find((s) => s.id === "g26-cky").lng - 106.411655) < 0.0005);
  assert.ok(Math.abs(data.stations.find((s) => s.id === "g26-pdr").lng - 106.824296) < 0.0005);

  // Seluruh 14 koridor TransJakarta: halte lengkap (mode === "tj"), urutan menaik 1->N, dan daftar tampilan bebas duplikat nomor
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const expectedNumsByLine = {
    "tj-1": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22],
    "tj-2": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24],
    "tj-3": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    "tj-4": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
    "tj-5": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
    "tj-6": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    "tj-7": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    "tj-8": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 25, 26],
    "tj-9": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26],
    "tj-10": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22],
    "tj-11": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
    "tj-12": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25],
    "tj-13": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    "tj-14": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  };

  for (const [lid, expectedNums] of Object.entries(expectedNumsByLine)) {
    const line = lineById[lid];
    assert.ok(line, `missing ${lid}`);
    // Semua simpul pada line.stations koridor TJ harus murni mode === "tj"
    assert.ok(
      line.stations.every((sid) => stById[sid]?.mode === "tj"),
      `${lid} must only reference mode === "tj" halte nodes`
    );
    const displayStops = getDisplayLineStations(line, stById);
    const nums = displayStops
      .map((s) => getStationLineCode(s, lid)?.number)
      .filter(Boolean)
      .map(Number);
    assert.deepEqual(nums, expectedNums, `${lid} numbered stops mismatch`);
  }

  // Verifikasi khusus: 1-2 = ASEAN (bukan duplikat Kejaksaan Agung), urutan geografis Petojo/Monas di tj-3 & Pecenongan di tj-8
  const k1Display = getDisplayLineStations(lineById["tj-1"], stById);
  assert.equal(k1Display[1].name, "ASEAN");
  const k3Display = getDisplayLineStations(lineById["tj-3"], stById).map((s) => s.name);
  assert.equal(k3Display.indexOf("Taman Kota"), 7);
  assert.deepEqual(k3Display.slice(-3), ["Roxy", "Petojo", "Monumen Nasional"]);
  const k8Display = getDisplayLineStations(lineById["tj-8"], stById).map((s) => s.name);
  assert.deepEqual(k8Display.slice(-4), ["Petojo", "Pecenongan", "Juanda", "Pasar Baru"]);
  // Simpul arah kedua tetap ada di data.stations untuk peta/routing (tidak dihapus)
  assert.ok(data.stations.some((s) => s.mode === "tj" && /Arah Timur/.test(s.name)));

  // Radar Terdekat mencakup halte BRT TJ pada mode "all" maupun "tj"
  const radarNearTj = findNearbyRadarStations(data.stations, bundaranHiTj.lat, bundaranHiTj.lng);
  assert.ok(radarNearTj && radarNearTj.stations.some((x) => x.station.mode === "tj"));
  const radarTjOnly = findNearbyRadarStations(data.stations, bundaranHiTj.lat, bundaranHiTj.lng, { mode: "tj" });
  assert.ok(radarTjOnly && radarTjOnly.primary.station.mode === "tj");

  const lrtDukuhAtas = data.stations.find(
    (s) => s.mode === "lrt-jabodebek" && s.name.includes("Dukuh Atas")
  );
  assert.deepEqual(
    getStationCodes(lrtDukuhAtas).map((c) => c.code),
    ["BK01", "CB01"]
  );
  assert.equal(getLineVisual(lineById["lrt-BK"]).varName, "--line-lrt-bk");
  assert.equal(getLineVisual(lineById["lrt-BK"]).colorName, "Hijau");
  assert.equal(getLineVisual(lineById["lrt-BK"]).shape, "circle");
  assert.equal(getLineVisual(lineById["lrt-CB"]).varName, "--line-lrt-cb");
  assert.equal(getLineVisual(lineById["lrt-CB"]).colorName, "Biru");
  assert.equal(getLineVisual(lineById["lrt-S"]).varName, "--line-lrt-s");
  assert.equal(getLineVisual(lineById["lrt-S"]).colorName, "Oranye");
  assert.equal(lineById["lrt-BK"].mode, "lrt-jabodebek");
  assert.equal(lineById["lrt-CB"].mode, "lrt-jabodebek");
  assert.equal(lineById["lrt-S"].mode, "lrt-jakarta");

  const velodrome = data.stations.find((s) => s.mode === "lrt-jakarta" && s.name === "Velodrome");
  assert.deepEqual(
    getStationCodes(velodrome).map((c) => c.code),
    ["S06"]
  );

  const idx = buildSearchIndex(data);
  assert.equal(runSearch(idx, "C26", { type: "station" })[0]?.name, "Cikarang");
  assert.equal(runSearch(idx, "B09", { type: "station" })[0]?.name, "Manggarai");
  assert.equal(runSearch(idx, "M06", { type: "station" })[0]?.name, "Blok M BCA");
  assert.equal(runSearch(idx, "LW01", { type: "station" })[0]?.name, "Cikarang");
  assert.equal(runSearch(idx, "BK14", { type: "station" })[0]?.name, "Jatimulya");
  assert.equal(runSearch(idx, "CB12", { type: "station" })[0]?.name, "Harjamukti");
  assert.equal(runSearch(idx, "S06", { type: "station" })[0]?.name, "Velodrome");
});

test("LRT Jabodebek and LRT Jakarta official schedules and per-station departure boards match operator sources", () => {
  const schedTxt = fs.readFileSync(new URL("../../js/schedules.js", import.meta.url), "utf8");
  const sched = JSON.parse(schedTxt.slice(schedTxt.indexOf("{"), schedTxt.lastIndexOf("}") + 1));
  const ttTxt = fs.readFileSync(new URL("../../js/timetables.js", import.meta.url), "utf8");
  const tt = JSON.parse(ttTxt.slice(ttTxt.indexOf("{"), ttTxt.lastIndexOf("}") + 1));

  assert.equal(sched["lrt-BK"].srcUrl, "https://lrtjabodebek.kai.id/jadwal-keberangkatan");
  assert.equal(sched["lrt-CB"].srcUrl, "https://lrtjabodebek.kai.id/jadwal-keberangkatan");
  assert.equal(sched["lrt-S"].srcUrl, "https://www.lrtjakarta.co.id/schedule");
  assert.equal(sched["lrt-BK"].groups.length, 2); // weekday + weekend
  assert.equal(sched["lrt-CB"].groups.length, 2);
  assert.equal(sched["lrt-S"].groups[0].dirs[0].first, "05:30");
  assert.equal(sched["lrt-S"].groups[0].dirs[0].last, "22:30");
  assert.equal(sched["lrt-S"].groups[0].dirs[1].first, "05:31");
  assert.equal(sched["lrt-S"].groups[0].dirs[1].last, "22:43");

  const prevWindow = globalThis.window;
  globalThis.window = { TRANSIT_TIMETABLES: tt, TRANSIT_SCHEDULES: sched };
  try {
    // Jatimulya (BK14): hari biasa 05:10 -> hanya Arah Dukuh Atas BNI (05:12, 05:20, 05:29)
    const jatimulya = data.stations.find((s) => s.mode === "lrt-jabodebek" && s.name === "Jatimulya");
    const jmWd = getStationBoard(jatimulya, lineById, { sec: 5 * 3600 + 10 * 60, dow: 2, d: 1, m: 12, y: 2026 });
    assert.equal(jmWd.items.length, 1);
    assert.equal(jmWd.items[0].dest, "Dukuh Atas BNI");
    assert.deepEqual(
      jmWd.items[0].rows.map((r) => r.time),
      ["05:12", "05:20", "05:29"]
    );
    assert.match(jmWd.srcText, /lrtjabodebek\.kai\.id/);

    // Jatimulya (BK14): hari Minggu 05:20 -> jadwal akhir pekan (05:25, 05:44, 06:03)
    const jmWe = getStationBoard(jatimulya, lineById, { sec: 5 * 3600 + 20 * 60, dow: 0, d: 6, m: 12, y: 2026 });
    assert.deepEqual(
      jmWe.items[0].rows.map((r) => r.time),
      ["05:25", "05:44", "06:03"]
    );

    // Dukuh Atas LRT (BK01/CB01): hari biasa 06:00 -> Arah Jati Mulya (06:05) & Arah Harjamukti (06:09)
    const daLrt = data.stations.find((s) => s.mode === "lrt-jabodebek" && s.name.includes("Dukuh Atas"));
    const daWd = getStationBoard(daLrt, lineById, { sec: 6 * 3600, dow: 2, d: 1, m: 12, y: 2026 });
    assert.equal(daWd.items.length, 2);
    assert.equal(daWd.items[0].dest, "Jati Mulya");
    assert.equal(daWd.items[0].rows[0].time, "06:05");
    assert.equal(daWd.items[1].dest, "Harjamukti");
    assert.equal(daWd.items[1].rows[0].time, "06:09");

    // Velodrome (S06): 05:40 -> Arah Manggarai (05:44) & Arah Kelapa Gading (05:46)
    const vel = data.stations.find((s) => s.mode === "lrt-jakarta" && s.name === "Velodrome");
    const velBoard = getStationBoard(vel, lineById, { sec: 5 * 3600 + 40 * 60, dow: 2, d: 1, m: 12, y: 2026 });
    assert.equal(velBoard.items.length, 2);
    assert.equal(velBoard.items[0].dest, "Manggarai");
    assert.equal(velBoard.items[0].rows[0].time, "05:44");
    assert.equal(velBoard.items[1].dest, "Kelapa Gading");
    assert.equal(velBoard.items[1].rows[0].time, "05:46");
    assert.match(velBoard.srcText, /lrtjakarta\.co\.id/);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("Stasiun Rangkasbitung present on krl-R and krl-LM with R22/LM01 codes, route, and Gapeka board", () => {
  const rk = byName("Rangkasbitung");
  assert.ok(rk, "Stasiun Rangkasbitung should exist");
  assert.equal(lineById["krl-R"].stations[0], rk.id);
  assert.equal(lineById["krl-LM"].stations[0], rk.id);
  assert.deepEqual(
    getStationCodes(rk).map((c) => c.code),
    ["R22", "LM01"]
  );

  const route = findRoute(data, rk.id, byName("Tanah Abang").id);
  assert.ok(route && route.transfers === 0 && route.legs.length === 1);
  assert.equal(route.legs[0].stops[0].name, "Rangkasbitung");
  assert.equal(route.legs[0].stops.at(-1).name, "Tanah Abang");

  const gapekaTxt = fs.readFileSync(new URL("../../js/gapeka.js", import.meta.url), "utf8");
  const gapeka = JSON.parse(gapekaTxt.slice(gapekaTxt.indexOf("{"), gapekaTxt.lastIndexOf("}") + 1));
  const rkGroups = gapeka.stations[rk.id];
  assert.ok(Array.isArray(rkGroups) && rkGroups.length === 4);
  assert.equal(
    rkGroups.reduce((n, g) => n + g.r.length, 0),
    64
  );

  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const lmStops = lineById["krl-LM"].stations.map((id) => stById[id]);
  assert.deepEqual(
    lmStops.map((s) => s.name),
    [
      "Rangkasbitung",
      "Jambu Baru",
      "Catang",
      "Cikeusal",
      "Walantaka",
      "Serang",
      "Karangantu",
      "Tonjong Baru",
      "Cilegon",
      "Krenceng",
      "Merak",
    ]
  );
  assert.deepEqual(
    lmStops.map((s) => getStationLineCode(s, "krl-LM")?.code),
    ["LM01", "LM02", "LM03", "LM04", "LM05", "LM06", "LM07", "LM08", "LM09", "LM10", "LM11"]
  );
  for (const s of lmStops) {
    assert.ok(gapeka.stations[s.id]?.length > 0, `expected Gapeka board for ${s.name}`);
  }

  const thbToMer = findRoute(data, byName("Tanah Abang").id, byName("Merak").id);
  assert.ok(thbToMer && thbToMer.transfers === 1);
  const merakLeg = thbToMer.legs.find((l) => l.type === "ride" && l.line.id === "krl-LM");
  assert.ok(merakLeg && merakLeg.stops.length === 11);
  assert.ok(extractLegPath(merakLeg.line, merakLeg.stops).length > 100);
});

test("findRouteOptions offers Full Racket Kampung Bandan loop when starting from Pasar Senen", () => {
  const opts = findRouteOptions(data, byName("Pasar Senen").id, byName("Karawang").id, { sec: 8 * 3600, dow: 1 });
  const loop = opts.find((o) => o.viaLabel === "via Kampung Bandan (Full Racket)");
  assert.ok(loop, `expected Kampung Bandan loop option, got ${opts.map((o) => o.viaLabel).join(", ")}`);
  assert.equal(loop.isLoopAlt, true);
  assert.ok(opts.every((o) => !o.isLoopAlt || o.speedTag === null), "loop options must not get speed tags");
  const cLeg = loop.legs.find((l) => l.type === "ride" && l.line.id === "krl-C");
  const names = cLeg.stops.map((s) => s.name);
  assert.equal(names[0], "Pasar Senen");
  for (const n of ["Rajawali", "Kampung Bandan", "Tanah Abang", "Manggarai", "Jatinegara"]) {
    assert.ok(names.includes(n), `expected loop via ${n}`);
  }
});

test("findRouteOptions returns Manggarai + Full Racket Kampung Bandan options with real per-stop times", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    const opts = findRouteOptions(data, byName("Tanah Abang").id, byName("Cikarang").id, {
      sec: 5 * 3600 + 30 * 60,
      dow: 2,
    });
    const mri = opts.find((o) => o.viaLabel === "via Manggarai");
    const kpb = opts.find((o) => o.viaLabel === "via Kampung Bandan (Full Racket)");
    const split = opts.find((o) => o.viaLabel === "Transit Jatinegara · via Manggarai");
    assert.ok(mri && kpb && split, `expected Manggarai, Full Racket, and Transit Jatinegara options, got ${opts.map((o) => o.viaLabel).join(", ")}`);
    assert.equal(mri.isLoopAlt, false);
    assert.equal(mri.departTime, "05.46");
    assert.equal(mri.legs[0].trainId, "5026");
    assert.equal(mri.legs[0].stopTimes.length, mri.legs[0].stops.length);

    assert.equal(kpb.speedTag, null);
    assert.equal(kpb.isLoopAlt, true);
    assert.equal(kpb.isFullRacket, true);
    assert.equal(kpb.departTime, "06.01");
    assert.equal(kpb.legs[0].trainId, "5509 → 5510");
    assert.equal(kpb.legs[0].stopTimes.length, kpb.legs[0].stops.length);
    assert.ok(split.arriveSec <= mri.arriveSec - 180);
    for (const opt of opts) {
      const st = opt.legs[0].stopTimes;
      for (let i = 1; i < st.length; i++) {
        assert.ok(st[i].sec > st[i - 1].sec, `non-monotonic stop time at ${i} on ${opt.viaLabel}`);
      }
    }

    // Pada 04:55: Full Racket tetap ditandai isLoopAlt, via Manggarai tersedia, dan transit Jatinegara lebih awal
    const earlyOpts = findRouteOptions(data, byName("Tanah Abang").id, byName("Cikarang").id, {
      sec: 4 * 3600 + 55 * 60,
      dow: 2,
    });
    const earlyKpb = earlyOpts.find((o) => o.viaLabel === "via Kampung Bandan (Full Racket)");
    const earlyMri = earlyOpts.find((o) => o.viaLabel === "via Manggarai");
    assert.ok(earlyKpb && earlyMri);
    assert.ok(earlyKpb.arriveSec < earlyMri.arriveSec);
    assert.equal(earlyKpb.speedTag, null);
    assert.equal(earlyKpb.isLoopAlt, true);

    // Cisauk -> Karawang @ 05:00: koridor bersama Cikarang-Karawang memilih Walahar (08.05->08.41), bukan menunggu Jatiluhur 15.34
    const cskToKw = findRouteOptions(data, byName("Cisauk").id, byName("Karawang").id, {
      sec: 5 * 3600,
      dow: 2,
    });
    assert.ok(cskToKw.length >= 1);
    const bestKw = cskToKw[0];
    const lastRide = bestKw.legs.filter((l) => l.type === "ride").at(-1);
    assert.equal(lastRide.line.id, "krl-LW");
    assert.ok(bestKw.arriveSec < 10 * 3600, `expected morning arrival, got ${bestKw.arriveTime}`);

    // LRT Jabodebek per-stop real timetable
    const jm = data.stations.find((s) => s.mode === "lrt-jabodebek" && s.name === "Jatimulya");
    const da = data.stations.find((s) => s.mode === "lrt-jabodebek" && s.name.includes("Dukuh Atas"));
    const lrtOpts = findRouteOptions(data, jm.id, da.id, { sec: 6 * 3600, dow: 2 });
    assert.equal(lrtOpts.length, 1);
    assert.equal(lrtOpts[0].departTime, "06.02");
    assert.equal(lrtOpts[0].legs[0].stopTimes.length, lrtOpts[0].legs[0].stops.length);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("getRouteDayDepartures lists practical same-day departures for advance planning (Walahar + Jatiluhur)", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    // Cikarang -> Karawang: semua 7 jadwal lokal harian (5 Walahar + 2 Jatiluhur)
    const ckrKw = findRouteOptions(data, byName("Cikarang").id, byName("Karawang").id, {
      sec: 4 * 3600,
      dow: 2,
    })[0];
    const ckrSlots = getRouteDayDepartures(data, ckrKw, 2, { afterSec: 0, limit: 8 });
    assert.deepEqual(
      ckrSlots.map((s) => s.departTime),
      ["06.14", "08.05", "11.03", "13.25", "15.34", "18.50", "21.05"]
    );
    assert.equal(ckrSlots[1].legs[0].line.id, "krl-LW"); // 08.05 Walahar
    assert.equal(ckrSlots[4].legs[0].line.id, "krl-LJ"); // 15.34 Jatiluhur

    // Cisauk -> Karawang (hari kerja): 6 jadwal satu hari yang mengejar 08.05, 11.03, 13.25, 15.34, 18.50, 21.05 tanpa menginap
    const cskKw = findRouteOptions(data, byName("Cisauk").id, byName("Karawang").id, {
      sec: 4 * 3600,
      dow: 2,
    })[0];
    const cskSlots = getRouteDayDepartures(data, cskKw, 2, { afterSec: 4 * 3600, limit: 8 });
    assert.equal(cskSlots.length, 6);
    assert.ok(cskSlots.every((s) => s.arriveSec < 86400), "no overnight dead-wait slots");
    assert.deepEqual(
      cskSlots.map((s) => s.legs.filter((l) => l.type === "ride").at(-1).departTime),
      ["08.05", "11.03", "13.25", "15.34", "18.50", "21.05"]
    );

    // Memilih salah satu slot (mis. mengejar Jatiluhur 15.34) menghasilkan jadwal yang cocok persis
    const picked = cskSlots[3];
    const reOpts = findRouteOptions(data, byName("Cisauk").id, byName("Karawang").id, {
      sec: picked.departSec,
      dow: 2,
    });
    const matched = reOpts.find((o) => o.viaLabel === picked.viaLabel) || reOpts[0];
    assert.equal(matched.departSec, picked.departSec);
    assert.equal(matched.arriveSec, picked.arriveSec);

    // Akhir pekan (dow: 6) tetap berjalan bersih
    const cskWe = getRouteDayDepartures(data, cskKw, 6, { afterSec: 4 * 3600, limit: 8 });
    assert.ok(cskWe.length >= 5);

    // Cisauk -> Karawang (2 transit: Tanah Abang + Cikarang) dengan jeda berbeda tiap stasiun (15 mnt & 60 mnt)
    const tanahAbangId = byName("Tanah Abang").id;
    const cikarangId = byName("Cikarang").id;
    const multiBuffers = { [tanahAbangId]: 15, [cikarangId]: 60 };
    const cskBuf = findRouteOptions(data, byName("Cisauk").id, byName("Karawang").id, {
      sec: 4 * 3600,
      dow: 2,
      transferBuffers: multiBuffers,
    })[0];
    const cskBufSlots = getRouteDayDepartures(data, cskBuf, 2, {
      afterSec: 4 * 3600,
      limit: 20,
      transferBuffers: multiBuffers,
    });
    assert.ok(cskBufSlots.length >= 4, "finds multiple Cisauk -> Karawang slots with per-station buffers");
    for (const s of cskBufSlots) {
      const rides = s.legs.filter((l) => l.type === "ride");
      const firstTransferLeg = rides[1]; // Tanah Abang (15 mnt)
      const cikarangLeg = rides[rides.length - 1]; // Cikarang (60 mnt)
      const prevCikarangLeg = rides[rides.length - 2];
      assert.ok(
        firstTransferLeg.waitMinutes >= 15 && firstTransferLeg.waitMinutes < 60,
        `expected Tanah Abang wait 15..59m, got ${firstTransferLeg.waitMinutes}m`
      );
      assert.ok(
        cikarangLeg.departSec - prevCikarangLeg.arriveSec >= 60 * 60,
        `expected >= 60m wait at Cikarang, got ${cikarangLeg.departSec - prevCikarangLeg.arriveSec}s`
      );
      assert.ok(cikarangLeg.waitMinutes >= 60, `expected Cikarang waitMinutes >= 60`);
    }
  } finally {
    globalThis.window = prevWindow;
  }
});

test("getMapTopologyMeta classifies transit hubs, termini, regular stations, and cross-mode walk links", () => {
  const { stationMeta, connectingLinks } = getMapTopologyMeta(data);

  // Stasiun transit dalam stasiun (multi-lin warna berbeda, urut barat->timur sejajar posisi rel)
  const manggarai = stationMeta[byName("Manggarai").id];
  assert.equal(manggarai.role, "transit");
  assert.equal(manggarai.isTransit, true);
  assert.deepEqual(
    manggarai.dots.map((d) => d.code),
    ["A", "B", "C"]
  );

  const tanahAbang = stationMeta[byName("Tanah Abang").id];
  assert.equal(tanahAbang.role, "transit");
  assert.deepEqual(
    tanahAbang.dots.map((d) => d.code),
    ["R", "C"]
  );

  const cikarang = stationMeta[byName("Cikarang").id];
  assert.equal(cikarang.role, "transit");
  assert.equal(cikarang.isTerminus, true);
  assert.equal(cikarang.dots.length, 2); // C + lokal (LW/LJ warna sama tidak diduplikasi)

  // Stasiun lokal sewarna (LW+LJ) di tengah koridor tetap reguler
  const karawang = stationMeta[byName("Karawang").id];
  assert.equal(karawang.role, "regular");
  assert.equal(karawang.isTransit, false);

  // Stasiun awal/akhir: Bogor adalah hub transit + terminus (B + A), Nambo terminus tunggal, Matraman bukan terminus
  const bogorSt = data.stations.find((s) => s.name === "Bogor");
  const depokBaruSt = data.stations.find((s) => s.name === "Depok Baru");
  const bogor = stationMeta[bogorSt.id];
  assert.equal(bogor.role, "transit");
  assert.equal(bogor.isTransit, true);
  assert.equal(bogor.isTerminus, true);
  assert.equal(getStationLineCode(bogorSt, "krl-A")?.prefix, "A");
  assert.equal(getStationLineCode(bogorSt, "krl-A")?.number, "");
  assert.equal(getStationLineCode(depokBaruSt, "krl-A")?.prefix, "A");
  assert.equal(getStationLineCode(depokBaruSt, "krl-A")?.number, "");
  assert.ok(lineById["krl-A"].stations.includes(depokBaruSt.id));
  assert.ok(lineById["krl-A"].stations.includes(bogorSt.id));
  // Gapeka Basoetta: Sudirman "ls" (lewat langsung); berhenti di Sudirman Baru = BNI City (A02)
  assert.equal(lineById["krl-A"].stations.includes(byName("Sudirman").id), false);
  assert.equal(stationMeta[byName("Sudirman").id].isTransit, false);

  const nambo = stationMeta[byName("Nambo").id];
  assert.equal(nambo.role, "terminus");
  assert.equal(nambo.isTerminus, true);

  const matramanKrl = stationMeta[data.stations.find((s) => s.mode === "krl" && s.name === "Matraman").id];
  assert.equal(matramanKrl.role, "regular");
  assert.equal(matramanKrl.isTerminus, false);

  // Sambungan jalan kaki lintas moda (perlu keluar stasiun): Sudirman <-> MRT Dukuh Atas & Cawang <-> LRT Cikoko
  assert.ok(
    connectingLinks.some(
      (l) =>
        (l.a.name === "Sudirman" && l.b.name.includes("Dukuh Atas BNI")) ||
        (l.b.name === "Sudirman" && l.a.name.includes("Dukuh Atas BNI"))
    )
  );
  assert.ok(
    connectingLinks.some(
      (l) =>
        (l.a.name === "Cawang" && l.b.name === "Cikoko") ||
        (l.b.name === "Cawang" && l.a.name === "Cikoko")
    )
  );
  assert.equal(stationMeta[byName("Sudirman").id].isConnecting, true);
});

test("LRT Jakarta (lrt-S) includes all 11 operational stations from Kelapa Gading to Manggarai", () => {
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const lrtS = lineById["lrt-S"];
  assert.ok(lrtS);
  assert.equal(lrtS.stations.length, 11);

  const stops = lrtS.stations.map((id) => stById[id]);
  assert.deepEqual(
    stops.map((s) => s.name),
    [
      "Manggarai",
      "Proklamasi",
      "Matraman",
      "Pramuka",
      "Rawamangun",
      "Velodrome",
      "Equestrian",
      "Pulomas",
      "Boulevard Selatan",
      "Boulevard Utara Summarecon Mall",
      "Kelapa Gading",
    ]
  );
  assert.deepEqual(
    stops.map((s) => getStationLineCode(s, "lrt-S")?.code),
    ["S11", "S10", "S09", "S08", "S07", "S06", "S05", "S04", "S03", "S02", "S01"]
  );

  // Seluruh 11 stasiun LRT Jakarta aktif (Matraman & Proklamasi resmi dibuka 28 Des 2026)
  const lrtMri = stops[0];
  const lrtProk = stops[1];
  const lrtMtr = stops[2];
  const lrtPrm = stops[3];
  const lrtRwm = stops[4];
  const lrtKg = stops[10];

  for (const st of stops) {
    assert.equal(isStationOperational(st), true, `${st.name} should be operational`);
  }

  // Topologi peta menandai terminus di Manggarai & Kelapa Gading, stasiun antara sebagai regular
  const { stationMeta } = getMapTopologyMeta(data);
  assert.equal(stationMeta[lrtMri.id].role, "terminus");
  assert.equal(stationMeta[lrtKg.id].role, "terminus");
  assert.equal(stationMeta[lrtRwm.id].role, "regular");
  assert.equal(stationMeta[lrtProk.id].role, "regular");
  assert.equal(stationMeta[lrtMtr.id].role, "regular");

  // Pencarian rute operasional mencakup seluruh 11 stasiun dari Kelapa Gading hingga Manggarai
  const kgToMri = findRoute(data, lrtKg.id, lrtMri.id);
  assert.ok(kgToMri);
  assert.equal(kgToMri.transfers, 0);
  assert.equal(kgToMri.legs.length, 1);
  assert.deepEqual(
    kgToMri.legs[0].stops.map((s) => s.name),
    [
      "Kelapa Gading",
      "Boulevard Utara Summarecon Mall",
      "Boulevard Selatan",
      "Pulomas",
      "Equestrian",
      "Velodrome",
      "Rawamangun",
      "Pramuka",
      "Matraman",
      "Proklamasi",
      "Manggarai",
    ]
  );
  assert.ok(extractLegPath(lrtS, kgToMri.legs[0].stops).length > 50);

  // Stasiun Proklamasi & Matraman kini bisa dipilih sebagai asal/tujuan rute & pencarian operationalOnly
  const kgToProk = findRoute(data, lrtKg.id, lrtProk.id);
  assert.ok(kgToProk);
  assert.equal(kgToProk.legs[0].stops.at(-1).id, lrtProk.id);
  const mtrToMri = findRoute(data, lrtMtr.id, lrtMri.id);
  assert.ok(mtrToMri);
  assert.deepEqual(
    mtrToMri.legs[0].stops.map((s) => s.name),
    ["Matraman", "Proklamasi", "Manggarai"]
  );
  const idx = buildSearchIndex(data);
  assert.ok(runSearch(idx, "proklamasi", { type: "station" }).some((x) => x.id === lrtProk.id));
  assert.equal(
    runSearch(idx, "proklamasi", { type: "station", operationalOnly: true }).some(
      (x) => x.id === lrtProk.id
    ),
    true
  );

  // Stasiun yang masih belum beroperasi (mis. Lumpang Parayasa) tetap ditandai inactive & tidak bisa dipilih rute
  const krlLmp = stById["g26-lmp"];
  assert.ok(krlLmp);
  assert.equal(isStationOperational(krlLmp), false);
  assert.equal(stationMeta[krlLmp.id].role, "inactive");
  assert.equal(findRoute(data, byName("Tanah Abang").id, krlLmp.id), null);
  assert.equal(
    runSearch(idx, "lumpang parayasa", { type: "station", operationalOnly: true }).some(
      (x) => x.id === krlLmp.id
    ),
    false
  );

  // Jadwal resmi LRT Jakarta aktif di seluruh stasiun termasuk Proklamasi & Matraman (waktu tempuh 29 mnt)
  const ttTxt = fs.readFileSync(new URL("../../js/timetables.js", import.meta.url), "utf8");
  const tt = JSON.parse(ttTxt.slice(ttTxt.indexOf("{"), ttTxt.lastIndexOf("}") + 1));
  const prevWindow = globalThis.window;
  globalThis.window = { TRANSIT_TIMETABLES: tt };
  try {
    const mriBoard = getStationBoard(lrtMri, lineById, { sec: 5 * 3600 + 30 * 60, dow: 4, d: 31, m: 12, y: 2026 });
    assert.equal(mriBoard.items.length, 1);
    assert.equal(mriBoard.items[0].dest, "Kelapa Gading");
    assert.equal(mriBoard.items[0].rows[0].time, "05:31");

    const rwmBoard = getStationBoard(lrtRwm, lineById, { sec: 5 * 3600 + 40 * 60, dow: 4, d: 31, m: 12, y: 2026 });
    assert.equal(rwmBoard.items.length, 2);
    assert.equal(rwmBoard.items[0].dest, "Kelapa Gading");
    assert.equal(rwmBoard.items[0].rows[0].time, "05:43");
    assert.equal(rwmBoard.items[1].dest, "Manggarai");
    assert.equal(rwmBoard.items[1].rows[0].time, "05:47");

    const mtrBoard = getStationBoard(lrtMtr, lineById, { sec: 5 * 3600 + 40 * 60, dow: 4, d: 31, m: 12, y: 2026 });
    assert.equal(mtrBoard.hasData, true);
    assert.equal(mtrBoard.items.length, 2);
    assert.equal(mtrBoard.items[0].dest, "Kelapa Gading");
    assert.equal(mtrBoard.items[0].rows[0].time, "05:50");
    assert.equal(mtrBoard.items[1].dest, "Manggarai");
    assert.equal(mtrBoard.items[1].rows[0].time, "05:52");

    const prokBoard = getStationBoard(lrtProk, lineById, { sec: 5 * 3600 + 40 * 60, dow: 4, d: 31, m: 12, y: 2026 });
    assert.equal(prokBoard.hasData, true);
    assert.equal(prokBoard.items.length, 2);
    assert.equal(prokBoard.items[0].dest, "Kelapa Gading");
    assert.equal(prokBoard.items[0].rows[0].time, "05:46");
    assert.equal(prokBoard.items[1].dest, "Manggarai");
    assert.equal(prokBoard.items[1].rows[0].time, "05:56");

    const lmpBoard = getStationBoard(krlLmp, lineById, { sec: 6 * 3600, dow: 4, d: 31, m: 12, y: 2026 });
    assert.equal(lmpBoard.hasData, false);
    assert.equal(lmpBoard.operational, false);
    assert.equal(lmpBoard.items.length, 0);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("BSD Link corridors from OSM connect to Stasiun Cisauk via Intermoda walking transfer", () => {
  const bsdData = filterTransitData(masterData, [...MODE_ORDER, "bsd"]);
  const bsdLineById = Object.fromEntries(bsdData.lines.map((l) => [l.id, l]));
  const bsdLines = bsdData.lines.filter((l) => l.mode === "bsd");
  assert.deepEqual(
    bsdLines.map((l) => l.id).sort(),
    ["bsd-AS", "bsd-BA", "bsd-D1", "bsd-D2", "bsd-E1", "bsd-E2", "bsd-GS", "bsd-TB"]
  );

  for (const l of bsdLines) {
    assert.ok(l.paths.length > 0, `${l.id} should have OSM road paths`);
    assert.ok(l.stations.length >= 10, `${l.id} should have stops`);
    const vis = getLineVisual(l, "bsd");
    assert.equal(vis.shape, "square");
    assert.match(vis.varName, /^--line-bsd-/);
    // Pastikan semua lintasan mengikuti jalan OSM tanpa garis potong diagonal panjang
    for (const seg of l.paths) {
      for (let i = 1; i < seg.length; i++) {
        const stepM = haversineMeters(
          { lat: seg[i - 1][0], lng: seg[i - 1][1] },
          { lat: seg[i][0], lng: seg[i][1] }
        );
        assert.ok(stepM < 300, `${l.id} has off-road jump of ${Math.round(stepM)}m`);
      }
    }
  }

  // Sambungan jalan kaki Stasiun KRL Cisauk <-> Terminal Intermoda BSD (~416 m)
  const { connectingLinks } = getMapTopologyMeta(bsdData);
  assert.ok(
    connectingLinks.some(
      (link) =>
        (link.a.name === "Cisauk" && link.b.name === "Terminal Intermoda BSD") ||
        (link.b.name === "Cisauk" && link.a.name === "Terminal Intermoda BSD")
    )
  );

  // Perencana rute lintas moda: Tanah Abang (KRL) -> Q-Big 1 (BSD Link) transit jalan kaki di Cisauk <-> Intermoda
  const thb = bsdData.stations.find((s) => s.name.toLowerCase().includes("tanah abang"));
  const qbig = bsdData.stations.find((s) => s.mode === "bsd" && s.name === "Q-Big 1");
  assert.ok(thb && qbig);
  const route = findRoute(bsdData, thb.id, qbig.id);
  assert.ok(route);
  assert.equal(route.transfers, 1);
  assert.ok(route.legs.some((l) => l.type === "ride" && l.line.id === "krl-R"));
  assert.ok(
    route.legs.some(
      (l) => l.type === "walk" && l.from.name === "Cisauk" && l.to.name === "Terminal Intermoda BSD"
    )
  );
  assert.ok(route.legs.some((l) => l.type === "ride" && l.line.mode === "bsd"));

  // Loop bsd-D1: Digital Hub 1 -> Terminal Intermoda BSD langsung lewat loop (tanpa memutar jauh)
  const digitalHub = bsdData.stations.find((s) => s.mode === "bsd" && s.name === "Digital Hub 1");
  const intermoda = bsdData.stations.find((s) => s.mode === "bsd" && s.name === "Terminal Intermoda BSD");
  const loopRoute = findRoute(bsdData, digitalHub.id, intermoda.id);
  assert.ok(loopRoute && loopRoute.transfers === 0);
  assert.ok(loopRoute.totalStops <= 6, `expected short loop return, got ${loopRoute.totalStops} stops`);

  // Koridor bsd-BA & bsd-TB melayani AEON Mall 1 & 2, serta seluruh halte sisi berlawanan OSM cocok 1-ke-1
  const aeon = bsdData.stations.find((s) => s.mode === "bsd" && s.name === "AEON Mall 1");
  const aeon2 = bsdData.stations.find((s) => s.mode === "bsd" && s.name === "AEON Mall 2");
  assert.ok(aeon && aeon.lines.includes("bsd-BA") && aeon.lines.includes("bsd-TB"));
  assert.ok(aeon2 && aeon2.lines.includes("bsd-BA") && aeon2.lines.includes("bsd-TB"));
  for (const nm of ["Eka Hospital 1", "Eka Hospital 2", "Simplicity 1", "Simplicity 2", "ICE 1", "ICE 2", "ICE 5", "ICE 6", "De Park 1", "De Park 2"]) {
    assert.ok(bsdData.stations.some((s) => s.mode === "bsd" && s.name === nm), `missing 1-to-1 OSM stop ${nm}`);
  }
  const thbToAeon = findRoute(bsdData, thb.id, aeon.id);
  assert.ok(thbToAeon && thbToAeon.transfers === 1);
  assert.ok(thbToAeon.legs.some((l) => l.type === "ride" && l.line.id === "bsd-TB"));

  // Jadwal operasi & keberangkatan BSD Link tersimpan di arsip data/bsdlink_compiled.json (bundel produksi js/schedules.js & js/timetables.js bersih dari jalur nonaktif)
  const bsdCompiled = JSON.parse(
    fs.readFileSync(new URL("../../data/bsdlink_compiled.json", import.meta.url), "utf8")
  );
  const sched = bsdCompiled.schedules;
  for (const id of ["bsd-AS", "bsd-GS", "bsd-D1", "bsd-D2", "bsd-BA", "bsd-TB", "bsd-E1", "bsd-E2"]) {
    assert.ok(sched[id]?.groups?.length > 0, `expected schedule entry for ${id}`);
  }
  // Pastikan bundel produksi js/schedules.js dan js/timetables.js tidak memuat jalur nonaktif (bsd-*, mrt-TB, tj-* duplikat)
  const prodSchedTxt = fs.readFileSync(new URL("../../js/schedules.js", import.meta.url), "utf8");
  const prodSched = JSON.parse(
    prodSchedTxt.slice(prodSchedTxt.indexOf("{"), prodSchedTxt.lastIndexOf("}") + 1)
  );
  for (const k of Object.keys(prodSched)) {
    if (k === "_meta") continue;
    assert.equal(k.startsWith("bsd-"), false, `unexpected inactive ${k} in js/schedules.js`);
    assert.notEqual(k, "mrt-TB", "unexpected inactive mrt-TB in js/schedules.js");
    assert.equal(
      k.startsWith("tj-") && !/^tj-(?:[1-9]|1[0-4])$/.test(k),
      false,
      `unexpected duplicate ${k} in js/schedules.js`
    );
  }
  const prodTtTxt = fs.readFileSync(new URL("../../js/timetables.js", import.meta.url), "utf8");
  const prodTt = JSON.parse(
    prodTtTxt.slice(prodTtTxt.indexOf("{"), prodTtTxt.lastIndexOf("}") + 1)
  );
  assert.equal(
    Object.keys(prodTt.synth?.lines || {}).some((k) => k.startsWith("bsd-")),
    false,
    "js/timetables.js synth should not contain inactive bsd-* lines"
  );
  assert.equal(
    (prodTt.tj?.line || []).some((k) => !/^tj-(?:[1-9]|1[0-4])$/.test(k)),
    false,
    "js/timetables.js tj.line should only contain active corridors tj-1..tj-14"
  );
  // Sesuai papan jadwal resmi Terminal Intermoda BSD
  assert.equal(sched["bsd-AS"].groups[0].dirs.length, 2);
  assert.equal(sched["bsd-AS"].groups[0].dirs[0].first, "06:00");
  assert.equal(sched["bsd-AS"].groups[0].dirs[0].last, "19:50");
  assert.equal(sched["bsd-AS"].groups[0].dirs[0].hw, "70 mnt");
  assert.equal(sched["bsd-AS"].groups[0].dirs[0].noDep, "17:30–18:38 WIB");
  assert.equal(sched["bsd-AS"].groups[0].dirs[1].first, "07:00");
  assert.equal(sched["bsd-AS"].groups[0].dirs[1].last, "19:50");
  assert.equal(sched["bsd-AS"].groups[0].dirs[1].noDep, "08:10–09:19 WIB");
  assert.equal(sched["bsd-GS"].groups[0].dirs.length, 2);
  assert.equal(sched["bsd-GS"].groups[0].dirs[0].times.length, 14);
  assert.equal(sched["bsd-GS"].groups[0].dirs[1].times.length, 13);
  assert.equal(sched["bsd-D1"].groups[0].dirs[0].first, "06:00");
  assert.equal(sched["bsd-D1"].groups[0].dirs[0].last, "20:00");
  assert.equal(sched["bsd-D1"].groups[0].dirs[0].hw, "75 mnt");
  assert.equal(sched["bsd-D1"].groups[0].dirs[0].noDep, "07:40–08:19 WIB");
  assert.equal(sched["bsd-D2"].groups[0].dirs[0].first, "06:00");
  assert.equal(sched["bsd-D2"].groups[0].dirs[0].last, "19:45");
  assert.equal(sched["bsd-D2"].groups[0].dirs[0].hw, "75 mnt");
  assert.equal(sched["bsd-D2"].groups[0].dirs[0].noDep, "07:45–08:29 WIB");
  assert.equal(sched["bsd-BA"].groups[0].dirs[0].times.length, 22);
  assert.equal(sched["bsd-TB"].groups[0].dirs[0].first, "06:00");
  assert.equal(sched["bsd-TB"].groups[0].dirs[0].last, "20:00");
  assert.equal(sched["bsd-TB"].groups[0].dirs[0].hw, "80 mnt");
  assert.equal(sched["bsd-TB"].groups[0].dirs[0].noDep, "17:40–18:49 WIB");
  assert.equal(sched["bsd-E1"].groups[0].dirs[0].first, "06:00");
  assert.equal(sched["bsd-E1"].groups[0].dirs[0].last, "20:15");
  assert.equal(sched["bsd-E1"].groups[0].dirs[0].hw, "80 mnt");
  assert.equal(sched["bsd-E2"].groups[0].dirs[0].first, "06:15");
  assert.equal(sched["bsd-E2"].groups[0].dirs[0].last, "19:55");
  assert.equal(sched["bsd-E2"].groups[0].dirs[0].hw, "80 mnt");

  const tt = bsdCompiled.timetables;
  const prevWindow = globalThis.window;
  globalThis.window = { TRANSIT_TIMETABLES: tt };
  try {
    const interBoard = getStationBoard(intermoda, bsdLineById, {
      sec: 5 * 3600 + 55 * 60,
      dow: 2,
      d: 4,
      m: 12,
      y: 2026,
    });
    assert.ok(interBoard.hasData);
    assert.ok(interBoard.items.length >= 6);
    assert.ok(interBoard.items.some((it) => it.lineId === "bsd-AS" && it.rows[0].time === "06:00"));
    assert.ok(interBoard.items.some((it) => it.lineId === "bsd-D1" && it.rows[0].time === "06:00"));
    assert.ok(interBoard.items.some((it) => it.lineId === "bsd-TB" && it.rows[0].time === "06:00"));
    assert.ok(interBoard.items.some((it) => it.lineId === "bsd-E1" && it.rows[0].time === "06:00"));
    assert.ok(interBoard.items.some((it) => it.lineId === "bsd-E2" && it.rows[0].time === "06:15"));
    assert.match(interBoard.srcText, /BSD Link/);

    // Verifikasi jeda tidak ada keberangkatan bsd-AS (17:30–18:38 WIB -> berangkat lagi 18:40)
    const interBoardBreak = getStationBoard(intermoda, bsdLineById, {
      sec: 18 * 3600 + 5 * 60,
      dow: 2,
      d: 4,
      m: 12,
      y: 2026,
    });
    assert.ok(
      interBoardBreak.items.some(
        (it) => it.lineId === "bsd-AS" && it.dest.includes("Sektor 1.3") && it.rows[0].time === "18:40"
      )
    );

    // Verifikasi offset menit presisi pada bsd-BA di AEON Mall BSD (+9 mnt dari The Breeze 09:00 -> 09:09)
    const aeonBoard = getStationBoard(aeon, bsdLineById, {
      sec: 9 * 3600,
      dow: 2,
      d: 4,
      m: 12,
      y: 2026,
    });
    assert.ok(aeonBoard.items.some((it) => it.lineId === "bsd-BA" && it.rows[0].time === "09:09"));
  } finally {
    globalThis.window = prevWindow;
  }
});

test("FARE_INFO and getLineFareInfo provide accurate fares and minimum prepaid balances", () => {
  assert.equal(formatRupiah(0), "Rp 0");
  assert.equal(formatRupiah(8500), "Rp 8.500");
  assert.equal(formatRupiah(14000), "Rp 14.000");

  assert.equal(getLineFareInfo("mrt-M").minBalance, 14000);
  assert.equal(getLineFareInfo("krl-B").minBalance, 5000);
  assert.equal(getLineFareInfo("krl-A").minBalance, 70000);
  assert.equal(getLineFareInfo("krl-A").tapPolicy, "kmt-or-ticket");
  assert.equal(getLineFareInfo("krl-LM").minFare, 3000);
  assert.equal(getLineFareInfo("krl-LM").tapPolicy, "ticket-only");
  assert.equal(getLineFareInfo("krl-LM").minBalance, null);
  assert.equal(getLineFareInfo("krl-LJ").minFare, 3000);
  assert.equal(getLineFareInfo("krl-LW").minFare, 4000);
  assert.equal(getLineFareInfo("lrt-BK").minBalance, 10000);
  assert.equal(getLineFareInfo("lrt-S").minBalance, 8500);
  assert.equal(getLineFareInfo("lrt-S").minFare, 5000);
  assert.equal(getLineFareInfo("bsd-AS").isFree, true);
  assert.equal(getLineFareInfo("bsd-AS").minFare, 0);
  assert.equal(getLineFareInfo("bsd-AS").tapPolicy, "no-tap");
  assert.equal(getLineFareInfo("tj-1").minBalance, 5000);
  assert.ok(FARE_INFO.mrt && FARE_INFO.bsd);

  // Stasiun hub Cikarang melayani KRL Jabodetabek + Jatiluhur + Walahar
  const cikarang = byName("Cikarang");
  const groups = getStationFareGroups(cikarang, lineById);
  assert.ok(groups.some((g) => g.id === "krl"));
  assert.ok(groups.some((g) => g.id === "krl-LJ"));
  assert.ok(groups.some((g) => g.id === "krl-LW"));
});

test("estimateRouteFare calculates exact MRT matrix, free BSD Link, KA Lokal, LRT peak/off-peak, and combined KRL trips", () => {
  // 1. MRT Jakarta penuh (Lebak Bulus -> Bundaran HI) = Rp 14.000, min tap Rp 14.000
  const mrtFull = findRoute(data, byName("Lebak Bulus").id, byName("Bundaran HI").id);
  const mrtFullFare = estimateRouteFare(mrtFull);
  assert.equal(mrtFullFare.totalFare, 14000);
  assert.equal(mrtFullFare.exact, true);
  assert.equal(mrtFullFare.minPrepaidBalance, 14000);
  assert.equal(mrtFullFare.recommendedPrepaidBalance, 14000);

  // 2. MRT Jakarta pendek (Dukuh Atas -> Bundaran HI) = Rp 3.000, tapi min tap tetap Rp 14.000
  const mrtShort = findRoute(
    data,
    data.stations.find((s) => s.mode === "mrt" && s.name.includes("Dukuh Atas")).id,
    byName("Bundaran HI").id
  );
  const mrtShortFare = estimateRouteFare(mrtShort);
  assert.equal(mrtShortFare.totalFare, 3000);
  assert.equal(mrtShortFare.minPrepaidBalance, 14000);

  // 3. BSD Link (saat diaktifkan) = Rp 0 gratis dan tidak perlu kartu untuk tap
  const bsdData = filterTransitData(masterData, [...MODE_ORDER, "bsd"]);
  const bsdIntermoda = bsdData.stations.find((s) => s.mode === "bsd" && s.name === "Terminal Intermoda BSD");
  const bsdAeon = bsdData.stations.find((s) => s.mode === "bsd" && s.name === "AEON Mall 1");
  const bsdRoute = findRoute(bsdData, bsdIntermoda.id, bsdAeon.id);
  const bsdFare = estimateRouteFare(bsdRoute);
  assert.equal(bsdFare.totalFare, 0);
  assert.equal(bsdFare.isFree, true);
  assert.equal(bsdFare.allNoTap, true);
  assert.equal(bsdFare.hasNoTapOnly, true);
  assert.equal(bsdFare.minPrepaidBalance, null);

  // 4. KA Lokal Merak = Rp 3.000, tidak perlu kartu untuk tap (wajib tiket Access by KAI)
  const merakRoute = findRoute(data, byName("Rangkasbitung").id, byName("Merak").id);
  const merakFare = estimateRouteFare(merakRoute);
  assert.equal(merakFare.totalFare, 3000);
  assert.equal(merakFare.allNoTap, true);
  assert.equal(merakFare.hasTicketOnly, true);
  assert.equal(merakFare.minPrepaidBalance, null);

  // 5. Transit 2 lin KRL Jabodetabek (Rangkasbitung + Cikarang di Tanah Abang) dihitung 1 tarif KRL
  const krlMulti = findRoute(data, byName("Palmerah").id, byName("Duri").id);
  const krlMultiFare = estimateRouteFare(krlMulti);
  assert.equal(krlMulti.legs.filter((l) => l.type === "ride").length, 2);
  assert.equal(krlMultiFare.segments.length, 1);
  assert.equal(krlMultiFare.minPrepaidBalance, 5000);
  assert.ok(krlMultiFare.totalFare >= 3000);

  // 6. LRT Jabodebek peak vs off-peak cap
  const lrtStart = data.stations.find((s) => s.mode === "lrt-jabodebek" && s.name.includes("Dukuh Atas"));
  const lrtEnd = data.stations.find((s) => s.mode === "lrt-jabodebek" && /jati\s?mulya/i.test(s.name));
  const lrtRoute = findRoute(data, lrtStart.id, lrtEnd.id);
  const lrtPeak = estimateRouteFare(lrtRoute, { sec: 8 * 3600, dow: 2 });
  const lrtOffPeak = estimateRouteFare(lrtRoute, { sec: 12 * 3600, dow: 2 });
  const lrtWeekend = estimateRouteFare(lrtRoute, { sec: 8 * 3600, dow: 0 });
  assert.ok(lrtPeak.totalFare > 10000 && lrtPeak.totalFare <= 20000);
  assert.equal(lrtOffPeak.totalFare, 10000);
  assert.equal(lrtWeekend.totalFare, 10000);
  assert.equal(lrtPeak.minPrepaidBalance, 10000);

  // 7. KA Bandara Basoetta (Manggarai -> Bandara Soekarno-Hatta) = Rp 70.000
  const basoettaRoute = findRoute(data, byName("Manggarai").id, byName("Bandara Soekarno-Hatta").id);
  const basoettaFare = estimateRouteFare(basoettaRoute);
  assert.equal(basoettaFare.totalFare, 70000);
  assert.equal(basoettaFare.hasKmtOrTicket, true);
  assert.equal(basoettaFare.kmtMinBalance, 70000);
});

test("all rail lines include previously missing stations (Kebayoran, Cikoya, Juanda, Pondok Rajeg, Taman Kota, LRT Rasuna Said/Kuningan/Cawang)", () => {
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const namesOf = (lid) => lineById[lid].stations.map((id) => stById[id]?.name);

  assert.equal(lineById["krl-R"].stations.length, 22);
  assert.ok(namesOf("krl-R").includes("Kebayoran"));
  assert.ok(namesOf("krl-R").includes("Cikoya"));
  assert.ok(namesOf("krl-R").includes("Lumpang Parayasa"));
  assert.ok(namesOf("krl-R").includes("Tigaraksa Podomoro"));
  assert.equal(getStationLineCode(stById["11756936777"], "krl-R")?.code, "R03");
  assert.equal(getStationLineCode(stById["g26-lmp"], "krl-R")?.code, "R13");
  assert.equal(getStationLineCode(stById["g26-tgp"], "krl-R")?.code, "R17");
  assert.equal(getStationLineCode(stById["g26-cky"], "krl-R")?.code, "R19");
  assert.equal(isStationOperational(stById["g26-lmp"]), false);
  assert.equal(isStationOperational(stById["g26-tgp"]), false);

  assert.equal(lineById["krl-B"].stations.length, 29);
  assert.ok(namesOf("krl-B").includes("Gambir"));
  assert.ok(namesOf("krl-B").includes("Gunung Putri"));
  assert.equal(getStationLineCode(stById["g26-gmr"], "krl-B")?.code, "B06");
  assert.equal(getStationLineCode(stById["g26-gpr"], "krl-B")?.code, "b25");
  assert.equal(isStationOperational(stById["g26-gmr"]), false);
  assert.equal(isStationOperational(stById["g26-gpr"]), false);
  assert.equal(findRoute(data, stById["g26-gpr"].id, byName("Nambo").id), null);
  assert.ok(namesOf("krl-B").includes("Juanda"));
  assert.ok(namesOf("krl-B").includes("Pondok Rajeg"));
  assert.equal(getStationLineCode(stById["11564612311"], "krl-B")?.code, "B05");
  assert.equal(getStationLineCode(stById["g26-pdr"], "krl-B")?.code, "b23");

  assert.equal(lineById["krl-T"].stations.length, 11);
  assert.ok(namesOf("krl-T").includes("Taman Kota"));
  assert.equal(getStationLineCode(stById["11567672601"], "krl-T")?.code, "T04");

  assert.equal(lineById["lrt-BK"].stations.length, 14);
  assert.equal(lineById["lrt-CB"].stations.length, 12);
  for (const name of ["Rasuna Said", "Kuningan", "Cawang"]) {
    assert.ok(namesOf("lrt-BK").includes(name), `lrt-BK missing ${name}`);
    assert.ok(namesOf("lrt-CB").includes(name), `lrt-CB missing ${name}`);
  }

  // Pastikan papan keberangkatan Gapeka & LRT tersedia untuk seluruh 8 stasiun tersebut
  const gTxt = fs.readFileSync(new URL("../../js/gapeka.js", import.meta.url), "utf8");
  const gapeka = JSON.parse(gTxt.slice(gTxt.indexOf("{"), gTxt.lastIndexOf("}") + 1));
  for (const id of ["11756936777", "g26-cky", "11564612311", "g26-pdr", "11567672601"]) {
    assert.ok(gapeka.stations[id]?.length > 0, `expected Gapeka board for ${id}`);
  }
  const ttTxt = fs.readFileSync(new URL("../../js/timetables.js", import.meta.url), "utf8");
  const tt = JSON.parse(ttTxt.slice(ttTxt.indexOf("{"), ttTxt.lastIndexOf("}") + 1));
  for (const id of ["11613170646", "11613170647", "11017228805"]) {
    assert.equal(tt.synth.index[id]?.length, 4, `expected 4 LRT dirs for ${id}`);
  }
});

test("getDepartureTripStops returns stop-by-stop times and route to terminus for KRL and LRT", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    // 1. KRL Gapeka (PDF resmi): Sudirman 21:44 KA 5162 ke Bekasi
    const sudirman = data.stations.find((s) => s.mode === "krl" && s.name === "Sudirman");
    const board = getStationBoard(sudirman, lineById, { sec: 21 * 3600 + 44 * 60, dow: 2, d: 2, m: 12, y: 2026 });
    const bekasiGrp = board.items.find((g) => g.dest === "Bekasi" || g.dests?.includes("Bekasi"));
    assert.ok(bekasiGrp && bekasiGrp.rows.length > 0);
    const firstRow = bekasiGrp.rows[0];
    assert.equal(firstRow.isNow, true);

    const trip = getDepartureTripStops(sudirman, firstRow, bekasiGrp, { stationById: stById, lineById });
    assert.ok(trip && trip.stops.length >= 9);
    assert.equal(trip.stops[0].station.name, "Sudirman");
    assert.equal(trip.stops[1].station.name, "Manggarai");
    assert.equal(trip.stops.at(-1).station.name, "Bekasi");
    assert.ok(trip.route && trip.route.legs[0].stops.length === trip.stops.length);
    for (let i = 1; i < trip.stops.length; i++) {
      assert.ok(trip.stops[i].sec > trip.stops[i - 1].sec, `stop times must increase at ${i}`);
    }

    // 2. LRT Jabodebek: Cawang (BK08/CB08) ke Dukuh Atas BNI
    const cawangLrt = stById["11017228805"];
    const lrtBoard = getStationBoard(cawangLrt, lineById, { sec: 6 * 3600, dow: 2, d: 2, m: 12, y: 2026 });
    const daGrp = lrtBoard.items.find((g) => g.dest.includes("Dukuh Atas"));
    assert.ok(daGrp && daGrp.rows.length > 0);
    const lrtTrip = getDepartureTripStops(cawangLrt, daGrp.rows[0], daGrp, { stationById: stById, lineById });
    assert.ok(lrtTrip && lrtTrip.stops.length === 8);
    assert.equal(lrtTrip.stops[0].station.name, "Cawang");
    assert.equal(lrtTrip.stops.at(-1).station.name, "Dukuh Atas Bank Syariah Indonesia");

    // 3. Semua jadwal tersedia (allItems) tetap ada penuh walau tidak ada kereta dalam 45 menit ke depan (mis. 23:55)
    const cikarang = byName("Cikarang");
    const lateBoard = getStationBoard(cikarang, lineById, { sec: 23 * 3600 + 55 * 60, dow: 2, d: 2, m: 12, y: 2026 });
    assert.ok(lateBoard.allItems.length >= 4);
    const pwkAll = lateBoard.allItems.find((g) => g.dest === "Purwakarta");
    assert.ok(pwkAll && pwkAll.allRows.length === 5);
    const walaharTrip = getDepartureTripStops(cikarang, pwkAll.allRows[1], pwkAll, {
      stationById: stById,
      lineById,
    });
    assert.ok(walaharTrip && walaharTrip.stops[0].station.name === "Cikarang");
    assert.equal(walaharTrip.stops.at(-1).station.name, "Purwakarta");
  } finally {
    globalThis.window = prevWindow;
  }
});

test("Basoetta Duri->Bogor option + fare and Blue Line branches, Pasar Senen one-way, Full Racket & Jakarta Kota continuations", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const idx = txt.lastIndexOf(marker);
    const eq = txt.indexOf("=", idx);
    return JSON.parse(txt.slice(eq + 1).replace(/;?\s*$/, ""));
  };
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };

  try {
    const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));

    // 1. Duri -> Bogor @ 07:10 & 08:00: tampilkan opsi KRL reguler DAN opsi Basoetta langsung (Rp 45.000)
    const duri = byName("Duri");
    const bogor = byName("Bogor");
    const opts710 = findRouteOptions(data, duri.id, bogor.id, { sec: 7 * 3600 + 10 * 60, dow: 2 });
    const basoettaOpt = opts710.find((o) => o.legs.length === 1 && o.legs[0].line.id === "krl-A");
    const regularOpt = opts710.find((o) => o.legs.some((l) => l.type === "ride" && l.line.id === "krl-B"));
    assert.ok(basoettaOpt, "expected direct Basoetta option for Duri -> Bogor");
    assert.ok(regularOpt, "expected regular KRL option for Duri -> Bogor");
    assert.equal(basoettaOpt.viaLabel, "Langsung · Basoetta");
    assert.equal(basoettaOpt.departTime, "07.28");
    assert.equal(estimateRouteFare(basoettaOpt).totalFare, 45000);
    assert.ok(estimateRouteFare(regularOpt).totalFare <= 8000);

    // 2. Blue Line Bekasi -> Kampung Bandan: 2 opsi cabang terpisah (via Pasar Senen vs via Manggarai) dengan KA berbeda
    const bekasi = byName("Bekasi");
    const kpb = byName("Kampung Bandan");
    const bksKpb = findRouteOptions(data, bekasi.id, kpb.id, { sec: 8 * 3600, dow: 2 });
    const viaPse = bksKpb.find((o) => o.viaLabel === "via Pasar Senen");
    const viaMri = bksKpb.find((o) => o.viaLabel === "via Manggarai");
    assert.ok(viaPse && viaMri, "expected distinct via Pasar Senen and via Manggarai options");
    assert.notEqual(viaPse.legs[0].trainId, viaMri.legs[0].trainId);

    // 3. Pasar Senen searah ke utara: Pasar Senen -> Bekasi naik dulu ke Kemayoran lalu pindah peron arah timur
    const pse = byName("Pasar Senen");
    const pseBks = findRouteOptions(data, pse.id, bekasi.id, { sec: 8 * 3600, dow: 2 });
    const pseViaKmo = pseBks.find((o) => o.viaLabel === "via Pasar Senen");
    assert.ok(pseViaKmo, "expected KRL via Pasar Senen -> Kemayoran -> Bekasi option");
    assert.equal(pseViaKmo.legs.length, 2);
    assert.equal(pseViaKmo.legs[0].stops.at(-1).name, "Kemayoran");
    assert.equal(pseViaKmo.legs[1].stops[0].name, "Kemayoran");
    assert.equal(pseViaKmo.legs[1].stops[1].name, "Gang Sentiong");
    assert.ok(pseViaKmo.legs[0].trainId && pseViaKmo.legs[1].trainId);

    // 3b. Halte TransJakarta tidak menampilkan jadwal keberangkatan sintetis berbasis headway
    const kaliBesar = data.stations.find((s) => s.mode === "tj" && s.name === "Kali Besar");
    assert.ok(kaliBesar);
    const kbBoard = getStationBoard(kaliBesar, lineById, { sec: 8 * 3600, dow: 2, d: 3, m: 12, y: 2026 });
    assert.equal(kbBoard.hasData, false);
    assert.equal(kbBoard.items.length, 0);

    // 4. Papan keberangkatan Jatinegara menggabungkan tujuan per jalur/peron dan mengurutkan sesuai nomor jalur
    const jng = byName("Jatinegara");
    const jngBoard = getStationBoard(jng, lineById, { sec: 8 * 3600, dow: 2, d: 3, m: 12, y: 2026 });
    assert.deepEqual(
      jngBoard.allItems.map((g) => g.platform),
      ["Jalur 1", "Jalur 2", "Jalur 5", "Jalur 6"]
    );
    const j1 = jngBoard.allItems[0];
    const j2 = jngBoard.allItems[1];
    const j5 = jngBoard.allItems[2];
    const j6 = jngBoard.allItems[3];
    assert.equal(j1.viaGroup, "via Manggarai");
    assert.ok(j1.dests.includes("Bekasi") && j1.dests.includes("Cikarang"));
    assert.ok(j1.allRows.some((r) => r.dest === "Bekasi") && j1.allRows.some((r) => r.dest === "Cikarang"));
    assert.equal(j6.viaGroup, "via Pasar Senen");
    assert.ok(j6.dests.includes("Bekasi") && j6.dests.includes("Cikarang"));
    assert.ok(j6.allRows.some((r) => r.racket && r.dest === "Cikarang"));
    assert.equal(j2.viaGroup, "via Manggarai");
    assert.equal(j5.viaGroup, "via Pasar Senen");
    assert.ok(j2.dests.includes("Kampung Bandan") && j5.dests.includes("Kampung Bandan"));
    assert.ok(j2.lastTid && j5.lastTid);
    const jngUpcomingJ5 = jngBoard.items.find((g) => g.platform === "Jalur 5");
    assert.ok(jngUpcomingJ5 && jngUpcomingJ5.rows.every((r) => Boolean(r.dest)));
    assert.deepEqual(
      jngBoard.items.map((g) => g.platform),
      ["Jalur 1", "Jalur 2", "Jalur 5", "Jalur 6"]
    );

    // 4b. Tanah Abang: Jalur 1, Jalur 2, Jalur 5 (Rangkasbitung), Jalur 6 (Parung Panjang / Tigaraksa / Serpong)
    const thb = byName("Tanah Abang");
    const thbBoard = getStationBoard(thb, lineById, { sec: 8 * 3600, dow: 2, d: 3, m: 12, y: 2026 });
    const thbPlats = thbBoard.allItems.map((g) => g.platform).filter(Boolean);
    assert.deepEqual(thbPlats, ["Jalur 1", "Jalur 2", "Jalur 5", "Jalur 6"]);
    const thbJ5 = thbBoard.allItems.find((g) => g.platform === "Jalur 5");
    const thbJ6 = thbBoard.allItems.find((g) => g.platform === "Jalur 6");
    assert.deepEqual(thbJ5.dests, ["Rangkasbitung"]);
    assert.ok(thbJ6.dests.includes("Parung Panjang") && thbJ6.dests.includes("Tigaraksa"));
    assert.deepEqual(
      thbBoard.items.map((g) => g.platform).filter(Boolean),
      ["Jalur 1", "Jalur 2", "Jalur 5", "Jalur 6"]
    );

    // 5. Full Racket KA 5505 menyertakan info lanjut sebagai KA 5506 di papan & timeline
    const r5505 = j2.allRows.find((r) => r.tid === "5505");
    assert.ok(r5505 && r5505.contTid === "5506" && r5505.dest === "Kampung Bandan");
    assert.match(r5505.ket, /KA 5506/);
    const trip5505 = getDepartureTripStops(jng, r5505, j2, { stationById: stById, lineById });
    assert.equal(trip5505?.continuation?.tid, "5506");
    assert.equal(trip5505?.continuation?.dest, "Cikarang");

    // 6. KA malam Blue Line (6089, 6091, 6093) lanjut dari Kampung Bandan ke Jakarta Kota (termasuk lewat tengah malam)
    const bksBoard = getStationBoard(bekasi, lineById, { sec: 21 * 3600, dow: 2, d: 3, m: 12, y: 2026 });
    const jakkGrp = bksBoard.allItems.find(
      (g) => g.lineId === "krl-C" && (g.dest === "Jakarta Kota" || g.dests?.includes("Jakarta Kota"))
    );
    const jakkRows = (jakkGrp?.allRows || []).filter((r) => r.dest === "Jakarta Kota");
    assert.ok(jakkGrp && jakkRows.length === 3);
    const r6093 = jakkRows.find((r) => r.tid === "6093");
    const trip6093 = getDepartureTripStops(bekasi, r6093, jakkGrp, { stationById: stById, lineById });
    assert.equal(trip6093.stops.at(-2).station.name, "Kampung Bandan");
    assert.equal(trip6093.stops.at(-1).station.name, "Jakarta Kota");
    assert.equal(trip6093.stops.at(-1).continuationStop, true);
    assert.equal(trip6093.stops.at(-1).time, "00:40");

    // 7. Pink Line (krl-TP) Jakarta Kota -> Tanjung Priok tetap menyertakan stasiun akhir Tanjung Priuk (TP04)
    const jakk = byName("Jakarta Kota");
    const jakkBoard = getStationBoard(jakk, lineById, { sec: 16 * 3600 + 40 * 60, dow: 2, d: 3, m: 12, y: 2026 });
    const tpGrp = jakkBoard.items.find((g) => g.lineId === "krl-TP");
    assert.ok(tpGrp && tpGrp.rows.length > 0);
    const tpTrip = getDepartureTripStops(jakk, tpGrp.rows[0], tpGrp, { stationById: stById, lineById });
    assert.deepEqual(
      tpTrip.stops.map((s) => s.station.name),
      ["Jakarta Kota", "Kampung Bandan", "Ancol", "Tanjung Priuk"]
    );
  } finally {
    globalThis.window = prevWindow;
  }
});

test("estimateRouteFare computes optimal gate-by-gate safe card balances for one-way transfers and round trips (PP)", () => {
  // 1. MRT pendek (Dukuh Atas -> Bundaran HI, Rp 3.000, min tap Rp 14.000):
  //    Sekali jalan: aman Rp 14.000 (sisa Rp 11.000)
  //    Pulang-pergi: aman Rp 17.000 (Pergi 17k->14k, Pulang 14k->11k)
  const mrtDa = data.stations.find((s) => s.mode === "mrt" && s.name.includes("Dukuh Atas"));
  const mrtHi = byName("Bundaran HI");
  const mrtShort = estimateRouteFare(findRoute(data, mrtDa.id, mrtHi.id));
  assert.equal(mrtShort.oneWay.totalFare, 3000);
  assert.equal(mrtShort.oneWay.safePrepaidBalance, 14000);
  assert.equal(mrtShort.oneWay.remainingAfterPrepaid, 11000);
  assert.equal(mrtShort.roundTrip.totalFare, 6000);
  assert.equal(mrtShort.roundTrip.safePrepaidBalance, 17000);
  assert.equal(mrtShort.roundTrip.remainingAfterPrepaid, 11000);
  assert.equal(mrtShort.roundTrip.prepaidSteps.length, 2);

  // 2. Lintas moda KRL -> MRT (Manggarai -> Blok M):
  //    Pergi: KRL (Rp 3.000, min 5k) lalu MRT (Rp 9.000, min 14k) -> aman Rp 17.000 (bukan Rp 14.000!)
  //    Pulang-pergi: [KRL 3k, MRT 9k, MRT 9k, KRL 3k] -> aman Rp 26.000 (sisa Rp 2.000)
  const mri = byName("Manggarai");
  const blokM = byName("Blok M");
  const cross = estimateRouteFare(findRoute(data, mri.id, blokM.id));
  assert.equal(cross.oneWay.prepaidSteps.length, 2);
  assert.equal(cross.roundTrip.prepaidSteps.length, 4);
  assert.ok(cross.oneWay.safePrepaidBalance > cross.minPrepaidBalance);
  for (const plan of [cross.oneWay, cross.roundTrip]) {
    // Setiap gate pasti lolos saldo minimum & cukup membayar tarif
    for (const st of plan.prepaidSteps) {
      assert.ok(st.balanceBefore >= st.minTap, `gate ${st.label} failed minTap`);
      assert.ok(st.balanceBefore >= st.fare, `gate ${st.label} failed fare`);
      assert.equal(st.balanceAfter, st.balanceBefore - st.fare);
    }
    // Verifikasi optimalitas: kalau saldo awal dikurangi Rp 1.000, pasti ada minimal 1 gate yang gagal
    let b = plan.safePrepaidBalance - 1000;
    let failed = false;
    for (const st of plan.prepaidSteps) {
      if (b < st.minTap || b < st.fare) {
        failed = true;
        break;
      }
      b -= st.fare;
    }
    assert.equal(failed, true, "safePrepaidBalance should be tight/optimal");
  }

  // 3. LRT Jakarta (flat Rp 5.000, min tap Rp 8.500): PP aman Rp 13.500 (13.5k -> 8.5k -> 3.5k)
  const lrtStart = data.stations.find((s) => s.mode === "lrt-jakarta" && s.name.includes("Kelapa Gading"));
  const lrtEnd = data.stations.find((s) => s.mode === "lrt-jakarta" && s.name.includes("Velodrome"));
  const lrtJkt = estimateRouteFare(findRoute(data, lrtStart.id, lrtEnd.id));
  assert.equal(lrtJkt.oneWay.safePrepaidBalance, 8500);
  assert.equal(lrtJkt.roundTrip.totalFare, 10000);
  assert.equal(lrtJkt.roundTrip.safePrepaidBalance, 13500);
  assert.equal(lrtJkt.roundTrip.remainingAfterPrepaid, 3500);

  // 4. BSD Link (saat diaktifkan) PP tetap Rp 0 & tanpa kartu tap
  const bsdData = filterTransitData(masterData, [...MODE_ORDER, "bsd"]);
  const bsdA = bsdData.stations.find((s) => s.mode === "bsd" && s.name === "Terminal Intermoda BSD");
  const bsdB = bsdData.stations.find((s) => s.mode === "bsd" && s.name === "AEON Mall 1");
  const bsdPp = estimateRouteFare(findRoute(bsdData, bsdA.id, bsdB.id));
  assert.equal(bsdPp.roundTrip.totalFare, 0);
  assert.equal(bsdPp.roundTrip.safePrepaidBalance, null);
});

test("Kalayang Bandara Soekarno-Hatta includes OSM route, KL01-KL04 codes, free Rp 0 fare, schedule, board, and Basoetta transfer", () => {
  const kLine = lineById["kalayang-CGK"];
  assert.ok(kLine, "expected kalayang-CGK line");
  assert.equal(kLine.mode, "kalayang");
  assert.equal(kLine.stations.length, 4);
  assert.ok(kLine.paths?.[0]?.length >= 50, "expected curved OSM track geometry for Kalayang");

  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const t1 = stById["kalayang-t1"];
  const kSt = stById["kalayang-st"];
  const t2 = stById["kalayang-t2"];
  const t3 = stById["kalayang-t3"];
  assert.ok(t1 && kSt && t2 && t3);
  assert.equal(getStationLineCode(t1, "kalayang-CGK")?.code, "KL01");
  assert.equal(getStationLineCode(kSt, "kalayang-CGK")?.code, "KL02");
  assert.equal(getStationLineCode(t2, "kalayang-CGK")?.code, "KL03");
  assert.equal(getStationLineCode(t3, "kalayang-CGK")?.code, "KL04");

  // Tarif Kalayang: Rp 0 gratis & tidak perlu kartu tap
  const kFareInfo = getLineFareInfo("kalayang-CGK");
  assert.equal(kFareInfo.isFree, true);
  assert.equal(kFareInfo.minFare, 0);
  assert.equal(kFareInfo.tapPolicy, "no-tap");
  assert.equal(kFareInfo.minBalance, null);

  const kOnlyRoute = findRoute(data, t1.id, t3.id);
  assert.ok(kOnlyRoute && kOnlyRoute.transfers === 0);
  const kOnlyFare = estimateRouteFare(kOnlyRoute);
  assert.equal(kOnlyFare.totalFare, 0);
  assert.equal(kOnlyFare.allNoTap, true);
  assert.equal(kOnlyFare.roundTrip.totalFare, 0);

  // Rute lintas moda: Manggarai -> Terminal 3 Bandara Soetta (Basoetta + jalan kaki Integrated Building + Kalayang)
  const mriToT3 = findRoute(data, byName("Manggarai").id, t3.id);
  assert.ok(mriToT3);
  assert.ok(mriToT3.legs.some((l) => l.type === "ride" && l.line.id === "krl-A"));
  assert.ok(mriToT3.legs.some((l) => l.type === "walk" && l.meters <= 120));
  assert.ok(mriToT3.legs.some((l) => l.type === "ride" && l.line.id === "kalayang-CGK"));
  const mriToT3Fare = estimateRouteFare(mriToT3);
  assert.equal(mriToT3Fare.oneWay.totalFare, 70000);
  assert.equal(mriToT3Fare.roundTrip.totalFare, 140000);

  // Pencarian dengan alias "skytrain" & "kalayang"
  const idx = buildSearchIndex(data);
  assert.ok(runSearch(idx, "skytrain").some((it) => it.mode === "kalayang"));
  assert.ok(runSearch(idx, "terminal 3").some((it) => it.id === "kalayang-t3"));

  // Jadwal operasi & papan keberangkatan Kalayang
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const pos = txt.lastIndexOf(marker);
    const eq = txt.indexOf("=", pos);
    return JSON.parse(txt.slice(eq + 1).replace(/;?\s*$/, ""));
  };
  const sched = loadWin("../../js/schedules.js", "window.TRANSIT_SCHEDULES");
  assert.ok(sched["kalayang-CGK"]?.groups?.[0]?.dirs?.length === 2);
  assert.equal(sched["kalayang-CGK"].groups[0].dirs[0].hw, "±13 mnt");

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
  };
  try {
    const board = getStationBoard(kSt, lineById, { sec: 8 * 3600, dow: 2, d: 3, m: 12, y: 2026 });
    assert.equal(board.hasData, true);
    assert.equal(board.items.length, 2);
    assert.match(board.srcText, /Kalayang/);
    const toT3 = board.items.find((g) => g.dest.includes("Terminal 3"));
    assert.ok(toT3 && toT3.rows.length > 0);
    const trip = getDepartureTripStops(kSt, toT3.rows[0], toT3, { stationById: stById, lineById });
    assert.ok(trip && trip.stops.length === 3);
    assert.equal(trip.stops[0].station.id, "kalayang-st");
    assert.equal(trip.stops.at(-1).station.id, "kalayang-t3");
  } finally {
    globalThis.window = prevWindow;
  }
});

test("getDepartureTripStops locks Cisauk -> Tanah Abang and Nambo trips to valid corridor direction without off-direction stops or time jumps", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const pos = txt.lastIndexOf(marker);
    const eq = txt.indexOf("=", pos);
    return JSON.parse(txt.slice(eq + 1).replace(/;?\s*$/, ""));
  };
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const gapeka = loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA");
  const relasi = loadWin("../../js/relasi.js", "window.TRANSIT_RELASI");
  const timetables = loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES");

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_GAPEKA: gapeka,
    TRANSIT_RELASI: relasi,
    TRANSIT_TIMETABLES: timetables,
  };

  try {
    // 1. Kasus laporan pengguna: Cisauk (R09) 18:35 KA 1763 -> Tanah Abang (R01)
    const cisauk = byName("Cisauk");
    const cskBoard = getStationBoard(cisauk, lineById, { sec: 18 * 3600 + 30 * 60, dow: 2, d: 3, m: 12, y: 2026 });
    const thbGrp = cskBoard.allItems.find((g) => g.lineId === "krl-R" && g.dest === "Tanah Abang");
    assert.ok(thbGrp, "expected Cisauk -> Tanah Abang group");
    const r1763 = thbGrp.allRows.find((r) => r.tid === "1763");
    assert.ok(r1763 && r1763.time === "18:35", "expected KA 1763 at 18:35 from Cisauk");

    const trip1763 = getDepartureTripStops(cisauk, r1763, thbGrp, { stationById: stById, lineById });
    assert.ok(trip1763);
    assert.deepEqual(
      trip1763.stops.map((s) => s.station.name),
      [
        "Cisauk",
        "Serpong",
        "Rawa Buntu",
        "Sudimara",
        "Jurangmangu",
        "Pondok Ranji",
        "Kebayoran",
        "Palmerah",
        "Tanah Abang",
      ]
    );
    assert.equal(trip1763.stops.some((s) => s.station.name === "Cikoya"), false);
    for (let i = 1; i < trip1763.stops.length; i++) {
      const dt = trip1763.stops[i].sec - trip1763.stops[i - 1].sec;
      assert.ok(dt > 0 && dt <= 20 * 60, `unexpected hop ${dt}s at stop ${i}`);
    }
    assert.equal(trip1763.stops.at(-2).time, "19:09"); // Palmerah
    assert.ok(trip1763.stops.at(-1).sec < 19 * 3600 + 30 * 60, `Tanah Abang arrival too late: ${trip1763.stops.at(-1).time}`);

    // 2. Cikoya (R19) tampil pada posisi & jam benar di antara Maja (R20) dan Tigaraksa (R18) untuk kedua arah
    const maja = byName("Maja");
    const majaBoard = getStationBoard(maja, lineById, { sec: 17 * 3600 + 50 * 60, dow: 2, d: 3, m: 12, y: 2026 });
    const majaThbGrp = majaBoard.allItems.find((g) => g.lineId === "krl-R" && g.dest === "Tanah Abang");
    const maja1763 = majaThbGrp.allRows.find((r) => r.tid === "1763");
    const tripMaja1763 = getDepartureTripStops(maja, maja1763, majaThbGrp, { stationById: stById, lineById });
    assert.deepEqual(
      tripMaja1763.stops.slice(0, 3).map((s) => [s.station.name, s.time]),
      [
        ["Maja", "17:54"],
        ["Cikoya", "17:57"],
        ["Tigaraksa", "18:02"],
      ]
    );

    const thb = byName("Tanah Abang");
    const thbBoard = getStationBoard(thb, lineById, { sec: 4 * 3600 + 45 * 60, dow: 2, d: 3, m: 12, y: 2026 });
    const rkGrp = thbBoard.allItems.find((g) => g.lineId === "krl-R" && g.dest === "Rangkasbitung");
    const r1608 = rkGrp.allRows.find((r) => r.tid === "1608");
    const trip1608 = getDepartureTripStops(thb, r1608, rkGrp, { stationById: stById, lineById });
    const ckyIdx = trip1608.stops.findIndex((s) => s.station.name === "Cikoya");
    assert.ok(ckyIdx > 0);
    assert.equal(trip1608.stops[ckyIdx - 1].station.name, "Tigaraksa");
    assert.equal(trip1608.stops[ckyIdx + 1].station.name, "Maja");
    assert.equal(trip1608.stops[ckyIdx].time, "06:07");

    // 3. Cabang Nambo (Pondok Rajeg b23) konsisten di antara Cibinong & Citayam, tanpa lompatan 240 menit
    const nambo = byName("Nambo");
    const nmoBoard = getStationBoard(nambo, lineById, { sec: 5 * 3600, dow: 2, d: 3, m: 12, y: 2026 });
    const nmoJakk = nmoBoard.allItems.find((g) => g.lineId === "krl-B" && g.dest === "Jakarta Kota");
    const r1501 = nmoJakk.allRows.find((r) => r.tid === "1501");
    const trip1501 = getDepartureTripStops(nambo, r1501, nmoJakk, { stationById: stById, lineById });
    assert.deepEqual(
      trip1501.stops.slice(0, 4).map((s) => [s.station.name, s.time]),
      [
        ["Nambo", "04:55"],
        ["Cibinong", "05:06"],
        ["Pondok Rajeg", "05:10"],
        ["Citayam", "05:17"],
      ]
    );
    for (let i = 1; i < trip1501.stops.length; i++) {
      const dt = trip1501.stops[i].sec - trip1501.stops[i - 1].sec;
      assert.ok(dt > 0 && dt <= 20 * 60, `unexpected Nambo hop ${dt}s at stop ${i}`);
    }

    // 4. Proteksi defensif: jika data Gapeka korup menyisipkan stasiun di luar arah (Cikoya 21:54) atau KA/tujuan lain,
    //    getDepartureTripStops tetap mengunci segmen Cisauk -> Tanah Abang secara valid.
    globalThis.window = {
      TRANSIT_GAPEKA: {
        lintas: { rangkasbitung: { line: "krl-R", name: "Rangkasbitung" } },
        stations: {
          [cisauk.id]: [{ l: "rangkasbitung", d: "Tanah Abang", r: [[1115, "1763"]] }],
          [byName("Serpong").id]: [{ l: "rangkasbitung", d: "Tanah Abang", r: [[1120, "1763"]] }],
          [byName("Palmerah").id]: [{ l: "rangkasbitung", d: "Tanah Abang", r: [[1149, "1763"]] }],
          "g26-cky": [{ l: "rangkasbitung", d: "Tanah Abang", r: [[1314, "1763"]] }],
          [byName("Maja").id]: [{ l: "rangkasbitung", d: "Rangkasbitung", r: [[1155, "1763"]] }],
        },
      },
      TRANSIT_RELASI: {},
      TRANSIT_TIMETABLES: {},
    };
    const guarded = getDepartureTripStops(
      cisauk,
      { tid: "1763", depSec: 1115 * 60 },
      { lineId: "krl-R", dest: "Tanah Abang" },
      { stationById: stById, lineById }
    );
    assert.ok(guarded);
    assert.deepEqual(
      guarded.stops.map((s) => s.station.name),
      ["Cisauk", "Serpong", "Palmerah", "Tanah Abang"]
    );
    assert.equal(guarded.stops.some((s) => s.station.name === "Cikoya" || s.station.name === "Maja"), false);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("MRT Jakarta and Kalayang official schedules match operator endpoints and per-station weekday/weekend counts", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const pos = txt.lastIndexOf(marker);
    const eq = txt.indexOf("=", pos);
    return JSON.parse(txt.slice(eq + 1).replace(/;?\s*$/, ""));
  };
  const sched = loadWin("../../js/schedules.js", "window.TRANSIT_SCHEDULES");
  const timetables = loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES");
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));

  // Official srcUrls present for all active modes
  assert.equal(sched["mrt-M"].srcUrl, "https://jakartamrt.co.id/jadwal-keberangkatan");
  assert.equal(sched["kalayang-CGK"].srcUrl, "https://airportskytrain.angkasapura2.co.id/skytrain/home/display/0/1");
  assert.equal(sched["krl-B"].srcUrl, "https://www.kci.id/layanan/info-pelanggan/jadwalcommuterline-gapeka2026");
  assert.equal(sched["kalayang-CGK"].groups[0].dirs[0].first, "04:27");
  assert.equal(sched["kalayang-CGK"].groups[0].dirs[0].last, "00:10+1");

  const prevWindow = globalThis.window;
  globalThis.window = { TRANSIT_TIMETABLES: timetables };
  try {
    const lebakBulus = stById["6577753463"];
    const wdBoard = getStationBoard(lebakBulus, lineById, { sec: 8 * 3600, dow: 3, d: 2, m: 12, y: 2026 });
    const weBoard = getStationBoard(lebakBulus, lineById, { sec: 8 * 3600, dow: 0, d: 6, m: 12, y: 2026 });
    assert.match(wdBoard.srcText, /jakartamrt\.co\.id\/jadwal-keberangkatan/);
    assert.equal(wdBoard.allItems[0].totalCount, 142);
    assert.equal(weBoard.allItems[0].totalCount, 109);

    const kSt = stById["kalayang-st"];
    const kBoard = getStationBoard(kSt, lineById, { sec: 5 * 3600, dow: 3, d: 2, m: 12, y: 2026 });
    assert.match(kBoard.srcText, /airportskytrain\.angkasapura2\.co\.id/);
    const kToT3 = kBoard.allItems.find((g) => g.dest.includes("Terminal 3"));
    assert.equal(kToT3.firstTime, "04:31");
  } finally {
    globalThis.window = prevWindow;
  }
});

test("findRouteOptions prevents Full Racket loop leak, deduplicates options, and keeps cross-mode detours non-loop", () => {
  const jkt = { sec: 9 * 3600, dow: 5 };
  const blokM = byName("Blok M BCA");
  const bekasi = byName("Bekasi");
  const karawang = byName("Karawang");
  const duri = byName("Duri");
  const bogor = byName("Bogor");

  for (const dest of [bekasi, karawang]) {
    const opts = findRouteOptions(data, blokM.id, dest.id, jkt);
    const nonLoop = opts.filter((o) => !o.isLoopAlt);
    const loop = opts.filter((o) => o.isLoopAlt);

    assert.ok(nonLoop.length >= 1, `expected non-loop option for Blok M -> ${dest.name}`);
    assert.ok(loop.length >= 1, `expected loop option for Blok M -> ${dest.name}`);
    assert.equal(
      nonLoop.some((o) => o.isFullRacket),
      false,
      `Full Racket leaked into non-loop options for Blok M -> ${dest.name}`
    );

    const keys = opts.map((o) => {
      const chain = o.legs
        .filter((s) => s.type === "ride")
        .map((s) => s.line.id)
        .join(">");
      return `${chain}|${o.viaLabel || ""}|${o.isLoopAlt ? 1 : 0}`;
    });
    assert.equal(new Set(keys).size, keys.length, `duplicate options found for Blok M -> ${dest.name}`);
  }

  const duriBogor = findRouteOptions(data, duri.id, bogor.id, jkt);
  assert.ok(duriBogor.length >= 1);
  for (const opt of duriBogor) {
    const rideIds = opt.legs.filter((s) => s.type === "ride").map((s) => s.line.id);
    if (rideIds.some((id) => id.startsWith("lrt-"))) {
      assert.equal(opt.isLoopAlt, false, "non-loop cross-mode LRT detour must not be marked isLoopAlt");
    }
  }
});

test("scheduleRoute resolves boarding platform per ride leg including Cikarang via branches", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    const opts = findRouteOptions(data, byName("Blok M BCA").id, byName("Karawang").id, {
      sec: 5 * 3600,
      dow: 0,
    });
    const direct = opts.find((o) => !o.isLoopAlt);
    assert.ok(direct);
    const rides = direct.legs.filter((l) => l.type === "ride");
    assert.equal(rides[0].platform, "Peron 3");
    assert.ok(rides[1].platform, "expected KRL boarding platform on scheduled leg");
    assert.equal(rides[2].platform, "Jalur 5");
  } finally {
    globalThis.window = prevWindow;
  }
});

test("scheduleTimeFilter stays isolated on departure clicks across anytime and period modes", () => {
  const sampleSlot = { departSec: 13 * 3600 + 25 * 60, arriveSec: 14 * 3600 + 5 * 60 };

  for (const filter of ["any", "pagi", "siang", "sore", "malam"]) {
    const next = applyScheduleDepartureClick(filter, sampleSlot);
    assert.equal(next.scheduleTimeFilter, filter, `click must not overwrite ${filter}`);
    assert.deepEqual(next.pickedDeparture, {
      departSec: sampleSlot.departSec,
      arriveSec: sampleSlot.arriveSec,
    });
  }

  assert.equal(isSchedulePeriod("pagi"), true);
  assert.equal(isSchedulePeriod("malam"), true);
  assert.equal(isSchedulePeriod("any"), false);
  assert.equal(isSchedulePeriod("08:30"), false);

  assert.equal(resolveScheduleFilterSec("any", { isToday: true, nowSec: 10 * 3600 }), 4 * 3600);
  assert.equal(resolveScheduleFilterSec("siang", { isToday: true, nowSec: 10 * 3600 }), 11 * 3600);
  assert.equal(resolveScheduleFilterSec("malam", { isToday: true, nowSec: 10 * 3600 }), 19 * 3600);
  assert.equal(resolveScheduleFilterSec("07:45", { isToday: true, nowSec: 10 * 3600 }), 7 * 3600 + 45 * 60);
  assert.equal(resolveScheduleFilterSec("", { isToday: true, nowSec: 9 * 3600 + 15 * 60 }), 9 * 3600 + 15 * 60);
  assert.equal(resolveScheduleFilterSec("", { isToday: false, nowSec: 9 * 3600 + 15 * 60 }), 4 * 3600);

  // Perjalanan lewat tengah malam (00:10) tetap dikelompokkan sebagai malam
  assert.equal(matchesSchedulePeriod(23 * 3600 + 50 * 60, "malam"), true);
  assert.equal(matchesSchedulePeriod(10 * 60, "malam"), true);
  assert.equal(matchesSchedulePeriod(10 * 60, "pagi"), false);
});

test("activeTrackingSession stays isolated from GPS updates and schedule filter changes, and preserves progress on low GPS accuracy", () => {
  const from = byName("Lebak Bulus");
  const to = byName("Bundaran HI");
  const baseRoute = findRoute(data, from.id, to.id);
  assert.ok(baseRoute);

  const session = createTrackingSession(
    {
      ...baseRoute,
      departSec: 8 * 3600,
      departTime: "08:00",
      arriveSec: 8 * 3600 + 26 * 60,
      arriveTime: "08:26",
    },
    { startedAt: 1700000000000, isFollowingMap: true }
  );

  assert.ok(session.lockedTripId);
  assert.equal(session.departureTime, "08:00");
  assert.equal(session.startedAt, 1700000000000);
  assert.equal(session.isFollowingMap, true);
  assert.ok(Array.isArray(session.legTimings) && session.legTimings.length === 1);

  // Simulasi filter jadwal aktif saat tracking berjalan
  let scheduleTimeFilter = "sore";

  // GPS akurat di sekitar Blok M BCA (stasiun tengah MRT)
  const blokM = byName("Blok M");
  const p1 = evaluateTrackingProgress(
    session,
    { lat: blokM.lat, lng: blokM.lng, accuracy: 25, timestamp: 1700000600000 },
    null,
    8 * 3600 + 12 * 60
  );
  assert.equal(p1.signalStatus, "good");
  assert.equal(p1.lockedTripId, session.lockedTripId);
  assert.equal(p1.currentStop.station.id, blokM.id);
  assert.ok(p1.passedStopIndex > 0);
  assert.ok(p1.remainingMinutes > 0 && p1.remainingMinutes <= 26);
  // scheduleTimeFilter tetap utuh meski GPS diupdate
  assert.equal(scheduleTimeFilter, "sore");

  // Pengguna mengubah filter jadwal ke "malam" & klik jadwal lain; sesi tracking tidak ikut berubah
  scheduleTimeFilter = "malam";
  const clickRes = applyScheduleDepartureClick(scheduleTimeFilter, {
    departSec: 20 * 3600,
    arriveSec: 20 * 3600 + 26 * 60,
  });
  assert.equal(clickRes.scheduleTimeFilter, "malam");

  // Masuk terowongan MRT bawah tanah (akurasi GPS buruk > 150m): progres stasiun terakhir dipertahankan
  const pLow = evaluateTrackingProgress(
    session,
    { lat: from.lat, lng: from.lng, accuracy: GPS_LOW_ACCURACY_METERS + 300, timestamp: 1700000700000 },
    p1,
    8 * 3600 + 14 * 60
  );
  assert.equal(pLow.signalStatus, "low");
  assert.equal(pLow.passedStopIndex, p1.passedStopIndex);
  assert.equal(pLow.currentStop.station.id, blokM.id);
  assert.equal(pLow.nextStop.station.id, p1.nextStop.station.id);
  assert.equal(pLow.lockedTripId, session.lockedTripId);
});

test("midnight-crossing tracking computes non-negative relative timings and ETA without 24h jump", () => {
  const lebak = byName("Lebak Bulus");
  const blokM = byName("Blok M");
  const dukuh = byName("Dukuh Atas");
  const hi = byName("Bundaran HI");

  // Trip malam 23:45 -> 00:20 (lintas tengah malam)
  const nightRoute = {
    from: lebak,
    to: hi,
    sameStation: false,
    viaLabel: "Langsung",
    departSec: 23 * 3600 + 45 * 60,
    departTime: "23:45",
    arriveSec: 20 * 60, // sengaja wrap 00:20 (< departSec) untuk uji unwrap
    arriveTime: "00:20",
    legs: [
      {
        type: "ride",
        line: lineById["mrt-M"],
        departSec: 23 * 3600 + 45 * 60,
        departTime: "23:45",
        arriveSec: 20 * 60,
        arriveTime: "00:20",
        minutes: 35,
        stops: [lebak, blokM, dukuh, hi],
        stopTimes: [
          { sec: 23 * 3600 + 45 * 60, time: "23:45" },
          { sec: 23 * 3600 + 55 * 60, time: "23:55" },
          { sec: 5 * 60, time: "00:05" },
          { sec: 20 * 60, time: "00:20" },
        ],
      },
    ],
  };

  assert.equal(resolveRelativeTripSec(5 * 60, 23 * 3600 + 45 * 60), 24 * 3600 + 5 * 60);

  const session = createTrackingSession(nightRoute, { startedAt: 1700000000000 });
  assert.equal(session.arriveSec, 24 * 3600 + 20 * 60);
  assert.deepEqual(
    session.stops.map((s) => s.relMinutes),
    [0, 10, 20, 35]
  );

  // Pukul 00:05 WIB di Dukuh Atas: sisa waktu 15 menit, ETA 00:20 (tidak negatif / tidak lompat)
  const prog = evaluateTrackingProgress(
    session,
    { lat: dukuh.lat, lng: dukuh.lng, accuracy: 20, timestamp: 1700001200000 },
    null,
    5 * 60
  );
  assert.equal(prog.signalStatus, "good");
  assert.equal(prog.currentStop.station.id, dukuh.id);
  assert.equal(prog.remainingStops, 1);
  assert.equal(prog.remainingMinutes, 15);
  assert.equal(prog.etaTime, "00:20");
});

test("resolveTrackableRoute locks nearest-to-now departure in anytime mode and blocks non-today or stale/far schedules", () => {
  const from = byName("Lebak Bulus");
  const to = byName("Bundaran HI");
  const baseRoute = findRoute(data, from.id, to.id);
  assert.ok(baseRoute);

  const makeSlot = (depH, depM, durM = 26, extra = {}) => {
    const depSec = depH * 3600 + depM * 60;
    const arrSec = depSec + durM * 60;
    const pad = (n) => String(n).padStart(2, "0");
    return {
      ...baseRoute,
      departSec: depSec,
      departTime: `${pad(depH)}:${pad(depM)}`,
      arriveSec: arrSec,
      arriveTime: `${pad(Math.floor(arrSec / 3600) % 24)}:${pad(Math.floor(arrSec / 60) % 60)}`,
      totalMinutes: durM,
      ...extra,
    };
  };

  const slot0500 = makeSlot(5, 0);
  const slot1405 = makeSlot(14, 5);
  const slot1420 = makeSlot(14, 20);
  const slot2100 = makeSlot(21, 0);
  const dayDeps = [slot0500, slot1405, slot1420, slot2100];

  // 1. Mode "any" pada pukul 14:12 -> pilih 14:20 (terdekat & relevan), BUKAN 05:00 hipotetis
  const now1412 = { sec: 14 * 3600 + 12 * 60, dow: 2, d: 7, m: 12, y: 2026 };
  const anyRes = resolveTrackableRoute(slot0500, {
    scheduleTimeFilter: "any",
    isToday: true,
    dayDepartures: dayDeps,
    now: now1412,
  });
  assert.equal(anyRes.canTrack, true);
  assert.equal(anyRes.resolvedFromAnytime, true);
  assert.equal(anyRes.targetRoute.departTime, "14:20");

  // Konsistensi ID trip antara tombol tiket & activeTrackingSession
  const session = createTrackingSession(anyRes.targetRoute, { startedAt: 1700000000000 });
  assert.equal(getTrackingTripId(anyRes.targetRoute), session.lockedTripId);

  // 2. Jadwal besok / bukan hari ini -> diblokir dengan alasan jelas
  const tomorrowRes = resolveTrackableRoute(slot1420, {
    scheduleTimeFilter: "any",
    isToday: false,
    dayDepartures: dayDeps,
    now: now1412,
  });
  assert.equal(tomorrowRes.canTrack, false);
  assert.equal(tomorrowRes.targetRoute, null);
  assert.match(tomorrowRes.reason, /hari ini/i);

  // 3. Jadwal hari ini yang sudah lewat jauh (05:00 saat jam 14:12) -> diblokir
  const staleRes = resolveTrackableRoute(slot0500, {
    scheduleTimeFilter: "pagi",
    isToday: true,
    dayDepartures: dayDeps,
    now: now1412,
  });
  assert.equal(staleRes.canTrack, false);
  assert.match(staleRes.reason, /lewat/i);

  // 4. Jadwal terlalu jauh dari jam sekarang (21:00 saat jam 14:12) -> diblokir
  const farRes = resolveTrackableRoute(slot2100, {
    scheduleTimeFilter: "21:00",
    isToday: true,
    dayDepartures: dayDeps,
    now: now1412,
  });
  assert.equal(farRes.canTrack, false);
  assert.match(farRes.reason, /jauh/i);

  // 5. Jadwal dekat jam sekarang (14:20 saat jam 14:12) -> diizinkan langsung
  const validRes = resolveTrackableRoute(slot1420, {
    scheduleTimeFilter: "14:20",
    isToday: true,
    dayDepartures: dayDeps,
    now: now1412,
  });
  assert.equal(validRes.canTrack, true);
  assert.equal(validRes.resolvedFromAnytime, false);
  assert.equal(validRes.targetRoute.departTime, "14:20");
});

test("evaluateTrackingProgress triggers auto-stop within 250m of destination on valid GPS, and blocks auto-stop on low signal or outside radius", () => {
  const from = byName("Lebak Bulus");
  const to = byName("Bundaran HI");
  const baseRoute = findRoute(data, from.id, to.id);
  assert.ok(baseRoute);

  const session = createTrackingSession(
    {
      ...baseRoute,
      departSec: 9 * 3600,
      departTime: "09:00",
      arriveSec: 9 * 3600 + 26 * 60,
      arriveTime: "09:26",
    },
    { startedAt: 1700000000000, isFollowingMap: true }
  );

  let scheduleTimeFilter = "any";

  // 1. Posisi masih ~500m di selatan Bundaran HI (di luar radius 250m) -> TIDAK auto-stop
  const outsideDest = { lat: to.lat - 0.0045, lng: to.lng, accuracy: 20, timestamp: 1700001000000 };
  const pOutside = evaluateTrackingProgress(session, outsideDest, null, 9 * 3600 + 22 * 60);
  assert.equal(pOutside.signalStatus, "good");
  assert.ok(pOutside.distanceToDestinationMeters > 250);
  assert.equal(pOutside.isArrived, false);
  assert.equal(pOutside.shouldAutoStop, false);

  // 2. Sinyal GPS rendah (accuracy > 150m) meski koordinat tepat di stasiun tujuan -> TIDAK auto-stop
  const lowSigAtDest = {
    lat: to.lat,
    lng: to.lng,
    accuracy: GPS_LOW_ACCURACY_METERS + 200,
    timestamp: 1700001100000,
  };
  const pLow = evaluateTrackingProgress(session, lowSigAtDest, pOutside, 9 * 3600 + 24 * 60);
  assert.equal(pLow.signalStatus, "low");
  assert.equal(pLow.isArrived, false);
  assert.equal(pLow.shouldAutoStop, false);
  assert.equal(pLow.passedStopIndex, pOutside.passedStopIndex);

  // 3. Akurasi valid & masuk radius <= 250m dari Bundaran HI (~110m) -> memicu auto-stop
  const insideDest = { lat: to.lat - 0.001, lng: to.lng, accuracy: 18, timestamp: 1700001200000 };
  const pArrived = evaluateTrackingProgress(session, insideDest, pLow, 9 * 3600 + 26 * 60);
  assert.equal(pArrived.signalStatus, "good");
  assert.ok(pArrived.distanceToDestinationMeters <= 250);
  assert.equal(pArrived.isArrived, true);
  assert.equal(pArrived.shouldAutoStop, true);
  assert.equal(pArrived.arrivedStationName, to.name);
  assert.equal(pArrived.remainingStops, 0);
  assert.equal(pArrived.remainingMinutes, 0);
  // Filter jadwal tetap utuh setelah auto-stop
  assert.equal(scheduleTimeFilter, "any");
});

test("Quick Onboard detects nearest station within 1.5km, separates via Pasar Senen vs via Manggarai, and builds tracking route", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const bekasi = byName("Bekasi");
  assert.ok(bekasi);

  // 1. Deteksi stasiun terdekat: dekat Bekasi (~100m) -> ok; jauh (> 1.5km) -> tooFar
  const nearRes = findQuickOnboardStation(data.stations, bekasi.lat + 0.0009, bekasi.lng);
  assert.equal(nearRes.ok, true);
  assert.equal(nearRes.tooFar, false);
  assert.equal(nearRes.station.id, bekasi.id);
  assert.ok(nearRes.meters <= 200);

  const farRes = findQuickOnboardStation(data.stations, -6.5, 107.2);
  assert.equal(farRes.ok, false);
  assert.equal(farRes.tooFar, true);
  assert.match(farRes.reason, /terlalu jauh/i);

  // 2. Opsi arah di Stasiun Bekasi pukul 07:30 WIB: membedakan via Pasar Senen vs via Manggarai
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
  };
  try {
    const now0730 = { sec: 7 * 3600 + 30 * 60, dow: 2, d: 7, m: 12, y: 2026 };
    const options = getQuickOnboardOptions(bekasi, {
      stationById: stById,
      lineById,
      now: now0730,
    });
    assert.ok(options.length >= 2, `expected multiple onboard options at Bekasi, got ${options.length}`);

    const viaPse = options.find((o) => o.lineId === "krl-C" && o.viaLabel === "via Pasar Senen");
    const viaMri = options.find((o) => o.lineId === "krl-C" && o.viaLabel === "via Manggarai");
    assert.ok(viaPse, "expected Kampung Bandan option via Pasar Senen");
    assert.ok(viaMri, "expected Kampung Bandan option via Manggarai");
    assert.ok(Math.abs(viaPse.deltaMinutes) <= 15, `expected near-now departure for via Pasar Senen, got ${viaPse.deltaMinutes}m`);
    assert.ok(Math.abs(viaMri.deltaMinutes) <= 15, `expected near-now departure for via Manggarai, got ${viaMri.deltaMinutes}m`);

    // 3. Bangun rute tracking default (ke terminus) maupun stasiun turun pilihan & mulai sesi tracking
    const fullRoute = buildQuickOnboardRoute(viaMri);
    assert.ok(fullRoute);
    assert.equal(fullRoute.from.id, bekasi.id);
    assert.equal(fullRoute.viaLabel, "via Manggarai");
    assert.equal(fullRoute.departTime, viaMri.departureTime);

    const manggarai = byName("Manggarai");
    const shortRoute = buildQuickOnboardRoute(viaMri, manggarai.id);
    assert.ok(shortRoute);
    assert.equal(shortRoute.from.id, bekasi.id);
    assert.equal(shortRoute.to.id, manggarai.id);
    assert.ok(shortRoute.legs[0].stops.length < fullRoute.legs[0].stops.length);

    const session = createTrackingSession(shortRoute, { startedAt: 1700000000000 });
    assert.ok(session && session.lockedTripId);
    assert.equal(session.departureTime, viaMri.departureTime);

    // Auto-stop bekerja saat tiba di Manggarai
    const arrived = evaluateTrackingProgress(
      session,
      { lat: manggarai.lat, lng: manggarai.lng, accuracy: 20, timestamp: 1700001800000 },
      null,
      session.arriveSec
    );
    assert.equal(arrived.shouldAutoStop, true);
    assert.equal(arrived.arrivedStationName, "Manggarai");
  } finally {
    globalThis.window = prevWindow;
  }
});

test("Quick Onboard detects multi-station TOD cluster at Sudirman / Dukuh Atas in distance order with per-mode direction options", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const sudirman = data.stations.find((s) => s.mode === "krl" && s.name === "Sudirman");
  const bniCity = data.stations.find((s) => s.mode === "krl" && s.name === "BNI City");
  const dukuhMrt = data.stations.find((s) => s.mode === "mrt" && s.name.includes("Dukuh Atas"));
  const dukuhLrt = data.stations.find((s) => s.mode === "lrt-jabodebek" && s.name.includes("Dukuh Atas"));
  assert.ok(sudirman && bniCity && dukuhMrt && dukuhLrt);

  // Koordinat di tengah kawasan TOD Dukuh Atas / Sudirman (sekitar jembatan penyeberangan Sudirman <-> Dukuh Atas)
  const hubLat = (sudirman.lat + dukuhMrt.lat + bniCity.lat + dukuhLrt.lat) / 4;
  const hubLng = (sudirman.lng + dukuhMrt.lng + bniCity.lng + dukuhLrt.lng) / 4;

  const detected = findQuickOnboardStation(data.stations, hubLat, hubLng);
  assert.equal(detected.ok, true);
  assert.ok(
    detected.nearbyStations.length >= 3 && detected.nearbyStations.length <= 6,
    `expected 3..6 hub stations, got ${detected.nearbyStations.length}`
  );
  // Stasiun pertama selalu menjadi stasiun aktif default & terurut dari yang terdekat
  assert.equal(detected.station.id, detected.nearbyStations[0].station.id);
  for (let i = 1; i < detected.nearbyStations.length; i++) {
    assert.ok(
      detected.nearbyStations[i].meters >= detected.nearbyStations[i - 1].meters,
      "nearbyStations must be sorted ascending by distance"
    );
  }
  const detectedModes = new Set(detected.nearbyStations.map((x) => x.modeLabel));
  assert.ok(detectedModes.has("KRL"), "expected KRL station in Sudirman/Dukuh Atas cluster");
  assert.ok(detectedModes.has("MRT"), "expected MRT station in Sudirman/Dukuh Atas cluster");
  assert.ok(detectedModes.has("LRT"), "expected LRT station in Sudirman/Dukuh Atas cluster");

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
  };
  try {
    const now0800 = { sec: 8 * 3600, dow: 2, d: 7, m: 12, y: 2026 };
    for (const item of detected.nearbyStations) {
      const opts = getQuickOnboardOptions(item.station, {
        stationById: stById,
        lineById,
        now: now0800,
      });
      assert.ok(opts.length >= 1, `expected active direction options for ${item.station.name} (${item.modeLabel})`);
    }
  } finally {
    globalThis.window = prevWindow;
  }
});

test("Smart Transit Handoff triggers firm prompts when approaching and at transit station (<= 350m) with upcoming departures", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const sudirman = data.stations.find((s) => s.mode === "krl" && s.name === "Sudirman");
  const tanahAbang = byName("Tanah Abang");
  const serpong = byName("Serpong");
  assert.ok(sudirman && tanahAbang && serpong);

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    const now1700 = { sec: 17 * 3600, dow: 2, d: 7, m: 12, y: 2026 };
    const opts = findRouteOptions(data, sudirman.id, serpong.id, now1700);
    assert.ok(opts.length >= 1, "expected Sudirman -> Serpong route via Tanah Abang");
    const route = opts[0];
    const session = createTrackingSession(route, { startedAt: 1700000000000 });
    assert.equal(session.transfers.length, 1);
    const transfer = session.transfers[0];
    assert.equal(transfer.transitStationName, "Tanah Abang");

    // 1. Mendekati Tanah Abang (~700m di arah BNI City -> Tanah Abang)
    const bniCity = byName("BNI City");
    const approachLat = tanahAbang.lat + (bniCity.lat - tanahAbang.lat) * 0.45;
    const approachLng = tanahAbang.lng + (bniCity.lng - tanahAbang.lng) * 0.45;
    const approachDist = haversineMeters({ lat: approachLat, lng: approachLng }, tanahAbang);
    assert.ok(approachDist > GPS_TRANSIT_RADIUS_METERS && approachDist <= 1500);

    const pApproach = evaluateTrackingProgress(
      session,
      { lat: approachLat, lng: approachLng, accuracy: 20, timestamp: 1700000100000 },
      null,
      17 * 3600 + 8 * 60
    );
    assert.ok(pApproach.transitHandoff);
    assert.equal(pApproach.transitHandoff.phase, "approaching");
    assert.equal(pApproach.transitHandoff.shouldAutoConfirm, false);
    assert.equal(
      pApproach.transitHandoff.promptText,
      `Menuju Tanah Abang — siap transit ke ${transfer.nextLegLabel}?`
    );
    assert.doesNotMatch(pApproach.transitHandoff.promptText, /sebentar lagi|sudah/i);

    // 2. Berada di Stasiun Tanah Abang (radius <= 350m, mis. ~120m)
    const atStationLat = tanahAbang.lat + 0.0009;
    const atStationLng = tanahAbang.lng;
    assert.ok(haversineMeters({ lat: atStationLat, lng: atStationLng }, tanahAbang) <= GPS_TRANSIT_RADIUS_METERS);

    const pAtStation = evaluateTrackingProgress(
      session,
      { lat: atStationLat, lng: atStationLng, accuracy: 18, timestamp: 1700000200000 },
      pApproach,
      17 * 3600 + 10 * 60
    );
    assert.ok(pAtStation.transitHandoff);
    assert.equal(pAtStation.transitHandoff.phase, "at_station");
    assert.equal(pAtStation.transitHandoff.shouldAutoConfirm, false);
    assert.equal(
      pAtStation.transitHandoff.promptText,
      `Di Tanah Abang — lanjut ke ${transfer.nextLegLabel}?`
    );
    assert.doesNotMatch(pAtStation.transitHandoff.promptText, /sebentar lagi|sudah/i);

    // 3. Jadwal keberangkatan terdekat leg lanjutan (2-3 jadwal) + 1x tap konfirmasi manual
    const nextDeps = getTransitHandoffDepartures(transfer, {
      stationById: stById,
      lineById,
      now: { sec: 17 * 3600 + 10 * 60, dow: 2, d: 7, m: 12, y: 2026 },
      limit: 3,
    });
    assert.ok(nextDeps.length >= 2 && nextDeps.length <= 3, `expected 2-3 upcoming departures, got ${nextDeps.length}`);

    const picked = nextDeps[0];
    const manualSession = confirmTransitHandoff(session, transfer.transferIndex, picked, {
      mode: "manual",
      confirmedAt: 1700000210000,
    });
    assert.equal(manualSession.confirmedTransfers[0].mode, "manual");
    assert.equal(manualSession.confirmedTransfers[0].departTime, picked.departTime);
    assert.equal(
      manualSession.confirmedTransfers[0].statusText,
      `Berangkat dari Tanah Abang ke ${transfer.nextLegLabel}.`
    );
  } finally {
    globalThis.window = prevWindow;
  }
});

test("Smart Transit Handoff holds on platform jitter/low GPS, auto-confirms when departing toward next leg's first stop, and detects hub transit for Quick Onboard", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const sudirman = data.stations.find((s) => s.mode === "krl" && s.name === "Sudirman");
  const tanahAbang = byName("Tanah Abang");
  const palmerah = byName("Palmerah");
  const serpong = byName("Serpong");
  assert.ok(sudirman && tanahAbang && palmerah && serpong);

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    const now1700 = { sec: 17 * 3600, dow: 2, d: 7, m: 12, y: 2026 };
    const route = findRouteOptions(data, sudirman.id, serpong.id, now1700)[0];
    const session = createTrackingSession(route, { startedAt: 1700000000000 });
    const transfer = session.transfers[0];
    assert.equal(transfer.nextLegFirstStop.id, palmerah.id);

    // 1. Tiba di peron Tanah Abang (<= 350m) lalu jitter berpindah peron (tetap <= 350m ke arah Palmerah) -> TIDAK memicu keberangkatan palsu
    const pAt = evaluateTrackingProgress(
      session,
      { lat: tanahAbang.lat, lng: tanahAbang.lng, accuracy: 15, timestamp: 1700000200000 },
      null,
      17 * 3600 + 10 * 60
    );
    assert.equal(pAt.transitHandoff.phase, "at_station");
    assert.equal(pAt.transitHandoff.shouldAutoConfirm, false);

    // Jitter ~220m ke arah Palmerah (masih <= 350m di area stasiun/peron)
    const segLen = haversineMeters(tanahAbang, palmerah);
    const fracInside = 220 / segLen;
    const jitterInside = {
      lat: tanahAbang.lat + (palmerah.lat - tanahAbang.lat) * fracInside,
      lng: tanahAbang.lng + (palmerah.lng - tanahAbang.lng) * fracInside,
      accuracy: 25,
      timestamp: 1700000260000,
    };
    assert.ok(haversineMeters(jitterInside, tanahAbang) <= GPS_TRANSIT_RADIUS_METERS);
    const pJitter = evaluateTrackingProgress(session, jitterInside, pAt, 17 * 3600 + 11 * 60);
    assert.equal(pJitter.transitHandoff.phase, "at_station");
    assert.equal(pJitter.transitHandoff.shouldAutoConfirm, false);
    assert.equal(pJitter.passedStopIndex, transfer.stopIndex);

    // 2. Sinyal GPS rendah (> 150m) walau koordinat di luar 350m arah Palmerah -> TIDAK auto-confirm
    const fracDepart = 800 / segLen;
    const towardPalmerah = {
      lat: tanahAbang.lat + (palmerah.lat - tanahAbang.lat) * fracDepart,
      lng: tanahAbang.lng + (palmerah.lng - tanahAbang.lng) * fracDepart,
    };
    assert.ok(haversineMeters(towardPalmerah, tanahAbang) > GPS_TRANSIT_RADIUS_METERS);

    const pLowSig = evaluateTrackingProgress(
      session,
      { ...towardPalmerah, accuracy: GPS_LOW_ACCURACY_METERS + 120, timestamp: 1700000300000 },
      pJitter,
      17 * 3600 + 12 * 60
    );
    assert.equal(pLowSig.signalStatus, "low");
    assert.equal(pLowSig.transitHandoff.phase, "at_station");
    assert.equal(pLowSig.transitHandoff.shouldAutoConfirm, false);

    // 3. GPS valid bergerak menjauhi Tanah Abang (> 350m) menuju Palmerah -> auto-confirm leg lanjutan
    const departNowSec = 17 * 3600 + 15 * 60;
    const pDepart = evaluateTrackingProgress(
      session,
      { ...towardPalmerah, accuracy: 18, timestamp: 1700000400000 },
      pLowSig,
      departNowSec
    );
    assert.equal(pDepart.signalStatus, "good");
    assert.equal(pDepart.transitHandoff.phase, "auto_confirmed");
    assert.equal(pDepart.transitHandoff.shouldAutoConfirm, true);
    assert.equal(
      pDepart.transitHandoff.statusText,
      `Berangkat dari Tanah Abang ke ${transfer.nextLegLabel}.`
    );

    // Kunci jadwal keberangkatan terdekat dari waktu keberangkatan aktual & lanjutkan tracking
    const candDeps = getTransitHandoffDepartures(transfer, {
      stationById: stById,
      lineById,
      now: { sec: departNowSec, dow: 2, d: 7, m: 12, y: 2026 },
      limit: 5,
      includeRecentMinutes: 10,
    });
    const nearestDep = pickNearestTransitDeparture(candDeps, pDepart.transitHandoff.actualDepartSec);
    assert.ok(nearestDep && nearestDep.departTime);

    const confirmedSession = confirmTransitHandoff(session, transfer.transferIndex, nearestDep, {
      mode: "auto",
      nowSec: pDepart.transitHandoff.actualDepartSec,
    });
    assert.equal(confirmedSession.confirmedTransfers[0].mode, "auto");
    assert.equal(confirmedSession.confirmedTransfers[0].departTime, nearestDep.departTime);

    // Tracking berlanjut ke Palmerah lalu menuju tujuan akhir Serpong
    const pPalmerah = evaluateTrackingProgress(
      confirmedSession,
      { lat: palmerah.lat, lng: palmerah.lng, accuracy: 20, timestamp: 1700000700000 },
      pDepart,
      departNowSec + 5 * 60
    );
    assert.equal(pPalmerah.currentStop.station.id, palmerah.id);
    assert.equal(pPalmerah.transitHandoff.phase, "confirmed");
    assert.equal(
      pPalmerah.transitHandoff.statusText,
      `Berangkat dari Tanah Abang ke ${transfer.nextLegLabel}.`
    );

    // 4. Opsi transit cepat untuk sesi single-leg "Udah di kereta" di radius <= 300m dari hub (Tanah Abang)
    const quickOpts = getQuickOnboardOptions(sudirman, {
      stationById: stById,
      lineById,
      now: { sec: 17 * 3600, dow: 2, d: 7, m: 12, y: 2026 },
    });
    const viaThbOpt = quickOpts.find((o) =>
      o.stops.some((s) => s.station?.id === tanahAbang.id)
    );
    assert.ok(viaThbOpt, "expected Sudirman quick onboard option passing Tanah Abang");
    const singleLegRoute = buildQuickOnboardRoute(viaThbOpt);
    const singleSession = createTrackingSession(singleLegRoute, {
      startedAt: 1700000000000,
      isQuickOnboard: true,
    });

    // Di radius <= 300m dari Tanah Abang (~150m) -> muncul prompt transit cepat hub
    const nearThb = { lat: tanahAbang.lat + 0.0012, lng: tanahAbang.lng, accuracy: 20, timestamp: 1700000500000 };
    assert.ok(haversineMeters(nearThb, tanahAbang) <= GPS_HUB_TRANSIT_RADIUS_METERS);
    const pHub = evaluateTrackingProgress(singleSession, nearThb, null, 17 * 3600 + 8 * 60, {
      allStations: data.stations,
    });
    assert.ok(pHub.quickHubTransit);
    assert.equal(pHub.quickHubTransit.stationId, tanahAbang.id);
    assert.equal(pHub.quickHubTransit.promptText, "Transit di Tanah Abang? Pilih arah lanjutan.");

    // Di luar radius 300m (~600m) -> tidak muncul prompt hub
    const farFromHub = { lat: tanahAbang.lat + 0.0055, lng: tanahAbang.lng, accuracy: 20, timestamp: 1700000550000 };
    assert.ok(haversineMeters(farFromHub, tanahAbang) > GPS_HUB_TRANSIT_RADIUS_METERS);
    const pFar = evaluateTrackingProgress(singleSession, farFromHub, pHub, 17 * 3600 + 9 * 60, {
      allStations: data.stations,
    });
    assert.equal(pFar.quickHubTransit, null);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("snapPointToPolylines snaps GPS ~100m off track onto active polyline and falls back to raw coords beyond 250m", () => {
  // 1. Segmen lurus utara-selatan pada lintang Jakarta (-6.2000 -> -6.1900, lng 106.8200)
  const straightLine = [
    [-6.2, 106.82],
    [-6.19, 106.82],
  ];

  // Melenceng ~100m ke timur di tengah segmen (-6.1950, 106.8209) -> menempel tepat di garis (lng = 106.8200)
  const off100m = { lat: -6.195, lng: 106.8209 };
  const rawDist100 = haversineMeters(off100m, { lat: -6.195, lng: 106.82 });
  assert.ok(rawDist100 >= 90 && rawDist100 <= 115, `expected ~100m offset, got ${rawDist100}m`);

  const snapped = snapPointToPolylines(off100m, straightLine);
  assert.equal(snapped.snapped, true);
  assert.ok(Math.abs(snapped.lat - -6.195) < 1e-6);
  assert.ok(Math.abs(snapped.lng - 106.82) < 1e-6);
  assert.ok(snapped.distanceMeters >= 90 && snapped.distanceMeters <= 115);

  // Melenceng ~400m ke timur (> 250m toleransi) -> kembalikan koordinat GPS mentah apa adanya
  const off400m = { lat: -6.195, lng: 106.8236 };
  const rawDist400 = haversineMeters(off400m, { lat: -6.195, lng: 106.82 });
  assert.ok(rawDist400 > GPS_SNAP_TOLERANCE_METERS, `expected > 250m offset, got ${rawDist400}m`);

  const unsnapped = snapPointToPolylines(off400m, straightLine);
  assert.equal(unsnapped.snapped, false);
  assert.equal(unsnapped.lat, off400m.lat);
  assert.equal(unsnapped.lng, off400m.lng);
  assert.ok(unsnapped.distanceMeters > GPS_SNAP_TOLERANCE_METERS);

  // 2. Uji pada geometri rel nyata dari sesi live tracking (MRT Lebak Bulus -> Bundaran HI)
  const route = findRoute(data, byName("Lebak Bulus").id, byName("Bundaran HI").id);
  const session = createTrackingSession(route, { startedAt: 1700000000000 });
  assert.ok(Array.isArray(session.polylines) && session.polylines.length === 1);
  assert.equal(extractRoutePolylines(route).length, 1);

  const midTrackPt = session.polylines[0][Math.floor(session.polylines[0].length / 2)];
  const nearTrackFix = { lat: midTrackPt[0], lng: midTrackPt[1] + 0.0009 }; // ~100m timur rel
  const railSnap = snapPointToPolylines(nearTrackFix, session.polylines);
  assert.equal(railSnap.snapped, true);
  assert.ok(railSnap.distanceMeters <= GPS_SNAP_TOLERANCE_METERS);
  // Titik proyeksi harus menempel pada polyline (jarak titik hasil snap ke polyline < 1m)
  const recheck = snapPointToPolylines({ lat: railSnap.lat, lng: railSnap.lng }, session.polylines);
  assert.equal(recheck.snapped, true);
  assert.ok(recheck.distanceMeters <= 1);

  const farTrackFix = { lat: midTrackPt[0], lng: midTrackPt[1] + 0.0045 }; // ~500m timur rel
  const railFallback = snapPointToPolylines(farTrackFix, session.polylines);
  assert.equal(railFallback.snapped, false);
  assert.equal(railFallback.lat, farTrackFix.lat);
  assert.equal(railFallback.lng, farTrackFix.lng);
});

test("Quick Onboard disambiguates close past (<= 12m) vs upcoming schedules with trainId, terminus, and contrasting time labels", () => {
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const tanahAbang = byName("Tanah Abang");
  const serpong = byName("Serpong");
  const rangkas = byName("Rangkasbitung");
  assert.ok(tanahAbang && serpong && rangkas);

  // Format label waktu
  assert.deepEqual(formatQuickOnboardTimeStatus(-5), {
    kind: "past",
    label: "Lewat 5 mnt (jika kereta telat)",
  });
  assert.deepEqual(formatQuickOnboardTimeStatus(0), {
    kind: "now",
    label: "Berangkat sekarang",
  });
  assert.deepEqual(formatQuickOnboardTimeStatus(4), {
    kind: "upcoming",
    label: "Dlm 4 mnt",
  });

  // Simulasi jadwal rapat di Tanah Abang pukul 17:10:
  // - Rangkasbitung: KA 1702 lewat 5 mnt (17:05) + KA 1704 akan datang 4 mnt (17:14)
  // - Serpong: KA 1706 berangkat sekarang (17:10)
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_TIMETABLES: {},
    TRANSIT_GAPEKA: {
      lintas: { R: { line: "krl-R", name: "Commuter Line Rangkasbitung" } },
      stations: {
        [tanahAbang.id]: [
          {
            l: "R",
            d: "Rangkasbitung",
            r: [
              [17 * 60 + 5, "1702"],
              [17 * 60 + 14, "1704"],
            ],
          },
          {
            l: "R",
            d: "Serpong",
            r: [[17 * 60 + 10, "1706"]],
          },
        ],
      },
    },
    TRANSIT_RELASI: {},
  };
  try {
    const now1710 = { sec: 17 * 3600 + 10 * 60, dow: 2, d: 7, m: 12, y: 2026 };
    const options = getQuickOnboardOptions(tanahAbang, {
      stationById: stById,
      lineById,
      now: now1710,
    });

    const pastRk = options.find((o) => o.trainId === "1702");
    const nextRk = options.find((o) => o.trainId === "1704");
    const nowSrp = options.find((o) => o.trainId === "1706");

    assert.ok(pastRk, "expected recent past (<= 12m) option KA 1702 to stay selectable");
    assert.ok(nextRk, "expected upcoming option KA 1704");
    assert.ok(nowSrp, "expected departing-now option KA 1706");

    assert.equal(pastRk.terminusName, "Rangkasbitung");
    assert.equal(pastRk.timeStatusKind, "past");
    assert.equal(pastRk.timeStatus, "Lewat 5 mnt (jika kereta telat)");

    assert.equal(nextRk.terminusName, "Rangkasbitung");
    assert.equal(nextRk.timeStatusKind, "upcoming");
    assert.equal(nextRk.timeStatus, "Dlm 4 mnt");

    assert.equal(nowSrp.terminusName, "Serpong");
    assert.equal(nowSrp.timeStatusKind, "now");
    assert.equal(nowSrp.timeStatus, "Berangkat sekarang");
  } finally {
    globalThis.window = prevWindow;
  }
});

test("evaluateTrackingProgress calibrates delayOffsetMinutes within 200m of intermediate stop and adjusts real-time ETA for late and early trains", () => {
  const lebak = byName("Lebak Bulus");
  const blokM = byName("Blok M");
  const dukuh = byName("Dukuh Atas");
  const hi = byName("Bundaran HI");
  assert.ok(lebak && blokM && dukuh && hi);

  const scheduledRoute = {
    from: lebak,
    to: hi,
    sameStation: false,
    viaLabel: "Langsung",
    departSec: 8 * 3600,
    departTime: "08:00",
    arriveSec: 8 * 3600 + 26 * 60,
    arriveTime: "08:26",
    legs: [
      {
        type: "ride",
        line: lineById["mrt-M"],
        departSec: 8 * 3600,
        departTime: "08:00",
        arriveSec: 8 * 3600 + 26 * 60,
        arriveTime: "08:26",
        minutes: 26,
        stops: [lebak, blokM, dukuh, hi],
        stopTimes: [
          { sec: 8 * 3600, time: "08:00" },
          { sec: 8 * 3600 + 10 * 60, time: "08:10" },
          { sec: 8 * 3600 + 20 * 60, time: "08:20" },
          { sec: 8 * 3600 + 26 * 60, time: "08:26" },
        ],
      },
    ],
  };

  const session = createTrackingSession(scheduledRoute, { startedAt: 1700000000000 });

  // 1. Kereta terlambat +4 menit saat masuk radius <= 200m Blok M (jadwal 08:10, aktual 08:14)
  const nearBlokM = { lat: blokM.lat + 0.0005, lng: blokM.lng, accuracy: 20, timestamp: 1700000840000 };
  assert.ok(haversineMeters(nearBlokM, blokM) <= GPS_STATION_PASS_RADIUS_METERS);

  const pLate = evaluateTrackingProgress(session, nearBlokM, null, 8 * 3600 + 14 * 60);
  assert.equal(pLate.hasDelayCalibration, true);
  assert.equal(pLate.delayOffsetMinutes, 4);
  assert.equal(pLate.delayStatusLabel, "Estimasi +4 mnt dari jadwal 08:00");
  assert.equal(pLate.etaTime, "08:30"); // 08:26 + 4 mnt
  assert.equal(pLate.nextStopEtaTime, "08:24"); // Dukuh Atas 08:20 + 4 mnt
  assert.equal(pLate.remainingMinutes, 16);

  // 2. Kereta mengejar waktu dan tiba di Dukuh Atas 2 menit lebih cepat (jadwal 08:20, aktual 08:18)
  const nearDukuh = { lat: dukuh.lat, lng: dukuh.lng + 0.0004, accuracy: 18, timestamp: 1700001080000 };
  assert.ok(haversineMeters(nearDukuh, dukuh) <= GPS_STATION_PASS_RADIUS_METERS);

  const pEarly = evaluateTrackingProgress(session, nearDukuh, pLate, 8 * 3600 + 18 * 60);
  assert.equal(pEarly.hasDelayCalibration, true);
  assert.equal(pEarly.delayOffsetMinutes, -2);
  assert.equal(pEarly.delayStatusLabel, "Estimasi -2 mnt dari jadwal 08:00");
  assert.equal(pEarly.etaTime, "08:24"); // 08:26 - 2 mnt
  assert.equal(pEarly.remainingMinutes, 6);
});

test("Quick Onboard avoids false-positive late status when pressed after passing origin station on time", () => {
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const tanahAbang = byName("Tanah Abang");
  const palmerah = byName("Palmerah");
  const serpong = byName("Serpong");
  assert.ok(tanahAbang && palmerah && serpong);

  // 1. Unit formatQuickOnboardTimeStatus: posisi sudah melewati stasiun dalam toleransi -> "departed", bukan "past"
  assert.deepEqual(
    formatQuickOnboardTimeStatus(-2, { hasPassedStation: true, maxOnTimeMinutes: 5 }),
    { kind: "departed", label: "Berangkat 2 mnt lalu" }
  );
  // Di luar toleransi wajar -> tetap "past"
  assert.deepEqual(
    formatQuickOnboardTimeStatus(-9, { hasPassedStation: true, maxOnTimeMinutes: 5 }),
    { kind: "past", label: "Lewat 9 mnt (jika kereta telat)" }
  );

  // 2. Simulasi pengguna menekan "Sudah di kereta" pukul 17:02 setelah kereta 17:00 berangkat tepat waktu ~450m menuju Palmerah
  const segLen = haversineMeters(tanahAbang, palmerah);
  const frac = 450 / segLen;
  const userPastOrigin = {
    lat: tanahAbang.lat + (palmerah.lat - tanahAbang.lat) * frac,
    lng: tanahAbang.lng + (palmerah.lng - tanahAbang.lng) * frac,
  };
  const distFromOrigin = Math.round(haversineMeters(userPastOrigin, tanahAbang));
  assert.ok(distFromOrigin >= 400 && distFromOrigin <= 500);

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_TIMETABLES: {},
    TRANSIT_GAPEKA: {
      lintas: { R: { line: "krl-R", name: "Commuter Line Rangkasbitung" } },
      stations: {
        [tanahAbang.id]: [
          {
            l: "R",
            d: "Serpong",
            r: [
              [17 * 60 + 0, "1700"],
              [17 * 60 + 10, "1710"],
            ],
          },
        ],
        [palmerah.id]: [
          {
            l: "R",
            d: "Serpong",
            r: [
              [17 * 60 + 5, "1700"],
              [17 * 60 + 15, "1710"],
            ],
          },
        ],
      },
    },
    TRANSIT_RELASI: {},
  };
  try {
    const now1702 = { sec: 17 * 3600 + 2 * 60, dow: 2, d: 7, m: 12, y: 2026 };
    const options = getQuickOnboardOptions(tanahAbang, {
      stationById: stById,
      lineById,
      now: now1702,
      userCoords: userPastOrigin,
      distanceMeters: distFromOrigin,
    });

    const departedOpt = options.find((o) => o.trainId === "1700");
    assert.ok(departedOpt, "expected 17:00 train to remain selectable");
    assert.equal(departedOpt.timeStatusKind, "departed");
    assert.equal(departedOpt.timeStatus, "Berangkat 2 mnt lalu");
    assert.equal(departedOpt.movedTowardNextStop, true);
    // Kereta yang sesuai arah gerak pengguna diprioritaskan di atas
    assert.equal(options[0].trainId, "1700");

    // 3. Saat tracking dimulai di antara stasiun asal (17:00) dan Palmerah (17:05) pada 17:02:
    //    tidak dianggap telat & ETA stasiun berikutnya (17:05, 3 mnt) tampil sebelum ETA tujuan akhir tanpa geser semu
    const onboardRoute = buildQuickOnboardRoute(departedOpt, serpong.id);
    assert.ok(onboardRoute);
    const session = createTrackingSession(onboardRoute, {
      startedAt: 1700000000000,
      isQuickOnboard: true,
    });
    const prog = evaluateTrackingProgress(
      session,
      { ...userPastOrigin, accuracy: 20, timestamp: 1700000120000 },
      null,
      17 * 3600 + 2 * 60
    );
    assert.equal(prog.delayOffsetMinutes, 0);
    assert.equal(prog.delayStatusLabel, null);
    assert.equal(prog.nextStop?.stationName, "Palmerah");
    assert.equal(prog.nextStopEtaTime, "17:05");
    assert.equal(prog.nextStopRemainingMinutes, 3);
    assert.equal(prog.destinationStationName, "Serpong");
    assert.equal(prog.etaTime, session.arriveTime);
    assert.ok(prog.nextStopRemainingMinutes < prog.remainingMinutes);

    // 4. Toleransi ±1 mnt saat melintas stasiun perantara (tiba 17:06 untuk jadwal 17:05) tidak memicu label telat
    const progNearPalmerah = evaluateTrackingProgress(
      session,
      { lat: palmerah.lat, lng: palmerah.lng, accuracy: 20, timestamp: 1700000360000 },
      prog,
      17 * 3600 + 6 * 60
    );
    assert.equal(progNearPalmerah.delayOffsetMinutes, 0);
    assert.equal(progNearPalmerah.delayStatusLabel, null);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("evaluateTrackingProgress exposes subtle upcomingTransitPreview before transit and prioritizes next-stop ETA vs destination ETA", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const sudirman = data.stations.find((s) => s.mode === "krl" && s.name === "Sudirman");
  const manggarai = byName("Manggarai");
  const tanahAbang = byName("Tanah Abang");
  const serpong = byName("Serpong");
  assert.ok(sudirman && manggarai && tanahAbang && serpong);

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    const now1700 = { sec: 17 * 3600, dow: 2, d: 7, m: 12, y: 2026 };
    const opts = findRouteOptions(data, manggarai.id, serpong.id, now1700);
    assert.ok(opts.length >= 1, "expected Manggarai -> Serpong route with transit at Tanah Abang");
    const route = opts[0];
    const session = createTrackingSession(route, { startedAt: 1700000000000 });
    assert.ok(session.transfers.length >= 1);

    // Saat masih di Manggarai (jauh sebelum titik transit Tanah Abang):
    // - transitHandoff belum aktif (null), sehingga panel penuh tidak terbuka otomatis
    // - upcomingTransitPreview sudah tersedia untuk pratinjau 1 baris halus
    // - nextStop (Sudirman) punya ETA tersendiri sebelum ETA akhir (Serpong)
    const progAtStart = evaluateTrackingProgress(
      session,
      { lat: manggarai.lat, lng: manggarai.lng, accuracy: 20, timestamp: 1700000010000 },
      null,
      session.departureSec
    );
    assert.equal(progAtStart.transitHandoff, null);
    assert.ok(progAtStart.upcomingTransitPreview);
    assert.equal(progAtStart.upcomingTransitPreview.kind, "transfer");
    assert.equal(progAtStart.upcomingTransitPreview.transitStationName, "Tanah Abang");
    assert.equal(progAtStart.upcomingTransitPreview.phase, "upcoming");
    assert.ok(progAtStart.upcomingTransitPreview.shortLineName);
    assert.ok(progAtStart.upcomingTransitPreview.departTime);

    assert.ok(progAtStart.nextStop);
    assert.ok(progAtStart.nextStopEtaTime);
    assert.ok(Number.isFinite(progAtStart.nextStopRemainingMinutes));
    assert.equal(progAtStart.destinationStationName, "Serpong");
    assert.ok(progAtStart.etaTime);
    assert.ok(progAtStart.nextStopRemainingMinutes < progAtStart.remainingMinutes);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("getUpcomingHubTransitOptions returns only near-term upcoming trains (no past, no far) with trainId, direction, and time", () => {
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const tanahAbang = byName("Tanah Abang");
  assert.ok(tanahAbang);

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_TIMETABLES: {},
    TRANSIT_GAPEKA: {
      lintas: {
        R: { line: "krl-R", name: "Commuter Line Rangkasbitung" },
        C: { line: "krl-C", name: "Commuter Line Cikarang" },
      },
      stations: {
        [tanahAbang.id]: [
          {
            l: "R",
            d: "Serpong",
            r: [
              [17 * 60 + 30, "1730"], // sudah lewat 5 mnt -> harus dibuang
              [17 * 60 + 39, "1739"], // +4 mnt -> tampil
              [17 * 60 + 50, "1750"], // +15 mnt -> tampil
              [18 * 60 + 25, "1825"], // +50 mnt (> 30 mnt) -> terlalu jauh, dibuang
            ],
          },
          {
            l: "R",
            d: "Rangkasbitung",
            r: [[17 * 60 + 44, "1744"]], // +9 mnt -> tampil
          },
          {
            l: "C",
            d: "Kampung Bandan",
            r: [[17 * 60 + 36, "5501"]], // lin asal (krl-C) -> disaring keluar karena ada koridor lain
          },
        ],
      },
    },
    TRANSIT_RELASI: {},
  };
  try {
    const now1735 = { sec: 17 * 3600 + 35 * 60, dow: 2, d: 7, m: 12, y: 2026 };
    const opts = getUpcomingHubTransitOptions(tanahAbang, {
      currentLineId: "krl-C",
      stationById: stById,
      lineById,
      now: now1735,
      maxFutureMinutes: HUB_TRANSIT_MAX_FUTURE_MINUTES,
      limit: 3,
    });

    assert.deepEqual(
      opts.map((o) => [o.trainId, o.dest, o.departureTime]),
      [
        ["1739", "Serpong", "17:39"],
        ["1744", "Rangkasbitung", "17:44"],
        ["1750", "Serpong", "17:50"],
      ]
    );
    // Pastikan tidak ada kereta lewat atau > 30 menit
    for (const o of opts) {
      assert.ok(o.deltaMinutes >= 0 && o.deltaMinutes <= HUB_TRANSIT_MAX_FUTURE_MINUTES);
    }
    // Bisa langsung dipakai untuk mulai tracking (1x ketuk)
    const nextRoute = buildQuickOnboardRoute(opts[0]);
    assert.ok(nextRoute && nextRoute.from.id === tanahAbang.id && nextRoute.departTime === "17:39");
  } finally {
    globalThis.window = prevWindow;
  }
});

test("Quick Onboard includes both LRT and KRL Manggarai even when user stands on far side of hub (~370m from LRT)", () => {
  const mriKrl = data.stations.find((s) => s.name === "Manggarai" && s.mode === "krl");
  const mriLrt = data.stations.find((s) => s.name === "Manggarai" && s.mode === "lrt-jakarta");
  assert.ok(mriKrl && mriLrt);

  // Posisi ~370m di barat LRT Manggarai (~860m dari KRL Manggarai)
  const testLat = mriLrt.lat;
  const testLng = mriLrt.lng - 0.0033;
  const res = findQuickOnboardStation(data.stations, testLat, testLng);
  assert.equal(res.ok, true);
  assert.ok(res.station, "expected nearest operational transit stop near Manggarai");

  const nearbyIds = res.nearbyStations.map((n) => n.station.id);
  assert.ok(nearbyIds.includes(mriLrt.id), "LRT Manggarai harus muncul di cluster hub");
  assert.ok(nearbyIds.includes(mriKrl.id), "KRL Manggarai harus tetap muncul di cluster hub");
  const krlEntry = res.nearbyStations.find((n) => n.station.id === mriKrl.id);
  const lrtEntry = res.nearbyStations.find((n) => n.station.id === mriLrt.id);
  assert.equal(krlEntry.modeLabel, "KRL");
  assert.equal(lrtEntry.modeLabel, "LRT");
});

test("evaluateTrackingProgress advances Tanah Abang -> BNI City -> Sudirman -> Manggarai strictly one by one without Voronoi skip", () => {
  const ta = data.stations.find((s) => s.name === "Tanah Abang");
  const bni = data.stations.find((s) => s.name === "BNI City");
  const sud = data.stations.find((s) => s.name === "Sudirman");
  const mri = data.stations.find((s) => s.name === "Manggarai" && s.mode === "krl");
  assert.ok(ta && bni && sud && mri);

  const route = {
    from: ta,
    to: mri,
    sameStation: false,
    viaLabel: "Langsung",
    departSec: 19 * 3600 + 43 * 60,
    departTime: "19:43",
    arriveSec: 19 * 3600 + 57 * 60,
    arriveTime: "19:57",
    legs: [
      {
        type: "ride",
        line: lineById["krl-C"],
        trainId: "5148",
        departSec: 19 * 3600 + 43 * 60,
        departTime: "19:43",
        arriveSec: 19 * 3600 + 57 * 60,
        arriveTime: "19:57",
        minutes: 14,
        stops: [ta, bni, sud, mri],
        stopTimes: [
          { sec: 19 * 3600 + 43 * 60, time: "19:43" },
          { sec: 19 * 3600 + 47 * 60, time: "19:47" },
          { sec: 19 * 3600 + 49 * 60, time: "19:49" },
          { sec: 19 * 3600 + 57 * 60, time: "19:57" },
        ],
      },
    ],
  };

  const session = createTrackingSession(route, { startedAt: 1700000000000 });
  assert.equal(session.trainId, "5148");

  // 1. Di Tanah Abang -> berikutnya BNI City
  const p0 = evaluateTrackingProgress(session, { lat: ta.lat, lng: ta.lng, accuracy: 15 }, null, 19 * 3600 + 43 * 60);
  assert.equal(p0.passedStopIndex, 0);
  assert.equal(p0.nextStop?.stationName, "BNI City");

  // 2. 70% menuju BNI City (~600m sebelum BNI City, lebih dekat ke BNI City daripada Tanah Abang) -> tetap BNI City
  const midTaBni = {
    lat: ta.lat + (bni.lat - ta.lat) * 0.7,
    lng: ta.lng + (bni.lng - ta.lng) * 0.7,
    accuracy: 15,
  };
  const p1 = evaluateTrackingProgress(session, midTaBni, p0, 19 * 3600 + 46 * 60);
  assert.equal(p1.passedStopIndex, 0);
  assert.equal(p1.nextStop?.stationName, "BNI City");

  // 3. Tiba di BNI City -> berikutnya Sudirman (bukan melompat ke Manggarai)
  const p2 = evaluateTrackingProgress(session, { lat: bni.lat, lng: bni.lng, accuracy: 15 }, p1, 19 * 3600 + 47 * 60);
  assert.equal(p2.passedStopIndex, 1);
  assert.equal(p2.nextStop?.stationName, "Sudirman");

  // 4. 55% antara BNI City dan Sudirman (~190m sebelum Sudirman) -> tetap Sudirman
  const midBniSud = {
    lat: bni.lat + (sud.lat - bni.lat) * 0.55,
    lng: bni.lng + (sud.lng - bni.lng) * 0.55,
    accuracy: 15,
  };
  const p3 = evaluateTrackingProgress(session, midBniSud, p2, 19 * 3600 + 48 * 60);
  assert.equal(p3.passedStopIndex, 1);
  assert.equal(p3.nextStop?.stationName, "Sudirman");

  // 5. Tiba di Sudirman -> berikutnya Manggarai
  const p4 = evaluateTrackingProgress(session, { lat: sud.lat, lng: sud.lng, accuracy: 15 }, p3, 19 * 3600 + 49 * 60);
  assert.equal(p4.passedStopIndex, 2);
  assert.equal(p4.nextStop?.stationName, "Manggarai");
});

test("hub continuation schedules anchor to ETA at transit hub instead of current departure-station clock", () => {
  const cisauk = byName("Cisauk");
  const serpong = byName("Serpong");
  const tanahAbang = byName("Tanah Abang");
  assert.ok(cisauk && serpong && tanahAbang);

  const route = {
    from: cisauk,
    to: tanahAbang,
    sameStation: false,
    viaLabel: "Langsung",
    departSec: 21 * 3600 + 26 * 60,
    departTime: "21:26",
    arriveSec: 22 * 3600 + 5 * 60,
    arriveTime: "22:05",
    legs: [
      {
        type: "ride",
        line: lineById["krl-R"],
        trainId: "1793",
        departSec: 21 * 3600 + 26 * 60,
        departTime: "21:26",
        arriveSec: 22 * 3600 + 5 * 60,
        arriveTime: "22:05",
        minutes: 39,
        stops: [cisauk, serpong, tanahAbang],
        stopTimes: [
          { sec: 21 * 3600 + 26 * 60, time: "21:26" },
          { sec: 21 * 3600 + 31 * 60, time: "21:31" },
          { sec: 22 * 3600 + 5 * 60, time: "22:05" },
        ],
      },
    ],
  };

  const session = createTrackingSession(route, { isQuickOnboard: true, startedAt: 1700000000000 });
  const now2129 = { dow: 2, sec: 21 * 3600 + 29 * 60 };
  const prog = evaluateTrackingProgress(
    session,
    { lat: cisauk.lat, lng: cisauk.lng, accuracy: 20 },
    null,
    now2129.sec
  );
  assert.equal(prog.upcomingTransitPreview?.kind, "hub_option");
  assert.equal(prog.upcomingTransitPreview?.transitStationName, "Tanah Abang");
  assert.equal(prog.upcomingTransitPreview?.arrivalTime, "22:05");

  const lookupNow = resolveTransitLookupNow(now2129, prog.upcomingTransitPreview.arrivalSec);
  assert.equal(lookupNow.sec, 22 * 3600 + 5 * 60);

  // Bila sudah tiba/lewat jam ETA, tetap pakai jam sekarang
  const afterArrivalNow = { dow: 2, sec: 22 * 3600 + 8 * 60 };
  assert.equal(resolveTransitLookupNow(afterArrivalNow, prog.upcomingTransitPreview.arrivalSec).sec, afterArrivalNow.sec);

  // Pastikan opsi lanjutan di Tanah Abang semuanya >= 22:05 (bukan 21:31)
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const opts = getUpcomingHubTransitOptions(tanahAbang, {
    currentLineId: "krl-R",
    stationById: stById,
    lineById,
    now: lookupNow,
    maxFutureMinutes: HUB_TRANSIT_MAX_FUTURE_MINUTES,
    limit: 3,
  });
  for (const o of opts) {
    assert.ok(o.departSec >= 22 * 3600 + 5 * 60, `Jadwal lanjutan ${o.departureTime} tidak boleh sebelum ETA 22:05`);
  }
});

test("Quick Onboard adapts next-stop and destination ETA for ~2m delay after grace window and keeps nextStation sequential with debounce", () => {
  const ta = byName("Tanah Abang");
  const plm = byName("Palmerah");
  const kby = byName("Kebayoran");
  const pdr = byName("Pondok Ranji");
  const srp = byName("Serpong");
  assert.ok(ta && plm && kby && pdr && srp);

  const route = {
    from: ta,
    to: srp,
    sameStation: false,
    viaLabel: "Langsung",
    departSec: 17 * 3600,
    departTime: "17:00",
    arriveSec: 17 * 3600 + 25 * 60,
    arriveTime: "17:25",
    legs: [
      {
        type: "ride",
        line: lineById["krl-R"],
        trainId: "1700",
        departSec: 17 * 3600,
        departTime: "17:00",
        arriveSec: 17 * 3600 + 25 * 60,
        arriveTime: "17:25",
        minutes: 25,
        stops: [ta, plm, kby, pdr, srp],
        stopTimes: [
          { sec: 17 * 3600, time: "17:00" },
          { sec: 17 * 3600 + 5 * 60, time: "17:05" },
          { sec: 17 * 3600 + 10 * 60, time: "17:10" },
          { sec: 17 * 3600 + 16 * 60, time: "17:16" },
          { sec: 17 * 3600 + 25 * 60, time: "17:25" },
        ],
      },
    ],
  };

  const session = createTrackingSession(route, {
    startedAt: 1700000000000,
    isQuickOnboard: true,
  });

  // 1. Baru menekan "Sudah di kereta" pukul 17:02 (masih dekat asal, grace window <= 2 mnt):
  //    tidak langsung memicu status terlambat.
  const pStart = evaluateTrackingProgress(
    session,
    { lat: ta.lat, lng: ta.lng, accuracy: 18, timestamp: 1700000000000 },
    null,
    17 * 3600 + 2 * 60
  );
  assert.equal(pStart.delayOffsetMinutes, 0);
  assert.equal(pStart.delayStatusLabel, null);
  assert.equal(pStart.nextStop?.stationName, "Palmerah");
  assert.equal(pStart.nextStopEtaTime, "17:05");
  assert.equal(pStart.etaTime, "17:25");

  // 2. 60 detik kemudian (17:03, masih dalam grace window 120 detik) baru mulai melaju ~30% menuju Palmerah:
  //    toleransi awal tetap menjaga status tenang.
  const earlySeg = {
    lat: ta.lat + (plm.lat - ta.lat) * 0.3,
    lng: ta.lng + (plm.lng - ta.lng) * 0.3,
    accuracy: 18,
    timestamp: 1700000060000,
  };
  const pGrace = evaluateTrackingProgress(session, earlySeg, pStart, 17 * 3600 + 3 * 60);
  assert.equal(pGrace.delayOffsetMinutes, 0);
  assert.equal(pGrace.delayStatusLabel, null);
  assert.equal(pGrace.nextStop?.stationName, "Palmerah");

  // 3. Lewat grace window (17:05, +3 mnt sejak mulai) posisi baru 60% segmen Tanah Abang -> Palmerah
  //    (jadwal di 60% = 17:03, aktual = 17:05 -> selisih +2 mnt):
  //    ETA Stasiun Berikutnya (Palmerah) & Tujuan (Serpong) otomatis menyesuaikan +2 mnt.
  const midSlow = {
    lat: ta.lat + (plm.lat - ta.lat) * 0.6,
    lng: ta.lng + (plm.lng - ta.lng) * 0.6,
    accuracy: 18,
    timestamp: 1700000180000,
  };
  const pDelayed = evaluateTrackingProgress(session, midSlow, pGrace, 17 * 3600 + 5 * 60);
  assert.equal(pDelayed.hasDelayCalibration, true);
  assert.equal(pDelayed.delayOffsetMinutes, 2);
  assert.equal(pDelayed.delayStatusLabel, "Estimasi +2 mnt dari jadwal 17:00");
  assert.equal(pDelayed.nextStop?.stationName, "Palmerah");
  assert.equal(pDelayed.nextStopEtaTime, "17:07");
  assert.equal(pDelayed.nextStopRemainingMinutes, 2);
  assert.equal(pDelayed.etaTime, "17:27");
  assert.equal(pDelayed.remainingMinutes, 22);

  // 4. Tiba di Palmerah pukul 17:07 (dengan sedikit offset GPS lateral ~50m -> snap-to-line):
  //    nextStation maju berurutan ke Kebayoran, ETA tetap selaras +2 mnt.
  const pAtPlm = evaluateTrackingProgress(
    session,
    { lat: plm.lat + 0.0004, lng: plm.lng, accuracy: 20, timestamp: 1700000300000 },
    pDelayed,
    17 * 3600 + 7 * 60
  );
  assert.equal(pAtPlm.passedStopIndex, 1);
  assert.equal(pAtPlm.nextStop?.stationName, "Kebayoran");
  assert.equal(pAtPlm.nextStopEtaTime, "17:12");
  assert.equal(pAtPlm.etaTime, "17:27");

  // 5. Noise GPS mundur ke belakang Palmerah tidak membalikkan nextStation ke Palmerah.
  const pNoiseBack = evaluateTrackingProgress(session, midSlow, pAtPlm, 17 * 3600 + 7 * 60 + 20);
  assert.equal(pNoiseBack.passedStopIndex, 1);
  assert.equal(pNoiseBack.nextStop?.stationName, "Kebayoran");

  // 6. Glitch GPS 1x di tepi awal segmen setelah Kebayoran (rawT ~ 0.30) ditahan debounce,
  //    baru maju ke Pondok Ranji jika dikonfirmasi fix berikutnya.
  const edgePastKby = {
    lat: kby.lat + (pdr.lat - kby.lat) * 0.3,
    lng: kby.lng + (pdr.lng - kby.lng) * 0.3,
    accuracy: 20,
    timestamp: 1700000600000,
  };
  const pEdge1 = evaluateTrackingProgress(session, edgePastKby, pNoiseBack, 17 * 3600 + 13 * 60 + 45);
  assert.equal(pEdge1.passedStopIndex, 1);
  assert.equal(pEdge1.nextStop?.stationName, "Kebayoran");
  assert.equal(pEdge1.pendingStopAdvanceIdx, 2);

  const pEdge2 = evaluateTrackingProgress(session, edgePastKby, pEdge1, 17 * 3600 + 14 * 60);
  assert.equal(pEdge2.passedStopIndex, 2);
  assert.equal(pEdge2.nextStop?.stationName, "Pondok Ranji");
  assert.equal(pEdge2.nextStopEtaTime, "17:18");
  assert.equal(pEdge2.etaTime, "17:27");
});

test("estimateGpsSpeed calculates speed from coords.speed and Haversine fallback with smoothing, stop threshold, and outlier rejection", () => {
  // 1. Primer: coords.speed (m/s -> km/h), misal 16 m/s = 57.6 km/h -> ~58 km/j
  const r1 = estimateGpsSpeed(
    { lat: -6.2, lng: 106.8, accuracy: 15, speed: 16, timestamp: 10000 },
    null,
    []
  );
  assert.equal(r1.source, "coords");
  assert.equal(r1.isOutlier, false);
  assert.equal(r1.isStopped, false);
  assert.equal(r1.speedKmh, 58);
  assert.equal(r1.speedLabel, "~58 km/j");
  assert.equal(r1.samples.length, 1);

  // 2. Fallback Haversine saat coords.speed null: bergerak ~100 m dalam 6 detik -> ~60 km/j
  const prevFix = { lat: -6.2, lng: 106.8, accuracy: 15, timestamp: 10000 };
  const nextFix = { lat: -6.2 + 100 / 111320, lng: 106.8, accuracy: 15, speed: null, timestamp: 16000 };
  const r2 = estimateGpsSpeed(nextFix, prevFix, []);
  assert.equal(r2.source, "haversine");
  assert.equal(r2.isOutlier, false);
  assert.ok(r2.speedKmh >= 58 && r2.speedKmh <= 62, `expected ~60 km/h, got ${r2.speedKmh}`);

  // 3. Smoothing moving average 4 sampel terakhir (tidak melompat ekstrem oleh 1 sampel)
  let samples = [];
  for (const mps of [15, 16, 17, 16, 20]) {
    const res = estimateGpsSpeed(
      { lat: -6.2, lng: 106.8, accuracy: 12, speed: mps, timestamp: 20000 },
      null,
      samples
    );
    samples = res.samples;
  }
  assert.equal(samples.length, 4);
  // 4 sampel terakhir: [16, 17, 16, 20] m/s = [57.6, 61.2, 57.6, 72] km/h -> avg 62.1 -> 62
  const rSmooth = estimateGpsSpeed(
    { lat: -6.2, lng: 106.8, accuracy: 12, speed: null, timestamp: 20000 },
    null,
    samples
  );
  assert.equal(rSmooth.speedKmh, 62);
  assert.equal(rSmooth.speedLabel, "~62 km/j");

  // 4. Threshold diam (< 4 km/h -> 0 km/j & "Berhenti")
  const rStop = estimateGpsSpeed(
    { lat: -6.2, lng: 106.8, accuracy: 12, speed: 0.8, timestamp: 30000 },
    null,
    []
  );
  assert.equal(rStop.isStopped, true);
  assert.equal(rStop.speedKmh, 0);
  assert.equal(rStop.speedLabel, "Berhenti");
  assert.equal(formatGpsSpeedLabel(GPS_SPEED_STOP_THRESHOLD_KMH - 0.1), "Berhenti");

  // 5. Filter outlier GPS (> 110 km/h) ditolak tanpa mencemari window smoothing
  const rOutlier = estimateGpsSpeed(
    { lat: -6.2, lng: 106.8, accuracy: 12, speed: (GPS_SPEED_MAX_KMH + 40) / 3.6, timestamp: 40000 },
    null,
    [54, 58, 60]
  );
  assert.equal(rOutlier.isOutlier, true);
  assert.deepEqual(rOutlier.samples, [54, 58, 60]);
  assert.equal(rOutlier.speedKmh, 57);

  // 6. Lonjakan Haversine > 110 km/h (misal teleportasi 500 m dalam 2 detik = 900 km/h) juga ditolak
  const jumpFix = { lat: -6.2 + 500 / 111320, lng: 106.8, accuracy: 15, speed: null, timestamp: 12000 };
  const rJump = estimateGpsSpeed(jumpFix, prevFix, [50, 52]);
  assert.equal(rJump.isOutlier, true);
  assert.deepEqual(rJump.samples, [50, 52]);

  // 7. Sinyal GPS akurasi buruk (> 150 m) tidak memperbarui sampel kecepatan
  const rLowAcc = estimateGpsSpeed(
    { lat: -6.2, lng: 106.8, accuracy: GPS_LOW_ACCURACY_METERS + 50, speed: 25, timestamp: 50000 },
    null,
    [40, 44]
  );
  assert.deepEqual(rLowAcc.samples, [40, 44]);
  assert.equal(rLowAcc.speedKmh, 42);
});

test("blendNextStopEtaWithSpeed and evaluateTrackingProgress blend speed calmly into next-station ETA", () => {
  // 1. Kereta melaju cepat (72 km/h, 3000 m, jadwal sisa 6 mnt = 360 dtk) -> ETA sedikit lebih cepat (~5 mnt)
  const fasterSec = blendNextStopEtaWithSpeed({
    baseRemainingSec: 360,
    distanceMeters: 3000,
    speedKmh: 72,
  });
  assert.ok(fasterSec < 360 && fasterSec >= 270, `expected calm faster ETA, got ${fasterSec}s`);

  // 2. Kereta melambat sementara (12 km/h, 3000 m, jadwal sisa 6 mnt = 360 dtk) -> di-clamp, tidak melompat ke 15 mnt
  const slowerSec = blendNextStopEtaWithSpeed({
    baseRemainingSec: 360,
    distanceMeters: 3000,
    speedKmh: 12,
  });
  assert.ok(slowerSec > 360 && slowerSec <= 440, `expected clamped slower ETA, got ${slowerSec}s`);

  // 3. Kereta berhenti (0 km/h) -> tidak mengubah estimasi jadwal normal
  const stoppedSec = blendNextStopEtaWithSpeed({
    baseRemainingSec: 360,
    distanceMeters: 3000,
    speedKmh: 0,
  });
  assert.equal(stoppedSec, 360);

  // 4. Integrasi end-to-end di evaluateTrackingProgress: kecepatan aktual menyesuaikan ETA stasiun berikutnya & tetap tenang saat sinyal turun
  const ta = byName("Tanah Abang");
  const plm = byName("Palmerah");
  const kby = byName("Kebayoran");
  assert.ok(ta && plm && kby);
  const route = {
    from: ta,
    to: kby,
    sameStation: false,
    viaLabel: "Langsung",
    departSec: 10 * 3600,
    departTime: "10:00",
    arriveSec: 10 * 3600 + 16 * 60,
    arriveTime: "10:16",
    legs: [
      {
        type: "ride",
        line: lineById["krl-R"],
        trainId: "1701",
        departSec: 10 * 3600,
        departTime: "10:00",
        arriveSec: 10 * 3600 + 16 * 60,
        arriveTime: "10:16",
        minutes: 16,
        stops: [ta, plm, kby],
        stopTimes: [
          { sec: 10 * 3600, time: "10:00" },
          { sec: 10 * 3600 + 8 * 60, time: "10:08" },
          { sec: 10 * 3600 + 16 * 60, time: "10:16" },
        ],
      },
    ],
  };
  const session = createTrackingSession(route, { startedAt: 1700000000000 });

  // Berjalan 10% menuju Palmerah pukul 10:01 (sisa jadwal 7 mnt, jarak ~2.8 km) pada 72 km/h (20 m/s)
  const pos10 = {
    lat: ta.lat + (plm.lat - ta.lat) * 0.1,
    lng: ta.lng + (plm.lng - ta.lng) * 0.1,
    accuracy: 15,
    speed: 20,
    timestamp: 1700000060000,
  };
  const pFast = evaluateTrackingProgress(session, pos10, null, 10 * 3600 + 60);
  assert.equal(pFast.speedKmh, 72);
  assert.equal(pFast.speedLabel, "~72 km/j");
  assert.ok(pFast.nextStopRemainingMinutes < 7, `expected speed-adjusted ETA < 7m, got ${pFast.nextStopRemainingMinutes}m`);
  assert.ok(pFast.nextStopRemainingMinutes >= 5, `expected blended ETA >= 5m, got ${pFast.nextStopRemainingMinutes}m`);

  // Saat GPS sinyal rendah, ETA kembali tenang mengikuti jadwal normal tanpa lonjakan liar
  const pLowSignal = evaluateTrackingProgress(
    session,
    { lat: pos10.lat, lng: pos10.lng, accuracy: GPS_LOW_ACCURACY_METERS + 100, speed: 0, timestamp: 1700000070000 },
    pFast,
    10 * 3600 + 60
  );
  assert.equal(pLowSignal.signalStatus, "low");
  assert.equal(pLowSignal.nextStopRemainingMinutes, 7);
});

test("KA 5519 field scenario: mid-trip train swap at Manggarai reconciles baseline, clears Matraman delay offset, and detects rhythm alignment", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const jng = stById["4797813240"];
  const mtr = data.stations.find((s) => s.mode === "krl" && s.name === "Matraman");
  const mri = data.stations.find((s) => s.mode === "krl" && s.name === "Manggarai");
  const sud = data.stations.find((s) => s.mode === "krl" && s.name === "Sudirman");
  const thb = byName("Tanah Abang");
  assert.ok(jng && mtr && mri && sud && thb);

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    // 1. Naik KA 5519 dari Jatinegara (06:48) menuju Tanah Abang via Manggarai
    const opts = findRouteOptions(data, jng.id, thb.id, { sec: 6 * 3600 + 45 * 60, dow: 2, d: 8, m: 12, y: 2026 });
    const baseRoute = opts.find((o) => !o.isLoopAlt && o.legs[0]?.trainId === "5519") || opts[0];
    assert.ok(baseRoute);
    assert.equal(baseRoute.legs[0].trainId, "5519");

    const session = createTrackingSession(baseRoute, { startedAt: 1700000000000 });
    assert.equal(session.trainId, "5519");
    assert.equal(session.initialTrainId, "5519");

    const mtrStop = session.stops.find((s) => s.stationId === mtr.id);
    const mriStop = session.stops.find((s) => s.stationId === mri.id);
    const sudStop = session.stops.find((s) => s.stationId === sud.id);
    assert.ok(mtrStop && mriStop && sudStop);

    // 2. Melambat/bermasalah di Matraman (+5 menit dari jadwal KA 5519 di Matraman)
    const pAtJng = evaluateTrackingProgress(
      session,
      { lat: jng.lat, lng: jng.lng, accuracy: 15, timestamp: 1700000000000 },
      null,
      session.departureSec
    );
    const pDelayedAtMtr = evaluateTrackingProgress(
      session,
      { lat: mtr.lat, lng: mtr.lng, accuracy: 15, timestamp: 1700000600000 },
      pAtJng,
      mtrStop.relSec + 5 * 60
    );
    assert.equal(pDelayedAtMtr.passedStopIndex, 1);
    assert.equal(pDelayedAtMtr.delayOffsetMinutes, 5);
    assert.equal(pDelayedAtMtr.hasDelayCalibration, true);
    assert.match(pDelayedAtMtr.delayStatusLabel, /\+5 mnt/);

    // 3. Tiba di Manggarai tepat pukul 07:04 (jam jadwal KA 5519 di Manggarai); pengguna ingin pindah kereta lebih awal
    const mriNowSec = mriStop.relSec; // 07:04
    const pAtMri = evaluateTrackingProgress(
      session,
      { lat: mri.lat, lng: mri.lng, accuracy: 15, timestamp: 1700000900000 },
      pDelayedAtMtr,
      mriNowSec + 3 * 60 // sempat tersisa +3 mnt sebelum pindah
    );
    assert.equal(pAtMri.passedStopIndex, 2);
    assert.equal(pAtMri.delayOffsetMinutes, 3);

    const ctx = getActiveLegTrainCandidates(session, pAtMri, {
      stationById: stById,
      lineById,
      now: { sec: mriNowSec, dow: 2, d: 8, m: 12, y: 2026 },
      includeRecentMinutes: 15,
      maxFutureMinutes: 30,
      limit: 5,
    });
    assert.ok(ctx);
    assert.equal(ctx.anchorStation.id, mri.id);
    assert.equal(ctx.originalTrainId, "5519");

    const cand5037 = ctx.candidates.find((c) => c.trainId === "5037");
    const cand5519 = ctx.candidates.find((c) => c.trainId === "5519");
    const cand5041 = ctx.candidates.find((c) => c.trainId === "5041");
    assert.ok(cand5037, "expected delayed earlier train KA 5037 in Manggarai candidates");
    assert.ok(cand5519, "expected original KA 5519 in Manggarai candidates");
    assert.ok(cand5041, "expected upcoming KA 5041 in Manggarai candidates");
    assert.equal(cand5037.willReanchor, true);
    assert.equal(cand5037.alignsWithOriginal, true);
    assert.equal(cand5519.isOriginalTrain, true);

    // 4A. Pindah ke KA 5037 (jadwal 06:55, baru berangkat 07:04): rute Jatinegara -> Tanah Abang tidak direset,
    // sisa offset Matraman hilang, ETA Sudirman selaras ritme KA 5519 tanpa lompat ke masa lalu
    const switched5037 = reconcileTrackingTrainSwitch(
      session,
      pAtMri,
      { mode: "candidate", candidate: cand5037 },
      {
        nowSec: mriNowSec,
        gpsFix: { lat: mri.lat, lng: mri.lng, accuracy: 15, timestamp: 1700001000000 },
        allStations: data.stations,
      }
    );
    assert.equal(switched5037.session.lockedTripId, session.lockedTripId);
    assert.equal(switched5037.session.route.from.id, jng.id);
    assert.equal(switched5037.session.route.to.id, thb.id);
    assert.equal(switched5037.session.trainId, "5037");
    assert.equal(switched5037.session.initialTrainId, "5519");
    assert.equal(switched5037.reconciliation.alignedWithOriginal, true);
    assert.equal(switched5037.progress.delayOffsetMinutes, 0);
    assert.equal(switched5037.progress.delayStatusLabel, null);
    assert.equal(switched5037.progress.nextStop.stationId, sud.id);
    assert.ok(
      Math.abs(switched5037.progress.nextStopEtaSec - sudStop.relSec) <= 120,
      `expected Sudirman ETA aligned near KA 5519 (${sudStop.relSec}s), got ${switched5037.progress.nextStopEtaSec}s`
    );

    // 4B. Setelah pindah, ternyata ritme sesuai lagi dengan KA 5519 -> "Kembali ke ritme KA 5519"
    const realigned = reconcileTrackingTrainSwitch(
      switched5037.session,
      switched5037.progress,
      { mode: "realign_original" },
      {
        nowSec: mriNowSec,
        gpsFix: { lat: mri.lat, lng: mri.lng, accuracy: 15, timestamp: 1700001060000 },
        allStations: data.stations,
      }
    );
    assert.equal(realigned.session.trainId, "5519");
    assert.equal(realigned.session.lockedTripId, session.lockedTripId);
    assert.equal(realigned.reconciliation.alignedWithOriginal, true);
    assert.equal(realigned.progress.delayOffsetMinutes, 0);
    assert.equal(realigned.progress.nextStop.stationId, sud.id);
    assert.equal(realigned.progress.nextStopEtaSec, sudStop.relSec);

    // 4C. Pindah ke kereta lebih lambat/berikutnya (KA 5041 @ 07:14) saat masih menunggu di peron Manggarai (07:04):
    // tidak boleh memicu offset negatif palsu (-10 mnt) sebelum kereta berangkat
    const switched5041 = reconcileTrackingTrainSwitch(
      session,
      pAtMri,
      { mode: "candidate", candidate: cand5041 },
      {
        nowSec: mriNowSec,
        gpsFix: { lat: mri.lat, lng: mri.lng, accuracy: 15, timestamp: 1700001120000 },
        allStations: data.stations,
      }
    );
    assert.equal(switched5041.session.trainId, "5041");
    assert.equal(switched5041.progress.delayOffsetMinutes, 0);
    assert.equal(switched5041.progress.hasDelayCalibration, false);
    assert.equal(switched5041.progress.delayStatusLabel, null);
    assert.equal(switched5041.progress.nextStop.stationId, sud.id);
    assert.equal(switched5041.progress.nextStopEtaSec, cand5041.stopTimes[1].sec);

    // 4D. Mode cepat "sync_now" tanpa tahu nomor KA saat berangkat dari Manggarai tepat di slot KA 5519:
    // sisa offset telat hilang & otomatis dikenali selaras dengan KA 5519
    const syncedNow = reconcileTrackingTrainSwitch(
      session,
      pAtMri,
      { mode: "sync_now" },
      {
        nowSec: mriNowSec,
        gpsFix: { lat: mri.lat, lng: mri.lng, accuracy: 15, timestamp: 1700001180000 },
        allStations: data.stations,
      }
    );
    assert.equal(syncedNow.session.trainId, "5519");
    assert.equal(syncedNow.reconciliation.alignedWithOriginal, true);
    assert.equal(syncedNow.progress.delayOffsetMinutes, 0);
    assert.equal(syncedNow.progress.nextStop.stationId, sud.id);
    assert.equal(syncedNow.progress.nextStopEtaSec, sudStop.relSec);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("evaluateTrackingProgress suppresses irrelevant cross-mode hub recommendations while cruising mid-segment and activates official hubs at station", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const jng = data.stations.find((s) => s.id === "4797813240");
  const mtr = data.stations.find((s) => s.mode === "krl" && s.name === "Matraman");
  const mri = data.stations.find((s) => s.mode === "krl" && s.name === "Manggarai");
  const sud = data.stations.find((s) => s.mode === "krl" && s.name === "Sudirman");
  const bni = data.stations.find((s) => s.mode === "krl" && s.name === "BNI City");
  const thb = byName("Tanah Abang");
  assert.ok(jng && mtr && mri && sud && bni && thb);

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    const route = {
      from: jng,
      to: thb,
      departSec: 7 * 3600,
      departTime: "07:00",
      arriveSec: 7 * 3600 + 25 * 60,
      arriveTime: "07:25",
      legs: [
        {
          type: "ride",
          line: lineById["krl-C"],
          trainId: "5519",
          departSec: 7 * 3600,
          departTime: "07:00",
          arriveSec: 7 * 3600 + 25 * 60,
          arriveTime: "07:25",
          minutes: 25,
          stops: [jng, mtr, mri, sud, bni, thb],
          stopTimes: [
            { sec: 7 * 3600, time: "07:00" },
            { sec: 7 * 3600 + 5 * 60, time: "07:05" },
            { sec: 7 * 3600 + 11 * 60, time: "07:11" },
            { sec: 7 * 3600 + 16 * 60, time: "07:16" },
            { sec: 7 * 3600 + 19 * 60, time: "07:19" },
            { sec: 7 * 3600 + 25 * 60, time: "07:25" },
          ],
        },
      ],
    };
    const session = createTrackingSession(route, {
      startedAt: 1700000000000,
      isQuickOnboard: true,
    });

    // Titik tengah petak Jatinegara -> Matraman, dengan stasiun lintas moda sintetis hanya 60m dari rel (bukan simpul stasiun)
    const midJngMtr = {
      lat: (jng.lat + mtr.lat) / 2,
      lng: (jng.lng + mtr.lng) / 2,
    };
    const offRouteFakeLrt = {
      id: "fake-lrt-mid-segment",
      name: "Stasiun Sintetis Tengah Petak",
      mode: "lrt-jakarta",
      lines: ["lrt-S"],
      lat: midJngMtr.lat + 0.0005,
      lng: midJngMtr.lng,
      operational: true,
    };
    assert.ok(haversineMeters(midJngMtr, offRouteFakeLrt) < 100);
    assert.ok(haversineMeters(midJngMtr, jng) > GPS_HUB_TRANSIT_RADIUS_METERS);
    assert.ok(haversineMeters(midJngMtr, mtr) > GPS_HUB_TRANSIT_RADIUS_METERS);

    const poolWithFake = [...data.stations, offRouteFakeLrt];

    // 1. Kereta aktif melaju ~45 km/j (12.5 m/s) di tengah petak Jatinegara -> Matraman:
    // Tidak boleh memunculkan quickHubTransit dari koordinat mentah (off-route fake LRT),
    // namun pratinjau Manggarai (stopsUntilTransit === 2 <= HUB_TRANSIT_PREVIEW_MAX_STOPS) tampil stabil tanpa berkedip.
    const pCruisingMid = evaluateTrackingProgress(
      session,
      { ...midJngMtr, accuracy: 15, speed: 12.5, timestamp: 1700000120000 },
      null,
      7 * 3600 + 2 * 60,
      { allStations: poolWithFake }
    );
    assert.equal(pCruisingMid.quickHubTransit, null);
    assert.equal(pCruisingMid.upcomingTransitPreview?.kind, "hub_option");
    assert.equal(pCruisingMid.upcomingTransitPreview?.transitStationName, "Manggarai");
    assert.equal(pCruisingMid.upcomingTransitPreview?.stopsUntilTransit, 2);

    // 2. Kereta melaju di petak Matraman -> Manggarai (nextStop adalah hub Manggarai -> stopsUntilTransit === 1):
    // Pratinjau Manggarai muncul dengan partner lintas moda resmi (LRT Jakarta Manggarai), belum quickHubTransit
    const pAtMtr = evaluateTrackingProgress(
      session,
      { lat: mtr.lat, lng: mtr.lng, accuracy: 15, speed: 0, timestamp: 1700000300000 },
      pCruisingMid,
      7 * 3600 + 5 * 60,
      { allStations: data.stations }
    );
    const midMtrMri = {
      lat: (mtr.lat + mri.lat) / 2,
      lng: (mtr.lng + mri.lng) / 2,
    };
    const pApproachMri = evaluateTrackingProgress(
      session,
      { ...midMtrMri, accuracy: 15, speed: 12, timestamp: 1700000420000 },
      pAtMtr,
      7 * 3600 + 8 * 60,
      { allStations: data.stations }
    );
    assert.equal(pApproachMri.quickHubTransit, null);
    assert.equal(pApproachMri.upcomingTransitPreview?.kind, "hub_option");
    assert.equal(pApproachMri.upcomingTransitPreview?.transitStationName, "Manggarai");
    assert.ok(
      pApproachMri.upcomingTransitPreview?.partnerStations?.some((p) => p.mode === "lrt-jakarta")
    );

    // 3. Tiba / berhenti di Stasiun Manggarai (<= 300m): quickHubTransit aktif dengan partner resmi LRT Jakarta
    const pAtMri = evaluateTrackingProgress(
      session,
      { lat: mri.lat, lng: mri.lng, accuracy: 15, speed: 0, timestamp: 1700000660000 },
      pApproachMri,
      7 * 3600 + 11 * 60,
      { allStations: data.stations }
    );
    assert.ok(pAtMri.quickHubTransit);
    assert.equal(pAtMri.quickHubTransit.stationId, mri.id);
    assert.ok(pAtMri.quickHubTransit.partnerStations.some((p) => p.mode === "lrt-jakarta"));

    // 4a. Kereta mulai bergerak meninggalkan Manggarai pada 180m (<= 200m hysteresis):
    // quickHubTransit tetap dipertahankan agar kartu tidak berkedip di ujung peron.
    const segMriSud = haversineMeters(mri, sud);
    const frac180 = 180 / segMriSud;
    const edgeMri = {
      lat: mri.lat + (sud.lat - mri.lat) * frac180,
      lng: mri.lng + (sud.lng - mri.lng) * frac180,
    };
    const pEdgeMri = evaluateTrackingProgress(
      session,
      { ...edgeMri, accuracy: 15, speed: 11.5, timestamp: 1700000700000 },
      pAtMri,
      7 * 3600 + 11 * 60 + 40,
      { allStations: data.stations }
    );
    assert.ok(pEdgeMri.quickHubTransit);
    assert.equal(pEdgeMri.quickHubTransit.stationId, mri.id);

    // 4b. Kereta sudah melaju meninggalkan Manggarai (> 200m pasca snap-to-track, ~40 km/j) ke arah Sudirman:
    // quickHubTransit Manggarai tidak boleh menempel terus saat kereta sudah melaju
    const frac280 = 280 / segMriSud;
    const leavingMri = {
      lat: mri.lat + (sud.lat - mri.lat) * frac280,
      lng: mri.lng + (sud.lng - mri.lng) * frac280,
    };
    const pLeavingMri = evaluateTrackingProgress(
      session,
      { ...leavingMri, accuracy: 15, speed: 11.5, timestamp: 1700000720000 },
      pEdgeMri,
      7 * 3600 + 12 * 60,
      { allStations: data.stations }
    );
    assert.equal(pLeavingMri.quickHubTransit, null);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("getHubTransitGroups groups multi-mode hub options per line with max 2 items per slide at Manggarai and Sudirman/Dukuh Atas", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const mri = data.stations.find((s) => s.mode === "krl" && s.name === "Manggarai");
  const sud = data.stations.find((s) => s.mode === "krl" && s.name === "Sudirman");
  assert.ok(mri && sud);

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    const now0800 = { sec: 8 * 3600, dow: 2, d: 8, m: 12, y: 2026 };

    // 1. Manggarai (tiba dari krl-C): dikelompokkan per line (krl-B, krl-A, lrt-S), tanpa krl-C, maks 2 item per slide
    const mriPartners = getOfficialCrossModePartners(mri, data.stations);
    assert.ok(mriPartners.some((p) => p.mode === "lrt-jakarta"));
    const mriGroups = getHubTransitGroups(mri, {
      partnerStations: mriPartners,
      currentLineId: "krl-C",
      stationById: stById,
      lineById,
      now: now0800,
      perLineLimit: 2,
    });
    const mriLineIds = mriGroups.map((g) => g.lineId);
    assert.equal(mriLineIds.includes("krl-C"), false, "current line krl-C must be excluded");
    assert.ok(mriLineIds.includes("krl-B"), `expected krl-B in Manggarai groups, got ${mriLineIds}`);
    assert.ok(mriLineIds.includes("lrt-S"), `expected lrt-S in Manggarai groups, got ${mriLineIds}`);
    for (const g of mriGroups) {
      assert.ok(g.items.length >= 1 && g.items.length <= 2, `expected 1..2 items for ${g.lineId}`);
      assert.ok(g.shortLabel && g.station);
    }

    // 2. Sudirman / Dukuh Atas (tiba dari krl-C): menyatukan MRT + LRT Jabodebek (BK & CB) per slide tanpa krl-C
    const sudPartners = getOfficialCrossModePartners(sud, data.stations);
    assert.ok(sudPartners.some((p) => p.mode === "mrt"));
    assert.ok(sudPartners.some((p) => p.mode === "lrt-jabodebek"));
    const sudGroups = getHubTransitGroups(sud, {
      partnerStations: sudPartners,
      currentLineId: "krl-C",
      stationById: stById,
      lineById,
      now: now0800,
      perLineLimit: 2,
    });
    const sudLineIds = sudGroups.map((g) => g.lineId);
    assert.equal(sudLineIds.includes("krl-C"), false, "current line krl-C must be excluded at Sudirman");
    assert.ok(sudLineIds.includes("mrt-M"), `expected mrt-M at Sudirman/Dukuh Atas, got ${sudLineIds}`);
    assert.ok(
      sudLineIds.includes("lrt-BK") || sudLineIds.includes("lrt-CB"),
      `expected LRT Jabodebek at Sudirman/Dukuh Atas, got ${sudLineIds}`
    );
    for (const g of sudGroups) {
      assert.ok(g.items.length >= 1 && g.items.length <= 2, `expected 1..2 items for ${g.lineId}`);
      assert.equal(g.isCrossMode, true);
    }
  } finally {
    globalThis.window = prevWindow;
  }
});

test("serializeTrackingSnapshot and restoreTrackingSnapshot round-trip active session and reject expired (>= 4h) snapshots", () => {
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const lebakBulus = byName("Lebak Bulus");
  const bundaranHi = byName("Bundaran HI");
  const route = findRoute(data, lebakBulus.id, bundaranHi.id);
  assert.ok(route);

  const departSec = 8 * 3600;
  const stops = route.legs[0].stops;
  const scheduledRoute = {
    ...route,
    departSec,
    departTime: "08:00",
    arriveSec: departSec + (stops.length - 1) * 180,
    arriveTime: "08:36",
    legs: [
      {
        ...route.legs[0],
        trainId: "MRT-101",
        departSec,
        departTime: "08:00",
        arriveSec: departSec + (stops.length - 1) * 180,
        arriveTime: "08:36",
        stopTimes: stops.map((_, i) => ({
          sec: departSec + i * 180,
          exact: true,
        })),
      },
    ],
  };

  const baseMs = Date.UTC(2026, 11, 9, 1, 0, 0); // 08:00 WIB
  const session = createTrackingSession(scheduledRoute, { startedAt: baseMs });
  assert.ok(session);

  // Simulasikan progres di stasiun ke-2 (index 2) dengan telat +4 mnt dan kecepatan ~42 km/j
  const st2 = stops[2];
  const evalSec = departSec + 2 * 180 + 4 * 60; // 08:10 WIB (+4 mnt)
  const evalMs = baseMs + 10 * 60 * 1000;
  let prog = evaluateTrackingProgress(
    session,
    { lat: stops[1].lat, lng: stops[1].lng, accuracy: 15, speed: 11.5, timestamp: evalMs - 30_000 },
    null,
    evalSec - 30,
    { allStations: data.stations }
  );
  prog = evaluateTrackingProgress(
    session,
    { lat: st2.lat, lng: st2.lng, accuracy: 15, speed: 11.8, timestamp: evalMs },
    prog,
    evalSec,
    { allStations: data.stations }
  );
  assert.equal(prog.passedStopIndex, 2);
  assert.equal(prog.delayOffsetMinutes, 4);
  assert.ok(Number.isFinite(prog.speedKmh) && prog.speedKmh > 35);

  const snapshot = serializeTrackingSnapshot(session, prog, { savedAt: evalMs });
  assert.ok(snapshot);
  assert.equal(snapshot.route.legs[0].paths, undefined, "snapshot must not bloat localStorage with line paths");
  const jsonStr = JSON.stringify(snapshot);

  // Pemulihan dalam < 120 detik: semua state (rute, leg aktif, initialTrainId, delayOffsetMinutes, speedKmh) pulih
  const restoredFresh = restoreTrackingSnapshot(jsonStr, {
    stationById: stById,
    lineById,
    nowMs: evalMs + 45_000,
    nowSec: evalSec + 45,
    allStations: data.stations,
  });
  assert.ok(restoredFresh);
  assert.equal(restoredFresh.session.lockedTripId, session.lockedTripId);
  assert.equal(restoredFresh.session.initialTrainId, "MRT-101");
  assert.equal(restoredFresh.activeLegIndex, 0);
  assert.equal(restoredFresh.progress.passedStopIndex, 2);
  assert.equal(restoredFresh.progress.delayOffsetMinutes, 4);
  assert.equal(restoredFresh.didResetSpeedWindow, false);
  assert.equal(restoredFresh.progress.speedKmh, prog.speedKmh);
  assert.ok(restoredFresh.progress.speedSamples.length >= 1);

  // Pemulihan setelah jeda 20 menit (< 4 jam, > 120 detik): sesi tetap pulih, speedSamples di-reset
  const restoredWarm = restoreTrackingSnapshot(jsonStr, {
    stationById: stById,
    lineById,
    nowMs: evalMs + 20 * 60 * 1000,
    nowSec: evalSec + 20 * 60,
    allStations: data.stations,
  });
  assert.ok(restoredWarm);
  assert.equal(restoredWarm.progress.passedStopIndex, 2);
  assert.equal(restoredWarm.progress.delayOffsetMinutes, 4);
  assert.equal(restoredWarm.didResetSpeedWindow, true);
  assert.deepEqual(restoredWarm.progress.speedSamples, []);
  assert.equal(restoredWarm.progress.lastSpeedFix, null);

  // Snapshot kedaluwarsa (>= 4 jam) dan JSON rusak harus ditolak (null)
  const expired = restoreTrackingSnapshot(jsonStr, {
    stationById: stById,
    lineById,
    nowMs: evalMs + TRACKING_SNAPSHOT_MAX_AGE_MS,
    nowSec: evalSec + 4 * 3600,
    allStations: data.stations,
  });
  assert.equal(expired, null);
  assert.equal(restoreTrackingSnapshot("{not-valid-json", { stationById: stById, lineById }), null);
});

test("serializeTrackingSnapshot and restoreTrackingSnapshot preserve post-Ganti KA re-anchor and initialTrainId", () => {
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const lebakBulus = byName("Lebak Bulus");
  const bundaranHi = byName("Bundaran HI");
  const route = findRoute(data, lebakBulus.id, bundaranHi.id);
  const stops = route.legs[0].stops;
  const departSec = 7 * 3600;
  const scheduledRoute = {
    ...route,
    departSec,
    departTime: "07:00",
    arriveSec: departSec + (stops.length - 1) * 180,
    arriveTime: "07:36",
    legs: [
      {
        ...route.legs[0],
        trainId: "5519",
        departSec,
        departTime: "07:00",
        arriveSec: departSec + (stops.length - 1) * 180,
        arriveTime: "07:36",
        stopTimes: stops.map((_, i) => ({ sec: departSec + i * 180, exact: true })),
      },
    ],
  };

  const baseMs = Date.UTC(2026, 11, 9, 0, 0, 0); // 07:00 WIB
  const initialSession = createTrackingSession(scheduledRoute, { startedAt: baseMs });
  const atStop3Sec = departSec + 3 * 180 + 300; // telat 5 mnt di stop index 3
  const atStop3Ms = baseMs + (3 * 180 + 300) * 1000;
  const beforeSwitchProg = {
    passedStopIndex: 3,
    delayOffsetMinutes: 5,
    hasDelayCalibration: true,
    coords: { lat: stops[3].lat, lng: stops[3].lng },
    accuracy: 12,
    updatedAt: atStop3Ms,
  };

  // User melakukan Ganti KA ke KA 5521 di stop index 3
  const candStops = stops.slice(3).map((_, idx) => ({
    sec: atStop3Sec + 60 + idx * 180,
    exact: true,
  }));
  const switched = reconcileTrackingTrainSwitch(
    initialSession,
    beforeSwitchProg,
    {
      mode: "candidate",
      candidate: {
        trainId: "5521",
        departSec: atStop3Sec + 60,
        platform: "2",
        stopTimes: candStops,
      },
    },
    { nowSec: atStop3Sec, adjustedAt: atStop3Ms, allStations: data.stations }
  );

  assert.equal(switched.session.initialTrainId, "5519");
  assert.equal(switched.session.trainId, "5521");
  assert.ok(switched.session.trainAdjustment);

  const jsonStr = JSON.stringify(
    serializeTrackingSnapshot(switched.session, switched.progress, { savedAt: atStop3Ms })
  );
  const restored = restoreTrackingSnapshot(jsonStr, {
    stationById: stById,
    lineById,
    nowMs: atStop3Ms + 30_000,
    nowSec: atStop3Sec + 30,
    allStations: data.stations,
  });

  assert.ok(restored);
  assert.equal(restored.session.initialTrainId, "5519");
  assert.equal(restored.session.trainId, "5521");
  assert.equal(restored.session.trainAdjustment?.toTrainId, "5521");
  assert.equal(restored.session.trainAdjustment?.originalTrainId, "5519");
  assert.equal(restored.session.trainAdjustment?.anchorStopIndex, 3);
  assert.equal(restored.session.originalLegBaselines?.[0]?.trainId, "5519");
  assert.equal(restored.progress.passedStopIndex, 3);
  assert.equal(restored.progress.delayOffsetMinutes, 0);
});

test("resyncTrackingAfterResume recalculates ETA against current time and resets speedSamples after > 120s inactivity", () => {
  const lebakBulus = byName("Lebak Bulus");
  const bundaranHi = byName("Bundaran HI");
  const route = findRoute(data, lebakBulus.id, bundaranHi.id);
  const stops = route.legs[0].stops;
  const departSec = 9 * 3600;
  const scheduledRoute = {
    ...route,
    departSec,
    departTime: "09:00",
    arriveSec: departSec + (stops.length - 1) * 180,
    arriveTime: "09:36",
    legs: [
      {
        ...route.legs[0],
        trainId: "MRT-202",
        departSec,
        departTime: "09:00",
        arriveSec: departSec + (stops.length - 1) * 180,
        arriveTime: "09:36",
        stopTimes: stops.map((_, i) => ({ sec: departSec + i * 180, exact: true })),
      },
    ],
  };

  const baseMs = Date.UTC(2026, 11, 9, 2, 0, 0); // 09:00 WIB
  const session = createTrackingSession(scheduledRoute, { startedAt: baseMs });

  // Bangun sampel kecepatan normal (~45 km/j) sebelum layar dikunci
  const fix1Ms = baseMs + 60_000;
  let prog = evaluateTrackingProgress(
    session,
    { lat: stops[0].lat, lng: stops[0].lng, accuracy: 12, speed: 12.5, timestamp: fix1Ms },
    null,
    departSec + 60,
    { allStations: data.stations }
  );
  assert.ok(prog.speedSamples.length === 1);
  assert.ok(prog.speedKmh >= 40);

  // 1) Jeda singkat 60 detik (<= 120s): speedSamples tetap dipertahankan, ETA disesuaikan terhadap jam sekarang
  const shortResumeMs = fix1Ms + 60_000;
  const shortResync = resyncTrackingAfterResume(session, prog, {
    nowMs: shortResumeMs,
    nowSec: departSec + 120,
    lastActiveAt: fix1Ms,
    allStations: data.stations,
  });
  assert.equal(shortResync.didResetSpeedWindow, false);
  assert.equal(shortResync.progress.speedSamples.length, 1);
  assert.equal(shortResync.progress.speedKmh, prog.speedKmh);
  assert.equal(shortResync.progress.nextStopRemainingMinutes, 1);

  // 2) Layar terkunci 3 menit (180 detik > 120 detik): speedSamples & lastSpeedFix wajib di-reset
  const longResumeMs = fix1Ms + 180_000;
  const longResync = resyncTrackingAfterResume(session, prog, {
    nowMs: longResumeMs,
    nowSec: departSec + 240,
    lastActiveAt: fix1Ms,
    allStations: data.stations,
  });
  assert.equal(longResync.didResetSpeedWindow, true);
  assert.deepEqual(longResync.progress.speedSamples, []);
  assert.equal(longResync.progress.lastSpeedFix, null);
  assert.equal(longResync.progress.speedKmh, null);
  assert.ok(longResync.progress.etaSec >= departSec + 240);

  // Fix GPS pertama pasca bangun tanpa coords.speed (hanya posisi baru 2 km jauhnya) tidak boleh memicu lonjakan kecepatan palsu
  const wakeFix = evaluateTrackingProgress(
    session,
    { lat: stops[2].lat, lng: stops[2].lng, accuracy: 15, speed: null, timestamp: longResumeMs + 2000 },
    longResync.progress,
    departSec + 242,
    { allStations: data.stations }
  );
  assert.equal(wakeFix.speedKmh, null, "first wake-up fix without coords.speed must not compute fake Haversine speed spike");
  assert.deepEqual(wakeFix.speedSamples, []);
});

test("findNearbyRadarStations detects nearest operational station, distance, and < 600m secondary cluster", () => {
  const sudirman = byName("Sudirman");
  assert.ok(sudirman);

  // Tepat di sekitar Sudirman / Dukuh Atas / BNI City -> stasiun kedua < 600 m ikut muncul
  const cluster = findNearbyRadarStations(data.stations, sudirman.lat, sudirman.lng);
  assert.ok(cluster);
  assert.equal(cluster.primary.station.id, sudirman.id);
  assert.equal(cluster.primary.meters, 0);
  assert.ok(cluster.secondary, "expected nearby secondary station within 600m at Sudirman/Dukuh Atas");
  assert.ok(cluster.secondary.meters < 600);
  assert.notEqual(cluster.secondary.station.id, sudirman.id);

  // Stasiun terpisah jauh (> 2 km dari moda lain, mis. Rangkasbitung) -> secondary null
  const rangkas = data.stations.find((s) => s.name === "Rangkasbitung");
  assert.ok(rangkas);
  const isolated = findNearbyRadarStations(data.stations, rangkas.lat, rangkas.lng);
  assert.ok(isolated);
  assert.equal(isolated.primary.station.id, rangkas.id);
  assert.equal(isolated.secondary, null);

  // Stasiun belum beroperasi (operational: false) dilewati
  const inactiveFirst = [
    { id: "off-1", name: "Belum Aktif", lat: -6.2, lng: 106.8, operational: false },
    { id: "on-1", name: "Aktif", lat: -6.2005, lng: 106.8, operational: true },
  ];
  const filtered = findNearbyRadarStations(inactiveFirst, -6.2, 106.8);
  assert.equal(filtered.primary.station.id, "on-1");

  // Koordinat tidak valid -> null
  assert.equal(findNearbyRadarStations(data.stations, NaN, 106.8), null);

  // Multimoda di area TOD Sudirman/Dukuh Atas -> mencakup rel utama (KRL, MRT, LRT) + halte bus terdekat
  const modes = new Set(cluster.stations.map((item) => item.station.mode));
  assert.ok(cluster.stations.length >= 3 && cluster.stations.length <= 5);
  assert.ok(modes.has("krl") && modes.has("mrt") && modes.has("lrt-jabodebek"));

  // Filter moda aktif (mis. hanya "mrt") -> mengembalikan stasiun MRT terdekat saja
  const mrtOnly = findNearbyRadarStations(data.stations, sudirman.lat, sudirman.lng, {
    mode: "mrt",
  });
  assert.ok(mrtOnly);
  assert.equal(mrtOnly.primary.station.mode, "mrt");
  assert.ok(mrtOnly.stations.every((item) => item.station.mode === "mrt"));
});

test("getNearestStationRadar returns next 3-4 departures during peak hour and handles ended operational hours", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };

  try {
    const sudirman = byName("Sudirman");
    const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));

    // Jam padat pagi hari kerja (07:30 WIB) -> 4 keberangkatan berikutnya urut kronologis dengan nomor KA & sisa menit
    const peak = getNearestStationRadar(data, sudirman.lat, sudirman.lng, {
      lineById,
      now: { sec: 7 * 3600 + 30 * 60, dow: 2, d: 1, m: 12, y: 2026 },
      limit: 4,
    });
    assert.equal(peak.ok, true);
    assert.equal(peak.active.station.id, sudirman.id);
    assert.ok(peak.secondary, "expected secondary station near Sudirman");
    assert.equal(peak.departures.length, 4);
    assert.equal(peak.isOperationalEnded, false);
    for (let i = 0; i < peak.departures.length; i++) {
      const dep = peak.departures[i];
      assert.ok(dep.lineId && dep.dest && dep.time);
      assert.ok(dep.trainId, "expected KA number for KRL Sudirman departure");
      assert.ok(dep.minutesLeft >= 0);
      if (i > 0) {
        assert.ok(dep.depOpSec >= peak.departures[i - 1].depOpSec);
      }
    }

    // Bisa langsung membentuk rute live tracking dari baris keberangkatan radar
    const trackingRoute = buildNearbyDepartureRoute(peak.active.station, peak.departures[0], {
      stationById: stById,
      lineById,
    });
    assert.ok(trackingRoute && trackingRoute.legs.length === 1);
    assert.equal(trackingRoute.from.id, sudirman.id);

    // Berpindah ke stasiun rel terdekat kedua di klaster yang sama
    const secondaryRail = peak.stations.find((item) => item.kind === "rail" && item.station.id !== sudirman.id);
    assert.ok(secondaryRail, "expected a secondary rail station near Sudirman");
    const switched = getNearestStationRadar(data, sudirman.lat, sudirman.lng, {
      lineById,
      now: { sec: 7 * 3600 + 30 * 60, dow: 2, d: 1, m: 12, y: 2026 },
      limit: 4,
      stationId: secondaryRail.station.id,
    });
    assert.equal(switched.active.station.id, secondaryRail.station.id);
    assert.ok(switched.departures.length >= 3);

    // Jam operasional habis (01:30 WIB dini hari setelah kereta terakhir) -> departures kosong, isOperationalEnded true
    const velodrome = data.stations.find((s) => s.mode === "lrt-jakarta" && s.name === "Velodrome");
    assert.ok(velodrome);
    const ended = getNearbyStationDepartures(velodrome, {
      lineById,
      now: { sec: 23 * 3600 + 45 * 60, dow: 2, d: 1, m: 12, y: 2026 },
      limit: 4,
    });
    assert.equal(ended.departures.length, 0);
    assert.equal(ended.isOperationalEnded, true);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("resolveRouteBoardingAnchor and createTrackingSession anchor mid-route boardingStop (Tanah Abang -> Serpong pressed at Sudimara)", () => {
  const thb = byName("Tanah Abang");
  const plm = byName("Palmerah");
  const kby = byName("Kebayoran");
  const pdr = byName("Pondok Ranji");
  const jmg = byName("Jurangmangu");
  const sdm = byName("Sudimara");
  const rwb = byName("Rawa Buntu");
  const srp = byName("Serpong");
  assert.ok(thb && plm && kby && pdr && jmg && sdm && rwb && srp);

  const plannedStops = [thb, plm, kby, pdr, jmg, sdm, rwb, srp];
  const plannedStopTimes = [
    { sec: 8 * 3600 + 0 * 60, time: "08:00", exact: true },
    { sec: 8 * 3600 + 5 * 60, time: "08:05", exact: true },
    { sec: 8 * 3600 + 10 * 60, time: "08:10", exact: true },
    { sec: 8 * 3600 + 16 * 60, time: "08:16", exact: true },
    { sec: 8 * 3600 + 20 * 60, time: "08:20", exact: true },
    { sec: 8 * 3600 + 25 * 60, time: "08:25", exact: true },
    { sec: 8 * 3600 + 30 * 60, time: "08:30", exact: true },
    { sec: 8 * 3600 + 35 * 60, time: "08:35", exact: true },
  ];
  const plannedRoute = {
    from: thb,
    to: srp,
    sameStation: false,
    viaLabel: "Langsung",
    departSec: plannedStopTimes[0].sec,
    departTime: plannedStopTimes[0].time,
    arriveSec: plannedStopTimes[7].sec,
    arriveTime: plannedStopTimes[7].time,
    totalMinutes: 35,
    totalStops: 7,
    transfers: 0,
    legs: [
      {
        type: "ride",
        line: lineById["krl-R"],
        trainId: "1622",
        trainDest: "Rangkasbitung",
        departSec: plannedStopTimes[0].sec,
        departTime: plannedStopTimes[0].time,
        arriveSec: plannedStopTimes[7].sec,
        arriveTime: plannedStopTimes[7].time,
        minutes: 35,
        stops: plannedStops,
        stopTimes: plannedStopTimes,
      },
    ],
  };

  // Pengguna menekan "Sudah di kereta" saat posisi GPS sudah berada di Sudimara
  const anchor = resolveRouteBoardingAnchor(plannedRoute, { lat: sdm.lat, lng: sdm.lng });
  assert.equal(anchor.anchored, true);
  assert.equal(anchor.anchoredMidRoute, true);
  assert.equal(anchor.boardingStop.stationId, sdm.id);
  assert.equal(anchor.boardingStop.stationName, "Sudimara");
  assert.equal(anchor.boardingStop.originalOriginName, "Tanah Abang");
  assert.equal(anchor.route.from.id, sdm.id);
  assert.equal(anchor.route.to.id, srp.id);
  assert.equal(anchor.route.departTime, "08:25");
  assert.equal(anchor.route.arriveTime, "08:35");
  assert.equal(anchor.route.totalStops, 2);
  assert.deepEqual(
    anchor.route.legs[0].stops.map((s) => s.name),
    ["Sudimara", "Rawa Buntu", "Serpong"]
  );

  // createTrackingSession dengan gpsFix otomatis menjangkarkan boardingStop & baseline jadwal ke Sudimara
  const session = createTrackingSession(plannedRoute, {
    gpsFix: { lat: sdm.lat, lng: sdm.lng },
    startedAt: 1700000000000,
  });
  assert.ok(session);
  assert.equal(session.boardingStop.stationId, sdm.id);
  assert.equal(session.boardingStop.anchoredMidRoute, true);
  assert.equal(session.departureTime, "08:25");
  assert.equal(session.stops[0].stationId, sdm.id);
  assert.equal(session.stops.at(-1).stationId, srp.id);

  // GPS jauh di luar koridor rute (> 1.5 km) tidak boleh memaksa anchoring palsu
  const farAway = resolveRouteBoardingAnchor(plannedRoute, { lat: -6.12, lng: 106.95 });
  assert.equal(farAway.anchored, false);
  assert.equal(farAway.boardingStop, null);
  assert.equal(farAway.route.from.id, thb.id);
});

test("buildHubTransitPreview inspects Lanjutan train schedule without disrupting active tracking session", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };

  try {
    const mri = byName("Manggarai");
    const sud = byName("Sudirman");
    const thb = byName("Tanah Abang");
    const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));

    // Sesi aktif sedang berjalan di Lin Cikarang
    const activeRoute = {
      from: mri,
      to: thb,
      departSec: 8 * 3600,
      departTime: "08:00",
      arriveSec: 8 * 3600 + 12 * 60,
      arriveTime: "08:12",
      legs: [
        {
          type: "ride",
          line: lineById["krl-C"],
          trainId: "5519",
          departSec: 8 * 3600,
          departTime: "08:00",
          arriveSec: 8 * 3600 + 12 * 60,
          arriveTime: "08:12",
          minutes: 12,
          stops: [mri, sud, thb],
          stopTimes: [
            { sec: 8 * 3600, time: "08:00" },
            { sec: 8 * 3600 + 6 * 60, time: "08:06" },
            { sec: 8 * 3600 + 12 * 60, time: "08:12" },
          ],
        },
      ],
    };
    const activeSession = createTrackingSession(activeRoute, { isQuickOnboard: true });
    const beforeTripId = activeSession.lockedTripId;

    // Ambil grup Lanjutan di Manggarai (mis. Lin Bogor) dan buka pratinjau
    const groups = getHubTransitGroups(mri, {
      currentLineId: "krl-C",
      stationById: stById,
      lineById,
      now: { sec: 8 * 3600, dow: 2, d: 1, m: 12, y: 2026 },
    });
    const bogorGroup = groups.find((g) => g.lineId === "krl-B");
    assert.ok(bogorGroup && bogorGroup.items.length > 0);

    const opt = bogorGroup.items[0];
    const preview = buildHubTransitPreview(opt, mri);
    assert.ok(preview);
    assert.equal(preview.originName, "Manggarai");
    assert.ok(preview.stops.length >= 2);
    assert.equal(preview.stops[0].stationId, mri.id);
    assert.ok(preview.stops.every((s) => s.stationName && s.time));

    // Sesi aktif tidak terputus atau berubah saat pengguna hanya mengetuk pratinjau
    assert.equal(activeSession.lockedTripId, beforeTripId);
    assert.equal(activeSession.trainId, "5519");
  } finally {
    globalThis.window = prevWindow;
  }
});

test("hub Lanjutan hysteresis suppresses > 2 stops ahead, stabilizes <= 2 stops, and holds until > 200m moving", () => {
  assert.equal(HUB_TRANSIT_PREVIEW_MAX_STOPS, 2);
  assert.equal(GPS_HUB_DEPART_HYSTERESIS_METERS, 200);

  const buaran = data.stations.find((s) => s.name === "Buaran");
  const kld = data.stations.find((s) => s.name === "Klender");
  const mtr = data.stations.find((s) => s.mode === "krl" && s.name === "Matraman");
  const mri = data.stations.find((s) => s.mode === "krl" && s.name === "Manggarai");
  const sud = data.stations.find((s) => s.mode === "krl" && s.name === "Sudirman");
  assert.ok(buaran && kld && mtr && mri && sud);

  // Rute dengan 3 stasiun non-hub sebelum hub Manggarai:
  // Buaran (0) -> Klender (1) -> Matraman (2) -> Manggarai (3, hub) -> Sudirman (4)
  const route = {
    from: buaran,
    to: sud,
    departSec: 9 * 3600,
    departTime: "09:00",
    arriveSec: 9 * 3600 + 20 * 60,
    arriveTime: "09:20",
    legs: [
      {
        type: "ride",
        line: lineById["krl-C"],
        trainId: "5521",
        departSec: 9 * 3600,
        departTime: "09:00",
        arriveSec: 9 * 3600 + 20 * 60,
        arriveTime: "09:20",
        minutes: 20,
        stops: [buaran, kld, mtr, mri, sud],
        stopTimes: [
          { sec: 9 * 3600, time: "09:00" },
          { sec: 9 * 3600 + 4 * 60, time: "09:04" },
          { sec: 9 * 3600 + 10 * 60, time: "09:10" },
          { sec: 9 * 3600 + 15 * 60, time: "09:15" },
          { sec: 9 * 3600 + 20 * 60, time: "09:20" },
        ],
      },
    ],
  };
  const session = createTrackingSession(route, { isQuickOnboard: true, startedAt: 1700000000000 });

  // 3 stasiun sebelum Manggarai (di Buaran, index 0): preview belum muncul (> 2 stasiun)
  const p3Stops = evaluateTrackingProgress(
    session,
    { lat: buaran.lat, lng: buaran.lng, accuracy: 15, speed: 0, timestamp: 1700000000000 },
    null,
    9 * 3600,
    { allStations: data.stations }
  );
  assert.equal(p3Stops.upcomingTransitPreview, null);

  // 2 stasiun sebelum Manggarai (di Klender, index 1): preview stabil baik saat berhenti maupun melaju
  const p2StopsSlow = evaluateTrackingProgress(
    session,
    { lat: kld.lat, lng: kld.lng, accuracy: 15, speed: 0, timestamp: 1700000240000 },
    p3Stops,
    9 * 3600 + 4 * 60,
    { allStations: data.stations }
  );
  assert.equal(p2StopsSlow.upcomingTransitPreview?.transitStationName, "Manggarai");
  assert.equal(p2StopsSlow.upcomingTransitPreview?.stopsUntilTransit, 2);

  const p2StopsFast = evaluateTrackingProgress(
    session,
    { lat: kld.lat, lng: kld.lng, accuracy: 15, speed: 14, timestamp: 1700000260000 },
    p2StopsSlow,
    9 * 3600 + 4 * 60 + 20,
    { allStations: data.stations }
  );
  assert.equal(p2StopsFast.upcomingTransitPreview?.transitStationName, "Manggarai");
  assert.equal(p2StopsFast.upcomingTransitPreview?.stopsUntilTransit, 2);
});

test("groupQuickOnboardByCorridor collapses Bekasi/Cikarang into 1 corridor, flags short-turn, and updateTrackingDestination + GPS auto-clear work", () => {
  const mri = data.stations.find((s) => s.mode === "krl" && s.name === "Manggarai");
  const mtr = data.stations.find((s) => s.mode === "krl" && s.name === "Matraman");
  const bks = data.stations.find((s) => s.mode === "krl" && s.name === "Bekasi");
  const bkst = data.stations.find((s) => s.mode === "krl" && s.name === "Bekasi Timur");
  const tbn = data.stations.find((s) => s.mode === "krl" && s.name === "Tambun");
  const ckr = data.stations.find((s) => s.mode === "krl" && s.name === "Cikarang");
  const sud = data.stations.find((s) => s.mode === "krl" && s.name === "Sudirman");
  const thb = data.stations.find((s) => s.mode === "krl" && s.name === "Tanah Abang");
  assert.ok(mri && mtr && bks && bkst && tbn && ckr && sud && thb);

  const lineC = lineById["krl-C"];
  const mockOptions = [
    {
      id: "opt-bekasi",
      lineId: "krl-C",
      line: lineC,
      lineName: "Commuter Line Cikarang",
      dest: "Bekasi",
      terminusName: "Bekasi",
      departureTime: "08:02",
      departSec: 8 * 3600 + 2 * 60,
      deltaMinutes: 2,
      movedTowardNextStop: true,
      trainId: "5519",
      stops: [
        { station: mri, sec: 8 * 3600 + 2 * 60, time: "08:02", exact: true },
        { station: mtr, sec: 8 * 3600 + 6 * 60, time: "08:06", exact: true },
        { station: bks, sec: 8 * 3600 + 24 * 60, time: "08:24", exact: true },
      ],
    },
    {
      id: "opt-cikarang",
      lineId: "krl-C",
      line: lineC,
      lineName: "Commuter Line Cikarang",
      dest: "Cikarang",
      terminusName: "Cikarang",
      departureTime: "08:10",
      departSec: 8 * 3600 + 10 * 60,
      deltaMinutes: 10,
      movedTowardNextStop: false,
      trainId: "5521",
      stops: [
        { station: mri, sec: 8 * 3600 + 10 * 60, time: "08:10", exact: true },
        { station: mtr, sec: 8 * 3600 + 14 * 60, time: "08:14", exact: true },
        { station: bks, sec: 8 * 3600 + 32 * 60, time: "08:32", exact: true },
        { station: bkst, sec: 8 * 3600 + 37 * 60, time: "08:37", exact: true },
        { station: tbn, sec: 8 * 3600 + 42 * 60, time: "08:42", exact: true },
        { station: ckr, sec: 8 * 3600 + 52 * 60, time: "08:52", exact: true },
      ],
    },
    {
      id: "opt-west",
      lineId: "krl-C",
      line: lineC,
      lineName: "Commuter Line Cikarang",
      dest: "Tanah Abang",
      terminusName: "Tanah Abang",
      departureTime: "08:01",
      departSec: 8 * 3600 + 1 * 60,
      deltaMinutes: 1,
      movedTowardNextStop: false,
      trainId: "5518",
      stops: [
        { station: mri, sec: 8 * 3600 + 1 * 60, time: "08:01", exact: true },
        { station: sud, sec: 8 * 3600 + 6 * 60, time: "08:06", exact: true },
        { station: thb, sec: 8 * 3600 + 12 * 60, time: "08:12", exact: true },
      ],
    },
  ];

  // Tanpa tujuan: Bekasi + Cikarang digabung jadi 1 koridor, dan koridor searah GPS naik ke urutan #1
  const allCorridors = groupQuickOnboardByCorridor(mockOptions);
  assert.equal(allCorridors.length, 2);
  assert.equal(allCorridors[0].corridorLabel, "Bekasi / Cikarang");
  assert.equal(allCorridors[0].nextStopName, "Matraman");
  assert.equal(allCorridors[0].movedTowardNextStop, true);
  assert.equal(allCorridors[0].shortTurnWarning, null);

  // Dengan tujuan Tambun: hanya koridor timur yang lolos & muncul peringatan short-turn Bekasi
  const toTambun = groupQuickOnboardByCorridor(mockOptions, { targetDestId: tbn.id });
  assert.equal(toTambun.length, 1);
  assert.equal(toTambun[0].selectedOption.id, "opt-cikarang");
  assert.equal(toTambun[0].shortTurnStopId, bks.id);
  assert.match(toTambun[0].shortTurnWarning, /Bekasi/);

  // Bangun sesi tracking ke Tambun + ubah tujuan ke Cikarang dengan updateTrackingDestination
  const route = buildQuickOnboardRoute(toTambun[0].selectedOption, tbn.id);
  const session = createTrackingSession(route, {
    isQuickOnboard: true,
    shortTurnWarning: toTambun[0].shortTurnWarning,
    shortTurnStopId: toTambun[0].shortTurnStopId,
    corridorStops: toTambun[0].longestOption.stops,
    startedAt: 1700000000000,
  });
  assert.equal(session.route.to.id, tbn.id);
  const extended = updateTrackingDestination(session, ckr.id);
  assert.equal(extended.lockedTripId, session.lockedTripId);
  assert.equal(extended.route.to.id, ckr.id);
  assert.equal(extended.stops.at(-1).stationId, ckr.id);

  // Saat masih di Bekasi -> peringatan short-turn tetap ada; saat lanjut ke Bekasi Timur -> peringatan hilang otomatis
  const pAtBks = evaluateTrackingProgress(
    extended,
    { lat: bks.lat, lng: bks.lng, accuracy: 15, speed: 0, timestamp: 1700001000000 },
    null,
    8 * 3600 + 32 * 60
  );
  assert.ok(pAtBks.shortTurnWarning);

  const pAtBkst = evaluateTrackingProgress(
    extended,
    { lat: bkst.lat, lng: bkst.lng, accuracy: 15, speed: 12, timestamp: 1700001300000 },
    pAtBks,
    8 * 3600 + 37 * 60
  );
  assert.equal(pAtBkst.shortTurnWarning, null);
});

test("buildRideSimulationSteps generates step-by-step commuter guidance for Cisauk -> Karawang and walking transfers", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    // 1. Cisauk -> Karawang: KRL Rangkasbitung -> transit tanpa tap-out Tanah Abang -> KRL Cikarang -> tap-out & tiket Access by KAI Cikarang -> tiba Karawang
    const opts = findRouteOptions(data, byName("Cisauk").id, byName("Karawang").id, { sec: 8 * 3600, dow: 2 });
    assert.ok(opts.length > 0);
    const steps = buildRideSimulationSteps(opts[0]);
    assert.equal(steps[0].kind, "board");
    assert.match(steps[0].title, /Cisauk/);
    assert.ok(steps[0].tips.some((t) => /Access by KAI/i.test(t)), "expected early reminder for KA Lokal ticket");

    const tanahAbangTransfer = steps.find((s) => s.kind === "transfer" && /Tanah Abang/.test(s.title));
    assert.ok(tanahAbangTransfer, "expected transfer step at Tanah Abang");
    assert.match(tanahAbangTransfer.instruction, /tidak perlu tap-out/i);

    const cikarangTransfer = steps.find((s) => s.kind === "transfer" && /Cikarang/.test(s.title));
    assert.ok(cikarangTransfer, "expected transfer step at Cikarang");
    assert.match(cikarangTransfer.instruction, /Tap-out/i);
    assert.ok(cikarangTransfer.tips.some((t) => /Access by KAI/i.test(t)));

    const last = steps.at(-1);
    assert.equal(last.kind, "arrive");
    assert.match(last.title, /Karawang/);
    assert.ok(steps.every((s) => s.focusPoint && Number.isFinite(s.focusPoint.lat)));

    // 2. Rute lintas moda dengan jalan kaki (Blok M -> Manggarai) menghasilkan langkah walk
    const walkRoute = findRoute(data, byName("Blok M").id, byName("Manggarai").id);
    const walkSteps = buildRideSimulationSteps(walkRoute);
    assert.ok(walkSteps.some((s) => s.kind === "walk"), "expected walk step for cross-mode transfer");
    assert.equal(buildRideSimulationSteps(null).length, 0);

    // 3. Track kontinu Cisauk -> Karawang menginterpolasi koordinat halus & ganti panduan otomatis
    const track = buildSimulationTrack(opts[0]);
    assert.ok(track && track.points.length > 50 && track.totalMeters > 50000);
    const s0 = sampleSimulationTrack(track, 0);
    const sMid = sampleSimulationTrack(track, 0.5);
    const sEnd = sampleSimulationTrack(track, 1);
    assert.equal(s0.guidance.kind, "board");
    assert.ok(sMid.simClockSec > s0.simClockSec && sMid.simClockSec < sEnd.simClockSec);
    assert.equal(sEnd.guidance.kind, "arrive");
    assert.ok(Math.abs(sEnd.lat - byName("Karawang").lat) < 0.01);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("TransJabodetabek loads 16 separate routes with Wikipedia NBRT styling, no fake schedules, and clean mode isolation", () => {
  const expectedCodes = [
    "B11", "B21", "B25", "B41", "B51",
    "D11", "D21", "D41", "P11",
    "S11", "S21", "S22", "S61",
    "T11", "T12", "T31",
  ];
  const tjbLines = data.lines.filter((l) => l.mode === "tjb");
  const tjbStations = data.stations.filter((s) => s.mode === "tjb");
  assert.equal(tjbLines.length, 16);
  assert.ok(tjbStations.length >= 300);

  const lineById = Object.fromEntries(data.lines.map((l) => [l.id, l]));
  for (const code of expectedCodes) {
    const line = lineById[`tjb-${code}`];
    assert.ok(line, `missing TransJabodetabek line tjb-${code}`);
    assert.equal(line.mode, "tjb");
    assert.ok(line.paths.length >= 1, `tjb-${code} missing polyline`);
    assert.ok(line.stations.length >= 2, `tjb-${code} missing stops`);
    const vis = getLineVisual(line, "tjb");
    assert.equal(vis.code, code);
    assert.equal(vis.shape, "circle");
    assert.equal(vis.filled, true);
    assert.match(vis.bgClass, /^bg-line-tjb-/);
  }

  // Warna resmi Wikipedia Modul:Adjacent_stations/Transjakarta/NBRT
  assert.equal(getLineVisual(lineById["tjb-B11"], "tjb").varName, "--line-tjb-b11");
  assert.equal(getLineVisual(lineById["tjb-S11"], "tjb").varName, "--line-tjb-s11");
  assert.equal(getLineVisual(lineById["tjb-P11"], "tjb").varName, "--line-tjb-sage");
  assert.equal(getLineVisual(lineById["tjb-T31"], "tjb").varName, "--line-tjb-sage");

  // Terisolasi penuh dari TransJakarta BRT dan stasiun rel
  assert.equal(
    data.stations.some((s) => s.mode !== "tjb" && (s.lines || []).some((id) => id.startsWith("tjb-"))),
    false
  );
  assert.equal(
    tjbStations.some((s) => (s.lines || []).some((id) => !id.startsWith("tjb-"))),
    false
  );
  // Halte Non-BRT tidak memiliki kode nomor BRT (1-11 dst.)
  assert.equal(tjbStations.every((s) => getStationCodes(s).length === 0), true);

  // Tarif resmi TransJabodetabek & tidak ada papan jadwal headway sintetis meski timetables termuat
  const fare = getLineFareInfo(lineById["tjb-B11"], "tjb");
  assert.equal(fare.minFare, 2000);
  assert.equal(fare.maxFare, 3500);
  assert.equal(fare.minBalance, 5000);
  const sampleStop = tjbStations[0];
  const prevWin = globalThis.window;
  const ttTxt = fs.readFileSync(new URL("../../js/timetables.js", import.meta.url), "utf8");
  const ttStart = ttTxt.indexOf("{", ttTxt.lastIndexOf("window.TRANSIT_TIMETABLES"));
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_TIMETABLES: JSON.parse(ttTxt.slice(ttStart, ttTxt.lastIndexOf("}") + 1)),
  };
  try {
    assert.equal(getStationBoard(sampleStop, lineById).hasData, false);
  } finally {
    globalThis.window = prevWin;
  }

  // Tersedia di Radar Transportasi Terdekat & Quick Onboard (tanpa jadwal palsu)
  const radarAtTjb = findNearbyRadarStations(data.stations, sampleStop.lat, sampleStop.lng, { mode: "all" });
  assert.equal((radarAtTjb.stations || []).some((r) => r.station.mode === "tjb"), true);
  const radarTjbOnly = getNearestStationRadar(data, sampleStop.lat, sampleStop.lng, {
    lineById,
    mode: "tjb",
  });
  assert.equal(radarTjbOnly.ok, true);
  assert.equal(radarTjbOnly.active.kind, "bus");
  assert.equal(radarTjbOnly.departures.length, 0);
  assert.ok(radarTjbOnly.routes.length >= 1);
  const quickAtTjb = findQuickOnboardStation(data.stations, sampleStop.lat, sampleStop.lng);
  assert.ok(quickAtTjb && quickAtTjb.ok && quickAtTjb.station.mode === "tjb");

  // Terindeks pada pencarian
  const idx = buildSearchIndex(data);
  const b11Hits = runSearch(idx, "B11", { type: "line" });
  assert.ok(b11Hits.some((h) => h.id === "tjb-B11"));
});

test("Royaltrans loads 10 canonical premium routes with Wikipedia NBRT roundel styling, Rp 20.000 flat fare, and clean isolation", () => {
  const expectedCodes = ["1K", "1T", "6P", "B13", "B14", "D31", "D32", "S12", "S14", "S31"];
  const rtLines = data.lines.filter((l) => l.mode === "royaltrans");
  const rtStations = data.stations.filter((s) => s.mode === "royaltrans");
  assert.equal(rtLines.length, 10);
  assert.ok(rtStations.length >= 60);

  const lineById = Object.fromEntries(data.lines.map((l) => [l.id, l]));
  for (const code of expectedCodes) {
    const line = lineById[`rt-${code}`];
    assert.ok(line, `missing Royaltrans line rt-${code}`);
    assert.equal(line.mode, "royaltrans");
    assert.equal(line.paths.length, 2, `rt-${code} should have 2 directional paths`);
    assert.ok(line.stations.length >= 2, `rt-${code} missing stops`);
    const vis = getLineVisual(line, "royaltrans");
    assert.equal(vis.code, code);
    assert.equal(vis.shape, "circle");
    assert.equal(vis.filled, true);
    assert.match(vis.bgClass, /^bg-line-rt-/);
  }

  // Tidak ada duplikat varian R (S12R/S14R/S31R)
  assert.equal(lineById["rt-S12R"], undefined);
  assert.equal(lineById["rt-S14R"], undefined);
  assert.equal(lineById["rt-S31R"], undefined);

  // Warna resmi Wikipedia Modul:Adjacent_stations/Transjakarta/NBRT
  assert.equal(getLineVisual(lineById["rt-1K"], "royaltrans").varName, "--line-rt-1k");
  assert.equal(getLineVisual(lineById["rt-B13"], "royaltrans").varName, "--line-rt-b13");
  assert.equal(getLineVisual(lineById["rt-S12"], "royaltrans").varName, "--line-rt-s12");

  // Terisolasi penuh dari BRT TJ, TransJabodetabek, dan rel
  assert.equal(
    data.stations.some((s) => s.mode !== "royaltrans" && (s.lines || []).some((id) => id.startsWith("rt-"))),
    false
  );
  assert.equal(rtStations.every((s) => getStationCodes(s).length === 0), true);

  // Tarif komersial Rp 20.000 flat (tidak terpotong tarif pagi & tidak masuk JakLingko)
  const fare = getLineFareInfo(lineById["rt-1K"], "royaltrans");
  assert.equal(fare.minFare, 20000);
  assert.equal(fare.maxFare, 20000);
  assert.equal(fare.minBalance, 20000);

  const sampleStop = rtStations[0];
  const prevWin = globalThis.window;
  const ttTxt = fs.readFileSync(new URL("../../js/timetables.js", import.meta.url), "utf8");
  const ttStart = ttTxt.indexOf("{", ttTxt.lastIndexOf("window.TRANSIT_TIMETABLES"));
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_TIMETABLES: JSON.parse(ttTxt.slice(ttStart, ttTxt.lastIndexOf("}") + 1)),
  };
  try {
    assert.equal(getStationBoard(sampleStop, lineById).hasData, false);
  } finally {
    globalThis.window = prevWin;
  }

  // Tersedia di Radar Transportasi Terdekat & Quick Onboard (tanpa jadwal palsu)
  const radarAtRt = findNearbyRadarStations(data.stations, sampleStop.lat, sampleStop.lng, { mode: "all" });
  assert.equal((radarAtRt.stations || []).some((r) => r.station.mode === "royaltrans"), true);
  const radarRtOnly = getNearestStationRadar(data, sampleStop.lat, sampleStop.lng, {
    lineById,
    mode: "royaltrans",
  });
  assert.equal(radarRtOnly.ok, true);
  assert.equal(radarRtOnly.active.kind, "bus");
  assert.equal(radarRtOnly.departures.length, 0);
  assert.ok(radarRtOnly.routes.length >= 1);
  const quickAtRt = findQuickOnboardStation(data.stations, sampleStop.lat, sampleStop.lng);
  assert.ok(quickAtRt && quickAtRt.ok && quickAtRt.station.mode === "royaltrans");

  // Pencarian
  const idx = buildSearchIndex(data);
  const rtHits = runSearch(idx, "royaltrans", { type: "line" });
  assert.equal(rtHits.length, 8); // default limit 8
  assert.ok(runSearch(idx, "B13", { type: "line" }).some((h) => h.id === "rt-B13"));
});

test("route polylines have no sharp hairpin turns (>= 115°) on any bus bundle, no rail backtrack spikes, and preserve road curves", async () => {
  const busModes = new Set(["tj", "tj-lintas", "tjb", "royaltrans", "bsd", "nonbrt", "mikrotrans"]);
  const turnAngleDeg = (a, b, c) => {
    const cosLat = Math.cos((b[0] * Math.PI) / 180);
    const v1x = (b[1] - a[1]) * cosLat;
    const v1y = b[0] - a[0];
    const v2x = (c[1] - b[1]) * cosLat;
    const v2y = c[0] - b[0];
    const n1 = Math.hypot(v1x, v1y);
    const n2 = Math.hypot(v2x, v2y);
    if (!n1 || !n2) return 0;
    const dot = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (n1 * n2)));
    return (Math.acos(dot) * 180) / Math.PI;
  };

  const nonbrtChunk = await loadLazyTransitMode("nonbrt");
  const mikroChunk = await loadLazyTransitMode("mikrotrans");
  const allLines = [
    ...(rawData.lines || []),
    ...(nonbrtChunk?.lines || []),
    ...(mikroChunk?.lines || []),
  ];

  const sharpBus = [];
  const railSpikes = [];
  for (const line of allLines) {
    for (let pi = 0; pi < (line.paths || []).length; pi++) {
      const path = line.paths[pi];
      for (let i = 1; i < path.length - 1; i++) {
        const ang = turnAngleDeg(path[i - 1], path[i], path[i + 1]);
        if (busModes.has(line.mode)) {
          if (ang >= 115) sharpBus.push(`${line.id}[${pi}:${i}]=${ang.toFixed(1)}°`);
        } else if (ang >= 170) {
          const d13 = Math.hypot(
            (path[i + 1][1] - path[i - 1][1]) * Math.cos((path[i][0] * Math.PI) / 180),
            path[i + 1][0] - path[i - 1][0]
          ) * 111320;
          if (d13 <= 2) railSpikes.push(`${line.id}[${pi}:${i}]=${ang.toFixed(1)}°`);
        }
      }
    }
  }
  assert.deepEqual(sharpBus, [], `Sharp bus turns found: ${sharpBus.slice(0, 5).join(", ")}`);
  assert.deepEqual(railSpikes, [], `Rail backtrack spikes found: ${railSpikes.join(", ")}`);

  // Pastikan tikungan jalan nyata & bundaran tidak terpotong garis lurus diagonal
  const jak41 = (mikroChunk?.lines || []).find((l) => l.id === "mikro-JAK.41");
  assert.ok(
    jak41?.paths?.[0]?.some(([lat, lng]) => Math.abs(lat - -6.21118) < 0.0001 && Math.abs(lng - 106.87367) < 0.0001),
    "mikro-JAK.41 must preserve Jl. Pisangan Baru Tengah Raya corner instead of cutting diagonally"
  );
  const nbrt1F = (nonbrtChunk?.lines || []).find((l) => l.id === "nbrt-1F");
  const senayan1FPts = (nbrt1F?.paths?.[1] || []).filter(
    ([lat, lng]) => lat >= -6.2305 && lat <= -6.2282 && lng >= 106.7983 && lng <= 106.8005
  );
  assert.ok(
    senayan1FPts.length >= 10,
    `nbrt-1F should preserve Bundaran Senayan roundabout curve (>=10 pts, got ${senayan1FPts.length})`
  );
  // Royaltrans 1K harus menempel di jalan Patung Pemuda (tidak melenceng ke selatan/barat di luar jalan)
  const rt1k = (rawData.lines || []).find((l) => l.id === "rt-1K");
  const rt1kSenayan = (rt1k?.paths?.[1] || []).filter(
    ([lat, lng]) => lat >= -6.2297 && lat <= -6.2284 && lng >= 106.799 && lng <= 106.8001
  );
  assert.ok(
    rt1kSenayan.length >= 8 && rt1kSenayan.every(([lat]) => lat >= -6.22956),
    `rt-1K should hug Patung Pemuda OSM carriageway (got ${rt1kSenayan.length} pts)`
  );
});

test("BRT Lintas Koridor (17), Non-BRT Reguler (64), and Mikrotrans (98) load, sort cleanly, share BRT halts without duplication, and keep global search prioritizing Rail/BRT", async () => {
  // 1. 17 BRT Lintas Koridor langsung tersedia di core bundle tanpa menambah node halte baru
  const lintasLines = data.lines.filter((l) => l.mode === "tj-lintas").sort(sortLines);
  assert.equal(lintasLines.length, 17);
  assert.deepEqual(
    lintasLines.map((l) => l.ref),
    ["2A", "3F", "3H", "4D", "5C", "6A", "6B", "6V", "7F", "9A", "9C", "9N", "9ST", "10H", "13B", "13E", "L13E"]
  );
  // Tidak ada simpul baru dengan mode "tj-lintas"; seluruh pemberhentian menumpang pada halte BRT existing
  assert.equal(data.stations.some((s) => s.mode === "tj-lintas"), false);
  const baseStationById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  for (const l of lintasLines) {
    assert.ok(l.stations.length >= 2, `${l.id} should have BRT stops`);
    assert.ok(
      l.stations.every((sid) => baseStationById[sid]?.mode === "tj"),
      `${l.id} stops must all resolve to existing mode === "tj" BRT halts`
    );
  }

  // Visual badge Lintas Koridor: lingkaran warna resmi transjakarta.co.id/rute
  const vis3F = getLineVisual(lineById["tjx-3F"], "tj-lintas");
  assert.equal(vis3F.shape, "circle");
  assert.equal(vis3F.filled, true);
  assert.equal(vis3F.varName, "--line-tjx-3f");
  const vis6A = getLineVisual(lineById["tjx-6A"], "tj-lintas");
  assert.equal(vis6A.shape, "circle");
  assert.equal(vis6A.varName, "--line-tjx-6a");

  // 2. Lazy-load Non-BRT Reguler (64 rute) & Mikrotrans (98 rute) dan gabungkan ke data utama
  const baseBrtCount = data.stations.filter((s) => s.mode === "tj").length;
  const nonbrtChunk = await loadLazyTransitMode("nonbrt");
  const mikroChunk = await loadLazyTransitMode("mikrotrans");
  assert.ok(nonbrtChunk && mikroChunk);

  const merged = mergeLazyTransitData(data, [nonbrtChunk, mikroChunk]);
  const nonbrtLines = merged.lines.filter((l) => l.mode === "nonbrt").sort(sortLines);
  const mikroLines = merged.lines.filter((l) => l.mode === "mikrotrans").sort(sortLines);
  assert.equal(nonbrtLines.length, 64);
  assert.equal(mikroLines.length, 98);

  // Urutan kode rute konsisten (numerik + sufiks)
  assert.equal(nonbrtLines[0].ref, "1A");
  assert.equal(nonbrtLines.at(-1).ref, "51ST");
  assert.equal(mikroLines[0].ref, "JAK.01");
  assert.ok(
    mikroLines.findIndex((l) => l.ref === "JAK.02") < mikroLines.findIndex((l) => l.ref === "JAK.10")
  );
  assert.ok(
    mikroLines.findIndex((l) => l.ref === "JAK.78A") < mikroLines.findIndex((l) => l.ref === "JAK.78B")
  );
  assert.ok(
    mikroLines.findIndex((l) => l.ref === "JAK.99") < mikroLines.findIndex((l) => l.ref === "JAK.100")
  );

  // Halte BRT bersama tidak terduplikasi setelah merge Non-BRT & Mikrotrans
  assert.equal(merged.stations.filter((s) => s.mode === "tj").length, baseBrtCount);
  const mergedStationIds = merged.stations.map((s) => s.id);
  assert.equal(new Set(mergedStationIds).size, mergedStationIds.length, "no duplicate station IDs");
  // Halte BRT yang disinggahi Non-BRT harus menerima ID rute nbrt-* di station.lines
  const brtWithNonBrt = merged.stations.filter(
    (s) => s.mode === "tj" && (s.lines || []).some((id) => id.startsWith("nbrt-"))
  );
  assert.ok(brtWithNonBrt.length > 20, `expected >20 shared BRT halts with Non-BRT routes, got ${brtWithNonBrt.length}`);
  // Stasiun rel tidak boleh ditempeli rute tjx-/nbrt-/mikro-
  assert.equal(
    merged.stations.some(
      (s) =>
        s.mode !== "tj" &&
        s.mode !== "nonbrt" &&
        s.mode !== "mikrotrans" &&
        (s.lines || []).some((id) => id.startsWith("tjx-") || id.startsWith("nbrt-") || id.startsWith("mikro-"))
    ),
    false
  );

  // Bentuk badge & info tarif Non-BRT vs Mikrotrans (mengikuti transjakarta.co.id/rute: lingkaran penuh + tanpa prefiks Non-BRT)
  const line6H = nonbrtLines.find((l) => l.ref === "6H");
  assert.ok(line6H);
  assert.equal(getLineDisplayName(line6H), "6H");
  assert.equal(getLineDisplayName(nonbrtLines[0]), "1A");
  const vis6H = getLineVisual(line6H, "nonbrt");
  assert.equal(vis6H.shape, "circle");
  assert.equal(vis6H.filled, true);
  assert.equal(vis6H.varName, "--line-nbrt-6h");
  assert.equal(getLineFareInfo(line6H, "nonbrt").fareSummary, "Rp 3.500 (wajib tap)");

  const lineJak01 = mikroLines.find((l) => l.ref === "JAK.01");
  assert.ok(lineJak01);
  const visJak01 = getLineVisual(lineJak01, "mikrotrans");
  assert.equal(visJak01.shape, "circle");
  assert.equal(visJak01.filled, true);
  assert.equal(visJak01.varName, "--line-mikrotrans");
  assert.equal(getLineFareInfo(lineJak01, "mikrotrans").fareSummary, "Gratis (Rp 0 · wajib tap)");

  // 3. Pencarian global tetap memprioritaskan Stasiun Rel & Halte BRT di atas plang Non-BRT/Mikrotrans
  const fullIdx = buildSearchIndex(merged);
  const globalHits = runSearch(fullIdx, "blok m", { type: "station", limit: 10 });
  assert.ok(globalHits.length > 0);
  assert.equal(globalHits[0].isPlang, false);
  assert.ok(["mrt", "krl", "lrt-jabodebek", "lrt-jakarta", "tj"].includes(globalHits[0].mode));

  const manggaraiHits = runSearch(fullIdx, "manggarai", { type: "station", limit: 10 });
  assert.ok(manggaraiHits.length > 0);
  assert.equal(manggaraiHits[0].mode, "krl");
  assert.equal(manggaraiHits[0].isPlang, false);

  // Saat filter moda Non-BRT / Mikrotrans aktif, kecocokan plang tampil penuh
  const mikroOnly = runSearch(fullIdx, "pasar", { type: "station", mode: "mikrotrans", limit: 10 });
  assert.ok(mikroOnly.length > 0 && mikroOnly.every((h) => h.mode === "mikrotrans" && h.isPlang));
  const nonbrtOnly = runSearch(fullIdx, "blok m", { type: "station", mode: "nonbrt", limit: 10 });
  assert.ok(nonbrtOnly.length > 0 && nonbrtOnly.every((h) => h.mode === "nonbrt"));

  // Pencarian kode rute baru
  assert.ok(runSearch(fullIdx, "JAK.01", { type: "line" }).some((h) => h.id === "mikro-JAK.01"));
  assert.ok(runSearch(fullIdx, "3F", { type: "line" }).some((h) => h.id === "tjx-3F"));
  assert.ok(runSearch(fullIdx, "6H", { type: "line" }).some((h) => h.id === "nbrt-6H"));
});

test("scoped feeder routing supports door-to-door JAK -> KRL -> Non-BRT, prevents 3+ feeder chains, allows BRT Lintas Koridor, and stays fast", async () => {
  const nonbrtChunk = await loadLazyTransitMode("nonbrt");
  const mikroChunk = await loadLazyTransitMode("mikrotrans");
  const merged = mergeLazyTransitData(data, [nonbrtChunk, mikroChunk]);

  // 1. Skenario door-to-door: plang JAK.01 (Simpang Warakas III) -> KRL -> plang Non-BRT (Taman Ismail Marzuki)
  const fromPlang = "mikro-B05214P";
  const toPlang = "nbrt-B05597P";
  const route = findRoute(merged, fromPlang, toPlang);
  assert.ok(route && !route.sameStation, "expected door-to-door route");
  const rideLegs = route.legs.filter((l) => l.type === "ride");
  const walkLegs = route.legs.filter((l) => l.type === "walk");

  assert.equal(rideLegs[0].line.mode, "mikrotrans", "first leg should be Mikrotrans feeder");
  assert.ok(
    rideLegs.some((l) => l.line.mode === "krl" || l.line.mode === "mrt" || l.line.mode === "tj"),
    "middle backbone should use Rail/BRT"
  );
  assert.equal(rideLegs.at(-1).line.mode, "nonbrt", "final leg should be Non-BRT feeder");
  assert.ok(walkLegs.every((w) => w.meters <= 600), "all walk transfers must stay <= 600 m");

  // Tarif leg Mikrotrans (Rp 0 · Gratis) & Non-BRT (Rp 3.500 di luar tarif pagi)
  const fare = estimateRouteFare(route, { sec: 10 * 3600, dow: 2 });
  assert.ok(fare);
  const mikroIdx = route.legs.findIndex((l) => l.type === "ride" && l.line.mode === "mikrotrans");
  const nonbrtIdx = route.legs.findIndex((l) => l.type === "ride" && l.line.mode === "nonbrt");
  assert.equal(fare.legFareByIndex.get(mikroIdx)?.fare, 0);
  assert.equal(fare.legFareByIndex.get(mikroIdx)?.fareLabel, "Rp 0 · Gratis");
  assert.equal(fare.legFareByIndex.get(nonbrtIdx)?.fare, 3500);
  assert.equal(fare.legFareByIndex.get(nonbrtIdx)?.fareLabel, "Rp 3.500");

  // Setiap leg ride (termasuk Mikrotrans & Non-BRT) punya polyline peta yang valid
  for (const leg of rideLegs) {
    const pts = extractLegPath(leg.line, leg.stops);
    assert.ok(pts.length >= 2, `expected valid map polyline for ${leg.line.id}`);
  }

  // 2. Anti-rantai 3+ Mikrotrans/Non-BRT & benchmark ringan (warm query < 100 ms pada 7.000+ simpul)
  const jak01 = merged.lines.find((l) => l.ref === "JAK.01");
  const jak10 = merged.lines.find((l) => l.ref === "JAK.10");
  const jak28 = merged.lines.find((l) => l.ref === "JAK.28");
  const pairs = [
    [fromPlang, toPlang],
    [jak01.stations[2], jak28.stations[Math.floor(jak28.stations.length / 2)]],
    [jak10.stations[1], jak28.stations[2]],
  ];
  for (const [a, b] of pairs) {
    const t0 = performance.now();
    const res = findRoute(merged, a, b);
    const dt = performance.now() - t0;
    assert.ok(dt < 100, `warm findRoute took ${dt.toFixed(1)}ms, expected < 100ms`);
    if (res && !res.sameStation) {
      const feederLegs = res.legs.filter(
        (l) => l.type === "ride" && (l.line.mode === "mikrotrans" || l.line.mode === "nonbrt")
      );
      assert.ok(
        feederLegs.length <= 2,
        `must never chain 3+ Mikrotrans/Non-BRT legs (got ${feederLegs.length}: ${feederLegs.map((l) => l.line.id).join(", ")})`
      );
    }
  }

  // 3. BRT Lintas Koridor aktif penuh di graf BRT (contoh: Tanjung Priok -> Bundaran Senayan via 10H tanpa transit)
  const line10H = merged.lines.find((l) => l.id === "tjx-10H");
  assert.ok(line10H && line10H.stations.length >= 5);
  const brtLintasRoute = findRoute(merged, line10H.stations[0], line10H.stations.at(-1));
  assert.ok(brtLintasRoute && brtLintasRoute.transfers === 0);
  assert.equal(brtLintasRoute.legs.find((l) => l.type === "ride")?.line.mode, "tj-lintas");
});

test("Mikrotrans (JAK.41) and Non-BRT (6H) separate outbound & return directions cleanly and keep one-way graph consistency", async () => {
  const nonbrtChunk = await loadLazyTransitMode("nonbrt");
  const mikroChunk = await loadLazyTransitMode("mikrotrans");
  const merged = mergeLazyTransitData(data, [nonbrtChunk, mikroChunk]);
  const stById = Object.fromEntries(merged.stations.map((s) => [s.id, s]));

  // JAK.41 punya 2 arah terpisah: Arah Pulo Gadung vs Arah Kp. Melayu
  const jak41 = merged.lines.find((l) => l.id === "mikro-JAK.41");
  assert.ok(jak41);
  const jDirs = getLineDirections(jak41);
  assert.equal(jDirs.length, 2);
  assert.match(jDirs[0].label, /Pulo Gadung/i);
  assert.match(jDirs[1].label, /Melayu/i);
  assert.notEqual(jDirs[0].pathIdx, jDirs[1].pathIdx);

  const jOut = getDisplayLineStations(jak41, stById, 0);
  const jRet = getDisplayLineStations(jak41, stById, 1);
  assert.ok(jOut.length >= 20 && jRet.length >= 20);
  assert.notEqual(jOut[0].id, jRet[0].id, "outbound and return origins should differ");
  assert.equal(jOut[0].name, jRet.at(-1).name, "outbound origin matches return terminus");
  assert.equal(jOut.at(-1).name, jRet[0].name, "outbound terminus matches return origin");

  // Non-BRT 6H punya 2 arah terpisah (bukan loop gabungan 90 titik)
  const line6H = merged.lines.find((l) => l.id === "nbrt-6H");
  assert.ok(line6H);
  const nbDirs = getLineDirections(line6H);
  assert.equal(nbDirs.length, 2);
  assert.match(nbDirs[0].label, /Lebak Bulus/i);
  assert.match(nbDirs[1].label, /Senen/i);
  const nbOut = getDisplayLineStations(line6H, stById, 0);
  const nbRet = getDisplayLineStations(line6H, stById, 1);
  assert.ok(nbOut.length < 70 && nbRet.length < 70, "should pick one-way patterns, not 90-stop combined loop");
  assert.notEqual(nbOut[0].id, nbRet[0].id);

  // Invarian global semua 98 Mikrotrans & 64 Non-BRT:
  // - Seluruh 98 Mikrotrans punya 2 arah terpisah (termasuk JAK.86, JAK.07, JAK.01)
  // - Non-BRT 1-arah hanya rute ekspres searah sejati (7R, 7T, 7U)
  // - Nol arah loop (awal == akhir), nol label gabungan " dan ", nol label duplikat, semua punya polyline valid
  const allMikro = merged.lines.filter((l) => l.mode === "mikrotrans");
  const allNbrt = merged.lines.filter((l) => l.mode === "nonbrt");
  assert.equal(allMikro.length, 98);
  assert.equal(allNbrt.length, 64);

  const mikroOneWay = allMikro.filter((l) => getLineDirections(l).length !== 2).map((l) => l.ref);
  assert.deepEqual(mikroOneWay, [], "all 98 Mikrotrans routes must have 2 separated directions");

  const nbrtOneWay = allNbrt.filter((l) => getLineDirections(l).length === 1).map((l) => l.ref).sort();
  assert.deepEqual(nbrtOneWay, ["7R", "7T", "7U"], "only genuine one-way express Non-BRT routes should remain 1-dir");

  for (const line of [...allMikro, ...allNbrt]) {
    const dirs = getLineDirections(line);
    assert.ok(dirs.length === 1 || dirs.length === 2, `${line.id} unexpected dir count ${dirs.length}`);
    if (dirs.length === 2) {
      assert.notEqual(
        dirs[0].label.toLowerCase(),
        dirs[1].label.toLowerCase(),
        `${line.id} direction labels must differ`
      );
    }
    for (const d of dirs) {
      assert.ok(d.stations.length >= 2, `${line.id} dir ${d.id} too few stops`);
      assert.notEqual(d.stations[0], d.stations.at(-1), `${line.id} dir ${d.id} must not be a closed loop`);
      assert.equal(/\bdan\b/i.test(d.label), false, `${line.id} dir ${d.id} label should not contain 'dan': ${d.label}`);
      assert.ok(
        d.pathIdx >= 0 && Array.isArray(line.paths?.[d.pathIdx]) && line.paths[d.pathIdx].length >= 2,
        `${line.id} dir ${d.id} missing valid path`
      );
    }
  }

  // Regresi khusus: JAK.86 (loop PP dipecah), JAK.07 (2 arah di dir_id sama), JAK.01 & 5M (half-loop dipotong)
  const jak86 = merged.lines.find((l) => l.id === "mikro-JAK.86");
  const j86Dirs = getLineDirections(jak86);
  assert.equal(j86Dirs.length, 2);
  assert.match(j86Dirs[0].label, /Manggarai/i);
  assert.match(j86Dirs[1].label, /Rawamangun/i);
  assert.equal(getDisplayLineStations(jak86, stById, 0).at(-1).id, getDisplayLineStations(jak86, stById, 1)[0].id);

  const jak07 = merged.lines.find((l) => l.id === "mikro-JAK.07");
  assert.equal(getLineDirections(jak07).length, 2);
  const jak01 = merged.lines.find((l) => l.id === "mikro-JAK.01");
  assert.equal(getLineDirections(jak01).length, 2);
  assert.ok(getLineDirections(jak01)[0].stations.length < 40);
  const line5M = merged.lines.find((l) => l.id === "nbrt-5M");
  assert.equal(getLineDirections(line5M).length, 2);
  assert.ok(getLineDirections(line5M)[0].stations.length < 50);

  // Konsistensi graf searah: maju di JAK.41 dir 0 (stop 2 -> stop 6) memakai 1 leg JAK.41 langsung,
  // sedangkan arah balik (stop 6 -> stop 2) TIDAK boleh membalik sisi searah dir 0
  const forward = findRoute(merged, jOut[2].id, jOut[6].id);
  assert.ok(forward && forward.transfers === 0);
  assert.equal(forward.legs[0].line.id, "mikro-JAK.41");
  assert.deepEqual(
    forward.legs[0].stops.map((s) => s.id),
    jOut.slice(2, 7).map((s) => s.id)
  );
  const reverse = findRoute(merged, jOut[6].id, jOut[2].id);
  if (reverse) {
    const revJakLeg = reverse.legs.find(
      (l) => l.type === "ride" && l.line.id === "mikro-JAK.41" && l.stops[0].id === jOut[6].id && l.stops[1].id === jOut[5].id
    );
    assert.equal(revJakLeg, undefined, "must not traverse one-way JAK.41 dir 0 in reverse");
  }
});

test("All-mode Nearby Radar, Quick Onboard ('Sudah di transportasi'), and contextual Bus-to-Rail Hub Preview (JAK.41 -> Stasiun Jatinegara)", async () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const nonbrtChunk = await loadLazyTransitMode("nonbrt");
  const mikroChunk = await loadLazyTransitMode("mikrotrans");
  const merged = mergeLazyTransitData(data, [nonbrtChunk, mikroChunk]);
  const mergedStById = Object.fromEntries(merged.stations.map((s) => [s.id, s]));
  const mergedLineById = Object.fromEntries(merged.lines.map((l) => [l.id, l]));

  const jak41 = mergedLineById["mikro-JAK.41"];
  const jatinegara = merged.stations.find((s) => s.mode === "krl" && s.name === "Jatinegara");
  assert.ok(jak41 && jatinegara);

  // Cari arah & stop JAK.41 yang paling dekat ke Stasiun Jatinegara (<= 600 m)
  const dir0Stops = getDisplayLineStations(jak41, mergedStById, 0);
  const dir1Stops = getDisplayLineStations(jak41, mergedStById, 1);
  let targetDirStops = dir0Stops;
  let nearJngIdx = -1;
  let bestDist = Infinity;
  for (const stops of [dir0Stops, dir1Stops]) {
    stops.forEach((st, idx) => {
      if (idx < 2) return;
      const d = haversineMeters(st, jatinegara);
      if (d < bestDist) {
        bestDist = d;
        targetDirStops = stops;
        nearJngIdx = idx;
      }
    });
  }
  assert.ok(nearJngIdx >= 2 && bestDist <= 600, `expected JAK.41 stop <= 600m from Jatinegara (got ${Math.round(bestDist)}m)`);

  const samplePlang = targetDirStops[nearJngIdx - 2];

  // 1. Radar Transportasi Terdekat: mode "mikrotrans" mengembalikan slide bus valid (tanpa error & tanpa jadwal palsu)
  const radarMikro = getNearestStationRadar(merged, samplePlang.lat, samplePlang.lng, {
    lineById: mergedLineById,
    mode: "mikrotrans",
  });
  assert.equal(radarMikro.ok, true);
  assert.equal(radarMikro.isEmptyState, false);
  assert.equal(radarMikro.active.kind, "bus");
  assert.equal(radarMikro.departures.length, 0);
  assert.ok(radarMikro.routes.some((r) => r.id === "mikro-JAK.41"));
  // Deduplikasi plang berulang dengan set rute Mikrotrans yang persis sama
  const mikroKeys = radarMikro.stations.map(
    (s) => `${s.station.mode}|${(s.station.lines || []).slice().sort().join(",")}`
  );
  assert.equal(new Set(mikroKeys).size, mikroKeys.length, "expected deduplicated Mikrotrans route sets in radar");

  // Mode "all" di dekat JAK.41 tetap menampilkan beragam moda terdekat (Mikrotrans + rel/bus lain)
  const radarAll = getNearestStationRadar(merged, samplePlang.lat, samplePlang.lng, {
    lineById: mergedLineById,
    mode: "all",
  });
  assert.equal(radarAll.ok, true);
  assert.ok(radarAll.stations.some((s) => s.station.mode === "mikrotrans"));
  assert.ok(radarAll.stations.some((s) => s.kind === "rail"), "expected nearby rail station in all-mode radar near Jatinegara");

  // Empty state netral (canShowAllModes: true) ketika tidak ada titik pada moda filter
  const radarEmpty = getNearestStationRadar({ stations: [], lines: [] }, samplePlang.lat, samplePlang.lng, {
    mode: "mikrotrans",
  });
  assert.equal(radarEmpty.ok, false);
  assert.equal(radarEmpty.isEmptyState, true);
  assert.equal(radarEmpty.canShowAllModes, true);

  // 2. Quick Onboard ("Sudah di transportasi") di plang JAK.41 -> menghasilkan opsi arah bus & rute tracking
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: merged,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };

  try {
    const now0800 = { sec: 8 * 3600, dow: 2, d: 7, m: 12, y: 2026 };
    const quickDetect = findQuickOnboardStation(merged.stations, samplePlang.lat, samplePlang.lng);
    assert.equal(quickDetect.ok, true);
    assert.equal(quickDetect.station.id, samplePlang.id);

    const busOpts = getQuickOnboardOptions(samplePlang, {
      stationById: mergedStById,
      lineById: mergedLineById,
      now: now0800,
    });
    assert.ok(busOpts.length >= 1, "expected bus onboard options at JAK.41 plang");
    const jakOpt = busOpts.find(
      (o) =>
        o.lineId === "mikro-JAK.41" &&
        o.isBusOption === true &&
        o.stops.some((st) => st.station.id === targetDirStops[nearJngIdx].id)
    );
    assert.ok(jakOpt, "expected JAK.41 directional option passing near Stasiun Jatinegara");

    const onboardRoute = buildQuickOnboardRoute(jakOpt);
    assert.ok(onboardRoute);
    assert.equal(onboardRoute.hasRealSchedule, false);
    assert.equal(onboardRoute.legs[0].line.id, "mikro-JAK.41");

    // 3. Contextual Bus-to-Rail Hub Preview saat naik JAK.41 mendekati Stasiun Jatinegara
    const session = createTrackingSession(onboardRoute, { isQuickOnboard: true });
    const progress = evaluateTrackingProgress(
      session,
      { lat: samplePlang.lat, lng: samplePlang.lng, accuracy: 15 },
      null,
      now0800.sec,
      { allStations: merged.stations }
    );
    const hubTarget = progress.upcomingTransitPreview || progress.quickHubTransit;
    assert.ok(hubTarget, "expected upcomingTransitPreview or quickHubTransit while riding JAK.41 approaching Jatinegara");
    assert.equal(hubTarget.isBusToRail, true);
    const targetStation = hubTarget.transitStation || hubTarget.station;
    assert.equal(targetStation.id, jatinegara.id);
    assert.ok(hubTarget.walkMeters <= 600);
    assert.ok(hubTarget.walkMinutes >= 2);
    const readyAtRailSec = Number.isFinite(hubTarget.readyAtRailSec)
      ? hubTarget.readyAtRailSec
      : now0800.sec + hubTarget.walkMinutes * 60;

    // Jadwal kereta di Jatinegara otomatis di-anchor ke estimasi tiba Mikrotrans + jalan kaki
    const hubGroups = getHubTransitGroups(targetStation, {
      currentLineId: null,
      stationById: mergedStById,
      lineById: mergedLineById,
      now: { ...now0800, sec: readyAtRailSec },
    });
    assert.ok(hubGroups.length >= 1, "expected upcoming KRL departures at Jatinegara");
    const firstOpt = hubGroups[0].items[0];
    assert.ok(firstOpt && firstOpt.departureTime && Number.isFinite(firstOpt.deltaMinutes));
    assert.ok(firstOpt.deltaMinutes >= 0, "train departures should be anchored after bus ETA + walk time");
  } finally {
    globalThis.window = prevWindow;
  }
});

test("sequential bus tracking locks active direction_id, holds SDN Pisangan Timur without jumping to Flyover Jatinegara 1, advances +1 after <=70m arrival+departure, and splits route geometry cleanly", async () => {
  const mikroChunk = await loadLazyTransitMode("mikrotrans");
  const merged = mergeLazyTransitData(data, [mikroChunk]);
  const mergedStById = Object.fromEntries(merged.stations.map((s) => [s.id, s]));
  const mergedLineById = Object.fromEntries(merged.lines.map((l) => [l.id, l]));

  const startPlang = mergedStById["mikro-B05075P"]; // Simpang Pisangan Lama III Selatan (stop 21)
  const sdnPisangan = mergedStById["mikro-B03411P"]; // SDN Pisangan Timur 05/07 (stop 22)
  const flyoverJng1 = mergedStById["mikro-B00354P"]; // Flyover Jatinegara 1 (stop 23)
  assert.ok(startPlang && sdnPisangan && flyoverJng1);
  assert.equal(GPS_SEQUENTIAL_ARRIVE_RADIUS_METERS, 70);

  const opts = getQuickOnboardOptions(startPlang, {
    stationById: mergedStById,
    lineById: mergedLineById,
    now: { sec: 8 * 3600, dow: 2, d: 11, m: 12, y: 2026 },
  });
  const jak41Dir1 = opts.find((o) => o.lineId === "mikro-JAK.41" && /Melayu/i.test(o.dest));
  assert.ok(jak41Dir1, "expected JAK.41 Arah Kp. Melayu option from Simpang Pisangan Lama III Selatan");
  assert.equal(String(jak41Dir1.directionId), "1");
  assert.equal(jak41Dir1.pathIdx, 1);

  const route = buildQuickOnboardRoute(jak41Dir1);
  assert.ok(route);
  assert.equal(String(route.legs[0].directionId), "1");
  assert.equal(route.legs[0].pathIdx, 1);
  assert.equal(route.legs[0].stops[0].id, startPlang.id);
  assert.equal(route.legs[0].stops[1].id, sdnPisangan.id);
  assert.equal(route.legs[0].stops[2].id, flyoverJng1.id);

  // Geometri 1 arah: polyline leg hanya mengikuti pathIdx 1 dan dapat di-split belakang/depan
  const legPts = extractLegPath(route.legs[0].line, route.legs[0].stops, {
    directionId: route.legs[0].directionId,
    pathIdx: route.legs[0].pathIdx,
  });
  assert.ok(legPts.length >= 10);
  const split = splitPolylineAtPoint(legPts, { lat: sdnPisangan.lat, lng: sdnPisangan.lng });
  assert.ok(split.passed.length >= 2 && split.remaining.length >= 2);
  assert.ok(Number.isFinite(split.headingDeg) && split.headingDeg >= 0 && split.headingDeg < 360);

  const session = createTrackingSession(route, { isQuickOnboard: true });
  const t0 = 8 * 3600;

  // 1. GPS di titik awal -> Berikutnya harus SDN Pisangan Timur 05/07
  const p0 = evaluateTrackingProgress(
    session,
    { lat: startPlang.lat, lng: startPlang.lng, accuracy: 15, timestamp: 1700000000000 },
    null,
    t0
  );
  assert.equal(p0.passedStopIndex, 0);
  assert.equal(p0.nextStop?.stationId, sdnPisangan.id);

  // 2. GPS dekat jalur paralel/berputar ke arah Flyover Jatinegara 1 (belum pernah masuk <=70m SDN Pisangan Timur)
  //    TIDAK boleh melompat melewati SDN Pisangan Timur ke Flyover Jatinegara 1!
  const pNearFlyover = evaluateTrackingProgress(
    session,
    { lat: flyoverJng1.lat, lng: flyoverJng1.lng, accuracy: 15, timestamp: 1700000010000 },
    p0,
    t0 + 10
  );
  assert.equal(pNearFlyover.passedStopIndex, 0);
  assert.equal(pNearFlyover.nextStop?.stationId, sdnPisangan.id);

  // 3. GPS masuk radius kedatangan <= 70m di SDN Pisangan Timur 05/07 -> tercatat arrivedStopIdx = 1, belum lompat
  const pArriveSdn = evaluateTrackingProgress(
    session,
    { lat: sdnPisangan.lat, lng: sdnPisangan.lng, accuracy: 12, timestamp: 1700000030000 },
    pNearFlyover,
    t0 + 30
  );
  assert.equal(pArriveSdn.passedStopIndex, 0);
  assert.equal(pArriveSdn.arrivedStopIdx, 1);

  // 4. GPS mulai menjauhi SDN Pisangan Timur (> 70m menuju Flyover Jatinegara 1) -> naik +1 ke Flyover Jatinegara 1
  const departSdn = {
    lat: sdnPisangan.lat + (flyoverJng1.lat - sdnPisangan.lat) * 0.4,
    lng: sdnPisangan.lng + (flyoverJng1.lng - sdnPisangan.lng) * 0.4,
    accuracy: 12,
    timestamp: 1700000050000,
  };
  const pDepartSdn = evaluateTrackingProgress(session, departSdn, pArriveSdn, t0 + 50);
  assert.equal(pDepartSdn.passedStopIndex, 1);
  assert.equal(pDepartSdn.nextStop?.stationId, flyoverJng1.id);
});

test("one-way service info, JIS/Pasar Senen topology, opposite plang, and one-way map segments", async () => {
  const nonbrtChunk = await loadLazyTransitMode("nonbrt");
  const mikroChunk = await loadLazyTransitMode("mikrotrans");
  const fullData = mergeLazyTransitData(data, [nonbrtChunk, mikroChunk]);

  // 1. Pasar Senen (krl-C): searah ke Kampung Bandan, berikutnya Kemayoran
  const pseInfo = getStationServiceInfo(fullData, "4849162195").find((x) => x.lineId === "krl-C");
  assert.ok(pseInfo, "Pasar Senen must have krl-C service info");
  assert.equal(pseInfo.isOneWay, true);
  assert.equal(pseInfo.toward, "Kampung Bandan");
  assert.ok(pseInfo.skippedNote);
  assert.equal(pseInfo.directions[0]?.nextStationId, "4899822033");
  assert.ok(Number.isFinite(pseInfo.directions[0]?.bearingDeg));

  // 2. Jakarta International Stadium (krl-TP): searah ke Jakarta Kota, berikutnya Ancol
  const jisInfo = getStationServiceInfo(fullData, "5726702622").find((x) => x.lineId === "krl-TP");
  assert.ok(jisInfo, "JIS must have krl-TP service info");
  assert.equal(jisInfo.isOneWay, true);
  assert.equal(jisInfo.toward, "Jakarta Kota");
  assert.ok(jisInfo.skippedNote);
  assert.equal(jisInfo.directions[0]?.nextStationId, "5124126895");
  assert.ok(Number.isFinite(jisInfo.directions[0]?.bearingDeg));

  // Routing krl-TP: Tanjung Priuk -> Ancol singgah JIS, tetapi Ancol -> Tanjung Priuk melintas langsung tanpa JIS
  const tpToAncol = findRoute(fullData, "5023480157", "5124126895");
  assert.ok(tpToAncol?.legs?.[0]?.stops?.some((s) => s.id === "5726702622"));
  const ancolToTp = findRoute(fullData, "5124126895", "5023480157");
  assert.ok(ancolToTp?.legs?.[0]?.stops?.every((s) => s.id !== "5726702622"));

  // 3. Stasiun krl-C normal (Manggarai): bukan searah
  const mriInfo = getStationServiceInfo(fullData, "4815286700").find((x) => x.lineId === "krl-C");
  assert.ok(mriInfo);
  assert.equal(mriInfo.isOneWay, false);

  // 4. Plang Mikrotrans JAK.01: plang tengah rute 1 arah + temukan plang seberang jalan
  const jak01 = fullData.lines.find((l) => l.id === "mikro-JAK.01");
  assert.ok(jak01 && jak01.directions.length === 2);
  const d0Set = new Set(jak01.directions[0].stations);
  const d1Set = new Set(jak01.directions[1].stations);
  const midStopId = jak01.directions[0].stations.find((id) => !d1Set.has(id));
  assert.ok(midStopId);
  const midInfo = getStationServiceInfo(fullData, midStopId).find((x) => x.lineId === "mikro-JAK.01");
  assert.equal(midInfo.isOneWay, true);
  assert.equal(midInfo.directions.length, 1);
  assert.ok(midInfo.directions[0].headsign);
  assert.ok(Number.isFinite(midInfo.directions[0].bearingDeg));

  // Cari minimal satu plang mid-route di JAK.01 yang punya plang lawan <= 250 m
  const foundOpp = jak01.directions[0].stations
    .filter((id) => !d1Set.has(id))
    .map((id) => findOppositePlang(fullData, id, "mikro-JAK.01", 250))
    .find(Boolean);
  assert.ok(foundOpp, "JAK.01 should have at least one opposite plang within 250m");
  assert.ok(foundOpp.meters <= 250);
  assert.ok(d1Set.has(foundOpp.station.id));

  // 5. Plang bersama 2 arah (terminal): tidak dianggap searah
  const sharedStopId = jak01.directions[0].stations.find((id) => d1Set.has(id));
  if (sharedStopId) {
    const termInfo = getStationServiceInfo(fullData, sharedStopId).find((x) => x.lineId === "mikro-JAK.01");
    assert.equal(termInfo.isOneWay, false);
    assert.equal(termInfo.directions.length, 2);
  }

  // 6. Non-BRT ekspres 7R, 7T, 7U: semua plang searah, tidak punya opposite plang
  for (const ref of ["7R", "7T", "7U"]) {
    const l = fullData.lines.find((x) => x.mode === "nonbrt" && x.ref === ref);
    assert.ok(l, `nonbrt ${ref} must exist`);
    const sampleStop = l.directions[0].stations[1];
    const info = getStationServiceInfo(fullData, sampleStop).find((x) => x.lineId === l.id);
    assert.equal(info.isOneWay, true);
    assert.ok(info.skippedNote);
    assert.equal(findOppositePlang(fullData, sampleStop, l.id), null);
  }

  // 7. getOneWaySegments mencakup Pasar Senen, JIS (alwaysVisible), dan 7R/7T/7U (alwaysVisible: false)
  const segs = getOneWaySegments(fullData);
  assert.ok(segs.some((s) => s.lineId === "krl-C" && s.stationId === "4849162195" && s.alwaysVisible));
  assert.ok(segs.some((s) => s.lineId === "krl-TP" && s.stationId === "5726702622" && s.alwaysVisible));
  assert.ok(segs.some((s) => s.lineId === "nbrt-7R" && s.alwaysVisible === false));
});

test("splitPolylineAtPoint restricts projection to previousStopIndex..nextStopIndex window, softSnapGpsToRouteSegment enforces <=45m soft road-snap, and JAK.41 path[1] follows Jl. Pisangan Lama Barat smoothly", async () => {
  assert.equal(GPS_SOFT_SNAP_MAX_METERS, 45);

  // Polylines U-shaped: stop 0 -> stop 1 (eastbound di lat -6.2100), putar balik, lalu segmen paralel 100m di selatan (lat -6.2109) ke stop 2
  const parallelPts = [
    [-6.2100, 106.8700], // seg 0 start (stop 0)
    [-6.2100, 106.8740], // seg 0 end / seg 1 start (stop 1)
    [-6.2109, 106.8740], // seg 1 end (U-turn 100m selatan)
    [-6.2109, 106.8700], // seg 2 end (stop 2, paralel ~100m di selatan stop 0)
  ];
  const stops = [
    { id: "s0", name: "Stop 0", lat: -6.2100, lng: 106.8700 },
    { id: "s1", name: "Stop 1", lat: -6.2100, lng: 106.8740 },
    { id: "s2", name: "Stop 2", lat: -6.2109, lng: 106.8700 },
  ];

  // GPS berjarak ~65m selatan segmen 0..1 (lebih dekat ke segmen paralel 2 yang cuma ~35m di selatan!).
  // Tanpa window, splitPolylineAtPoint akan salah memotong di segmen 2; dengan previousStopIndex=0, nextStopIndex=1 harus tetap terkunci di segmen 0!
  const gpsNearParallel = { lat: -6.21058, lng: 106.8720 };
  const scopedSplit = splitPolylineAtPoint(parallelPts, gpsNearParallel, {
    stops,
    previousStopIndex: 0,
    nextStopIndex: 1,
  });
  assert.equal(scopedSplit.segmentIndex, 0, "split must stay inside previousStopIndex..nextStopIndex window");
  assert.equal(scopedSplit.passed.length, 2, "must not prematurely mark turn/parallel segments ahead as passed");
  assert.ok(scopedSplit.remaining.length >= 4, "forward remaining line must keep segments after stop 1 intact");
  assert.ok(Math.abs(scopedSplit.snappedPoint[0] - -6.2100) < 1e-6);

  // Soft road-snap <= 45m: GPS 25m dari segmen aktif 0..1 harus menempel ke garis aktif
  const gps25m = { lat: -6.21022, lng: 106.8720 }; // ~24.5m selatan segmen 0
  const snapped25 = softSnapGpsToRouteSegment(gps25m, parallelPts, {
    stops,
    previousStopIndex: 0,
    nextStopIndex: 1,
  });
  assert.equal(snapped25.snapped, true);
  assert.ok(snapped25.distanceMeters <= 45);
  assert.ok(Math.abs(snapped25.lat - -6.2100) < 1e-6);

  // Soft road-snap > 45m: GPS 65m selatan segmen 0..1 (meski cuma ~35m dari segmen paralel 2!) harus kembali ke koordinat GPS mentah
  const unsnapped65 = softSnapGpsToRouteSegment(gpsNearParallel, parallelPts, {
    stops,
    previousStopIndex: 0,
    nextStopIndex: 1,
  });
  assert.equal(unsnapped65.snapped, false);
  assert.ok(unsnapped65.distanceMeters > 45);
  assert.equal(unsnapped65.lat, gpsNearParallel.lat);
  assert.equal(unsnapped65.lng, gpsNearParallel.lng);

  // Verifikasi integrasi dengan rute nyata JAK.41 arah Kp. Melayu (path[1])
  const mikroChunk = await loadLazyTransitMode("mikrotrans");
  const merged = mergeLazyTransitData(data, [mikroChunk]);
  const stById = Object.fromEntries(merged.stations.map((s) => [s.id, s]));
  const lById = Object.fromEntries(merged.lines.map((l) => [l.id, l]));
  const jak41 = lById["mikro-JAK.41"];
  const p1 = jak41?.paths?.[1] || [];

  // Tidak boleh ada titik di Jl. Pisangan Lama II (Posyandu Mawar) dan wajib melewati Jl. Pisangan Lama Barat
  const onPisanganLama2 = p1.filter(
    ([lat, lng]) => lat > -6.2144 && lat < -6.2105 && lng >= 106.8755 && lng <= 106.8765
  );
  assert.equal(onPisanganLama2.length, 0, "JAK.41 path[1] must not jump onto Jl. Pisangan Lama II");
  const onPisanganLamaBarat = p1.filter(
    ([lat, lng]) => lat >= -6.2146 && lat <= -6.2113 && lng >= 106.8744 && lng <= 106.8748
  );
  assert.ok(onPisanganLamaBarat.length >= 4, "JAK.41 path[1] must follow Jl. Pisangan Lama Barat");

  // Tidak ada sudut siku 90° kaku di segmen Pisangan Timur - Flyover Jatinegara
  const turnAngleDeg = (a, b, c) => {
    const cosLat = Math.cos((b[0] * Math.PI) / 180);
    const v1x = (b[1] - a[1]) * cosLat;
    const v1y = b[0] - a[0];
    const v2x = (c[1] - b[1]) * cosLat;
    const v2y = c[0] - b[0];
    const n1 = Math.hypot(v1x, v1y);
    const n2 = Math.hypot(v2x, v2y);
    if (!n1 || !n2) return 0;
    return (Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (n1 * n2)))) * 180) / Math.PI;
  };
  for (let i = 1; i < p1.length - 1; i++) {
    const [lat, lng] = p1[i];
    if (lat >= -6.2175 && lat <= -6.2105 && lng >= 106.8712 && lng <= 106.8792) {
      const ang = turnAngleDeg(p1[i - 1], p1[i], p1[i + 1]);
      assert.ok(ang < 85, `JAK.41 path[1] Pisangan-Jatinegara corner [${i}] too sharp: ${ang.toFixed(1)}°`);
    }
  }

  // resolveTrackingStopWindow + softSnapGpsToRouteSegment pada sesi live tracking JAK.41
  const startPlang = stById["mikro-B05075P"];
  const opts = getQuickOnboardOptions(startPlang, {
    stationById: stById,
    lineById: lById,
    now: { sec: 8 * 3600, dow: 2, d: 11, m: 12, y: 2026 },
  });
  const jakOpt = opts.find((o) => o.lineId === "mikro-JAK.41" && /Melayu/i.test(o.dest));
  const route = buildQuickOnboardRoute(jakOpt);
  const session = createTrackingSession(route, { isQuickOnboard: true });
  const prog = evaluateTrackingProgress(
    session,
    { lat: startPlang.lat, lng: startPlang.lng, accuracy: 15, timestamp: 1700000000000 },
    null,
    8 * 3600
  );
  const win = resolveTrackingStopWindow(session, prog);
  assert.deepEqual(win, { activeLegIndex: 0, previousStopIndex: 0, nextStopIndex: 1 });
  const onBaratSnap = softSnapGpsToRouteSegment(
    { lat: -6.2130, lng: 106.87465 }, // ~15m dari Jl. Pisangan Lama Barat
    session.route,
    win
  );
  assert.equal(onBaratSnap.snapped, true);
  assert.ok(onBaratSnap.distanceMeters <= 45);
});

test("Quick Onboard detects rail corridor midpoint between Tanah Abang and Duri (> 1 km from stations) with 'Di jalur kereta' badge and enforces mode search radii", async () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  const mikroChunk = await loadLazyTransitMode("mikrotrans");
  const merged = mergeLazyTransitData(data, [mikroChunk]);
  const stById = Object.fromEntries(merged.stations.map((s) => [s.id, s]));
  const lById = Object.fromEntries(merged.lines.map((l) => [l.id, l]));

  const tanahAbang = byName("Tanah Abang");
  const duri = byName("Duri");
  const krlC = lById["krl-C"];
  assert.ok(tanahAbang && duri && krlC);

  // Ambil titik tengah aktual pada rel krl-C antara Stasiun Tanah Abang dan Stasiun Duri (~1,6 km & ~1,96 km dari kedua stasiun)
  const trackSeg = extractLegPath(krlC, [tanahAbang, duri]);
  const midPt = trackSeg[Math.floor(trackSeg.length / 2)];
  const midCoords = { lat: midPt[0], lng: midPt[1] };
  assert.ok(haversineMeters(midCoords, tanahAbang) > 1000, "midpoint must be > 1 km from Tanah Abang");
  assert.ok(haversineMeters(midCoords, duri) > 1000, "midpoint must be > 1 km from Duri");

  // 1. Deteksi koridor langsung pada polyline rel (<= 150 m) menemukan 2 stasiun pengapit aktif
  const corridor = detectQuickOnboardCorridor(midCoords, merged.lines, stById);
  assert.ok(corridor && corridor.isRail, "expected rail corridor match on Tanah Abang - Duri track");
  assert.equal(corridor.corridorBadge, "Di jalur kereta");
  assert.ok(corridor.distanceMeters <= 150);
  const bracketIds = corridor.stations.map((s) => s.station.id);
  assert.equal(bracketIds.length, 2);
  assert.ok(bracketIds.includes(tanahAbang.id), "expected Tanah Abang in bracketing rail stations");
  assert.ok(bracketIds.includes(duri.id), "expected Duri in bracketing rail stations");

  // 2. findQuickOnboardStation memprioritaskan 2 stasiun KRL pengapit di urutan teratas meski ada plang Mikrotrans dekat rel
  const detected = findQuickOnboardStation(merged.stations, midCoords.lat, midCoords.lng, {
    lines: merged.lines,
    stationById: stById,
    maxClusterStations: 8,
  });
  assert.equal(detected.ok, true);
  assert.equal(detected.nearbyStations[0].onRailCorridor, true);
  assert.equal(detected.nearbyStations[0].corridorBadge, "Di jalur kereta");
  assert.equal(detected.nearbyStations[1].onRailCorridor, true);
  assert.equal(detected.nearbyStations[1].corridorBadge, "Di jalur kereta");
  const top2Ids = [detected.nearbyStations[0].station.id, detected.nearbyStations[1].station.id];
  assert.ok(top2Ids.includes(tanahAbang.id) && top2Ids.includes(duri.id));
  // Plang mikrotrans/nonbrt di luar 350m tidak boleh masuk daftar
  for (const item of detected.nearbyStations) {
    if (item.station.mode === "mikrotrans" || item.station.mode === "nonbrt") {
      assert.ok(item.meters <= 350, `feeder stop ${item.station.name} exceeded 350m (${item.meters}m)`);
    }
  }

  // Saat sudah di area stasiun (<= 250m, mis. Senayan Mastercard MRT), cukup 1 stasiun MRT agar tidak dobel slide
  const senayanMrt = merged.stations.find((s) => s.mode === "mrt" && /Senayan/i.test(s.name));
  assert.ok(senayanMrt);
  const atStationDetect = findQuickOnboardStation(merged.stations, senayanMrt.lat, senayanMrt.lng, {
    lines: merged.lines,
    stationById: stById,
    maxClusterStations: 8,
  });
  assert.equal(atStationDetect.ok, true);
  assert.equal(atStationDetect.nearbyStations[0].station.id, senayanMrt.id);
  const mrtSlidesAtStation = atStationDetect.nearbyStations.filter((x) => x.station.mode === "mrt");
  assert.equal(mrtSlidesAtStation.length, 1, "must not duplicate a second far MRT station when already at station");

  // 3. getQuickOnboardOptions dengan userCoords langsung juga menandai dan mengutamakan opsi "Di jalur kereta"
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: merged,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    const now0800 = { sec: 8 * 3600, dow: 2, d: 11, m: 12, y: 2026 };
    const coordOptions = getQuickOnboardOptions(null, {
      stationById: stById,
      lineById: lById,
      now: now0800,
      userCoords: midCoords,
    });
    assert.ok(coordOptions.length >= 2, "expected rail options from bracketing stations");
    assert.equal(coordOptions[0].onRailCorridor, true);
    assert.equal(coordOptions[0].corridorBadge, "Di jalur kereta");
    assert.ok(
      [tanahAbang.id, duri.id].includes(coordOptions[0].sourceStation?.id),
      "top option must originate from Tanah Abang or Duri"
    );
  } finally {
    globalThis.window = prevWindow;
  }
});

test("Multi-leg tracking auto-advances activeLegIndex across Kampung Bandan (<= 180m or next-leg geometry) and stitches krl-C Full Racket Quick Onboard through Klender", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };

  assert.equal(GPS_TRANSIT_AUTO_ADVANCE_METERS, 180);

  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const bniCity = byName("BNI City");
  const tanahAbang = byName("Tanah Abang");
  const duri = byName("Duri");
  const angke = byName("Angke");
  const kpb = byName("Kampung Bandan");
  const rajawali = byName("Rajawali");
  const kemayoran = byName("Kemayoran");
  const pasarSenen = byName("Pasar Senen");
  const jatinegara = byName("Jatinegara");
  const klender = byName("Klender");
  const krlC = lineById["krl-C"];
  assert.ok(bniCity && tanahAbang && duri && angke && kpb && rajawali && kemayoran && pasarSenen && jatinegara && klender && krlC);

  // 1. Multi-leg BNI City -> Kampung Bandan (leg 0) + Kampung Bandan -> Pasar Senen -> Klender (leg 1)
  const baseDep = 8 * 3600;
  const multiLegRoute = {
    sameStation: false,
    from: bniCity,
    to: klender,
    viaLabel: "via Kampung Bandan",
    departSec: baseDep,
    departTime: "08:00",
    arriveSec: baseDep + 45 * 60,
    arriveTime: "08:45",
    transfers: 1,
    totalMinutes: 45,
    legs: [
      {
        type: "ride",
        line: krlC,
        trainId: "5523",
        trainDest: "Kampung Bandan",
        departSec: baseDep,
        departTime: "08:00",
        arriveSec: baseDep + 18 * 60,
        arriveTime: "08:18",
        minutes: 18,
        stops: [bniCity, tanahAbang, duri, angke, kpb],
      },
      {
        type: "ride",
        line: krlC,
        trainId: "5524",
        trainDest: "Cikarang",
        departSec: baseDep + 20 * 60,
        departTime: "08:20",
        arriveSec: baseDep + 45 * 60,
        arriveTime: "08:45",
        minutes: 25,
        stops: [kpb, rajawali, kemayoran, pasarSenen, jatinegara, klender],
      },
    ],
  };

  const session = createTrackingSession(multiLegRoute, { startedAt: 1700000000000 });
  assert.equal(session.transfers.length, 1);
  assert.equal(session.transfers[0].transitStationName, "Kampung Bandan");

  // Sebelum Kampung Bandan (di Angke): masih di leg 0, tujuan akhir tetap Klender
  const pAngke = evaluateTrackingProgress(
    session,
    { lat: angke.lat, lng: angke.lng, accuracy: 15, timestamp: 1700000600000 },
    null,
    baseDep + 13 * 60
  );
  assert.equal(pAngke.activeLegIndex, 0);
  assert.equal(pAngke.nextStop?.stationName, "Kampung Bandan");
  assert.equal(pAngke.destinationStationName, "Klender");

  // Masuk radius <= 180 m dari Kampung Bandan (~120 m): otomatis majukan activeLegIndex ke leg 1, nextStop = Rajawali, tujuan = Klender
  const nearKpb = { lat: kpb.lat + 0.001, lng: kpb.lng, accuracy: 15, timestamp: 1700000900000 };
  assert.ok(haversineMeters(nearKpb, kpb) <= 180);
  const pAtKpb = evaluateTrackingProgress(session, nearKpb, pAngke, baseDep + 18 * 60);
  assert.equal(pAtKpb.activeLegIndex, 1, "activeLegIndex must auto-advance to leg 1 within <= 180m of Kampung Bandan");
  assert.equal(pAtKpb.nextStop?.stationName, "Rajawali", "must advance past Kampung Bandan without getting stuck");
  assert.equal(pAtKpb.destinationStationName, "Klender");
  assert.ok(pAtKpb.remainingStops > 1, "must count remaining stops through Klender, not stuck at 1 stasiun");
  const winAtKpb = resolveTrackingStopWindow(session, pAtKpb);
  assert.equal(winAtKpb.activeLegIndex, 1);

  // Bergerak maju di sepanjang geometri leg 1 (antara Kampung Bandan dan Rajawali): auto-confirm & tetap di leg 1
  const leg1Seg = extractLegPath(krlC, [kpb, rajawali]);
  const midLeg1 = leg1Seg[Math.floor(leg1Seg.length * 0.6)];
  const pMovingLeg1 = evaluateTrackingProgress(
    session,
    { lat: midLeg1[0], lng: midLeg1[1], accuracy: 15, timestamp: 1700001050000 },
    pAtKpb,
    baseDep + 22 * 60
  );
  assert.equal(pMovingLeg1.activeLegIndex, 1);
  assert.equal(pMovingLeg1.transitHandoff?.shouldAutoConfirm, true);
  assert.equal(pMovingLeg1.destinationStationName, "Klender");

  // 2. Quick Onboard di BNI City untuk krl-C Full Racket lewat Kampung Bandan tersambung utuh sampai Klender
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    const now0800 = { sec: 8 * 3600, dow: 2, d: 11, m: 12, y: 2026 };
    const bncOpts = getQuickOnboardOptions(bniCity, {
      stationById: stById,
      lineById,
      now: now0800,
    });
    const fullRacketOpt = bncOpts.find(
      (o) =>
        o.lineId === "krl-C" &&
        o.stops.some((s) => s.station?.id === kpb.id) &&
        o.stops.some((s) => s.station?.id === klender.id)
    );
    assert.ok(
      fullRacketOpt,
      "expected BNI City krl-C Full Racket Quick Onboard option to stitch past Kampung Bandan to Klender"
    );
    const stitchedRoute = buildQuickOnboardRoute(fullRacketOpt, klender.id);
    assert.ok(stitchedRoute);
    assert.equal(stitchedRoute.from.id, bniCity.id);
    assert.equal(stitchedRoute.to.id, klender.id);
    const stopIds = stitchedRoute.legs[0].stops.map((s) => s.id);
    assert.ok(stopIds.indexOf(kpb.id) > 0 && stopIds.indexOf(kpb.id) < stopIds.length - 1);
    assert.equal(stopIds[stopIds.length - 1], klender.id);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("getBoardNextStopNames and isAirportDestination match BNI City and Duri signage", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };
  const bniCity = byName("BNI City");
  const duri = data.stations.find((s) => s.name === "Duri");
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    const now0800 = { sec: 8 * 3600, dow: 2, d: 11, m: 12, y: 2026 };
    const bniBoard = getStationBoard(bniCity, lineById, now0800);
    const kpbGrp = bniBoard.items.find((g) => g.lineId === "krl-C" && g.dest.includes("Kampung Bandan"));
    assert.ok(kpbGrp, "expected BNI City krl-C Kampung Bandan board group");
    assert.deepEqual(
      getBoardNextStopNames(bniCity, kpbGrp, { stationById: stById, lineById, limit: 3 }),
      ["Tanah Abang", "Duri"]
    );

    const duriBoard = getStationBoard(duri, lineById, now0800);
    const airportGrp = duriBoard.allItems.find(
      (g) => g.lineId === "krl-A" && isAirportDestination(g.dest, g.lineId)
    );
    assert.ok(airportGrp, "expected Duri krl-A airport board group");
    assert.deepEqual(
      getBoardNextStopNames(duri, airportGrp, { stationById: stById, lineById, limit: 3 }),
      ["Rawa Buaya", "Batu Ceper"]
    );
    assert.equal(isAirportDestination("Bandara Soekarno-Hatta", "krl-A"), true);
    assert.equal(isAirportDestination("Manggarai", "krl-A"), false);
    assert.equal(isAirportDestination("Terminal 3", "kalayang-1"), true);

    // Regresi peron loop krl-C & override Manggarai
    const manggarai = data.stations.find((s) => s.name === "Manggarai");
    const matraman = data.stations.find((s) => s.name === "Matraman");
    const mriBoard = getStationBoard(manggarai, lineById, now0800);
    const mriJakk = mriBoard.allItems.find((g) => g.lineId === "krl-B" && g.dest === "Jakarta Kota");
    assert.equal(mriJakk?.platform, "Jalur 9, 10");
    const mriJalur2 = mriBoard.allItems.find((g) => g.lineId === "krl-C" && g.platform === "Jalur 2");
    assert.ok(mriJalur2 && !mriJalur2.dest.includes("Tambun"), `unexpected Tambun in Manggarai Jalur 2: ${mriJalur2?.dest}`);
    const mriEast = mriBoard.allItems.find((g) => g.lineId === "krl-C" && g.platform === "Jalur 3, 4");
    assert.ok(mriEast?.dest.includes("Tambun"), `expected Tambun in Manggarai Jalur 3, 4: ${mriEast?.dest}`);

    const matBoard = getStationBoard(matraman, lineById, now0800);
    const matEast = matBoard.allItems.find((g) => g.lineId === "krl-C" && g.platform === "Jalur 2");
    assert.ok(matEast?.dest.includes("Tambun"), `expected Tambun in Matraman Jalur 2: ${matEast?.dest}`);

    const bniJalur1 = bniBoard.allItems.find((g) => g.lineId === "krl-C" && g.platform === "Jalur 1");
    assert.ok(bniJalur1 && !bniJalur1.dest.includes("Bekasi"), `unexpected Bekasi in BNI City Jalur 1: ${bniJalur1?.dest}`);

    // Panduan peron: BNI City Jalur 1 menggabungkan krl-C & krl-A seperti pilar stasiun
    const bniGuide = getStationPlatformGuide(bniCity, bniBoard.allItems, { stationById: stById, lineById });
    assert.equal(bniGuide.length, 2);
    assert.equal(bniGuide[0].platform, "Jalur 1");
    assert.deepEqual(bniGuide[0].entries.map((e) => e.lineId), ["krl-C", "krl-A"]);
    assert.deepEqual(bniGuide[0].entries[0].nextStops, ["Tanah Abang", "Duri"]);

    const mriGuide = getStationPlatformGuide(manggarai, mriBoard.allItems, { stationById: stById, lineById });
    assert.deepEqual(
      mriGuide.map((p) => p.platform),
      ["Jalur 2", "Jalur 3, 4", "Jalur 7, 8", "Jalur 9, 10", "Jalur 11, 12"]
    );
  } finally {
    globalThis.window = prevWindow;
  }
});

test("getTrackingStopStatus and buildPidsRouteStripWindow drive CLI-125 PIDS dwell and 5-stop window", () => {
  const from = byName("Lebak Bulus");
  const to = byName("Bundaran HI");
  const route = findRoute(data, from.id, to.id);
  const session = createTrackingSession(route, { nowSec: 8 * 3600 });
  assert.ok(session && session.stops.length >= 10);

  // Simulasi dwell -> Berhenti di; keluar dwell -> tidak berhenti
  const progAt3 = {
    passedStopIndex: 3,
    activeLegIndex: 0,
    currentStop: session.stops[3],
    nextStop: session.stops[4],
    isArrived: false,
    distanceToNearestMeters: 500,
  };
  const simDwell = getTrackingStopStatus(session, progAt3, {
    active: true,
    dwelling: true,
    guidance: { kind: "ride" },
  });
  assert.equal(simDwell.isStoppedAtStation, true);
  assert.equal(simDwell.stationName, session.stops[3].stationName);

  const simMoving = getTrackingStopStatus(session, progAt3, {
    active: true,
    dwelling: false,
    guidance: { kind: "ride" },
  });
  assert.equal(simMoving.isStoppedAtStation, false);

  // Live GPS: <= 200m -> Berhenti di; > 200m -> bergerak (Berikutnya)
  const gpsAtStop = getTrackingStopStatus(session, { ...progAt3, distanceToNearestMeters: 85 });
  assert.equal(gpsAtStop.isStoppedAtStation, true);
  assert.equal(gpsAtStop.stationName, session.stops[3].stationName);

  const gpsMoving = getTrackingStopStatus(session, { ...progAt3, distanceToNearestMeters: 350 });
  assert.equal(gpsMoving.isStoppedAtStation, false);

  // Window PIDS: 1 terlewati + 1 saat ini + 3 mendatang = 5 stop
  const win = buildPidsRouteStripWindow(session, progAt3, { maxStops: 5 });
  assert.equal(win.items.length, 5);
  assert.deepEqual(
    win.items.map((x) => x.status),
    ["passed", "current", "next", "upcoming", "upcoming"]
  );
  assert.equal(win.items[1].stationId, session.stops[3].stationId);
  assert.equal(win.remainingAfterWindow, session.stops.length - 1 - 6);
});

test("getTrackingStopStatus uses nearestStopIndex bounded to active leg/destination and rail stopped at platform edge advances monotonically", () => {
  const mri = data.stations.find((s) => s.name === "Manggarai" && s.mode === "krl");
  const sud = data.stations.find((s) => s.name === "Sudirman" && s.mode === "krl");
  const bni = data.stations.find((s) => s.name === "BNI City" && s.mode === "krl");
  const ta = data.stations.find((s) => s.name === "Tanah Abang" && s.mode === "krl");
  assert.ok(mri && sud && bni && ta);

  const route = {
    from: mri,
    to: ta,
    sameStation: false,
    viaLabel: "Langsung",
    departSec: 7 * 3600,
    departTime: "07:00",
    arriveSec: 7 * 3600 + 14 * 60,
    arriveTime: "07:14",
    legs: [
      {
        type: "ride",
        line: lineById["krl-C"],
        trainId: "5517",
        trainDest: "Kampung Bandan",
        departSec: 7 * 3600,
        departTime: "07:00",
        arriveSec: 7 * 3600 + 14 * 60,
        arriveTime: "07:14",
        minutes: 14,
        stops: [mri, sud, bni, ta],
        stopTimes: [
          { sec: 7 * 3600, time: "07:00" },
          { sec: 7 * 3600 + 6 * 60, time: "07:06" },
          { sec: 7 * 3600 + 9 * 60, time: "07:09" },
          { sec: 7 * 3600 + 14 * 60, time: "07:14" },
        ],
      },
    ],
  };
  const session = createTrackingSession(route, { startedAt: 1700000000000 });

  // 1. Kasus nearestStop !== currentStop: tidak boleh menampilkan "Manggarai" saat dekat Sudirman
  const mismatchStatus = getTrackingStopStatus(session, {
    passedStopIndex: 0,
    activeLegIndex: 0,
    currentStop: session.stops[0],
    nextStop: session.stops[1],
    nearestStopIndex: 1,
    distanceToNearestMeters: 165,
    isArrived: false,
  });
  assert.equal(mismatchStatus.isStoppedAtStation, true);
  assert.equal(mismatchStatus.stationName, "Sudirman");
  assert.notEqual(mismatchStatus.stationName, "Manggarai");

  // 2. Guard batas destinationStopIndex & jendela activeLegIndex
  const outOfDest = getTrackingStopStatus(session, {
    passedStopIndex: 2,
    activeLegIndex: 0,
    currentStop: session.stops[2],
    nearestStopIndex: session.stops.length, // melewati destinationStopIndex
    distanceToNearestMeters: 50,
    isArrived: false,
  });
  assert.equal(outOfDest.isStoppedAtStation, false);
  assert.equal(outOfDest.stationName, null);

  const wrongLeg = getTrackingStopStatus(session, {
    passedStopIndex: 1,
    activeLegIndex: 2, // di luar leg aktif stop[1] (legIndex 0)
    currentStop: session.stops[1],
    nearestStopIndex: 1,
    distanceToNearestMeters: 50,
    isArrived: false,
  });
  assert.equal(wrongLeg.isStoppedAtStation, false);

  // 3. Rel berhenti di ujung timur peron Sudirman (~170m dari pin, di luar adaptivePassRadius ~125m namun <= 200m)
  //    wajib menaikkan passedStopIndex ke Sudirman secara monoton dan tidak mundur karena jitter GPS.
  const segLenMriSud = haversineMeters(mri, sud);
  const backFrac = 170 / segLenMriSud;
  const sudEastEdge = {
    lat: sud.lat + (mri.lat - sud.lat) * backFrac,
    lng: sud.lng + (mri.lng - sud.lng) * backFrac,
    accuracy: 15,
    speed: 0,
    timestamp: 1700000360000,
  };
  const dEdge = haversineMeters(sudEastEdge, sud);
  assert.ok(dEdge > 140 && dEdge <= GPS_STATION_PASS_RADIUS_METERS);

  const pAtMri = evaluateTrackingProgress(
    session,
    { lat: mri.lat, lng: mri.lng, accuracy: 15, speed: 0, timestamp: 1700000000000 },
    null,
    7 * 3600
  );
  const pStoppedSud = evaluateTrackingProgress(session, sudEastEdge, pAtMri, 7 * 3600 + 6 * 60);
  assert.equal(pStoppedSud.passedStopIndex, 1);
  assert.equal(pStoppedSud.currentStop?.stationName, "Sudirman");
  assert.equal(pStoppedSud.nearestStopIndex, 1);
  assert.equal(getTrackingStopStatus(session, pStoppedSud).stationName, "Sudirman");

  // Jitter GPS mundur ~30m ke arah Manggarai tidak boleh mengembalikan passedStopIndex ke 0
  const jitterBackFrac = 200 / segLenMriSud;
  const pJitter = evaluateTrackingProgress(
    session,
    {
      lat: sud.lat + (mri.lat - sud.lat) * jitterBackFrac,
      lng: sud.lng + (mri.lng - sud.lng) * jitterBackFrac,
      accuracy: 15,
      speed: 0,
      timestamp: 1700000375000,
    },
    pStoppedSud,
    7 * 3600 + 6 * 60 + 15
  );
  assert.equal(pJitter.passedStopIndex, 1);
  assert.equal(pJitter.currentStop?.stationName, "Sudirman");
});

test("Relative ETA handles non-GAPEKA fallback without NaN, detects mid-segment Tertahan with synced Lanjutan ETA, ignores noisy GPS, and resets on leg change", () => {
  const ta = byName("Tanah Abang");
  const plm = byName("Palmerah");
  const kby = byName("Kebayoran");
  const dukuh = byName("Dukuh Atas");
  const hi = byName("Bundaran HI");
  assert.ok(ta && plm && kby && dukuh && hi);

  // 1. Moda non-GAPEKA (TransJakarta/Mikrotrans) tanpa stopTimes tidak menghasilkan NaN
  const tjLine = data.lines.find((l) => l.mode === "tj") || { id: "tj-1", mode: "tj", name: "Koridor 1" };
  const nonGapekaRoute = {
    from: ta,
    to: kby,
    sameStation: false,
    viaLabel: "Langsung",
    departSec: 9 * 3600,
    departTime: "09:00",
    legs: [
      {
        type: "ride",
        line: tjLine,
        departSec: 9 * 3600,
        departTime: "09:00",
        stops: [ta, plm, kby],
      },
    ],
  };
  const busSession = createTrackingSession(nonGapekaRoute, { startedAt: 1700000000000 });
  // Paksa relSec hilang pada stop berikutnya untuk menguji fallback kecepatan/jarak
  busSession.stops.forEach((s) => {
    s.relSec = NaN;
  });
  busSession.arriveSec = NaN;
  const midBus = {
    lat: ta.lat + (plm.lat - ta.lat) * 0.5,
    lng: ta.lng + (plm.lng - ta.lng) * 0.5,
    accuracy: 20,
    speed: 6,
    timestamp: 1700000120000,
  };
  const pBus = evaluateTrackingProgress(busSession, midBus, null, 9 * 3600 + 2 * 60);
  assert.ok(Number.isFinite(pBus.etaSec));
  assert.ok(Number.isFinite(pBus.remainingMinutes) && pBus.remainingMinutes >= 1);
  assert.ok(Number.isFinite(pBus.nextStopEtaSec));
  assert.ok(Number.isFinite(pBus.nextStopRemainingMinutes) && pBus.nextStopRemainingMinutes >= 1);
  assert.ok(pBus.etaTime && !pBus.etaTime.includes("NaN"));

  // 2. Multi-leg KRL -> MRT: berhenti di tengah petak > 50 dtk menandai Tertahan & menggeser ETA + Lanjutan tiap menit
  const multiRoute = {
    from: ta,
    to: hi,
    sameStation: false,
    viaLabel: "Transit Kebayoran",
    departSec: 10 * 3600,
    departTime: "10:00",
    arriveSec: 10 * 3600 + 26 * 60,
    arriveTime: "10:26",
    legs: [
      {
        type: "ride",
        line: lineById["krl-R"],
        trainId: "1701",
        trainDest: "Rangkasbitung",
        departSec: 10 * 3600,
        departTime: "10:00",
        arriveSec: 10 * 3600 + 12 * 60,
        arriveTime: "10:12",
        minutes: 12,
        stops: [ta, plm, kby],
        stopTimes: [
          { sec: 10 * 3600, time: "10:00" },
          { sec: 10 * 3600 + 6 * 60, time: "10:06" },
          { sec: 10 * 3600 + 12 * 60, time: "10:12" },
        ],
      },
      {
        type: "ride",
        line: lineById["mrt-M"],
        trainDest: "Bundaran HI",
        departSec: 10 * 3600 + 16 * 60,
        departTime: "10:16",
        arriveSec: 10 * 3600 + 26 * 60,
        arriveTime: "10:26",
        minutes: 10,
        stops: [kby, dukuh, hi],
        stopTimes: [
          { sec: 10 * 3600 + 16 * 60, time: "10:16" },
          { sec: 10 * 3600 + 21 * 60, time: "10:21" },
          { sec: 10 * 3600 + 26 * 60, time: "10:26" },
        ],
      },
    ],
  };
  const multiSession = createTrackingSession(multiRoute, { startedAt: 1700000000000 });
  const midSeg = {
    lat: ta.lat + (plm.lat - ta.lat) * 0.5,
    lng: ta.lng + (plm.lng - ta.lng) * 0.5,
  };
  assert.ok(haversineMeters(midSeg, ta) > GPS_STATION_PASS_RADIUS_METERS);
  assert.ok(haversineMeters(midSeg, plm) > GPS_STATION_PASS_RADIUS_METERS);

  const t0 = 10 * 3600 + 3 * 60;
  const pStop0 = evaluateTrackingProgress(
    multiSession,
    { ...midSeg, accuracy: 15, speed: 0, timestamp: 1700000180000 },
    null,
    t0
  );
  assert.equal(pStop0.isStalled, false);
  const baseEtaSec = pStop0.etaSec;
  const baseTransferEtaSec = pStop0.upcomingTransitPreview?.arrivalSec;
  assert.ok(Number.isFinite(baseTransferEtaSec));

  // Setelah >= GPS_STALL_MIN_DURATION_SEC (60 dtk diam di tengah petak): Tertahan aktif & ETA + Lanjutan bergeser +60 dtk
  const pStop1 = evaluateTrackingProgress(
    multiSession,
    { ...midSeg, accuracy: 15, speed: 0, timestamp: 1700000240000 },
    pStop0,
    t0 + Math.max(60, GPS_STALL_MIN_DURATION_SEC)
  );
  assert.equal(pStop1.isStalled, true);
  assert.equal(pStop1.stalledMinutes, 1);
  assert.match(pStop1.stallStatusLabel, /Tertahan/);
  assert.equal(pStop1.etaSec, baseEtaSec + 60);
  assert.equal(pStop1.upcomingTransitPreview?.arrivalSec, baseTransferEtaSec + 60);

  // 2 menit kemudian (total 3 mnt diam): ETA & Lanjutan bergeser +180 dtk, tidak mentok 1 mnt
  const pStop3 = evaluateTrackingProgress(
    multiSession,
    { ...midSeg, accuracy: 15, speed: 0, timestamp: 1700000360000 },
    pStop1,
    t0 + 180
  );
  assert.equal(pStop3.isStalled, true);
  assert.equal(pStop3.stalledMinutes, 3);
  assert.equal(pStop3.etaSec, baseEtaSec + 180);
  assert.equal(pStop3.upcomingTransitPreview?.arrivalSec, baseTransferEtaSec + 180);
  assert.equal(pStop3.nextStopRemainingMinutes, 3);
  assert.equal(estimateTrackingStopEtaSec(multiSession, pStop3, 2), pStop3.upcomingTransitPreview?.arrivalSec);

  // 3. GPS noisy parah di terowongan/flyover (> GPS_STALL_MAX_ACCURACY_METERS) tidak boleh memicu Tertahan
  const pNoisy = evaluateTrackingProgress(
    multiSession,
    { ...midSeg, accuracy: GPS_STALL_MAX_ACCURACY_METERS + 35, speed: 0, timestamp: 1700000420000 },
    pStop3,
    t0 + 240
  );
  assert.equal(pNoisy.isStalled, false);
  assert.equal(pNoisy.stallStartRelSec, null);

  // 4. Reset bersih saat berganti activeLegIndex (pindah ke leg MRT di Kebayoran -> Dukuh Atas)
  const pLeg2 = evaluateTrackingProgress(
    multiSession,
    { lat: kby.lat, lng: kby.lng, accuracy: 15, speed: 0, timestamp: 1700000480000 },
    pStop3,
    t0 + 300
  );
  assert.equal(pLeg2.activeLegIndex, 1);
  assert.equal(pLeg2.isStalled, false);
  assert.equal(pLeg2.stallStartRelSec, null);
  assert.equal(pLeg2.stalledDurationSec, 0);
});

test("groupQuickOnboardByCorridor uses pre-continuation Kampung Bandan terminus on krl-C Full Racket and disambiguates Kampung Bandan branches", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };
  try {
    const now1540 = { sec: 15 * 3600 + 40 * 60, dow: 5, d: 18, m: 12, y: 2026 };
    const krlStation = (name) => data.stations.find((s) => s.mode === "krl" && s.name === name);
    const getC = (name) =>
      groupQuickOnboardByCorridor(
        getQuickOnboardOptions(krlStation(name), { stationById: stById, lineById, now: now1540 })
      ).filter((g) => g.lineId === "krl-C");

    // Tanah Abang arah Duri harus "Angke / Kampung Bandan" (bukan "Angke / Bekasi"),
    // namun longestOption.stops tetap tersambung Full Racket melewati Kampung Bandan.
    const thbGroups = getC("Tanah Abang");
    const thbNorth = thbGroups.find((g) => g.nextStopName === "Duri");
    const thbSouth = thbGroups.find((g) => g.nextStopName === "BNI City");
    assert.equal(thbNorth?.corridorLabel, "Angke / Kampung Bandan");
    assert.equal(thbSouth?.corridorLabel, "Bekasi / Cikarang");
    assert.ok(
      thbNorth?.longestOption?.stops?.some((s) => s.station?.name === "Kampung Bandan") &&
        thbNorth?.longestOption?.stops?.some((s) => s.station?.name === "Klender"),
      "expected Full Racket continuation stops to remain stitched for tracking"
    );

    // Angke arah Kampung Bandan & Pasar Senen arah Kemayoran -> "Kampung Bandan" (bukan Bekasi/Cikarang)
    assert.equal(getC("Angke").find((g) => g.nextStopName === "Kampung Bandan")?.corridorLabel, "Kampung Bandan");
    assert.equal(getC("Pasar Senen").find((g) => g.nextStopName === "Kemayoran")?.corridorLabel, "Kampung Bandan");

    // Bekasi arah Kranji & Cikarang arah Metland Telagamurni -> "Angke / Kampung Bandan"
    assert.equal(getC("Bekasi").find((g) => g.nextStopName === "Kranji")?.corridorLabel, "Angke / Kampung Bandan");
    assert.equal(
      getC("Cikarang").find((g) => g.nextStopName === "Metland Telagamurni")?.corridorLabel,
      "Angke / Kampung Bandan"
    );

    // Kampung Bandan: dua arah Bekasi / Cikarang dibedakan dengan via Manggarai vs via Pasar Senen
    const kpbGroups = getC("Kampung Bandan");
    assert.equal(
      kpbGroups.find((g) => g.nextStopName === "Angke")?.corridorLabel,
      "Bekasi / Cikarang (via Manggarai)"
    );
    assert.equal(
      kpbGroups.find((g) => g.nextStopName === "Rajawali")?.corridorLabel,
      "Bekasi / Cikarang (via Pasar Senen)"
    );
  } finally {
    globalThis.window = prevWindow;
  }
});

test("serializeTrackingSnapshot and restoreTrackingSnapshot preserve directionId, pathIdx, session metadata, Mikrotrans route, and stay backward-compatible", async () => {
  const mikroChunk = await loadLazyTransitMode("mikrotrans");
  assert.ok(mikroChunk);
  const merged = mergeLazyTransitData(data, [mikroChunk]);
  const mergedStById = Object.fromEntries(merged.stations.map((s) => [s.id, s]));
  const mergedLineById = Object.fromEntries(merged.lines.map((l) => [l.id, l]));
  const baseStById = Object.fromEntries(data.stations.map((s) => [s.id, s]));

  const jak41 = merged.lines.find((l) => l.mode === "mikrotrans" && l.ref === "JAK.41");
  assert.ok(jak41 && Array.isArray(jak41.directions) && jak41.directions.length >= 2);
  const dir1 = jak41.directions[1];
  const dirStops = (dir1.stations || []).map((id) => mergedStById[id]).filter(Boolean);
  assert.ok(dirStops.length >= 5);

  const depSec = 8 * 3600;
  const fullCorridor = dirStops.slice(0, 5).map((st, idx) => ({
    station: st,
    sec: depSec + idx * 120,
    time: `08:0${idx * 2}`,
    exact: idx === 0,
  }));
  const activeSlice = fullCorridor.slice(0, 4);

  const mikroRoute = {
    sameStation: false,
    from: activeSlice[0].station,
    to: activeSlice[activeSlice.length - 1].station,
    departSec: depSec,
    departTime: "08:00",
    arriveSec: activeSlice[activeSlice.length - 1].sec,
    arriveTime: activeSlice[activeSlice.length - 1].time,
    transfers: 0,
    totalMinutes: 6,
    legs: [
      {
        type: "ride",
        line: jak41,
        directionId: dir1.id ?? "1",
        pathIdx: Number.isInteger(dir1.pathIdx) ? dir1.pathIdx : 1,
        departSec: depSec,
        departTime: "08:00",
        arriveSec: activeSlice[activeSlice.length - 1].sec,
        arriveTime: activeSlice[activeSlice.length - 1].time,
        minutes: 6,
        stops: activeSlice.map((s) => s.station),
        stopTimes: activeSlice.map((s) => ({ sec: s.sec, time: s.time, exact: s.exact })),
      },
    ],
  };

  const boardingStop = {
    station: activeSlice[0].station,
    stationId: activeSlice[0].station.id,
    stationName: activeSlice[0].station.name,
    distanceMeters: 25,
    originalOriginId: activeSlice[0].station.id,
    originalOriginName: activeSlice[0].station.name,
    anchoredMidRoute: true,
  };
  const startedAt = 1700000000000;
  const session = createTrackingSession(mikroRoute, {
    startedAt,
    isFollowingMap: true,
    isQuickOnboard: true,
    boardingStop,
    shortTurnWarning: "Rute berhenti lebih awal",
    shortTurnStopId: activeSlice[activeSlice.length - 1].station.id,
    corridorStops: fullCorridor,
  });
  assert.ok(session);

  const progress = evaluateTrackingProgress(
    session,
    { lat: activeSlice[1].station.lat, lng: activeSlice[1].station.lng, accuracy: 18, timestamp: startedAt + 60_000 },
    null,
    depSec + 120
  );
  const snap = serializeTrackingSnapshot(session, progress, { savedAt: startedAt + 60_000 });
  assert.ok(snap);
  assert.equal(snap.route.legs[0].directionId, dir1.id ?? "1");
  assert.equal(snap.route.legs[0].pathIdx, Number.isInteger(dir1.pathIdx) ? dir1.pathIdx : 1);
  assert.equal(snap.session.boardingStop?.stationId, boardingStop.stationId);
  assert.equal(snap.session.shortTurnWarning, "Rute berhenti lebih awal");
  assert.equal(snap.session.shortTurnStopId, activeSlice[activeSlice.length - 1].station.id);
  assert.equal(snap.session.corridorStops?.length, fullCorridor.length);

  // Tanpa lazy chunk Mikrotrans, restore mengembalikan null; dengan merged data, pulih utuh
  assert.equal(
    restoreTrackingSnapshot(JSON.stringify(snap), {
      stationById: baseStById,
      lineById,
      nowMs: startedAt + 90_000,
      nowSec: depSec + 150,
    }),
    null
  );
  const restored = restoreTrackingSnapshot(JSON.stringify(snap), {
    stationById: mergedStById,
    lineById: mergedLineById,
    nowMs: startedAt + 90_000,
    nowSec: depSec + 150,
    allStations: merged.stations,
  });
  assert.ok(restored);
  assert.equal(restored.session.route.legs[0].directionId, dir1.id ?? "1");
  assert.equal(restored.session.route.legs[0].pathIdx, Number.isInteger(dir1.pathIdx) ? dir1.pathIdx : 1);
  assert.equal(restored.session.boardingStop?.stationId, boardingStop.stationId);
  assert.equal(restored.session.boardingStop?.anchoredMidRoute, true);
  assert.equal(restored.session.shortTurnWarning, "Rute berhenti lebih awal");
  assert.equal(restored.session.shortTurnStopId, activeSlice[activeSlice.length - 1].station.id);
  assert.equal(restored.session.corridorStops?.length, fullCorridor.length);
  assert.equal(restored.session.corridorStops[4].station.id, fullCorridor[4].station.id);

  // Backward-compatible: snapshot lama tanpa field-field baru tetap pulih tanpa error
  const legacySnap = structuredClone(snap);
  delete legacySnap.route.legs[0].directionId;
  delete legacySnap.route.legs[0].pathIdx;
  delete legacySnap.session.boardingStop;
  delete legacySnap.session.shortTurnWarning;
  delete legacySnap.session.shortTurnStopId;
  delete legacySnap.session.corridorStops;

  const restoredLegacy = restoreTrackingSnapshot(JSON.stringify(legacySnap), {
    stationById: mergedStById,
    lineById: mergedLineById,
    nowMs: startedAt + 90_000,
    nowSec: depSec + 150,
    allStations: merged.stations,
  });
  assert.ok(restoredLegacy);
  assert.equal(restoredLegacy.session.route.legs[0].directionId, null);
  assert.equal(restoredLegacy.session.route.legs[0].pathIdx, null);
  assert.equal(restoredLegacy.session.shortTurnWarning, null);
  assert.equal(restoredLegacy.session.corridorStops, null);
});

test("getTrackingStopStatus never overrides Tertahan and buildPidsRouteStripWindow handles start, end, short, and multi-leg routes cleanly", () => {
  const from = byName("Lebak Bulus");
  const to = byName("Bundaran HI");
  const route = findRoute(data, from.id, to.id);
  const session = createTrackingSession(route, { nowSec: 8 * 3600 });
  assert.ok(session && session.stops.length >= 10);

  // Tertahan (isStalled) tidak boleh ditimpa menjadi "Berhenti di"
  const stalledStatus = getTrackingStopStatus(session, {
    passedStopIndex: 3,
    activeLegIndex: 0,
    currentStop: session.stops[3],
    nextStop: session.stops[4],
    isArrived: false,
    isStalled: true,
    distanceToNearestMeters: 80,
    arrivedStopIdx: 3,
  });
  assert.equal(stalledStatus.isStoppedAtStation, false);
  assert.equal(stalledStatus.stationName, null);

  // Awal rute (belum ada stop terlewati) + mode compact (maxStops: 4)
  const startWin = buildPidsRouteStripWindow(
    session,
    { passedStopIndex: 0, activeLegIndex: 0, isArrived: false },
    { maxStops: 4 }
  );
  assert.equal(startWin.items.length, 4);
  assert.deepEqual(
    startWin.items.map((x) => x.status),
    ["current", "next", "upcoming", "upcoming"]
  );

  // Akhir rute: sisa 1 stop -> hanya 1 terlewati + saat ini + tujuan (tanpa tumpukan stop lama)
  const lastIdx = session.stops.length - 1;
  const nearEndWin = buildPidsRouteStripWindow(
    session,
    { passedStopIndex: lastIdx - 1, activeLegIndex: 0, isArrived: false },
    { maxStops: 5 }
  );
  assert.deepEqual(
    nearEndWin.items.map((x) => x.status),
    ["passed", "current", "next"]
  );
  assert.equal(nearEndWin.items[2].isDestination, true);
  assert.equal(nearEndWin.remainingAfterWindow, 0);

  // Akhir rute tiba (sisa 0 stop)
  const arrivedWin = buildPidsRouteStripWindow(
    session,
    { passedStopIndex: lastIdx, activeLegIndex: 0, isArrived: true },
    { maxStops: 5 }
  );
  assert.deepEqual(
    arrivedWin.items.map((x) => x.status),
    ["passed", "current"]
  );
  assert.equal(arrivedWin.items[1].isDestination, true);

  // Rute pendek (<= 2 stop) tanpa titik dobel
  const twoStops = route.legs[0].stops.slice(0, 2);
  const shortRoute = {
    sameStation: false,
    from: twoStops[0],
    to: twoStops[1],
    departSec: 8 * 3600,
    departTime: "08:00",
    arriveSec: 8 * 3600 + 180,
    arriveTime: "08:03",
    legs: [{ type: "ride", line: route.legs[0].line, stops: twoStops, minutes: 3 }],
  };
  const shortSession = createTrackingSession(shortRoute, { nowSec: 8 * 3600 });
  const shortWin = buildPidsRouteStripWindow(
    shortSession,
    { passedStopIndex: 0, activeLegIndex: 0, isArrived: false },
    { maxStops: 5 }
  );
  assert.equal(shortWin.items.length, 2);
  assert.deepEqual(
    shortWin.items.map((x) => x.status),
    ["current", "next"]
  );
  assert.notEqual(shortWin.items[0].stationId, shortWin.items[1].stationId);

  // Multi-leg: jendela PIDS hanya menampilkan leg berjalan tanpa mencampur/menduplikasi simpul lintas leg
  const krlC = data.lines.find((l) => l.id === "krl-C");
  const krlB = data.lines.find((l) => l.id === "krl-B");
  const krlByName = (n) => data.stations.find((s) => s.mode === "krl" && s.name === n);
  const thb = krlByName("Tanah Abang");
  const sud = krlByName("Sudirman");
  const mri = krlByName("Manggarai");
  const tbt = krlByName("Tebet");
  const cwg = krlByName("Cawang");
  assert.ok(krlC && krlB && thb && sud && mri && tbt && cwg);

  const multiRoute = {
    sameStation: false,
    from: thb,
    to: cwg,
    departSec: 8 * 3600,
    departTime: "08:00",
    arriveSec: 8 * 3600 + 20 * 60,
    arriveTime: "08:20",
    transfers: 1,
    legs: [
      { type: "ride", line: krlC, stops: [thb, sud, mri], minutes: 10 },
      { type: "ride", line: krlB, stops: [mri, tbt, cwg], minutes: 10 },
    ],
  };
  const multiSession = createTrackingSession(multiRoute, { nowSec: 8 * 3600 });
  const leg0Win = buildPidsRouteStripWindow(
    multiSession,
    { passedStopIndex: 1, activeLegIndex: 0, isArrived: false },
    { maxStops: 5 }
  );
  assert.equal(leg0Win.line?.id, "krl-C");
  assert.deepEqual(
    leg0Win.items.map((x) => x.stationName),
    ["Tanah Abang", "Sudirman", "Manggarai"]
  );
  assert.equal(leg0Win.isTransferEnd, true);
  assert.equal(leg0Win.items[2].isTransfer, true);
  assert.equal(leg0Win.items[2].isLegEnd, true);

  const leg1Win = buildPidsRouteStripWindow(
    multiSession,
    { passedStopIndex: 2, activeLegIndex: 1, isArrived: false },
    { maxStops: 5 }
  );
  assert.equal(leg1Win.line?.id, "krl-B");
  assert.deepEqual(
    leg1Win.items.map((x) => x.stationName),
    ["Manggarai", "Tebet", "Cawang"]
  );
  assert.equal(leg1Win.isTransferEnd, false);
  assert.equal(leg1Win.items[0].status, "current");
  assert.equal(leg1Win.items[2].isDestination, true);
});

test("Quick Onboard 4-signal fusion (Tanah Abang-Duri rail bracket, speed/bearing, schedule match) and transfer walk hysteresis guard", async () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };

  try {
    // (a) Fusi 4 sinyal di tengah lintasan rel Tanah Abang <-> Duri (> 1 km dari bangunan stasiun)
    const krlC = data.lines.find((l) => l.id === "krl-C");
    const thb = data.stations.find((s) => s.mode === "krl" && s.name === "Tanah Abang");
    const duri = data.stations.find((s) => s.mode === "krl" && s.name === "Duri");
    assert.ok(krlC && thb && duri);

    const segPts = extractLegPath(krlC, [thb, duri]);
    assert.ok(segPts.length >= 6);
    const idxMid = Math.floor(segPts.length * 0.5);
    const midPt = { lat: segPts[idxMid][0], lng: segPts[idxMid][1] };
    assert.ok(haversineMeters(midPt, thb) > 1000 && haversineMeters(midPt, duri) > 1000);

    // 4 fix GPS segar melaju ~54 km/j ke arah Duri
    const baseTs = 1700000000000;
    const recentFixes = [idxMid - 3, idxMid - 2, idxMid - 1, idxMid].map((pi, k) => ({
      lat: segPts[Math.max(0, pi)][0],
      lng: segPts[Math.max(0, pi)][1],
      accuracy: 14,
      speed: 15, // 54 km/j (> 40 km/j)
      timestamp: baseTs + k * 4000,
    }));
    const motion = analyzeQuickOnboardMotion(recentFixes);
    assert.equal(motion.isHighSpeedRail, true);
    assert.ok(Number.isFinite(motion.bearingDeg));

    const detected = findQuickOnboardStation(data.stations, midPt.lat, midPt.lng, {
      lines: data.lines,
      stationById: stById,
      recentFixes,
    });
    assert.equal(detected.ok, true);
    assert.equal(detected.corridorMatch?.corridorBadge, "Di jalur kereta");
    const topTwoIds = detected.nearbyStations.slice(0, 2).map((x) => x.station.id);
    assert.ok(topTwoIds.includes(thb.id) && topTwoIds.includes(duri.id));
    assert.equal(detected.nearbyStations[0].highSpeedRailBoost, true);

    const nowMorning = { sec: 8 * 3600 + 10 * 60, dow: 2, d: 3, m: 12, y: 2026 };
    const thbOpts = getQuickOnboardOptions(thb, {
      stationById: stById,
      lineById,
      now: nowMorning,
      userCoords: midPt,
      corridorMatch: detected.corridorMatch,
      recentFixes,
    });
    const thbGroups = groupQuickOnboardByCorridor(thbOpts).filter((g) => g.lineId === "krl-C");
    assert.ok(thbGroups.length >= 2);
    // Arah Duri (searah bearing) harus berada di atas arah berlawanan (BNI City)
    const duriIdx = thbGroups.findIndex((g) => g.nextStopName === "Duri");
    const bniIdx = thbGroups.findIndex((g) => g.nextStopName === "BNI City");
    assert.ok(duriIdx >= 0 && bniIdx >= 0 && duriIdx < bniIdx);
    assert.equal(thbGroups[duriIdx].alignedWithMotion, true);
    assert.equal(thbGroups[bniIdx].isOppositeMotion, true);
    assert.equal(thbGroups[duriIdx].highSpeedRailBoost, true);

    // Sinyal 3: jadwal aktif yang cocok jam WIB diberi label "Cocok jam ini"
    const exactNowSec = thbGroups[duriIdx].primaryOption.departSec + 120;
    const matchedOpts = getQuickOnboardOptions(thb, {
      stationById: stById,
      lineById,
      now: { ...nowMorning, sec: exactNowSec },
      userCoords: midPt,
      corridorMatch: detected.corridorMatch,
      recentFixes,
    });
    const matchedDuri = groupQuickOnboardByCorridor(matchedOpts).find(
      (g) => g.lineId === "krl-C" && g.nextStopName === "Duri"
    );
    assert.equal(matchedDuri?.scheduleMatchBadge, "Cocok jam ini");

    // (b) Auto-advance multi-leg krl-C lewat Kampung Bandan menuju Pasar Senen -> Klender
    const kpb = byName("Kampung Bandan");
    const rjw = byName("Rajawali");
    const kmy = byName("Kemayoran");
    const pse = byName("Pasar Senen");
    const kld = byName("Klender");
    const angke = byName("Angke");
    assert.ok(kpb && rjw && kmy && pse && kld && angke);
    const loopMulti = createTrackingSession(
      {
        sameStation: false,
        from: duri,
        to: kld,
        departSec: 8 * 3600,
        departTime: "08:00",
        arriveSec: 8 * 3600 + 35 * 60,
        arriveTime: "08:35",
        transfers: 1,
        legs: [
          { type: "ride", line: krlC, stops: [duri, angke, kpb], minutes: 12 },
          { type: "ride", line: krlC, stops: [kpb, rjw, kmy, pse, kld], minutes: 23 },
        ],
      },
      { nowSec: 8 * 3600 }
    );
    const pBeforeKpb = evaluateTrackingProgress(
      loopMulti,
      { lat: angke.lat, lng: angke.lng, accuracy: 15, timestamp: baseTs + 60_000 },
      null,
      8 * 3600 + 6 * 60
    );
    assert.equal(pBeforeKpb.activeLegIndex, 0);
    assert.equal(pBeforeKpb.nextStop?.stationName, "Kampung Bandan");

    const pPassKpb = evaluateTrackingProgress(
      loopMulti,
      { lat: kpb.lat + 0.0008, lng: kpb.lng, accuracy: 15, timestamp: baseTs + 180_000 },
      pBeforeKpb,
      8 * 3600 + 12 * 60
    );
    assert.equal(pPassKpb.activeLegIndex, 1);
    assert.equal(pPassKpb.nextStop?.stationName, "Rajawali");

    // (c) Guard hysteresis fase "Jalan kaki" pada transit lintas bangunan (KRL Sudirman -> walk -> MRT Dukuh Atas)
    const sud = data.stations.find((s) => s.mode === "krl" && s.name === "Sudirman");
    const bni = data.stations.find((s) => s.mode === "krl" && s.name === "BNI City");
    const dkaMrt = data.stations.find((s) => s.mode === "mrt" && /Dukuh Atas/i.test(s.name));
    const bdrMrt = data.stations.find((s) => s.mode === "mrt" && /Bundaran HI/i.test(s.name));
    const mrtLine = data.lines.find((l) => l.mode === "mrt");
    assert.ok(sud && bni && dkaMrt && bdrMrt && mrtLine);

    const walkTransferSession = createTrackingSession(
      {
        sameStation: false,
        from: thb,
        to: bdrMrt,
        departSec: 8 * 3600,
        departTime: "08:00",
        arriveSec: 8 * 3600 + 25 * 60,
        arriveTime: "08:25",
        transfers: 1,
        legs: [
          { type: "ride", line: krlC, stops: [thb, bni, sud], minutes: 10 },
          { type: "walk", from: sud, to: dkaMrt, meters: 180, minutes: 3 },
          { type: "ride", line: mrtLine, stops: [dkaMrt, bdrMrt], minutes: 5 },
        ],
      },
      { nowSec: 8 * 3600 }
    );

    // 1. Masuk area transit Sudirman tetapi masih melaju 28 km/j -> isTransferWalkReady HARUS false & nextStop tetap ada
    const pFastAtSud = evaluateTrackingProgress(
      walkTransferSession,
      { lat: sud.lat, lng: sud.lng, accuracy: 15, speed: 7.8, timestamp: baseTs + 300_000 },
      null,
      8 * 3600 + 10 * 60
    );
    assert.equal(pFastAtSud.transitHandoff?.phase, "at_station");
    assert.equal(pFastAtSud.isTransferWalkReady, false);
    assert.ok(pFastAtSud.nextStop?.stationName);

    // 2. GPS akurasi buruk (> 150 m) di area transit tidak boleh memicu isTransferWalkReady
    const pPoorGps = evaluateTrackingProgress(
      walkTransferSession,
      { lat: sud.lat, lng: sud.lng, accuracy: 260, speed: 0.5, timestamp: baseTs + 325_000 },
      pFastAtSud,
      8 * 3600 + 10 * 60 + 25
    );
    assert.equal(pPoorGps.isTransferWalkReady, false);

    // 3. Kecepatan turun ke kecepatan jalan kaki (~3,6 km/j): t=0s masih false, setelah >= 15s menjadi true
    const pWalkT0 = evaluateTrackingProgress(
      walkTransferSession,
      { lat: sud.lat, lng: sud.lng, accuracy: 12, speed: 1.0, timestamp: baseTs + 330_000 },
      pFastAtSud,
      8 * 3600 + 10 * 60 + 30
    );
    assert.equal(pWalkT0.isTransferWalkReady, false);

    const pWalkT20 = evaluateTrackingProgress(
      walkTransferSession,
      { lat: sud.lat + 0.00015, lng: sud.lng, accuracy: 12, speed: 1.1, timestamp: baseTs + 350_000 },
      pWalkT0,
      8 * 3600 + 10 * 60 + 50
    );
    assert.equal(pWalkT20.isTransferWalkReady, true);
    assert.ok(pWalkT20.walkTransferDurationSec >= 15);
    assert.ok(pWalkT20.nextStop?.stationName);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("scheduleRoute exposes nextDepartures backup trains and rescheduleRouteFromLeg shifts single and multi-leg trips", () => {
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };
  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };

  try {
    // 1. Kranji -> Tanah Abang saat jam sibuk pagi harus memunculkan kereta cadangan berdekatan (<= 45 mnt)
    const kranji = byName("Kranji");
    const thb = byName("Tanah Abang");
    const departInfo = { y: 2026, m: 12, d: 28, dow: 1, sec: 6 * 3600 + 50 * 60 };
    const options = findRouteOptions(data, kranji.id, thb.id, departInfo);
    const direct = options.find((o) => !o.isLoopAlt);
    assert.ok(direct, "expected direct Kranji -> Tanah Abang route");
    const leg0 = direct.legs[0];
    assert.ok(Array.isArray(leg0.nextDepartures) && leg0.nextDepartures.length >= 1);
    const firstBackup = leg0.nextDepartures.find((d) => !d.crossBranch && !d.shortTurnStopId);
    assert.ok(firstBackup, "expected direct backup train on Kranji -> Tanah Abang leg");
    assert.ok(firstBackup.departSec > leg0.departSec);
    assert.ok(firstBackup.deltaMinutes >= 1 && firstBackup.deltaMinutes <= 45);
    assert.ok(firstBackup.trainId);

    // Geser leg 0 ke kereta cadangan -> jadwal berubah ke kereta cadangan & tetap menyertakan cadangan berikutnya
    const shiftedSingle = rescheduleRouteFromLeg(direct, 0, firstBackup.departSec, departInfo, data.lines);
    assert.equal(shiftedSingle.legs[0].departSec, firstBackup.departSec);
    assert.equal(shiftedSingle.legs[0].trainId, firstBackup.trainId);
    assert.equal(shiftedSingle.departSec, firstBackup.departSec);
    assert.ok(shiftedSingle.arriveSec > direct.arriveSec);
    assert.ok(Array.isArray(shiftedSingle.legs[0].nextDepartures));

    // 2. Multi-leg Karawang -> Tanah Abang: geser leg ke-2 (KRL Cikarang) tanpa mengubah leg ke-1 (KA Lokal)
    const karawang = byName("Karawang");
    const multiOpts = findRouteOptions(data, karawang.id, thb.id, {
      y: 2026,
      m: 12,
      d: 28,
      dow: 1,
      sec: 5 * 3600 + 30 * 60,
    });
    const multi = multiOpts.find((o) => !o.isLoopAlt && o.legs.filter((l) => l.type === "ride").length >= 2);
    assert.ok(multi, "expected multi-leg Karawang -> Tanah Abang route");
    const krlLegIdx = multi.legs.findIndex((l) => l.type === "ride" && l.line.id === "krl-C");
    assert.ok(krlLegIdx > 0, "expected krl-C as second ride leg");
    const krlBackup = multi.legs[krlLegIdx].nextDepartures?.find(
      (d) => !d.crossBranch && !d.shortTurnStopId
    );
    assert.ok(krlBackup, "expected direct backup train on Cikarang KRL leg");

    const shiftedMulti = rescheduleRouteFromLeg(
      multi,
      krlLegIdx,
      krlBackup.departSec,
      { y: 2026, m: 12, d: 28, dow: 1, sec: 5 * 3600 + 30 * 60 },
      data.lines
    );
    assert.equal(shiftedMulti.legs[0].departSec, multi.legs[0].departSec, "first leg must stay unchanged");
    assert.equal(shiftedMulti.legs[0].trainId, multi.legs[0].trainId, "first leg trainId must stay unchanged");
    assert.equal(shiftedMulti.legs[krlLegIdx].departSec, krlBackup.departSec);
    assert.equal(shiftedMulti.departSec, multi.departSec);
    assert.ok(shiftedMulti.arriveSec > multi.arriveSec);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("isDepartureMissed detects stale today departures and ignores next-day or within-grace schedules", () => {
  const dep = 7 * 3600; // 07:00
  assert.equal(isDepartureMissed(dep, dep - 300), false);
  assert.equal(isDepartureMissed(dep, dep + 60), false);
  assert.equal(isDepartureMissed(dep, dep + 61), true);
  assert.equal(isDepartureMissed(86400 + 300, 23 * 3600), false);
  assert.equal(isDepartureMissed(null, dep + 300), false);
});

test("findRouteOptions suggests faster intra-corridor krl-C transfer at Bekasi when earlier train beats direct, and stays silent when direct is already fast", () => {
  const prevWindow = globalThis.window;
  const loadWin = (rel, marker) => {
    const txt = fs.readFileSync(new URL(rel, import.meta.url), "utf8");
    const i = txt.lastIndexOf(marker);
    const b = txt.indexOf("{", i);
    return JSON.parse(txt.slice(b, txt.lastIndexOf("}") + 1));
  };
  globalThis.window = {
    TRANSIT_DATA: data,
    TRANSIT_TIMETABLES: loadWin("../../js/timetables.js", "window.TRANSIT_TIMETABLES"),
    TRANSIT_GAPEKA: loadWin("../../js/gapeka.js", "window.TRANSIT_GAPEKA"),
    TRANSIT_RELASI: loadWin("../../js/relasi.js", "window.TRANSIT_RELASI"),
    TRANSIT_PLATFORMS: loadWin("../../js/platforms.js", "window.TRANSIT_PLATFORMS"),
  };

  try {
    const ckr = byName("Cikarang");
    const thb = byName("Tanah Abang");
    const pse = byName("Pasar Senen");

    // 1. Cikarang -> Tanah Abang 07:45: naik KA via Senen (07:49) lalu pindah Bekasi (08:19) tiba 09:00 vs langsung 08:23 tiba 09:33
    const southOpts = findRouteOptions(data, ckr.id, thb.id, {
      y: 2026,
      m: 12,
      d: 28,
      dow: 1,
      sec: 7 * 3600 + 45 * 60,
    });
    const splitSouth = southOpts.find((o) => o.viaLabel === "Transit Bekasi · via Manggarai");
    const directSouth = southOpts.find((o) => o.viaLabel === "via Manggarai");
    assert.ok(splitSouth, `expected Transit Bekasi · via Manggarai option, got ${southOpts.map((o) => o.viaLabel).join(", ")}`);
    assert.ok(directSouth, "direct via Manggarai option should still be kept");
    assert.equal(splitSouth.legs.length, 2);
    assert.notEqual(splitSouth.legs[0].trainId, splitSouth.legs[1].trainId);
    assert.ok(splitSouth.arriveSec <= directSouth.arriveSec - 180);
    assert.equal(southOpts.filter((o) => !o.isLoopAlt)[0], splitSouth);

    // Tarif KRL tetap 1 tarif (tanpa keluar gate)
    const fare = estimateRouteFare(splitSouth, { dow: 1, sec: 7 * 3600 + 45 * 60 });
    assert.equal(fare.legFareByIndex.get(1)?.isContinuation, true);

    // 2. Cikarang -> Pasar Senen 05:40: naik KA via Manggarai ke Bekasi lalu pindah ke KA via Senen lebih cepat dari langsung
    const northOpts = findRouteOptions(data, ckr.id, pse.id, {
      y: 2026,
      m: 12,
      d: 28,
      dow: 1,
      sec: 5 * 3600 + 40 * 60,
    });
    const splitNorth = northOpts.find((o) => o.viaLabel === "Transit Bekasi · via Pasar Senen");
    const directNorth = northOpts.find((o) => o.viaLabel === "via Pasar Senen");
    assert.ok(splitNorth && directNorth);
    assert.ok(splitNorth.arriveSec <= directNorth.arriveSec - 180);

    // 3. Cikarang -> Tanah Abang 06:25: kereta langsung 06:30 sudah paling cepat -> tidak ada opsi transit sia-sia
    const fastDirectOpts = findRouteOptions(data, ckr.id, thb.id, {
      y: 2026,
      m: 12,
      d: 28,
      dow: 1,
      sec: 6 * 3600 + 25 * 60,
    });
    assert.equal(
      fastDirectOpts.some((o) => o.viaLabel?.startsWith("Transit Bekasi")),
      false
    );

    // 4. Suggest di Cikarang 06:30 menyertakan label via Pasar Senen vs via Manggarai;
    // pilih KA via Pasar Senen (06:38) -> pindah di Kranji -> tampilkan kereta lanjutan di Kranji + cadangannya
    const direct0630 = fastDirectOpts.find((o) => !o.isLoopAlt);
    assert.ok(direct0630);
    const deps0630 = direct0630.legs[0].nextDepartures || [];
    const pseAlt = deps0630.find((d) => d.via === "via Pasar Senen" && d.crossBranch);
    const mriAlt = deps0630.find((d) => d.via === "via Manggarai" && !d.crossBranch);
    assert.ok(pseAlt, `expected via Pasar Senen suggestion at Cikarang, got ${JSON.stringify(deps0630)}`);
    assert.ok(mriAlt, `expected via Manggarai suggestion at Cikarang, got ${JSON.stringify(deps0630)}`);
    assert.equal(pseAlt.departTime, "06.38");

    const info0625 = { y: 2026, m: 12, d: 28, dow: 1, sec: 6 * 3600 + 25 * 60 };
    const viaPseSplit = rescheduleRouteFromLeg(
      direct0630,
      0,
      pseAlt.departSec,
      info0625,
      data.lines,
      { trainId: pseAlt.trainId, crossBranch: true }
    );
    assert.equal(viaPseSplit.legs.length, 2);
    assert.equal(viaPseSplit.legs[0].trainId, pseAlt.trainId);
    assert.equal(viaPseSplit.legs[0].trainVia, "via Pasar Senen");

    // Geser titik turun ke Kranji pada leg pertama -> tetap 2 leg (Cikarang->Kranji + Kranji->Tanah Abang)
    const kranjiStopIdx = viaPseSplit.legs[0].stops.findIndex((s) => s.name === "Kranji");
    assert.ok(kranjiStopIdx > 0, "expected Kranji inside Cikarang..Jatinegara stops");
    const splitAtKranji = splitRouteAtLegStop(viaPseSplit, 0, kranjiStopIdx, info0625, data.lines);
    assert.equal(splitAtKranji.legs.length, 2, "moving split from Jatinegara to Kranji must stay 2 legs");
    assert.equal(splitAtKranji.legs[0].stops.at(-1).name, "Kranji");
    assert.equal(splitAtKranji.legs[0].trainId, pseAlt.trainId);
    assert.equal(splitAtKranji.legs[1].stops[0].name, "Kranji");
    assert.equal(splitAtKranji.legs[1].departTime, "07.17");
    assert.ok(
      splitAtKranji.legs[1].nextDepartures?.some(
        (d) => d.departTime === "07.22" && d.via === "via Manggarai"
      ),
      "expected 07.22 Angke via Manggarai backup train after 07.17 at Kranji"
    );

    // 5. anchorOptions tetap terkunci setelah memilih via Pasar Senen, dan memilih balik KA via Manggarai
    // langsung menyatukan kembali segmen tanpa menyisakan transit Jatinegara/Kranji yang tidak perlu
    assert.equal(splitAtKranji.legs[0].anchorOptions?.[0]?.departTime, "06.30");
    assert.ok(splitAtKranji.legs[0].anchorOptions?.some((o) => o.departTime === "06.38" && o.crossBranch));
    const backToDirectMri = rescheduleRouteFromLeg(
      splitAtKranji,
      0,
      mriAlt.departSec,
      info0625,
      data.lines,
      { trainId: mriAlt.trainId, crossBranch: false }
    );
    assert.equal(backToDirectMri.legs.length, 1, "switching back to direct via Manggarai must un-split leg");
    assert.equal(backToDirectMri.legs[0].departTime, "06.45");
    assert.equal(backToDirectMri.legs[0].stops.at(-1).name, "Tanah Abang");
    assert.equal(backToDirectMri.legs[0].anchorOptions?.[0]?.departTime, "06.30");

    // 6. Arah pulang Tanah Abang -> Cikarang 15:05: P3 otomatis tawarkan Transit Jatinegara (naik KA Bekasi lalu KA Cikarang via Senen)
    const returnOpts = findRouteOptions(data, thb.id, ckr.id, {
      y: 2026,
      m: 12,
      d: 28,
      dow: 1,
      sec: 15 * 3600 + 5 * 60,
    });
    const splitReturn = returnOpts.find((o) => o.viaLabel?.startsWith("Transit Jatinegara"));
    const directReturn = returnOpts.find((o) => o.viaLabel === "via Manggarai");
    assert.ok(splitReturn && directReturn, `expected Transit Jatinegara return option, got ${returnOpts.map((o) => o.viaLabel).join(", ")}`);
    assert.ok(splitReturn.arriveSec <= directReturn.arriveSec - 180);

    // 7. Short-turn hanya disarankan jika benar-benar punya kereta lanjutan berbeda yang lebih cepat:
    // - Tanah Abang -> Cikarang 17:10: KA 6054 (17:12 Bekasi) menyambung KA 5570 via Pasar Senen -> DISARANKAN
    // - Tanah Abang -> Cikarang 18:20: KA 5762 (18:29 Manggarai) hanya menunggu KA 5142 yang sama -> TIDAK disarankan
    const eveOpts = findRouteOptions(data, thb.id, ckr.id, {
      y: 2026,
      m: 12,
      d: 28,
      dow: 1,
      sec: 17 * 3600 + 10 * 60,
    });
    const eveDirect = eveOpts.find((o) => o.viaLabel === "via Manggarai");
    const bksShort = eveDirect?.legs[0]?.anchorOptions?.find((o) => Boolean(o.shortTurnStopId));
    assert.ok(bksShort, "expected useful Bekasi short-turn option on Tanah Abang -> Cikarang 17:10");
    assert.ok(bksShort.deltaMinutes < 0, "Bekasi short-turn 17:12 should depart earlier than direct 17:41");
    const pickedShort = rescheduleRouteFromLeg(
      eveDirect,
      0,
      bksShort.departSec,
      { y: 2026, m: 12, d: 28, dow: 1, sec: 17 * 3600 + 10 * 60 },
      data.lines,
      { trainId: bksShort.trainId, shortTurnStopId: bksShort.shortTurnStopId }
    );
    assert.equal(pickedShort.legs.length, 2);
    assert.ok(pickedShort.arriveSec < eveDirect.arriveSec, "picked short-turn must arrive earlier than direct");

    const mriTrapOpts = findRouteOptions(data, thb.id, ckr.id, {
      y: 2026,
      m: 12,
      d: 28,
      dow: 1,
      sec: 18 * 3600 + 20 * 60,
    });
    const mriTrapDirect = mriTrapOpts.find((o) => o.viaLabel === "via Manggarai");
    assert.equal(
      (mriTrapDirect?.legs[0]?.anchorOptions || []).some((o) => o.trainDest === "Manggarai"),
      false,
      "must NOT suggest 18:29 Manggarai short-turn when it only waits for the same 19:00 Cikarang train"
    );

    // 8. Malam hari (Cikarang -> Tanah Abang 21:30): jangan sarankan KA 22:17 via Pasar Senen yang bikin tertahan menginap di Jatinegara
    const lateOpts = findRouteOptions(data, ckr.id, thb.id, {
      y: 2026,
      m: 12,
      d: 28,
      dow: 1,
      sec: 21 * 3600 + 30 * 60,
    });
    const lateDirect = lateOpts.find((o) => o.viaLabel === "via Manggarai");
    assert.equal(
      (lateDirect?.legs[0]?.anchorOptions || []).some((o) => o.crossBranch),
      false,
      "must NOT suggest late-night cross-branch train that strands passenger overnight at Jatinegara"
    );

    // 9. canSplitTransferAtStop: pada krl-C hanya izinkan pindah di Jatinegara..Cikarang (bukan BNI City/Sudirman/Manggarai/Matraman)
    assert.equal(canSplitTransferAtStop("krl-C", byName("BNI City")), false);
    assert.equal(canSplitTransferAtStop("krl-C", byName("Sudirman")), false);
    assert.equal(canSplitTransferAtStop("krl-C", byName("Manggarai")), false);
    assert.equal(canSplitTransferAtStop("krl-C", byName("Matraman")), false);
    assert.equal(canSplitTransferAtStop("krl-C", byName("Jatinegara")), true);
    assert.equal(canSplitTransferAtStop("krl-C", byName("Kranji")), true);
    assert.equal(canSplitTransferAtStop("krl-C", byName("Bekasi")), true);
    assert.equal(canSplitTransferAtStop("krl-LW", byName("Kedunggedeh")), false);
    assert.equal(canSplitTransferAtStop("krl-B", byName("Depok")), true);
    assert.equal(canSplitTransferAtStop("krl-R", byName("Serpong")), true);
    assert.equal(canSplitTransferAtStop("krl-R", byName("Palmerah")), false);

    // 10. Di Jatinegara arah timur (Cikarang): tampilkan asal cabang (dari Pasar Senen / dari Manggarai) + peron (Jalur 6 / Jalur 1)
    const jng = byName("Jatinegara");
    const jngCkrOpts = findRouteOptions(data, jng.id, ckr.id, {
      y: 2026,
      m: 12,
      d: 28,
      dow: 1,
      sec: 21 * 3600,
    });
    const jngLeg = jngCkrOpts[0]?.legs?.[0];
    assert.ok(jngLeg);
    assert.equal(jngLeg.trainVia, "dari Pasar Senen");
    assert.equal(jngLeg.platform, "Jalur 6");
    assert.ok(
      jngLeg.anchorOptions?.some((o) => o.via === "dari Pasar Senen" && o.platform === "Jalur 6"),
      "expected dari Pasar Senen · Jalur 6 in Jatinegara anchorOptions"
    );
    assert.ok(
      jngLeg.anchorOptions?.some((o) => o.via === "dari Manggarai" && o.platform === "Jalur 1"),
      "expected dari Manggarai · Jalur 1 in Jatinegara anchorOptions"
    );
  } finally {
    globalThis.window = prevWindow;
  }
});

test("computeBearingDeg spherical and formatDistanceLabel shared geo helpers handle edge cases", () => {
  const origin = { lat: -6.2, lng: 106.8 };
  const north = computeBearingDeg(origin, { lat: -6.1, lng: 106.8 });
  const east = computeBearingDeg(origin, { lat: -6.2, lng: 106.9 });
  const south = computeBearingDeg(origin, { lat: -6.3, lng: 106.8 });
  const west = computeBearingDeg(origin, { lat: -6.2, lng: 106.7 });
  assert.ok(north < 0.5 || north > 359.5);
  assert.ok(Math.abs(east - 90) < 0.5);
  assert.ok(Math.abs(south - 180) < 0.5);
  assert.ok(Math.abs(west - 270) < 0.5);
  assert.equal(computeBearingDeg(origin, origin), null);
  assert.equal(computeBearingDeg(origin, { lat: -6.2 + 1e-9, lng: 106.8 }), null);
  assert.equal(computeBearingDeg(null, origin), null);
  assert.equal(computeBearingDeg({ lat: NaN, lng: 106.8 }, origin), null);

  assert.equal(formatDistanceLabel(350), "~350 m");
  assert.equal(formatDistanceLabel(1000), "~1,0 km");
  assert.equal(formatDistanceLabel(1500), "~1,5 km");
  assert.equal(formatDistanceLabel(NaN), "");
  assert.equal(formatDistanceLabel(null), "");
});

test("TRANSIT_SPECIAL_SCHEDULES applies holiday weekend rules and date-scoped event overrides without leaking to other dates", () => {
  const ttTxt = fs.readFileSync(new URL("../../js/timetables.js", import.meta.url), "utf8");
  const tt = JSON.parse(ttTxt.slice(ttTxt.indexOf("{"), ttTxt.lastIndexOf("}") + 1));
  const spTxt = fs.readFileSync(new URL("../../js/specialSchedules.js", import.meta.url), "utf8");
  const spCtx = { window: {} };
  new Function("window", spTxt)(spCtx.window);
  const special = structuredClone(spCtx.window.TRANSIT_SPECIAL_SCHEDULES);
  special.events.push({
    lineId: "mrt-M",
    date: "2026-12-31",
    label: "Jadwal Khusus Malam Tahun Baru",
    note: "Operasi hingga 02:00 WIB (headway 10 mnt)",
    windows: [[5 * 3600, 26 * 3600, 600]],
  });

  const prevWindow = globalThis.window;
  globalThis.window = {
    TRANSIT_TIMETABLES: tt,
    TRANSIT_SPECIAL_SCHEDULES: special,
    TRANSIT_GAPEKA: {
      stations: {
        [byName("Manggarai").id]: [
          { l: "bogor", d: "Jakarta Kota", r: [[23 * 60 + 50, "1150F"], [23 * 60 + 55, "1152"]] },
        ],
      },
      lintas: { bogor: { line: "krl-B", name: "krl-B" } },
    },
    TRANSIT_RELASI: {
      "1150F": ["Jakk", 0, "Sabtu/Minggu/Libur Nasional Batal", 0],
      "1152": ["Jakk", 0, "Tiap Hari", 0],
    },
  };
  try {
    // 1. Tanggal merah di hari kerja (Jumat 1 Jan 2027): LRT Jabodebek pakai pola weekend, KA F batal, tarif LRT off-peak
    const jatimulya = data.stations.find((s) => s.mode === "lrt-jabodebek" && s.name === "Jatimulya");
    const holLrt = getStationBoard(jatimulya, lineById, { sec: 5 * 3600 + 20 * 60, dow: 5, d: 1, m: 1, y: 2027 });
    assert.deepEqual(holLrt.items[0].rows.map((r) => r.time), ["05:25", "05:44", "06:03"]);
    assert.ok(holLrt.notes.some((n) => n.includes("Hari libur nasional")));

    const holKrl = getStationBoard(byName("Manggarai"), lineById, { sec: 23 * 3600 + 45 * 60, dow: 5, d: 1, m: 1, y: 2027 });
    assert.deepEqual(holKrl.items[0].rows.map((r) => r.tid), ["1152"]);

    const lrtRoute = findRoute(data, jatimulya.id, data.stations.find((s) => s.mode === "lrt-jabodebek" && s.name.includes("Dukuh Atas")).id);
    const holFare = estimateRouteFare(lrtRoute, { sec: 7 * 3600 + 30 * 60, dow: 5, d: 1, m: 1, y: 2027 });
    assert.ok(holFare.totalFare <= 10000, `expected off-peak holiday fare <= 10000, got ${holFare.totalFare}`);

    // 2. Event khusus MRT (31 Des 2026) aktif lewat tengah malam, dan otomatis kembali normal pada 1 Jan 2027
    const lebakBulus = data.stations.find((s) => s.mode === "mrt" && s.name.includes("Lebak Bulus"));
    const nyeBoard = getStationBoard(lebakBulus, lineById, { sec: 23 * 3600 + 55 * 60, dow: 4, d: 31, m: 12, y: 2026 });
    assert.ok(nyeBoard.notes.some((n) => n.includes("Jadwal Khusus Malam Tahun Baru")));
    assert.ok(nyeBoard.items[0].rows.some((r) => r.time === "00:00" || r.time === "00:10"));

    const nextDayBoard = getStationBoard(lebakBulus, lineById, { sec: 23 * 3600 + 55 * 60, dow: 5, d: 1, m: 1, y: 2027 });
    assert.equal(nextDayBoard.notes.some((n) => n.includes("Jadwal Khusus Malam Tahun Baru")), false);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("restoreTrackingSnapshot forces isFollowingMap true even when saved snapshot had isFollowingMap false", () => {
  const stById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const lebakBulus = byName("Lebak Bulus");
  const bundaranHi = byName("Bundaran HI");
  const route = findRoute(data, lebakBulus.id, bundaranHi.id);
  const baseMs = Date.UTC(2026, 11, 9, 1, 0, 0);
  const session = createTrackingSession(route, { startedAt: baseMs, isFollowingMap: false });
  assert.equal(session.isFollowingMap, false);

  const snap = serializeTrackingSnapshot(session, null, { savedAt: baseMs });
  assert.equal(snap.session.isFollowingMap, false);

  const restored = restoreTrackingSnapshot(JSON.stringify(snap), {
    stationById: stById,
    lineById,
    nowMs: baseMs + 60_000,
    nowSec: 8 * 3600 + 60,
    allStations: data.stations,
  });
  assert.ok(restored);
  assert.equal(restored.session.isFollowingMap, true);
});

test("requestCurrentPositionWithFallback retries with standard accuracy on timeout, stops on permission denied, and supports cancel", () => {
  const calls = [];
  let gotPos = null;
  let gotErr = null;

  // 1. Timeout (code 3) pada high-accuracy memicu fallback akurasi standar
  const geoFallback = {
    getCurrentPosition(ok, err, opts) {
      calls.push(opts);
      if (opts.enableHighAccuracy) err({ code: 3, message: "Timeout" });
      else ok({ coords: { latitude: -6.2, longitude: 106.82, accuracy: 45 } });
    },
  };
  requestCurrentPositionWithFallback(
    geoFallback,
    (p) => {
      gotPos = p;
    },
    (e) => {
      gotErr = e;
    }
  );
  assert.equal(calls.length, 2);
  assert.equal(calls[0].enableHighAccuracy, true);
  assert.equal(calls[0].timeout, 7000);
  assert.equal(calls[1].enableHighAccuracy, false);
  assert.equal(calls[1].maximumAge, 30000);
  assert.equal(calls[1].timeout, 10000);
  assert.equal(gotPos?.coords?.latitude, -6.2);
  assert.equal(gotErr, null);

  // 2. Permission denied (code 1) langsung melaporkan error tanpa fallback
  const deniedCalls = [];
  let deniedErr = null;
  requestCurrentPositionWithFallback(
    {
      getCurrentPosition(_ok, err, opts) {
        deniedCalls.push(opts);
        err({ code: 1, message: "Permission denied" });
      },
    },
    () => {},
    (e) => {
      deniedErr = e;
    }
  );
  assert.equal(deniedCalls.length, 1);
  assert.equal(deniedErr?.code, 1);

  // 3. cancel() membatalkan callback yang datang terlambat
  let lateOk = null;
  let savedSuccess = null;
  const cancel = requestCurrentPositionWithFallback(
    {
      getCurrentPosition(ok) {
        savedSuccess = ok;
      },
    },
    (p) => {
      lateOk = p;
    },
    () => {}
  );
  cancel();
  savedSuccess?.({ coords: { latitude: -6.2, longitude: 106.82, accuracy: 10 } });
  assert.equal(lateOk, null);
});

test("buildSimulationTrack forwards directionId and pathIdx to extractLegPath for multi-direction bus routes", () => {
  const stopA = { id: "bus-a", name: "Halte A", mode: "nonbrt", lat: -6.2, lng: 106.8 };
  const stopB = { id: "bus-b", name: "Halte B", mode: "nonbrt", lat: -6.2, lng: 106.84 };
  // Jalur 0 berbelok ke utara (-6.18), jalur 1 berbelok ke selatan (-6.22)
  const twoWayBusLine = {
    id: "nbrt-test-2way",
    mode: "nonbrt",
    ref: "T1",
    displayName: "T1",
    paths: [
      [[-6.2, 106.8], [-6.18, 106.82], [-6.2, 106.84]],
      [[-6.2, 106.8], [-6.22, 106.82], [-6.2, 106.84]],
    ],
    directions: [
      { id: "dir-north", headsign: "B via Utara", pathIdx: 0, stations: ["bus-a", "bus-b"] },
      { id: "dir-south", headsign: "B via Selatan", pathIdx: 1, stations: ["bus-a", "bus-b"] },
    ],
  };

  const trackSouth = buildSimulationTrack({
    from: stopA,
    to: stopB,
    departSec: 8 * 3600,
    departTime: "08:00",
    arriveSec: 8 * 3600 + 600,
    arriveTime: "08:10",
    legs: [
      {
        type: "ride",
        line: twoWayBusLine,
        directionId: "dir-south",
        pathIdx: 1,
        stops: [stopA, stopB],
        minutes: 10,
      },
    ],
  });
  assert.ok(trackSouth);
  const mid = sampleSimulationTrack(trackSouth, 0.5);
  assert.ok(mid && mid.lat < -6.21, `expected south path (lat < -6.21), got ${mid?.lat}`);
});

test("Cisauk -> Kedunggedeh simulation never shows 'Berhenti di Cisauk' on board dwell and never rewinds nextStop to BNI City across long segments", () => {
  const cisauk = byName("Cisauk");
  const kedunggedeh = byName("Kedunggedeh");
  assert.ok(cisauk && kedunggedeh);
  const route = findRoute(data, cisauk.id, kedunggedeh.id);
  const track = buildSimulationTrack(route);
  assert.ok(track);

  let session = { ...createTrackingSession(route), isSimulation: true };
  assert.ok(session.transfers.length >= 2);

  // 1. Fase board-0 di Cisauk tidak boleh dianggap "Berhenti di Cisauk", sedangkan fase transfer tetap berhenti
  const s0 = sampleSimulationTrack(track, 0);
  const p0 = evaluateTrackingProgress(
    session,
    { lat: s0.lat, lng: s0.lng, accuracy: 12, speed: s0.speedMps, timestamp: 1700000000000 },
    null,
    s0.simClockSec,
    { allStations: data.stations }
  );
  assert.equal(s0.guidance?.kind, "board");
  assert.equal(
    getTrackingStopStatus(session, p0, { active: true, dwelling: true, guidance: s0.guidance }).isStoppedAtStation,
    false
  );

  // 2. Progres penuh Cisauk -> Tanah Abang -> Cikarang -> Kedunggedeh selalu monoton,
  //    tidak melewati Tanah Abang sebelum tiba di stasiun, dan tidak pernah mundur ke BNI City jelang Kedunggedeh
  let prog = p0;
  let prevPassed = p0.passedStopIndex;
  let sawTanahAbangTransfer = false;
  for (let i = 1; i <= 200; i++) {
    const ratio = i / 200;
    const sample = sampleSimulationTrack(track, ratio);
    const fix = {
      lat: sample.lat,
      lng: sample.lng,
      accuracy: 12,
      speed: sample.speedMps,
      timestamp: 1700000000000 + i * 500,
    };
    prog = evaluateTrackingProgress(session, fix, prog, sample.simClockSec, { allStations: data.stations });
    if (prog?.transitHandoff?.shouldAutoConfirm) {
      const h = prog.transitHandoff;
      session = {
        ...session,
        confirmedTransfers: {
          ...session.confirmedTransfers,
          [h.transferIndex]: {
            transferIndex: h.transferIndex,
            mode: "auto",
            statusText: h.statusText,
            confirmedAt: fix.timestamp,
          },
        },
      };
      prog = evaluateTrackingProgress(session, fix, prog, sample.simClockSec, { allStations: data.stations });
    }
    assert.ok(
      prog.passedStopIndex >= prevPassed,
      `passedStopIndex rewound at ratio=${ratio}: ${prevPassed} -> ${prog.passedStopIndex}`
    );
    prevPassed = prog.passedStopIndex;
    if (sample.guidance?.kind === "transfer" && prog.currentStop?.stationName === "Tanah Abang") {
      sawTanahAbangTransfer = true;
      assert.equal(
        getTrackingStopStatus(session, prog, { active: true, dwelling: true, guidance: sample.guidance }).stationName,
        "Tanah Abang"
      );
    }
    if (ratio >= 0.88) {
      assert.notEqual(prog.nextStop?.stationName, "BNI City");
    }
  }
  assert.equal(sawTanahAbangTransfer, true);
  assert.equal(prog.currentStop?.stationName, "Kedunggedeh");

  // 3. Meski caller belum mengonfirmasi transfer, passedStopIndex tetap tidak mundur ke Tanah Abang / BNI City
  const rawSession = { ...createTrackingSession(route), isSimulation: true };
  let rawProg = null;
  let rawPrev = 0;
  for (let i = 0; i <= 100; i++) {
    const sample = sampleSimulationTrack(track, i / 100);
    rawProg = evaluateTrackingProgress(
      rawSession,
      { lat: sample.lat, lng: sample.lng, accuracy: 12, speed: sample.speedMps, timestamp: 1700000000000 + i * 500 },
      rawProg,
      sample.simClockSec,
      { allStations: data.stations }
    );
    assert.ok(rawProg.passedStopIndex >= rawPrev);
    rawPrev = rawProg.passedStopIndex;
    if (i >= 88) assert.notEqual(rawProg.nextStop?.stationName, "BNI City");
  }
});

test("restoreTrackingSnapshot safely rejects corrupt legs/route/session and prototype-key IDs without throwing", () => {
  const plainStationById = Object.fromEntries(data.stations.map((s) => [s.id, s]));
  const plainLineById = Object.fromEntries(data.lines.map((l) => [l.id, l]));
  const nullStationById = Object.create(null);
  for (const s of data.stations) nullStationById[s.id] = s;
  const nullLineById = Object.create(null);
  for (const l of data.lines) nullLineById[l.id] = l;

  const nowMs = Date.UTC(2026, 11, 9, 2, 0, 0);
  const lebakBulus = byName("Lebak Bulus");
  const bundaranHi = byName("Bundaran HI");
  const validLineId = lebakBulus.lines[0];

  const badSnapshots = [
    { version: 1, updatedAt: nowMs, route: null, session: {} },
    { version: 1, updatedAt: nowMs, route: { fromId: lebakBulus.id, toId: bundaranHi.id, legs: [null] }, session: {} },
    { version: 1, updatedAt: nowMs, route: { fromId: lebakBulus.id, toId: bundaranHi.id, legs: ["bad"] }, session: {} },
    {
      version: 1,
      updatedAt: nowMs,
      route: { fromId: lebakBulus.id, toId: bundaranHi.id, legs: [{ type: "unknown" }] },
      session: {},
    },
    {
      version: 1,
      updatedAt: nowMs,
      route: { fromId: lebakBulus.id, toId: bundaranHi.id, legs: [{ type: "ride", lineId: validLineId, stopIds: [lebakBulus.id, bundaranHi.id] }] },
      session: null,
    },
    {
      version: 1,
      updatedAt: nowMs,
      route: { fromId: lebakBulus.id, toId: bundaranHi.id, legs: [{ type: "ride", lineId: validLineId, stopIds: [lebakBulus.id, bundaranHi.id] }] },
      session: "corrupt",
    },
    {
      version: 1,
      updatedAt: nowMs,
      route: {
        fromId: "toString",
        toId: "constructor",
        legs: [{ type: "ride", lineId: "constructor", stopIds: ["toString", "valueOf"] }],
      },
      session: {},
    },
    {
      version: 1,
      updatedAt: nowMs,
      route: {
        fromId: lebakBulus.id,
        toId: bundaranHi.id,
        legs: [{ type: "walk", fromId: "toString", toId: "constructor" }],
      },
      session: {},
    },
    {
      version: 1,
      updatedAt: nowMs,
      route: {
        fromId: lebakBulus.id,
        toId: bundaranHi.id,
        legs: [{ type: "ride", lineId: "toString", stopIds: [lebakBulus.id, bundaranHi.id] }],
      },
      session: {},
    },
  ];

  for (const maps of [
    { stationById: plainStationById, lineById: plainLineById },
    { stationById: nullStationById, lineById: nullLineById },
  ]) {
    for (const bad of badSnapshots) {
      assert.equal(
        restoreTrackingSnapshot(JSON.stringify(bad), {
          ...maps,
          nowMs,
          allStations: data.stations,
        }),
        null
      );
    }
  }
});
