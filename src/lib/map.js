// Kontroler peta MapLibre GL JS (2D/3D) untuk Peta Transit Jakarta.
// Membaca warna moda dan jalur KRL resmi dari token CSS shadcn tanpa hex keras.

import {
  extractLegPath,
  getLineDisplayName,
  getLineVisual,
  getMapTopologyMeta,
  getModeIconPath,
  getStationCodes,
  getStationOneWayInfo,
  isBusMode,
  isPlangMode,
  isStationOperational,
  MODE_META,
  splitPolylineAtPoint,
} from "./transit.js";

const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

function makeRasterStyle(tileUrl, attribution, paint = {}) {
  return {
    version: 8,
    sources: {
      "ptj-raster": {
        type: "raster",
        tiles: [tileUrl],
        tileSize: 256,
        maxzoom: 19,
        attribution,
      },
    },
    layers: [
      {
        id: "ptj-raster-layer",
        type: "raster",
        source: "ptj-raster",
        paint,
      },
    ],
  };
}

const BASEMAPS = {
  light: {
    url: "https://tiles.openfreemap.org/styles/liberty",
  },
  dark: {
    url: "https://tiles.openfreemap.org/styles/dark",
  },
  osm: {
    getStyle: () => makeRasterStyle(OSM_TILE_URL, OSM_ATTRIBUTION),
  },
  positron: {
    url: "https://tiles.openfreemap.org/styles/positron",
  },
  bright: {
    url: "https://tiles.openfreemap.org/styles/bright",
  },
  liberty: {
    url: "https://tiles.openfreemap.org/styles/liberty",
  },
  dark3d: {
    url: "https://tiles.openfreemap.org/styles/fiord",
  },
};

function cssToken(name, fallback = "currentColor") {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

// MapLibre WebGL tidak mem-parse oklch(); konversi token CSS ke rgba() lewat 1x1 canvas.
let colorCtx = null;
const colorCache = new Map();
function resolveWebGLColor(varName, fallback = "rgb(100, 116, 139)") {
  if (colorCache.has(varName)) return colorCache.get(varName);
  const raw = cssToken(varName, fallback);
  if (!colorCtx && typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = 1;
    c.height = 1;
    colorCtx = c.getContext("2d", { willReadFrequently: true });
  }
  if (!colorCtx) return fallback;
  colorCtx.clearRect(0, 0, 1, 1);
  colorCtx.fillStyle = fallback;
  colorCtx.fillStyle = raw;
  colorCtx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = colorCtx.getImageData(0, 0, 1, 1).data;
  const out =
    a >= 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
  colorCache.set(varName, out);
  return out;
}

function makeOfflineFallbackStyle() {
  colorCache.clear();
  return {
    version: 8,
    sources: {},
    layers: [
      {
        id: "ptj-fallback-bg",
        type: "background",
        paint: {
          "background-color": resolveWebGLColor("--background"),
        },
      },
    ],
  };
}

function lineStroke(line) {
  const vis = getLineVisual(line, line?.mode);
  return resolveWebGLColor(vis.varName);
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

export function safeCssVar(varName, fallback = "--muted-foreground") {
  const s = typeof varName === "string" ? varName.trim() : "";
  return /^--[a-zA-Z0-9_-]+$/.test(s) ? s : fallback;
}

const ZERO_CAMERA_PADDING = Object.freeze({ top: 0, bottom: 0, left: 0, right: 0 });

// Hitung padding vertikal kamera follow GPS / 3D terhadap tinggi kanvas agar titik biru tidak tertutup HUD atas/bawah.
export function computeFollowCameraPadding({
  containerHeight = 0,
  mobile = false,
  trackingActive = false,
  pitched = false,
} = {}) {
  if (!Number.isFinite(containerHeight) || containerHeight <= 0) {
    return { ...ZERO_CAMERA_PADDING };
  }
  if (!mobile) {
    if (pitched && trackingActive) {
      const top = Math.min(Math.round(containerHeight * 0.14), 120);
      return { top, bottom: 0, left: 0, right: 0 };
    }
    return { ...ZERO_CAMERA_PADDING };
  }

  const desiredTop = trackingActive ? 104 : 76;
  const desiredBottom = trackingActive ? (pitched ? 270 : 250) : pitched ? 140 : 0;
  if (desiredBottom === 0 && !trackingActive) {
    return { ...ZERO_CAMERA_PADDING };
  }
  const maxTotal = Math.round(containerHeight * 0.58);
  const rawTotal = desiredTop + desiredBottom;
  if (rawTotal <= maxTotal) {
    return { top: desiredTop, bottom: desiredBottom, left: 0, right: 0 };
  }
  const scale = maxTotal / rawTotal;
  return {
    top: Math.round(desiredTop * scale),
    bottom: Math.round(desiredBottom * scale),
    left: 0,
    right: 0,
  };
}

function toLngLat(pt) {
  return [pt[1], pt[0]];
}

function circlePolygonGeoJson(lng, lat, radiusMeters, steps = 40) {
  const coords = [];
  const dLat = radiusMeters / 111320;
  const dLng = radiusMeters / (111320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    coords.push([lng + Math.cos(angle) * dLng, lat + Math.sin(angle) * dLat]);
  }
  return { type: "Polygon", coordinates: [coords] };
}

export function parseMapHash(hash) {
  const h = String(hash || "").replace(/^#/, "");
  if (!h) return null;
  const firstPart = h.split("&")[0];
  const eqIdx = firstPart.indexOf("=");
  const key = eqIdx >= 0 ? firstPart.slice(0, eqIdx) : firstPart;
  const rawVal = eqIdx >= 0 ? firstPart.slice(eqIdx + 1) : "";
  let val = "";
  try {
    val = decodeURIComponent(rawVal);
  } catch {
    val = "";
  }
  return { key, val };
}

async function loadMapLibre() {
  const [maplibreMod, workerUrlMod] = await Promise.all([
    import("maplibre-gl"),
    import("maplibre-gl/dist/maplibre-gl-worker.mjs?url"),
    import("maplibre-gl/dist/maplibre-gl.css"),
  ]);
  const maplibregl = maplibreMod.default || maplibreMod;
  if (maplibregl && typeof maplibregl.setWorkerUrl === "function" && workerUrlMod?.default) {
    maplibregl.setWorkerUrl(workerUrlMod.default);
  }
  return maplibregl;
}

// Buka bungkus sudut rotasi lewat delta terpendek agar ikon kompas/heading tidak berputar balik 358° saat melintasi utara.
export function unwrapAngleDeg(prevDeg, targetDeg) {
  if (!Number.isFinite(targetDeg)) return Number.isFinite(prevDeg) ? prevDeg : 0;
  if (!Number.isFinite(prevDeg)) return targetDeg;
  const delta = ((((targetDeg - prevDeg) % 360) + 540) % 360) - 180;
  return prevDeg + delta;
}

// Pilih titik sisip layer gedung 3D setelah poligon bangunan 2D & jalan, sebelum label tempat/jalan dan layer transit.
export function find3DBuildingBeforeId(layers = []) {
  if (!Array.isArray(layers) || layers.length === 0) return undefined;
  let afterIdx = -1;
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i];
    if (!l || l.type === "symbol") continue;
    const srcLayer = l["source-layer"] || "";
    const id = l.id || "";
    if (
      srcLayer === "building" ||
      srcLayer === "transportation" ||
      /(?:^|[-_])(building|highway|road|railway)(?:$|[-_])/i.test(id)
    ) {
      afterIdx = i;
    }
  }
  for (let i = afterIdx + 1; i < layers.length; i++) {
    const l = layers[i];
    if (!l) continue;
    const srcLayer = l["source-layer"] || "";
    const id = l.id || "";
    if (
      id === "plang-lines-casing" ||
      id === "transit-lines-tjb-casing" ||
      id === "transit-lines-casing" ||
      (l.type === "symbol" &&
        (srcLayer === "transportation_name" ||
          srcLayer === "place" ||
          srcLayer === "poi" ||
          /(?:^|[-_])(place|label|poi|road_label|highway.?name)(?:$|[-_])/i.test(id)))
    ) {
      return id;
    }
  }
  for (let i = afterIdx + 1; i < layers.length; i++) {
    const l = layers[i];
    if (l?.type === "symbol" && l.layout?.["text-field"]) return l.id;
  }
  return layers.find((l) => l?.id === "plang-lines-casing" || l?.id === "transit-lines-main")?.id;
}

export async function createTransitMap(container, data, callbacks = {}) {
  if (!container) return null;
  const maplibregl = callbacks.maplibregl || (await loadMapLibre());
  if (!maplibregl) return null;

  const reducedMotionMq = window.matchMedia?.("(prefers-reduced-motion: reduce)") || null;
  let reduceMotion = Boolean(reducedMotionMq?.matches);
  const onReducedMotionChange = (e) => {
    reduceMotion = Boolean(e?.matches);
  };
  if (reducedMotionMq?.addEventListener) {
    reducedMotionMq.addEventListener("change", onReducedMotionChange);
  } else if (reducedMotionMq?.addListener) {
    reducedMotionMq.addListener(onReducedMotionChange);
  }
  const isMobile = () => window.matchMedia("(max-width: 767px)").matches;
  const animMs = (ms) => (reduceMotion ? 0 : ms);

  const initialBasemap = BASEMAPS[callbacks.initialBasemap] ? callbacks.initialBasemap : "light";
  let currentData = data;
  let currentBasemap = initialBasemap;
  let styleLoaded = false;
  let usingOfflineFallback = false;
  let notifiedOfflineFallback = false;
  let currentMode = "all";
  let selectedLineId = null;
  let selectedDirectionIdx = null;
  let focusedLineIds = null;
  let focusedStationId = null;
  let hoveredLineId = null;
  let activeRoute = null;
  let cachedRouteObj = null;
  let cachedRouteLegPaths = null;
  let cachedRouteStopsKey = "";
  let trackingLiveActive = false;
  let userLocState = null;
  let lastAccState = null;
  let lastAccDashed = null;
  let userLocationMarker = null;
  let userLocationEl = null;
  let userLocationHeadingEl = null;
  let unwrappedGpsHeadingDeg = null;
  let lastHoverTooltipHtml = "";
  let buildings3DVisible = false;
  let lastViewIs3D = false;
  let lastViewBearing = 0;
  let targetPitch = 0;
  let hasNonZeroFollowPadding = false;
  let lastZoomStateKey = "";
  let dataVersion = 0;
  let colorVersion = 0;
  let lastCoreLinesKey = "";
  let lastPlangLinesKey = "";
  let lastPlangStopsKey = "";
  let mouseRafId = null;
  let pendingMouseEvent = null;

  const EMPTY_FC = { type: "FeatureCollection", features: [] };
  const isWebGLSimpleHalte = (m) => m === "tjb" || m === "royaltrans" || m === "bsd";

  const lineById = Object.create(null);
  const stationById = Object.create(null);
  const stationEntries = Object.create(null);
  const routeMarkers = [];
  let activePopup = null;
  let popupTimerId = null;

  const { stationMeta } = getMapTopologyMeta(currentData);

  for (const line of currentData.lines || []) lineById[line.id] = line;
  for (const st of currentData.stations || []) stationById[st.id] = st;

  const initialBasemapCfg = BASEMAPS[initialBasemap];
  const map = new maplibregl.Map({
    container,
    style: initialBasemapCfg.url || initialBasemapCfg.getStyle(),
    center: [106.825, -6.19],
    zoom: 11,
    minZoom: 9,
    maxZoom: 19,
    maxPitch: 60,
    attributionControl: false,
  });

  map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: "metric" }), "bottom-right");

  const canvas = map.getCanvas?.();
  const onWebGLContextLost = (ev) => {
    ev?.preventDefault?.();
    callbacks.onWebGLContextLost?.();
  };
  const onWebGLContextRestored = () => {
    map.resize?.();
    if (!map.getSource("transit-lines") && map.getStyle?.()) {
      attachTransitLayers();
    } else if (userLocState) {
      syncUserLocationSource({ forceAcc: true });
    }
    map.triggerRepaint?.();
    callbacks.onWebGLContextRestored?.();
  };
  canvas?.addEventListener?.("webglcontextlost", onWebGLContextLost, false);
  canvas?.addEventListener?.("webglcontextrestored", onWebGLContextRestored, false);

  const hoverTooltip = new maplibregl.Popup({
    closeButton: false,
    closeOnClick: false,
    offset: 10,
    className: "ptj-hover-tooltip",
  });

  function showHoverTooltip(lngLat, text) {
    const html = `<div class="halte-label">${escapeHtml(text)}</div>`;
    hoverTooltip.setLngLat(lngLat);
    if (html !== lastHoverTooltipHtml) {
      lastHoverTooltipHtml = html;
      hoverTooltip.setHTML(html);
    }
    if (!hoverTooltip.isOpen()) hoverTooltip.addTo(map);
  }

  function hideHoverTooltip() {
    lastHoverTooltipHtml = "";
    if (hoverTooltip.isOpen()) hoverTooltip.remove();
  }

  function closePopup() {
    if (popupTimerId !== null) {
      clearTimeout(popupTimerId);
      popupTimerId = null;
    }
    if (activePopup) {
      const prev = activePopup;
      activePopup = null;
      prev.remove();
      callbacks.onPopupChange?.(false);
    }
  }

  function buildLinesGeoJson({ onlyPlang = false, plangLineIds = null, plangMode = null } = {}) {
    const features = [];
    for (const line of currentData.lines || []) {
      const isPlang = isPlangMode(line.mode);
      if (onlyPlang) {
        if (!isPlang) continue;
        if (plangLineIds) {
          if (!plangLineIds.has(line.id)) continue;
        } else if (plangMode && line.mode !== plangMode) {
          continue;
        }
      } else if (isPlang) {
        continue;
      }
      const color = lineStroke(line);
      const isTj = line.mode === "tj" || line.mode === "tj-lintas";
      const isNonBrtBus =
        line.mode === "tjb" ||
        line.mode === "royaltrans" ||
        line.mode === "nonbrt" ||
        line.mode === "mikrotrans";
      const isBsd = line.mode === "bsd";
      const baseWidth = line.mode === "mikrotrans" ? 2.0 : isNonBrtBus ? 2.2 : isTj ? 2.5 : isBsd ? 3.5 : 5.5;
      const casingWidth = line.mode === "mikrotrans" ? 3.4 : isNonBrtBus ? 3.8 : isTj ? 4.2 : isBsd ? 6 : 8.5;
      const paths = line.paths || [];
      for (let pathIdx = 0; pathIdx < paths.length; pathIdx++) {
        const path = paths[pathIdx];
        if (!path || path.length < 2) continue;
        features.push({
          type: "Feature",
          properties: {
            id: line.id,
            pathIdx,
            mode: line.mode,
            name: getLineDisplayName(line),
            color,
            baseWidth,
            casingWidth,
          },
          geometry: {
            type: "LineString",
            coordinates: path.map(toLngLat),
          },
        });
      }
    }
    return { type: "FeatureCollection", features };
  }

  function buildSimpleHalteStopsGeoJson() {
    const features = [];
    const card = resolveWebGLColor("--card");
    for (const st of currentData.stations || []) {
      if (!isWebGLSimpleHalte(st.mode)) continue;
      if (!Number.isFinite(st.lat) || !Number.isFinite(st.lng)) continue;
      const meta = MODE_META[st.mode] || MODE_META.tj;
      const topo = stationMeta[st.id];
      const varName = topo?.primaryVar || meta.varName || "--muted-foreground";
      features.push({
        type: "Feature",
        properties: {
          id: st.id,
          name: st.name,
          mode: st.mode,
          color: resolveWebGLColor(varName),
          stroke: card,
        },
        geometry: {
          type: "Point",
          coordinates: [st.lng, st.lat],
        },
      });
    }
    return { type: "FeatureCollection", features };
  }

  function buildPlangStopsGeoJson({ stopIds = null, plangMode = null } = {}) {
    const features = [];
    const card = resolveWebGLColor("--card");
    const nonbrtFallback = resolveWebGLColor("--line-nonbrt");
    const mikroColor = resolveWebGLColor("--line-mikrotrans");
    const sourceList = stopIds
      ? Array.from(stopIds).map((id) => stationById[id]).filter(Boolean)
      : currentData.stations || [];
    for (const st of sourceList) {
      if (!st.isPlang && !isPlangMode(st.mode)) continue;
      if (plangMode && st.mode !== plangMode) continue;
      if (!Number.isFinite(st.lat) || !Number.isFinite(st.lng)) continue;
      const primaryLine = (st.lines || []).map((id) => lineById[id]).find(Boolean);
      const color =
        st.mode === "mikrotrans"
          ? mikroColor
          : primaryLine
            ? lineStroke(primaryLine)
            : nonbrtFallback;
      features.push({
        type: "Feature",
        properties: {
          id: st.id,
          name: st.name,
          mode: st.mode,
          color,
          stroke: card,
        },
        geometry: {
          type: "Point",
          coordinates: [st.lng, st.lat],
        },
      });
    }
    return { type: "FeatureCollection", features };
  }

  function ensureRouteArrowImage() {
    if (map.hasImage("ptj-route-arrow") && map.hasImage("route-arrow")) return;
    const size = 24;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, size, size);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(8, 5);
    ctx.lineTo(17, 12);
    ctx.lineTo(8, 19);
    ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    const imgData = ctx.getImageData(0, 0, size, size);
    if (!map.hasImage("ptj-route-arrow")) map.addImage("ptj-route-arrow", imgData, { pixelRatio: 2 });
    if (!map.hasImage("route-arrow")) map.addImage("route-arrow", imgData, { pixelRatio: 2 });
  }

  function syncDirectionArrows() {
    const src = map.getSource("route-direction-arrows-src");
    if (!src || !map.getLayer("route-direction-arrows")) return;
    const features = [];

    if (selectedLineId) {
      const line = lineById[selectedLineId];
      const dirs = Array.isArray(line?.directions) ? line.directions : [];
      const activeDir =
        dirs.length === 1
          ? dirs[0]
          : selectedDirectionIdx !== null && dirs.length > 1
            ? dirs[selectedDirectionIdx] || null
            : null;
      if (activeDir) {
        const idx = Number.isInteger(activeDir.pathIdx) && activeDir.pathIdx >= 0 ? activeDir.pathIdx : 0;
        const pts = line.paths?.[idx];
        if (pts && pts.length >= 2) {
          features.push({
            type: "Feature",
            properties: { id: line.id },
            geometry: { type: "LineString", coordinates: pts.map(toLngLat) },
          });
        }
      }
    }

    src.setData(features.length ? { type: "FeatureCollection", features } : EMPTY_FC);
    map.setLayoutProperty(
      "route-direction-arrows",
      "visibility",
      features.length ? "visible" : "none"
    );
  }

  function getCachedRouteLegPaths(route) {
    if (!route || !Array.isArray(route.legs)) return [];
    if (cachedRouteObj === route && Array.isArray(cachedRouteLegPaths)) {
      return cachedRouteLegPaths;
    }
    cachedRouteObj = route;
    cachedRouteLegPaths = route.legs.map((leg) =>
      leg.type === "ride"
        ? extractLegPath(leg.line, leg.stops, {
            directionId: leg.directionId ?? null,
            pathIdx: leg.pathIdx ?? null,
          })
        : null
    );
    return cachedRouteLegPaths;
  }

  function buildRouteGeoJson(route, trackingPos = null, { includeStops = true } = {}) {
    const lineFeatures = [];
    const stopFeatures = [];
    let derivedHeading = null;
    if (!route || !route.legs || !route.legs.length) {
      return {
        lines: { type: "FeatureCollection", features: lineFeatures },
        stops: { type: "FeatureCollection", features: stopFeatures },
        derivedHeading,
      };
    }

    const fg = resolveWebGLColor("--foreground");
    const card = resolveWebGLColor("--card");
    const specialIds = new Set([route.from.id, route.to.id]);

    for (let i = 0; i < route.legs.length; i++) {
      const leg = route.legs[i];
      if (leg.type !== "ride") continue;
      const next = route.legs[i + 1];
      if (next && next.type === "ride") {
        const st = leg.stops[leg.stops.length - 1];
        if (st) specialIds.add(st.id);
      } else if (next && next.type === "walk" && route.legs[i + 2]?.type === "ride") {
        const st = next.to || leg.stops[leg.stops.length - 1];
        if (st) specialIds.add(st.id);
      }
    }

    const canSplit = Boolean(
      trackingLiveActive &&
        trackingPos &&
        Number.isFinite(trackingPos.lat) &&
        Number.isFinite(trackingPos.lng)
    );

    let activeRideLegIdx = -1;
    const legPaths = getCachedRouteLegPaths(route);
    if (canSplit) {
      if (
        Number.isInteger(trackingPos.activeLegIndex) &&
        route.legs[trackingPos.activeLegIndex]?.type === "ride" &&
        legPaths[trackingPos.activeLegIndex]?.length >= 2
      ) {
        activeRideLegIdx = trackingPos.activeLegIndex;
      } else {
        let bestDistSq = Infinity;
        const cosLat = Math.cos((trackingPos.lat * Math.PI) / 180);
        for (let li = 0; li < route.legs.length; li++) {
          const pts = legPaths[li];
          if (!pts || pts.length < 2) continue;
          for (let pi = 0; pi < pts.length; pi++) {
            const dx = (trackingPos.lng - pts[pi][1]) * cosLat;
            const dy = trackingPos.lat - pts[pi][0];
            const dSq = dx * dx + dy * dy;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              activeRideLegIdx = li;
            }
          }
        }
      }
    }

    for (let li = 0; li < route.legs.length; li++) {
      const leg = route.legs[li];
      if (leg.type === "ride") {
        const pts = legPaths[li] || [];
        if (pts.length >= 2) {
          const stroke = lineStroke(leg.line);
          const label = `${getLineDisplayName(leg.line)} (${leg.stops.length - 1} pemberhentian)`;
          if (canSplit && li === activeRideLegIdx) {
            const hasWindow =
              Number.isInteger(trackingPos.previousStopIndex) ||
              Number.isInteger(trackingPos.nextStopIndex);
            const { passed, remaining, headingDeg } = splitPolylineAtPoint(
              pts,
              trackingPos,
              hasWindow
                ? {
                    stops: leg.stops,
                    previousStopIndex: trackingPos.previousStopIndex,
                    nextStopIndex: trackingPos.nextStopIndex,
                  }
                : undefined
            );
            if (Number.isFinite(headingDeg)) derivedHeading = headingDeg;
            if (passed.length >= 2) {
              lineFeatures.push({
                type: "Feature",
                properties: { kind: "ride-passed", color: stroke, label },
                geometry: { type: "LineString", coordinates: passed.map(toLngLat) },
              });
            }
            if (remaining.length >= 2) {
              lineFeatures.push({
                type: "Feature",
                properties: { kind: "ride", color: stroke, label },
                geometry: { type: "LineString", coordinates: remaining.map(toLngLat) },
              });
            }
          } else {
            const kind = canSplit && activeRideLegIdx >= 0 && li < activeRideLegIdx ? "ride-passed" : "ride";
            lineFeatures.push({
              type: "Feature",
              properties: { kind, color: stroke, label },
              geometry: { type: "LineString", coordinates: pts.map(toLngLat) },
            });
          }
        }
        if (includeStops) {
          const stroke = lineStroke(leg.line);
          for (const st of leg.stops) {
            if (specialIds.has(st.id)) continue;
            stopFeatures.push({
              type: "Feature",
              properties: { name: st.name, stroke, fill: card },
              geometry: { type: "Point", coordinates: [st.lng, st.lat] },
            });
          }
        }
      } else if (leg.type === "walk") {
        lineFeatures.push({
          type: "Feature",
          properties: {
            kind: "walk",
            color: fg,
            label: `Jalan kaki ~${leg.meters} m (${leg.minutes} mnt)`,
          },
          geometry: {
            type: "LineString",
            coordinates: [
              [leg.from.lng, leg.from.lat],
              [leg.to.lng, leg.to.lat],
            ],
          },
        });
      }
    }

    return {
      lines: { type: "FeatureCollection", features: lineFeatures },
      stops: { type: "FeatureCollection", features: stopFeatures },
      derivedHeading,
    };
  }

  function buildUserLocationGeoJson(loc) {
    if (!loc) return EMPTY_FC;
    const stroke = resolveWebGLColor(loc.lowAccuracy ? "--muted-foreground" : "--primary");
    const accRadius = Number.isFinite(loc.accuracy) ? Math.max(10, loc.accuracy) : 50;
    const fillOpacity = loc.snapped ? 0.08 : 0.14;
    return {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { stroke, fillOpacity, dashed: Boolean(loc.lowAccuracy) },
          geometry: circlePolygonGeoJson(loc.lng, loc.lat, accRadius),
        },
      ],
    };
  }

  function sync3DBuildingsVisibility(visible = map.getPitch() >= 15) {
    buildings3DVisible = Boolean(visible);
    const style = map.getStyle();
    if (!style || !Array.isArray(style.layers)) return;
    const vis = buildings3DVisible ? "visible" : "none";
    for (const layer of style.layers) {
      if (layer.type === "fill-extrusion") {
        try {
          map.setLayoutProperty(layer.id, "visibility", vis);
        } catch {
          // Abaikan jika style tidak mengizinkan perubahan visibility layer ini.
        }
      }
    }
  }

  function tune3DBuildings() {
    const style = map.getStyle();
    if (!style || !Array.isArray(style.layers)) return;
    const show3D = map.getPitch() >= 15 || targetPitch >= 15;
    let hasExtrusion = false;

    for (const layer of style.layers) {
      if (layer.type === "fill-extrusion" && layer.id !== "ptj-3d-buildings") {
        hasExtrusion = true;
        try {
          map.setLayerZoomRange(layer.id, 14, 24);
          map.setPaintProperty(layer.id, "fill-extrusion-opacity", 0.68);
        } catch {
          // Abaikan jika style tidak mengizinkan perubahan layer ini.
        }
      }
    }

    // Tambahkan layer gedung 3D halus untuk style vektor OpenFreeMap tanpa fill-extrusion bawaan (mis. Positron/Bright/Gelap 3D).
    if (!hasExtrusion && style.sources?.openmaptiles && !map.getLayer("ptj-3d-buildings")) {
      const beforeId = find3DBuildingBeforeId(style.layers);
      const buildingColor =
        currentBasemap === "dark" || currentBasemap === "dark3d"
          ? "rgb(45, 62, 88)"
          : "rgb(203, 213, 225)";
      try {
        map.addLayer(
          {
            id: "ptj-3d-buildings",
            source: "openmaptiles",
            "source-layer": "building",
            type: "fill-extrusion",
            minzoom: 14,
            filter: ["!", ["has", "hide_3d"]],
            layout: {
              visibility: show3D ? "visible" : "none",
            },
            paint: {
              "fill-extrusion-color": buildingColor,
              "fill-extrusion-height": ["get", "render_height"],
              "fill-extrusion-base": ["get", "render_min_height"],
              "fill-extrusion-opacity": 0.72,
            },
          },
          beforeId
        );
      } catch {
        // Abaikan jika source-layer building tidak tersedia.
      }
    }

    sync3DBuildingsVisibility(show3D);
  }

  function getActivePlangRouteLineIds() {
    if (!activeRoute || !Array.isArray(activeRoute.legs)) return [];
    const ids = [];
    for (const leg of activeRoute.legs) {
      if (leg.type === "ride" && leg.line && isPlangMode(leg.line.mode)) {
        ids.push(leg.line.id);
      }
    }
    return ids;
  }

  function getActivePlangRouteStopIds() {
    if (!activeRoute || !Array.isArray(activeRoute.legs)) return [];
    const ids = [];
    for (const leg of activeRoute.legs) {
      if (leg.type === "ride" && leg.line && isPlangMode(leg.line.mode)) {
        for (const st of leg.stops || []) {
          if (st && (st.isPlang || isPlangMode(st.mode))) ids.push(st.id);
        }
      }
    }
    return ids;
  }

  function computeActiveLineExpr() {
    const activeIds = selectedLineId
      ? [selectedLineId]
      : focusedLineIds
        ? Array.from(focusedLineIds)
        : [];
    const selLine = selectedLineId ? lineById[selectedLineId] : null;
    const selDir =
      selLine &&
      selectedDirectionIdx !== null &&
      Array.isArray(selLine.directions) &&
      selLine.directions.length > 1
        ? selLine.directions[selectedDirectionIdx] || selLine.directions[0]
        : null;
    return selDir && Number.isInteger(selDir.pathIdx) && selDir.pathIdx >= 0
      ? ["all", ["==", ["get", "id"], selectedLineId], ["==", ["get", "pathIdx"], selDir.pathIdx]]
      : activeIds.length
        ? ["in", ["get", "id"], ["literal", activeIds]]
        : false;
  }

  function syncPlangLinesSource() {
    const plangLineSrc = map.getSource("plang-lines");
    if (!plangLineSrc) return;
    const selLine = selectedLineId ? lineById[selectedLineId] : null;
    const neededIds = new Set();
    let neededMode = null;

    if (isPlangMode(currentMode)) {
      neededMode = currentMode;
    }
    if (selLine && isPlangMode(selLine.mode)) {
      neededIds.add(selLine.id);
    }
    if (focusedLineIds) {
      for (const lid of focusedLineIds) {
        const l = lineById[lid];
        if (l && isPlangMode(l.mode)) neededIds.add(lid);
      }
    }
    for (const lid of getActivePlangRouteLineIds()) neededIds.add(lid);

    const key =
      !neededMode && neededIds.size === 0
        ? "empty"
        : `${dataVersion}|${colorVersion}|m:${neededMode || ""}|ids:${Array.from(neededIds).sort().join(",")}`;
    if (key === lastPlangLinesKey) return;
    lastPlangLinesKey = key;

    if (key === "empty") {
      plangLineSrc.setData(EMPTY_FC);
      return;
    }
    if (neededMode && neededIds.size === 0) {
      plangLineSrc.setData(buildLinesGeoJson({ onlyPlang: true, plangMode: neededMode }));
      return;
    }
    if (neededMode) {
      // Muat semua garis pada mode aktif + garis spesifik lain yang dipilih
      const allIds = new Set(neededIds);
      for (const l of currentData.lines || []) {
        if (l.mode === neededMode) allIds.add(l.id);
      }
      plangLineSrc.setData(buildLinesGeoJson({ onlyPlang: true, plangLineIds: allIds }));
      return;
    }
    plangLineSrc.setData(buildLinesGeoJson({ onlyPlang: true, plangLineIds: neededIds }));
  }

  function updateLineFilters() {
    if (!map.getLayer("transit-lines-main")) return;
    syncPlangLinesSource();

    const isActiveExpr = computeActiveLineExpr();
    const modeFilter = currentMode === "all" ? true : ["==", ["get", "mode"], currentMode];
    const notBusFilter = [
      "all",
      modeFilter,
      ["!", ["in", ["get", "mode"], ["literal", ["tj", "tj-lintas", "nonbrt", "mikrotrans", "tjb", "royaltrans"]]]],
    ];
    // BRT Lintas Koridor mengikuti visibilitas BRT atau filter khusus "tj-lintas", atau tampil saat dipilih/dipratinjau.
    const tjFilter =
      currentMode === "all"
        ? ["any", ["==", ["get", "mode"], "tj"], ["all", ["==", ["get", "mode"], "tj-lintas"], isActiveExpr]]
        : currentMode === "tj"
          ? ["in", ["get", "mode"], ["literal", ["tj", "tj-lintas"]]]
          : currentMode === "tj-lintas"
            ? ["==", ["get", "mode"], "tj-lintas"]
            : ["all", ["in", ["get", "mode"], ["literal", ["tj", "tj-lintas"]]], isActiveExpr];
    const tjbFilter =
      currentMode === "all"
        ? ["in", ["get", "mode"], ["literal", ["tjb", "royaltrans"]]]
        : ["all", modeFilter, ["in", ["get", "mode"], ["literal", ["tjb", "royaltrans"]]]];
    const plangFilter =
      isPlangMode(currentMode)
        ? ["any", ["==", ["get", "mode"], currentMode], isActiveExpr]
        : isActiveExpr;

    map.setFilter("transit-lines-tjb-casing", tjbFilter);
    map.setFilter("transit-lines-tjb", tjbFilter);
    map.setFilter("transit-lines-tj-casing", tjFilter);
    map.setFilter("transit-lines-tj", tjFilter);
    map.setFilter("transit-lines-casing", notBusFilter);
    map.setFilter("transit-lines-main", notBusFilter);
    if (map.getLayer("plang-lines-casing")) {
      map.setFilter("plang-lines-casing", plangFilter);
      map.setFilter("plang-lines", plangFilter);
    }
    syncDirectionArrows();
  }

  function updateLinePaint() {
    if (!map.getLayer("transit-lines-main")) return;

    const dimmed = Boolean(activeRoute || selectedLineId || focusedLineIds);
    const isActiveExpr = computeActiveLineExpr();
    const isHoverExpr =
      hoveredLineId && !dimmed ? ["==", ["get", "id"], hoveredLineId] : false;

    const lineOpacity = dimmed
      ? ["case", isActiveExpr, 1, 0.48]
      : ["case", isHoverExpr, 1, 0.92];
    const casingOpacity = dimmed ? ["case", isActiveExpr, 0.96, 0.52] : 0.92;

    const lineWidth = [
      "case",
      isActiveExpr,
      ["+", ["get", "baseWidth"], 2],
      isHoverExpr,
      ["+", ["get", "baseWidth"], 1.2],
      ["get", "baseWidth"],
    ];
    const casingWidth = [
      "case",
      isActiveExpr,
      ["+", ["get", "casingWidth"], 2.4],
      isHoverExpr,
      ["+", ["get", "casingWidth"], 1.4],
      ["get", "casingWidth"],
    ];

    map.setPaintProperty("transit-lines-tjb-casing", "line-opacity", casingOpacity);
    map.setPaintProperty("transit-lines-tjb-casing", "line-width", casingWidth);
    map.setPaintProperty("transit-lines-tjb", "line-opacity", lineOpacity);
    map.setPaintProperty("transit-lines-tjb", "line-width", lineWidth);
    map.setPaintProperty("transit-lines-tj-casing", "line-opacity", casingOpacity);
    map.setPaintProperty("transit-lines-tj-casing", "line-width", casingWidth);
    map.setPaintProperty("transit-lines-tj", "line-opacity", lineOpacity);
    map.setPaintProperty("transit-lines-tj", "line-width", lineWidth);
    map.setPaintProperty("transit-lines-casing", "line-opacity", casingOpacity);
    map.setPaintProperty("transit-lines-casing", "line-width", casingWidth);
    map.setPaintProperty("transit-lines-main", "line-opacity", lineOpacity);
    map.setPaintProperty("transit-lines-main", "line-width", lineWidth);
    if (map.getLayer("plang-lines-casing")) {
      map.setPaintProperty("plang-lines-casing", "line-opacity", casingOpacity);
      map.setPaintProperty("plang-lines-casing", "line-width", casingWidth);
      map.setPaintProperty("plang-lines", "line-opacity", lineOpacity);
      map.setPaintProperty("plang-lines", "line-width", lineWidth);
    }
  }

  function updateLinePaintAndFilter() {
    updateLineFilters();
    updateLinePaint();
  }

  function updateSimpleHalteLayerFilter() {
    if (!map.getLayer("simple-halte-circle")) return;
    const z = map.getZoom();
    const selectedLineMode = selectedLineId ? lineById[selectedLineId]?.mode : null;
    const focusedSt = focusedStationId ? stationById[focusedStationId] : null;
    const isFocusedSimple = Boolean(focusedSt && isWebGLSimpleHalte(focusedSt.mode));

    const showTjb =
      (currentMode === "tjb" && z >= 12) ||
      selectedLineMode === "tjb" ||
      (currentMode === "all" && z >= 14);
    const showRt =
      (currentMode === "royaltrans" && z >= 11.5) ||
      selectedLineMode === "royaltrans" ||
      (currentMode === "all" && z >= 14);
    const showBsd =
      currentMode === "bsd" ||
      selectedLineMode === "bsd" ||
      (currentMode === "all" && z >= 13);

    const visibleModes = [];
    if (showTjb) visibleModes.push("tjb");
    if (showRt) visibleModes.push("royaltrans");
    if (showBsd) visibleModes.push("bsd");

    let filterExpr = ["==", ["get", "id"], "__none__"];
    if (selectedLineId && isWebGLSimpleHalte(selectedLineMode)) {
      const selLine = lineById[selectedLineId];
      const stopIds = (selLine?.stations || []).filter((sid) => {
        const st = stationById[sid];
        return st && isWebGLSimpleHalte(st.mode);
      });
      filterExpr = stopIds.length
        ? ["in", ["get", "id"], ["literal", stopIds]]
        : ["==", ["get", "mode"], selectedLineMode];
    } else if (visibleModes.length > 0 && isFocusedSimple) {
      filterExpr = [
        "any",
        ["in", ["get", "mode"], ["literal", visibleModes]],
        ["==", ["get", "id"], focusedStationId],
      ];
    } else if (visibleModes.length > 0) {
      filterExpr = ["in", ["get", "mode"], ["literal", visibleModes]];
    } else if (isFocusedSimple) {
      filterExpr = ["==", ["get", "id"], focusedStationId];
    }

    map.setFilter("simple-halte-circle", filterExpr);
    const simpleFocusId = focusedStationId || "";
    map.setPaintProperty("simple-halte-circle", "circle-radius", [
      "interpolate",
      ["linear"],
      ["zoom"],
      11.5,
      ["case", ["==", ["get", "id"], simpleFocusId], 7.5, 3.2],
      14,
      ["case", ["==", ["get", "id"], simpleFocusId], 7.5, 4.5],
      16,
      ["case", ["==", ["get", "id"], simpleFocusId], 7.5, 6],
    ]);
    map.setPaintProperty("simple-halte-circle", "circle-stroke-width", [
      "case",
      ["==", ["get", "id"], focusedStationId || ""],
      3,
      1.8,
    ]);
  }

  function updatePlangLayerFilter() {
    const plangSrc = map.getSource("plang-stops");
    if (!plangSrc || !map.getLayer("plang-stops-circle")) return;
    const z = map.getZoom();
    const selLine = selectedLineId ? lineById[selectedLineId] : null;
    const isLinePreview = Boolean(selLine && isPlangMode(selLine.mode));
    const focusedSt = focusedStationId ? stationById[focusedStationId] : null;
    const isFocusedPlang = Boolean(focusedSt && (focusedSt.isPlang || isPlangMode(focusedSt.mode)));
    const activeRouteStopIds = getActivePlangRouteStopIds();

    let nextKey = "empty";
    let filterExpr = ["==", ["get", "id"], "__none__"];

    if (isLinePreview) {
      const selDir =
        selectedDirectionIdx !== null &&
        Array.isArray(selLine.directions) &&
        selLine.directions.length > 1
          ? selLine.directions[selectedDirectionIdx] || selLine.directions[0]
          : null;
      const sourceStops = selDir ? selDir.stations || [] : selLine.stations || [];
      const stopIds = sourceStops.filter((sid) => {
        const st = stationById[sid];
        return st && (st.isPlang || isPlangMode(st.mode));
      });
      if (stopIds.length) {
        nextKey = `${dataVersion}|${colorVersion}|line:${selectedLineId}|d:${selectedDirectionIdx ?? ""}`;
        if (nextKey !== lastPlangStopsKey) {
          lastPlangStopsKey = nextKey;
          plangSrc.setData(buildPlangStopsGeoJson({ stopIds: new Set(stopIds) }));
        }
        filterExpr = true;
      }
    } else if (isFocusedPlang) {
      nextKey = `${dataVersion}|${colorVersion}|st:${focusedStationId}`;
      if (nextKey !== lastPlangStopsKey) {
        lastPlangStopsKey = nextKey;
        plangSrc.setData(buildPlangStopsGeoJson({ stopIds: new Set([focusedStationId]) }));
      }
      filterExpr = true;
    } else if (activeRouteStopIds.length > 0) {
      nextKey = `${dataVersion}|${colorVersion}|route:${activeRouteStopIds.join(",")}`;
      if (nextKey !== lastPlangStopsKey) {
        lastPlangStopsKey = nextKey;
        plangSrc.setData(buildPlangStopsGeoJson({ stopIds: new Set(activeRouteStopIds) }));
      }
      filterExpr = true;
    } else if (isPlangMode(currentMode) && z >= 14.5) {
      nextKey = `${dataVersion}|${colorVersion}|mode:${currentMode}`;
      if (nextKey !== lastPlangStopsKey) {
        lastPlangStopsKey = nextKey;
        plangSrc.setData(buildPlangStopsGeoJson({ plangMode: currentMode }));
      }
      filterExpr = ["==", ["get", "mode"], currentMode];
    }

    if (nextKey === "empty" && lastPlangStopsKey !== "empty") {
      lastPlangStopsKey = "empty";
      plangSrc.setData(EMPTY_FC);
    }
    map.setFilter("plang-stops-circle", filterExpr);
  }

  function computeRouteStopsKey(route) {
    if (!route || !Array.isArray(route.legs) || !route.legs.length) return "empty";
    const stopSig = route.legs
      .filter((l) => l.type === "ride")
      .map((l) => `${l.line?.id || ""}:${(l.stops || []).map((s) => s?.id || "").join(",")}`)
      .join("|");
    return `${colorVersion}|${route.from?.id || ""}|${route.to?.id || ""}|${stopSig}`;
  }

  function syncRouteSource({ forceStops = false } = {}) {
    const lineSrc = map.getSource("active-route-lines");
    const stopSrc = map.getSource("active-route-stops");
    if (!lineSrc || !stopSrc) return null;
    const nextStopsKey = computeRouteStopsKey(activeRoute);
    const shouldUpdateStops = forceStops || nextStopsKey !== cachedRouteStopsKey;
    const built = buildRouteGeoJson(activeRoute, userLocState, { includeStops: shouldUpdateStops });
    lineSrc.setData(built.lines);
    if (shouldUpdateStops) {
      cachedRouteStopsKey = nextStopsKey;
      stopSrc.setData(built.stops);
    }
    return built.derivedHeading;
  }

  function syncUserLocationHeading() {
    if (!userLocationHeadingEl) return;
    if (userLocState && Number.isFinite(userLocState.heading)) {
      const relTarget = userLocState.heading - (map.getBearing?.() || 0);
      unwrappedGpsHeadingDeg = unwrapAngleDeg(unwrappedGpsHeadingDeg, relTarget);
      userLocationHeadingEl.style.opacity = "1";
      userLocationHeadingEl.style.transform = `rotate(${Math.round(unwrappedGpsHeadingDeg)}deg)`;
    } else {
      unwrappedGpsHeadingDeg = null;
      userLocationHeadingEl.style.opacity = "0";
    }
  }

  function syncUserLocationMarker() {
    if (!userLocState) {
      if (userLocationMarker) {
        userLocationMarker.remove();
        userLocationMarker = null;
        userLocationEl = null;
        userLocationHeadingEl = null;
        unwrappedGpsHeadingDeg = null;
      }
      return;
    }
    if (!userLocationEl) {
      const el = document.createElement("div");
      el.className = "ptj-gps-marker";
      el.style.zIndex = "130";
      el.style.pointerEvents = "none";
      el.innerHTML = `
        <span class="ptj-gps-pulse" aria-hidden="true"></span>
        <span class="ptj-gps-heading" aria-hidden="true"></span>
        <span class="ptj-gps-core" aria-hidden="true"></span>
      `;
      userLocationEl = el;
      userLocationHeadingEl = el.querySelector(".ptj-gps-heading");
      userLocationMarker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([userLocState.lng, userLocState.lat])
        .addTo(map);
    } else {
      userLocationMarker.setLngLat([userLocState.lng, userLocState.lat]);
    }
    userLocationEl.classList.toggle("is-low-accuracy", Boolean(userLocState.lowAccuracy));
    syncUserLocationHeading();
  }

  function syncUserLocationSource({ forceAcc = false } = {}) {
    const accSrc = map.getSource("user-location-acc");
    if (accSrc) {
      if (!userLocState) {
        if (forceAcc || lastAccState !== null) {
          lastAccState = null;
          accSrc.setData(EMPTY_FC);
        }
      } else {
        const radius = Number.isFinite(userLocState.accuracy)
          ? Math.max(10, userLocState.accuracy)
          : 50;
        const lowAcc = Boolean(userLocState.lowAccuracy);
        const snapped = Boolean(userLocState.snapped);
        const prev = lastAccState;
        const movedMeters = prev
          ? Math.hypot(
              (userLocState.lat - prev.lat) * 111320,
              (userLocState.lng - prev.lng) * 110600
            )
          : Infinity;
        const needsAccUpdate =
          forceAcc ||
          !prev ||
          prev.colorVersion !== colorVersion ||
          prev.lowAccuracy !== lowAcc ||
          prev.snapped !== snapped ||
          Math.abs(radius - prev.radius) >= 1.5 ||
          movedMeters >= 1.5;
        if (needsAccUpdate) {
          lastAccState = {
            lat: userLocState.lat,
            lng: userLocState.lng,
            radius,
            lowAccuracy: lowAcc,
            snapped,
            colorVersion,
          };
          accSrc.setData(buildUserLocationGeoJson(userLocState));
        }
        if (map.getLayer("user-location-acc-line") && lastAccDashed !== lowAcc) {
          lastAccDashed = lowAcc;
          map.setPaintProperty(
            "user-location-acc-line",
            "line-dasharray",
            lowAcc ? [2, 2] : [1, 0]
          );
        }
      }
    }
    syncUserLocationMarker();
  }

  function attachTransitLayers() {
    styleLoaded = true;
    if (!usingOfflineFallback) {
      notifiedOfflineFallback = false;
    }
    tune3DBuildings();
    if (map.getSource("transit-lines")) {
      updateLinePaintAndFilter();
      return;
    }

    const bg = resolveWebGLColor("--background");
    const lineData = buildLinesGeoJson({ onlyPlang: false });
    const coreLineCount = (currentData.lines || []).reduce((n, l) => n + (isPlangMode(l.mode) ? 0 : 1), 0);
    lastCoreLinesKey = `${colorVersion}|c:${coreLineCount}`;
    lastPlangLinesKey = "empty";
    lastPlangStopsKey = "empty";

    map.addSource("transit-lines", { type: "geojson", data: lineData });
    map.addSource("plang-lines", { type: "geojson", data: EMPTY_FC });

    map.addLayer({
      id: "plang-lines-casing",
      type: "line",
      source: "plang-lines",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": bg,
        "line-width": ["get", "casingWidth"],
        "line-opacity": 0.9,
      },
    });

    map.addLayer({
      id: "plang-lines",
      type: "line",
      source: "plang-lines",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-width": ["get", "baseWidth"],
        "line-opacity": 0.9,
      },
    });

    map.addLayer({
      id: "transit-lines-tjb-casing",
      type: "line",
      source: "transit-lines",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": bg,
        "line-width": ["get", "casingWidth"],
        "line-opacity": 0.9,
      },
    });

    map.addLayer({
      id: "transit-lines-tjb",
      type: "line",
      source: "transit-lines",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-width": ["get", "baseWidth"],
        "line-opacity": 0.9,
      },
    });

    map.addLayer({
      id: "transit-lines-tj-casing",
      type: "line",
      source: "transit-lines",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": bg,
        "line-width": ["get", "casingWidth"],
        "line-opacity": 0.9,
      },
    });

    map.addLayer({
      id: "transit-lines-tj",
      type: "line",
      source: "transit-lines",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-width": ["get", "baseWidth"],
        "line-opacity": 0.9,
      },
    });

    map.addLayer({
      id: "transit-lines-casing",
      type: "line",
      source: "transit-lines",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": bg,
        "line-width": ["get", "casingWidth"],
        "line-opacity": 0.9,
      },
    });

    map.addLayer({
      id: "transit-lines-main",
      type: "line",
      source: "transit-lines",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-width": ["get", "baseWidth"],
        "line-opacity": 0.9,
      },
    });

    // Layer WebGL circle untuk halte sederhana (tjb, royaltrans, bsd) & plang Non-BRT/Mikrotrans (tanpa DOM Marker)
    map.addSource("simple-halte-stops", { type: "geojson", data: buildSimpleHalteStopsGeoJson() });
    map.addLayer({
      id: "simple-halte-circle",
      type: "circle",
      source: "simple-halte-stops",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 11.5, 3.2, 14, 4.5, 16, 6],
        "circle-color": ["get", "color"],
        "circle-stroke-width": 1.8,
        "circle-stroke-color": ["get", "stroke"],
        "circle-opacity": 0.95,
      },
    });

    map.addSource("plang-stops", { type: "geojson", data: EMPTY_FC });
    map.addLayer({
      id: "plang-stops-circle",
      type: "circle",
      source: "plang-stops",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 2.4, 14.5, 3.2, 16, 4.2],
        "circle-color": ["get", "color"],
        "circle-stroke-width": 1.4,
        "circle-stroke-color": ["get", "stroke"],
        "circle-opacity": 0.9,
      },
    });

    ensureRouteArrowImage();
    map.addSource("route-direction-arrows-src", { type: "geojson", data: EMPTY_FC });
    map.addLayer({
      id: "route-direction-arrows",
      type: "symbol",
      source: "route-direction-arrows-src",
      layout: {
        visibility: "none",
        "symbol-placement": "line",
        "symbol-spacing": 90,
        "icon-image": "route-arrow",
        "icon-size": 0.75,
        "icon-rotation-alignment": "map",
        "icon-allow-overlap": true,
      },
    });
    const routeData = buildRouteGeoJson(activeRoute, userLocState);
    map.addSource("active-route-lines", { type: "geojson", data: routeData.lines });
    map.addSource("active-route-stops", { type: "geojson", data: routeData.stops });
    cachedRouteStopsKey = computeRouteStopsKey(activeRoute);

    map.addLayer({
      id: "active-route-casing",
      type: "line",
      source: "active-route-lines",
      filter: ["in", ["get", "kind"], ["literal", ["ride", "ride-passed"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": bg,
        "line-width": ["case", ["==", ["get", "kind"], "ride-passed"], 7.5, 11],
        "line-opacity": ["case", ["==", ["get", "kind"], "ride-passed"], 0.5, 0.95],
      },
    });

    map.addLayer({
      id: "active-route-passed",
      type: "line",
      source: "active-route-lines",
      filter: ["==", ["get", "kind"], "ride-passed"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-width": 4.5,
        "line-opacity": 0.35,
      },
    });

    map.addLayer({
      id: "active-route-ride",
      type: "line",
      source: "active-route-lines",
      filter: ["==", ["get", "kind"], "ride"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-width": 7,
        "line-opacity": 1,
      },
    });

    map.addLayer({
      id: "active-route-arrows",
      type: "symbol",
      source: "active-route-lines",
      filter: ["==", ["get", "kind"], "ride"],
      layout: {
        "symbol-placement": "line",
        "symbol-spacing": 80,
        "icon-image": "ptj-route-arrow",
        "icon-size": 0.85,
        "icon-rotation-alignment": "map",
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
      },
      paint: {
        "icon-opacity": 0.92,
      },
    });

    map.addLayer({
      id: "active-route-walk",
      type: "line",
      source: "active-route-lines",
      filter: ["==", ["get", "kind"], "walk"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-width": 4,
        "line-opacity": 0.75,
        "line-dasharray": [1, 1.8],
      },
    });

    map.addLayer({
      id: "active-route-stops",
      type: "circle",
      source: "active-route-stops",
      paint: {
        "circle-radius": 3,
        "circle-color": ["get", "fill"],
        "circle-stroke-width": 1.6,
        "circle-stroke-color": ["get", "stroke"],
      },
    });

    map.addSource("user-location-acc", { type: "geojson", data: buildUserLocationGeoJson(userLocState) });
    lastAccState = userLocState
      ? {
          lat: userLocState.lat,
          lng: userLocState.lng,
          radius: Number.isFinite(userLocState.accuracy) ? Math.max(10, userLocState.accuracy) : 50,
          lowAccuracy: Boolean(userLocState.lowAccuracy),
          snapped: Boolean(userLocState.snapped),
          colorVersion,
        }
      : null;
    lastAccDashed = Boolean(userLocState?.lowAccuracy);

    map.addLayer({
      id: "user-location-acc-fill",
      type: "fill",
      source: "user-location-acc",
      paint: {
        "fill-color": ["get", "stroke"],
        "fill-opacity": ["get", "fillOpacity"],
      },
    });

    map.addLayer({
      id: "user-location-acc-line",
      type: "line",
      source: "user-location-acc",
      paint: {
        "line-color": ["get", "stroke"],
        "line-width": 1.2,
        "line-opacity": 0.6,
        "line-dasharray": lastAccDashed ? [2, 2] : [1, 0],
      },
    });

    updateLinePaintAndFilter();
    updateSimpleHalteLayerFilter();
    updatePlangLayerFilter();
  }

  function buildPopup(st) {
    const meta = MODE_META[st.mode] || MODE_META.tj;
    const isOperational = isStationOperational(st);
    const oneWay = getStationOneWayInfo(st);
    const topo = stationMeta[st.id];
    const lines = (st.lines || []).map((id) => lineById[id]).filter(Boolean);
    const kindLabel =
      meta.kind === "halte"
        ? "Halte"
        : !isOperational
          ? "Stasiun"
          : topo?.isTransit
            ? "Stasiun transit"
            : topo?.isTerminus
              ? "Stasiun awal/akhir"
              : "Stasiun";
    const sub = !isOperational
      ? `${kindLabel} · Belum beroperasi`
      : lines.length
        ? `${kindLabel} · ${lines.length} jalur${topo?.isTransit ? " (dalam stasiun)" : ""}`
        : kindLabel;
    const connectNote =
      isOperational && topo?.connectNames?.length
        ? `Sambungan jalan kaki: ${topo.connectNames.join(", ")}`
        : "";
    const inactiveNote = !isOperational
      ? "Belum melayani naik-turun penumpang (kereta melintas tanpa berhenti)"
      : "";
    const oneWayHtml = oneWay
      ? `<div class="ptj-popup-oneway-note" role="note">
          <span class="ptj-popup-oneway-badge">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            ${escapeHtml(oneWay.shortTag || "1 arah")}
          </span>
          <span class="ptj-popup-oneway-text">${escapeHtml(oneWay.summary)}</span>
        </div>`
      : "";
    const codes = getStationCodes(st);

    const ringItems = [];
    const seenLineIds = new Set();
    for (const c of codes) {
      seenLineIds.add(c.lineId);
      const l = lineById[c.lineId];
      const lineTitle = l ? `${getLineDisplayName(l)} (${c.code})` : `${c.visual.name} (${c.code})`;
      ringItems.push({
        lineId: c.lineId,
        prefix: c.prefix,
        number: c.number,
        code: c.code,
        varName: c.visual.varName,
        isSquare: c.visual.shape === "square",
        isFilled: Boolean(c.visual.filled),
        title: lineTitle,
      });
    }
    for (const l of lines) {
      if (seenLineIds.has(l.id)) continue;
      seenLineIds.add(l.id);
      const vis = getLineVisual(l, l.mode);
      ringItems.push({
        lineId: l.id,
        prefix: "",
        number: "",
        code: vis.code,
        varName: vis.varName,
        isSquare: vis.shape === "square",
        isFilled: Boolean(vis.filled),
        title: getLineDisplayName(l),
      });
    }

    const maxRings = 4;
    const visibleRings =
      ringItems.length <= maxRings + 1 ? ringItems : ringItems.slice(0, maxRings);
    const extraCount = Math.max(0, ringItems.length - visibleRings.length);

    const ringsHtml = [
      ...visibleRings.map((r) => {
        const shapeCls = r.isSquare ? " ptj-popup-ring--square" : "";
        const filledCls = r.isFilled && isOperational ? " ptj-popup-ring--filled" : "";
        const inactiveCls = !isOperational ? " ptj-popup-ring--inactive" : "";
        const borderVar = safeCssVar(isOperational ? r.varName : "--muted-foreground");
        const colorStyle =
          r.isFilled && isOperational
            ? `border-color:var(${borderVar});background:var(${borderVar})`
            : `border-color:var(${borderVar})`;
        const jakMatch = String(r.code || "").match(/^JAK\.?(.+)$/i);
        const inner =
          r.prefix && r.number !== undefined
            ? `<span class="ptj-popup-ring-prefix">${escapeHtml(r.prefix)}</span><span class="ptj-popup-ring-num">${
                r.number ? escapeHtml(r.number) : "&nbsp;"
              }</span>`
            : jakMatch
              ? `<span class="ptj-popup-ring-prefix">JAK</span><span class="ptj-popup-ring-num">${escapeHtml(
                  jakMatch[1]
                )}</span>`
              : `<span class="ptj-popup-ring-code">${escapeHtml(String(r.code).slice(0, 4))}</span>`;
        return `<button type="button" class="ptj-popup-ring${shapeCls}${filledCls}${inactiveCls}" data-line="${escapeHtml(
          r.lineId
        )}" title="${escapeHtml(r.title)}" aria-label="${escapeHtml(
          r.title
        )}" style="${colorStyle}">${inner}</button>`;
      }),
      ...(extraCount > 0
        ? [
            `<span class="ptj-popup-ring ptj-popup-ring--more" title="${extraCount} jalur lainnya">+${extraCount}</span>`,
          ]
        : []),
    ].join("");

    return `
      <div class="ptj-popup">
        <div class="ptj-popup-head">
          <div class="ptj-popup-title-wrap">
            <div class="ptj-popup-name">${escapeHtml(st.name)}</div>
            <div class="ptj-popup-sub">${escapeHtml(sub)}</div>
            ${connectNote ? `<div class="ptj-popup-connect">${escapeHtml(connectNote)}</div>` : ""}
            ${inactiveNote ? `<div class="ptj-popup-inactive-note">${escapeHtml(inactiveNote)}</div>` : ""}
            ${oneWayHtml}
          </div>
          ${ringsHtml ? `<div class="ptj-popup-rings">${ringsHtml}</div>` : ""}
        </div>
        ${
          isOperational
            ? `<div class="ptj-popup-route-btns">
          <button type="button" class="ptj-popup-btn" data-origin="${escapeHtml(st.id)}">Dari sini</button>
          <button type="button" class="ptj-popup-btn" data-dest="${escapeHtml(st.id)}">Ke sini</button>
        </div>`
            : ""
        }
        <div class="ptj-popup-actions">
          <button type="button" class="ptj-popup-btn ptj-popup-btn--primary" data-sched="${escapeHtml(st.id)}">${
            isOperational && !isBusMode(st.mode) ? "Jadwal" : "Detail"
          }</button>
        </div>
      </div>`;
  }

  function bindPopupActions(root) {
    const popupEl = root?.querySelector(".ptj-popup");
    if (!popupEl || popupEl.dataset.bound) return;
    popupEl.dataset.bound = "1";

    popupEl.addEventListener("click", (ev) => {
      const btn = ev.target.closest("button");
      if (!btn) return;
      if (btn.dataset.line) {
        callbacks.onSelectLine?.(btn.dataset.line);
        closePopup();
      } else if (btn.dataset.sched) {
        callbacks.onSelectStation?.(btn.dataset.sched);
        closePopup();
      } else if (btn.dataset.origin) {
        callbacks.onSetOrigin?.(btn.dataset.origin);
        closePopup();
      } else if (btn.dataset.dest) {
        callbacks.onSetDest?.(btn.dataset.dest);
        closePopup();
      }
    });
  }

  function openStationPopup(st) {
    closePopup();
    const popup = new maplibregl.Popup({
      maxWidth: "310px",
      closeButton: true,
      offset: 14,
      className: "ptj-station-popup",
    })
      .setLngLat([st.lng, st.lat])
      .setHTML(buildPopup(st))
      .addTo(map);
    activePopup = popup;
    callbacks.onPopupChange?.(true);
    bindPopupActions(popup.getElement());
    popup.on("close", () => {
      if (activePopup === popup) {
        activePopup = null;
        callbacks.onPopupChange?.(false);
      }
    });
  }

  // Bangun marker stasiun rel, Kalayang & halte BRT TransJakarta (DOM Marker bertahan saat setBasemap / setStyle).
  // Halte BRT (`tj`) di-mount/unmount malas via `marker.addTo(map)` / `marker.remove()` berbasis zoomBucket agar tetap 60 FPS.
  // Halte sederhana (`tjb`, `royaltrans`, `bsd`) & plang Non-BRT/Mikrotrans tetap di WebGL circle layer.
  for (const st of currentData.stations || []) {
    if (st.isPlang || isPlangMode(st.mode) || isWebGLSimpleHalte(st.mode)) {
      continue;
    }
    const meta = MODE_META[st.mode] || MODE_META.tj;
    const isHalte = meta.kind === "halte";
    const isOperational = isStationOperational(st);
    const oneWay = getStationOneWayInfo(st);
    const topo = stationMeta[st.id] || {
      role: isOperational ? "regular" : "inactive",
      isOperational,
      isTransit: false,
      isTerminus: false,
      isConnecting: false,
      dots: [{ varName: meta.varName || "--muted-foreground" }],
      primaryVar: isOperational ? meta.varName || "--muted-foreground" : "--muted-foreground",
    };

    let markerHtml;
    let zOff = 10;

    if (isHalte) {
      if (st.mode === "tj") {
        zOff = 8;
        const tjCodes = getStationCodes(st).slice(0, 3);
        if (tjCodes.length > 0) {
          const renderTjBadge = (c) => {
            const pre = escapeHtml(c.prefix || "");
            const num = escapeHtml(c.number || "");
            const badgeVar = safeCssVar(c.visual?.varName || topo.primaryVar);
            return `<span class="ptj-stn-badge ptj-stn-badge--filled" style="--ptj-badge-color:var(${badgeVar})"><span class="ptj-stn-prefix">${pre}</span><span class="ptj-stn-num">${num}</span></span>`;
          };
          markerHtml =
            tjCodes.length >= 2
              ? `<div class="ptj-stn ptj-stn--transit ptj-stn--transit-tj">${tjCodes.map(renderTjBadge).join("")}</div>`
              : `<div class="ptj-stn ptj-stn--coded">${renderTjBadge(tjCodes[0])}</div>`;
        } else {
          const markerVar = safeCssVar(topo.primaryVar);
          markerHtml = `<div class="ptj-stn ptj-stn--halte-tj" style="--ptj-marker-color:var(${markerVar})"></div>`;
        }
      } else {
        const iconPath = escapeHtml(getModeIconPath(st.mode));
        const markerVar = safeCssVar(topo.primaryVar);
        markerHtml = `<div class="ptj-map-icon ptj-map-icon--halte" style="--ptj-marker-color:var(${markerVar});background:var(${markerVar})"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${iconPath}"/></svg></div>`;
      }
    } else if (!isOperational) {
      zOff = 5;
      markerHtml = `<div class="ptj-stn ptj-stn--inactive"></div>`;
    } else {
      const codes = getStationCodes(st).slice(0, 3);
      const renderCodeBadge = (c) => {
        const sq = c.visual?.shape === "square" ? " ptj-stn-badge--square" : "";
        const pre = escapeHtml(c.prefix || "");
        const num = escapeHtml(c.number || "");
        const badgeVar = safeCssVar(c.visual?.varName || topo.primaryVar);
        return `<span class="ptj-stn-badge${sq}" style="--ptj-badge-color:var(${badgeVar})"><span class="ptj-stn-prefix">${pre}</span><span class="ptj-stn-num">${num}</span></span>`;
      };

      if (codes.length >= 2) {
        zOff = 30;
        markerHtml = `<div class="ptj-stn ptj-stn--transit${
          topo.isTerminus ? " ptj-stn--terminus-hub" : ""
        }">${codes.map(renderCodeBadge).join("")}</div>`;
      } else if (codes.length === 1) {
        zOff = topo.isTerminus ? 20 : 12;
        markerHtml = `<div class="ptj-stn ptj-stn--coded${
          topo.isTerminus ? " ptj-stn--terminus" : ""
        }">${renderCodeBadge(codes[0])}</div>`;
      } else if (topo.isTransit) {
        const dots = topo.dots.slice(0, 3);
        const dotsHtml = dots
          .map((d) => `<span class="ptj-stn-dot" style="background:var(${safeCssVar(d.varName)})"></span>`)
          .join("");
        zOff = 30;
        markerHtml = `<div class="ptj-stn ptj-stn--transit">${dotsHtml}</div>`;
      } else {
        const markerVar = safeCssVar(topo.primaryVar);
        markerHtml = `<div class="ptj-stn ptj-stn--regular" style="--ptj-marker-color:var(${markerVar})"></div>`;
      }
    }

    const roleCls = `station--${topo.role}${topo.isConnecting ? " station--connecting" : ""}${
      oneWay ? " station--one-way" : ""
    }`;
    const el = document.createElement("div");
    el.className = `station-marker station--${st.mode} ${roleCls}`;
    el.style.zIndex = String(zOff);
    el.setAttribute("role", "button");
    el.setAttribute("tabindex", "0");
    el.setAttribute(
      "aria-label",
      !isOperational
        ? `${st.name} (belum beroperasi)`
        : oneWay
          ? `${st.name} (${oneWay.shortTag || "1 arah"} — ${oneWay.summary})`
          : st.name
    );

    const oneWayArrowHtml = oneWay
      ? `<span class="ptj-stn-oneway-arrow" style="--ptj-oneway-rot:${
          Number.isFinite(oneWay.bearingDeg) ? oneWay.bearingDeg - 90 : 0
        }deg" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></span>`
      : "";
    const oneWayTagHtml = oneWay
      ? `<span class="ptj-stn-oneway-tag">${escapeHtml(oneWay.shortTag || "1 arah")}</span>`
      : "";

    const labelCls = !isOperational
      ? "station-label station-label--inactive"
      : topo.isTransit
        ? "station-label station-label--transit"
        : "station-label";
    const labelHtml = !isHalte
      ? `<span class="${labelCls}">${escapeHtml(
          isOperational ? st.name : `${st.name} (belum beroperasi)`
        )}${oneWayTagHtml}</span>`
      : "";
    el.innerHTML = `${markerHtml}${oneWayArrowHtml}${labelHtml}`;

    const handleActivate = (ev) => {
      ev.stopPropagation();
      if (!isMobile()) openStationPopup(st);
      else closePopup();
      callbacks.onSelectStation?.(st.id, { fromMap: true });
    };

    el.addEventListener("click", handleActivate);
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        handleActivate(ev);
      }
    });

    el.addEventListener("mouseenter", () => {
      // Halte selalu tampilkan tooltip hover; stasiun rel tampilkan tooltip saat label disembunyikan (zoom < 14).
      if (isHalte || map.getZoom() < 14) {
        showHoverTooltip([st.lng, st.lat], st.name);
      }
    });
    el.addEventListener("mouseleave", hideHoverTooltip);

    const shouldAttachNow = st.mode !== "tj";
    const marker = new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat([
      st.lng,
      st.lat,
    ]);
    if (shouldAttachNow) marker.addTo(map);

    stationEntries[st.id] = {
      marker,
      el,
      isHalte,
      mode: st.mode,
      baseZ: zOff,
      mounted: shouldAttachNow,
    };
  }

  function updateMarkerVisibility() {
    const z = map.getZoom();
    const selectedLineMode = selectedLineId ? lineById[selectedLineId]?.mode : null;
    const forceTjHalte =
      currentMode === "bsd" ||
      (selectedLineId &&
        (selectedLineMode === "tj" ||
          selectedLineMode === "tj-lintas" ||
          selectedLineMode === "bsd"));
    const showTjHalte =
      z >= 13 ||
      ((currentMode === "tj" || currentMode === "tj-lintas") && z >= 12) ||
      forceTjHalte;

    for (const entry of Object.values(stationEntries)) {
      const isRelatedBrt =
        entry.mode === "tj" &&
        entry.el.classList.contains("is-related") &&
        (selectedLineMode === "tj-lintas" ||
          selectedLineMode === "nonbrt" ||
          selectedLineMode === "mikrotrans");
      const modeOk =
        currentMode === "all" ||
        entry.mode === currentMode ||
        (currentMode === "tj-lintas" && entry.mode === "tj") ||
        isRelatedBrt;
      const halteOk =
        !entry.isHalte ||
        entry.el.classList.contains("is-focused") ||
        isRelatedBrt ||
        showTjHalte;
      const visible = modeOk && halteOk;

      if (entry.mode === "tj") {
        if (visible && !entry.mounted) {
          entry.marker.addTo(map);
          entry.mounted = true;
        } else if (!visible && entry.mounted) {
          entry.marker.remove();
          entry.mounted = false;
        }
        entry.el.style.display = visible ? "" : "none";
      } else {
        entry.el.style.display = visible ? "" : "none";
      }
    }
  }

  function getZoomBucket(z) {
    if (z < 11.5) return 0;
    if (z < 12) return 1;
    if (z < 13) return 2;
    if (z < 14) return 3;
    if (z < 14.5) return 4;
    return 5;
  }

  function updateZoomDependent(force = false) {
    const z = map.getZoom();
    const bucket = getZoomBucket(z);
    const stateKey = `${bucket}|${currentMode}|${selectedLineId || ""}|${selectedDirectionIdx ?? ""}|${focusedStationId || ""}|${activeRoute ? 1 : 0}`;
    if (!force && stateKey === lastZoomStateKey) return;
    lastZoomStateKey = stateKey;

    container.classList.toggle("map-zoom-compact", z <= 12);
    container.classList.toggle("map-zoom-mid", z > 12 && z < 14);
    container.classList.toggle("show-station-labels", z >= 14);
    updateMarkerVisibility();
    updateSimpleHalteLayerFilter();
    updatePlangLayerFilter();
  }

  function emitViewChange() {
    const is3D = map.getPitch() >= 15;
    const bearing = Math.round(map.getBearing());
    const wantBuildings = is3D || targetPitch >= 15;
    if (wantBuildings !== buildings3DVisible) {
      sync3DBuildingsVisibility(wantBuildings);
    }
    if (is3D !== lastViewIs3D || bearing !== lastViewBearing) {
      lastViewIs3D = is3D;
      lastViewBearing = bearing;
      callbacks.onViewChange?.({ is3D, bearing });
    }
  }

  // Event interaksi layer WebGL (klik & hover plang/halte circle + jalur transit + rute aktif)
  const stopCircleLayerIds = ["plang-stops-circle", "simple-halte-circle"];
  const routeLayerIds = ["active-route-stops", "active-route-ride", "active-route-walk"];
  const lineLayerIds = ["transit-lines-main", "transit-lines-tj", "transit-lines-tjb", "plang-lines"];
  const allHoverLayerIds = [...stopCircleLayerIds, ...routeLayerIds, ...lineLayerIds];

  function queryHitBox(pt, ev) {
    const orig = ev?.originalEvent;
    const isCoarse =
      orig?.pointerType === "touch" ||
      Boolean(orig?.type && orig.type.startsWith("touch")) ||
      Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    const pad = isCoarse ? 16 : 8;
    return [
      [pt.x - pad, pt.y - pad],
      [pt.x + pad, pt.y + pad],
    ];
  }

  map.on("click", (e) => {
    const hitBox = queryHitBox(e.point, e);
    const stopLayers = stopCircleLayerIds.filter((id) => map.getLayer(id));
    if (stopLayers.length) {
      const stopHits = map.queryRenderedFeatures(hitBox, { layers: stopLayers });
      if (stopHits.length) {
        const stopId = stopHits[0].properties?.id;
        const st = stopId ? stationById[stopId] : null;
        if (st) {
          if (!isMobile()) openStationPopup(st);
          else closePopup();
          callbacks.onSelectStation?.(st.id, { fromMap: true });
          return;
        }
      }
    }
    const hits = map.queryRenderedFeatures(hitBox, {
      layers: lineLayerIds.filter((id) => map.getLayer(id)),
    });
    if (hits.length) {
      const lineId = hits[0].properties?.id;
      if (lineId) callbacks.onSelectLine?.(lineId, { fromMap: true });
    }
  });

  function processMouseMove() {
    mouseRafId = null;
    const e = pendingMouseEvent;
    pendingMouseEvent = null;
    if (!e) return;

    const queryLayers = allHoverLayerIds.filter((id) => map.getLayer(id));
    if (!queryLayers.length) return;

    const hits = map.queryRenderedFeatures(queryHitBox(e.point, e), { layers: queryLayers });
    if (hits.length) {
      let stopHit = null;
      let routeHit = null;
      let lineHit = null;
      for (const h of hits) {
        const lid = h.layer?.id;
        if (!stopHit && (lid === "plang-stops-circle" || lid === "simple-halte-circle")) {
          stopHit = h;
          break;
        }
        if (!routeHit && (lid === "active-route-stops" || lid === "active-route-ride" || lid === "active-route-walk")) {
          routeHit = h;
        } else if (!lineHit) {
          lineHit = h;
        }
      }

      if (stopHit) {
        const props = stopHit.properties || {};
        map.getCanvas().style.cursor = "pointer";
        if (props.name) showHoverTooltip(e.lngLat, props.name);
        if (hoveredLineId) {
          hoveredLineId = null;
          updateLinePaint();
        }
        return;
      }

      if (routeHit) {
        const props = routeHit.properties || {};
        map.getCanvas().style.cursor = "pointer";
        const txt = props.name || props.label;
        if (txt) showHoverTooltip(e.lngLat, txt);
        if (hoveredLineId) {
          hoveredLineId = null;
          updateLinePaint();
        }
        return;
      }

      if (lineHit) {
        const props = lineHit.properties || {};
        map.getCanvas().style.cursor = "pointer";
        if (props.name) showHoverTooltip(e.lngLat, props.name);
        if (hoveredLineId !== props.id) {
          hoveredLineId = props.id || null;
          updateLinePaint();
        }
        return;
      }
    }

    map.getCanvas().style.cursor = "";
    hideHoverTooltip();
    if (hoveredLineId) {
      hoveredLineId = null;
      updateLinePaint();
    }
  }

  map.on("mousemove", (e) => {
    pendingMouseEvent = e;
    if (!mouseRafId) {
      mouseRafId = requestAnimationFrame(processMouseMove);
    }
  });

  map.on("mouseout", () => {
    pendingMouseEvent = null;
    if (mouseRafId) {
      cancelAnimationFrame(mouseRafId);
      mouseRafId = null;
    }
    map.getCanvas().style.cursor = "";
    hideHoverTooltip();
    if (hoveredLineId) {
      hoveredLineId = null;
      updateLinePaint();
    }
  });

  function activateOfflineFallback() {
    if (usingOfflineFallback) return;
    usingOfflineFallback = true;
    styleLoaded = false;
    map.setStyle(makeOfflineFallbackStyle(), { diff: false });
    if (!notifiedOfflineFallback) {
      notifiedOfflineFallback = true;
      callbacks.onBasemapFallback?.({ basemap: currentBasemap });
    }
  }

  map.on("error", (ev) => {
    const err = ev?.error || ev;
    callbacks.onMapError?.(err);
    const isOfflineOsmTileError =
      currentBasemap === "osm" &&
      ev?.sourceId === "ptj-raster" &&
      typeof navigator !== "undefined" &&
      navigator.onLine === false;
    if (!usingOfflineFallback && (!styleLoaded || isOfflineOsmTileError)) {
      activateOfflineFallback();
    }
  });

  map.on("style.load", attachTransitLayers);
  map.on("zoom", () => updateZoomDependent(false));
  map.on("pitch", (e) => {
    if (e?.originalEvent) targetPitch = map.getPitch() >= 15 ? map.getPitch() : 0;
    emitViewChange();
  });
  map.on("rotate", () => {
    syncUserLocationHeading();
    emitViewChange();
  });
  map.on("moveend", emitViewChange);
  map.on("dragstart", (e) => {
    if (e?.originalEvent) {
      callbacks.onMapDragStart?.();
      callbacks.onMapUserInteract?.();
    }
  });
  map.on("dragend", (e) => {
    if (e?.originalEvent) callbacks.onMapUserInteract?.();
  });
  map.on("zoomstart", (e) => {
    if (e?.originalEvent) {
      callbacks.onMapDragStart?.();
      callbacks.onMapUserInteract?.();
    }
  });
  map.on("zoomend", (e) => {
    if (e?.originalEvent) callbacks.onMapUserInteract?.();
  });
  updateZoomDependent(true);

  function fitPoints(points, { maxZoom = 15 } = {}) {
    if (!points.length) return;
    const bounds = new maplibregl.LngLatBounds();
    for (const pt of points) bounds.extend(pt);
    if (bounds.isEmpty()) return;
    map.fitBounds(bounds, {
      padding: {
        top: 68,
        left: 48,
        right: 48,
        bottom: isMobile() ? 240 : 68,
      },
      duration: animMs(550),
      maxZoom,
    });
  }

  function setBasemap(kind) {
    const resolved = BASEMAPS[kind] ? kind : "light";
    if (currentBasemap === resolved && !usingOfflineFallback) return;
    currentBasemap = resolved;
    usingOfflineFallback = false;
    styleLoaded = false;
    const cfg = BASEMAPS[resolved];
    map.setStyle(cfg.url || cfg.getStyle(), { diff: false });
  }

  function refreshColors() {
    colorCache.clear();
    colorVersion++;
    const bg = resolveWebGLColor("--background");
    if (map.getLayer("ptj-fallback-bg")) {
      map.setPaintProperty("ptj-fallback-bg", "background-color", bg);
    }
    const src = map.getSource("transit-lines");
    if (src) {
      const coreData = buildLinesGeoJson({ onlyPlang: false });
      const coreLineCount = (currentData.lines || []).reduce((n, l) => n + (isPlangMode(l.mode) ? 0 : 1), 0);
      lastCoreLinesKey = `${colorVersion}|c:${coreLineCount}`;
      src.setData(coreData);
    }
    const simpleSrc = map.getSource("simple-halte-stops");
    if (simpleSrc) simpleSrc.setData(buildSimpleHalteStopsGeoJson());
    lastPlangLinesKey = "";
    lastPlangStopsKey = "";
    syncPlangLinesSource();
    updatePlangLayerFilter();
    if (map.getLayer("plang-lines-casing")) {
      map.setPaintProperty("plang-lines-casing", "line-color", bg);
    }
    if (map.getLayer("transit-lines-tjb-casing")) {
      map.setPaintProperty("transit-lines-tjb-casing", "line-color", bg);
    }
    if (map.getLayer("transit-lines-tj-casing")) {
      map.setPaintProperty("transit-lines-tj-casing", "line-color", bg);
    }
    if (map.getLayer("transit-lines-casing")) {
      map.setPaintProperty("transit-lines-casing", "line-color", bg);
    }
    if (map.getLayer("active-route-casing")) {
      map.setPaintProperty("active-route-casing", "line-color", bg);
    }
    if (activeRoute) syncRouteSource({ forceStops: true });
    if (userLocState) syncUserLocationSource({ forceAcc: true });
  }

  function updateData(nextData) {
    if (!nextData) return;
    currentData = nextData;
    dataVersion++;
    for (const k of Object.keys(lineById)) delete lineById[k];
    for (const k of Object.keys(stationById)) delete stationById[k];
    let coreLineCount = 0;
    for (const line of currentData.lines || []) {
      lineById[line.id] = line;
      if (!isPlangMode(line.mode)) coreLineCount++;
    }
    for (const st of currentData.stations || []) stationById[st.id] = st;
    // Hanya rebuild transit-lines (core) bila jumlah jalur core berubah; Non-BRT/Mikrotrans memakai plang-lines on-demand
    const src = map.getSource("transit-lines");
    if (src) {
      const nextCoreKey = `${colorVersion}|c:${coreLineCount}`;
      if (lastCoreLinesKey !== nextCoreKey && !lastCoreLinesKey.endsWith(`|c:${coreLineCount}`)) {
        const coreData = buildLinesGeoJson({ onlyPlang: false });
        lastCoreLinesKey = `${colorVersion}|c:${coreLineCount}`;
        src.setData(coreData);
      }
    }
    lastZoomStateKey = "";
    updateLinePaintAndFilter();
    updateSimpleHalteLayerFilter();
    updatePlangLayerFilter();
    updateMarkerVisibility();
  }

  function setMode(mode, { fit = false } = {}) {
    currentMode = mode || "all";
    lastZoomStateKey = "";
    updateLinePaintAndFilter();
    updateSimpleHalteLayerFilter();
    updatePlangLayerFilter();
    updateMarkerVisibility();

    if (fit && currentMode !== "all") {
      const pts = [];
      for (const l of currentData.lines || []) {
        if (l.mode !== currentMode) continue;
        (l.paths || []).forEach((p) => p.forEach((pt) => pts.push(toLngLat(pt))));
      }
      fitPoints(pts, { maxZoom: 14 });
    }
  }

  function clearRouteOverlay() {
    const hadRoute = Boolean(activeRoute);
    activeRoute = null;
    cachedRouteObj = null;
    cachedRouteLegPaths = null;
    trackingLiveActive = false;
    while (routeMarkers.length) routeMarkers.pop().remove();
    if (hadRoute || (cachedRouteStopsKey && cachedRouteStopsKey !== "empty")) {
      cachedRouteStopsKey = "empty";
      syncRouteSource({ forceStops: true });
    }
  }

  function clearHighlights() {
    selectedLineId = null;
    selectedDirectionIdx = null;
    focusedLineIds = null;
    focusedStationId = null;
    clearRouteOverlay();
    container.classList.remove("map-dimmed");
    for (const entry of Object.values(stationEntries)) {
      entry.el.classList.remove("is-related", "is-focused");
      entry.el.style.zIndex = String(entry.baseZ);
    }
    lastZoomStateKey = "";
    updateLinePaintAndFilter();
    updateSimpleHalteLayerFilter();
    updatePlangLayerFilter();
    updateMarkerVisibility();
  }

  function fitLine(lineId, directionIdx = null) {
    const line = lineById[lineId];
    if (!line) return;
    const pts = [];
    const dir =
      directionIdx !== null && Array.isArray(line.directions) && line.directions.length > 1
        ? line.directions[directionIdx] || line.directions[0]
        : null;
    const paths =
      dir && Number.isInteger(dir.pathIdx) && line.paths?.[dir.pathIdx]
        ? [line.paths[dir.pathIdx]]
        : line.paths || [];
    paths.forEach((p) => p.forEach((pt) => pts.push(toLngLat(pt))));
    fitPoints(pts, { maxZoom: 15 });
  }

  function highlightLine(lineId, { fit = true, directionIdx = null } = {}) {
    clearRouteOverlay();
    closePopup();
    selectedLineId = lineId;
    const line = lineById[lineId];
    const hasMultiDir = Array.isArray(line?.directions) && line.directions.length > 1;
    selectedDirectionIdx = hasMultiDir ? (directionIdx ?? 0) : null;
    focusedLineIds = null;
    focusedStationId = null;
    container.classList.add("map-dimmed");

    const dirStops =
      selectedDirectionIdx !== null ? line.directions[selectedDirectionIdx]?.stations : null;
    const relatedIds = new Set(dirStops || line?.stations || []);
    for (const [sid, entry] of Object.entries(stationEntries)) {
      const rel = relatedIds.has(sid);
      entry.el.classList.remove("is-focused");
      entry.el.classList.toggle("is-related", rel);
      entry.el.style.zIndex = String(rel ? 50 + entry.baseZ : entry.baseZ);
    }
    lastZoomStateKey = "";
    updateLinePaintAndFilter();
    updateSimpleHalteLayerFilter();
    updatePlangLayerFilter();
    updateMarkerVisibility();
    if (fit) fitLine(lineId, selectedDirectionIdx);
  }

  function focusStation(stationId, { openPopup = true } = {}) {
    if (popupTimerId !== null) {
      clearTimeout(popupTimerId);
      popupTimerId = null;
    }
    const st = stationById[stationId];
    if (!st) return;

    focusedStationId = stationId;
    lastZoomStateKey = "";
    map.easeTo({
      center: [st.lng, st.lat],
      zoom: Math.max(map.getZoom(), 15),
      duration: animMs(450),
    });

    const ids = new Set(st.lines || []);
    if (!activeRoute) {
      selectedLineId = null;
      focusedLineIds = ids;
      container.classList.add("map-dimmed");
      updateLinePaintAndFilter();
    }
    updateSimpleHalteLayerFilter();
    updatePlangLayerFilter();

    for (const entry of Object.values(stationEntries)) {
      entry.el.classList.remove("is-related", "is-focused");
      entry.el.style.zIndex = String(entry.baseZ);
    }
    const targetEntry = stationEntries[stationId];
    if (targetEntry) {
      if (!targetEntry.mounted) {
        targetEntry.marker.addTo(map);
        targetEntry.mounted = true;
      }
      targetEntry.el.style.display = "";
      targetEntry.el.classList.add("is-related", "is-focused");
      targetEntry.el.style.zIndex = "80";
    }

    if (openPopup && !isMobile()) {
      popupTimerId = setTimeout(() => {
        popupTimerId = null;
        openStationPopup(st);
      }, animMs(260));
    }
  }

  function highlightRoute(route, { fit = true, trackingActive = false } = {}) {
    const keepTracking = Boolean(trackingActive);
    clearHighlights();
    closePopup();
    if (!route || !route.legs || !route.legs.length) return;
    activeRoute = route;
    trackingLiveActive = keepTracking;
    lastZoomStateKey = "";
    container.classList.add("map-dimmed");
    // Tandai stasiun/halte milik rute aktif agar tidak ikut meredup saat map-dimmed aktif.
    const routeStationIds = new Set();
    if (route.from?.id) routeStationIds.add(route.from.id);
    if (route.to?.id) routeStationIds.add(route.to.id);
    for (const leg of route.legs) {
      if (leg.type === "ride") {
        for (const st of leg.stops || []) {
          if (st?.id) routeStationIds.add(st.id);
        }
      } else if (leg.type === "walk") {
        if (leg.from?.id) routeStationIds.add(leg.from.id);
        if (leg.to?.id) routeStationIds.add(leg.to.id);
      }
    }
    for (const [sid, entry] of Object.entries(stationEntries)) {
      const rel = routeStationIds.has(sid);
      entry.el.classList.toggle("is-related", rel);
      entry.el.style.zIndex = String(rel ? 50 + entry.baseZ : entry.baseZ);
    }
    updateLinePaintAndFilter();
    updatePlangLayerFilter();
    syncRouteSource({ forceStops: true });

    const fitPts = [];
    const transferPoints = [];
    const specialIds = new Set([route.from.id, route.to.id]);

    for (let i = 0; i < route.legs.length; i++) {
      const leg = route.legs[i];
      if (leg.type !== "ride") continue;
      const next = route.legs[i + 1];
      if (next && next.type === "ride") {
        const st = leg.stops[leg.stops.length - 1];
        if (st && !specialIds.has(st.id)) {
          specialIds.add(st.id);
          transferPoints.push({
            station: st,
            fromVis: getLineVisual(leg.line, leg.line.mode),
            toVis: getLineVisual(next.line, next.line.mode),
            walkMeters: 0,
          });
        }
      } else if (next && next.type === "walk" && route.legs[i + 2]?.type === "ride") {
        const nextRide = route.legs[i + 2];
        const st = next.to || leg.stops[leg.stops.length - 1];
        if (st && !specialIds.has(st.id)) {
          specialIds.add(st.id);
          transferPoints.push({
            station: st,
            fromVis: getLineVisual(leg.line, leg.line.mode),
            toVis: getLineVisual(nextRide.line, nextRide.line.mode),
            walkMeters: next.meters || 0,
          });
        }
      }
    }

    const cachedPaths = getCachedRouteLegPaths(route);
    route.legs.forEach((leg, li) => {
      if (leg.type === "ride") {
        const pts = cachedPaths[li] || [];
        const vis = getLineVisual(leg.line, leg.line.mode);
        pts.forEach((pt) => fitPts.push(toLngLat(pt)));

        if (leg.stops.length >= 5 && pts.length >= 2 && vis.code) {
          const midPt = pts[Math.floor(pts.length / 2)];
          const isSquare = vis.shape === "square";
          const codeLabel = escapeHtml(String(vis.code).slice(0, 3));
          const el = document.createElement("div");
          el.className = "ptj-route-leg-badge-wrap";
          el.style.pointerEvents = "none";
          el.style.zIndex = "95";
          el.innerHTML = `<div class="ptj-route-leg-badge${
            isSquare ? " ptj-route-leg-badge--square" : ""
          }" style="border-color:var(${safeCssVar(vis.varName)})">${codeLabel}</div>`;
          routeMarkers.push(
            new maplibregl.Marker({ element: el, anchor: "center" })
              .setLngLat(toLngLat(midPt))
              .addTo(map)
          );
        }
      } else if (leg.type === "walk") {
        fitPts.push([leg.from.lng, leg.from.lat], [leg.to.lng, leg.to.lat]);
      }
    });

    // Penanda stasiun transit
    for (const tp of transferPoints) {
      const el = document.createElement("div");
      el.className = "ptj-route-transfer-wrap";
      el.style.zIndex = "100";
      el.style.cursor = "pointer";
      el.setAttribute("role", "button");
      el.setAttribute("tabindex", "0");
      el.innerHTML = `<div class="ptj-route-transfer"><span class="ptj-route-transfer-dot" style="background:var(${safeCssVar(tp.fromVis.varName)})"></span><span class="ptj-route-transfer-dot" style="background:var(${safeCssVar(tp.toVis.varName)})"></span></div>`;
      const walkTxt = tp.walkMeters > 0 ? ` · jalan ~${tp.walkMeters} m` : "";
      const tipText = `Transit: ${tp.station.name} (${tp.fromVis.code || ""} → ${tp.toVis.code || ""})${walkTxt}`;
      el.setAttribute("aria-label", tipText);
      const activateTransfer = (ev) => {
        ev.stopPropagation();
        callbacks.onSelectStation?.(tp.station.id, { fromMap: true });
      };
      el.addEventListener("mouseenter", () =>
        showHoverTooltip([tp.station.lng, tp.station.lat], tipText)
      );
      el.addEventListener("mouseleave", hideHoverTooltip);
      el.addEventListener("click", activateTransfer);
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          activateTransfer(ev);
        }
      });
      routeMarkers.push(
        new maplibregl.Marker({ element: el, anchor: "center" })
          .setLngLat([tp.station.lng, tp.station.lat])
          .addTo(map)
      );
    }

    // Penanda Keberangkatan
    const startEl = document.createElement("div");
    startEl.className = "ptj-route-origin-wrap";
    startEl.style.zIndex = "110";
    startEl.style.cursor = "pointer";
    startEl.setAttribute("role", "button");
    startEl.setAttribute("tabindex", "0");
    startEl.setAttribute(
      "aria-label",
      `Asal: ${route.from.name}${route.departTime ? `, berangkat ${route.departTime}` : ""}`
    );
    startEl.innerHTML = `
      <div class="ptj-route-origin">
        <span class="ptj-route-origin-halo"></span>
        <span class="ptj-route-origin-ring"><span class="ptj-route-origin-dot"></span></span>
      </div>
      <div class="ptj-route-callout ptj-route-callout--start">
        <span class="ptj-rc-name">${escapeHtml(route.from.name)}</span>${
          route.departTime ? `<span class="ptj-rc-time">${escapeHtml(route.departTime)}</span>` : ""
        }
      </div>`;
    const activateStart = (ev) => {
      ev.stopPropagation();
      callbacks.onSelectStation?.(route.from.id, { fromMap: true });
    };
    startEl.addEventListener("click", activateStart);
    startEl.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        activateStart(ev);
      }
    });
    routeMarkers.push(
      new maplibregl.Marker({ element: startEl, anchor: "center" })
        .setLngLat([route.from.lng, route.from.lat])
        .addTo(map)
    );

    // Penanda Tujuan
    const endEl = document.createElement("div");
    endEl.className = "ptj-route-dest-wrap";
    endEl.style.zIndex = "115";
    endEl.style.cursor = "pointer";
    endEl.setAttribute("role", "button");
    endEl.setAttribute("tabindex", "0");
    endEl.setAttribute(
      "aria-label",
      `Tujuan: ${route.to.name}${route.arriveTime ? `, tiba sekitar ${route.arriveTime}` : ""}`
    );
    endEl.innerHTML = `
      <div class="ptj-route-dest">
        <svg viewBox="0 0 28 36" fill="none" aria-hidden="true">
          <path d="M14 2C7.92 2 3 6.92 3 13c0 7.9 9.75 18.2 10.4 18.88a.85.85 0 0 0 1.2 0C15.25 31.2 25 20.9 25 13 25 6.92 20.08 2 14 2Z" fill="var(--destructive)" stroke="var(--card)" stroke-width="2.5"/>
          <circle cx="14" cy="13" r="4" fill="var(--card)"/>
        </svg>
      </div>
      <div class="ptj-route-callout ptj-route-callout--end">
        <span class="ptj-rc-name">${escapeHtml(route.to.name)}</span>${
          route.arriveTime ? `<span class="ptj-rc-time">~${escapeHtml(route.arriveTime)}</span>` : ""
        }
      </div>`;
    const activateEnd = (ev) => {
      ev.stopPropagation();
      callbacks.onSelectStation?.(route.to.id, { fromMap: true });
    };
    endEl.addEventListener("click", activateEnd);
    endEl.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        activateEnd(ev);
      }
    });
    routeMarkers.push(
      new maplibregl.Marker({ element: endEl, anchor: "bottom" })
        .setLngLat([route.to.lng, route.to.lat])
        .addTo(map)
    );

    if (fit) fitPoints(fitPts, { maxZoom: 15 });
  }

  function getContainerHeight() {
    return map.getContainer?.()?.clientHeight || container?.clientHeight || 0;
  }

  function hasActiveMapPadding() {
    const p = map.getPadding?.();
    return Boolean(p && (p.top || p.bottom || p.left || p.right));
  }

  function showUserLocation(
    lat,
    lng,
    accuracy,
    {
      follow = true,
      lowAccuracy = false,
      snapped = false,
      duration = 600,
      pitch = null,
      bearing = null,
      heading = null,
      trackingActive = null,
      instant = false,
      padding = null,
      activeLegIndex = null,
      previousStopIndex = null,
      nextStopIndex = null,
    } = {}
  ) {
    if (typeof trackingActive === "boolean") {
      trackingLiveActive = trackingActive;
    }
    const prevHeading = Number.isFinite(userLocState?.heading) ? userLocState.heading : null;
    const initialHeading = Number.isFinite(heading)
      ? heading
      : Number.isFinite(bearing)
        ? bearing
        : prevHeading;
    userLocState = {
      lat,
      lng,
      accuracy,
      lowAccuracy,
      snapped,
      heading: initialHeading,
      activeLegIndex: Number.isInteger(activeLegIndex) ? activeLegIndex : null,
      previousStopIndex: Number.isInteger(previousStopIndex) ? previousStopIndex : null,
      nextStopIndex: Number.isInteger(nextStopIndex) ? nextStopIndex : null,
    };
    if (activeRoute && trackingLiveActive) {
      const derivedHeading = syncRouteSource();
      if (!Number.isFinite(heading) && !Number.isFinite(bearing) && Number.isFinite(derivedHeading)) {
        userLocState.heading = derivedHeading;
      }
    }
    syncUserLocationSource();

    if (follow) {
      const targetZoom = Math.max(map.getZoom(), trackingLiveActive ? 15.5 : 14);
      const effectivePitch = Number.isFinite(pitch) ? pitch : targetPitch > 0 ? targetPitch : null;
      const isPitched =
        (Number.isFinite(effectivePitch) ? effectivePitch : map.getPitch?.() || 0) >= 15;
      const pad =
        padding && typeof padding === "object"
          ? padding
          : computeFollowCameraPadding({
              containerHeight: getContainerHeight(),
              mobile: isMobile(),
              trackingActive: trackingLiveActive,
              pitched: isPitched,
            });
      const hasPad = Boolean(pad.top || pad.bottom || pad.left || pad.right);
      const shouldSendPadding = hasPad || hasNonZeroFollowPadding || hasActiveMapPadding();
      hasNonZeroFollowPadding = hasPad;
      const camOpts = {
        center: [lng, lat],
        zoom: targetZoom,
        ...(Number.isFinite(effectivePitch) ? { pitch: effectivePitch } : {}),
        ...(Number.isFinite(bearing) ? { bearing } : {}),
        ...(shouldSendPadding ? { padding: pad } : {}),
      };
      if (instant) {
        map.jumpTo(camOpts);
      } else {
        map.easeTo({ ...camOpts, duration: animMs(duration) });
      }
    }
  }

  function setTrackingActive(enabled) {
    const next = Boolean(enabled);
    const changed = trackingLiveActive !== next;
    trackingLiveActive = next;
    if (!next && (hasNonZeroFollowPadding || hasActiveMapPadding())) {
      hasNonZeroFollowPadding = false;
      map.easeTo({ padding: { ...ZERO_CAMERA_PADDING }, duration: animMs(350) });
    }
    if (changed && activeRoute) syncRouteSource();
  }

  function clearUserLocation() {
    userLocState = null;
    syncUserLocationSource();
  }

  function fitAll() {
    const pts = [];
    for (const l of currentData.lines || []) {
      if (isPlangMode(l.mode)) continue;
      (l.paths || []).forEach((p) => p.forEach((pt) => pts.push(toLngLat(pt))));
    }
    fitPoints(pts, { maxZoom: 14 });
  }

  function set3D(enabled) {
    const on = Boolean(enabled);
    targetPitch = on ? 52 : 0;
    const duration = animMs(500);
    if (on) {
      sync3DBuildingsVisibility(true);
    }
    const pad = computeFollowCameraPadding({
      containerHeight: getContainerHeight(),
      mobile: isMobile(),
      trackingActive: trackingLiveActive,
      pitched: on,
    });
    const hasPad = Boolean(pad.top || pad.bottom || pad.left || pad.right);
    const shouldSendPadding = hasPad || hasNonZeroFollowPadding || hasActiveMapPadding();
    hasNonZeroFollowPadding = hasPad;
    map.easeTo({
      pitch: targetPitch,
      ...(on ? { zoom: Math.max(map.getZoom(), 15) } : { bearing: 0 }),
      ...(shouldSendPadding ? { padding: pad } : {}),
      duration,
    });
    // Tunda penyembunyian gedung 3D hingga pitch turun (< 15°) di emitViewChange/moveend agar tidak pop-out instan.
    if (!on && (duration === 0 || map.getPitch() < 15)) {
      sync3DBuildingsVisibility(false);
    }
  }

  function resetBearing() {
    map.easeTo({
      bearing: 0,
      duration: animMs(350),
    });
  }

  return {
    setBasemap,
    refreshColors,
    updateData,
    setMode,
    highlightLine,
    fitLine,
    focusStation,
    highlightRoute,
    clearHighlights,
    showUserLocation,
    setTrackingActive,
    clearUserLocation,
    fitAll,
    set3D,
    resetBearing,
    zoomIn: () => map.zoomIn({ duration: animMs(250) }),
    zoomOut: () => map.zoomOut({ duration: animMs(250) }),
    invalidateSize: () => map.resize(),
    destroy: () => {
      canvas?.removeEventListener?.("webglcontextlost", onWebGLContextLost, false);
      canvas?.removeEventListener?.("webglcontextrestored", onWebGLContextRestored, false);
      if (reducedMotionMq?.removeEventListener) {
        reducedMotionMq.removeEventListener("change", onReducedMotionChange);
      } else if (reducedMotionMq?.removeListener) {
        reducedMotionMq.removeListener(onReducedMotionChange);
      }
      pendingMouseEvent = null;
      if (mouseRafId) {
        cancelAnimationFrame(mouseRafId);
        mouseRafId = null;
      }
      closePopup();
      hideHoverTooltip();
      clearRouteOverlay();
      clearUserLocation();
      for (const entry of Object.values(stationEntries)) {
        if (entry.mounted) {
          entry.marker.remove();
          entry.mounted = false;
        }
      }
      map.remove();
    },
  };
}
