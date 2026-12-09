// Kontroler peta Leaflet untuk Peta Transit Jakarta.
// Membaca warna moda dan jalur KRL resmi dari token CSS shadcn tanpa hex keras.

import {
  extractLegPath,
  getLineDisplayName,
  getLineVisual,
  getMapTopologyMeta,
  getModeIconPath,
  getStationCodes,
  isStationOperational,
  MODE_META,
} from "./transit.js";

const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const OFFLINE_EMPTY_TILE =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

const OPENFREEMAP_ATTRIBUTION =
  '&copy; <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

const MAPLIBRE_CSS_URL = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css";
const MAPLIBRE_JS_URL = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js";
const MAPLIBRE_LEAFLET_JS_URL =
  "https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.0.20/leaflet-maplibre-gl.js";

let maplibreLoaderPromise = null;
function loadMapLibreLeaflet() {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.L && typeof window.L.maplibreGL === "function") return Promise.resolve();
  if (maplibreLoaderPromise) return maplibreLoaderPromise;

  const loadScript = (src) =>
    new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error(`Gagal memuat ${src}`));
      document.head.appendChild(s);
    });

  if (!document.querySelector(`link[href="${MAPLIBRE_CSS_URL}"]`)) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = MAPLIBRE_CSS_URL;
    document.head.appendChild(link);
  }

  maplibreLoaderPromise = loadScript(MAPLIBRE_JS_URL)
    .then(() => loadScript(MAPLIBRE_LEAFLET_JS_URL))
    .catch((err) => {
      maplibreLoaderPromise = null;
      throw err;
    });
  return maplibreLoaderPromise;
}

const BASEMAPS = {
  light: {
    url: OSM_TILE_URL,
    maxNativeZoom: 19,
    className: "basemap-tiles basemap-tiles--light",
    attribution: OSM_ATTRIBUTION,
  },
  dark: {
    url: OSM_TILE_URL,
    maxNativeZoom: 19,
    className: "basemap-tiles basemap-tiles--dark",
    attribution: OSM_ATTRIBUTION,
  },
  osm: {
    url: OSM_TILE_URL,
    maxNativeZoom: 19,
    className: "basemap-tiles basemap-tiles--osm",
    attribution: OSM_ATTRIBUTION,
  },
  positron: {
    vector: true,
    style: "https://tiles.openfreemap.org/styles/positron",
    attribution: OPENFREEMAP_ATTRIBUTION,
  },
  liberty: {
    vector: true,
    style: "https://tiles.openfreemap.org/styles/liberty",
    attribution: OPENFREEMAP_ATTRIBUTION,
  },
};

function cssToken(name, fallback = "currentColor") {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function lineStroke(line) {
  const vis = getLineVisual(line, line?.mode);
  return cssToken(vis.varName);
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

export function createTransitMap(container, data, callbacks = {}) {
  const L = window.L;
  if (!L || !container) return null;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = () => window.matchMedia("(max-width: 767px)").matches;

  const map = L.map(container, {
    center: [-6.19, 106.825],
    zoom: 11,
    zoomControl: false,
    minZoom: 9,
    maxZoom: 19,
    zoomSnap: 1,
    preferCanvas: false,
    attributionControl: true,
  });

  L.control.scale({ position: "bottomright", imperial: false, metric: true }).addTo(map);
  map.attributionControl.setPrefix("");

  // Pane khusus casing di bawah overlayPane (400) agar casing putih tidak pernah menutup garis warna
  // saat filter moda diubah atau di persimpangan antar jalur.
  const casingPane = map.createPane("transitCasing");
  casingPane.style.zIndex = "390";
  casingPane.style.pointerEvents = "none";

  const casingGroup = L.layerGroup().addTo(map);
  const lineGroup = L.layerGroup().addTo(map);
  const stationGroup = L.layerGroup().addTo(map);
  const halteGroup = L.layerGroup();
  const routeGroup = L.layerGroup().addTo(map);

  let tileLayer = null;
  let basemapReqId = 0;
  let locateMarker = null;
  let locateAccuracy = null;
  let focusHaloMarker = null;
  let selectedLineId = null;
  let activeRoute = null;

  const lineById = Object.create(null);
  const stationById = Object.create(null);
  const lineLayers = Object.create(null);
  const markers = Object.create(null);
  const baseZIndex = Object.create(null);
  const { stationMeta } = getMapTopologyMeta(data);

  function setBasemap(kind) {
    const reqId = ++basemapReqId;
    if (tileLayer) {
      map.removeLayer(tileLayer);
      tileLayer = null;
    }
    const cfg = BASEMAPS[kind] || BASEMAPS.light;

    if (cfg.vector) {
      loadMapLibreLeaflet()
        .then(() => {
          if (reqId !== basemapReqId) return;
          if (tileLayer) map.removeLayer(tileLayer);
          tileLayer = L.maplibreGL({
            style: cfg.style,
            attribution: cfg.attribution,
            pane: "tilePane",
          }).addTo(map);
        })
        .catch(() => {
          if (reqId !== basemapReqId) return;
          setBasemap("light");
        });
      return;
    }

    tileLayer = L.tileLayer(cfg.url, {
      ...(cfg.subdomains ? { subdomains: cfg.subdomains } : {}),
      maxZoom: 19,
      maxNativeZoom: cfg.maxNativeZoom ?? 19,
      attribution: cfg.attribution,
      className: cfg.className || "basemap-tiles",
      errorTileUrl: OFFLINE_EMPTY_TILE,
    }).addTo(map);
    tileLayer.bringToBack();
  }

  function updateZoomDependent() {
    const z = map.getZoom();
    if (z >= 13 && !map.hasLayer(halteGroup)) halteGroup.addTo(map);
    if (z < 13 && map.hasLayer(halteGroup)) map.removeLayer(halteGroup);
    container.classList.toggle("map-zoom-compact", z <= 12);
    container.classList.toggle("map-zoom-mid", z === 13);
    container.classList.toggle("show-station-labels", z >= 14);
  }

  function buildPopup(st) {
    const meta = MODE_META[st.mode] || MODE_META.tj;
    const isOperational = isStationOperational(st);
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
    const codes = getStationCodes(st);

    // Susun daftar bulatan rute: utamakan urutan kode resmi (codes), lalu lengkapi jalur lain yang belum bernomor.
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
        const inactiveCls = !isOperational ? " ptj-popup-ring--inactive" : "";
        const borderVar = isOperational ? r.varName : "--muted-foreground";
        const inner =
          r.prefix && r.number !== undefined
            ? `<span class="ptj-popup-ring-prefix">${escapeHtml(r.prefix)}</span><span class="ptj-popup-ring-num">${
                r.number ? escapeHtml(r.number) : "&nbsp;"
              }</span>`
            : `<span class="ptj-popup-ring-code">${escapeHtml(String(r.code).slice(0, 3))}</span>`;
        return `<button type="button" class="ptj-popup-ring${shapeCls}${inactiveCls}" data-line="${escapeHtml(
          r.lineId
        )}" title="${escapeHtml(r.title)}" aria-label="${escapeHtml(
          r.title
        )}" style="border-color:var(${borderVar})">${inner}</button>`;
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
            isOperational ? "Jadwal" : "Detail"
          }</button>
        </div>
      </div>`;
  }

  function bindPopupActions(root) {
    const popupEl = root?.querySelector(".ptj-popup");
    if (!popupEl || popupEl.dataset.bound) return;
    popupEl.dataset.bound = "1";

    popupEl.addEventListener("click", async (ev) => {
      const btn = ev.target.closest("button");
      if (!btn) return;
      if (btn.dataset.line) {
        callbacks.onSelectLine?.(btn.dataset.line);
        map.closePopup();
      } else if (btn.dataset.sched) {
        callbacks.onSelectStation?.(btn.dataset.sched);
        map.closePopup();
      } else if (btn.dataset.origin) {
        callbacks.onSetOrigin?.(btn.dataset.origin);
        map.closePopup();
      } else if (btn.dataset.dest) {
        callbacks.onSetDest?.(btn.dataset.dest);
        map.closePopup();
      }
    });
  }

  // Bangun layer lin dan stasiun
  const casingColor = cssToken("--background");
  for (const line of data.lines || []) {
    lineById[line.id] = line;
    const stroke = lineStroke(line);
    const paths = [];
    const casing = [];

    for (const path of line.paths || []) {
      if (!path || path.length < 2) continue;
      const isBus = line.mode === "tj" || line.mode === "bsd";
      const casingLayer = L.polyline(path, {
        pane: "transitCasing",
        color: casingColor,
        weight: line.mode === "tj" ? 0 : line.mode === "bsd" ? 7 : 8,
        opacity: 0.9,
        smoothFactor: 0.25,
        interactive: false,
        className: "line-casing",
      });
      const mainLayer = L.polyline(path, {
        color: stroke,
        weight: isBus ? 4 : 5,
        opacity: 0.9,
        smoothFactor: 0.25,
        lineCap: "round",
        lineJoin: "round",
        dashArray: line.mode === "tj" ? "1 7" : null,
        className: `transit-line line--${line.mode}`,
      });

      mainLayer.on({
        click: (e) => {
          L.DomEvent.stopPropagation(e);
          callbacks.onSelectLine?.(line.id, { fromMap: true });
        },
        mouseover: () => {
          if (selectedLineId !== line.id && !activeRoute) {
            const w = isBus ? 5.5 : 6;
            lineLayers[line.id]?.paths.forEach((p) => p.setStyle({ weight: w, opacity: 1 }));
          }
        },
        mouseout: () => {
          if (selectedLineId !== line.id && !activeRoute) {
            const w = isBus ? 4 : 5;
            lineLayers[line.id]?.paths.forEach((p) => p.setStyle({ weight: w, opacity: 0.9 }));
          }
        },
      });

      mainLayer.bindTooltip(getLineDisplayName(line), {
        sticky: true,
        direction: "top",
        className: "halte-label",
        opacity: 1,
      });

      casingLayer.addTo(casingGroup);
      mainLayer.addTo(lineGroup);
      paths.push(mainLayer);
      casing.push(casingLayer);
    }
    lineLayers[line.id] = { paths, casing };
  }

  for (const st of data.stations || []) {
    stationById[st.id] = st;
    const meta = MODE_META[st.mode] || MODE_META.tj;
    const isHalte = meta.kind === "halte";
    const isOperational = isStationOperational(st);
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
    let iconSize;
    let zOff = 0;

    if (isHalte) {
      const iconPath = getModeIconPath(st.mode);
      iconSize = [18, 18];
      markerHtml = `<div class="ptj-map-icon ptj-map-icon--halte" style="--ptj-marker-color:var(${topo.primaryVar});background:var(${topo.primaryVar})"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${iconPath}"/></svg></div>`;
    } else if (!isOperational) {
      // Stasiun belum beroperasi: lingkaran abu-abu dengan garis putus-putus
      iconSize = [14, 14];
      zOff = -10;
      markerHtml = `<div class="ptj-stn ptj-stn--inactive"></div>`;
    } else if (topo.isTransit) {
      // Stasiun transit dalam stasiun: kapsul putih berbingkai gelap berisi titik warna tiap lin
      const dots = topo.dots.slice(0, 3);
      const dotsHtml = dots
        .map((d) => `<span class="ptj-stn-dot" style="background:var(${d.varName})"></span>`)
        .join("");
      const w = dots.length >= 3 ? 38 : 28;
      iconSize = [w, 18];
      zOff = 120;
      markerHtml = `<div class="ptj-stn ptj-stn--transit${
        topo.isTerminus ? " ptj-stn--terminus-hub" : ""
      }">${dotsHtml}</div>`;
    } else if (topo.isTerminus) {
      // Stasiun awal/akhir: cincin ganda (bingkai gelap + inti warna lin)
      iconSize = [18, 18];
      zOff = 60;
      markerHtml = `<div class="ptj-stn ptj-stn--terminus" style="--ptj-marker-color:var(${topo.primaryVar})"><span class="ptj-stn-core"></span></div>`;
    } else {
      // Stasiun reguler: lingkaran putih dengan garis tepi warna lin
      iconSize = [14, 14];
      markerHtml = `<div class="ptj-stn ptj-stn--regular" style="--ptj-marker-color:var(${topo.primaryVar})"></div>`;
    }

    baseZIndex[st.id] = zOff;
    const roleCls = `station--${topo.role}${topo.isConnecting ? " station--connecting" : ""}`;
    const marker = L.marker([st.lat, st.lng], {
      zIndexOffset: zOff,
      icon: L.divIcon({
        className: `station-marker station--${st.mode} ${roleCls}`,
        html: markerHtml,
        iconSize,
        iconAnchor: [iconSize[0] / 2, iconSize[1] / 2],
      }),
      bubblingMouseEvents: false,
    });

    marker.bindPopup(() => buildPopup(st), { maxWidth: 310, minWidth: 248, closeButton: true });
    marker.bindTooltip(isOperational ? st.name : `${st.name} (belum beroperasi)`, {
      permanent: !isHalte,
      direction: isHalte ? "top" : "right",
      offset: isHalte ? [0, -10] : [Math.round(iconSize[0] / 2) + 4, 0],
      className: isHalte
        ? "halte-label"
        : !isOperational
        ? "station-label station-label--inactive"
        : topo.isTransit
        ? "station-label station-label--transit"
        : "station-label",
      opacity: 1,
    });

    marker.on("click", () => {
      if (isMobile()) map.closePopup();
      callbacks.onSelectStation?.(st.id, { fromMap: true });
    });

    markers[st.id] = marker;
    if (isHalte) marker.addTo(halteGroup);
    else marker.addTo(stationGroup);
  }

  map.on("popupopen", (e) => bindPopupActions(e.popup?.getElement()));
  map.on("zoomend", updateZoomDependent);
  map.on("dragstart", () => callbacks.onMapDragStart?.());
  updateZoomDependent();

  function refreshColors() {
    const bg = cssToken("--background");
    for (const line of data.lines || []) {
      const stroke = lineStroke(line);
      const bundle = lineLayers[line.id];
      if (!bundle) continue;
      bundle.casing.forEach((c) => c.setStyle({ color: bg }));
      bundle.paths.forEach((p) => p.setStyle({ color: stroke }));
    }
    if (activeRoute) highlightRoute(activeRoute, { fit: false });
  }

  function setMode(mode, { fit = false } = {}) {
    const show = (m) => mode === "all" || mode === m;
    for (const l of data.lines || []) {
      const bundle = lineLayers[l.id];
      if (!bundle) continue;
      const on = show(l.mode);
      for (const c of bundle.casing) {
        if (on && !casingGroup.hasLayer(c)) c.addTo(casingGroup);
        if (!on && casingGroup.hasLayer(c)) casingGroup.removeLayer(c);
      }
      for (const p of bundle.paths) {
        if (on && !lineGroup.hasLayer(p)) p.addTo(lineGroup);
        if (!on && lineGroup.hasLayer(p)) lineGroup.removeLayer(p);
      }
    }
    for (const s of data.stations || []) {
      const meta = MODE_META[s.mode] || MODE_META.tj;
      const target = meta.kind === "halte" ? halteGroup : stationGroup;
      const m = markers[s.id];
      if (!m) continue;
      const on = show(s.mode);
      if (on && !target.hasLayer(m)) m.addTo(target);
      if (!on && target.hasLayer(m)) target.removeLayer(m);
    }

    if (mode === "bsd" && !map.hasLayer(halteGroup)) {
      halteGroup.addTo(map);
    }
    if (fit && mode !== "all") {
      const bounds = L.latLngBounds([]);
      for (const l of data.lines || []) {
        if (l.mode !== mode) continue;
        (l.paths || []).forEach((p) => p.forEach((pt) => bounds.extend(pt)));
      }
      if (bounds.isValid()) {
        map.fitBounds(bounds, {
          paddingTopLeft: [36, 48],
          paddingBottomRight: [36, isMobile() ? 220 : 48],
          animate: !reduceMotion,
          maxZoom: 14,
        });
      }
    }
  }

  function clearFocusHalo() {
    if (focusHaloMarker) {
      map.removeLayer(focusHaloMarker);
      focusHaloMarker = null;
    }
  }

  function clearRouteOverlay() {
    activeRoute = null;
    routeGroup.clearLayers();
  }

  function clearHighlights() {
    selectedLineId = null;
    clearRouteOverlay();
    clearFocusHalo();
    container.classList.remove("map-dimmed");
    for (const [id, bundle] of Object.entries(lineLayers)) {
      const mode = lineById[id]?.mode;
      const isBus = mode === "tj" || mode === "bsd";
      bundle.paths.forEach((p) => {
        p._path?.classList.remove("is-selected");
        p.setStyle({ weight: isBus ? 4 : 5, opacity: 0.9 });
      });
    }
    container.querySelectorAll(".station-marker.is-related").forEach((m) => m.classList.remove("is-related"));
    for (const [sid, m] of Object.entries(markers)) m.setZIndexOffset(baseZIndex[sid] || 0);
  }

  function fitLine(lineId) {
    const line = lineById[lineId];
    if (!line) return;
    const bounds = L.latLngBounds([]);
    (line.paths || []).forEach((p) => p.forEach((pt) => bounds.extend(pt)));
    if (bounds.isValid()) {
      map.fitBounds(bounds, {
        paddingTopLeft: [36, 48],
        paddingBottomRight: [36, isMobile() ? 220 : 48],
        animate: !reduceMotion,
        maxZoom: 15,
      });
    }
  }

  function highlightLine(lineId, { fit = true } = {}) {
    clearRouteOverlay();
    clearFocusHalo();
    map.closePopup();
    selectedLineId = lineId;
    container.classList.add("map-dimmed");
    for (const [id, bundle] of Object.entries(lineLayers)) {
      const on = id === lineId;
      const mode = lineById[id]?.mode;
      const isBus = mode === "tj" || mode === "bsd";
      bundle.paths.forEach((p) => {
        p._path?.classList.toggle("is-selected", on);
        p.setStyle({
          weight: on ? (isBus ? 6 : 7) : isBus ? 4 : 5,
          opacity: on ? 1 : 0.9,
        });
        if (on) p.bringToFront();
      });
    }
    if (MODE_META[lineById[lineId]?.mode]?.kind === "halte" && !map.hasLayer(halteGroup)) {
      halteGroup.addTo(map);
    }
    const relatedIds = new Set(lineById[lineId]?.stations || []);
    for (const [sid, m] of Object.entries(markers)) {
      const rel = relatedIds.has(sid);
      m.getElement()?.classList.toggle("is-related", rel);
      m.setZIndexOffset(rel ? 240 + (baseZIndex[sid] || 0) : baseZIndex[sid] || 0);
    }
    if (fit) fitLine(lineId);
  }

  function focusStation(stationId, { openPopup = true } = {}) {
    const st = stationById[stationId];
    if (!st) return;
    const meta = MODE_META[st.mode] || MODE_META.tj;
    const target = meta.kind === "halte" ? halteGroup : stationGroup;
    if (!map.hasLayer(target)) target.addTo(map);

    if (map.getZoom() < 14) map.setView([st.lat, st.lng], 15, { animate: !reduceMotion });
    else map.panTo([st.lat, st.lng], { animate: !reduceMotion });

    const ids = new Set(st.lines || []);
    if (!activeRoute) {
      container.classList.add("map-dimmed");
      for (const [id, bundle] of Object.entries(lineLayers)) {
        bundle.paths.forEach((p) => p._path?.classList.toggle("is-selected", ids.has(id)));
      }
    }
    container.querySelectorAll(".station-marker.is-related").forEach((m) => m.classList.remove("is-related"));
    for (const [sid, m] of Object.entries(markers)) m.setZIndexOffset(baseZIndex[sid] || 0);
    markers[stationId]?.getElement()?.classList.add("is-related");
    markers[stationId]?.setZIndexOffset(300);

    clearFocusHalo();
    const isTransitFocus = stationMeta[stationId]?.isTransit;
    const haloW = isTransitFocus ? 44 : 30;
    const haloH = isTransitFocus ? 28 : 30;
    focusHaloMarker = L.marker([st.lat, st.lng], {
      interactive: false,
      zIndexOffset: 400,
      icon: L.divIcon({
        className: "ptj-station-halo-wrap",
        html: `<div class="ptj-station-halo" style="width:${haloW}px;height:${haloH}px"></div>`,
        iconSize: [haloW, haloH],
        iconAnchor: [haloW / 2, haloH / 2],
      }),
    }).addTo(map);

    if (openPopup && !isMobile()) {
      setTimeout(() => markers[stationId]?.openPopup(), reduceMotion ? 0 : 260);
    }
  }

  function highlightRoute(route, { fit = true } = {}) {
    clearHighlights();
    map.closePopup();
    if (!route || !route.legs || !route.legs.length) return;
    activeRoute = route;
    container.classList.add("map-dimmed");

    const bounds = L.latLngBounds([]);
    const bg = cssToken("--background");
    const fg = cssToken("--foreground");
    const card = cssToken("--card");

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

    for (const leg of route.legs) {
      if (leg.type === "ride") {
        const pts = extractLegPath(leg.line, leg.stops);
        const stroke = lineStroke(leg.line);
        const vis = getLineVisual(leg.line, leg.line.mode);
        pts.forEach((pt) => bounds.extend(pt));

        L.polyline(pts, {
          color: bg,
          weight: 10,
          opacity: 0.95,
          smoothFactor: 0.25,
          interactive: false,
        }).addTo(routeGroup);

        L.polyline(pts, {
          color: stroke,
          weight: 6,
          opacity: 1,
          smoothFactor: 0.25,
          lineCap: "round",
          lineJoin: "round",
        })
          .bindTooltip(`${getLineDisplayName(leg.line)} (${leg.stops.length - 1} pemberhentian)`, {
            sticky: true,
            className: "halte-label",
          })
          .addTo(routeGroup);

        // Lencana kode lin ringkas di titik tengah segmen panjang (>= 5 stasiun) agar tidak bertabrakan dengan penanda ujung/transit
        if (leg.stops.length >= 5 && pts.length >= 2 && vis.code) {
          const midPt = pts[Math.floor(pts.length / 2)];
          const isSquare = vis.shape === "square";
          const codeLabel = escapeHtml(String(vis.code).slice(0, 3));
          L.marker(midPt, {
            interactive: false,
            zIndexOffset: 380,
            icon: L.divIcon({
              className: "ptj-route-leg-badge-wrap",
              html: `<div class="ptj-route-leg-badge${
                isSquare ? " ptj-route-leg-badge--square" : ""
              }" style="border-color:var(${vis.varName})">${codeLabel}</div>`,
              iconSize: [22, 22],
              iconAnchor: [11, 11],
            }),
          }).addTo(routeGroup);
        }

        for (const st of leg.stops) {
          if (specialIds.has(st.id)) continue;
          L.circleMarker([st.lat, st.lng], {
            radius: 4.5,
            weight: 2.5,
            color: stroke,
            fillColor: card,
            fillOpacity: 1,
          })
            .bindTooltip(st.name, { direction: "top", offset: [0, -6], className: "halte-label" })
            .addTo(routeGroup);
        }
      } else if (leg.type === "walk") {
        const pts = [
          [leg.from.lat, leg.from.lng],
          [leg.to.lat, leg.to.lng],
        ];
        pts.forEach((pt) => bounds.extend(pt));
        L.polyline(pts, {
          color: fg,
          weight: 4,
          opacity: 0.75,
          dashArray: "4 7",
        })
          .bindTooltip(`Jalan kaki ~${leg.meters} m (${leg.minutes} mnt)`, {
            sticky: true,
            className: "halte-label",
          })
          .addTo(routeGroup);
      }
    }

    // Penanda stasiun transit (selaras gaya kapsul stasiun transit peta; detail tampil saat hover/klik agar peta bersih)
    for (const tp of transferPoints) {
      const tpMarker = L.marker([tp.station.lat, tp.station.lng], {
        zIndexOffset: 460,
        icon: L.divIcon({
          className: "ptj-route-transfer-wrap",
          html: `<div class="ptj-route-transfer"><span class="ptj-route-transfer-dot" style="background:var(${tp.fromVis.varName})"></span><span class="ptj-route-transfer-dot" style="background:var(${tp.toVis.varName})"></span></div>`,
          iconSize: [32, 18],
          iconAnchor: [16, 9],
        }),
      }).addTo(routeGroup);

      const walkTxt = tp.walkMeters > 0 ? ` · jalan ~${tp.walkMeters} m` : "";
      tpMarker.bindTooltip(
        `Transit: ${tp.station.name} (${tp.fromVis.code || ""} → ${tp.toVis.code || ""})${walkTxt}`,
        { direction: "top", offset: [0, -11], className: "halte-label", opacity: 1 }
      );
      tpMarker.on("click", () => callbacks.onSelectStation?.(tp.station.id, { fromMap: true }));
    }

    // Penanda Keberangkatan (1:1 dengan ikon Dari di panel: lingkaran konsentris primary)
    const startMarker = L.marker([route.from.lat, route.from.lng], {
      zIndexOffset: 520,
      icon: L.divIcon({
        className: "ptj-route-origin-wrap",
        html: `<div class="ptj-route-origin"><span class="ptj-route-origin-halo"></span><span class="ptj-route-origin-ring"><span class="ptj-route-origin-dot"></span></span></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      }),
    }).addTo(routeGroup);

    startMarker.bindTooltip(
      `<span class="ptj-rc-name">${escapeHtml(route.from.name)}</span>${
        route.departTime ? `<span class="ptj-rc-time">${escapeHtml(route.departTime)}</span>` : ""
      }`,
      {
        permanent: true,
        direction: "bottom",
        offset: [0, 12],
        className: "ptj-route-callout ptj-route-callout--start",
        opacity: 1,
      }
    );
    startMarker.on("click", () => callbacks.onSelectStation?.(route.from.id, { fromMap: true }));

    // Penanda Tujuan (1:1 dengan ikon Tujuan di panel: pin tetes air destructive berinti putih)
    const endMarker = L.marker([route.to.lat, route.to.lng], {
      zIndexOffset: 530,
      icon: L.divIcon({
        className: "ptj-route-dest-wrap",
        html: `<div class="ptj-route-dest"><svg viewBox="0 0 28 36" fill="none" aria-hidden="true"><path d="M14 2C7.92 2 3 6.92 3 13c0 7.9 9.75 18.2 10.4 18.88a.85.85 0 0 0 1.2 0C15.25 31.2 25 20.9 25 13 25 6.92 20.08 2 14 2Z" fill="var(--destructive)" stroke="var(--card)" stroke-width="2.5"/><circle cx="14" cy="13" r="4" fill="var(--card)"/></svg></div>`,
        iconSize: [28, 36],
        iconAnchor: [14, 33],
      }),
    }).addTo(routeGroup);

    endMarker.bindTooltip(
      `<span class="ptj-rc-name">${escapeHtml(route.to.name)}</span>${
        route.arriveTime ? `<span class="ptj-rc-time">~${escapeHtml(route.arriveTime)}</span>` : ""
      }`,
      {
        permanent: true,
        direction: "bottom",
        offset: [0, 8],
        className: "ptj-route-callout ptj-route-callout--end",
        opacity: 1,
      }
    );
    endMarker.on("click", () => callbacks.onSelectStation?.(route.to.id, { fromMap: true }));

    if (fit && bounds.isValid()) {
      map.fitBounds(bounds, {
        paddingTopLeft: [56, 68],
        paddingBottomRight: [56, isMobile() ? 240 : 68],
        animate: !reduceMotion,
        maxZoom: 15,
      });
    }
  }

  function showUserLocation(
    lat,
    lng,
    accuracy,
    { follow = true, lowAccuracy = false, snapped = false } = {}
  ) {
    const stroke = cssToken(lowAccuracy ? "--muted-foreground" : "--primary");
    const accRadius = Number.isFinite(accuracy) ? Math.max(10, accuracy) : 50;
    const statusPrefix = lowAccuracy
      ? "Sinyal GPS rendah · "
      : snapped
        ? "Di jalur aktif · "
        : "";
    const popupHtml = `<div class="ptj-popup"><div class="ptj-popup-name">Lokasi Anda</div><div class="ptj-popup-sub">${statusPrefix}Akurasi ±${Math.round(
      accRadius
    )} m</div></div>`;
    const circleFillOpacity = snapped ? 0.06 : 0.1;

    if (locateMarker && locateAccuracy) {
      locateMarker.setLatLng([lat, lng]);
      locateMarker.setStyle({ color: stroke, fillColor: cssToken("--card") });
      locateMarker.setPopupContent(popupHtml);
      locateAccuracy.setLatLng([lat, lng]);
      locateAccuracy.setRadius(accRadius);
      locateAccuracy.setStyle({
        color: stroke,
        fillColor: stroke,
        fillOpacity: circleFillOpacity,
        dashArray: lowAccuracy ? "4 6" : null,
      });
    } else {
      locateMarker = L.circleMarker([lat, lng], {
        radius: 8,
        weight: 3,
        color: stroke,
        fillColor: cssToken("--card"),
        fillOpacity: 1,
      })
        .addTo(map)
        .bindPopup(popupHtml, { minWidth: 160 });
      locateAccuracy = L.circle([lat, lng], {
        radius: accRadius,
        weight: 1,
        color: stroke,
        fillOpacity: circleFillOpacity,
        fillColor: stroke,
        dashArray: lowAccuracy ? "4 6" : null,
      }).addTo(map);
    }

    if (follow) {
      if (map.getZoom() >= 14) {
        map.panTo([lat, lng], { animate: !reduceMotion });
      } else {
        map.flyTo([lat, lng], 14, { duration: reduceMotion ? 0 : 0.8 });
      }
    }
  }

  function fitAll() {
    const bounds = L.latLngBounds([]);
    for (const l of data.lines || []) {
      (l.paths || []).forEach((p) => p.forEach((pt) => bounds.extend(pt)));
    }
    if (bounds.isValid()) {
      map.fitBounds(bounds, {
        paddingTopLeft: [36, 48],
        paddingBottomRight: [36, isMobile() ? 220 : 48],
        animate: !reduceMotion,
      });
    }
  }

  return {
    setBasemap,
    refreshColors,
    setMode,
    highlightLine,
    fitLine,
    focusStation,
    highlightRoute,
    clearHighlights,
    showUserLocation,
    fitAll,
    zoomIn: () => map.zoomIn(),
    zoomOut: () => map.zoomOut(),
    invalidateSize: () => map.invalidateSize(),
    destroy: () => map.remove(),
  };
}
