// Helper geometri murni tanpa dependensi (dipakai bersama oleh transit, tracking, dan simulasi).

export const GPS_SNAP_TOLERANCE_METERS = 250;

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
