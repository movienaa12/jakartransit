import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createTransitMap, parseMapHash } from "./map.js";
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
      if (Number.isFinite(opts?.zoom)) this._zoom = opts.zoom;
      if (Number.isFinite(opts?.pitch)) this._pitch = opts.pitch;
    }
    jumpTo() {}
    fitBounds() {}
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
