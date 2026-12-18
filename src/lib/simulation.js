// Modul simulasi perjalanan & panduan naik transportasi umum.
import { haversineMeters } from "./geo.js";
import {
  estimateRouteFare,
  extractLegPath,
  formatRupiah,
  getLineDisplayName,
  getLineFareInfo,
  MODE_META,
} from "./transitCore.js";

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
