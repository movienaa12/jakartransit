// Modul live GPS tracking, quick onboard, transit handoff, dan radar stasiun terdekat.
import {
  haversineMeters,
  snapPointToPolylines,
} from "./geo.js";
import {
  clockOf,
  extractLegPath,
  getDepartureTripStops,
  getDisplayLineStations,
  getLineDirections,
  getLineDisplayName,
  getLineFareInfo,
  getLineRouteLabel,
  getLineVisual,
  getRouteDayDepartures,
  getStationBoard,
  hopMinutes,
  isBusMode,
  isStationOperational,
  LINE_ORDER_RANK,
  MODE_META,
  normalize,
  nowWIB,
  sortLines,
} from "./transitCore.js";

/* ───────── Pemisahan Mode Jadwal (Schedule Filter) & Live GPS Tracking ───────── */

export const SCHEDULE_PERIOD_RANGES = {
  pagi: { id: "pagi", label: "Pagi", startSec: 4 * 3600, endSec: 11 * 3600 },
  siang: { id: "siang", label: "Siang", startSec: 11 * 3600, endSec: 15 * 3600 },
  sore: { id: "sore", label: "Sore", startSec: 15 * 3600, endSec: 19 * 3600 },
  malam: { id: "malam", label: "Malam", startSec: 19 * 3600, endSec: 28 * 3600 },
};

export const GPS_LOW_ACCURACY_METERS = 150;
const GPS_ARRIVAL_RADIUS_METERS = 250;
const GPS_CORRIDOR_MAX_METERS = 3000;
export const GPS_TRANSIT_RADIUS_METERS = 350;
export const GPS_TRANSIT_AUTO_ADVANCE_METERS = 180;
const GPS_TRANSIT_APPROACH_METERS = 1500;
export const GPS_HUB_TRANSIT_RADIUS_METERS = 300;
export const GPS_HUB_DEPART_HYSTERESIS_METERS = 200;
export const GPS_SOFT_SNAP_MAX_METERS = 45;
export const GPS_STATION_PASS_RADIUS_METERS = 200;
const QUICK_ONBOARD_GRACE_WINDOW_SEC = 120;
export const GPS_SPEED_STOP_THRESHOLD_KMH = 4;
export const GPS_SPEED_MAX_KMH = 110;
const GPS_SPEED_WINDOW_SIZE = 4;
const GPS_SPEED_MIN_DT_SEC = 1;
const GPS_SPEED_MAX_DT_SEC = 120;
const GPS_SPEED_ETA_MIN_KMH = 10;
const GPS_SPEED_ETA_BLEND_WEIGHT = 0.35;
const GPS_STALL_SPEED_THRESHOLD_KMH = 5;
export const GPS_STALL_MIN_DURATION_SEC = 50;
export const GPS_STALL_MAX_ACCURACY_METERS = 65;
const GPS_WALK_MAX_SPEED_KMH = 6.5;
const GPS_WALK_OFF_ROUTE_METERS = 55;
const GPS_WALK_HYSTERESIS_SEC = 15;
const QUICK_ONBOARD_HIGH_SPEED_RAIL_KMH = 40;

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

function projectPointOntoSegment(point, a, b, minT = 0, maxT = 1) {
  const cosLat = Math.cos((point.lat * Math.PI) / 180);
  const abx = (b[1] - a[1]) * cosLat;
  const aby = b[0] - a[0];
  const apx = (point.lng - a[1]) * cosLat;
  const apy = point.lat - a[0];
  const lenSq = abx * abx + aby * aby;
  const rawT = lenSq > 0 ? (apx * abx + apy * aby) / lenSq : 0;
  const loT = Math.max(0, Math.min(1, minT));
  const hiT = Math.max(loT, Math.min(1, maxT));
  const t = Math.max(loT, Math.min(hiT, rawT));
  const lat = a[0] + t * (b[0] - a[0]);
  const lng = a[1] + t * (b[1] - a[1]);
  const dx = (point.lng - lng) * cosLat;
  const dy = point.lat - lat;
  return { lat, lng, t, distSq: dx * dx + dy * dy };
}

function resolvePolylineStopWindow(pts, stops, previousStopIndex, nextStopIndex) {
  const lastSeg = pts.length - 2;
  if (!Array.isArray(stops) || stops.length < 2 || lastSeg < 0) {
    return { minSeg: 0, minT: 0, maxSeg: lastSeg, maxT: 1 };
  }
  const prevIdx = Number.isInteger(previousStopIndex)
    ? Math.max(0, Math.min(stops.length - 1, previousStopIndex))
    : Number.isInteger(nextStopIndex)
      ? Math.max(0, Math.min(stops.length - 1, nextStopIndex - 1))
      : 0;
  const nextIdx = Number.isInteger(nextStopIndex)
    ? Math.max(prevIdx, Math.min(stops.length - 1, nextStopIndex))
    : Math.min(stops.length - 1, prevIdx + 1);

  let cursorSeg = 0;
  let cursorT = 0;
  let startProj = { segIdx: 0, t: 0 };
  let endProj = { segIdx: lastSeg, t: 1 };

  for (let s = 0; s <= nextIdx; s++) {
    const st = stops[s];
    if (!st || !Number.isFinite(st.lat) || !Number.isFinite(st.lng)) {
      if (s === prevIdx) startProj = { segIdx: cursorSeg, t: cursorT };
      if (s === nextIdx) endProj = { segIdx: lastSeg, t: 1 };
      continue;
    }
    let bestSeg = cursorSeg;
    let bestT = cursorT;
    let bestDist = Infinity;
    let enteredBasin = false;

    for (let i = cursorSeg; i <= lastSeg; i++) {
      const segMinT = i === cursorSeg ? cursorT : 0;
      const proj = projectPointOntoSegment(st, pts[i], pts[i + 1], segMinT, 1);
      const d = haversineMeters(st, { lat: proj.lat, lng: proj.lng });
      if (d < bestDist) {
        bestDist = d;
        bestSeg = i;
        bestT = proj.t;
        if (d <= 80) enteredBasin = true;
      } else if (enteredBasin && i > bestSeg && d > bestDist + 60) {
        // Kunci ke lintasan pertama yang menyentuh stop agar jalur paralel/putar balik berikutnya tidak mencuri indeks.
        break;
      }
    }

    cursorSeg = bestSeg;
    cursorT = bestT;
    if (s === prevIdx) startProj = { segIdx: bestSeg, t: bestT };
    if (s === nextIdx) endProj = { segIdx: bestSeg, t: bestT };
  }

  if (endProj.segIdx < startProj.segIdx) {
    endProj = { segIdx: startProj.segIdx, t: Math.max(startProj.t, 1) };
  } else if (endProj.segIdx === startProj.segIdx && endProj.t < startProj.t) {
    endProj = { segIdx: startProj.segIdx, t: startProj.t };
  }

  return {
    minSeg: Math.max(0, Math.min(lastSeg, startProj.segIdx)),
    minT: startProj.t,
    maxSeg: Math.max(0, Math.min(lastSeg, endProj.segIdx)),
    maxT: endProj.t,
  };
}

export function splitPolylineAtPoint(pts, point, options = {}) {
  if (!Array.isArray(pts) || pts.length < 2 || !Number.isFinite(point?.lat) || !Number.isFinite(point?.lng)) {
    return {
      passed: [],
      remaining: Array.isArray(pts) ? pts : [],
      headingDeg: null,
      snappedPoint: null,
      distanceMeters: null,
      segmentIndex: null,
    };
  }
  const lastSeg = pts.length - 2;
  let minSeg = 0;
  let minT = 0;
  let maxSeg = lastSeg;
  let maxT = 1;

  const hasStopWindow =
    Array.isArray(options?.stops) &&
    options.stops.length >= 2 &&
    (Number.isInteger(options?.previousStopIndex) || Number.isInteger(options?.nextStopIndex));

  if (hasStopWindow) {
    const win = resolvePolylineStopWindow(
      pts,
      options.stops,
      options.previousStopIndex,
      options.nextStopIndex
    );
    minSeg = win.minSeg;
    minT = win.minT;
    maxSeg = win.maxSeg;
    maxT = win.maxT;
  } else if (Number.isInteger(options?.startSegIndex) || Number.isInteger(options?.endSegIndex)) {
    minSeg = Number.isInteger(options.startSegIndex)
      ? Math.max(0, Math.min(lastSeg, options.startSegIndex))
      : 0;
    maxSeg = Number.isInteger(options.endSegIndex)
      ? Math.max(minSeg, Math.min(lastSeg, options.endSegIndex))
      : lastSeg;
  }

  const cosLat = Math.cos((point.lat * Math.PI) / 180);
  let bestDistSq = Infinity;
  let bestIdx = minSeg;
  let bestLat = pts[minSeg][0];
  let bestLng = pts[minSeg][1];

  for (let i = minSeg; i <= maxSeg; i++) {
    const segMinT = i === minSeg ? minT : 0;
    const segMaxT = i === maxSeg ? maxT : 1;
    const proj = projectPointOntoSegment(point, pts[i], pts[i + 1], segMinT, segMaxT);
    if (proj.distSq < bestDistSq) {
      bestDistSq = proj.distSq;
      bestIdx = i;
      bestLat = proj.lat;
      bestLng = proj.lng;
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
  const distanceMeters = haversineMeters(point, { lat: bestLat, lng: bestLng });

  return {
    passed,
    remaining,
    headingDeg,
    snappedPoint: splitPt,
    distanceMeters,
    segmentIndex: bestIdx,
  };
}

export function resolveTrackingStopWindow(sessionOrRoute, progress = null) {
  const route = sessionOrRoute?.route || sessionOrRoute;
  const legs = Array.isArray(route?.legs) ? route.legs : [];
  if (progress?.currentStop && Number.isInteger(progress.currentStop.legIndex)) {
    const curr = progress.currentStop;
    const next = progress.nextStop;
    const activeLegIdx = Number.isInteger(progress.activeLegIndex)
      ? progress.activeLegIndex
      : curr.legIndex;
    if (
      activeLegIdx !== curr.legIndex &&
      legs[activeLegIdx]?.type === "ride" &&
      Array.isArray(legs[activeLegIdx].stops) &&
      legs[activeLegIdx].stops.length >= 2
    ) {
      return {
        activeLegIndex: activeLegIdx,
        previousStopIndex: 0,
        nextStopIndex: 1,
      };
    }
    if (next && next.legIndex === curr.legIndex && Number.isInteger(next.stopIndex)) {
      return {
        activeLegIndex: curr.legIndex,
        previousStopIndex: Math.max(0, curr.stopIndex ?? 0),
        nextStopIndex: Math.max(curr.stopIndex ?? 0, next.stopIndex),
      };
    }
    if (next && Number.isInteger(next.legIndex) && legs[next.legIndex]?.type === "ride") {
      const nextStopsLen = legs[next.legIndex].stops?.length || 1;
      return {
        activeLegIndex: next.legIndex,
        previousStopIndex: 0,
        nextStopIndex: Math.max(0, Math.min(nextStopsLen - 1, next.stopIndex ?? 1)),
      };
    }
    const currIdx = Math.max(0, curr.stopIndex ?? 0);
    return {
      activeLegIndex: activeLegIdx,
      previousStopIndex: currIdx,
      nextStopIndex: currIdx,
    };
  }
  const firstRideIdx = legs.findIndex((l) => l?.type === "ride" && Array.isArray(l.stops) && l.stops.length >= 2);
  if (firstRideIdx >= 0) {
    return {
      activeLegIndex: firstRideIdx,
      previousStopIndex: 0,
      nextStopIndex: 1,
    };
  }
  return { activeLegIndex: null, previousStopIndex: null, nextStopIndex: null };
}

export function softSnapGpsToRouteSegment(
  point,
  ptsOrRoute,
  {
    activeLegIndex = null,
    stops = null,
    previousStopIndex = null,
    nextStopIndex = null,
    maxDistanceMeters = GPS_SOFT_SNAP_MAX_METERS,
  } = {}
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
      headingDeg: null,
    };
  }

  let pts = null;
  let effectiveStops = stops;
  if (Array.isArray(ptsOrRoute)) {
    pts = ptsOrRoute;
  } else if (ptsOrRoute && Array.isArray(ptsOrRoute.legs)) {
    const rideLeg =
      Number.isInteger(activeLegIndex) && ptsOrRoute.legs[activeLegIndex]?.type === "ride"
        ? ptsOrRoute.legs[activeLegIndex]
        : ptsOrRoute.legs.find((l) => l?.type === "ride" && Array.isArray(l.stops) && l.stops.length >= 2);
    if (rideLeg?.line && Array.isArray(rideLeg.stops) && rideLeg.stops.length >= 2) {
      pts = extractLegPath(rideLeg.line, rideLeg.stops, {
        directionId: rideLeg.directionId ?? null,
        pathIdx: rideLeg.pathIdx ?? null,
      });
      effectiveStops = effectiveStops || rideLeg.stops;
    }
  }

  if (!Array.isArray(pts) || pts.length < 2) {
    return {
      lat: rawLat,
      lng: rawLng,
      snapped: false,
      distanceMeters: null,
      rawLat,
      rawLng,
      headingDeg: null,
    };
  }

  const split = splitPolylineAtPoint(pts, { lat: rawLat, lng: rawLng }, {
    stops: effectiveStops,
    previousStopIndex,
    nextStopIndex,
  });

  if (
    split.snappedPoint &&
    Number.isFinite(split.distanceMeters) &&
    split.distanceMeters <= maxDistanceMeters
  ) {
    return {
      lat: split.snappedPoint[0],
      lng: split.snappedPoint[1],
      snapped: true,
      distanceMeters: Math.round(split.distanceMeters),
      rawLat,
      rawLng,
      headingDeg: split.headingDeg,
    };
  }

  return {
    lat: rawLat,
    lng: rawLng,
    snapped: false,
    distanceMeters: Number.isFinite(split.distanceMeters) ? Math.round(split.distanceMeters) : null,
    rawLat,
    rawLng,
    headingDeg: null,
  };
}

export function isSchedulePeriod(filter) {
  return Boolean(filter && Object.prototype.hasOwnProperty.call(SCHEDULE_PERIOD_RANGES, filter));
}

function parseClockToSec(clockStr) {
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
const OFFICIAL_HUB_CROSS_MODE_MAX_METERS = 550;
const GPS_HUB_CRUISE_SPEED_KMH = 15;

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

function resolveActiveTrainAnchor(session, progress = null) {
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

function estimateSegmentDurationSec(fromStop, toStop, leg = null) {
  if (
    Number.isFinite(fromStop?.relSec) &&
    Number.isFinite(toStop?.relSec) &&
    toStop.relSec > fromStop.relSec
  ) {
    return Math.max(60, Math.round(toStop.relSec - fromStop.relSec));
  }
  const fromSt = fromStop?.station;
  const toSt = toStop?.station;
  const isBus = Boolean(leg?.line && isBusMode(leg.line.mode));
  if (
    fromSt &&
    toSt &&
    Number.isFinite(fromSt.lat) &&
    Number.isFinite(fromSt.lng) &&
    Number.isFinite(toSt.lat) &&
    Number.isFinite(toSt.lng)
  ) {
    const distMeters = haversineMeters(fromSt, toSt);
    if (Number.isFinite(distMeters) && distMeters > 0) {
      const avgMps = isBus ? 5 : 10;
      return Math.max(60, Math.round(distMeters / avgMps) + (isBus ? 25 : 20));
    }
  }
  const legStopsCount = Math.max(1, (leg?.stops?.length || 2) - 1);
  if (Number.isFinite(leg?.minutes) && leg.minutes > 0) {
    return Math.max(60, Math.round((leg.minutes * 60) / legStopsCount));
  }
  return isBus ? 150 : 180;
}

function sumSegmentDurationsSec(session, fromIdx, toIdx, customStops = null) {
  const stops = Array.isArray(customStops) ? customStops : session?.stops || [];
  const start = Math.max(0, fromIdx);
  const end = Math.min(stops.length - 1, toIdx);
  if (end <= start) return 0;
  let total = 0;
  for (let i = start; i < end; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    const legA = Number.isInteger(a?.legIndex) ? session?.route?.legs?.[a.legIndex] : null;
    if (
      Number.isInteger(a?.legIndex) &&
      Number.isInteger(b?.legIndex) &&
      a.legIndex !== b.legIndex
    ) {
      if (Number.isFinite(a?.relSec) && Number.isFinite(b?.relSec) && b.relSec > a.relSec) {
        total += Math.max(60, Math.round(b.relSec - a.relSec));
      } else {
        const walkLeg = (session?.route?.legs || []).find(
          (l, idx) => l.type === "walk" && idx > a.legIndex && idx < b.legIndex
        );
        total += Math.max(60, Math.round((walkLeg?.minutes || 3) * 60));
      }
    } else {
      total += estimateSegmentDurationSec(a, b, legA);
    }
  }
  return Math.max(0, Math.round(total));
}

export function estimateTrackingStopEtaSec(session, progress, targetStopIndex, corridorStops = null) {
  if (!session || !Array.isArray(session.stops) || session.stops.length === 0) return null;
  if (!Number.isInteger(targetStopIndex) || targetStopIndex < 0) return null;

  const stops = session.stops;
  const passedIdx = Math.min(stops.length - 1, Math.max(0, progress?.passedStopIndex ?? 0));
  if (targetStopIndex <= passedIdx) return null;

  const baseNextEtaSec = Number.isFinite(progress?.nextStopEtaSec)
    ? progress.nextStopEtaSec
    : Number.isFinite(stops[passedIdx + 1]?.relSec)
      ? stops[passedIdx + 1].relSec
      : null;
  if (!Number.isFinite(baseNextEtaSec)) return null;

  if (targetStopIndex === passedIdx + 1) return baseNextEtaSec;
  if (targetStopIndex < stops.length) {
    return baseNextEtaSec + sumSegmentDurationsSec(session, passedIdx + 1, targetStopIndex);
  }

  if (Array.isArray(corridorStops) && targetStopIndex < corridorStops.length) {
    const leg = session.route?.legs?.find((l) => l.type === "ride") || null;
    const normalizedCorridor = corridorStops.map((s, idx) => ({
      station: s.station,
      relSec: Number.isFinite(s.relSec)
        ? s.relSec
        : Number.isFinite(s.sec)
          ? resolveRelativeTripSec(s.sec, session.departureSec)
          : stops[idx]?.relSec ?? null,
      legIndex: 0,
    }));
    let total = baseNextEtaSec;
    for (let i = passedIdx + 1; i < targetStopIndex; i++) {
      total += estimateSegmentDurationSec(normalizedCorridor[i], normalizedCorridor[i + 1], leg);
    }
    return total;
  }
  return null;
}

export function getActiveLegBranchOptions(
  session,
  progress = null,
  { stationById = {}, lineById = {}, now = nowWIB() } = {}
) {
  const anchor = resolveActiveTrainAnchor(session, progress);
  if (!anchor || !anchor.anchorStation || !anchor.leg?.line) return [];

  const { anchorStation, legIndex, leg, legStopOffset, remainingLegStops } = anchor;
  const targetLineId = leg.line.id;
  if (isBusMode(leg.line.mode)) return [];

  const nextStopId = remainingLegStops[1]?.id || null;
  const legEndId = remainingLegStops[remainingLegStops.length - 1]?.id || null;
  const remainingIdSet = new Set(remainingLegStops.slice(1).map((s) => s.id));
  const nowSec = Number.isFinite(now?.sec) ? now.sec : nowWIB().sec;
  const nowOpSec = toOpSec(nowSec);
  const activeDestNorm = normalize(leg.trainDest || remainingLegStops[remainingLegStops.length - 1]?.name || "");
  const activeViaNorm = normalize(session.route?.viaLabel || "");

  const board = getStationBoard(anchorStation, lineById, now);
  const groups = (board?.allItems || board?.items || []).filter((g) => g.lineId === targetLineId);

  const byBranch = new Map();
  for (const g of groups) {
    const rows = g.allRows?.length ? g.allRows : g.rows || [];
    const sortedRows = rows
      .filter((r) => r && Number.isFinite(r.depSec))
      .sort((a, b) => Math.abs(toOpSec(a.depSec) - nowOpSec) - Math.abs(toOpSec(b.depSec) - nowOpSec));
    const repRow = sortedRows[0];
    if (!repRow) continue;

    const trip = getDepartureTripStops(anchorStation, repRow, g, { stationById, lineById });
    const tripStops = trip?.stops || [];
    if (tripStops.length < 2) continue;

    const sharesForwardStop = tripStops.some((s, i) => i > 0 && remainingIdSet.has(s.station?.id));
    const reachesNext = nextStopId ? tripStops.some((s, i) => i > 0 && s.station?.id === nextStopId) : false;
    const reachesEnd = legEndId ? tripStops.some((s, i) => i > 0 && s.station?.id === legEndId) : false;
    if (!sharesForwardStop && !reachesNext && !reachesEnd) continue;

    const destName =
      repRow.dest ||
      g.dest ||
      tripStops[tripStops.length - 1]?.station?.name ||
      "";
    if (!destName) continue;
    const rawVia = repRow.via || g.via || g.viaLabel || "";
    const viaLabel = rawVia && !/^langsung$/i.test(rawVia.trim()) ? rawVia.trim() : "";
    const branchKey = `${normalize(destName)}|${normalize(viaLabel)}`;
    const distFromNow = Math.abs(toOpSec(repRow.depSec) - nowOpSec);
    const existing = byBranch.get(branchKey);
    if (existing && existing.distFromNow <= distFromNow) continue;

    const terminusStop = tripStops[tripStops.length - 1]?.station || null;
    const isShortTurn = Boolean(legEndId && !reachesEnd && reachesNext);
    const isActive =
      normalize(destName) === activeDestNorm &&
      (!viaLabel || !activeViaNorm || activeViaNorm.includes(normalize(viaLabel)));

    byBranch.set(branchKey, {
      id: `${targetLineId}|${branchKey}`,
      lineId: targetLineId,
      line: leg.line,
      legIndex,
      legStopOffset,
      dest: destName,
      via: viaLabel || null,
      terminusStopId: terminusStop?.id || null,
      terminusStopName: terminusStop?.name || destName,
      isShortTurn,
      isActive,
      distFromNow,
      tripStops,
      platform: repRow.platform || g.platform || leg.platform || null,
      trainId: repRow.tid || null,
      departSec: repRow.depSec,
    });
  }

  const options = Array.from(byBranch.values());
  if (options.length < 2) return [];
  options.sort((a, b) => Number(b.isActive) - Number(a.isActive) || b.tripStops.length - a.tripStops.length || a.dest.localeCompare(b.dest, "id"));
  return options;
}

export function applyTrackingBranchOption(
  session,
  progress = null,
  branchOption,
  { gpsFix = null, nowSec = null, allStations = null } = {}
) {
  if (!session || !branchOption || !Array.isArray(branchOption.tripStops) || branchOption.tripStops.length < 2) {
    return { session, progress };
  }
  const anchor = resolveActiveTrainAnchor(session, progress);
  if (!anchor) return { session, progress };

  const { legIndex, leg, legStopOffset } = anchor;
  const effectiveNowSec = Number.isFinite(nowSec) ? nowSec : nowWIB().sec;
  const prefixStops = (leg.stops || []).slice(0, legStopOffset);
  const prefixTimes = (leg.stopTimes || []).slice(0, legStopOffset);

  const destId = leg.stops?.[leg.stops.length - 1]?.id || session.route?.to?.id || null;
  const branchTripStops = branchOption.tripStops;
  const destIdxInBranch = destId
    ? branchTripStops.findIndex((s, i) => i > 0 && s.station?.id === destId)
    : -1;

  const anchorSec = Number.isFinite(branchTripStops[0]?.sec) ? branchTripStops[0].sec : effectiveNowSec;
  const shiftSec = effectiveNowSec - anchorSec;
  const branchEntries = branchTripStops.map((s, idx) => {
    const rawSec = Number.isFinite(s.sec) ? s.sec + shiftSec : effectiveNowSec + idx * 180;
    const normSec = ((Math.round(rawSec) % 86400) + 86400) % 86400;
    return {
      station: s.station,
      sec: normSec,
      time: safeClockOf(normSec),
      exact: Boolean(s.exact),
    };
  });

  const fullCorridor = [
    ...prefixStops.map((st, idx) => ({
      station: st,
      sec: prefixTimes[idx]?.sec ?? session.stops?.[idx]?.relSec ?? null,
      time: prefixTimes[idx]?.time ?? session.stops?.[idx]?.time ?? null,
      exact: Boolean(prefixTimes[idx]?.exact),
    })),
    ...branchEntries,
  ];

  const slicedBranch =
    destIdxInBranch > 0 ? branchEntries.slice(0, destIdxInBranch + 1) : branchEntries;
  const nextLegStops = [...prefixStops, ...slicedBranch.map((e) => e.station)];
  const nextLegStopTimes = [
    ...prefixTimes.map((t, idx) => ({
      sec: t?.sec ?? session.stops?.[idx]?.relSec ?? null,
      time: t?.time ?? session.stops?.[idx]?.time ?? null,
      exact: Boolean(t?.exact),
    })),
    ...slicedBranch.map((e) => ({ sec: e.sec, time: e.time, exact: e.exact })),
  ];

  const legDepSec = Number.isFinite(nextLegStopTimes[0]?.sec) ? nextLegStopTimes[0].sec : leg.departSec;
  const legArrSec = Number.isFinite(nextLegStopTimes[nextLegStopTimes.length - 1]?.sec)
    ? nextLegStopTimes[nextLegStopTimes.length - 1].sec
    : leg.arriveSec;
  const legMinutes = Math.max(
    1,
    Math.round((resolveRelativeTripSec(legArrSec, legDepSec) - legDepSec) / 60)
  );

  const isSingleRide = (session.route?.legs || []).filter((l) => l.type === "ride").length === 1;
  const updatedLegs = (session.route?.legs || []).map((item, idx) => {
    if (idx !== legIndex) return item;
    return {
      ...item,
      trainDest: branchOption.dest,
      platform: branchOption.platform || item.platform,
      stops: nextLegStops,
      stopTimes: nextLegStopTimes,
      arriveSec: legArrSec,
      arriveTime: safeClockOf(legArrSec),
      minutes: legMinutes,
    };
  });

  const nextRoute = {
    ...session.route,
    viaLabel: branchOption.via || session.route.viaLabel,
    to: isSingleRide ? nextLegStops[nextLegStops.length - 1] : session.route.to,
    arriveSec: isSingleRide ? legArrSec : session.route.arriveSec,
    arriveTime: isSingleRide ? safeClockOf(legArrSec) : session.route.arriveTime,
    totalMinutes: isSingleRide ? legMinutes : session.route.totalMinutes,
    totalStops: isSingleRide ? Math.max(0, nextLegStops.length - 1) : session.route.totalStops,
    legs: updatedLegs,
  };

  const shortTurnWarning = branchOption.isShortTurn
    ? `Kereta ini berakhir di ${branchOption.terminusStopName}. Transit untuk lanjut ke ${session.route?.to?.name || "tujuan"}.`
    : null;
  const shortTurnStopId = branchOption.isShortTurn ? branchOption.terminusStopId : null;

  const nextSession = createTrackingSession(nextRoute, {
    startedAt: session.startedAt,
    isFollowingMap: session.isFollowingMap,
    isQuickOnboard: session.isQuickOnboard,
    confirmedTransfers: session.confirmedTransfers,
    lockedTripIdOverride: session.lockedTripId,
    initialTrainId: session.initialTrainId,
    originalLegBaselines: session.originalLegBaselines,
    activeTrainIdOverride: session.trainId,
    trainAdjustment: null,
    boardingStop: session.boardingStop,
    shortTurnWarning,
    shortTurnStopId,
    corridorStops: isSingleRide ? fullCorridor : session.corridorStops,
  });

  const nextProgress = evaluateTrackingProgress(
    nextSession,
    gpsFix,
    progress
      ? {
          ...progress,
          passedStopIndex: Math.min(progress.passedStopIndex ?? 0, (nextSession?.stops?.length || 1) - 1),
          stallStartRelSec: null,
          stalledDurationSec: 0,
          stalledMinutes: 0,
          isStalled: false,
          stallStatusLabel: null,
          walkTransferStartRelSec: null,
          walkTransferDurationSec: 0,
          isTransferWalkReady: false,
        }
      : null,
    effectiveNowSec,
    { allStations }
  );

  return { session: nextSession, progress: nextProgress };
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

  const prevPassedStopIndex = Math.min(lastIdx, Math.max(0, previousProgress?.passedStopIndex ?? 0));
  let passedStopIndex = prevPassedStopIndex;
  let pendingStopAdvanceIdx = previousProgress?.pendingStopAdvanceIdx ?? null;
  let arrivedStopIdx = Number.isInteger(previousProgress?.arrivedStopIdx)
    ? previousProgress.arrivedStopIdx
    : null;
  let arrivedStopMinDist = Number.isFinite(previousProgress?.arrivedStopMinDist)
    ? previousProgress.arrivedStopMinDist
    : null;
  let isArrived = Boolean(previousProgress?.isArrived);
  let shouldAutoStop = false;
  let nearestStopIndex = Number.isInteger(previousProgress?.nearestStopIndex)
    ? previousProgress.nearestStopIndex
    : null;
  let distanceToNearestMeters = previousProgress?.distanceToNearestMeters ?? null;
  let distanceToDestinationMeters = previousProgress?.distanceToDestinationMeters ?? null;
  let coords = previousProgress?.coords ?? null;
  let signalStatus = isLowSignal ? "low" : "good";
  let speedKmh = Number.isFinite(previousProgress?.speedKmh) ? previousProgress.speedKmh : null;
  let instantSpeedKmh = null;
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
  let activeSegT = null;
  let stallStartRelSec = Number.isFinite(previousProgress?.stallStartRelSec)
    ? previousProgress.stallStartRelSec
    : null;
  let stalledDurationSec = 0;
  let stalledMinutes = 0;
  let isStalled = false;
  let stallStatusLabel = null;
  let walkTransferStartRelSec = Number.isFinite(previousProgress?.walkTransferStartRelSec)
    ? previousProgress.walkTransferStartRelSec
    : null;
  let walkTransferDurationSec = Number.isFinite(previousProgress?.walkTransferDurationSec)
    ? previousProgress.walkTransferDurationSec
    : 0;
  let isTransferWalkReady = Boolean(previousProgress?.isTransferWalkReady);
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
  const prevActiveLegIndex = Number.isInteger(previousProgress?.activeLegIndex)
    ? previousProgress.activeLegIndex
    : null;
  let activeLegIndex = prevActiveLegIndex !== null
    ? prevActiveLegIndex
    : stops[passedStopIndex]?.legIndex ?? 0;
  let transitHandoff = null;
  let quickHubTransit = null;
  let distToOrigin = Infinity;

  if (!isLowSignal) {
    const rawCoords = { lat: gpsFix.lat, lng: gpsFix.lng };
    const preStopLeg = session.route?.legs?.[stops[passedStopIndex]?.legIndex];
    const preStrictSequential = Boolean(preStopLeg?.line && isBusMode(preStopLeg.line.mode));
    const snappedPos = preStrictSequential
      ? softSnapGpsToRouteSegment(
          rawCoords,
          session.route,
          resolveTrackingStopWindow(session, previousProgress)
        )
      : session.polylines?.length > 0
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
    instantSpeedKmh =
      !speedResult.isOutlier && Number.isFinite(speedResult.rawSpeedKmh)
        ? speedResult.rawSpeedKmh
        : null;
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
    const isInCorridor = Boolean(snappedPos.snapped) || bestDist <= GPS_CORRIDOR_MAX_METERS;

    const distToDest =
      destStation && Number.isFinite(destStation.lat) && Number.isFinite(destStation.lng)
        ? haversineMeters(coords, destStation)
        : Infinity;
    distToOrigin =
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
    } else if (isInCorridor) {
      // Maju indeks stasiun secara berurutan setelah snap-to-line dengan debounce di tepi segmen
      // agar noise GPS tidak memicu bolak-balik maupun melompati stasiun antara.
      let resolvedPassedIdx = prevPassedStopIndex;
      const currentLegIdx = stops[resolvedPassedIdx]?.legIndex ?? activeLegIndex ?? 0;
      let activeLegNearestIdx = resolvedPassedIdx;
      let activeLegNearestDist = Infinity;
      for (let k = 0; k <= lastIdx; k++) {
        if ((stops[k]?.legIndex ?? 0) !== currentLegIdx) continue;
        const kSt = stops[k]?.station;
        if (!kSt || !Number.isFinite(kSt.lat) || !Number.isFinite(kSt.lng)) continue;
        const kd = haversineMeters(coords, kSt);
        if (kd < activeLegNearestDist) {
          activeLegNearestDist = kd;
          activeLegNearestIdx = k;
        }
      }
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
        // Saat rel benar-benar berhenti di ujung peron stasiun terdekat di depan (<= 200 m),
        // naikkan indeks secara monoton agar penumpang gerbong ujung tidak tertinggal 1 stasiun.
        const reachedWhileStopped =
          isStopped &&
          i === activeLegNearestIdx &&
          (stops[i]?.legIndex ?? 0) === currentLegIdx &&
          distToStop <= GPS_STATION_PASS_RADIUS_METERS;
        const reachedStop = distToStop <= adaptivePassRadius || reachedWhileStopped;

        let passedTowardNext = false;
        let passedRawT = -1;
        if (
          !reachedStop &&
          !(pendingTransfer && i >= pendingTransfer.stopIndex) &&
          nextSt &&
          Number.isFinite(nextSt.lat) &&
          Number.isFinite(nextSt.lng)
        ) {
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
      passedStopIndex = Math.max(prevPassedStopIndex, resolvedPassedIdx);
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
      const isSameStationTransfer = Boolean(
        boardSt && alightSt && boardSt.id === alightSt.id
      );
      const fromRideLeg = session.route?.legs?.[pendingTransfer.fromLegIndex] || null;
      const isSameLineContinuation = Boolean(
        isSameStationTransfer &&
          fromRideLeg?.line?.id &&
          pendingTransfer.nextLeg?.line?.id &&
          fromRideLeg.line.id === pendingTransfer.nextLeg.line.id
      );

      let isMovingAlongNextLegPoly = false;
      if (
        boardSt &&
        nextFirst &&
        pendingTransfer.nextLeg?.line &&
        Array.isArray(pendingTransfer.nextLeg.stops) &&
        pendingTransfer.nextLeg.stops.length >= 2
      ) {
        const nextLegPoly = extractLegPath(
          pendingTransfer.nextLeg.line,
          pendingTransfer.nextLeg.stops,
          {
            directionId: pendingTransfer.nextLeg.directionId ?? null,
            pathIdx: pendingTransfer.nextLeg.pathIdx ?? null,
          }
        );
        if (nextLegPoly.length >= 2) {
          const splitNext = splitPolylineAtPoint(nextLegPoly, coords);
          if (
            splitNext.snappedPoint &&
            Number.isFinite(splitNext.distanceMeters) &&
            splitNext.distanceMeters <= 150
          ) {
            const distFromBoardAlongPoly = haversineMeters(boardSt, {
              lat: splitNext.snappedPoint[0],
              lng: splitNext.snappedPoint[1],
            });
            const segLenFirst = haversineMeters(boardSt, nextFirst);
            const distToNextFirst = haversineMeters(coords, nextFirst);
            const distToPrevIncoming =
              prevIncoming && Number.isFinite(prevIncoming.lat) && Number.isFinite(prevIncoming.lng)
                ? haversineMeters(coords, prevIncoming)
                : Infinity;
            const closerToNextThanIncoming =
              !Number.isFinite(distToPrevIncoming) ||
              distToNextFirst + 80 < distToPrevIncoming ||
              bestIdx > pendingTransfer.stopIndex;
            // Jangan picu auto-confirm di koridor rel paralel/wye sebelum penumpang benar-benar tiba di stasiun transit
            const reachedTransferBefore =
              prevPassedStopIndex >= (pendingTransfer.alightStopIndex ?? pendingTransfer.stopIndex);
            let stillOnIncomingPoly = false;
            if (
              !reachedTransferBefore &&
              fromRideLeg?.line &&
              Array.isArray(fromRideLeg.stops) &&
              fromRideLeg.stops.length >= 2
            ) {
              const fromLegPoly = extractLegPath(fromRideLeg.line, fromRideLeg.stops, {
                directionId: fromRideLeg.directionId ?? null,
                pathIdx: fromRideLeg.pathIdx ?? null,
              });
              if (fromLegPoly.length >= 2) {
                const splitFrom = splitPolylineAtPoint(fromLegPoly, coords);
                stillOnIncomingPoly =
                  Number.isFinite(splitFrom.distanceMeters) && splitFrom.distanceMeters <= 150;
              }
            }
            if (
              !stillOnIncomingPoly &&
              distFromBoardAlongPoly >= 150 &&
              (distToNextFirst < segLenFirst || bestIdx > pendingTransfer.stopIndex) &&
              closerToNextThanIncoming
            ) {
              isMovingAlongNextLegPoly = true;
            }
          }
        }
      }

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
        bestDist <= GPS_STATION_PASS_RADIUS_METERS;
      const movedBeyondTransitOnNextLeg =
        (isMovingAlongNextLegPoly && distToBoard > GPS_TRANSIT_RADIUS_METERS) ||
        isMovingTowardNextLeg ||
        jumpedOntoNextLeg;

      // Auto-advance activeLegIndex ketika GPS masuk radius <= 180 m dari titik transit
      // atau sudah bergerak maju di sepanjang geometri leg berikutnya.
      const enteredAutoAdvanceBoard =
        distToBoard <= GPS_TRANSIT_AUTO_ADVANCE_METERS ||
        (isSameStationTransfer && distToTransit <= GPS_TRANSIT_AUTO_ADVANCE_METERS);
      if (enteredAutoAdvanceBoard || isMovingAlongNextLegPoly || movedBeyondTransitOnNextLeg) {
        activeLegIndex = Math.max(activeLegIndex, pendingTransfer.toLegIndex);
      }

      if (movedBeyondTransitOnNextLeg || (isSameLineContinuation && isMovingAlongNextLegPoly)) {
        // GPS valid sudah menjauhi stasiun transit menuju leg lanjutan -> auto-confirm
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
      } else if (distToTransit <= GPS_TRANSIT_RADIUS_METERS && prevPassedStopIndex <= pendingTransfer.stopIndex) {
        // Tahan status pada fase tunggu transit selama masih di area stasiun/peron (<= 350m).
        // Untuk transfer lintas bangunan (walk), tahan di alightStopIndex sampai mendekati boardStation.
        const targetTransitIdx =
          !isSameStationTransfer && distToAlight < distToBoard && distToBoard > GPS_TRANSIT_AUTO_ADVANCE_METERS
            ? pendingTransfer.alightStopIndex
            : pendingTransfer.stopIndex;
        passedStopIndex = Math.min(
          pendingTransfer.stopIndex,
          Math.max(passedStopIndex, targetTransitIdx)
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
      } else if (prevPassedStopIndex <= pendingTransfer.stopIndex) {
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

    // Kalibrasi selisih waktu aktual (delayOffsetMinutes) dan proyeksi progres segmen (clampedT)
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
          activeSegT = 0;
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
    if (!isArrived && passedStopIndex < lastIdx) {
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
        Number.isFinite(toSt.lng)
      ) {
        const distFromPassed = haversineMeters(coords, fromSt);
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
            if (crossTrack <= maxCrossTrack) {
              if (activeSegT === null) {
                activeSegT = distFromPassed <= GPS_STATION_PASS_RADIUS_METERS ? 0 : clampedT;
              }
              const canCalibrateSegment =
                !calibratedAtStation &&
                Number.isFinite(activeFrom.relSec) &&
                Number.isFinite(activeTo.relSec) &&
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
          } else if (activeSegT === null && distFromPassed <= GPS_STATION_PASS_RADIUS_METERS) {
            activeSegT = 0;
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
          routeHubCandidates.push({
            station: currRouteSt,
            dist: dCurr,
            isCurrentStop: true,
            stopIndex: passedStopIndex,
          });
        }
      }
      if (nextRouteSt && isStationOperational(nextRouteSt) && Number.isFinite(nextRouteSt.lat) && Number.isFinite(nextRouteSt.lng)) {
        const dNext = haversineMeters(coords, nextRouteSt);
        if (dNext <= GPS_HUB_TRANSIT_RADIUS_METERS) {
          routeHubCandidates.push({
            station: nextRouteSt,
            dist: dNext,
            isCurrentStop: false,
            stopIndex: passedStopIndex + 1,
          });
        }
      }

      routeHubCandidates.sort((a, b) => a.dist - b.dist);
      for (const cand of routeHubCandidates) {
        const st = cand.station;
        if (currentIsBus) {
          const nearRail = findNearestRailForBusStop(st, 600);
          if (!nearRail) continue;
          const walkMinutes = Math.max(2, Math.ceil(nearRail.meters / 75) + 2);
          const hasArrivedAtAlightStop =
            (cand.isCurrentStop && passedStopIndex > 0) ||
            (!cand.isCurrentStop && cand.dist <= GPS_SEQUENTIAL_ARRIVE_RADIUS_METERS && isStopped);
          quickHubTransit = {
            station: nearRail.station,
            stationId: nearRail.station.id,
            stationName: nearRail.station.name,
            distanceMeters: Math.round(cand.dist),
            partnerStations: [],
            isBusToRail: true,
            walkMeters: nearRail.meters,
            walkMinutes,
            alightStopId: st.id,
            alightStopName: st.name,
            alightStopIndex: cand.stopIndex,
            hasArrivedAtAlightStop,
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

  const rawCurrentStop = stops[passedStopIndex];
  const stopLegIdx = Number.isInteger(rawCurrentStop?.legIndex) ? rawCurrentStop.legIndex : 0;
  activeLegIndex = Math.max(activeLegIndex, stopLegIdx);
  const currentStop =
    rawCurrentStop && activeLegIndex !== stopLegIdx
      ? { ...rawCurrentStop, legIndex: activeLegIndex, stopIndex: 0 }
      : rawCurrentStop;
  const nextStop = passedStopIndex < lastIdx ? stops[passedStopIndex + 1] : null;
  const remainingStops = Math.max(0, lastIdx - passedStopIndex);

  // Kunci nearestStopIndex dan distanceToNearestMeters pada jendela leg aktif (0..lastIdx)
  if (!isLowSignal && coords) {
    let legBestIdx = null;
    let legBestDist = Infinity;
    for (let i = 0; i <= lastIdx; i++) {
      if ((stops[i]?.legIndex ?? 0) !== activeLegIndex) continue;
      const st = stops[i]?.station;
      if (!st || !Number.isFinite(st.lat) || !Number.isFinite(st.lng)) continue;
      const d = haversineMeters(coords, st);
      if (d < legBestDist) {
        legBestDist = d;
        legBestIdx = i;
      }
    }
    if (legBestIdx !== null && Number.isFinite(legBestDist)) {
      nearestStopIndex = legBestIdx;
      distanceToNearestMeters = Math.round(legBestDist);
    }
  } else if (
    nearestStopIndex !== null &&
    (nearestStopIndex < 0 ||
      nearestStopIndex > lastIdx ||
      (stops[nearestStopIndex]?.legIndex ?? 0) !== activeLegIndex)
  ) {
    nearestStopIndex = null;
  }

  // Deteksi status "Tertahan" di luar radius pemberhentian (< 5 km/j selama >= 50 dtk, GPS layak).
  // Reset bersih saat berganti activeLegIndex, tiba, pindah pemberhentian, atau GPS lemah/noisy.
  const activeLegObj = session.route?.legs?.[activeLegIndex] || session.route?.legs?.[stopLegIdx] || null;
  const activeIsBus = Boolean(activeLegObj?.line && isBusMode(activeLegObj.line.mode));
  const stopCheckRadius = activeIsBus
    ? GPS_SEQUENTIAL_ARRIVE_RADIUS_METERS
    : GPS_STATION_PASS_RADIUS_METERS;
  const legChanged = prevActiveLegIndex !== null && activeLegIndex !== prevActiveLegIndex;
  const stopAdvanced = passedStopIndex > prevPassedStopIndex;
  const hasReliableStallGps = !isLowSignal && (accuracy === null || accuracy <= GPS_STALL_MAX_ACCURACY_METERS);
  const isOutsideStopRadius = Number.isFinite(distanceToNearestMeters)
    ? distanceToNearestMeters > stopCheckRadius
    : false;
  const isSlowForStall = Number.isFinite(speedKmh)
    ? speedKmh < GPS_STALL_SPEED_THRESHOLD_KMH
    : isStopped;
  const isMidSegmentForStall =
    passedStopIndex > 0 ||
    (activeSegT !== null && activeSegT >= 0.05) ||
    (Number.isFinite(distToOrigin) && distToOrigin > stopCheckRadius);

  if (
    isArrived ||
    legChanged ||
    stopAdvanced ||
    !hasReliableStallGps ||
    !isOutsideStopRadius ||
    !isSlowForStall ||
    !isMidSegmentForStall ||
    (relNowSec < session.departureSec && passedStopIndex === 0)
  ) {
    stallStartRelSec = null;
    stalledDurationSec = 0;
    stalledMinutes = 0;
    isStalled = false;
    stallStatusLabel = null;
  } else {
    if (!Number.isFinite(stallStartRelSec)) {
      stallStartRelSec = relNowSec;
    }
    stalledDurationSec = Math.max(0, Math.round(relNowSec - stallStartRelSec));
    isStalled = stalledDurationSec >= GPS_STALL_MIN_DURATION_SEC;
    stalledMinutes = isStalled ? Math.max(1, Math.round(stalledDurationSec / 60)) : 0;
    stallStatusLabel = isStalled ? `Tertahan · +${stalledMinutes} mnt` : null;
  }

  // Hysteresis transisi "Jalan kaki" transit: baru aktif bila di area transit DAN kecepatan < 6,5 km/j
  // atau menjauh keluar jalur aktif (> 55 m) selama >= 15 detik; abaikan saat sinyal GPS buruk.
  const inCrossBuildingTransfer = Boolean(
    pendingTransfer &&
      transitHandoff?.phase === "at_station" &&
      pendingTransfer.alightStation &&
      pendingTransfer.boardStation &&
      pendingTransfer.alightStation.id !== pendingTransfer.boardStation.id &&
      passedStopIndex >= pendingTransfer.alightStopIndex &&
      passedStopIndex <= pendingTransfer.stopIndex
  );
  const inBusToRailTransfer = Boolean(
    quickHubTransit?.isBusToRail && quickHubTransit?.hasArrivedAtAlightStop
  );
  const inWalkCandidateZone = !isArrived && (inCrossBuildingTransfer || inBusToRailTransfer);

  if (!inWalkCandidateZone) {
    walkTransferStartRelSec = null;
    walkTransferDurationSec = 0;
    isTransferWalkReady = false;
  } else if (!isLowSignal && coords) {
    const walkCheckSpeedKmh = Number.isFinite(instantSpeedKmh) ? instantSpeedKmh : speedKmh;
    const isWalkingSpeed = Number.isFinite(walkCheckSpeedKmh)
      ? walkCheckSpeedKmh < GPS_WALK_MAX_SPEED_KMH
      : isStopped;
    let isOffActiveRoute = false;
    if (
      activeLegObj?.type === "ride" &&
      activeLegObj.line &&
      Array.isArray(activeLegObj.stops) &&
      activeLegObj.stops.length >= 2
    ) {
      const legPts = extractLegPath(activeLegObj.line, activeLegObj.stops, {
        directionId: activeLegObj.directionId ?? null,
        pathIdx: activeLegObj.pathIdx ?? null,
      });
      if (legPts.length >= 2) {
        const splitLeg = splitPolylineAtPoint(legPts, coords);
        if (Number.isFinite(splitLeg.distanceMeters)) {
          isOffActiveRoute = splitLeg.distanceMeters > GPS_WALK_OFF_ROUTE_METERS;
        }
      }
    }
    if (isWalkingSpeed || isOffActiveRoute) {
      if (!Number.isFinite(walkTransferStartRelSec)) {
        walkTransferStartRelSec = relNowSec;
      }
      walkTransferDurationSec = Math.max(0, Math.round(relNowSec - walkTransferStartRelSec));
      isTransferWalkReady = walkTransferDurationSec >= GPS_WALK_HYSTERESIS_SEC;
    } else {
      walkTransferStartRelSec = null;
      walkTransferDurationSec = 0;
      isTransferWalkReady = false;
    }
  }

  const destRelSec = Number.isFinite(session.arriveSec)
    ? session.arriveSec
    : relNowSec + sumSegmentDurationsSec(session, passedStopIndex, lastIdx);
  const delayOffsetSec = delayOffsetMinutes * 60;
  const inGraceWindow =
    Boolean(session.isQuickOnboard) &&
    passedStopIndex === 0 &&
    elapsedTrackingSec <= QUICK_ONBOARD_GRACE_WINDOW_SEC;

  let etaSec;
  let remainingMinutes;
  let nextStopEtaSec = null;
  let nextStopRemainingMinutes = null;

  const isWaitingAtAdjustedAnchor =
    Number.isFinite(session.trainAdjustment?.anchorStopIndex) &&
    passedStopIndex === session.trainAdjustment.anchorStopIndex &&
    Number.isFinite(stops[passedStopIndex]?.relSec) &&
    relNowSec < stops[passedStopIndex].relSec;

  if (isArrived) {
    etaSec = relNowSec;
    remainingMinutes = 0;
  } else if (
    !isLowSignal &&
    !isWaitingAtAdjustedAnchor &&
    nextStop &&
    (relNowSec >= session.departureSec || passedStopIndex > 0) &&
    (passedStopIndex > 0 ||
      !inGraceWindow ||
      isStalled ||
      hasDelayCalibration ||
      !Number.isFinite(nextStop.relSec) ||
      relNowSec > nextStop.relSec)
  ) {
    // ETA relatif dari posisi GPS (clampedT) + durasi antar-pemberhentian (Delta-t GAPEKA atau fallback kecepatan/jarak).
    // Saat tertahan, relNowSec terus maju sehingga ETA bergeser tiap menit tanpa terjebak di "1 mnt".
    const activeSegDurSec = estimateSegmentDurationSec(stops[passedStopIndex], nextStop, activeLegObj);
    let remainingActiveSegSec;
    if (activeSegT !== null) {
      remainingActiveSegSec = Math.max(60, Math.round(activeSegDurSec * (1 - activeSegT)));
    } else if (
      Number.isFinite(nextStop.relSec) &&
      relNowSec <= nextStop.relSec &&
      !hasDelayCalibration &&
      !isStalled
    ) {
      remainingActiveSegSec = Math.max(60, Math.round(nextStop.relSec - relNowSec));
    } else {
      remainingActiveSegSec = activeSegDurSec;
    }
    nextStopEtaSec = relNowSec + remainingActiveSegSec;
    nextStopRemainingMinutes = Math.max(1, Math.round(remainingActiveSegSec / 60));
    const downstreamDurSec = sumSegmentDurationsSec(session, passedStopIndex + 1, lastIdx);
    etaSec = nextStopEtaSec + downstreamDurSec;
    remainingMinutes = Math.max(1, Math.round((etaSec - relNowSec) / 60));
  } else if (hasDelayCalibration) {
    if (nextStop && Number.isFinite(nextStop.relSec)) {
      nextStopEtaSec = Math.max(relNowSec + 60, nextStop.relSec + delayOffsetSec);
      nextStopRemainingMinutes = Math.max(1, Math.round((nextStopEtaSec - relNowSec) / 60));
    } else if (nextStop) {
      const segDur = estimateSegmentDurationSec(stops[passedStopIndex], nextStop, activeLegObj);
      nextStopEtaSec = relNowSec + segDur;
      nextStopRemainingMinutes = Math.max(1, Math.round(segDur / 60));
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
    } else if (nextStop) {
      const segDur = estimateSegmentDurationSec(stops[passedStopIndex], nextStop, activeLegObj);
      nextStopEtaSec = session.departureSec + segDur;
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
      const activeSegDurSec = estimateSegmentDurationSec(stops[passedStopIndex], nextStop, activeLegObj);
      nextStopEtaSec = relNowSec + Math.max(60, Math.round(activeSegDurSec * 0.5));
      nextStopRemainingMinutes = Math.max(1, Math.round((nextStopEtaSec - relNowSec) / 60));
      const downstreamDurSec = sumSegmentDurationsSec(session, passedStopIndex + 1, lastIdx);
      etaSec = nextStopEtaSec + downstreamDurSec;
      remainingMinutes = Math.max(1, Math.round((etaSec - relNowSec) / 60));
    }
  } else {
    const fallbackTotal = sumSegmentDurationsSec(session, passedStopIndex, lastIdx);
    etaSec = Number.isFinite(destRelSec) ? Math.max(relNowSec, destRelSec) : relNowSec + fallbackTotal;
    remainingMinutes = Math.max(0, Math.round((etaSec - relNowSec) / 60));
  }

  // Sinyal bantu kecepatan aktual untuk ETA stasiun berikutnya (hanya saat GPS akurat, kereta melaju, dan sudah masuk waktu jalan)
  if (
    !isArrived &&
    !isLowSignal &&
    !isStalled &&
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

  // Jaga agar seluruh keluaran numerik ETA selalu finite (tanpa NaN)
  if (!Number.isFinite(etaSec)) {
    etaSec = relNowSec + sumSegmentDurationsSec(session, passedStopIndex, lastIdx);
  }
  if (!Number.isFinite(remainingMinutes)) {
    remainingMinutes = Math.max(0, Math.round((etaSec - relNowSec) / 60));
  }

  const delayStatusLabel =
    !isArrived && hasDelayCalibration && delayOffsetMinutes > 0
      ? `Estimasi +${delayOffsetMinutes} mnt dari jadwal ${session.departureTime}`
      : !isArrived && hasDelayCalibration && delayOffsetMinutes < 0
        ? `Estimasi ${delayOffsetMinutes} mnt dari jadwal ${session.departureTime}`
        : null;
  const nextStopEtaTime = Number.isFinite(nextStopEtaSec) ? safeClockOf(nextStopEtaSec) : null;

  // Hitung ETA dinamis ke indeks pemberhentian manapun agar koneksi transit Lanjutan selalu sinkron
  const estimateEtaAtStopIndex = (targetIdx) => {
    if (!Number.isInteger(targetIdx) || targetIdx < 0 || targetIdx > lastIdx) return null;
    if (targetIdx <= passedStopIndex) return relNowSec;
    if (Number.isFinite(nextStopEtaSec)) {
      if (targetIdx === passedStopIndex + 1) return nextStopEtaSec;
      return nextStopEtaSec + sumSegmentDurationsSec(session, passedStopIndex + 1, targetIdx);
    }
    const rawSec = stops[targetIdx]?.relSec;
    return Number.isFinite(rawSec) ? rawSec + (hasDelayCalibration ? delayOffsetSec : 0) : null;
  };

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
      const walkLegTiming = session.legTimings?.find(
        (l) =>
          l.type === "walk" &&
          l.legIndex > pendingTransfer.fromLegIndex &&
          l.legIndex < pendingTransfer.toLegIndex
      );
      const walkSec =
        walkLegTiming &&
        Number.isFinite(walkLegTiming.arriveRelSec) &&
        Number.isFinite(walkLegTiming.departRelSec)
          ? Math.max(0, walkLegTiming.arriveRelSec - walkLegTiming.departRelSec)
          : walkLegTiming?.minutes
            ? Math.max(0, walkLegTiming.minutes * 60)
            : 0;
      const transitStopIdx = pendingTransfer.alightStopIndex ?? pendingTransfer.stopIndex;
      const transitStopEntry = stops[transitStopIdx] || null;
      const dynamicTransitSec = estimateEtaAtStopIndex(transitStopIdx);
      const estArrivalSec = Number.isFinite(dynamicTransitSec)
        ? dynamicTransitSec + walkSec
        : Number.isFinite(transitStopEntry?.relSec)
          ? transitStopEntry.relSec + walkSec + (hasDelayCalibration ? delayOffsetSec : 0)
          : null;
      const estDepSec = Number.isFinite(rawNextDep)
        ? Number.isFinite(estArrivalSec)
          ? Math.max(rawNextDep + (hasDelayCalibration ? delayOffsetSec : 0), estArrivalSec)
          : rawNextDep + (hasDelayCalibration ? delayOffsetSec : 0)
        : null;
      const departTime = Number.isFinite(estDepSec)
        ? safeClockOf(estDepSec)
        : nextLeg?.departTime || null;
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
          const estBusSec = estimateEtaAtStopIndex(i);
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
        const estHubSec = estimateEtaAtStopIndex(i);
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
    activeLegIndex,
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
    nearestStopIndex,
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
    stallStartRelSec,
    stalledDurationSec,
    stalledMinutes,
    isStalled,
    stallStatusLabel,
    walkTransferStartRelSec,
    walkTransferDurationSec,
    isTransferWalkReady,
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

const TRACKING_MAX_FUTURE_MINUTES = 120;
const TRACKING_MAX_PAST_MINUTES = 45;
export const TRACKING_SNAPSHOT_STORAGE_KEY = "ptj-tracking-session-v1";
const TRACKING_SNAPSHOT_VERSION = 1;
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
        directionId: leg.directionId ?? null,
        pathIdx: Number.isInteger(leg.pathIdx) ? leg.pathIdx : null,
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
  const activeLegIndex = Number.isInteger(progress?.activeLegIndex)
    ? progress.activeLegIndex
    : progress?.currentStop?.legIndex ?? session.stops?.[passedStopIndex]?.legIndex ?? 0;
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
      boardingStop: session.boardingStop
        ? {
            stationId: session.boardingStop.stationId || session.boardingStop.station?.id || null,
            stationName: session.boardingStop.stationName || session.boardingStop.station?.name || null,
            distanceMeters: Number.isFinite(session.boardingStop.distanceMeters)
              ? session.boardingStop.distanceMeters
              : null,
            originalOriginId: session.boardingStop.originalOriginId || null,
            originalOriginName: session.boardingStop.originalOriginName || null,
            anchoredMidRoute: Boolean(session.boardingStop.anchoredMidRoute),
          }
        : null,
      shortTurnWarning: session.shortTurnWarning ?? null,
      shortTurnStopId: session.shortTurnStopId ?? null,
      corridorStops: Array.isArray(session.corridorStops)
        ? session.corridorStops
            .map((s) => ({
              stationId: s?.station?.id || s?.stationId || null,
              sec: Number.isFinite(s?.sec) ? s.sec : null,
              time: s?.time ?? null,
              exact: Boolean(s?.exact),
            }))
            .filter((s) => Boolean(s.stationId))
        : null,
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
          stallStartRelSec: null,
          stalledDurationSec: 0,
          stalledMinutes: 0,
          isStalled: false,
          stallStatusLabel: null,
          walkTransferStartRelSec: null,
          walkTransferDurationSec: 0,
          isTransferWalkReady: false,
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

// Ambil lokasi GPS cepat (high-accuracy timeout pendek) lalu fallback ke akurasi standar untuk kondisi dalam kereta/ruangan.
export function requestCurrentPositionWithFallback(
  geolocation,
  onSuccess,
  onError,
  {
    highAccuracyTimeoutMs = 7000,
    fallbackTimeoutMs = 10000,
    fallbackMaxAgeMs = 30000,
  } = {}
) {
  if (!geolocation || typeof geolocation.getCurrentPosition !== "function") {
    return () => {};
  }
  let cancelled = false;
  geolocation.getCurrentPosition(
    (pos) => {
      if (!cancelled) onSuccess?.(pos);
    },
    (err) => {
      if (cancelled) return;
      if (err?.code === 1) {
        onError?.(err);
        return;
      }
      geolocation.getCurrentPosition(
        (pos) => {
          if (!cancelled) onSuccess?.(pos);
        },
        (fallbackErr) => {
          if (!cancelled) onError?.(fallbackErr);
        },
        {
          enableHighAccuracy: false,
          maximumAge: fallbackMaxAgeMs,
          timeout: fallbackTimeoutMs,
        }
      );
    },
    {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: highAccuracyTimeoutMs,
    }
  );
  return () => {
    cancelled = true;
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
  const isPlainObj = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
  const ownGet = (mapObj, id) =>
    typeof id === "string" && id && mapObj && Object.prototype.hasOwnProperty.call(mapObj, id)
      ? mapObj[id]
      : null;

  if (
    !isPlainObj(snap) ||
    snap.version !== TRACKING_SNAPSHOT_VERSION ||
    !isPlainObj(snap.route) ||
    !isPlainObj(snap.session) ||
    !Array.isArray(snap.route.legs) ||
    snap.route.legs.length === 0
  ) {
    return null;
  }

  const refTs = Number.isFinite(snap.updatedAt) ? snap.updatedAt : snap.savedAt;
  if (!Number.isFinite(refTs) || nowMs - refTs >= maxAgeMs) {
    return null;
  }

  const from = ownGet(stationById, snap.route.fromId);
  const to = ownGet(stationById, snap.route.toId);
  if (!from || !to) return null;

  const rehydratedLegs = [];
  for (const leg of snap.route.legs) {
    if (!isPlainObj(leg)) return null;
    if (leg.type === "walk") {
      const legFrom = ownGet(stationById, leg.fromId);
      const legTo = ownGet(stationById, leg.toId);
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
      const line = ownGet(lineById, leg.lineId);
      const stops = Array.isArray(leg.stopIds)
        ? leg.stopIds.map((id) => ownGet(stationById, id)).filter(Boolean)
        : [];
      if (!line || stops.length < 2 || stops.length !== leg.stopIds.length) return null;
      rehydratedLegs.push({
        type: "ride",
        line,
        directionId: leg.directionId ?? null,
        pathIdx: Number.isInteger(leg.pathIdx) ? leg.pathIdx : null,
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
    } else {
      return null;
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

  const rawBoarding = isPlainObj(snap.session.boardingStop) ? snap.session.boardingStop : null;
  const boardingStation = rawBoarding ? ownGet(stationById, rawBoarding.stationId) : null;
  const restoredBoardingStop = boardingStation
    ? {
        station: boardingStation,
        stationId: boardingStation.id,
        stationName: rawBoarding.stationName || boardingStation.name,
        distanceMeters: Number.isFinite(rawBoarding.distanceMeters) ? rawBoarding.distanceMeters : null,
        originalOriginId: rawBoarding.originalOriginId || null,
        originalOriginName: rawBoarding.originalOriginName || null,
        anchoredMidRoute: Boolean(rawBoarding.anchoredMidRoute),
      }
    : null;
  const restoredCorridorStops = Array.isArray(snap.session.corridorStops)
    ? snap.session.corridorStops
        .map((s) => {
          const st = isPlainObj(s) ? ownGet(stationById, s.stationId) : null;
          if (!st) return null;
          return {
            station: st,
            sec: Number.isFinite(s.sec) ? s.sec : null,
            time: s.time ?? null,
            exact: Boolean(s.exact),
          };
        })
        .filter(Boolean)
    : null;

  const session = createTrackingSession(rehydratedRoute, {
    startedAt: Number.isFinite(snap.session.startedAt) ? snap.session.startedAt : refTs,
    isFollowingMap: true, // Selalu aktifkan follow saat reload agar kamera kembali ke titik GPS.
    isQuickOnboard: Boolean(snap.session.isQuickOnboard),
    confirmedTransfers: isPlainObj(snap.session.confirmedTransfers) ? snap.session.confirmedTransfers : {},
    lockedTripIdOverride: snap.session.lockedTripId || null,
    initialTrainId: snap.session.initialTrainId ?? null,
    originalLegBaselines: snap.session.originalLegBaselines || null,
    activeTrainIdOverride: snap.session.trainId ?? null,
    trainAdjustment: snap.session.trainAdjustment || null,
    boardingStop: restoredBoardingStop,
    shortTurnWarning: snap.session.shortTurnWarning ?? null,
    shortTurnStopId: snap.session.shortTurnStopId ?? null,
    corridorStops: restoredCorridorStops && restoredCorridorStops.length >= 2 ? restoredCorridorStops : null,
  });
  if (!session) return null;

  const sp = isPlainObj(snap.progress) ? snap.progress : {};
  const seedProgress = {
    passedStopIndex: Number.isFinite(sp.passedStopIndex) ? sp.passedStopIndex : 0,
    activeLegIndex: Number.isInteger(sp.activeLegIndex) ? sp.activeLegIndex : undefined,
    pendingStopAdvanceIdx: sp.pendingStopAdvanceIdx ?? null,
    firstEvalRelSec: Number.isFinite(sp.firstEvalRelSec) ? sp.firstEvalRelSec : undefined,
    delayOffsetMinutes: Number.isFinite(sp.delayOffsetMinutes) ? sp.delayOffsetMinutes : 0,
    hasDelayCalibration: Boolean(sp.hasDelayCalibration),
    delayStatusLabel: sp.delayStatusLabel ?? null,
    speedKmh: Number.isFinite(sp.speedKmh) ? sp.speedKmh : null,
    speedLabel: sp.speedLabel ?? null,
    isStopped: Boolean(sp.isStopped),
    speedSamples: Array.isArray(sp.speedSamples) ? sp.speedSamples : [],
    lastSpeedFix: isPlainObj(sp.lastSpeedFix) ? sp.lastSpeedFix : null,
    coords:
      isPlainObj(sp.coords) && Number.isFinite(sp.coords.lat) && Number.isFinite(sp.coords.lng)
        ? sp.coords
        : null,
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

const QUICK_ONBOARD_MAX_STATION_METERS = 1500;
const QUICK_ONBOARD_CORRIDOR_MAX_METERS = 150;
const QUICK_ONBOARD_RAIL_MAX_METERS = 2500;
const QUICK_ONBOARD_BRT_MAX_METERS = 900;
const QUICK_ONBOARD_FEEDER_MAX_METERS = 350;
const QUICK_ONBOARD_CLUSTER_RADIUS_METERS = 600;
const QUICK_ONBOARD_CLUSTER_DELTA_METERS = 350;
const QUICK_ONBOARD_CLUSTER_MAX_STATIONS = 6;
const QUICK_ONBOARD_WINDOW_MINUTES = 15;
const QUICK_ONBOARD_RECENT_PAST_MINUTES = 12;
const QUICK_ONBOARD_FALLBACK_MINUTES = 60;
const QUICK_ONBOARD_DEPARTED_MIN_METERS = 180;
const QUICK_ONBOARD_DEPARTED_TOLERANCE_MINUTES = 6;

const QUICK_ONBOARD_RAIL_CORRIDOR_MODES = new Set([
  "krl",
  "mrt",
  "lrt-jabodebek",
  "lrt-jakarta",
]);

function computeGeoBearingDeg(fromPt, toPt) {
  if (
    !fromPt ||
    !toPt ||
    !Number.isFinite(fromPt.lat) ||
    !Number.isFinite(fromPt.lng) ||
    !Number.isFinite(toPt.lat) ||
    !Number.isFinite(toPt.lng)
  ) {
    return null;
  }
  const cosLat = Math.cos((((fromPt.lat + toPt.lat) / 2) * Math.PI) / 180);
  const dx = (toPt.lng - fromPt.lng) * cosLat;
  const dy = toPt.lat - fromPt.lat;
  if (Math.hypot(dx, dy) < 1e-7) return null;
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
}

function bearingAlignmentCos(fromPt, toPt, bearingDeg) {
  if (!Number.isFinite(bearingDeg)) return null;
  const segBearing = computeGeoBearingDeg(fromPt, toPt);
  if (!Number.isFinite(segBearing)) return null;
  const deltaRad = (((segBearing - bearingDeg + 540) % 360) - 180) * (Math.PI / 180);
  return Math.cos(deltaRad);
}

export function analyzeQuickOnboardMotion(recentFixes = [], { nowMs = null } = {}) {
  const list = Array.isArray(recentFixes) ? recentFixes : [];
  const clean = list
    .filter(
      (f) =>
        f &&
        Number.isFinite(f.lat) &&
        Number.isFinite(f.lng) &&
        (!Number.isFinite(f.accuracy) || f.accuracy <= GPS_LOW_ACCURACY_METERS)
    )
    .slice(-5);
  if (clean.length === 0) {
    return { avgSpeedKmh: null, bearingDeg: null, isHighSpeedRail: false, fixCount: 0 };
  }
  const latestTs = Number.isFinite(clean[clean.length - 1].timestamp)
    ? clean[clean.length - 1].timestamp
    : nowMs;
  const fresh = Number.isFinite(latestTs)
    ? clean.filter((f) => !Number.isFinite(f.timestamp) || latestTs - f.timestamp <= 90_000)
    : clean;
  if (fresh.length === 0) {
    return { avgSpeedKmh: null, bearingDeg: null, isHighSpeedRail: false, fixCount: 0 };
  }

  const speeds = [];
  for (let i = 0; i < fresh.length; i++) {
    const f = fresh[i];
    if (typeof f.speed === "number" && Number.isFinite(f.speed) && f.speed >= 0) {
      const kmh = f.speed * 3.6;
      if (kmh <= GPS_SPEED_MAX_KMH) speeds.push(kmh);
    } else if (i > 0) {
      const prev = fresh[i - 1];
      if (Number.isFinite(prev.timestamp) && Number.isFinite(f.timestamp)) {
        const dt = (f.timestamp - prev.timestamp) / 1000;
        if (dt >= GPS_SPEED_MIN_DT_SEC && dt <= 60) {
          const kmh = (haversineMeters(prev, f) / dt) * 3.6;
          if (kmh <= GPS_SPEED_MAX_KMH) speeds.push(kmh);
        }
      }
    }
  }
  const avgSpeedKmh = speeds.length
    ? Math.round(speeds.reduce((sum, v) => sum + v, 0) / speeds.length)
    : null;

  let bearingDeg = null;
  if (fresh.length >= 2 && haversineMeters(fresh[0], fresh[fresh.length - 1]) >= 30) {
    bearingDeg = computeGeoBearingDeg(fresh[0], fresh[fresh.length - 1]);
  }
  if (!Number.isFinite(bearingDeg)) {
    const lastHeading = fresh[fresh.length - 1]?.heading;
    if (Number.isFinite(lastHeading) && lastHeading >= 0 && lastHeading <= 360) {
      bearingDeg = lastHeading;
    }
  }

  return {
    avgSpeedKmh,
    bearingDeg,
    isHighSpeedRail: Number.isFinite(avgSpeedKmh) && avgSpeedKmh > QUICK_ONBOARD_HIGH_SPEED_RAIL_KMH,
    fixCount: fresh.length,
  };
}

function getQuickOnboardModeRadius(mode, fallbackMaxMeters = QUICK_ONBOARD_MAX_STATION_METERS) {
  if (QUICK_ONBOARD_RAIL_CORRIDOR_MODES.has(mode) || mode === "kalayang") {
    return Math.max(fallbackMaxMeters, QUICK_ONBOARD_RAIL_MAX_METERS);
  }
  if (mode === "tj") {
    return QUICK_ONBOARD_BRT_MAX_METERS;
  }
  if (mode === "mikrotrans" || mode === "nonbrt") {
    return QUICK_ONBOARD_FEEDER_MAX_METERS;
  }
  if (isBusMode(mode)) {
    return QUICK_ONBOARD_FEEDER_MAX_METERS;
  }
  return fallbackMaxMeters;
}

export function detectQuickOnboardCorridor(
  userCoords,
  lines = [],
  stationById = {},
  { maxDistanceMeters = QUICK_ONBOARD_CORRIDOR_MAX_METERS } = {}
) {
  if (
    !userCoords ||
    !Number.isFinite(userCoords.lat) ||
    !Number.isFinite(userCoords.lng) ||
    !Array.isArray(lines) ||
    lines.length === 0
  ) {
    return null;
  }

  const matches = [];
  for (const line of lines) {
    if (!line) continue;
    const isRail = QUICK_ONBOARD_RAIL_CORRIDOR_MODES.has(line.mode);
    const isBrt = line.mode === "tj";
    if (!isRail && !isBrt) continue;
    const paths = Array.isArray(line.paths) ? line.paths : [];
    if (paths.length === 0) continue;

    const snap = snapPointToPolylines(userCoords, paths, { maxDistanceMeters });
    if (!snap.snapped) continue;

    // Temukan 2 stasiun/halte aktif terdekat yang mengapit segmen jalur ini
    const rawIds = Array.isArray(line.stations) ? line.stations : [];
    const orderedOps = [];
    const seenIds = new Set();
    for (const sid of rawIds) {
      if (seenIds.has(sid)) continue;
      const st = stationById[sid];
      if (!st || !isStationOperational(st)) continue;
      if (!Number.isFinite(st.lat) || !Number.isFinite(st.lng)) continue;
      seenIds.add(sid);
      orderedOps.push(st);
    }
    if (orderedOps.length === 0) continue;

    const maxBracketDist = isRail ? 3500 : 1500;
    const pairs = [];
    for (let i = 0; i < orderedOps.length - 1; i++) {
      pairs.push([orderedOps[i], orderedOps[i + 1]]);
    }
    // Tutup sisi lingkar Cikarang (Jatinegara <-> Matraman & Kampung Bandan <-> Rajawali)
    if (line.id === "krl-C") {
      const addPair = (idA, idB) => {
        const a = stationById[idA];
        const b = stationById[idB];
        if (a && b && isStationOperational(a) && isStationOperational(b)) {
          pairs.push([a, b]);
        }
      };
      addPair("4797813240", "7764926504");
      addPair("5579655834", "4963127710");
    }

    let bestPair = null;
    for (const [a, b] of pairs) {
      const dA = haversineMeters(userCoords, a);
      const dB = haversineMeters(userCoords, b);
      if (Math.max(dA, dB) > maxBracketDist) continue;
      const segLen = haversineMeters(a, b);
      if (segLen <= 0) continue;
      const excess = dA + dB - segLen;
      const span = dA + dB;
      if (
        !bestPair ||
        excess < bestPair.excess - 25 ||
        (Math.abs(excess - bestPair.excess) <= 25 && span < bestPair.span)
      ) {
        bestPair = { a, b, dA, dB, excess, span };
      }
    }

    let bracketing = [];
    if (bestPair) {
      bracketing = [
        { station: bestPair.a, meters: Math.round(bestPair.dA) },
        { station: bestPair.b, meters: Math.round(bestPair.dB) },
      ].sort((x, y) => x.meters - y.meters);
    } else {
      bracketing = orderedOps
        .map((st) => ({ station: st, meters: Math.round(haversineMeters(userCoords, st)) }))
        .filter((x) => x.meters <= maxBracketDist)
        .sort((x, y) => x.meters - y.meters)
        .slice(0, 2);
    }

    if (bracketing.length === 0) continue;
    const totalSpan = bracketing.reduce((sum, x) => sum + x.meters, 0);
    matches.push({
      line,
      lineId: line.id,
      isRail,
      isBrt,
      hasBracketPair: Boolean(bestPair),
      bracketExcess: bestPair ? bestPair.excess : Infinity,
      corridorBadge: isRail ? "Di jalur kereta" : "Di jalur BRT",
      distanceMeters: snap.distanceMeters,
      totalSpan,
      stations: bracketing,
    });
  }

  if (matches.length === 0) return null;
  matches.sort((a, b) => {
    if (a.isRail !== b.isRail) return a.isRail ? -1 : 1;
    if (a.hasBracketPair !== b.hasBracketPair) return a.hasBracketPair ? -1 : 1;
    if (Math.abs(a.distanceMeters - b.distanceMeters) > 30) {
      return a.distanceMeters - b.distanceMeters;
    }
    if (a.stations.length !== b.stations.length) {
      return b.stations.length - a.stations.length;
    }
    if (a.totalSpan !== b.totalSpan) return a.totalSpan - b.totalSpan;
    return sortLines(a.line, b.line);
  });

  const primary = matches[0];
  const matchedLineIds = new Set(
    matches.filter((m) => m.isRail === primary.isRail).map((m) => m.lineId)
  );
  return {
    ...primary,
    matchedLineIds,
  };
}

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
    lines = null,
    stationById = null,
    recentFixes = null,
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
      corridorMatch: null,
    };
  }

  const allRanked = [];
  const inRadiusRanked = [];
  for (const s of stations || []) {
    if (!isStationOperational(s)) continue;
    if (!Number.isFinite(s.lat) || !Number.isFinite(s.lng)) continue;
    const meters = Math.round(haversineMeters({ lat, lng }, s));
    const entry = {
      station: s,
      meters,
      modeLabel: shortOnboardModeLabel(s.mode),
    };
    allRanked.push(entry);
    if (meters <= getQuickOnboardModeRadius(s.mode, maxMeters)) {
      inRadiusRanked.push(entry);
    }
  }
  allRanked.sort((a, b) => a.meters - b.meters || a.station.name.localeCompare(b.station.name, "id"));
  inRadiusRanked.sort(
    (a, b) => a.meters - b.meters || a.station.name.localeCompare(b.station.name, "id")
  );

  const stMap =
    stationById ||
    Object.fromEntries((stations || []).filter((s) => s?.id).map((s) => [s.id, s]));
  const corridorMatch =
    Array.isArray(lines) && lines.length > 0
      ? detectQuickOnboardCorridor({ lat, lng }, lines, stMap)
      : null;
  const motion = analyzeQuickOnboardMotion(recentFixes);

  const absoluteNearest = allRanked[0] || null;
  if (!absoluteNearest) {
    return {
      ok: false,
      tooFar: false,
      reason: "Tidak ada stasiun atau halte operasional ditemukan.",
      station: null,
      meters: null,
      nearbyStations: [],
      corridorMatch: null,
    };
  }

  const hasCorridorRailStations = Boolean(
    corridorMatch?.isRail && corridorMatch.stations.length > 0
  );
  if (!hasCorridorRailStations && inRadiusRanked.length === 0) {
    const km = (absoluteNearest.meters / 1000).toFixed(1).replace(".", ",");
    return {
      ok: false,
      tooFar: true,
      reason: `Jarak ke titik transit terdekat (${absoluteNearest.station.name}) terlalu jauh (~${km} km). Pilih titik secara manual.`,
      station: absoluteNearest.station,
      meters: absoluteNearest.meters,
      nearbyStations: [],
      corridorMatch: null,
    };
  }

  const busRouteKey = (st) =>
    isBusMode(st.mode) ? `${st.mode}|${(st.lines || []).slice().sort().join(",")}` : null;

  const nearbyStations = [];
  const pickedIds = new Set();
  const seenModes = new Set();
  const seenBusKey = new Set();

  const pushStation = (item) => {
    if (!item?.station || pickedIds.has(item.station.id)) return false;
    nearbyStations.push(item);
    pickedIds.add(item.station.id);
    seenModes.add(item.station.mode);
    const bKey = busRouteKey(item.station);
    if (bKey) seenBusKey.add(bKey);
    return true;
  };

  // Jika pengguna berada di atas koridor rel (<= 150m dari polyline rel):
  // - Saat sudah berada di area stasiun (<= 250m), cukup 1 stasiun terdekat agar tidak dobel slide di lin yang sama.
  // - Saat di tengah lintasan antar-stasiun (> 250m), tampilkan 2 stasiun pengapit segmen rel tersebut.
  const corridorRailIds = new Set();
  if (hasCorridorRailStations) {
    const stationsToPin =
      corridorMatch.stations[0].meters <= 250
        ? corridorMatch.stations.slice(0, 1)
        : corridorMatch.stations;
    for (const cSt of stationsToPin) {
      if (nearbyStations.length >= maxClusterStations) break;
      corridorRailIds.add(cSt.station.id);
      pushStation({
        station: cSt.station,
        meters: cSt.meters,
        modeLabel: shortOnboardModeLabel(cSt.station.mode),
        onRailCorridor: true,
        highSpeedRailBoost: Boolean(motion.isHighSpeedRail),
        corridorBadge: corridorMatch.corridorBadge,
        corridorLineId: corridorMatch.lineId,
        corridorDistanceMeters: corridorMatch.distanceMeters,
      });
    }
  }

  const nearest = inRadiusRanked[0] || nearbyStations[0];
  if (!hasCorridorRailStations && nearest) {
    const brtMatchHit = Boolean(
      corridorMatch?.isBrt && corridorMatch.stations.some((x) => x.station.id === nearest.station.id)
    );
    pushStation(
      brtMatchHit
        ? {
            ...nearest,
            onBrtCorridor: true,
            corridorBadge: corridorMatch.corridorBadge,
            corridorLineId: corridorMatch.lineId,
            corridorDistanceMeters: corridorMatch.distanceMeters,
          }
        : nearest
    );
  }

  const isInCluster = (item) => {
    const mode = item.station.mode;
    if (QUICK_ONBOARD_RAIL_CORRIDOR_MODES.has(mode) || mode === "kalayang") {
      return item.meters <= QUICK_ONBOARD_RAIL_MAX_METERS;
    }
    if (mode === "tj") {
      return item.meters <= QUICK_ONBOARD_BRT_MAX_METERS;
    }
    return (
      item.meters <= QUICK_ONBOARD_FEEDER_MAX_METERS &&
      (item.meters <= clusterRadiusMeters ||
        item.meters - nearest.meters <= clusterDeltaMeters ||
        nearbyStations.some((p) => haversineMeters(p.station, item.station) <= clusterRadiusMeters))
    );
  };

  // Pass 1: 1 wakil terdekat per moda dalam radius masing-masing (rel dulu, lalu BRT/bus)
  for (const onlyRail of [true, false]) {
    for (let idx = 0; idx < inRadiusRanked.length && nearbyStations.length < maxClusterStations; idx++) {
      const item = inRadiusRanked[idx];
      if (pickedIds.has(item.station.id) || seenModes.has(item.station.mode)) continue;
      const isRail = MODE_META[item.station.mode]?.kind === "rail";
      if (onlyRail && !isRail) continue;
      if (!isInCluster(item)) continue;
      const bKey = busRouteKey(item.station);
      if (bKey && seenBusKey.has(bKey)) continue;
      const brtHit = Boolean(
        corridorMatch?.isBrt && corridorMatch.stations.some((x) => x.station.id === item.station.id)
      );
      pushStation(
        brtHit
          ? {
              ...item,
              onBrtCorridor: true,
              corridorBadge: corridorMatch.corridorBadge,
              corridorLineId: corridorMatch.lineId,
              corridorDistanceMeters: corridorMatch.distanceMeters,
            }
          : item
      );
    }
  }

  // Pass 2: isi slot tersisa dalam radius klaster (tetap deduplikasi rute bus & lin rel sama)
  const seenRailKey = new Set(
    nearbyStations
      .filter((p) => !isBusMode(p.station.mode))
      .map((p) => `${p.station.mode}|${(p.station.lines || []).slice().sort().join(",")}`)
  );
  for (let idx = 0; idx < inRadiusRanked.length && nearbyStations.length < maxClusterStations; idx++) {
    const item = inRadiusRanked[idx];
    if (pickedIds.has(item.station.id)) continue;
    if (
      item.meters > clusterRadiusMeters &&
      item.meters - nearest.meters > clusterDeltaMeters &&
      !nearbyStations.some((p) => haversineMeters(p.station, item.station) <= clusterRadiusMeters)
    ) {
      continue;
    }
    if (!isInCluster(item)) continue;
    const bKey = busRouteKey(item.station);
    if (bKey && seenBusKey.has(bKey)) continue;
    if (!isBusMode(item.station.mode)) {
      const rKey = `${item.station.mode}|${(item.station.lines || []).slice().sort().join(",")}`;
      if (seenRailKey.has(rKey)) continue;
      seenRailKey.add(rKey);
    }
    pushStation(item);
  }

  if (hasCorridorRailStations) {
    // Pertahankan 2 stasiun pengapit jalur rel di urutan teratas, sisanya urut jarak terdekat.
    nearbyStations.sort((a, b) => {
      const aPin = corridorRailIds.has(a.station.id) ? 0 : 1;
      const bPin = corridorRailIds.has(b.station.id) ? 0 : 1;
      if (aPin !== bPin) return aPin - bPin;
      return a.meters - b.meters || a.station.name.localeCompare(b.station.name, "id");
    });
  } else {
    nearbyStations.sort(
      (a, b) => a.meters - b.meters || a.station.name.localeCompare(b.station.name, "id")
    );
  }

  return {
    ok: true,
    tooFar: false,
    reason: "",
    station: nearbyStations[0].station,
    meters: nearbyStations[0].meters,
    nearbyStations,
    corridorMatch,
    motion,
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
    corridorMatch = null,
    recentFixes = null,
  } = {}
) {
  // Mode koordinat langsung (tanpa station eksplisit): deteksi koridor rel/BRT & stasiun sekitar secara otomatis.
  if (!station || !station.id) {
    const coords =
      userCoords && Number.isFinite(userCoords.lat) && Number.isFinite(userCoords.lng)
        ? userCoords
        : station && Number.isFinite(station.lat) && Number.isFinite(station.lng)
          ? station
          : null;
    if (!coords) return [];
    const stationsPool = Object.values(stationById || {});
    const linesPool = Object.values(lineById || {});
    const detected = findQuickOnboardStation(stationsPool, coords.lat, coords.lng, {
      lines: linesPool,
      stationById,
      recentFixes,
    });
    if (!detected.ok || !detected.nearbyStations?.length) return [];
    const combined = [];
    for (const item of detected.nearbyStations) {
      const opts = getQuickOnboardOptions(item.station, {
        stationById,
        lineById,
        now,
        windowMinutes,
        fallbackMinutes,
        userCoords: coords,
        distanceMeters: item.meters,
        corridorMatch: detected.corridorMatch,
        recentFixes,
      });
      for (const opt of opts) {
        combined.push({
          ...opt,
          sourceStation: item.station,
          stationMeters: item.meters,
          onRailCorridor: Boolean(item.onRailCorridor || opt.onRailCorridor),
          highSpeedRailBoost: Boolean(item.highSpeedRailBoost || opt.highSpeedRailBoost),
          onBrtCorridor: Boolean(item.onBrtCorridor || opt.onBrtCorridor),
          corridorBadge: item.corridorBadge || opt.corridorBadge || null,
        });
      }
    }
    return combined;
  }

  if (!isStationOperational(station)) return [];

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

  const resolvedCorridor =
    corridorMatch ||
    (hasUserCoords && lineById && Object.keys(lineById).length > 0
      ? detectQuickOnboardCorridor(userCoords, Object.values(lineById), stationById)
      : null);
  const stationIsOnRailCorridor = Boolean(
    resolvedCorridor?.isRail &&
      resolvedCorridor.stations.some((x) => x.station.id === station.id)
  );
  const stationIsOnBrtCorridor = Boolean(
    resolvedCorridor?.isBrt &&
      resolvedCorridor.stations.some((x) => x.station.id === station.id)
  );
  const motion = analyzeQuickOnboardMotion(recentFixes);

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
      const motionCos = bearingAlignmentCos(station, nextStopStation, motion.bearingDeg);
      const alignedWithMotion = motionCos !== null && motionCos >= 0.57;
      const isOppositeMotion = motionCos !== null && motionCos <= -0.57;
      if (alignedWithMotion) movedTowardNextStop = true;
      else if (isOppositeMotion) movedTowardNextStop = false;
      const destText = dirLabel || defaultDestStation.name;
      const optOnBrtCorridor = Boolean(
        stationIsOnBrtCorridor && resolvedCorridor?.matchedLineIds?.has(line.id)
      );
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
        alignedWithMotion,
        isOppositeMotion,
        highSpeedRailBoost: false,
        scheduleMatchScore: 0,
        scheduleMatchBadge: null,
        onRailCorridor: false,
        onBrtCorridor: optOnBrtCorridor,
        corridorBadge: optOnBrtCorridor ? resolvedCorridor.corridorBadge : null,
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
      if (Boolean(a.isOppositeMotion) !== Boolean(b.isOppositeMotion)) {
        return a.isOppositeMotion ? 1 : -1;
      }
      if (Boolean(a.alignedWithMotion) !== Boolean(b.alignedWithMotion)) {
        return a.alignedWithMotion ? -1 : 1;
      }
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
        includeContinuation: true,
      });
      const stops = trip?.stops?.length >= 2 ? trip.stops : [];
      const line = trip?.line || lineById[bucket.lineId] || null;
      if (!stops.length || !line) continue;

      const defaultDestStation = stops[stops.length - 1].station;
      if (!defaultDestStation || defaultDestStation.id === station.id) continue;

      const hasStitchedContinuation =
        Boolean(trip?.continuation?.stops?.length) ||
        stops.some((s) => Boolean(s?.continuationStop));
      const preContinuationStops = hasStitchedContinuation
        ? stops.filter((s) => !s?.continuationStop)
        : stops;
      const primaryDestStation =
        (preContinuationStops.length >= 2
          ? preContinuationStops[preContinuationStops.length - 1]?.station
          : null) || defaultDestStation;
      const primaryTerminusName = hasStitchedContinuation
        ? bucket.dest || primaryDestStation.name
        : defaultDestStation.name;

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
      let segProgressRatio = 0;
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
        if (movedTowardNextStop && segLen > 0) {
          segProgressRatio = Math.max(0, Math.min(1, (segLen - distToNext) / segLen));
        }
      }
      const motionCos = bearingAlignmentCos(station, nextStopStation, motion.bearingDeg);
      const alignedWithMotion = motionCos !== null && motionCos >= 0.57;
      const isOppositeMotion = motionCos !== null && motionCos <= -0.57;
      if (alignedWithMotion) movedTowardNextStop = true;
      else if (isOppositeMotion) movedTowardNextStop = false;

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

      const optOnRailCorridor = Boolean(
        stationIsOnRailCorridor &&
          (resolvedCorridor?.matchedLineIds?.has(bucket.lineId) ||
            resolvedCorridor?.lineId === bucket.lineId)
      );
      const highSpeedRailBoost = Boolean(motion.isHighSpeedRail && optOnRailCorridor);
      const expectedElapsedMin = movedTowardNextStop ? segProgressRatio * segmentMinutes : 0;
      const scheduleGapMin = Math.abs(-bestDeltaMin - expectedElapsedMin);
      const isScheduleMatch =
        bestAbs <= windowMinutes &&
        !isOppositeMotion &&
        bestDeltaMin >= -maxOnTimeMinutes &&
        bestDeltaMin <= 3 &&
        scheduleGapMin <= 3;
      const scheduleMatchScore = isScheduleMatch ? Math.max(1, 4 - Math.round(scheduleGapMin)) : 0;
      const scheduleMatchBadge = isScheduleMatch ? "Cocok jam ini" : null;

      options.push({
        id: `${bucket.lineId}|${bucket.dest}|${bucket.viaLabel}|${bestRow.depSec}|${bestRow.tid || ""}`,
        lineId: bucket.lineId,
        line,
        lineName: getLineDisplayName(line) || bucket.lineId,
        dest: bucket.dest || primaryDestStation.name,
        terminusName: primaryTerminusName,
        viaLabel: bucket.viaLabel,
        departureTime: bestRow.time || safeClockOf(bestRow.depSec),
        departSec: bestRow.depSec,
        deltaMinutes: bestDeltaMin,
        timeStatus: timeMeta.label,
        timeStatusKind: timeMeta.kind,
        hasPassedStation,
        movedTowardNextStop,
        alignedWithMotion,
        isOppositeMotion,
        highSpeedRailBoost,
        scheduleMatchScore,
        scheduleMatchBadge,
        onRailCorridor: optOnRailCorridor,
        onBrtCorridor: false,
        corridorBadge: optOnRailCorridor ? resolvedCorridor.corridorBadge : null,
        trainId: bestRow.tid || "",
        isWithinWindow: bestAbs <= windowMinutes,
        stops,
        defaultDestStation,
        continuation: trip?.continuation || null,
        row: bestRow,
        group: bucket.group,
      });
    }
  }

  options.sort((a, b) => {
    if (Boolean(a.highSpeedRailBoost) !== Boolean(b.highSpeedRailBoost)) {
      return a.highSpeedRailBoost ? -1 : 1;
    }
    if (Boolean(a.onRailCorridor) !== Boolean(b.onRailCorridor)) {
      return a.onRailCorridor ? -1 : 1;
    }
    if (Boolean(a.isOppositeMotion) !== Boolean(b.isOppositeMotion)) {
      return a.isOppositeMotion ? 1 : -1;
    }
    if (a.isWithinWindow !== b.isWithinWindow) return a.isWithinWindow ? -1 : 1;
    if (Boolean(a.alignedWithMotion) !== Boolean(b.alignedWithMotion)) {
      return a.alignedWithMotion ? -1 : 1;
    }
    const aAlignedDeparted = a.movedTowardNextStop && a.timeStatusKind === "departed";
    const bAlignedDeparted = b.movedTowardNextStop && b.timeStatusKind === "departed";
    if (aAlignedDeparted !== bAlignedDeparted) return aAlignedDeparted ? -1 : 1;
    if ((a.scheduleMatchScore || 0) !== (b.scheduleMatchScore || 0)) {
      return (b.scheduleMatchScore || 0) - (a.scheduleMatchScore || 0);
    }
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
        termMaxLen: new Map(),
        viaSet: new Set(),
        movedTowardNextStop: false,
        alignedWithMotion: false,
        isOppositeMotion: true,
        highSpeedRailBoost: false,
        scheduleMatchScore: 0,
        scheduleMatchBadge: null,
        onRailCorridor: false,
        corridorBadge: null,
      };
      buckets.set(key, bucket);
    }
    bucket.options.push(opt);
    if (opt.movedTowardNextStop) bucket.movedTowardNextStop = true;
    if (opt.alignedWithMotion) bucket.alignedWithMotion = true;
    if (!opt.isOppositeMotion) bucket.isOppositeMotion = false;
    if (opt.highSpeedRailBoost) bucket.highSpeedRailBoost = true;
    if ((opt.scheduleMatchScore || 0) > bucket.scheduleMatchScore) {
      bucket.scheduleMatchScore = opt.scheduleMatchScore || 0;
      bucket.scheduleMatchBadge = opt.scheduleMatchBadge || null;
    }
    if (opt.onRailCorridor) {
      bucket.onRailCorridor = true;
      bucket.corridorBadge = opt.corridorBadge || "Di jalur kereta";
    } else if (!bucket.corridorBadge && opt.corridorBadge) {
      bucket.corridorBadge = opt.corridorBadge;
    }
    const viaRaw = String(opt.viaLabel || "").trim();
    if (viaRaw && viaRaw.toLowerCase() !== "langsung") {
      bucket.viaSet.add(viaRaw);
    }
    // Untuk kereta Full Racket yang disambung melewati hub (mis. Kampung Bandan -> Bekasi/Cikarang),
    // gunakan tujuan sebelum sambungan agar label koridor tidak menyesatkan arah perjalanan.
    const hasStitchedContinuation =
      Boolean(opt.continuation?.stops?.length) ||
      opt.stops.some((s) => Boolean(s?.continuationStop));
    const preContStops = hasStitchedContinuation
      ? opt.stops.filter((s) => !s?.continuationStop)
      : opt.stops;
    const term = hasStitchedContinuation
      ? opt.dest ||
        preContStops[preContStops.length - 1]?.station?.name ||
        opt.terminusName ||
        ""
      : opt.terminusName || opt.dest || "";
    const termStopLen = preContStops.length >= 2 ? preContStops.length : opt.stops.length;
    if (term) {
      if (!bucket.terminiSet.has(term)) {
        bucket.terminiSet.add(term);
        bucket.termini.push(term);
      }
      if (termStopLen > (bucket.termMaxLen.get(term) || 0)) {
        bucket.termMaxLen.set(term, termStopLen);
      }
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
      const lenA = b.termMaxLen.get(a) || 0;
      const lenC = b.termMaxLen.get(c) || 0;
      return lenA - lenC || a.localeCompare(c, "id");
    });
    const corridorLabel =
      terminiRanked.length > 1
        ? terminiRanked.slice(-2).join(" / ")
        : terminiRanked[0] || primaryOption.dest || b.lineName;
    const singleVia = b.viaSet.size === 1 ? Array.from(b.viaSet)[0] : "";

    groups.push({
      key: b.key,
      lineId: b.lineId,
      line: b.line,
      lineName: b.lineName,
      nextStop: b.nextStop,
      nextStopName: b.nextStopName,
      corridorLabel,
      viaLabel: singleVia,
      termini: terminiRanked,
      movedTowardNextStop: b.movedTowardNextStop,
      alignedWithMotion: b.alignedWithMotion,
      isOppositeMotion: b.isOppositeMotion,
      highSpeedRailBoost: b.highSpeedRailBoost,
      scheduleMatchScore: b.scheduleMatchScore,
      scheduleMatchBadge: b.scheduleMatchBadge,
      onRailCorridor: b.onRailCorridor,
      corridorBadge: b.corridorBadge,
      primaryOption,
      selectedOption,
      longestOption,
      options: b.options,
      shortTurnWarning,
      shortTurnStopId,
    });
  }

  // Jika ada 2+ arah pada lin yang sama dengan corridorLabel identik (mis. Kampung Bandan ke Bekasi/Cikarang
  // via Manggarai vs via Pasar Senen), tambahkan penanda via agar pengguna tidak bingung memilih arah.
  const labelBuckets = new Map();
  for (const g of groups) {
    const lk = `${g.lineId}|${g.corridorLabel.toLowerCase()}`;
    const arr = labelBuckets.get(lk) || [];
    arr.push(g);
    labelBuckets.set(lk, arr);
  }
  for (const sameGroups of labelBuckets.values()) {
    if (sameGroups.length < 2) continue;
    const distinctVias = new Set(sameGroups.map((g) => g.viaLabel).filter(Boolean));
    if (distinctVias.size >= 2) {
      for (const g of sameGroups) {
        if (g.viaLabel && !g.corridorLabel.toLowerCase().includes(g.viaLabel.toLowerCase())) {
          g.corridorLabel = `${g.corridorLabel} (${g.viaLabel})`;
        }
      }
    }
  }

  groups.sort((a, b) => {
    if (Boolean(a.highSpeedRailBoost) !== Boolean(b.highSpeedRailBoost)) {
      return a.highSpeedRailBoost ? -1 : 1;
    }
    if (Boolean(a.onRailCorridor) !== Boolean(b.onRailCorridor)) {
      return a.onRailCorridor ? -1 : 1;
    }
    if (Boolean(a.isOppositeMotion) !== Boolean(b.isOppositeMotion)) {
      return a.isOppositeMotion ? 1 : -1;
    }
    if (Boolean(a.alignedWithMotion) !== Boolean(b.alignedWithMotion)) {
      return a.alignedWithMotion ? -1 : 1;
    }
    if (a.movedTowardNextStop !== b.movedTowardNextStop) {
      return a.movedTowardNextStop ? -1 : 1;
    }
    if ((a.scheduleMatchScore || 0) !== (b.scheduleMatchScore || 0)) {
      return (b.scheduleMatchScore || 0) - (a.scheduleMatchScore || 0);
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

const NEARBY_RADAR_SECONDARY_MAX_METERS = 600;
const NEARBY_RADAR_MULTIMODE_MAX_METERS = 2000;
const NEARBY_RADAR_DEFAULT_LIMIT = 4;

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

// Deteksi status "Berhenti di" saat armada berada dalam radius stasiun/halte atau fase dwell simulasi.
export function getTrackingStopStatus(session, progress, simState = null) {
  if (!session || !progress || progress.isArrived || progress.isStalled) {
    return { isStoppedAtStation: false, stationName: null, stopIndex: null };
  }
  const stops = session.stops || [];
  const destinationStopIndex = stops.length - 1;
  if (destinationStopIndex < 0) {
    return { isStoppedAtStation: false, stationName: null, stopIndex: null };
  }
  const activeLegIdx = Number.isInteger(progress.activeLegIndex)
    ? progress.activeLegIndex
    : (progress.currentStop?.legIndex ?? stops[progress.passedStopIndex ?? 0]?.legIndex ?? 0);

  if (simState?.active) {
    const isDwellingStop =
      Boolean(simState.dwelling) &&
      simState.guidance?.kind !== "board" &&
      simState.guidance?.kind !== "walk" &&
      simState.guidance?.kind !== "arrive";
    if (!isDwellingStop) return { isStoppedAtStation: false, stationName: null, stopIndex: null };
    const simIdx = Math.min(destinationStopIndex, Math.max(0, progress.passedStopIndex ?? 0));
    const name = progress.currentStop?.stationName || stops[simIdx]?.stationName || null;
    return { isStoppedAtStation: Boolean(name), stationName: name, stopIndex: name ? simIdx : null };
  }
  if (
    Number.isInteger(progress.arrivedStopIdx) &&
    progress.arrivedStopIdx >= 0 &&
    progress.arrivedStopIdx <= destinationStopIndex &&
    stops[progress.arrivedStopIdx] &&
    (stops[progress.arrivedStopIdx].legIndex ?? 0) === activeLegIdx
  ) {
    return {
      isStoppedAtStation: true,
      stationName: stops[progress.arrivedStopIdx].stationName || null,
      stopIndex: progress.arrivedStopIdx,
    };
  }
  if (Number.isInteger(progress.nearestStopIndex)) {
    const nIdx = progress.nearestStopIndex;
    const nearestEntry = nIdx >= 0 && nIdx <= destinationStopIndex ? stops[nIdx] : null;
    const inActiveLeg = Boolean(nearestEntry && (nearestEntry.legIndex ?? 0) === activeLegIdx);
    if (
      inActiveLeg &&
      nearestEntry.stationName &&
      Number.isFinite(progress.distanceToNearestMeters) &&
      progress.distanceToNearestMeters <= GPS_STATION_PASS_RADIUS_METERS
    ) {
      return {
        isStoppedAtStation: true,
        stationName: nearestEntry.stationName,
        stopIndex: nIdx,
      };
    }
    return { isStoppedAtStation: false, stationName: null, stopIndex: null };
  }
  if (
    progress.coords &&
    Number.isFinite(progress.coords.lat) &&
    Number.isFinite(progress.coords.lng) &&
    progress.currentStop?.station &&
    Number.isFinite(progress.currentStop.station.lat) &&
    Number.isFinite(progress.currentStop.station.lng)
  ) {
    const curIdx = progress.passedStopIndex ?? 0;
    const inActiveLeg =
      curIdx >= 0 &&
      curIdx <= destinationStopIndex &&
      (progress.currentStop.legIndex ?? 0) === activeLegIdx;
    if (
      inActiveLeg &&
      haversineMeters(progress.coords, progress.currentStop.station) <= GPS_STATION_PASS_RADIUS_METERS
    ) {
      return {
        isStoppedAtStation: true,
        stationName: progress.currentStop.stationName || null,
        stopIndex: curIdx,
      };
    }
    return { isStoppedAtStation: false, stationName: null, stopIndex: null };
  }
  if (
    progress.currentStop?.stationName &&
    (progress.currentStop.legIndex ?? 0) === activeLegIdx &&
    (progress.passedStopIndex ?? 0) <= destinationStopIndex &&
    Number.isFinite(progress.distanceToNearestMeters) &&
    progress.distanceToNearestMeters <= GPS_STATION_PASS_RADIUS_METERS
  ) {
    return {
      isStoppedAtStation: true,
      stationName: progress.currentStop.stationName,
      stopIndex: progress.passedStopIndex ?? null,
    };
  }
  return { isStoppedAtStation: false, stationName: null, stopIndex: null };
}

// Susun jendela kompak 4–5 pemberhentian aktif dari leg berjalan untuk Mini Linear PIDS Route Strip.
export function buildPidsRouteStripWindow(session, progress, { maxStops = 5 } = {}) {
  const stops = session?.stops;
  if (!Array.isArray(stops) || stops.length < 2) return null;

  const limit = Math.max(2, Math.min(5, maxStops));
  const lastGlobalIdx = stops.length - 1;
  const rawGlobalIdx = progress?.isArrived
    ? lastGlobalIdx
    : Number.isInteger(progress?.arrivedStopIdx)
      ? progress.arrivedStopIdx
      : (progress?.passedStopIndex ?? 0);
  const clampedGlobalIdx = Math.max(0, Math.min(lastGlobalIdx, rawGlobalIdx));

  const transferIds = new Set();
  for (const t of session.transfers || []) {
    if (t.alightStation?.id) transferIds.add(t.alightStation.id);
    if (t.boardStation?.id) transferIds.add(t.boardStation.id);
  }

  const legs = session.route?.legs || [];
  const activeLegIdx = Number.isInteger(progress?.activeLegIndex)
    ? progress.activeLegIndex
    : (stops[clampedGlobalIdx]?.legIndex ?? 0);
  const activeLeg =
    (Number.isInteger(activeLegIdx) && legs[activeLegIdx]?.type === "ride"
      ? legs[activeLegIdx]
      : legs.find((l) => l.type === "ride")) || null;

  const legEntries = [];
  const pushLegEntry = (entry, globalIdx) => {
    if (!entry || !entry.stationId) return;
    if (legEntries.length && legEntries[legEntries.length - 1].entry.stationId === entry.stationId) {
      return;
    }
    legEntries.push({ entry, globalIdx });
  };

  if (Number.isInteger(activeLegIdx)) {
    // Sertakan stasiun transit awal jika terdeduplikasi ke leg sebelumnya di session.stops.
    const incomingTransfer = (session.transfers || []).find(
      (t) => t.toLegIndex === activeLegIdx && Number.isInteger(t.stopIndex)
    );
    if (incomingTransfer && stops[incomingTransfer.stopIndex]) {
      const tStop = stops[incomingTransfer.stopIndex];
      if ((tStop.legIndex ?? 0) !== activeLegIdx) {
        pushLegEntry(tStop, incomingTransfer.stopIndex);
      }
    }
    for (let i = 0; i < stops.length; i++) {
      if ((stops[i].legIndex ?? 0) === activeLegIdx) {
        pushLegEntry(stops[i], i);
      }
    }
  }

  if (legEntries.length < 2) {
    legEntries.length = 0;
    for (let i = 0; i < stops.length; i++) {
      pushLegEntry(stops[i], i);
    }
  }
  if (legEntries.length < 2) return null;

  const lastLegPos = legEntries.length - 1;
  let curLegPos = legEntries.findIndex((x) => x.globalIdx === clampedGlobalIdx);
  if (curLegPos < 0) {
    curLegPos = 0;
    for (let i = 0; i < legEntries.length; i++) {
      if (legEntries[i].globalIdx <= clampedGlobalIdx) curLegPos = i;
    }
  }

  const startPos = Math.max(0, curLegPos - 1);
  const endPos = Math.min(lastLegPos, startPos + limit - 1);
  const legEndEntry = legEntries[lastLegPos].entry;
  const isTransferEnd = legEntries[lastLegPos].globalIdx < lastGlobalIdx;

  const items = [];
  for (let i = startPos; i <= endPos; i++) {
    const { entry: s, globalIdx } = legEntries[i];
    items.push({
      index: globalIdx,
      stationId: s.stationId,
      stationName: s.stationName,
      station: s.station || null,
      lineId: activeLeg?.line?.id || s.lineId || null,
      status:
        i < curLegPos
          ? "passed"
          : i === curLegPos
            ? "current"
            : i === curLegPos + 1
              ? "next"
              : "upcoming",
      isDestination: globalIdx === lastGlobalIdx,
      isLegEnd: i === lastLegPos,
      isTransfer: Boolean(s.isTransfer || transferIds.has(s.stationId)),
    });
  }

  return {
    line: activeLeg?.line || null,
    curIdx: clampedGlobalIdx,
    remainingAfterWindow: lastLegPos - endPos,
    destinationName: legEndEntry.stationName || "",
    isTransferEnd,
    items,
  };
}

