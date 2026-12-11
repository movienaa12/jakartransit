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
    sources: new Map(),
    layers: new Map(),
    filters: new Map(),
    paints: new Map(),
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
      return { layers: [], sources: {} };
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
      return this;
    }
    remove() {}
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

    // Ganti basemap ke light memanggil setStyle tepat 1x (<= 1x)
    api.setBasemap("light");
    assert.equal(stats.setStyleCalls.length, 1);

    // DOM marker hanya untuk stasiun rel + Kalayang (~154), tidak ada halte TJ BRT di DOM
    const railAndKalayangCount = prodData.stations.filter(
      (s) => !["tj", "tjb", "royaltrans", "bsd", "nonbrt", "mikrotrans"].includes(s.mode)
    ).length;
    assert.equal(stats.markers.length, railAndKalayangCount);
    assert.equal(stats.markers.length, 154);

    // Trigger style.load -> pastikan 241 halte TJ BRT masuk ke source WebGL tj-brt-stops + label angka koridor
    for (const fn of stats.handlers.get("style.load") || []) fn();
    const tjSrc = stats.sources.get("tj-brt-stops");
    assert.ok(tjSrc, "expected WebGL source tj-brt-stops");
    assert.equal(tjSrc.data.features.length, 241);
    assert.ok(
      tjSrc.data.features.every((f) => /^(?:[1-9]|1[0-4])$/.test(String(f.properties?.code || ""))),
      "every TJ BRT stop feature must carry corridor code 1-14"
    );
    assert.ok(stats.layers.has("tj-brt-circle"));
    assert.ok(stats.layers.has("tj-brt-focus-halo"));

    const tjLabelLayer = stats.layers.get("tj-brt-label");
    assert.ok(tjLabelLayer, "expected WebGL symbol layer tj-brt-label");
    assert.equal(tjLabelLayer.type, "symbol");
    assert.deepEqual(tjLabelLayer.layout?.["text-field"], ["get", "code"]);
    assert.equal(tjLabelLayer.layout?.["text-allow-overlap"], true);
    assert.equal(tjLabelLayer.layout?.["text-ignore-placement"], true);
    assert.equal(tjLabelLayer.paint?.["text-color"], "#FFFFFF");

    const tjLineLabelLayer = stats.layers.get("transit-lines-tj-label");
    assert.ok(tjLineLabelLayer, "expected WebGL line symbol layer transit-lines-tj-label");
    assert.equal(tjLineLabelLayer.type, "symbol");
    assert.equal(tjLineLabelLayer.layout?.["symbol-placement"], "line");
    assert.deepEqual(tjLineLabelLayer.layout?.["text-field"], ["get", "code"]);

    // Fokus pada halte TJ BRT menyalakan filter halo fokus, sinkron label angka, & ekspresi radius valid
    const sampleTj = prodData.stations.find((s) => s.mode === "tj");
    api.focusStation(sampleTj.id, { openPopup: false });
    assert.deepEqual(stats.filters.get("tj-brt-focus-halo"), ["==", ["get", "id"], sampleTj.id]);
    assert.deepEqual(stats.filters.get("tj-brt-label"), stats.filters.get("tj-brt-circle"));
    assert.equal(stats.paints.get("tj-brt-circle:circle-radius")?.[0], "interpolate");
    assert.equal(stats.paints.get("simple-halte-circle:circle-radius")?.[0], "interpolate");

    // Mode TJ mempertahankan label garis koridor BRT aktif
    api.setMode("tj");
    assert.ok(stats.filters.get("transit-lines-tj-label"), "expected filter on transit-lines-tj-label");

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
