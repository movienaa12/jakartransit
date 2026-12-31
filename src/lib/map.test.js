import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  computeFollowCameraPadding,
  createTransitMap,
  find3DBuildingBeforeId,
  parseMapHash,
  safeCssVar,
  unwrapAngleDeg,
} from "./map.js";
import { filterTransitData } from "./transit.js";

const rawData = JSON.parse(
  fs
    .readFileSync(new URL("../../js/data.js", import.meta.url), "utf8")
    .replace(/^window\.TRANSIT_DATA=/, "")
    .replace(/;?\s*$/, "")
);
const prodData = filterTransitData(rawData);

function makeElement() {
  const classes = new Set();
  const listeners = new Map();
  return {
    style: {},
    dataset: {},
    innerHTML: "",
    attributes: {},
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (c, force) => (force === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : force ? classes.add(c) : classes.delete(c)),
      contains: (c) => classes.has(c),
    },
    setAttribute(k, v) {
      this.attributes[k] = v;
    },
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    querySelector: () => null,
    getContext: () => ({
      clearRect() {},
      fillRect() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      stroke() {},
      getImageData: () => ({ data: [15, 23, 42, 255] }),
    }),
  };
}

function createMockMapLibre() {
  const stats = {
    initStyles: [],
    setStyleCalls: [],
    markers: [],
    mountedMarkers: new Set(),
    sources: new Map(),
    layers: new Map(),
    filters: new Map(),
    paints: new Map(),
    layouts: new Map(),
    handlers: new Map(),
    hoveredTooltipText: null,
    easeToCalls: [],
    fitBoundsCalls: [],
  };

  class MockMap {
    constructor(opts) {
      stats.initStyles.push(opts.style);
      this._zoom = opts.zoom ?? 11;
      this._pitch = 0;
      this._bearing = 0;
      this._images = new Set();
      this._canvas = { style: {} };
    }
    addControl() {}
    on(event, fn) {
      (stats.handlers.get(event) || stats.handlers.set(event, []).get(event)).push(fn);
    }
    emit(event, payload) {
      for (const fn of stats.handlers.get(event) || []) fn(payload);
    }
    getZoom() {
      return this._zoom;
    }
    getPitch() {
      return this._pitch;
    }
    getBearing() {
      return this._bearing;
    }
    getStyle() {
      return {
        layers: [{ id: "building-3d", type: "fill-extrusion" }],
        sources: { openmaptiles: {} },
      };
    }
    getCanvas() {
      return this._canvas;
    }
    hasImage(id) {
      return this._images.has(id);
    }
    addImage(id) {
      this._images.add(id);
    }
    addSource(id, cfg) {
      const src = {
        ...cfg,
        setData(next) {
          src.data = next;
        },
      };
      stats.sources.set(id, src);
    }
    getSource(id) {
      return stats.sources.get(id) || null;
    }
    addLayer(cfg) {
      stats.layers.set(cfg.id, cfg);
    }
    getLayer(id) {
      return stats.layers.get(id) || null;
    }
    setLayerZoomRange() {}
    setLayoutProperty(id, prop, val) {
      stats.layouts.set(`${id}:${prop}`, val);
    }
    setFilter(id, expr) {
      stats.filters.set(id, expr);
    }
    setPaintProperty(id, prop, val) {
      stats.paints.set(`${id}:${prop}`, val);
    }
    setStyle(style) {
      stats.setStyleCalls.push(style);
    }
    queryRenderedFeatures() {
      return [];
    }
    easeTo(opts) {
      stats.easeToCalls.push(opts);
      if (Number.isFinite(opts?.zoom)) this._zoom = opts.zoom;
      if (Number.isFinite(opts?.pitch)) this._pitch = opts.pitch;
    }
    jumpTo() {}
    fitBounds(bounds, opts) {
      stats.fitBoundsCalls.push({ bounds, opts });
    }
    zoomIn() {}
    zoomOut() {}
    resize() {}
    remove() {}
  }

  class MockMarker {
    constructor(opts) {
      this.element = opts?.element;
      stats.markers.push(this);
    }
    setLngLat(ll) {
      this.lngLat = ll;
      return this;
    }
    addTo() {
      stats.mountedMarkers.add(this);
      return this;
    }
    remove() {
      stats.mountedMarkers.delete(this);
    }
  }

  class MockPopup {
    constructor() {
      this._open = false;
    }
    setLngLat() {
      return this;
    }
    setHTML(html) {
      stats.hoveredTooltipText = html;
      return this;
    }
    isOpen() {
      return this._open;
    }
    addTo() {
      this._open = true;
      return this;
    }
    remove() {
      this._open = false;
    }
    getElement() {
      return makeElement();
    }
    on() {}
  }

  class MockLngLatBounds {
    extend() {}
    isEmpty() {
      return true;
    }
  }

  return {
    stats,
    mock: {
      Map: MockMap,
      Marker: MockMarker,
      Popup: MockPopup,
      AttributionControl: class {},
      ScaleControl: class {},
      LngLatBounds: MockLngLatBounds,
    },
  };
}

test("createTransitMap boots with initialBasemap without redundant setStyle and renders TJ BRT halts in WebGL", async () => {
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevGetComputedStyle = globalThis.getComputedStyle;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;

  globalThis.window = {
    matchMedia: () => ({ matches: false }),
  };
  globalThis.document = {
    documentElement: makeElement(),
    createElement: () => makeElement(),
  };
  globalThis.getComputedStyle = () => ({
    getPropertyValue: () => "rgb(15, 23, 42)",
  });
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 1;
  };
  globalThis.cancelAnimationFrame = () => {};

  const { mock, stats } = createMockMapLibre();
  const container = makeElement();

  try {
    const api = await createTransitMap(container, prodData, {
      initialBasemap: "dark",
      maplibregl: mock,
    });
    assert.ok(api, "createTransitMap should return controller API");

    // Inisialisasi langsung memakai style dark tanpa memanggil setStyle() ekstra
    assert.equal(stats.initStyles.length, 1);
    assert.equal(stats.initStyles[0], "https://tiles.openfreemap.org/styles/dark");
    assert.equal(stats.setStyleCalls.length, 0);

    // Memanggil setBasemap dengan basemap yang sama adalah no-op (tetap 0x setStyle)
    api.setBasemap("dark");
    assert.equal(stats.setStyleCalls.length, 0);

    // Ganti basemap ke light memanggil setStyle tepat 1x dengan style liberty (bukan positron abu-abu)
    api.setBasemap("light");
    assert.equal(stats.setStyleCalls.length, 1);
    assert.equal(stats.setStyleCalls[0], "https://tiles.openfreemap.org/styles/liberty");

    // Boot pada zoom 11: hanya 154 marker rel + Kalayang yang ter-mount di DOM; 241 halte TJ BRT di-mount malas saat zoom dekat / dipilih
    const railAndKalayangCount = prodData.stations.filter(
      (s) => !["tj", "tjb", "royaltrans", "bsd", "nonbrt", "mikrotrans"].includes(s.mode)
    ).length;
    assert.equal(railAndKalayangCount, 154);
    assert.equal(stats.mountedMarkers.size, 154);
    assert.equal(stats.markers.length, 154 + 241);

    // Trigger style.load -> gedung 3D (fill-extrusion) tersembunyi di mode 2D, hanya tampil saat 3D aktif
    for (const fn of stats.handlers.get("style.load") || []) fn();
    assert.equal(stats.layouts.get("building-3d:visibility"), "none");
    assert.equal(stats.layers.has("tj-brt-circle"), false);
    assert.equal(stats.layers.has("tj-brt-label"), false);
    assert.equal(stats.layers.has("transit-lines-tj-label"), false);
    assert.equal(stats.layers.has("simple-halte-circle"), true);
    assert.equal(stats.layers.has("plang-stops-circle"), true);

    api.set3D(true);
    assert.equal(stats.layouts.get("building-3d:visibility"), "visible");
    api.set3D(false);
    assert.equal(stats.layouts.get("building-3d:visibility"), "none");

    // Fokus pada halte TJ BRT me-mount DOM badge-nya (berisi ptj-stn-badge--filled) & menjaga opacity jalur lain tetap tegas (0.48)
    const sampleTj = prodData.stations.find((s) => s.mode === "tj");
    api.focusStation(sampleTj.id, { openPopup: false });
    assert.equal(stats.mountedMarkers.size, 155);
    const mountedTj = [...stats.mountedMarkers].find((m) => m.element.classList.contains("is-focused"));
    assert.ok(mountedTj?.element.innerHTML.includes("ptj-stn-badge--filled"));
    assert.equal(stats.paints.get("transit-lines-main:line-opacity")?.[3], 0.48);
    assert.equal(stats.paints.get("simple-halte-circle:circle-radius")?.[0], "interpolate");

    // Mode TJ pada zoom 15 (setelah focusStation) me-mount seluruh 241 halte TJ BRT (154 rel + 241 TJ = 395),
    // lalu ganti ke mode MRT melepas seluruh 241 halte TJ BRT kembali ke 154 marker ter-mount
    api.setMode("tj");
    assert.equal(stats.mountedMarkers.size, 154 + 241);
    api.setMode("mrt");
    assert.equal(stats.mountedMarkers.size, 154);

    // Layer route-direction-arrows tersembunyi di mode jelajah & rute dua arah, hanya tampil saat arah tunggal/1-arah dipilih
    assert.equal(stats.layers.has("route-direction-arrows"), true);
    assert.equal(stats.layouts.get("route-direction-arrows:visibility"), "none");
    api.highlightLine("krl-B", { fit: false });
    assert.equal(stats.layouts.get("route-direction-arrows:visibility"), "none");
    const oneWayTestData = {
      ...prodData,
      lines: [
        ...prodData.lines,
        {
          id: "test-1way",
          mode: "nonbrt",
          ref: "7R",
          displayName: "7R",
          paths: [[[-6.2, 106.8], [-6.21, 106.81]]],
          stations: [],
          directions: [{ id: "0", headsign: "Cibubur", pathIdx: 0, stations: [] }],
        },
        {
          id: "test-2dir",
          mode: "mikrotrans",
          ref: "JAK.01",
          displayName: "JAK.01",
          paths: [
            [[-6.1, 106.88], [-6.11, 106.89]],
            [[-6.11, 106.89], [-6.1, 106.88]],
          ],
          stations: [],
          directions: [
            { id: "0", headsign: "Plumpang", pathIdx: 0, stations: [] },
            { id: "1", headsign: "Priok", pathIdx: 1, stations: [] },
          ],
        },
      ],
    };
    api.updateData(oneWayTestData);
    api.highlightLine("test-1way", { fit: false });
    assert.equal(stats.layouts.get("route-direction-arrows:visibility"), "visible");
    api.highlightLine("test-2dir", { fit: false, directionIdx: 1 });
    assert.equal(stats.layouts.get("route-direction-arrows:visibility"), "visible");
    api.clearHighlights();
    assert.equal(stats.layouts.get("route-direction-arrows:visibility"), "none");

    api.destroy();
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
    globalThis.getComputedStyle = prevGetComputedStyle;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancelRaf;
  }
});

test("parseMapHash handles truncated or malformed URI encodings safely without throwing", () => {
  assert.equal(parseMapHash(""), null);
  assert.equal(parseMapHash("#"), null);
  assert.deepEqual(parseMapHash("#lin=krl-B"), { key: "lin", val: "krl-B" });
  assert.deepEqual(parseMapHash("#stasiun=Stasiun%20Manggarai&x=1"), {
    key: "stasiun",
    val: "Stasiun Manggarai",
  });
  assert.deepEqual(parseMapHash("#lin=%E0%A4%A"), { key: "lin", val: "" });
  assert.deepEqual(parseMapHash("#stasiun=abc%"), { key: "stasiun", val: "" });
  assert.deepEqual(parseMapHash("#tab=rute%ZZ"), { key: "tab", val: "" });
});

test("highlightRoute with trackingActive preserves live split/arrows across re-highlight, showUserLocation, and basemap change", async () => {
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevGetComputedStyle = globalThis.getComputedStyle;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;

  globalThis.window = { matchMedia: () => ({ matches: false }) };
  globalThis.document = {
    documentElement: makeElement(),
    createElement: () => makeElement(),
  };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => "rgb(15, 23, 42)" });
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 1;
  };
  globalThis.cancelAnimationFrame = () => {};

  const { mock, stats } = createMockMapLibre();
  const container = makeElement();

  try {
    const api = await createTransitMap(container, prodData, {
      initialBasemap: "light",
      maplibregl: mock,
    });
    for (const fn of stats.handlers.get("style.load") || []) fn();

    const mrtLine = prodData.lines.find((l) => l.id === "mrt-ns" || l.mode === "mrt");
    const stById = Object.fromEntries(prodData.stations.map((s) => [s.id, s]));
    const stops = (mrtLine.stations || []).slice(0, 5).map((id) => stById[id]).filter(Boolean);
    assert.ok(stops.length >= 4);

    const route = {
      from: stops[0],
      to: stops[stops.length - 1],
      departTime: "08:00",
      arriveTime: "08:15",
      legs: [{ type: "ride", line: mrtLine, stops }],
    };

    const midStop = stops[2];
    api.highlightRoute(route, { fit: false, trackingActive: true });
    assert.equal(stats.fitBoundsCalls.length, 0);
    assert.equal(stats.layers.has("active-route-arrows"), true);
    assert.equal(stats.layouts.get("route-direction-arrows:visibility"), "none");
    assert.equal(stats.sources.has("user-location-dot"), false);
    assert.equal(stats.layers.has("user-location-dot"), false);

    api.showUserLocation(midStop.lat, midStop.lng, 15, {
      follow: true,
      trackingActive: true,
      activeLegIndex: 0,
      previousStopIndex: 1,
      nextStopIndex: 3,
    });
    assert.equal(stats.easeToCalls.length, 1);
    assert.equal(stats.layouts.get("route-direction-arrows:visibility"), "none");
    const splitAfterFix = stats.sources.get("active-route-lines")?.data?.features || [];
    assert.ok(splitAfterFix.some((f) => f.properties?.kind === "ride-passed"));
    assert.ok(splitAfterFix.some((f) => f.properties?.kind === "ride"));

    // Re-calling highlightRoute with trackingActive:true must keep split route & active-route-arrows intact without fitBounds
    api.highlightRoute(route, { fit: false, trackingActive: true });
    assert.equal(stats.fitBoundsCalls.length, 0);
    assert.equal(stats.layers.has("active-route-arrows"), true);
    assert.equal(stats.layouts.get("route-direction-arrows:visibility"), "none");
    const splitAfterRehighlight = stats.sources.get("active-route-lines")?.data?.features || [];
    assert.ok(splitAfterRehighlight.some((f) => f.properties?.kind === "ride-passed"));
    assert.ok(splitAfterRehighlight.some((f) => f.properties?.kind === "ride"));

    // Switching basemap triggers style.load: keeps active route split & active-route-arrows, never re-adds user-location-dot
    api.setBasemap("dark");
    assert.equal(stats.setStyleCalls.length, 1);
    stats.sources.clear();
    stats.layers.clear();
    for (const fn of stats.handlers.get("style.load") || []) fn();
    assert.equal(stats.layers.has("active-route-arrows"), true);
    assert.equal(stats.layouts.get("route-direction-arrows:visibility"), "none");
    assert.equal(stats.sources.has("user-location-dot"), false);
    assert.equal(stats.layers.has("user-location-dot"), false);
    const splitAfterBasemap = stats.sources.get("active-route-lines")?.data?.features || [];
    assert.ok(splitAfterBasemap.some((f) => f.properties?.kind === "ride-passed"));
    assert.ok(splitAfterBasemap.some((f) => f.properties?.kind === "ride"));

    api.destroy();
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
    globalThis.getComputedStyle = prevGetComputedStyle;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancelRaf;
  }
});

test("find3DBuildingBeforeId inserts 3D buildings after flat buildings and roads, before road/place labels and transit lines", () => {
  // Urutan layer aktual OpenFreeMap dark: water_name (symbol) muncul SEBELUM building & jalan
  const darkLayers = [
    { id: "background", type: "background" },
    { id: "water_name", type: "symbol", "source-layer": "water_name", layout: { "text-field": "{name}" } },
    { id: "building", type: "fill", "source-layer": "building" },
    { id: "highway_major_inner", type: "line", "source-layer": "transportation" },
    { id: "railway_dashline", type: "line", "source-layer": "transportation" },
    { id: "highway_name_other", type: "symbol", "source-layer": "transportation_name", layout: { "text-field": "{name}" } },
    { id: "place_city", type: "symbol", "source-layer": "place", layout: { "text-field": "{name}" } },
  ];
  assert.equal(find3DBuildingBeforeId(darkLayers), "highway_name_other");

  // Bila style tanpa symbol label pasca-jalan, sisipkan sebelum layer transit agar tidak menutupi jalur
  const minimalLayers = [
    { id: "building", type: "fill", "source-layer": "building" },
    { id: "highway_minor", type: "line", "source-layer": "transportation" },
    { id: "plang-lines-casing", type: "line" },
  ];
  assert.equal(find3DBuildingBeforeId(minimalLayers), "plang-lines-casing");
});

test("set3D zooms to >=15 in one easeTo, preserves target pitch during GPS follow, respects reactive reduced motion, and dragstart ignores programmatic moves", async () => {
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevGetComputedStyle = globalThis.getComputedStyle;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;

  const rmListeners = new Set();
  const rmMq = {
    matches: false,
    addEventListener(type, fn) {
      if (type === "change") rmListeners.add(fn);
    },
    removeEventListener(type, fn) {
      if (type === "change") rmListeners.delete(fn);
    },
  };
  globalThis.window = {
    matchMedia: (q) => (q.includes("prefers-reduced-motion") ? rmMq : { matches: false }),
  };
  globalThis.document = {
    documentElement: makeElement(),
    createElement: () => makeElement(),
  };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => "rgb(15, 23, 42)" });
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 1;
  };
  globalThis.cancelAnimationFrame = () => {};

  const { mock, stats } = createMockMapLibre();
  const container = makeElement();
  let dragStarts = 0;

  try {
    const api = await createTransitMap(container, prodData, {
      initialBasemap: "light",
      maplibregl: mock,
      onMapDragStart: () => {
        dragStarts++;
      },
    });
    for (const fn of stats.handlers.get("style.load") || []) fn();
    assert.equal(rmListeners.size, 1);

    // Zoom awal 11 -> set3D(true) menaikkan zoom ke 15 dalam satu easeTo bersama pitch 52
    api.set3D(true);
    assert.deepEqual(stats.easeToCalls.at(-1), { pitch: 52, zoom: 15, duration: 500 });

    // Update lokasi GPS follow saat 3D aktif harus membawa pitch target (52) agar tidak membatalkan 3D
    api.showUserLocation(-6.2, 106.82, 15, { follow: true, trackingActive: true });
    assert.equal(stats.easeToCalls.at(-1).pitch, 52);

    // prefers-reduced-motion berubah reaktif -> durasi 0ms; set3D(false) tidak memaksa zoom keluar
    rmMq.matches = true;
    for (const fn of rmListeners) fn({ matches: true });
    api.set3D(false);
    assert.deepEqual(stats.easeToCalls.at(-1), { pitch: 0, bearing: 0, duration: 0 });
    assert.equal("zoom" in stats.easeToCalls.at(-1), false);

    // dragstart tanpa originalEvent (programatik) tidak mematikan follow; dengan originalEvent mematikan
    for (const fn of stats.handlers.get("dragstart") || []) fn({});
    assert.equal(dragStarts, 0);
    for (const fn of stats.handlers.get("dragstart") || []) fn({ originalEvent: { type: "mousedown" } });
    assert.equal(dragStarts, 1);

    api.destroy();
    assert.equal(rmListeners.size, 0, "destroy must detach reduced-motion change listener");
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
    globalThis.getComputedStyle = prevGetComputedStyle;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancelRaf;
  }
});

test("unwrapAngleDeg unwraps shortest rotation across 0/360 and route markers + GPS heading cone work across rotate and basemap change", async () => {
  assert.equal(unwrapAngleDeg(359, 1), 361);
  assert.equal(unwrapAngleDeg(1, 359), -1);
  assert.equal(unwrapAngleDeg(-179, 179), -181);

  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevGetComputedStyle = globalThis.getComputedStyle;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;

  const headingEl = { style: {} };
  const makeTestEl = () => {
    const el = makeElement();
    const listeners = new Map();
    el.addEventListener = (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    };
    el.dispatch = (type, ev = {}) => {
      for (const fn of listeners.get(type) || []) fn({ stopPropagation() {}, preventDefault() {}, ...ev });
    };
    el.querySelector = (sel) => (sel === ".ptj-gps-heading" ? headingEl : null);
    return el;
  };

  globalThis.window = { matchMedia: () => ({ matches: false }) };
  globalThis.document = {
    documentElement: makeTestEl(),
    createElement: () => makeTestEl(),
  };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => "rgb(15, 23, 42)" });
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 1;
  };
  globalThis.cancelAnimationFrame = () => {};

  const { mock, stats } = createMockMapLibre();
  let mapInstance = null;
  const OrigMap = mock.Map;
  mock.Map = class extends OrigMap {
    constructor(opts) {
      super(opts);
      mapInstance = this;
    }
  };
  const container = makeTestEl();
  const selectedStations = [];

  try {
    const api = await createTransitMap(container, prodData, {
      initialBasemap: "light",
      maplibregl: mock,
      onSelectStation: (id) => selectedStations.push(id),
    });
    for (const fn of stats.handlers.get("style.load") || []) fn();

    // GPS heading relatif terhadap bearing peta + unwrap melintasi utara + tetap 1 marker setelah ganti basemap
    mapInstance._bearing = 90;
    api.showUserLocation(-6.2, 106.82, 15, { follow: false, heading: 90 });
    assert.equal(headingEl.style.transform, "rotate(0deg)");

    api.showUserLocation(-6.2, 106.82, 15, { follow: false, heading: 89 });
    assert.equal(headingEl.style.transform, "rotate(-1deg)");

    mapInstance._bearing = 0;
    for (const fn of stats.handlers.get("rotate") || []) fn();
    assert.equal(headingEl.style.transform, "rotate(89deg)");

    api.setBasemap("dark");
    stats.sources.clear();
    stats.layers.clear();
    for (const fn of stats.handlers.get("style.load") || []) fn();
    const gpsMarkers = [...stats.mountedMarkers].filter((m) => m.element?.className === "ptj-gps-marker");
    assert.equal(gpsMarkers.length, 1, "must keep exactly one .ptj-gps-marker after basemap switch");

    // Marker asal & tujuan rute harus bisa diakses lewat keyboard (role=button, tabindex=0, Enter/Space)
    const mrtLine = prodData.lines.find((l) => l.id === "mrt-ns" || l.mode === "mrt");
    const stById = Object.fromEntries(prodData.stations.map((s) => [s.id, s]));
    const stops = (mrtLine.stations || []).slice(0, 4).map((id) => stById[id]).filter(Boolean);
    api.highlightRoute(
      {
        from: stops[0],
        to: stops[stops.length - 1],
        departTime: "08:00",
        arriveTime: "08:12",
        legs: [{ type: "ride", line: mrtLine, stops }],
      },
      { fit: false }
    );
    const originMarker = [...stats.mountedMarkers].find((m) => m.element?.className === "ptj-route-origin-wrap");
    const destMarker = [...stats.mountedMarkers].find((m) => m.element?.className === "ptj-route-dest-wrap");
    assert.equal(originMarker.element.attributes.role, "button");
    assert.equal(originMarker.element.attributes.tabindex, "0");
    assert.ok(originMarker.element.attributes["aria-label"]?.includes(stops[0].name));
    assert.equal(destMarker.element.attributes.role, "button");
    assert.equal(destMarker.element.attributes.tabindex, "0");

    originMarker.element.dispatch("keydown", { key: "Enter" });
    destMarker.element.dispatch("keydown", { key: " " });
    assert.deepEqual(selectedStations, [stops[0].id, stops[stops.length - 1].id]);

    api.destroy();
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
    globalThis.getComputedStyle = prevGetComputedStyle;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancelRaf;
  }
});

test("Paket 2 map optimizations: padded hit-box, casing widening, .is-related route stations, cached stops/acc setData, dashed lowAccuracy", async () => {
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevGetComputedStyle = globalThis.getComputedStyle;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;

  globalThis.window = { matchMedia: () => ({ matches: false }) };
  globalThis.document = {
    documentElement: makeElement(),
    createElement: () => makeElement(),
  };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => "rgb(15, 23, 42)" });
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 1;
  };
  globalThis.cancelAnimationFrame = () => {};

  const { mock, stats } = createMockMapLibre();
  const queryBoxes = [];
  const setDataCounts = new Map();
  const OrigMap = mock.Map;
  mock.Map = class extends OrigMap {
    addSource(id, cfg) {
      super.addSource(id, cfg);
      const src = stats.sources.get(id);
      const origSetData = src.setData.bind(src);
      src.setData = (next) => {
        setDataCounts.set(id, (setDataCounts.get(id) || 0) + 1);
        return origSetData(next);
      };
    }
    queryRenderedFeatures(geom) {
      queryBoxes.push(geom);
      return [];
    }
  };
  const container = makeElement();

  try {
    const api = await createTransitMap(container, prodData, {
      initialBasemap: "light",
      maplibregl: mock,
    });
    for (const fn of stats.handlers.get("style.load") || []) fn();

    // Hit-box +/-8px untuk mouse/fine pointer dan +/-16px untuk touch
    for (const fn of stats.handlers.get("click") || []) {
      fn({ point: { x: 100, y: 200 }, originalEvent: { pointerType: "mouse" } });
    }
    assert.deepEqual(queryBoxes[0], [[92, 192], [108, 208]]);

    queryBoxes.length = 0;
    for (const fn of stats.handlers.get("click") || []) {
      fn({ point: { x: 100, y: 200 }, originalEvent: { pointerType: "touch" } });
    }
    assert.deepEqual(queryBoxes[0], [[84, 184], [116, 216]]);

    // Casing jalur bus melebar proporsional (+2.4) bersama jalur aktif
    const tjLine = prodData.lines.find((l) => l.mode === "tj");
    assert.ok(tjLine);
    api.highlightLine(tjLine.id, { fit: false });
    const casingWidthExpr = stats.paints.get("transit-lines-tj-casing:line-width");
    assert.ok(JSON.stringify(casingWidthExpr).includes("2.4"), "casing line-width must widen on active line");

    // Highlight rute menandai stasiun rute dengan .is-related dan tidak memanggil ulang active-route-stops.setData per frame GPS
    const mrtLine = prodData.lines.find((l) => l.id === "mrt-ns" || l.mode === "mrt");
    const stById = Object.fromEntries(prodData.stations.map((s) => [s.id, s]));
    const stops = (mrtLine.stations || []).slice(0, 5).map((id) => stById[id]).filter(Boolean);
    const route = {
      from: stops[0],
      to: stops[stops.length - 1],
      departTime: "08:00",
      arriveTime: "08:15",
      legs: [{ type: "ride", line: mrtLine, stops }],
    };

    setDataCounts.clear();
    api.highlightRoute(route, { fit: false, trackingActive: true });
    assert.equal(setDataCounts.get("active-route-stops"), 1);
    const relatedMarkers = [...stats.mountedMarkers].filter((m) =>
      m.element?.classList?.contains("is-related")
    );
    assert.ok(relatedMarkers.length >= stops.length, "route stops must receive .is-related");

    const mid = stops[2];
    api.showUserLocation(mid.lat, mid.lng, 20, {
      follow: false,
      trackingActive: true,
      activeLegIndex: 0,
      previousStopIndex: 1,
      nextStopIndex: 3,
      lowAccuracy: false,
    });
    assert.equal(setDataCounts.get("active-route-stops"), 1, "GPS frame must not rebuild active-route-stops");
    assert.equal(setDataCounts.get("user-location-acc"), 1);
    assert.deepEqual(stats.layers.get("user-location-acc-line").paint["line-dasharray"], [1, 0]);

    // Pergerakan < 1.5m & delta akurasi < 1.5m -> skip rebuild poligon akurasi GPS
    api.showUserLocation(mid.lat + 0.000002, mid.lng + 0.000002, 20.5, {
      follow: false,
      trackingActive: true,
      activeLegIndex: 0,
      previousStopIndex: 1,
      nextStopIndex: 3,
      lowAccuracy: false,
    });
    assert.equal(setDataCounts.get("active-route-stops"), 1);
    assert.equal(setDataCounts.get("user-location-acc"), 1, "sub-1.5m move must skip accuracy polygon setData");

    // Perubahan lowAccuracy: true -> garis putus-putus [2, 2], lalu kembali false -> solid [1, 0]
    api.showUserLocation(mid.lat + 0.000002, mid.lng + 0.000002, 95, {
      follow: false,
      trackingActive: true,
      activeLegIndex: 0,
      previousStopIndex: 1,
      nextStopIndex: 3,
      lowAccuracy: true,
    });
    assert.equal(setDataCounts.get("user-location-acc"), 2);
    assert.deepEqual(stats.paints.get("user-location-acc-line:line-dasharray"), [2, 2]);

    api.showUserLocation(mid.lat + 0.000002, mid.lng + 0.000002, 18, {
      follow: false,
      trackingActive: true,
      activeLegIndex: 0,
      previousStopIndex: 1,
      nextStopIndex: 3,
      lowAccuracy: false,
    });
    assert.deepEqual(stats.paints.get("user-location-acc-line:line-dasharray"), [1, 0]);

    api.destroy();
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
    globalThis.getComputedStyle = prevGetComputedStyle;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancelRaf;
  }
});

test("Paket 2 map UX: hover tooltip deduplication, mouseout cursor reset, rail zoom<14 tooltip, error handler, deferred 3D hide", async () => {
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevGetComputedStyle = globalThis.getComputedStyle;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;

  const makeDispatchEl = () => {
    const el = makeElement();
    const listeners = new Map();
    el.addEventListener = (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    };
    el.dispatch = (type, ev = {}) => {
      for (const fn of listeners.get(type) || []) fn({ stopPropagation() {}, preventDefault() {}, ...ev });
    };
    return el;
  };

  globalThis.window = { matchMedia: () => ({ matches: false }) };
  globalThis.document = {
    documentElement: makeDispatchEl(),
    createElement: () => makeDispatchEl(),
  };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => "rgb(15, 23, 42)" });
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 1;
  };
  globalThis.cancelAnimationFrame = () => {};

  const { mock, stats } = createMockMapLibre();
  let mapInstance = null;
  let setHtmlCount = 0;
  const OrigMap = mock.Map;
  mock.Map = class extends OrigMap {
    constructor(opts) {
      super(opts);
      mapInstance = this;
    }
    easeTo(opts) {
      stats.easeToCalls.push(opts);
      // Simulasi animasi asinkron MapLibre: bila duration > 0, _pitch belum langsung turun di tick yang sama
      if (opts?.duration === 0) {
        if (Number.isFinite(opts?.zoom)) this._zoom = opts.zoom;
        if (Number.isFinite(opts?.pitch)) this._pitch = opts.pitch;
      }
    }
  };
  const OrigPopup = mock.Popup;
  mock.Popup = class extends OrigPopup {
    setHTML(html) {
      setHtmlCount++;
      return super.setHTML(html);
    }
  };

  const container = makeDispatchEl();
  const mapErrors = [];

  try {
    const api = await createTransitMap(container, prodData, {
      initialBasemap: "light",
      maplibregl: mock,
      onMapError: (err) => mapErrors.push(err),
    });
    for (const fn of stats.handlers.get("style.load") || []) fn();

    // Hover marker rel saat zoom 11 (< 14) menampilkan tooltip, hover ulang yang sama tidak memanggil setHTML ulang
    const railMarker = [...stats.mountedMarkers].find((m) =>
      m.element?.className?.includes("station-marker")
    );
    assert.ok(railMarker);
    railMarker.element.dispatch("mouseenter");
    assert.equal(setHtmlCount, 1);
    railMarker.element.dispatch("mouseenter");
    assert.equal(setHtmlCount, 1, "identical tooltip HTML must skip redundant setHTML");
    railMarker.element.dispatch("mouseleave");

    // mouseout mereset cursor kanvas peta
    mapInstance.getCanvas().style.cursor = "pointer";
    for (const fn of stats.handlers.get("mouseout") || []) fn();
    assert.equal(mapInstance.getCanvas().style.cursor, "");

    // map error diteruskan ke callbacks.onMapError tanpa melempar
    for (const fn of stats.handlers.get("error") || []) fn({ error: new Error("tile fail") });
    assert.equal(mapErrors.length, 1);
    assert.equal(mapErrors[0].message, "tile fail");

    // set3D(false) saat pitch masih 52 (animasi sedang turun) menunda hide sampai pitch < 15 di moveend
    api.set3D(true);
    mapInstance._pitch = 52;
    assert.equal(stats.layouts.get("building-3d:visibility"), "visible");
    api.set3D(false);
    assert.equal(stats.layouts.get("building-3d:visibility"), "visible", "3D buildings must stay visible while pitch eases down");
    mapInstance._pitch = 10;
    for (const fn of stats.handlers.get("moveend") || []) fn();
    assert.equal(stats.layouts.get("building-3d:visibility"), "none", "3D buildings must hide once pitch drops below 15");

    api.destroy();
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
    globalThis.getComputedStyle = prevGetComputedStyle;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancelRaf;
  }
});

test("createTransitMap falls back to minimal offline style without duplicating GPS marker and handles WebGL context lost/restored", async () => {
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevGetComputedStyle = globalThis.getComputedStyle;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;

  globalThis.window = { matchMedia: () => ({ matches: false }) };
  globalThis.document = {
    documentElement: makeElement(),
    createElement: () => makeElement(),
  };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => "rgb(15, 23, 42)" });
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 1;
  };
  globalThis.cancelAnimationFrame = () => {};

  const { mock, stats } = createMockMapLibre();
  let resizeCount = 0;
  let repaintCount = 0;
  const canvasListeners = new Map();
  const OrigMap = mock.Map;
  mock.Map = class extends OrigMap {
    constructor(opts) {
      super(opts);
      this._canvas = {
        style: {},
        addEventListener(type, fn) {
          if (!canvasListeners.has(type)) canvasListeners.set(type, new Set());
          canvasListeners.get(type).add(fn);
        },
        removeEventListener(type, fn) {
          canvasListeners.get(type)?.delete(fn);
        },
      };
    }
    resize() {
      resizeCount++;
    }
    triggerRepaint() {
      repaintCount++;
    }
  };

  const container = makeElement();
  let fallbackCount = 0;
  let webglLostCount = 0;
  let webglRestoredCount = 0;

  try {
    const api = await createTransitMap(container, prodData, {
      initialBasemap: "light",
      maplibregl: mock,
      onBasemapFallback: () => {
        fallbackCount++;
      },
      onWebGLContextLost: () => {
        webglLostCount++;
      },
      onWebGLContextRestored: () => {
        webglRestoredCount++;
      },
    });

    api.showUserLocation(-6.2, 106.82, 18, { follow: false });
    const countGpsMarkers = () =>
      [...stats.mountedMarkers].filter((m) => m.element?.className === "ptj-gps-marker").length;
    assert.equal(countGpsMarkers(), 1);

    // Gagal memuat style awal (sebelum style.load) -> fallback ke style kosong minimal 1x saja
    for (const fn of stats.handlers.get("error") || []) fn({ error: new Error("Failed to fetch") });
    for (const fn of stats.handlers.get("error") || []) fn({ error: new Error("Failed to fetch 2") });
    assert.equal(fallbackCount, 1);
    assert.equal(stats.setStyleCalls.length, 1);
    assert.deepEqual(stats.setStyleCalls[0].sources, {});
    assert.equal(stats.setStyleCalls[0].layers[0].id, "ptj-fallback-bg");

    // style.load dari fallback style tetap memasang layer transit tanpa menggandakan marker GPS
    for (const fn of stats.handlers.get("style.load") || []) fn();
    assert.ok(stats.sources.get("transit-lines"), "transit layers must attach on offline fallback style");
    assert.equal(countGpsMarkers(), 1, "GPS marker must stay single after offline fallback");

    // setBasemap dengan nama basemap sama saat masih fallback harus retry (bukan early-return)
    api.setBasemap("light");
    assert.equal(stats.setStyleCalls.length, 2);
    assert.match(String(stats.setStyleCalls[1]), /tiles\.openfreemap\.org\/styles\/liberty/);

    // WebGL context lost & restored
    let prevented = false;
    for (const fn of canvasListeners.get("webglcontextlost") || []) {
      fn({
        preventDefault() {
          prevented = true;
        },
      });
    }
    assert.equal(prevented, true);
    assert.equal(webglLostCount, 1);

    // Simulasikan source hilang saat konteks hilang, lalu pulih
    stats.sources.delete("transit-lines");
    for (const fn of canvasListeners.get("webglcontextrestored") || []) fn({});
    assert.equal(resizeCount, 1);
    assert.equal(repaintCount, 1);
    assert.equal(webglRestoredCount, 1);
    assert.ok(stats.sources.get("transit-lines"), "transit layers must re-attach after webglcontextrestored");
    assert.equal(countGpsMarkers(), 1, "GPS marker must stay single after webglcontextrestored");

    api.destroy();
    assert.equal(canvasListeners.get("webglcontextlost")?.size || 0, 0);
    assert.equal(canvasListeners.get("webglcontextrestored")?.size || 0, 0);
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
    globalThis.getComputedStyle = prevGetComputedStyle;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancelRaf;
  }
});

test("computeFollowCameraPadding clamps vertical padding on small screens, safeCssVar blocks injection, and tracking/3D stop resets padding to zero", async () => {
  // 1. Mobile 360x800 live tracking pitched & unpitched
  const mob800 = computeFollowCameraPadding({
    containerHeight: 800,
    mobile: true,
    trackingActive: true,
    pitched: true,
  });
  assert.equal(mob800.top, 104);
  assert.equal(mob800.bottom, 270);
  assert.ok(mob800.top + mob800.bottom <= Math.round(800 * 0.58));

  // 2. Layar pendek <= 640px di-clamp agar total padding vertikal <= 58%
  const mob540 = computeFollowCameraPadding({
    containerHeight: 540,
    mobile: true,
    trackingActive: true,
    pitched: true,
  });
  assert.ok(mob540.top > 0 && mob540.bottom > mob540.top);
  assert.ok(mob540.top + mob540.bottom <= Math.round(540 * 0.58) + 1);

  // 3. Desktop non-pitched & tinggi 0 -> padding nol
  assert.deepEqual(
    computeFollowCameraPadding({ containerHeight: 800, mobile: false, trackingActive: true, pitched: false }),
    { top: 0, bottom: 0, left: 0, right: 0 }
  );
  assert.deepEqual(computeFollowCameraPadding({ containerHeight: 0, mobile: true, trackingActive: true }), {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  });

  // 4. safeCssVar hanya meloloskan custom property valid
  assert.equal(safeCssVar("--line-krl-b"), "--line-krl-b");
  assert.equal(safeCssVar("--x);background:url(evil)"), "--muted-foreground");
  assert.equal(safeCssVar("red"), "--muted-foreground");
  assert.equal(safeCssVar(null), "--muted-foreground");

  // 5. Integrasi showUserLocation + setTrackingActive(false) mereset padding ke 0 pada mobile
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevGetComputedStyle = globalThis.getComputedStyle;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;

  globalThis.window = { matchMedia: (q) => ({ matches: q.includes("max-width: 767px") }) };
  globalThis.document = {
    documentElement: makeElement(),
    createElement: () => makeElement(),
  };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => "rgb(15, 23, 42)" });
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 1;
  };
  globalThis.cancelAnimationFrame = () => {};

  const { mock, stats } = createMockMapLibre();
  const container = makeElement();
  container.clientHeight = 800;
  const OrigMap = mock.Map;
  mock.Map = class extends OrigMap {
    constructor(opts) {
      super(opts);
      this._padding = { top: 0, bottom: 0, left: 0, right: 0 };
    }
    getContainer() {
      return container;
    }
    getPadding() {
      return this._padding;
    }
    easeTo(opts) {
      super.easeTo(opts);
      if (opts?.padding) this._padding = { ...opts.padding };
    }
  };

  try {
    const api = await createTransitMap(container, prodData, {
      initialBasemap: "light",
      maplibregl: mock,
    });
    api.showUserLocation(-6.2, 106.82, 15, {
      follow: true,
      trackingActive: true,
      pitch: 52,
    });
    const followCall = stats.easeToCalls.at(-1);
    assert.deepEqual(followCall.padding, { top: 104, bottom: 270, left: 0, right: 0 });

    api.setTrackingActive(false);
    const resetCall = stats.easeToCalls.at(-1);
    assert.deepEqual(resetCall.padding, { top: 0, bottom: 0, left: 0, right: 0 });

    // 3D on -> padding mobile, 3D off -> reset padding 0
    api.set3D(true);
    assert.deepEqual(stats.easeToCalls.at(-1).padding, { top: 76, bottom: 140, left: 0, right: 0 });
    api.set3D(false);
    assert.deepEqual(stats.easeToCalls.at(-1).padding, { top: 0, bottom: 0, left: 0, right: 0 });

    api.destroy();
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
    globalThis.getComputedStyle = prevGetComputedStyle;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancelRaf;
  }
});
