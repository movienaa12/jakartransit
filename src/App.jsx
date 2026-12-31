import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  CornerDownRight,
  Crosshair,
  ExternalLink,
  Flag,
  Footprints,
  Info,
  Layers,
  Lightbulb,
  Map as MapIcon,
  MapPinned,
  Maximize2,
  Minus,
  Moon,
  Navigation,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  Search,
  SkipForward,
  Sun,
  Waypoints,
  WifiOff,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BsdLinkNotice,
  LineDetailPanel,
  ModeIcon,
  ModeRingBadge,
  StationDetailPanel,
  StationExtraCodePills,
  StationRingCluster,
} from "@/components/DetailPanels.jsx";
import RoutePlanner, {
  HubTransitSwipeCard,
  MiniPidsRouteStrip,
} from "@/components/RoutePlanner.jsx";
import NearbyRadarCard from "@/components/NearbyRadarCard.jsx";
import QuickOnboardCard from "@/components/QuickOnboardCard.jsx";
import { createTransitMap, parseMapHash, unwrapAngleDeg } from "@/lib/map.js";
import {
  applyScheduleDepartureClick,
  applyTrackingBranchOption,
  areSchedulesLoaded,
  BSD_LINE_META,
  buildHubTransitPreview,
  buildNearbyDepartureRoute,
  buildQuickOnboardRoute,
  buildSearchIndex,
  buildSimulationTrack,
  clockOf,
  confirmTransitHandoff,
  createTrackingSession,
  ensureSchedulesLoaded,
  estimateTrackingStopEtaSec,
  evaluateTrackingProgress,
  filterTransitData,
  findNearestStation,
  findQuickOnboardStation,
  findRouteOptions,
  getActiveLegBranchOptions,
  getActiveLegTrainCandidates,
  getHubTransitGroups,
  getLineDisplayName,
  getLineFareInfo,
  getLineRouteLabel,
  getLineVisual,
  getNearestStationRadar,
  getQuickOnboardOptions,
  getRouteDayDepartures,
  getStationCodes,
  getTrackingStopStatus,
  getTransitHandoffDepartures,
  GPS_LOW_ACCURACY_METERS,
  HUB_TRANSIT_MAX_FUTURE_MINUTES,
  isBusMode,
  isPlangMode,
  isSchedulePeriod,
  isStationOperational,
  matchesSchedulePeriod,
  KALAYANG_LINE_META,
  KRL_LINE_META,
  loadLazyTransitMode,
  LRT_LINE_META,
  mergeLazyTransitData,
  MODE_META,
  MODE_ORDER,
  normalize,
  nowWIB,
  pickNearestTransitDeparture,
  reconcileTrackingTrainSwitch,
  rescheduleRouteFromLeg,
  resolveRouteBoardingAnchor,
  resolveScheduleFilterSec,
  resolveTrackableRoute,
  resolveTrackingStopWindow,
  resolveTransitLookupNow,
  requestCurrentPositionWithFallback,
  restoreTrackingSnapshot,
  resyncTrackingAfterResume,
  sampleSimulationTrack,
  serializeTrackingSnapshot,
  SIM_DEFAULT_DURATION_SEC,
  SIM_DWELL_MS,
  softSnapGpsToRouteSegment,
  sortLines,
  splitRouteAtLegStop,
  ROYALTRANS_LINE_META,
  TJ_LINE_META,
  TJB_LINE_META,
  TRACKING_SNAPSHOT_MAX_AGE_MS,
  TRACKING_SNAPSHOT_STORAGE_KEY,
  updateTrackingDestination,
} from "@/lib/transit.js";

function setHash(hash) {
  const url = hash ? `#${hash}` : location.pathname + location.search;
  history.replaceState(null, "", url);
}

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Abaikan bila storage diblokir (mode privat / iframe sandbox).
  }
}

function removeStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Abaikan bila storage diblokir (mode privat / iframe sandbox).
  }
}

const TRACKING_SNAPSHOT_THROTTLE_MS = 8000;
const AUTO_RECENTER_IDLE_MS = 10000;

function formatTrackingRouteCode(session, progress) {
  const legs = session?.route?.legs || [];
  const currLegIdx = Number.isInteger(progress?.activeLegIndex)
    ? progress.activeLegIndex
    : progress?.currentStop?.legIndex;
  const activeLeg =
    (Number.isInteger(currLegIdx) && legs[currLegIdx]?.type === "ride"
      ? legs[currLegIdx]
      : legs.find((l) => l.type === "ride")) || null;
  const activeTrainId = activeLeg?.trainId || session?.trainId;
  if (activeTrainId) return `KA ${activeTrainId}`;
  const line = activeLeg?.line || null;
  if (!line) return "";
  const vis = getLineVisual(line, line.mode);
  const code = line.ref || vis?.code || "";
  if (line.mode === "tj") return code ? `TJ ${code}` : "TJ";
  if (line.mode === "mrt") return "MRT";
  if (line.mode === "lrt-jabodebek" || line.mode === "lrt-jakarta") return code ? `LRT ${code}` : "LRT";
  if (line.mode === "kalayang") return "Kalayang";
  if (line.mode === "krl") return code ? `KRL ${code}` : "KRL";
  return code || getLineDisplayName(line) || "";
}

function getTrackingStopUnit(session, progress) {
  const legs = session?.route?.legs || [];
  const currLegIdx = Number.isInteger(progress?.activeLegIndex)
    ? progress.activeLegIndex
    : progress?.currentStop?.legIndex;
  const activeLeg =
    (Number.isInteger(currLegIdx) && legs[currLegIdx]?.type === "ride"
      ? legs[currLegIdx]
      : legs.find((l) => l.type === "ride")) || null;
  const mode = activeLeg?.line?.mode;
  if (mode === "mikrotrans") return "titik";
  if (isBusMode(mode)) return "halte";
  return "stasiun";
}

function getTrackingActiveTerminus(session, progress) {
  const legs = session?.route?.legs || [];
  const currLegIdx = Number.isInteger(progress?.activeLegIndex)
    ? progress.activeLegIndex
    : progress?.currentStop?.legIndex;
  const activeLeg =
    (Number.isInteger(currLegIdx) && legs[currLegIdx]?.type === "ride"
      ? legs[currLegIdx]
      : legs.find((l) => l.type === "ride")) || null;
  const rawTerminus =
    activeLeg?.trainDest ||
    activeLeg?.stops?.[activeLeg.stops.length - 1]?.name ||
    progress?.destinationStationName ||
    session?.route?.to?.name ||
    "";
  return shortTransitHubName(rawTerminus) || rawTerminus || "Tujuan";
}

function shortTransitHubName(name) {
  return String(name || "")
    .replace(/^(?:Stasiun|Halte|Terminal|Term\.)\s+/i, "")
    .trim();
}

function routeOptionKey(opt) {
  if (!opt) return "";
  const lines = (opt.legs || [])
    .filter((l) => l.type === "ride")
    .map((l) => l.line?.id || "")
    .join(">");
  return `${opt.viaLabel || ""}|${lines}`;
}

function dateIsoFromParts(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function parseDateIso(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return null;
  return {
    y: dt.getUTCFullYear(),
    m: dt.getUTCMonth() + 1,
    d: dt.getUTCDate(),
    dow: dt.getUTCDay(),
  };
}

function ModeFilterPills({ mode, onChange, elevated = false }) {
  const pills = [
    { id: "all", label: "Semua", bgClass: null },
    ...MODE_ORDER.map((m) => ({
      id: m,
      label: MODE_META[m].short,
      bgClass: MODE_META[m].bgClass,
    })),
  ];

  return (
    <div className="relative">
      <div
        role="group"
        aria-label="Saring moda transportasi"
        className={`ptj-no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto py-0.5 pl-1 ${elevated ? "pr-1" : "pr-7"
          }`}
      >
        {pills.map((p) => {
          const active = mode === p.id;
          return (
            <Button
              key={p.id}
              type="button"
              size="sm"
              variant={active ? "default" : "outline"}
              aria-pressed={active}
              onClick={() => onChange(p.id)}
              className={`h-11 shrink-0 cursor-pointer rounded-full pr-3.5 pl-1.5 text-xs font-bold active:translate-y-0 active:scale-95 md:h-9 ${active
                ? "border-primary bg-primary text-primary-foreground shadow-sm hover:bg-primary/90"
                : elevated
                  ? "border-border/80 bg-card/95 text-foreground shadow-sm backdrop-blur-md hover:bg-muted dark:bg-card/95 dark:hover:bg-muted"
                  : "border-border/80 bg-card text-foreground hover:bg-muted dark:bg-card dark:hover:bg-muted"
                }`}
            >
              <span
                aria-hidden="true"
                className={`flex size-6 shrink-0 items-center justify-center rounded-md ${active
                  ? "bg-primary-foreground/20 text-primary-foreground"
                  : p.bgClass
                    ? `${p.bgClass} text-primary-foreground shadow-2xs`
                    : "bg-muted text-foreground"
                  }`}
              >
                <ModeIcon mode={p.id} className="size-3.5" />
              </span>
              <span>{p.label}</span>
            </Button>
          );
        })}
      </div>
      {!elevated && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -right-1 w-8 bg-gradient-to-l from-background via-background/80 to-transparent"
        />
      )}
    </div>
  );
}

function MapCompassResetControl({ is3D, bearingRef, onReset }) {
  const [rotated, setRotated] = useState(false);
  const lastAngleRef = useRef(0);
  const iconRef = useRef(null);

  useEffect(() => {
    const updateBearing = (nextBearing) => {
      const deg = nextBearing || 0;
      const unwrapped = unwrapAngleDeg(lastAngleRef.current, -deg);
      lastAngleRef.current = unwrapped;
      if (iconRef.current) {
        iconRef.current.style.transform = `rotate(${Math.round(unwrapped)}deg)`;
      }
      const nextRotated = Math.abs(deg) > 1;
      setRotated((prev) => (prev === nextRotated ? prev : nextRotated));
    };
    bearingRef.current = updateBearing;
    return () => {
      if (bearingRef.current === updateBearing) bearingRef.current = null;
    };
  }, [bearingRef]);

  const visible = is3D || rotated;
  useEffect(() => {
    if (visible && iconRef.current) {
      iconRef.current.style.transform = `rotate(${Math.round(lastAngleRef.current)}deg)`;
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <>
      <Separator />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        title="Reset arah utara peta"
        aria-label="Reset arah utara peta"
        onClick={onReset}
        className="size-11 cursor-pointer rounded-none text-foreground hover:bg-muted dark:hover:bg-muted md:size-10"
      >
        <Compass
          ref={iconRef}
          className="size-4"
          style={{ transform: `rotate(${Math.round(lastAngleRef.current)}deg)` }}
          aria-hidden="true"
        />
      </Button>
    </>
  );
}

function usePresence(open, exitMs = 150) {
  const [rendered, setRendered] = useState(open);
  useEffect(() => {
    if (open) {
      setRendered(true);
      return undefined;
    }
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduce || exitMs <= 0) {
      setRendered(false);
      return undefined;
    }
    const id = setTimeout(() => setRendered(false), exitMs);
    return () => clearTimeout(id);
  }, [open, exitMs]);
  return open || rendered;
}

export default function App() {
  const rawData = typeof window !== "undefined" ? window.TRANSIT_DATA : null;
  const baseData = useMemo(() => filterTransitData(rawData), [rawData]);
  const [lazyChunks, setLazyChunks] = useState({ nonbrt: null, mikrotrans: null });
  const lazyChunksRef = useRef({ nonbrt: null, mikrotrans: null });
  const [lazyLoading, setLazyLoading] = useState({ nonbrt: false, mikrotrans: false });
  const lazyReqRef = useRef({ nonbrt: null, mikrotrans: null });
  const mergedFullDataRef = useRef({ base: null, nb: null, mk: null, data: null });
  const [schedulesLoaded, setSchedulesLoaded] = useState(() => areSchedulesLoaded());
  const [toast, setToast] = useState({ open: false, text: "" });
  const toastTimerRef = useRef(null);
  const showToast = useCallback((msg, ms = 3200) => {
    clearTimeout(toastTimerRef.current);
    setToast({ open: true, text: msg });
    toastTimerRef.current = setTimeout(
      () => setToast((prev) => (prev.open ? { ...prev, open: false } : prev)),
      ms
    );
  }, []);

  const loadSchedules = useCallback(
    ({ silent = false } = {}) =>
      ensureSchedulesLoaded()
        .then((ok) => {
          setSchedulesLoaded(true);
          return Boolean(ok);
        })
        .catch((err) => {
          console.error("[jakartransit] Gagal memuat data jadwal:", err);
          if (!silent) {
            showToast(
              navigator.onLine === false
                ? "Jadwal gagal dimuat saat offline"
                : "Gagal memuat data jadwal. Coba muat ulang halaman.",
              3600
            );
          }
          return false;
        }),
    [showToast]
  );

  const ensureLazyMode = useCallback((modeId, { commit = true } = {}) => {
    if (modeId !== "nonbrt" && modeId !== "mikrotrans") return Promise.resolve(null);
    if (lazyChunksRef.current[modeId]) return Promise.resolve(lazyChunksRef.current[modeId]);
    if (lazyReqRef.current[modeId]) return lazyReqRef.current[modeId];
    setLazyLoading((prev) => (prev[modeId] ? prev : { ...prev, [modeId]: true }));
    const p = loadLazyTransitMode(modeId)
      .then((chunk) => {
        if (chunk) {
          lazyChunksRef.current = { ...lazyChunksRef.current, [modeId]: chunk };
          if (commit) {
            setLazyChunks((prev) =>
              prev[modeId] === chunk ? prev : { ...prev, [modeId]: chunk }
            );
          }
        }
        return chunk;
      })
      .catch((err) => {
        console.error(`[jakartransit] Gagal memuat data moda ${modeId}:`, err);
        lazyReqRef.current[modeId] = null;
        return null;
      })
      .finally(() => {
        setLazyLoading((prev) => (!prev[modeId] ? prev : { ...prev, [modeId]: false }));
      });
    lazyReqRef.current[modeId] = p;
    return p;
  }, []);

  const ensureAllLazyData = useCallback(async () => {
    const [nb, mk] = await Promise.all([
      ensureLazyMode("nonbrt", { commit: false }),
      ensureLazyMode("mikrotrans", { commit: false }),
    ]);
    // Batch satu kali pembaruan state agar mergeLazyTransitData, buildSearchIndex & updateData hanya berjalan 1x
    setLazyChunks((prev) =>
      prev.nonbrt === (nb || prev.nonbrt) && prev.mikrotrans === (mk || prev.mikrotrans)
        ? prev
        : { nonbrt: nb || prev.nonbrt, mikrotrans: mk || prev.mikrotrans }
    );
    const cache = mergedFullDataRef.current;
    if (cache.base === baseData && cache.nb === nb && cache.mk === mk && cache.data) {
      return cache.data;
    }
    const merged = mergeLazyTransitData(baseData, [nb, mk].filter(Boolean));
    mergedFullDataRef.current = { base: baseData, nb, mk, data: merged };
    return merged;
  }, [baseData, ensureLazyMode]);

  const data = useMemo(() => {
    const nb = lazyChunks.nonbrt;
    const mk = lazyChunks.mikrotrans;
    const cache = mergedFullDataRef.current;
    if (nb && mk && cache.base === baseData && cache.nb === nb && cache.mk === mk && cache.data) {
      return cache.data;
    }
    const merged = mergeLazyTransitData(baseData, [nb, mk]);
    if (nb && mk) {
      mergedFullDataRef.current = { base: baseData, nb, mk, data: merged };
    }
    return merged;
  }, [baseData, lazyChunks.nonbrt, lazyChunks.mikrotrans]);

  const [theme, setTheme] = useState(() => {
    const saved = readStorage("ptj-theme");
    if (saved === "dark" || saved === "light") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  const [basemap, setBasemap] = useState(() => {
    const saved = readStorage("ptj-basemap");
    if (
      saved === "light" ||
      saved === "dark" ||
      saved === "osm" ||
      saved === "positron" ||
      saved === "bright" ||
      saved === "liberty" ||
      saved === "dark3d"
    ) {
      return saved;
    }
    return theme === "dark" ? "dark" : "light";
  });

  const [is3D, setIs3D] = useState(false);
  const compassBearingRef = useRef(null);

  const [tab, setTab] = useState("stasiun");
  const [mode, setMode] = useState("all");
  const [selectedLineId, setSelectedLineId] = useState(null);
  const [selectedStationId, setSelectedStationId] = useState(null);

  const [lineQuery, setLineQuery] = useState("");
  const [stationQuery, setStationQuery] = useState("");
  const [stationLimit, setStationLimit] = useState(40);

  const [originId, setOriginId] = useState(null);
  const [destId, setDestId] = useState(null);
  const [departDate, setDepartDate] = useState(""); // "" = hari ini (WIB), atau "YYYY-MM-DD"
  // State waktu khusus mode eksplorasi jadwal: "" (sekarang), "any" (kapan saja), "pagi"|"siang"|"sore"|"malam", atau "HH:MM"
  const [scheduleTimeFilter, setScheduleTimeFilter] = useState("");
  const [transferBuffers, setTransferBuffers] = useState({}); // { [stationId]: menit }
  const [selectedRouteVia, setSelectedRouteVia] = useState(null);
  const [pickedDeparture, setPickedDeparture] = useState(null);
  const [useLoopRoute, setUseLoopRoute] = useState(false); // pilih rute memutar (lingkar Cikarang arah sebaliknya)
  const [clockTick, setClockTick] = useState(0);

  // State khusus mode live GPS tracking (terisolasi penuh dari scheduleTimeFilter & findRouteOptions)
  const [activeTrackingSession, setActiveTrackingSession] = useState(null);
  const [trackingProgress, setTrackingProgress] = useState(null);
  const [trackingCompletedSummary, setTrackingCompletedSummary] = useState(null);
  const [simState, setSimState] = useState({
    active: false,
    playing: false,
    speed: 1,
    progress: 0,
    dwelling: false,
    guidance: null,
  });
  const simTrackRef = useRef(null);
  const simProgressRef = useRef(0);
  const simDwellUntilRef = useRef(0);
  const simDwelledIdsRef = useRef(new Set());
  const simPrev3DRef = useRef(false);
  const simBearingRef = useRef(null);
  const simLastHudSyncRef = useRef(0);
  const simLastGuidanceIdRef = useRef(null);
  const [showHudDetails, setShowHudDetails] = useState(false);
  const [trainSwitchOpen, setTrainSwitchOpen] = useState(false);
  const [hubTransitPreview, setHubTransitPreview] = useState(null);
  const wakeLockSupported =
    typeof navigator !== "undefined" &&
    "wakeLock" in navigator &&
    typeof navigator.wakeLock?.request === "function";
  const [keepScreenOn, setKeepScreenOn] = useState(false);
  const [mapStyleOpen, setMapStyleOpen] = useState(false);
  const [quickOnboard, setQuickOnboard] = useState({
    open: false,
    locating: false,
    station: null,
    meters: null,
    userCoords: null,
    nearbyStations: [],
    error: "",
    options: [],
  });
  const [nearbyRadar, setNearbyRadar] = useState({
    open: false,
    locating: false,
    userCoords: null,
    primary: null,
    secondary: null,
    stations: [],
    active: null,
    departures: [],
    isOperationalEnded: false,
    dateLabel: "",
    error: "",
  });
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine === false : false
  );
  const [swUpdateAvailable, setSwUpdateAvailable] = useState(
    () => typeof window !== "undefined" && Boolean(window.__PTJ_UPDATE_SW__)
  );
  const [isPageHidden, setIsPageHidden] = useState(() =>
    typeof document !== "undefined" ? Boolean(document.hidden) : false
  );
  const [mapPopupOpen, setMapPopupOpen] = useState(false);
  const watchIdRef = useRef(null);
  const trackingSessionRef = useRef(null);
  const trackingProgressRef = useRef(null);
  const lastGpsFixRef = useRef(null);
  const recentGpsFixesRef = useRef([]);
  const lastSnapshotSaveRef = useRef(0);
  const lastHiddenAtRef = useRef(null);
  const lastResumeAtRef = useRef(0);
  const didRestoreTrackingRef = useRef(false);
  const autoRecenterTimerRef = useRef(null);
  const canAutoRecenterRef = useRef(false);
  const pendingUserLocationRef = useRef(null);
  const cancelResumeGeoRef = useRef(null);
  const wakeLockSentinelRef = useRef(null);
  const keepScreenOnRef = useRef(false);
  trackingSessionRef.current = activeTrackingSession;
  trackingProgressRef.current = trackingProgress;
  keepScreenOnRef.current = keepScreenOn;

  const clearAutoRecenterTimer = useCallback(() => {
    if (autoRecenterTimerRef.current !== null) {
      clearTimeout(autoRecenterTimerRef.current);
      autoRecenterTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (scheduleTimeFilter) return;
    const id = setInterval(() => setClockTick((t) => t + 1), 60000);
    return () => clearInterval(id);
  }, [scheduleTimeFilter]);

  // Refresh ETA tracking terkunci secara berkala tanpa menyentuh scheduleTimeFilter atau pencarian rute
  useEffect(() => {
    if (!activeTrackingSession || activeTrackingSession.isSimulation) return;
    const id = setInterval(() => {
      const session = trackingSessionRef.current;
      if (!session) return;
      const fix = lastGpsFixRef.current;
      const freshFix =
        fix && Number.isFinite(fix.timestamp) && Date.now() - fix.timestamp <= 45000 ? fix : null;
      setTrackingProgress((prev) => {
        const next = evaluateTrackingProgress(session, freshFix, prev, null, {
          allStations: data?.stations,
        });
        trackingProgressRef.current = next;
        return next;
      });
    }, 30000);
    return () => clearInterval(id);
  }, [activeTrackingSession?.lockedTripId, data]);

  const persistTrackingSnapshot = useCallback((session, progress, { force = false } = {}) => {
    if (!session || session.isSimulation) return;
    const nowMs = Date.now();
    if (!force && nowMs - lastSnapshotSaveRef.current < TRACKING_SNAPSHOT_THROTTLE_MS) return;
    const snap = serializeTrackingSnapshot(session, progress, { savedAt: nowMs });
    if (!snap) return;
    writeStorage(TRACKING_SNAPSHOT_STORAGE_KEY, JSON.stringify(snap));
    lastSnapshotSaveRef.current = nowMs;
  }, []);

  const clearTrackingSnapshot = useCallback(() => {
    lastSnapshotSaveRef.current = 0;
    removeStorage(TRACKING_SNAPSHOT_STORAGE_KEY);
  }, []);

  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockSentinelRef.current;
    wakeLockSentinelRef.current = null;
    if (!sentinel) return;
    try {
      await sentinel.release();
    } catch {
      // Abaikan bila Wake Lock sudah dilepas browser.
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    if (!wakeLockSupported) return false;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return false;
    if (wakeLockSentinelRef.current) return true;
    try {
      const sentinel = await navigator.wakeLock.request("screen");
      wakeLockSentinelRef.current = sentinel;
      sentinel.addEventListener("release", () => {
        if (wakeLockSentinelRef.current === sentinel) {
          wakeLockSentinelRef.current = null;
        }
      });
      return true;
    } catch {
      return false;
    }
  }, [wakeLockSupported]);

  const handleToggleKeepScreenOn = useCallback(() => {
    if (!wakeLockSupported) {
      showToast("Browser ini belum mendukung fitur layar tetap nyala");
      return;
    }
    const next = !keepScreenOnRef.current;
    setKeepScreenOn(next);
    if (next) {
      requestWakeLock().then((ok) => {
        if (ok) {
          showToast("Layar tetap nyala aktif");
        } else {
          setKeepScreenOn(false);
          showToast("Gagal mengaktifkan layar tetap nyala");
        }
      });
    } else {
      releaseWakeLock();
      showToast("Layar tetap nyala dimatikan");
    }
  }, [wakeLockSupported, requestWakeLock, releaseWakeLock, showToast]);

  useEffect(() => {
    if (activeTrackingSession) {
      setNearbyRadar((prev) => (prev.open ? { ...prev, open: false } : prev));
    } else {
      setHubTransitPreview(null);
    }
  }, [activeTrackingSession]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onOnline = () => {
      setIsOffline(false);
      mapApiRef.current?.setBasemap(basemapRef.current);
    };
    const onOffline = () => setIsOffline(true);
    const onSwNeedRefresh = () => setSwUpdateAvailable(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("ptj:sw-need-refresh", onSwNeedRefresh);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("ptj:sw-need-refresh", onSwNeedRefresh);
    };
  }, []);

  useEffect(() => {
    return () => {
      clearTimeout(toastTimerRef.current);
      clearTimeout(mapResizeTimerRef.current);
      clearTimeout(focusTimerRef.current);
      clearAutoRecenterTimer();
      cancelResumeGeoRef.current?.();
      cancelResumeGeoRef.current = null;
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      releaseWakeLock();
    };
  }, [releaseWakeLock, clearAutoRecenterTimer]);

  useEffect(() => {
    setSelectedRouteVia(null);
    setPickedDeparture(null);
    setTransferBuffers({});
    setUseLoopRoute(false);
  }, [originId, destId]);

  const handleChangeTransferBuffer = useCallback((stationId, minutes) => {
    if (!stationId) return;
    setPickedDeparture(null);
    setTransferBuffers((prev) => {
      const next = { ...prev };
      if (!minutes || minutes <= 3) delete next[stationId];
      else next[stationId] = minutes;
      return next;
    });
  }, []);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [showLegendLines, setShowLegendLines] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 767px)").matches : false
  );
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = (e) => setIsMobile(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const [locating, setLocating] = useState(false);
  const [locatingOrigin, setLocatingOrigin] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");

  const mapContainerRef = useRef(null);
  const mapApiRef = useRef(null);
  const stationSearchRef = useRef(null);
  const lineSearchRef = useRef(null);
  const scrollAreaRef = useRef(null);
  const sheetRef = useRef(null);
  const sheetDragRef = useRef(null);
  const mapStyleDialogRef = useRef(null);
  const mapStyleTriggerRef = useRef(null);
  const wasMapStyleOpenRef = useRef(false);
  const mapResizeTimerRef = useRef(null);
  const focusTimerRef = useRef(null);

  const scheduleMapResize = useCallback(() => {
    clearTimeout(mapResizeTimerRef.current);
    mapResizeTimerRef.current = setTimeout(() => mapApiRef.current?.invalidateSize(), 300);
  }, []);

  const clearSheetDragStyle = useCallback(() => {
    const el = sheetRef.current;
    if (!el) return;
    el.style.transform = "";
    el.style.transition = "";
  }, []);

  useEffect(() => {
    sheetDragRef.current = null;
    clearSheetDragStyle();
  }, [sheetOpen, isMobile, clearSheetDragStyle]);

  useEffect(() => clearSheetDragStyle, [clearSheetDragStyle]);

  const handleSheetPointerDown = (e) => {
    if (!isMobile || !sheetOpen) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Jangan ganggu klik tombol aksi header selain handle tarik.
    if (e.target?.closest?.("button:not([data-sheet-handle])")) return;
    sheetDragRef.current = {
      id: e.pointerId,
      startY: e.clientY,
      lastY: e.clientY,
      lastTime: performance.now(),
      velocityY: 0,
      dy: 0,
      moved: false,
      swiped: false,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleSheetPointerMove = (e) => {
    const drag = sheetDragRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    const now = performance.now();
    const dt = now - drag.lastTime;
    if (dt >= 4) {
      drag.velocityY = (e.clientY - drag.lastY) / dt;
      drag.lastY = e.clientY;
      drag.lastTime = now;
    }
    const dy = e.clientY - drag.startY;
    drag.dy = dy;
    if (!drag.moved) {
      if (Math.abs(dy) < 4) return;
      drag.moved = true;
    }
    const el = sheetRef.current;
    if (!el) return;
    el.style.transition = "none";
    el.style.transform = dy > 0 ? `translateY(${Math.round(dy)}px)` : "translateY(0px)";
  };

  const finishSheetDrag = (e, cancelled = false) => {
    const drag = sheetDragRef.current;
    if (!drag || (e && drag.id !== e.pointerId)) return;
    e?.currentTarget?.releasePointerCapture?.(drag.id);
    clearSheetDragStyle();
    const shouldClose =
      !cancelled && (drag.dy > 70 || (drag.dy > 24 && drag.velocityY > 0.45));
    sheetDragRef.current = drag.moved ? { ...drag, id: null, swiped: true } : null;
    if (shouldClose) {
      setSheetOpen(false);
      scheduleMapResize();
    }
  };

  const handleSheetClickCapture = (e) => {
    if (sheetDragRef.current?.swiped) {
      e.preventDefault();
      e.stopPropagation();
    }
    sheetDragRef.current = null;
  };

  const lineById = useMemo(() => {
    const map = Object.create(null);
    for (const l of data?.lines || []) map[l.id] = l;
    return map;
  }, [data]);

  const stationById = useMemo(() => {
    const map = Object.create(null);
    for (const s of data?.stations || []) map[s.id] = s;
    return map;
  }, [data]);

  const searchIndex = useMemo(() => (data ? buildSearchIndex(data) : []), [data]);

  const { departInfo, todayIso, tomorrowIso, activeDateIso, defaultTimeLabel, nowSec } = useMemo(() => {
    const now = nowWIB();
    const tIso = dateIsoFromParts(now.y, now.m, now.d);
    const tmIso = dateIsoFromParts(now.y, now.m, now.d + 1);
    const effIso = departDate || tIso;
    const parsed = parseDateIso(effIso) || { y: now.y, m: now.m, d: now.d, dow: now.dow };
    const isToday = effIso === tIso;
    const liveLabel = clockOf(now.sec);

    const sec = resolveScheduleFilterSec(scheduleTimeFilter, { isToday, nowSec: now.sec });

    return {
      departInfo: { ...parsed, sec, transferBuffers },
      todayIso: tIso,
      tomorrowIso: tmIso,
      activeDateIso: effIso,
      defaultTimeLabel: liveLabel,
      nowSec: now.sec,
    };
  }, [departDate, scheduleTimeFilter, transferBuffers, clockTick]);

  const allRouteOptions = useMemo(() => {
    if (!data || !originId || !destId || !schedulesLoaded) return [];
    return findRouteOptions(data, originId, destId, departInfo);
  }, [data, originId, destId, departInfo, schedulesLoaded]);

  // Rute memutar tidak dicampur di daftar Tercepat/Paling lambat; tampil hanya bila dipilih "Memutar".
  const loopRouteOption = useMemo(
    () => allRouteOptions.find((o) => o.isLoopAlt) || null,
    [allRouteOptions]
  );
  const directRouteOption = useMemo(
    () => allRouteOptions.find((o) => !o.isLoopAlt) || null,
    [allRouteOptions]
  );
  const routeOptions = useMemo(() => {
    const wantLoop = useLoopRoute && Boolean(loopRouteOption);
    const picked = allRouteOptions.filter((o) => Boolean(o.isLoopAlt) === wantLoop);
    return picked.length ? picked : allRouteOptions;
  }, [allRouteOptions, useLoopRoute, loopRouteOption]);

  const activeRouteIdx = useMemo(() => {
    if (!selectedRouteVia) return 0;
    const idx = routeOptions.findIndex((o) => routeOptionKey(o) === selectedRouteVia);
    return idx >= 0 ? idx : 0;
  }, [routeOptions, selectedRouteVia]);

  const baseRoute = routeOptions[activeRouteIdx] || routeOptions[0] || null;

  const dayDepartures = useMemo(() => {
    if (!data || !baseRoute || baseRoute.sameStation || !schedulesLoaded) return [];
    const isFullDayBrowse = scheduleTimeFilter === "any" || isSchedulePeriod(scheduleTimeFilter);
    const scanFrom = isFullDayBrowse ? 4 * 3600 : departInfo.sec;
    return getRouteDayDepartures(data, baseRoute, departInfo.dow, {
      afterSec: scanFrom,
      limit: isFullDayBrowse ? 200 : 8,
      transferBuffers,
    });
  }, [data, baseRoute, scheduleTimeFilter, departInfo, transferBuffers, schedulesLoaded]);

  const route = useMemo(() => {
    if (!baseRoute || baseRoute.sameStation) return baseRoute;
    if (!pickedDeparture) {
      const isFullDayBrowse = scheduleTimeFilter === "any" || isSchedulePeriod(scheduleTimeFilter);
      if (isFullDayBrowse && dayDepartures.length > 0) {
        if (isSchedulePeriod(scheduleTimeFilter)) {
          const inPeriod = dayDepartures.find((s) =>
            matchesSchedulePeriod(s.departSec, scheduleTimeFilter)
          );
          if (inPeriod) return inPeriod;
        }
        return dayDepartures[0];
      }
      return baseRoute;
    }
    if (pickedDeparture.customRoute) return pickedDeparture.customRoute;
    return (
      dayDepartures.find(
        (s) =>
          s.departSec === pickedDeparture.departSec &&
          s.arriveSec === pickedDeparture.arriveSec
      ) || baseRoute
    );
  }, [baseRoute, pickedDeparture, dayDepartures, scheduleTimeFilter]);

  const groupedLines = useMemo(() => {
    if (!data) return [];
    const nq = normalize(lineQuery);
    const visible = data.lines
      .filter((l) => {
        if (mode !== "all" && l.mode !== mode) return false;
        if (!nq) return true;
        const krl = KRL_LINE_META[l.id];
        const lrt = LRT_LINE_META[l.id];
        const kalayang = KALAYANG_LINE_META[l.id];
        const bsd = BSD_LINE_META[l.id];
        const tj = TJ_LINE_META[l.id];
        const tjb = TJB_LINE_META[l.id];
        const rt = ROYALTRANS_LINE_META[l.id];
        const hay = normalize(
          `${getLineDisplayName(l)} ${l.displayName || ""} ${l.ref || ""} ${krl?.code || lrt?.code || kalayang?.code || bsd?.code || tj?.code || tjb?.code || rt?.code || ""
          } ${krl?.colorName || lrt?.colorName || kalayang?.colorName || bsd?.colorName || tj?.colorName || tjb?.colorName || rt?.colorName || ""} ${lrt?.operator || kalayang?.operator || bsd?.operator || tj?.operator || tjb?.operator || rt?.operator || ""
          } ${getLineRouteLabel(l)} ${l.from || ""} ${l.to || ""} ${MODE_META[l.mode]?.label || ""} ${l.mode === "krl" ? "krl commuter" : ""
          } ${l.mode === "kalayang" ? "kalayang skytrain apm bandara soekarno hatta soetta cgk" : ""} ${l.mode === "bsd" ? "bsd link shuttle bus" : ""
          } ${l.mode === "tj" ? "koridor busway transjakarta brt" : ""} ${l.mode === "tj-lintas" ? "lintas koridor brt transjakarta busway" : ""} ${l.mode === "nonbrt" ? "non brt reguler transjakarta pengumpan bus" : ""} ${l.mode === "mikrotrans" ? "mikrotrans angkot jaklingko jak gratis" : ""} ${l.mode === "tjb" ? "transjabodetabek pengumpan perbatasan bus non brt" : ""} ${l.mode === "royaltrans" ? "royaltrans bus premium komersial transjakarta" : ""}`
        );
        return hay.includes(nq);
      })
      .slice()
      .sort(sortLines);

    const groups = {};
    for (const l of visible) {
      (groups[l.mode] || (groups[l.mode] = [])).push(l);
    }
    return MODE_ORDER.filter((m) => groups[m]).map((m) => ({
      mode: m,
      meta: MODE_META[m],
      items: groups[m],
    }));
  }, [data, mode, lineQuery]);

  const stationSearchEntries = useMemo(() => {
    const entries = [];
    for (const item of searchIndex) {
      if (item.type !== "station") continue;
      const station = stationById[item.id];
      if (!station) continue;
      entries.push({
        station,
        normName: item.normName,
        lowerCodes: item.lowerCodes,
        modes: item.modes,
        isPlang: item.isPlang,
        isBus: isBusMode(station.mode),
        lineCount: station.lines?.length || 0,
        hasLintas: (station.lines || []).some((id) => id.startsWith("tjx-")),
      });
    }
    return entries;
  }, [searchIndex, stationById]);

  const filteredStations = useMemo(() => {
    if (!stationSearchEntries.length) return [];
    const nq = normalize(stationQuery);
    const compactQ = nq.replace(/\s+/g, "");
    const list = stationSearchEntries.filter((e) => {
      if (mode === "all") {
        // Saat mode Semua tanpa kueri pencarian, sembunyikan ribuan plang jalanan agar daftar fokus pada Stasiun Rel & Halte BRT
        if (!nq && e.isPlang) return false;
      } else if (mode === "tj-lintas") {
        if (!e.hasLintas) return false;
      } else if (!e.modes.includes(mode)) {
        return false;
      }
      if (!nq) return true;
      if (e.normName.includes(nq)) return true;
      return e.lowerCodes.some((c) => c.includes(compactQ));
    });

    list.sort((a, b) => {
      // Pada pencarian global (mode Semua), prioritaskan Stasiun Rel & Halte BRT di atas plang Non-BRT/Mikrotrans
      if (mode === "all" && a.isPlang !== b.isPlang) return a.isPlang ? 1 : -1;
      if (nq) {
        const aExact = a.lowerCodes.includes(compactQ) ? 0 : 1;
        const bExact = b.lowerCodes.includes(compactQ) ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;
        const sa = a.normName.startsWith(nq) ? 0 : 1;
        const sb = b.normName.startsWith(nq) ? 0 : 1;
        if (sa !== sb) return sa - sb;
      }
      if (!nq && mode === "all" && a.isBus !== b.isBus) return a.isBus ? 1 : -1;
      const linesDiff = b.lineCount - a.lineCount;
      if (linesDiff !== 0) return linesDiff;
      return a.station.name.localeCompare(b.station.name, "id");
    });

    return list.map((e) => e.station);
  }, [stationSearchEntries, mode, stationQuery]);

  // Lazy-load Non-BRT & Mikrotrans (batched 1x) saat pengguna mengetik pencarian global atau membuka detail halte BRT
  useEffect(() => {
    const q = (lineQuery || stationQuery).trim();
    if (q.length >= 2) {
      ensureAllLazyData();
    }
  }, [lineQuery, stationQuery, ensureAllLazyData]);

  useEffect(() => {
    if (selectedStationId && stationById[selectedStationId]?.mode === "tj") {
      ensureLazyMode("nonbrt");
    }
  }, [selectedStationId, stationById, ensureLazyMode]);

  // Saat membuka tab Rute, tunda pemuatan Non-BRT & Mikrotrans ke idle agar transisi tab tetap mulus
  // (atau muat seketika jika pengguna mengetik >= 2 karakter di input asal/tujuan).
  useEffect(() => {
    if (tab !== "rute") return;
    if (lazyChunksRef.current.nonbrt && lazyChunksRef.current.mikrotrans) return;
    let cancelled = false;
    const run = () => {
      if (!cancelled) ensureAllLazyData();
    };
    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(run, { timeout: 1500 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }
    const timer = setTimeout(run, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tab, ensureAllLazyData]);

  const handleRouteSearchQueryChange = useCallback(
    (q) => {
      if (String(q || "").trim().length >= 2) {
        ensureAllLazyData();
      }
    },
    [ensureAllLazyData]
  );

  useEffect(() => {
    setStationLimit(40);
  }, [mode, stationQuery]);

  const stats = useMemo(() => {
    if (!data) return null;
    const totalLines = data.lines.length;
    const tjHaltes = data.stations.filter((s) => isBusMode(s.mode)).length;
    const railStations = data.stations.length - tjHaltes;
    return { totalLines, railStations, tjHaltes };
  }, [data]);

  const didInitThemeRef = useRef(false);
  const didInitDataRef = useRef(false);
  const dataRef = useRef(data);
  dataRef.current = data;
  const basemapRef = useRef(basemap);
  basemapRef.current = basemap;

  // Sinkronisasi tema terang/gelap ke class `.dark` (shadcn) dan `data-theme`
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.setAttribute("data-theme", theme);
    writeStorage("ptj-theme", theme);
    if (basemap === "light" || basemap === "dark") {
      setBasemap(theme === "dark" ? "dark" : "light");
    }
    if (didInitThemeRef.current) {
      requestAnimationFrame(() => mapApiRef.current?.refreshColors());
    } else {
      didInitThemeRef.current = true;
    }
  }, [theme]);

  // Sinkronisasi basemap ke MapLibre
  useEffect(() => {
    mapApiRef.current?.setBasemap(basemap);
    writeStorage("ptj-basemap", basemap);
  }, [basemap]);

  const handleSelectLine = useCallback(
    (id, opts = {}) => {
      const line = lineById[id];
      if (!line) return;
      setSelectedStationId(null);
      const next = selectedLineId === id && !opts.keepOpen ? null : id;
      setSelectedLineId(next);
      if (next) {
        setTab("jalur");
        if (mode !== "all" && line.mode !== mode) {
          setMode("all");
          mapApiRef.current?.setMode("all");
        }
        mapApiRef.current?.highlightLine(next, { fit: !opts.fromMap });
        setHash(`lin=${encodeURIComponent(next)}`);
        setSheetOpen(true);
        scrollAreaRef.current?.scrollTo({ top: 0 });
      } else {
        mapApiRef.current?.clearHighlights();
        setHash("");
      }
    },
    [lineById, selectedLineId, mode]
  );

  // Prefetch 5 berkas jadwal di latar belakang saat browser senggang setelah peta pertama kali tampil
  useEffect(() => {
    if (!mapReady || schedulesLoaded) return;
    let cancelled = false;
    const trigger = () => {
      if (!cancelled) loadSchedules({ silent: true });
    };
    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(trigger, { timeout: 2000 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback?.(idleId);
      };
    }
    const timer = setTimeout(trigger, 800);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mapReady, schedulesLoaded, loadSchedules]);

  // Pastikan jadwal segera dimuat saat pengguna membuka detail stasiun/jalur atau tab Rute
  useEffect(() => {
    if (schedulesLoaded) return;
    if (tab === "rute" || selectedStationId || selectedLineId || originId || destId) {
      loadSchedules();
    }
  }, [schedulesLoaded, tab, selectedStationId, selectedLineId, originId, destId, loadSchedules]);

  const handleSelectStation = useCallback(
    (id, opts = {}) => {
      const st = stationById[id];
      if (!st) return;
      loadSchedules();
      setSelectedLineId(null);
      setSelectedStationId(id);
      setTab("stasiun");
      if (mode !== "all" && st.mode !== mode) {
        setMode("all");
        mapApiRef.current?.setMode("all");
      }
      mapApiRef.current?.focusStation(id, { openPopup: false });
      setHash(`stasiun=${encodeURIComponent(id)}`);
      setSheetOpen(true);
      scrollAreaRef.current?.scrollTo({ top: 0 });
    },
    [stationById, mode, loadSchedules]
  );

  const handleSetOrigin = useCallback(
    (id) => {
      if (id && !isStationOperational(stationById[id])) {
        showToast("Stasiun ini belum beroperasi");
        return;
      }
      setOriginId(id);
      if (id) {
        setSelectedLineId(null);
        setSelectedStationId(null);
        setTab("rute");
        setSheetOpen(true);
      }
    },
    [stationById, showToast]
  );

  const handleSetDest = useCallback(
    (id) => {
      if (id && !isStationOperational(stationById[id])) {
        showToast("Stasiun ini belum beroperasi");
        return;
      }
      setDestId(id);
      if (id) {
        setSelectedLineId(null);
        setSelectedStationId(null);
        setTab("rute");
        setSheetOpen(true);
      }
    },
    [stationById, showToast]
  );

  const trackingEligibility = useMemo(
    () =>
      resolveTrackableRoute(route, {
        scheduleTimeFilter,
        isToday: activeDateIso === todayIso,
        dayDepartures,
        data,
        transferBuffers,
        now: nowWIB(),
      }),
    [route, scheduleTimeFilter, activeDateIso, todayIso, dayDepartures, data, transferBuffers, clockTick]
  );

  const recordGpsFix = useCallback((fix) => {
    if (!fix || !Number.isFinite(fix.lat) || !Number.isFinite(fix.lng)) return;
    if (Number.isFinite(fix.accuracy) && fix.accuracy > GPS_LOW_ACCURACY_METERS) return;
    const ts = Number.isFinite(fix.timestamp) ? fix.timestamp : Date.now();
    const next = recentGpsFixesRef.current.filter((f) => ts - (f.timestamp || 0) <= 90_000);
    next.push({
      lat: fix.lat,
      lng: fix.lng,
      accuracy: fix.accuracy,
      speed: Number.isFinite(fix.speed) ? fix.speed : null,
      heading: Number.isFinite(fix.heading) ? fix.heading : null,
      timestamp: ts,
    });
    recentGpsFixesRef.current = next.slice(-5);
  }, []);

  const applyGpsPosition = useCallback(
    (pos) => {
      const currentSession = trackingSessionRef.current;
      if (!currentSession) return;
      const prevProg = trackingProgressRef.current;
      const fix = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        speed: pos.coords.speed,
        heading: Number.isFinite(pos.coords.heading) ? pos.coords.heading : null,
        timestamp: pos.timestamp || Date.now(),
      };
      lastGpsFixRef.current = fix;
      recordGpsFix(fix);
      const lowAccuracy =
        Number.isFinite(fix.accuracy) && fix.accuracy > GPS_LOW_ACCURACY_METERS;
      let activeSession = currentSession;
      let nextProgress = evaluateTrackingProgress(
        activeSession,
        fix,
        prevProg,
        null,
        { allStations: data?.stations }
      );
      let stateChanged = false;

      if (nextProgress?.transitHandoff?.shouldAutoConfirm) {
        const handoff = nextProgress.transitHandoff;
        const transfer = activeSession.transfers?.[handoff.transferIndex];
        if (transfer) {
          const candidateDeps = getTransitHandoffDepartures(transfer, {
            stationById,
            lineById,
            now: nowWIB(),
            limit: 5,
            includeRecentMinutes: 10,
          });
          const nearestDep = pickNearestTransitDeparture(
            candidateDeps,
            handoff.actualDepartSec
          );
          const confirmedSession = confirmTransitHandoff(
            activeSession,
            transfer.transferIndex,
            nearestDep,
            {
              mode: "auto",
              nowSec: handoff.actualDepartSec,
            }
          );
          activeSession = confirmedSession;
          trackingSessionRef.current = confirmedSession;
          setActiveTrackingSession(confirmedSession);
          stateChanged = true;
          nextProgress = evaluateTrackingProgress(
            confirmedSession,
            fix,
            {
              ...nextProgress,
              delayOffsetMinutes: 0,
              hasDelayCalibration: false,
              delayStatusLabel: null,
              speedSamples: [],
              lastSpeedFix: null,
            },
            null,
            { allStations: data?.stations }
          );
          showToast(handoff.statusText, 4200);
        }
      }

      const stopWindow = resolveTrackingStopWindow(activeSession, nextProgress);
      const displayPos = !lowAccuracy
        ? softSnapGpsToRouteSegment(fix, activeSession.route, stopWindow)
        : { lat: fix.lat, lng: fix.lng, snapped: false };
      const locOpts = {
        follow: activeSession.isFollowingMap,
        lowAccuracy,
        snapped: displayPos.snapped,
        heading: fix.heading,
        trackingActive: true,
        ...stopWindow,
      };
      if (mapApiRef.current) {
        pendingUserLocationRef.current = null;
        mapApiRef.current.showUserLocation(displayPos.lat, displayPos.lng, fix.accuracy, locOpts);
      } else {
        // Buffer saat cold-reload bila fix GPS tiba sebelum MapLibre selesai inisialisasi.
        pendingUserLocationRef.current = {
          lat: displayPos.lat,
          lng: displayPos.lng,
          accuracy: fix.accuracy,
          opts: locOpts,
        };
      }

      if (nextProgress?.shouldAutoStop) {
        if (watchIdRef.current !== null && navigator.geolocation) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
        releaseWakeLock();
        setKeepScreenOn(false);
        const stationName =
          nextProgress.arrivedStationName || activeSession.route.to?.name || "tujuan";
        lastGpsFixRef.current = null;
        trackingSessionRef.current = null;
        trackingProgressRef.current = null;
        mapApiRef.current?.setTrackingActive(false);
        clearTrackingSnapshot();
        setHubTransitPreview(null);
        setActiveTrackingSession(null);
        setTrackingProgress(null);
        setTrackingCompletedSummary({
          stationName,
          departureTime: activeSession.departureTime,
          arrivedTime: nextProgress.etaTime,
          lockedTripId: activeSession.lockedTripId,
        });
        showToast(`Tiba di ${stationName} · pelacakan GPS otomatis berhenti`, 4200);
        return;
      }

      if (
        prevProg?.passedStopIndex !== nextProgress?.passedStopIndex ||
        prevProg?.delayOffsetMinutes !== nextProgress?.delayOffsetMinutes
      ) {
        stateChanged = true;
      }

      trackingProgressRef.current = nextProgress;
      setTrackingProgress(nextProgress);
      persistTrackingSnapshot(activeSession, nextProgress, { force: stateChanged });
    },
    [data, stationById, lineById, showToast, clearTrackingSnapshot, releaseWakeLock, persistTrackingSnapshot]
  );

  const handleGpsWatchError = useCallback(
    (err) => {
      const currentSession = trackingSessionRef.current;
      if (!currentSession) return;
      // Pertahankan progres stasiun terakhir yang valid & tandai sinyal rendah tanpa mengubah jadwal
      setTrackingProgress((prev) => {
        const next = evaluateTrackingProgress(
          currentSession,
          { accuracy: Infinity, timestamp: Date.now() },
          prev,
          null,
          { allStations: data?.stations }
        );
        trackingProgressRef.current = next;
        return next;
      });
      if (err.code === 1) {
        showToast("Izin lokasi ditolak. Aktifkan izin GPS untuk live tracking.", 4800);
      }
    },
    [data, showToast]
  );

  const startGpsWatch = useCallback(() => {
    if (!navigator.geolocation) return false;
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    watchIdRef.current = navigator.geolocation.watchPosition(
      applyGpsPosition,
      handleGpsWatchError,
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
    );
    return true;
  }, [applyGpsPosition, handleGpsWatchError]);

  const recenterTrackingMap = useCallback(
    ({ refreshGps = false, showSpinner = false } = {}) => {
      clearAutoRecenterTimer();
      const session = trackingSessionRef.current;
      if (!session) return;
      let updatedSession = session;
      if (!session.isFollowingMap) {
        updatedSession = { ...session, isFollowingMap: true };
        trackingSessionRef.current = updatedSession;
        setActiveTrackingSession((prev) => (prev ? { ...prev, isFollowingMap: true } : null));
      }
      if (!updatedSession.isSimulation) {
        persistTrackingSnapshot(updatedSession, trackingProgressRef.current, { force: true });
      }
      const prog = trackingProgressRef.current;
      const fix = lastGpsFixRef.current;
      const fallbackStop =
        prog?.currentStop?.stationId && stationById[prog.currentStop.stationId]
          ? stationById[prog.currentStop.stationId]
          : updatedSession.route?.from;
      const rawCoords =
        (fix && Number.isFinite(fix.lat) && Number.isFinite(fix.lng) ? fix : null) ||
        (prog?.coords && Number.isFinite(prog.coords.lat) && Number.isFinite(prog.coords.lng)
          ? prog.coords
          : null) ||
        (fallbackStop && Number.isFinite(fallbackStop.lat) && Number.isFinite(fallbackStop.lng)
          ? fallbackStop
          : null);
      if (rawCoords) {
        const stopWin = resolveTrackingStopWindow(updatedSession, prog);
        const acc =
          (fix && Number.isFinite(fix.accuracy) ? fix.accuracy : null) ??
          prog?.accuracy ??
          30;
        const lowAcc = !fix || (Number.isFinite(acc) && acc > GPS_LOW_ACCURACY_METERS);
        const pos = !lowAcc
          ? softSnapGpsToRouteSegment(rawCoords, updatedSession.route, stopWin)
          : { lat: rawCoords.lat, lng: rawCoords.lng, snapped: false };
        const payload = {
          lat: pos.lat,
          lng: pos.lng,
          accuracy: acc,
          opts: {
            follow: true,
            lowAccuracy: lowAcc,
            snapped: pos.snapped || Boolean(prog?.coords),
            heading: fix?.heading ?? null,
            trackingActive: true,
            ...stopWin,
          },
        };
        if (mapApiRef.current) {
          pendingUserLocationRef.current = null;
          mapApiRef.current.showUserLocation(payload.lat, payload.lng, payload.accuracy, payload.opts);
        } else {
          pendingUserLocationRef.current = payload;
        }
      }
      if (refreshGps && !updatedSession.isSimulation && navigator.geolocation) {
        startGpsWatch();
        cancelResumeGeoRef.current?.();
        if (showSpinner) setLocating(true);
        cancelResumeGeoRef.current = requestCurrentPositionWithFallback(
          navigator.geolocation,
          (pos) => {
            if (showSpinner) setLocating(false);
            applyGpsPosition(pos);
          },
          (err) => {
            if (showSpinner) setLocating(false);
            handleGpsWatchError(err);
          }
        );
      }
    },
    [
      clearAutoRecenterTimer,
      persistTrackingSnapshot,
      stationById,
      startGpsWatch,
      applyGpsPosition,
      handleGpsWatchError,
    ]
  );

  const beginTrackingForRoute = useCallback(
    (
      resolvedRoute,
      toastMsg,
      {
        isQuickOnboard = false,
        boardingStop = null,
        shortTurnWarning = null,
        shortTurnStopId = null,
        corridorStops = null,
      } = {}
    ) => {
      if (!resolvedRoute || resolvedRoute.sameStation) return false;
      if (!navigator.geolocation) {
        showToast("Perangkat ini tidak mendukung GPS");
        return false;
      }
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }

      const session = createTrackingSession(resolvedRoute, {
        startedAt: Date.now(),
        isFollowingMap: true,
        isQuickOnboard,
        boardingStop,
        shortTurnWarning,
        shortTurnStopId,
        corridorStops,
      });
      if (!session) return false;

      const prevFix = lastGpsFixRef.current;
      lastGpsFixRef.current = prevFix;
      lastHiddenAtRef.current = null;
      trackingSessionRef.current = session;
      const initialProgress = evaluateTrackingProgress(session, null, null, null, {
        allStations: data?.stations,
      });
      trackingProgressRef.current = initialProgress;
      setTrackingCompletedSummary(null);
      setShowHudDetails(false);
      setTrainSwitchOpen(false);
      setHubTransitPreview(null);
      setActiveTrackingSession(session);
      setTrackingProgress(initialProgress);
      persistTrackingSnapshot(session, initialProgress, { force: true });
      const hasInitialAnchor = Boolean(
        (prevFix && Number.isFinite(prevFix.lat) && Number.isFinite(prevFix.lng)) ||
        (Number.isFinite(session.route?.from?.lat) && Number.isFinite(session.route?.from?.lng))
      );
      mapApiRef.current?.highlightRoute(session.route, { fit: !hasInitialAnchor, trackingActive: true });
      mapApiRef.current?.setTrackingActive(true);
      const initialStopWin = resolveTrackingStopWindow(session, initialProgress);
      if (prevFix && Number.isFinite(prevFix.lat) && Number.isFinite(prevFix.lng)) {
        const lowAcc = Number.isFinite(prevFix.accuracy) && prevFix.accuracy > GPS_LOW_ACCURACY_METERS;
        const pos = !lowAcc
          ? softSnapGpsToRouteSegment(prevFix, session.route, initialStopWin)
          : { lat: prevFix.lat, lng: prevFix.lng, snapped: false };
        mapApiRef.current?.showUserLocation(pos.lat, pos.lng, prevFix.accuracy, {
          follow: true,
          lowAccuracy: lowAcc,
          snapped: pos.snapped,
          heading: prevFix.heading ?? null,
          trackingActive: true,
          ...initialStopWin,
        });
      } else if (Number.isFinite(session.route?.from?.lat) && Number.isFinite(session.route?.from?.lng)) {
        mapApiRef.current?.showUserLocation(session.route.from.lat, session.route.from.lng, 30, {
          follow: true,
          lowAccuracy: false,
          snapped: true,
          trackingActive: true,
          ...initialStopWin,
        });
      }
      showToast(toastMsg || `Live tracking aktif (${session.departureTime})`, 3200);

      startGpsWatch();
      return true;
    },
    [showToast, data, persistTrackingSnapshot, startGpsWatch]
  );

  // Pulihkan sesi tracking aktif dari localStorage saat reload/auto-reload mobile (< 4 jam) & langsung mulai watchPosition
  useEffect(() => {
    if (!data || didRestoreTrackingRef.current) return;
    const raw = readStorage(TRACKING_SNAPSHOT_STORAGE_KEY);
    if (!raw) {
      didRestoreTrackingRef.current = true;
      return;
    }
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      clearTrackingSnapshot();
      didRestoreTrackingRef.current = true;
      return;
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      clearTrackingSnapshot();
      didRestoreTrackingRef.current = true;
      return;
    }
    const rawLegs = Array.isArray(parsed?.route?.legs) ? parsed.route.legs : [];
    const needsLazy =
      (typeof parsed?.route?.fromId === "string" && !stationById[parsed.route.fromId]) ||
      (typeof parsed?.route?.toId === "string" && !stationById[parsed.route.toId]) ||
      rawLegs.some(
        (l) =>
          l?.type === "ride" &&
          typeof l.lineId === "string" &&
          (l.lineId.startsWith("nbrt-") || l.lineId.startsWith("mikro-") || !lineById[l.lineId])
      );

    let cancelled = false;
    Promise.all([
      loadSchedules({ silent: true }),
      needsLazy ? ensureAllLazyData().catch(() => null) : Promise.resolve(null),
    ])
      .then(([, fullData]) => {
        if (cancelled) return;
        try {
          const targetData = fullData || data;
          const targetStationById = fullData
            ? (() => {
                const map = Object.create(null);
                for (const s of fullData.stations || []) map[s.id] = s;
                return map;
              })()
            : stationById;
          const targetLineById = fullData
            ? (() => {
                const map = Object.create(null);
                for (const l of fullData.lines || []) map[l.id] = l;
                return map;
              })()
            : lineById;
          const nowMs = Date.now();
          const restored = restoreTrackingSnapshot(raw, {
            stationById: targetStationById,
            lineById: targetLineById,
            nowMs,
            allStations: targetData.stations,
          });
          if (!restored) {
            const refTs = Number.isFinite(parsed?.updatedAt) ? parsed.updatedAt : parsed?.savedAt;
            const isExpired = !Number.isFinite(refTs) || nowMs - refTs >= TRACKING_SNAPSHOT_MAX_AGE_MS;
            const lazyUnavailable =
              needsLazy && (!lazyChunksRef.current.nonbrt || !lazyChunksRef.current.mikrotrans);
            if (!isExpired && lazyUnavailable) {
              // Jangan hapus snapshot yang belum kedaluwarsa bila chunk lazy gagal dimuat (mis. offline tanpa cache).
              return;
            }
            clearTrackingSnapshot();
            didRestoreTrackingRef.current = true;
            return;
          }
          didRestoreTrackingRef.current = true;
          lastGpsFixRef.current = null;
          lastHiddenAtRef.current = null;
          trackingSessionRef.current = restored.session;
          trackingProgressRef.current = restored.progress;
          // Prioritaskan rute tracking pulihan di atas hash #lin=/#stasiun= lama saat cold-reload.
          setSelectedLineId(null);
          setSelectedStationId(null);
          setActiveTrackingSession(restored.session);
          setTrackingProgress(restored.progress);
          persistTrackingSnapshot(restored.session, restored.progress, { force: true });
          recenterTrackingMap({ refreshGps: true });
          showToast(`Sesi live tracking dipulihkan (${restored.session.departureTime})`, 3600);
        } catch (err) {
          console.error("[jakartransit] Gagal memulihkan sesi tracking:", err);
          clearTrackingSnapshot();
          didRestoreTrackingRef.current = true;
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("[jakartransit] Gagal memulihkan sesi tracking:", err);
        clearTrackingSnapshot();
        didRestoreTrackingRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, [
    data,
    stationById,
    lineById,
    loadSchedules,
    ensureAllLazyData,
    clearTrackingSnapshot,
    persistTrackingSnapshot,
    recenterTrackingMap,
    showToast,
  ]);

  // Instant re-sync pasca layar terkunci / pindah aplikasi (visibilitychange & pageshow) + manajemen Wake Lock
  useEffect(() => {
    const handleResume = () => {
      setIsPageHidden(false);
      const nowMs = Date.now();
      if (nowMs - lastResumeAtRef.current < 500) return;
      lastResumeAtRef.current = nowMs;
      if (keepScreenOnRef.current) {
        requestWakeLock();
      }
      const session = trackingSessionRef.current;
      if (!session || session.isSimulation) return;
      mapApiRef.current?.invalidateSize();
      const resynced = resyncTrackingAfterResume(session, trackingProgressRef.current, {
        nowMs,
        lastActiveAt: lastHiddenAtRef.current,
        allStations: data?.stations,
      });
      lastHiddenAtRef.current = null;
      if (resynced.didResetSpeedWindow) {
        lastGpsFixRef.current = null;
      }
      if (resynced.progress) {
        trackingProgressRef.current = resynced.progress;
        setTrackingProgress(resynced.progress);
      }
      // Paksa follow aktif & langsung pusatkan peta ke koordinat terakhir sambil mengambil fix GPS baru (high-acc -> fallback).
      recenterTrackingMap({ refreshGps: true });
    };

    const handleHide = () => {
      setIsPageHidden(true);
      clearAutoRecenterTimer();
      cancelResumeGeoRef.current?.();
      cancelResumeGeoRef.current = null;
      setLocating(false);
      lastResumeAtRef.current = 0;
      releaseWakeLock();
      const session = trackingSessionRef.current;
      if (!session || session.isSimulation) return;
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      lastHiddenAtRef.current = Date.now();
      persistTrackingSnapshot(session, trackingProgressRef.current, { force: true });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        handleResume();
      } else {
        handleHide();
      }
    };

    const onPageShow = () => {
      if (document.visibilityState === "visible") {
        handleResume();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("pagehide", handleHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("pagehide", handleHide);
    };
  }, [
    data,
    clearAutoRecenterTimer,
    persistTrackingSnapshot,
    recenterTrackingMap,
    requestWakeLock,
    releaseWakeLock,
  ]);

  // Auto-recenter 10 detik idle khusus saat live GPS tracking aktif dan tidak terhalang sheet/dialog/popup/background
  const canAutoRecenter = Boolean(
    activeTrackingSession &&
    !activeTrackingSession.isSimulation &&
    !activeTrackingSession.isFollowingMap &&
    !trackingProgress?.isArrived &&
    !isPageHidden &&
    !(isMobile && sheetOpen) &&
    !aboutOpen &&
    !trainSwitchOpen &&
    !hubTransitPreview &&
    !mapStyleOpen &&
    !mapPopupOpen
  );
  canAutoRecenterRef.current = canAutoRecenter;

  const scheduleAutoRecenter = useCallback(() => {
    clearAutoRecenterTimer();
    if (!canAutoRecenterRef.current) return;
    autoRecenterTimerRef.current = setTimeout(() => {
      autoRecenterTimerRef.current = null;
      if (!canAutoRecenterRef.current) return;
      recenterTrackingMap({ refreshGps: false });
    }, AUTO_RECENTER_IDLE_MS);
  }, [clearAutoRecenterTimer, recenterTrackingMap]);

  useEffect(() => {
    if (!canAutoRecenter) {
      clearAutoRecenterTimer();
      return undefined;
    }
    scheduleAutoRecenter();
    return clearAutoRecenterTimer;
  }, [canAutoRecenter, scheduleAutoRecenter, clearAutoRecenterTimer]);

  const handleMapUserInteract = useCallback(() => {
    if (canAutoRecenterRef.current) {
      scheduleAutoRecenter();
    }
  }, [scheduleAutoRecenter]);

  const handleStartTracking = useCallback(
    (targetRoute) => {
      if (!targetRoute || targetRoute.sameStation) return;
      const resolved = resolveTrackableRoute(targetRoute, {
        scheduleTimeFilter,
        isToday: activeDateIso === todayIso,
        dayDepartures,
        data,
        transferBuffers,
        now: nowWIB(),
      });
      if (!resolved.canTrack || !resolved.targetRoute) {
        showToast(resolved.reason || "Jadwal ini tidak dapat dilacak secara langsung", 3600);
        return;
      }
      beginTrackingForRoute(
        resolved.targetRoute,
        resolved.resolvedFromAnytime
          ? `Live tracking terkunci ke jadwal terdekat (${resolved.targetRoute.departTime})`
          : `Live tracking aktif (${resolved.targetRoute.departTime})`
      );
    },
    [beginTrackingForRoute, showToast, scheduleTimeFilter, activeDateIso, todayIso, dayDepartures, data, transferBuffers]
  );

  const applySimulationSample = useCallback(
    (progressRatio, { moveDuration = 450, instant = false, dtSec = 0.016, forceHud = false } = {}) => {
      const track = simTrackRef.current;
      const session = trackingSessionRef.current;
      if (!track || !session || !session.isSimulation) return null;
      const sample = sampleSimulationTrack(track, progressRatio);
      if (!sample) return null;
      simProgressRef.current = sample.progress;

      const reducedMotion =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

      // Haluskan rotasi kamera 3D dengan exponential damping shortest-angle (nonaktif saat reduced-motion)
      let camBearing = sample.bearing;
      if (!reducedMotion && Number.isFinite(sample.bearing)) {
        if (!Number.isFinite(simBearingRef.current) || !instant) {
          simBearingRef.current = sample.bearing;
        } else {
          const delta = ((sample.bearing - simBearingRef.current + 540) % 360) - 180;
          const alpha = 1 - Math.exp(-Math.max(0.001, dtSec) * 3.2);
          simBearingRef.current = (simBearingRef.current + delta * alpha + 360) % 360;
        }
        camBearing = simBearingRef.current;
      }

      const nowMs = Date.now();
      const fix = {
        lat: sample.lat,
        lng: sample.lng,
        accuracy: 12,
        speed: sample.speedMps,
        timestamp: nowMs,
      };
      lastGpsFixRef.current = fix;
      const simStopWin = resolveTrackingStopWindow(session, trackingProgressRef.current);
      mapApiRef.current?.showUserLocation(sample.lat, sample.lng, 12, {
        follow: session.isFollowingMap,
        lowAccuracy: false,
        snapped: true,
        duration: reducedMotion ? 0 : moveDuration,
        pitch: reducedMotion ? 0 : 56,
        bearing: reducedMotion ? 0 : camBearing,
        heading: Number.isFinite(camBearing) ? camBearing : sample.bearing,
        trackingActive: true,
        instant: reducedMotion ? true : instant,
        ...simStopWin,
      });

      // Jeda baca singkat (~2,5 dtk) saat masuk tahap persiapan, transit, atau jalan kaki
      const g = sample.guidance;
      const guidanceChanged = (g?.id || null) !== simLastGuidanceIdRef.current;
      if (
        g &&
        (g.kind === "board" || g.kind === "transfer" || g.kind === "walk") &&
        !simDwelledIdsRef.current.has(g.id)
      ) {
        simDwelledIdsRef.current.add(g.id);
        simDwellUntilRef.current = nowMs + SIM_DWELL_MS;
      }

      // Throttle pembaruan state React HUD (~4 Hz atau saat panduan berubah) agar WebGL 60fps tetap mulus
      if (forceHud || guidanceChanged || nowMs - simLastHudSyncRef.current >= 250) {
        simLastHudSyncRef.current = nowMs;
        simLastGuidanceIdRef.current = g?.id || null;
        let activeSession = session;
        let nextProg = evaluateTrackingProgress(
          activeSession,
          fix,
          trackingProgressRef.current,
          sample.simClockSec,
          { allStations: data?.stations }
        );
        if (nextProg?.transitHandoff?.shouldAutoConfirm) {
          const handoff = nextProg.transitHandoff;
          const tr = activeSession.transfers?.[handoff.transferIndex];
          const nextLeg = activeSession.route?.legs?.[tr?.toLegIndex];
          // Konfirmasi transfer simulasi tanpa mengubah jadwal asli agar multi-transit lanjut ke leg berikutnya
          const confirmedSession = {
            ...activeSession,
            confirmedTransfers: {
              ...(activeSession.confirmedTransfers || {}),
              [handoff.transferIndex]: {
                transferIndex: handoff.transferIndex,
                mode: "auto",
                departSec: nextLeg?.departSec ?? activeSession.departureSec,
                departTime: nextLeg?.departTime ?? activeSession.departureTime,
                trainId: nextLeg?.trainId ?? null,
                transitStationName: tr?.transitStationName || handoff.transitStationName,
                nextLegLabel: tr?.nextLegLabel || handoff.nextLegLabel,
                confirmedAt: nowMs,
                statusText: handoff.statusText,
              },
            },
          };
          activeSession = confirmedSession;
          trackingSessionRef.current = confirmedSession;
          setActiveTrackingSession(confirmedSession);
          nextProg = evaluateTrackingProgress(
            confirmedSession,
            fix,
            nextProg,
            sample.simClockSec,
            { allStations: data?.stations }
          );
        }
        trackingProgressRef.current = nextProg;
        setTrackingProgress(nextProg);
        setSimState((prev) => ({
          ...prev,
          progress: sample.progress,
          dwelling: nowMs < simDwellUntilRef.current,
          guidance: g,
        }));
      }
      return sample;
    },
    [data]
  );

  const handleStartSimulation = useCallback(
    (targetRoute) => {
      if (!targetRoute || targetRoute.sameStation) return;
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      const track = buildSimulationTrack(targetRoute);
      if (!track) {
        showToast("Jalur rute belum lengkap untuk disimulasikan");
        return;
      }
      const baseSession = createTrackingSession(targetRoute, {
        startedAt: Date.now(),
        isFollowingMap: true,
      });
      if (!baseSession) return;
      const session = { ...baseSession, isSimulation: true };

      simTrackRef.current = track;
      simProgressRef.current = 0;
      simDwellUntilRef.current = 0;
      simDwelledIdsRef.current = new Set();
      simBearingRef.current = null;
      simLastHudSyncRef.current = 0;
      simLastGuidanceIdRef.current = null;
      simPrev3DRef.current = is3D;
      lastGpsFixRef.current = null;
      trackingSessionRef.current = session;
      trackingProgressRef.current = null;
      clearTrackingSnapshot();
      setTrackingCompletedSummary(null);
      setShowHudDetails(false);
      setTrainSwitchOpen(false);
      setHubTransitPreview(null);
      const reducedMotion =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
      setActiveTrackingSession(session);
      setIs3D(!reducedMotion);
      if (reducedMotion) {
        mapApiRef.current?.set3D(false);
      }
      if (isMobile) setSheetOpen(false);
      mapApiRef.current?.highlightRoute(session.route, { fit: false, trackingActive: true });

      const initialSample = sampleSimulationTrack(track, 0);
      setSimState({
        active: true,
        playing: true,
        speed: 1,
        progress: 0,
        dwelling: true,
        guidance: initialSample?.guidance || null,
      });
      applySimulationSample(0, { moveDuration: 600, forceHud: true });
      showToast(
        reducedMotion
          ? "Simulasi dimulai (~40 dtk) · tampilan datar (reduced motion)"
          : "Simulasi 3D dimulai (~40 dtk) · jeda otomatis di tiap transit",
        3200
      );
    },
    [is3D, isMobile, showToast, clearTrackingSnapshot, applySimulationSample]
  );

  const handleToggleSimPlay = useCallback(() => {
    setSimState((prev) => {
      if (!prev.active) return prev;
      if (!prev.playing && prev.progress >= 0.999) {
        simProgressRef.current = 0;
        simDwellUntilRef.current = 0;
        simDwelledIdsRef.current = new Set();
        simBearingRef.current = null;
        simLastGuidanceIdRef.current = null;
        trackingProgressRef.current = null;
        if (trackingSessionRef.current?.isSimulation) {
          const resetSession = { ...trackingSessionRef.current, confirmedTransfers: {} };
          trackingSessionRef.current = resetSession;
          setActiveTrackingSession(resetSession);
        }
        applySimulationSample(0, { moveDuration: 450, forceHud: true });
        return { ...prev, playing: true, progress: 0 };
      }
      return { ...prev, playing: !prev.playing };
    });
  }, [applySimulationSample]);

  const handleChangeSimSpeed = useCallback((speed) => {
    setSimState((prev) => (prev.active ? { ...prev, speed } : prev));
  }, []);

  const handleSkipSimStop = useCallback(() => {
    const track = simTrackRef.current;
    if (!track?.stopRatios?.length) return;
    simDwellUntilRef.current = 0;
    const cur = simProgressRef.current;
    const nextRatio = track.stopRatios.find((r) => r > cur + 0.008) ?? 1;
    applySimulationSample(nextRatio, { moveDuration: 350, forceHud: true });
    if (nextRatio >= 1) {
      setSimState((prev) => ({ ...prev, playing: false, dwelling: false, progress: 1 }));
    }
  }, [applySimulationSample]);

  useEffect(() => {
    if (!simState.active || !simState.playing) return undefined;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (nowTs) => {
      const dtSec = Math.min(0.1, Math.max(0.001, (nowTs - lastTs) / 1000));
      lastTs = nowTs;

      const track = simTrackRef.current;
      if (!track) return;

      const nowMs = Date.now();
      if (nowMs >= simDwellUntilRef.current) {
        const stepDelta = (dtSec * simState.speed) / SIM_DEFAULT_DURATION_SEC;
        const next = Math.min(1, simProgressRef.current + stepDelta);
        applySimulationSample(next, { instant: true, dtSec, forceHud: next >= 1 });
        if (next >= 1) {
          setSimState((prev) => ({ ...prev, playing: false, dwelling: false, progress: 1 }));
          const destName = trackingSessionRef.current?.route?.to?.name || "tujuan";
          showToast(`Simulasi tiba di ${destName}`, 3200);
          return;
        }
      } else if (nowMs - simLastHudSyncRef.current >= 250) {
        simLastHudSyncRef.current = nowMs;
        setSimState((prev) => (prev.dwelling ? prev : { ...prev, dwelling: true }));
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [simState.active, simState.playing, simState.speed, applySimulationSample, showToast]);

  const handleOpenQuickOnboard = useCallback(() => {
    if (!data) return;
    setNearbyRadar((prev) => (prev.open ? { ...prev, open: false } : prev));
    setMapStyleOpen(false);
    setSheetOpen(false);
    if (!navigator.geolocation) {
      setQuickOnboard({
        open: true,
        locating: false,
        station: null,
        meters: null,
        nearbyStations: [],
        slides: [],
        error: "Perangkat tidak mendukung GPS. Pilih stasiun saat ini secara manual.",
        options: [],
      });
      return;
    }

    setQuickOnboard({
      open: true,
      locating: true,
      station: null,
      meters: null,
      nearbyStations: [],
      slides: [],
      error: "",
      options: [],
    });

    const schedulesTask = loadSchedules();

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng, accuracy, speed, heading } = pos.coords;
        recordGpsFix({
          lat,
          lng,
          accuracy,
          speed,
          heading: Number.isFinite(heading) ? heading : null,
          timestamp: pos.timestamp || Date.now(),
        });
        mapApiRef.current?.showUserLocation(lat, lng, accuracy, { follow: true });
        const userCoords = { lat, lng };
        const recentFixes = recentGpsFixesRef.current;
        const [lazyData] = await Promise.all([ensureAllLazyData(), schedulesTask]);
        const fullData = lazyData || data;
        const fullStationById = Object.fromEntries((fullData.stations || []).map((s) => [s.id, s]));
        const fullLineById = Object.fromEntries((fullData.lines || []).map((l) => [l.id, l]));

        // Context-Aware Boarding Anchor: bila pengguna sudah merencanakan rute aktif dan GPS
        // berada di salah satu stasiun rute (termasuk stasiun tengah), jadikan stasiun itu sebagai titik berangkat aktual.
        if (route && !route.sameStation && route.legs?.length > 0) {
          const anchor = resolveRouteBoardingAnchor(route, userCoords, {
            now: nowWIB(),
            stationById: fullStationById,
            lineById: fullLineById,
          });
          if (anchor.anchored && anchor.route) {
            const started = beginTrackingForRoute(
              anchor.route,
              anchor.anchoredMidRoute
                ? `Live tracking dari ${anchor.boardingStop.stationName} (${anchor.route.departTime})`
                : `Live tracking aktif (${anchor.route.departTime})`,
              { isQuickOnboard: false, boardingStop: anchor.boardingStop }
            );
            if (started) {
              setQuickOnboard((prev) => ({
                ...prev,
                open: false,
                locating: false,
                error: "",
              }));
              return;
            }
          }
        }

        const detected = findQuickOnboardStation(fullData.stations, lat, lng, {
          lines: fullData.lines,
          stationById: fullStationById,
          maxClusterStations: 8,
          recentFixes,
        });
        if (!detected.ok) {
          setQuickOnboard({
            open: true,
            locating: false,
            station: null,
            meters: detected.meters,
            userCoords,
            nearbyStations: [],
            slides: [],
            error: detected.reason,
            options: [],
          });
          return;
        }
        const now = nowWIB();
        const candidateList =
          detected.nearbyStations?.length > 0
            ? detected.nearbyStations
            : [{ station: detected.station, meters: detected.meters }];
        const slides = candidateList.map((item) => ({
          ...item,
          options: getQuickOnboardOptions(item.station, {
            stationById: fullStationById,
            lineById: fullLineById,
            now,
            userCoords,
            distanceMeters: item.meters,
            corridorMatch: detected.corridorMatch,
            recentFixes,
          }),
        }));
        const primaryOptions = slides[0]?.options || [];
        setQuickOnboard({
          open: true,
          locating: false,
          station: detected.station,
          meters: detected.meters,
          userCoords,
          nearbyStations: detected.nearbyStations || [],
          slides,
          error:
            slides.some((s) => s.options.length > 0)
              ? ""
              : `Belum ada keberangkatan aktif di sekitar ${detected.station.name} saat ini.`,
          options: primaryOptions,
        });
      },
      (err) => {
        const reason =
          err.code === 1
            ? "Izin lokasi ditolak. Pilih titik transit saat ini secara manual."
            : "Sinyal GPS gagal terdeteksi. Pilih titik transit saat ini secara manual.";
        setQuickOnboard({
          open: true,
          locating: false,
          station: null,
          meters: null,
          nearbyStations: [],
          slides: [],
          error: reason,
          options: [],
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }, [data, route, ensureAllLazyData, loadSchedules, beginTrackingForRoute]);

  const handleToggleQuickOnboard = useCallback(() => {
    if (quickOnboard.open && !quickOnboard.locating) {
      setQuickOnboard((prev) => ({ ...prev, open: false }));
      return;
    }
    handleOpenQuickOnboard();
  }, [quickOnboard.open, quickOnboard.locating, handleOpenQuickOnboard]);

  const handleSelectQuickOnboardStation = useCallback(
    async (stationId, { keepNearby = false } = {}) => {
      const st = stationId ? stationById[stationId] : null;
      if (!st) return;
      await loadSchedules();
      setQuickOnboard((prev) => {
        const nearby = keepNearby ? prev.nearbyStations || [] : [];
        const matched = nearby.find((item) => item.station.id === st.id);
        const userCoords = keepNearby ? prev.userCoords || null : null;
        const distanceMeters = matched ? matched.meters : null;
        const options = getQuickOnboardOptions(st, {
          stationById,
          lineById,
          now: nowWIB(),
          userCoords,
          distanceMeters,
        });
        return {
          open: true,
          locating: false,
          station: st,
          meters: distanceMeters,
          userCoords,
          nearbyStations: nearby,
          slides: [{ station: st, meters: distanceMeters, options }],
          error: options.length ? "" : `Belum ada keberangkatan aktif di sekitar ${st.name} saat ini.`,
          options,
        };
      });
    },
    [stationById, lineById, loadSchedules]
  );

  const handleConfirmQuickOnboard = useCallback(
    (option, destStationId = null, meta = {}) => {
      const onboardRoute = buildQuickOnboardRoute(option, destStationId);
      if (!onboardRoute) {
        showToast("Gagal menyusun rute pelacakan untuk kereta ini");
        return;
      }
      const started = beginTrackingForRoute(
        onboardRoute,
        `Live tracking aktif · arah ${onboardRoute.to.name}`,
        {
          isQuickOnboard: true,
          shortTurnWarning: meta.shortTurnWarning || null,
          shortTurnStopId: meta.shortTurnStopId || null,
          corridorStops: meta.corridorStops || option.stops || null,
        }
      );
      if (started) {
        setQuickOnboard((prev) => ({ ...prev, open: false, transitStationName: "" }));
        setHubTransitPreview(null);
      }
    },
    [beginTrackingForRoute, showToast]
  );

  const transitHandoffDepartures = useMemo(() => {
    if (!activeTrackingSession || trackingProgress?.isArrived) return [];
    const handoff = trackingProgress?.transitHandoff;
    if (handoff?.phase === "confirmed" || handoff?.phase === "auto_confirmed") {
      return [];
    }
    const preview = trackingProgress?.upcomingTransitPreview;
    const transferIndex =
      handoff?.phase === "approaching" || handoff?.phase === "at_station"
        ? handoff.transferIndex
        : preview?.kind === "transfer"
          ? preview.transferIndex
          : null;
    if (transferIndex === null || transferIndex === undefined) return [];
    const transfer = activeTrackingSession.transfers?.[transferIndex];
    if (!transfer) return [];
    const isAtTransfer = handoff?.phase === "at_station";
    const lookupNow = isAtTransfer
      ? nowWIB()
      : resolveTransitLookupNow(nowWIB(), preview?.arrivalSec);
    return getTransitHandoffDepartures(transfer, {
      stationById,
      lineById,
      now: lookupNow,
      limit: 3,
      includeRecentMinutes: 0,
      maxFutureMinutes: HUB_TRANSIT_MAX_FUTURE_MINUTES,
    });
  }, [
    activeTrackingSession,
    trackingProgress?.isArrived,
    trackingProgress?.transitHandoff?.phase,
    trackingProgress?.transitHandoff?.transferIndex,
    trackingProgress?.upcomingTransitPreview?.kind,
    trackingProgress?.upcomingTransitPreview?.transferIndex,
    trackingProgress?.upcomingTransitPreview?.arrivalSec,
    stationById,
    lineById,
    clockTick,
  ]);

  const hubTransitMeta = useMemo(() => {
    if (!activeTrackingSession || trackingProgress?.isArrived) return null;
    if (trackingProgress?.transitHandoff) return null;
    if (trackingProgress?.quickHubTransit?.station) {
      const qht = trackingProgress.quickHubTransit;
      return {
        station: qht.station,
        partnerStations: qht.partnerStations || [],
        arrivalSec: null,
        isAtHub: true,
        isBusToRail: Boolean(qht.isBusToRail),
        hasArrivedAtAlightStop: Boolean(qht.hasArrivedAtAlightStop),
        walkMinutes: qht.walkMinutes || null,
        alightStopName: qht.alightStopName || null,
      };
    }
    if (trackingProgress?.upcomingTransitPreview?.kind === "hub_option") {
      const prev = trackingProgress.upcomingTransitPreview;
      const station = prev.transitStation || null;
      if (!station) return null;
      return {
        station,
        partnerStations: prev.partnerStations || [],
        arrivalSec: prev.arrivalSec ?? null,
        arrivalTime: prev.arrivalTime || null,
        isAtHub: false,
        isBusToRail: Boolean(prev.isBusToRail),
        walkMinutes: prev.walkMinutes || null,
        alightStopName: prev.alightStopName || null,
      };
    }
    return null;
  }, [
    activeTrackingSession,
    trackingProgress?.isArrived,
    trackingProgress?.transitHandoff,
    trackingProgress?.quickHubTransit,
    trackingProgress?.upcomingTransitPreview,
  ]);

  const hubTransitStation = hubTransitMeta?.station || null;

  const handlePreviewHubTransitOption = useCallback(
    (option) => {
      const preview = buildHubTransitPreview(option, hubTransitStation);
      if (!preview) return;
      setHubTransitPreview(preview);
    },
    [hubTransitStation]
  );

  const hubTransitGroups = useMemo(() => {
    if (!activeTrackingSession || !hubTransitMeta?.station) return [];
    const currentLineId = hubTransitMeta.isBusToRail
      ? null
      : activeTrackingSession.route?.legs?.find((l) => l.type === "ride")?.line?.id || null;
    const nowBase = nowWIB();
    const walkAnchorSec =
      hubTransitMeta.isAtHub && hubTransitMeta.isBusToRail && hubTransitMeta.walkMinutes
        ? nowBase.sec + hubTransitMeta.walkMinutes * 60
        : hubTransitMeta.isAtHub
          ? null
          : hubTransitMeta.arrivalSec;
    const lookupNow = resolveTransitLookupNow(nowBase, walkAnchorSec);
    return getHubTransitGroups(hubTransitMeta.station, {
      partnerStations: hubTransitMeta.partnerStations,
      currentLineId,
      stationById,
      lineById,
      now: lookupNow,
      maxFutureMinutes: HUB_TRANSIT_MAX_FUTURE_MINUTES,
      perLineLimit: 2,
    });
  }, [
    activeTrackingSession,
    hubTransitMeta,
    stationById,
    lineById,
    clockTick,
  ]);

  const handleConfirmTransitHandoff = useCallback(
    (transferIndex, departure) => {
      const currentSession = trackingSessionRef.current;
      if (!currentSession) return;
      const confirmedSession = confirmTransitHandoff(currentSession, transferIndex, departure, {
        mode: "manual",
      });
      trackingSessionRef.current = confirmedSession;
      setActiveTrackingSession(confirmedSession);
      const prevProg = trackingProgressRef.current;
      const nextProgress = evaluateTrackingProgress(
        confirmedSession,
        lastGpsFixRef.current,
        prevProg
          ? {
            ...prevProg,
            delayOffsetMinutes: 0,
            hasDelayCalibration: false,
            delayStatusLabel: null,
            speedSamples: [],
            lastSpeedFix: null,
          }
          : null,
        null,
        { allStations: data?.stations }
      );
      trackingProgressRef.current = nextProgress;
      setTrackingProgress(nextProgress);
      persistTrackingSnapshot(confirmedSession, nextProgress, { force: true });
      const confirmedInfo = confirmedSession.confirmedTransfers?.[transferIndex];
      showToast(
        confirmedInfo?.statusText || `Jadwal lanjutan ${departure?.departTime || ""} terkunci`,
        3800
      );
    },
    [data, showToast, persistTrackingSnapshot]
  );

  const handleOpenHubTransit = useCallback(
    async (station) => {
      if (!station) return;
      await loadSchedules();
      const currentLineId =
        trackingSessionRef.current?.route?.legs?.find((l) => l.type === "ride")?.line?.id || null;
      const isAtHub = Boolean(trackingProgressRef.current?.quickHubTransit?.station);
      const hubArrivalSec = isAtHub
        ? null
        : trackingProgressRef.current?.upcomingTransitPreview?.kind === "hub_option"
          ? trackingProgressRef.current.upcomingTransitPreview.arrivalSec
          : null;
      const lookupNow = resolveTransitLookupNow(nowWIB(), hubArrivalSec);
      const allOpts = getQuickOnboardOptions(station, {
        stationById,
        lineById,
        now: lookupNow,
      });
      const otherLineOpts = currentLineId
        ? allOpts.filter((o) => o.lineId !== currentLineId)
        : allOpts;
      const options = otherLineOpts.length > 0 ? otherLineOpts : allOpts;

      const meters = trackingProgressRef.current?.quickHubTransit?.distanceMeters ?? null;
      setNearbyRadar((prev) => (prev.open ? { ...prev, open: false } : prev));
      setSheetOpen(false);
      setQuickOnboard({
        open: true,
        locating: false,
        station,
        meters,
        nearbyStations: [],
        slides: [{ station, meters, options }],
        transitStationName: station.name,
        error: options.length ? "" : `Belum ada keberangkatan lanjutan aktif di ${station.name} saat ini.`,
        options,
      });
    },
    [stationById, lineById, loadSchedules]
  );

  const activeLegBranchOptions = useMemo(() => {
    if (!trainSwitchOpen || !activeTrackingSession || trackingProgress?.isArrived) return [];
    return getActiveLegBranchOptions(activeTrackingSession, trackingProgress, {
      stationById,
      lineById,
      now: nowWIB(),
    });
  }, [trainSwitchOpen, activeTrackingSession, trackingProgress, stationById, lineById, clockTick]);

  const activeLegTrainCandidates = useMemo(() => {
    if (!trainSwitchOpen || !activeTrackingSession || trackingProgress?.isArrived) return null;
    return getActiveLegTrainCandidates(activeTrackingSession, trackingProgress, {
      stationById,
      lineById,
      now: nowWIB(),
      includeRecentMinutes: 10,
      maxFutureMinutes: 35,
      limit: 4,
    });
  }, [trainSwitchOpen, activeTrackingSession, trackingProgress, stationById, lineById, clockTick]);

  const handleSelectTrackingTrainCandidate = useCallback(
    (candidate) => {
      const currentSession = trackingSessionRef.current;
      if (!currentSession || !candidate) return;
      const { session: nextSession, progress: nextProgress } = reconcileTrackingTrainSwitch(
        currentSession,
        trackingProgressRef.current,
        candidate,
        {
          nowSec: nowWIB().sec,
          gpsFix: lastGpsFixRef.current,
          allStations: data?.stations,
        }
      );
      if (!nextSession) return;
      trackingSessionRef.current = nextSession;
      trackingProgressRef.current = nextProgress;
      setActiveTrackingSession(nextSession);
      setTrackingProgress(nextProgress);
      setTrainSwitchOpen(false);
      persistTrackingSnapshot(nextSession, nextProgress, { force: true });
      showToast(
        nextSession.trainAdjustment?.summaryText ||
        `Jadwal diganti ke keberangkatan ${candidate.departTime}.`,
        3200
      );
    },
    [data, showToast, persistTrackingSnapshot]
  );

  const handleSelectTrackingBranch = useCallback(
    (branchOption) => {
      const currentSession = trackingSessionRef.current;
      if (!currentSession || !branchOption) return;
      const { session: nextSession, progress: nextProgress } = applyTrackingBranchOption(
        currentSession,
        trackingProgressRef.current,
        branchOption,
        {
          gpsFix: lastGpsFixRef.current,
          allStations: data?.stations,
        }
      );
      if (!nextSession) return;
      trackingSessionRef.current = nextSession;
      trackingProgressRef.current = nextProgress;
      setActiveTrackingSession(nextSession);
      setTrackingProgress(nextProgress);
      setTrainSwitchOpen(false);
      persistTrackingSnapshot(nextSession, nextProgress, { force: true });
      showToast(
        `Arah diubah ke ${branchOption.dest}${branchOption.via ? ` (${branchOption.via})` : ""}.`,
        3200
      );
    },
    [data, showToast, persistTrackingSnapshot]
  );

  const editModalTimeline = useMemo(() => {
    if (!trainSwitchOpen || !activeTrackingSession || trackingProgress?.isArrived) return null;
    const legs = activeTrackingSession.route?.legs || [];
    const rideLegs = legs.filter((l) => l.type === "ride");
    const canChangeDest = rideLegs.length === 1;
    const currLegIdx = Number.isInteger(trackingProgress?.activeLegIndex)
      ? trackingProgress.activeLegIndex
      : trackingProgress?.currentStop?.legIndex;
    const activeLeg =
      (Number.isInteger(currLegIdx) && legs[currLegIdx]?.type === "ride"
        ? legs[currLegIdx]
        : rideLegs[0]) || null;
    const activeLine = activeLeg?.line || null;
    const stopUnitLabel = getTrackingStopUnit(activeTrackingSession, trackingProgress);
    const passedIdx = trackingProgress?.passedStopIndex ?? 0;

    let baseStops = [];
    let legStopOffsetBase = 0;
    if (canChangeDest) {
      baseStops =
        Array.isArray(activeTrackingSession.corridorStops) &&
          activeTrackingSession.corridorStops.length >= (activeTrackingSession.stops?.length || 0)
          ? activeTrackingSession.corridorStops
          : (activeTrackingSession.stops || []).map((s) => ({
            station: s.station,
            time: s.time,
            relSec: s.relSec,
          }));
    } else {
      const matchingEntries = (activeTrackingSession.stops || [])
        .map((s, globalIdx) => ({ ...s, globalIdx }))
        .filter((s) => (s.legIndex ?? 0) === (Number.isInteger(currLegIdx) ? currLegIdx : 0));
      legStopOffsetBase = matchingEntries[0]?.globalIdx ?? 0;
      baseStops = matchingEntries.map((s) => ({
        station: s.station,
        time: s.time,
        relSec: s.relSec,
      }));
    }

    const currentDestId = canChangeDest
      ? activeTrackingSession.route?.to?.id || null
      : activeLeg?.stops?.[activeLeg.stops.length - 1]?.id || null;
    const anchorName =
      trackingProgress?.currentStop?.stationName ||
      activeTrackingSession.stops?.[passedIdx]?.stationName ||
      null;

    const items = baseStops
      .map((s, idx) => {
        if (!s?.station?.id) return null;
        const globalIdx = legStopOffsetBase + idx;
        const isPassed = globalIdx <= passedIdx;
        const isCurrentPosition = globalIdx === passedIdx;
        const isCurrentDest = s.station.id === currentDestId;
        const estSec = !isPassed
          ? estimateTrackingStopEtaSec(
            activeTrackingSession,
            trackingProgress,
            globalIdx,
            canChangeDest ? baseStops : null
          )
          : null;
        const etaLabel = Number.isFinite(estSec)
          ? `~${clockOf(((Math.round(estSec) % 86400) + 86400) % 86400)}`
          : s.time
            ? `~${s.time}`
            : null;
        return {
          station: s.station,
          globalIdx,
          isPassed,
          isCurrentPosition,
          isCurrentDest,
          etaLabel,
        };
      })
      .filter(Boolean);

    return {
      canChangeDest,
      activeLine,
      stopUnitLabel,
      anchorName,
      items,
    };
  }, [trainSwitchOpen, activeTrackingSession, trackingProgress]);

  const handleChangeTrackingDestination = useCallback(
    (destStationId) => {
      const currentSession = trackingSessionRef.current;
      if (!currentSession || !destStationId) return;
      const nextSession = updateTrackingDestination(currentSession, destStationId);
      if (!nextSession || nextSession === currentSession) return;
      const prevProg = trackingProgressRef.current;
      const nextProgress = evaluateTrackingProgress(
        nextSession,
        lastGpsFixRef.current,
        prevProg,
        null,
        { allStations: data?.stations }
      );
      trackingSessionRef.current = nextSession;
      trackingProgressRef.current = nextProgress;
      setActiveTrackingSession(nextSession);
      setTrackingProgress(nextProgress);
      setTrainSwitchOpen(false);
      persistTrackingSnapshot(nextSession, nextProgress, { force: true });
      mapApiRef.current?.highlightRoute(nextSession.route, { fit: false, trackingActive: true });
      showToast(`Tujuan diubah ke ${nextSession.route.to?.name}`, 3200);
    },
    [data, showToast, persistTrackingSnapshot]
  );

  const handleStopTracking = useCallback(() => {
    const wasSim = Boolean(trackingSessionRef.current?.isSimulation);
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    clearAutoRecenterTimer();
    cancelResumeGeoRef.current?.();
    cancelResumeGeoRef.current = null;
    setLocating(false);
    pendingUserLocationRef.current = null;
    releaseWakeLock();
    setKeepScreenOn(false);
    simTrackRef.current = null;
    simProgressRef.current = 0;
    simDwellUntilRef.current = 0;
    simDwelledIdsRef.current = new Set();
    setSimState({ active: false, playing: false, speed: 1, progress: 0, dwelling: false, guidance: null });
    lastGpsFixRef.current = null;
    lastHiddenAtRef.current = null;
    trackingSessionRef.current = null;
    trackingProgressRef.current = null;
    mapApiRef.current?.setTrackingActive(false);
    if (wasSim) {
      mapApiRef.current?.clearUserLocation();
      mapApiRef.current?.set3D(simPrev3DRef.current);
      setIs3D(simPrev3DRef.current);
      if (simPrev3DRef.current) {
        mapApiRef.current?.resetBearing();
      }
    }
    clearTrackingSnapshot();
    setTrainSwitchOpen(false);
    setHubTransitPreview(null);
    setActiveTrackingSession(null);
    setTrackingProgress(null);
    showToast(wasSim ? "Simulasi perjalanan dihentikan" : "Live tracking dihentikan · kembali ke filter jadwal");
  }, [showToast, clearTrackingSnapshot, releaseWakeLock, clearAutoRecenterTimer]);

  const handleToggleFollowMap = useCallback(() => {
    const session = trackingSessionRef.current;
    if (!session) return;
    if (!session.isFollowingMap) {
      recenterTrackingMap({ refreshGps: false });
      return;
    }
    const nextSession = { ...session, isFollowingMap: false };
    trackingSessionRef.current = nextSession;
    setActiveTrackingSession((prev) => (prev ? { ...prev, isFollowingMap: false } : null));
    if (!nextSession.isSimulation) {
      persistTrackingSnapshot(nextSession, trackingProgressRef.current, { force: true });
    }
  }, [persistTrackingSnapshot, recenterTrackingMap]);

  const mapCallbacksRef = useRef({});
  mapCallbacksRef.current = {
    onSelectLine: (id, opts) => handleSelectLine(id, { ...opts, keepOpen: true }),
    onSelectStation: (id, opts) => handleSelectStation(id, opts),
    onSetOrigin: (id) => handleSetOrigin(id),
    onSetDest: (id) => handleSetDest(id),
    onToast: showToast,
    onMapDragStart: () => {
      if (trackingSessionRef.current?.isFollowingMap) {
        trackingSessionRef.current = { ...trackingSessionRef.current, isFollowingMap: false };
        setActiveTrackingSession((prev) => (prev ? { ...prev, isFollowingMap: false } : null));
      }
    },
    onMapUserInteract: handleMapUserInteract,
    onPopupChange: (open) => setMapPopupOpen(Boolean(open)),
  };

  useEffect(() => {
    if (!baseData) {
      setMapError("Data transit tidak ditemukan.");
      return;
    }

    let cancelled = false;
    let api = null;
    let highlightTimer = null;
    const onResize = () => api?.invalidateSize();

    createTransitMap(mapContainerRef.current, baseData, {
      initialBasemap: basemapRef.current,
      onSelectLine: (id, opts) => mapCallbacksRef.current.onSelectLine?.(id, opts),
      onSelectStation: (id, opts) => mapCallbacksRef.current.onSelectStation?.(id, opts),
      onSetOrigin: (id) => mapCallbacksRef.current.onSetOrigin?.(id),
      onSetDest: (id) => mapCallbacksRef.current.onSetDest?.(id),
      onToast: (msg, ms) => mapCallbacksRef.current.onToast?.(msg, ms),
      onMapDragStart: () => mapCallbacksRef.current.onMapDragStart?.(),
      onMapUserInteract: () => mapCallbacksRef.current.onMapUserInteract?.(),
      onPopupChange: (open) => mapCallbacksRef.current.onPopupChange?.(open),
      onMapError: (err) => {
        console.error("[jakartransit] Galat MapLibre:", err);
      },
      onBasemapFallback: () => {
        mapCallbacksRef.current.onToast?.(
          "Peta dasar offline · menampilkan jalur transit saja",
          4000
        );
      },
      onWebGLContextLost: () => {
        mapCallbacksRef.current.onToast?.("Tampilan peta terhenti sementara, memulihkan…", 3600);
      },
      onWebGLContextRestored: () => {
        mapCallbacksRef.current.onToast?.("Tampilan peta dipulihkan", 2400);
      },
      onViewChange: ({ is3D: next3D, bearing }) => {
        const flag = Boolean(next3D);
        setIs3D((prev) => (prev === flag ? prev : flag));
        compassBearingRef.current?.(bearing || 0);
      },
    })
      .then((created) => {
        if (!created) return;
        if (cancelled) {
          created.destroy();
          return;
        }
        api = created;
        mapApiRef.current = api;
        // Sinkronkan chunk lazy bila sudah selesai dimuat sebelum peta siap
        if (dataRef.current && dataRef.current !== baseData) {
          api.updateData(dataRef.current);
        }
        api.setBasemap(basemapRef.current);
        if (pendingUserLocationRef.current) {
          const pending = pendingUserLocationRef.current;
          pendingUserLocationRef.current = null;
          api.showUserLocation(pending.lat, pending.lng, pending.accuracy, pending.opts);
        }
        setMapReady(true);

        const bootHash = location.hash;
        const parsedHash = parseMapHash(bootHash);
        if (parsedHash && !trackingSessionRef.current) {
          const { key, val } = parsedHash;
          if (key === "lin") {
            if (val.startsWith("nbrt-") || val.startsWith("mikro-")) {
              const lazyMode = val.startsWith("nbrt-") ? "nonbrt" : "mikrotrans";
              ensureLazyMode(lazyMode).then((chunk) => {
                if (cancelled || location.hash !== bootHash) return;
                if (!chunk?.lines?.some((l) => l.id === val)) return;
                setTab("jalur");
                setSelectedLineId(val);
                setSheetOpen(true);
                clearTimeout(highlightTimer);
                highlightTimer = setTimeout(() => {
                  if (!cancelled && location.hash === bootHash) {
                    api.highlightLine(val, { fit: true });
                  }
                }, 0);
              });
            } else if (baseData.lines.some((l) => l.id === val)) {
              setTab("jalur");
              setSelectedLineId(val);
              setSheetOpen(true);
              api.highlightLine(val, { fit: true });
            }
          } else if (key === "stasiun") {
            if (val.startsWith("nbrt-") || val.startsWith("mikro-")) {
              const lazyMode = val.startsWith("nbrt-") ? "nonbrt" : "mikrotrans";
              ensureLazyMode(lazyMode).then((chunk) => {
                if (cancelled || location.hash !== bootHash) return;
                if (!chunk?.stations?.some((s) => s.id === val)) return;
                setTab("stasiun");
                setSelectedStationId(val);
                setSheetOpen(true);
                clearTimeout(highlightTimer);
                highlightTimer = setTimeout(() => {
                  if (!cancelled && location.hash === bootHash) {
                    api.focusStation(val, { openPopup: false });
                  }
                }, 0);
              });
            } else if (baseData.stations.some((s) => s.id === val)) {
              setTab("stasiun");
              setSelectedStationId(val);
              setSheetOpen(true);
              api.focusStation(val, { openPopup: false });
            }
          } else if (key === "tab") {
            if (val === "rute") {
              setTab("rute");
              setSheetOpen(true);
            } else if (val === "jalur") {
              setTab("jalur");
              setSheetOpen(true);
            } else if (val === "stasiun" || val === "halte") {
              setTab("stasiun");
              setSheetOpen(true);
            }
          }
        }

        window.addEventListener("resize", onResize);
      })
      .catch(() => {
        if (!cancelled) setMapError("Gagal memuat peta.");
      });

    return () => {
      cancelled = true;
      clearTimeout(highlightTimer);
      window.removeEventListener("resize", onResize);
      if (api) {
        api.destroy();
        mapApiRef.current = null;
      }
    };
  }, [baseData]);

  // Sinkronkan data lazy-load (Non-BRT / Mikrotrans) ke source WebGL peta tanpa me-mount ulang peta
  useEffect(() => {
    if (!didInitDataRef.current) {
      didInitDataRef.current = true;
      return;
    }
    mapApiRef.current?.updateData(data);
  }, [data]);

  const hadRouteRef = useRef(false);

  // Prioritas peta: saat live tracking aktif, selalu tampilkan rute terkunci (tidak berubah meski user jelajah jadwal lain)
  const mapDisplayRoute = activeTrackingSession ? activeTrackingSession.route : route;

  useEffect(() => {
    const api = mapApiRef.current;
    if (!api || selectedLineId || selectedStationId) return;
    if (mapDisplayRoute && !mapDisplayRoute.sameStation && mapDisplayRoute.legs.length > 0) {
      hadRouteRef.current = true;
      if (mode !== "all") {
        setMode("all");
        api.setMode("all");
      }
      api.highlightRoute(mapDisplayRoute, {
        fit: !activeTrackingSession,
        trackingActive: Boolean(activeTrackingSession),
      });
      if (activeTrackingSession && !activeTrackingSession.isSimulation) {
        const freshFix = lastGpsFixRef.current;
        const savedCoords = trackingProgressRef.current?.coords;
        const anchor =
          freshFix && Number.isFinite(freshFix.lat) && Number.isFinite(freshFix.lng)
            ? {
              lat: freshFix.lat,
              lng: freshFix.lng,
              accuracy: freshFix.accuracy,
              heading: freshFix.heading ?? null,
              isFresh: true,
            }
            : savedCoords && Number.isFinite(savedCoords.lat) && Number.isFinite(savedCoords.lng)
              ? {
                lat: savedCoords.lat,
                lng: savedCoords.lng,
                accuracy: trackingProgressRef.current?.accuracy ?? GPS_LOW_ACCURACY_METERS + 1,
                heading: null,
                isFresh: false,
              }
              : Number.isFinite(activeTrackingSession.route?.from?.lat) &&
                Number.isFinite(activeTrackingSession.route?.from?.lng)
                ? {
                  lat: activeTrackingSession.route.from.lat,
                  lng: activeTrackingSession.route.from.lng,
                  accuracy: GPS_LOW_ACCURACY_METERS + 1,
                  heading: null,
                  isFresh: false,
                }
                : null;
        if (anchor) {
          const stopWin = resolveTrackingStopWindow(activeTrackingSession, trackingProgressRef.current);
          const lowAcc =
            !anchor.isFresh || (Number.isFinite(anchor.accuracy) && anchor.accuracy > GPS_LOW_ACCURACY_METERS);
          const pos =
            anchor.isFresh && !lowAcc
              ? softSnapGpsToRouteSegment(anchor, activeTrackingSession.route, stopWin)
              : { lat: anchor.lat, lng: anchor.lng, snapped: false };
          api.showUserLocation(pos.lat, pos.lng, anchor.accuracy, {
            follow: activeTrackingSession.isFollowingMap,
            lowAccuracy: lowAcc,
            snapped: pos.snapped,
            heading: anchor.heading,
            trackingActive: true,
            ...stopWin,
          });
        }
      }
    } else if (hadRouteRef.current) {
      hadRouteRef.current = false;
      api.clearHighlights();
    }
  }, [mapReady, mapDisplayRoute, activeTrackingSession?.lockedTripId, selectedLineId, selectedStationId]);

  useEffect(() => {
    const onKeyDown = (e) => {
      const activeEl = document.activeElement;
      const tag = activeEl?.tagName;
      const anyDialogOpen = aboutOpen || trainSwitchOpen || Boolean(hubTransitPreview);
      const hasOpenRadixPopper = Boolean(
        document.querySelector('[data-radix-popper-content-wrapper], [role="listbox"][data-state="open"]')
      );
      if (
        e.key === "/" &&
        !anyDialogOpen &&
        !mapStyleOpen &&
        !hasOpenRadixPopper &&
        tag !== "INPUT" &&
        tag !== "TEXTAREA" &&
        tag !== "SELECT" &&
        !activeEl?.isContentEditable &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        e.preventDefault();
        setSelectedLineId(null);
        setSelectedStationId(null);
        setSheetOpen(true);
        if (tab === "jalur") {
          requestAnimationFrame(() => lineSearchRef.current?.focus());
        } else {
          setTab("stasiun");
          requestAnimationFrame(() => stationSearchRef.current?.focus());
        }
      }
      if (e.key === "Escape" && !anyDialogOpen && !hasOpenRadixPopper) {
        if (mapStyleOpen) {
          setMapStyleOpen(false);
        } else if (selectedStationId) {
          setSelectedStationId(null);
          mapApiRef.current?.clearHighlights();
          setHash("");
        } else if (selectedLineId) {
          setSelectedLineId(null);
          mapApiRef.current?.clearHighlights();
          setHash("");
        } else if (sheetOpen) {
          setSheetOpen(false);
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [aboutOpen, trainSwitchOpen, hubTransitPreview, mapStyleOpen, selectedLineId, selectedStationId, sheetOpen, tab]);

  // Manajemen fokus & click-outside Overlay Gaya Peta (kecualikan Radix Select Portal agar dropdown tetap bisa dipakai)
  const mapStyleVisible = mapStyleOpen && (!isMobile || !sheetOpen);
  useEffect(() => {
    if (mapStyleVisible) {
      wasMapStyleOpenRef.current = true;
      const rafId = requestAnimationFrame(() => {
        mapStyleDialogRef.current?.focus({ preventScroll: true });
      });
      const onPointerDownOutside = (e) => {
        const target = e.target;
        if (!(target instanceof Node)) return;
        if (mapStyleDialogRef.current?.contains(target)) return;
        if (mapStyleTriggerRef.current?.contains(target)) return;
        if (target.closest?.('[data-radix-popper-content-wrapper], [role="listbox"]')) return;
        setMapStyleOpen(false);
      };
      document.addEventListener("pointerdown", onPointerDownOutside, true);
      return () => {
        cancelAnimationFrame(rafId);
        document.removeEventListener("pointerdown", onPointerDownOutside, true);
      };
    }
    if (wasMapStyleOpenRef.current) {
      wasMapStyleOpenRef.current = false;
      if (!aboutOpen && !trainSwitchOpen && !hubTransitPreview && (!isMobile || !sheetOpen)) {
        mapStyleTriggerRef.current?.focus({ preventScroll: true });
      }
    }
    return undefined;
  }, [mapStyleVisible, aboutOpen, trainSwitchOpen, hubTransitPreview, isMobile, sheetOpen]);

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    const hadLazy = !isPlangMode(nextMode) || Boolean(lazyChunksRef.current[nextMode]);
    const lazyPromise = isPlangMode(nextMode) ? ensureLazyMode(nextMode) : null;
    mapApiRef.current?.setMode(nextMode, { fit: nextMode !== "all" && !isPlangMode(nextMode) });
    if (nearbyRadar.open && nearbyRadar.userCoords && data) {
      const { lat, lng } = nearbyRadar.userCoords;
      const applyRadar = (targetData) => {
        const targetLines = Object.fromEntries((targetData?.lines || []).map((l) => [l.id, l]));
        const result = getNearestStationRadar(targetData, lat, lng, {
          lineById: targetLines,
          now: nowWIB(),
          limit: 16,
          mode: nextMode,
        });
        if (result.ok) {
          setNearbyRadar((prev) => ({
            ...prev,
            primary: result.primary,
            secondary: result.secondary,
            stations: result.stations,
            active: result.active,
            departures: result.departures,
            isOperationalEnded: result.isOperationalEnded,
            dateLabel: result.dateLabel,
            isEmptyState: false,
            canShowAllModes: false,
            error: "",
          }));
        } else {
          setNearbyRadar((prev) => ({
            ...prev,
            primary: null,
            secondary: null,
            stations: [],
            active: null,
            departures: [],
            isEmptyState: Boolean(result.isEmptyState),
            canShowAllModes: Boolean(result.canShowAllModes),
            error: result.reason || "Titik transportasi terdekat tidak ditemukan.",
          }));
        }
      };
      const schedTask = loadSchedules();
      if (lazyPromise) {
        Promise.all([lazyPromise.then(() => ensureAllLazyData()), schedTask]).then(([fullData]) =>
          applyRadar(fullData || data)
        );
      } else {
        schedTask.then(() => applyRadar(data));
      }
    }
    if (selectedLineId && nextMode !== "all" && lineById[selectedLineId]?.mode !== nextMode) {
      setSelectedLineId(null);
      mapApiRef.current?.clearHighlights();
    }
    if (
      selectedStationId &&
      nextMode !== "all" &&
      stationById[selectedStationId]?.mode !== nextMode
    ) {
      setSelectedStationId(null);
      mapApiRef.current?.clearHighlights();
    }
    if (nextMode !== "all") {
      if (lazyPromise && !hadLazy) {
        lazyPromise.then((chunk) => {
          if (chunk) {
            showToast(`Menampilkan ${MODE_META[nextMode].label} saja`);
          } else {
            showToast(
              navigator.onLine === false
                ? `Data ${MODE_META[nextMode].label} gagal dimuat saat offline · cek koneksi lalu coba lagi`
                : `Gagal memuat data ${MODE_META[nextMode].label} · cek koneksi lalu coba lagi`,
              3800
            );
          }
        });
      } else {
        showToast(`Menampilkan ${MODE_META[nextMode].label} saja`);
      }
    }
  };

  const fetchNearbyRadar = useCallback(
    ({ preferredStationId = null, modeFilter = mode } = {}) => {
      if (!data || trackingSessionRef.current) return;
      setMapStyleOpen(false);
      if (!navigator.geolocation) {
        setNearbyRadar((prev) => ({
          ...prev,
          open: true,
          locating: false,
          isEmptyState: false,
          canShowAllModes: false,
          error: "Perangkat ini belum mendukung GPS untuk mendeteksi transportasi terdekat.",
        }));
        return;
      }
      setNearbyRadar((prev) => ({
        ...prev,
        open: true,
        locating: true,
        isEmptyState: false,
        canShowAllModes: false,
        error: "",
      }));

      const schedulesTask = loadSchedules();

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude: lat, longitude: lng, accuracy, speed, heading } = pos.coords;
          recordGpsFix({
            lat,
            lng,
            accuracy,
            speed,
            heading: Number.isFinite(heading) ? heading : null,
            timestamp: pos.timestamp || Date.now(),
          });
          mapApiRef.current?.showUserLocation(lat, lng, accuracy, { follow: true });
          if (trackingSessionRef.current) return;
          const [lazyData] = await Promise.all([ensureAllLazyData(), schedulesTask]);
          const fullData = lazyData || data;
          const fullLineById = Object.fromEntries((fullData.lines || []).map((l) => [l.id, l]));
          if (trackingSessionRef.current) return;
          const result = getNearestStationRadar(fullData, lat, lng, {
            lineById: fullLineById,
            now: nowWIB(),
            limit: 16,
            mode: modeFilter,
            stationId: preferredStationId,
          });
          if (!result.ok) {
            setNearbyRadar((prev) => ({
              ...prev,
              open: true,
              locating: false,
              userCoords: { lat, lng },
              primary: null,
              secondary: null,
              stations: [],
              active: null,
              departures: [],
              isEmptyState: Boolean(result.isEmptyState),
              canShowAllModes: Boolean(result.canShowAllModes),
              error: result.reason || "Titik transportasi terdekat tidak ditemukan.",
            }));
            return;
          }
          setNearbyRadar({
            open: true,
            locating: false,
            userCoords: { lat, lng },
            primary: result.primary,
            secondary: result.secondary,
            stations: result.stations,
            active: result.active,
            departures: result.departures,
            isOperationalEnded: result.isOperationalEnded,
            dateLabel: result.dateLabel,
            isEmptyState: false,
            canShowAllModes: false,
            error: "",
          });
        },
        (err) => {
          const msg =
            err.code === 1
              ? "Izin lokasi ditolak. Aktifkan izin GPS browser untuk melihat transportasi terdekat."
              : err.code === 2
                ? "Lokasi belum terkunci. Pastikan GPS aktif lalu coba lagi."
                : "Waktu pencarian lokasi habis. Coba lagi saat sinyal GPS stabil.";
          setNearbyRadar((prev) => ({
            ...prev,
            open: true,
            locating: false,
            isEmptyState: false,
            canShowAllModes: false,
            error: msg,
          }));
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
      );
    },
    [data, ensureAllLazyData, mode]
  );

  const handleLocate = (forOrigin = false) => {
    if (!forOrigin && trackingSessionRef.current) {
      // Saat live tracking aktif: pusatkan peta ke posisi terakhir, simpan follow=true, dan segarkan GPS.
      const isLiveGps = !trackingSessionRef.current.isSimulation;
      recenterTrackingMap({ refreshGps: isLiveGps, showSpinner: isLiveGps });
      return;
    }

    if (!forOrigin && !trackingSessionRef.current) {
      // Pre-boarding: pusatkan kamera ke GPS pengguna sekaligus buka kartu bawah Stasiun Terdekat.
      setQuickOnboard((prev) => (prev.open ? { ...prev, open: false } : prev));
      setSheetOpen(false);
      fetchNearbyRadar();
      return;
    }

    if (!navigator.geolocation) {
      showToast("Perangkat ini tidak mendukung GPS");
      return;
    }
    if (forOrigin) setLocatingOrigin(true);
    else setLocating(true);
    showToast("Mencari lokasi saat ini…", 2500);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setLocatingOrigin(false);
        const { latitude: lat, longitude: lng, accuracy } = pos.coords;
        mapApiRef.current?.showUserLocation(lat, lng, accuracy, { follow: true });

        if (forOrigin && data) {
          const nearest = findNearestStation(data.stations, lat, lng);
          if (nearest) {
            setOriginId(nearest.station.id);
            showToast(`Dari: ${nearest.station.name} (~${nearest.meters} m)`);
            return;
          }
        }
        showToast("Lokasi ditemukan di peta");
      },
      (err) => {
        setLocating(false);
        setLocatingOrigin(false);
        const msg =
          err.code === 1
            ? "Izin lokasi ditolak. Aktifkan izin lokasi di browser."
            : err.code === 2
              ? "Lokasi tidak dapat ditentukan. Coba lagi."
              : "Waktu pencarian lokasi habis. Coba lagi.";
        showToast(msg, 4800);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleSelectNearbyRadarStation = useCallback(
    async (stationId) => {
      if (!data || !nearbyRadar.userCoords) return;
      await loadSchedules();
      const { lat, lng } = nearbyRadar.userCoords;
      const result = getNearestStationRadar(data, lat, lng, {
        lineById,
        now: nowWIB(),
        limit: 16,
        mode,
        stationId,
      });
      if (!result.ok) return;
      setNearbyRadar((prev) => ({
        ...prev,
        primary: result.primary,
        secondary: result.secondary,
        stations: result.stations,
        active: result.active,
        departures: result.departures,
        isOperationalEnded: result.isOperationalEnded,
        dateLabel: result.dateLabel,
        error: "",
      }));
      if (result.active?.station?.id) {
        mapApiRef.current?.focusStation(result.active.station.id, { openPopup: false });
      }
    },
    [data, lineById, mode, nearbyRadar.userCoords, loadSchedules]
  );

  const handleStartNearbyDepartureTracking = useCallback(
    (station, dep) => {
      const targetRoute = buildNearbyDepartureRoute(station, dep, { stationById, lineById });
      if (!targetRoute) {
        showToast("Jadwal ini belum mendukung live tracking langsung");
        return;
      }
      const started = beginTrackingForRoute(
        targetRoute,
        `Live tracking aktif · ${dep.dest || dep.lineName} (${dep.time})`,
        { isQuickOnboard: true }
      );
      if (started) {
        setNearbyRadar((prev) => ({ ...prev, open: false }));
      }
    },
    [stationById, lineById, beginTrackingForRoute, showToast]
  );

  const handleFitAll = () => {
    setMode("all");
    mapApiRef.current?.setMode("all");
    mapApiRef.current?.fitAll();
    showToast("Seluruh jaringan transit ditampilkan");
  };

  const handleTabChange = (nextTab) => {
    if (nextTab === "rute") loadSchedules();
    setTab(nextTab);
    setSelectedLineId(null);
    setSelectedStationId(null);
    setSheetOpen(true);
    setHash(`tab=${nextTab}`);
    if (!route) mapApiRef.current?.clearHighlights();
    scrollAreaRef.current?.scrollTo({ top: 0 });
  };

  const handleMobileNavClick = (navId) => {
    if (navId === "peta") {
      setSheetOpen(false);
      scheduleMapResize();
      return;
    }
    if (sheetOpen && tab === navId && !selectedLineId && !selectedStationId) {
      setSheetOpen(false);
      scheduleMapResize();
      return;
    }
    handleTabChange(navId);
  };

  const openMobileQuickSearch = () => {
    setSelectedLineId(null);
    setSelectedStationId(null);
    setTab("stasiun");
    setSheetOpen(true);
    clearTimeout(focusTimerRef.current);
    focusTimerRef.current = setTimeout(() => stationSearchRef.current?.focus(), 220);
  };

  const selectedLine = selectedLineId ? lineById[selectedLineId] : null;
  const selectedStation = selectedStationId ? stationById[selectedStationId] : null;
  const visibleStations = filteredStations.slice(0, stationLimit);
  const hasActiveRoute = Boolean(originId && destId && route && !route.sameStation);

  const hudVisible = Boolean(
    activeTrackingSession &&
      trackingProgress &&
      (isMobile || tab !== "rute" || Boolean(selectedStation || selectedLine))
  );
  const hudRendered = usePresence(hudVisible, 150);
  const lastHudSnapshotRef = useRef(null);
  if (hudVisible) {
    lastHudSnapshotRef.current = {
      session: activeTrackingSession,
      progress: trackingProgress,
      sim: simState,
    };
  }
  const hudSnap = hudVisible
    ? { session: activeTrackingSession, progress: trackingProgress, sim: simState }
    : lastHudSnapshotRef.current;

  const quickOnboardVisible = Boolean(quickOnboard.open && (!isMobile || !sheetOpen));
  const quickOnboardRendered = usePresence(quickOnboardVisible, 150);

  const nearbyRadarVisible = Boolean(
    !activeTrackingSession && nearbyRadar.open && (!isMobile || !sheetOpen)
  );
  const nearbyRadarRendered = usePresence(nearbyRadarVisible, 150);

  const completedBannerVisible = Boolean(
    !activeTrackingSession &&
      trackingCompletedSummary &&
      !quickOnboard.open &&
      !nearbyRadar.open &&
      !mapStyleVisible &&
      (!isMobile || !sheetOpen) &&
      (isMobile || tab !== "rute" || Boolean(selectedStation || selectedLine))
  );
  const completedBannerRendered = usePresence(completedBannerVisible, 150);
  const lastCompletedSummaryRef = useRef(null);
  if (completedBannerVisible) {
    lastCompletedSummaryRef.current = trackingCompletedSummary;
  }
  const displayCompletedSummary = completedBannerVisible
    ? trackingCompletedSummary
    : lastCompletedSummaryRef.current;

  const mapStyleRendered = usePresence(mapStyleVisible, 150);

  const OVERLAY_MOTION_CLS =
    "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-bottom-2 data-[state=open]:duration-200 data-[state=open]:ease-out md:data-[state=open]:slide-in-from-bottom-0 md:data-[state=open]:slide-in-from-top-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:slide-out-to-bottom-2 data-[state=closed]:duration-150 data-[state=closed]:ease-in data-[state=closed]:fill-mode-forwards md:data-[state=closed]:slide-out-to-bottom-0 md:data-[state=closed]:slide-out-to-top-2 motion-reduce:animate-none";

  const mobileSearchLabel = selectedStation
    ? selectedStation.name
    : selectedLine
      ? getLineDisplayName(selectedLine)
      : hasActiveRoute
        ? `${stationById[originId]?.name || ""} → ${stationById[destId]?.name || ""}`
        : "Cari stasiun atau rute…";

  const mobileSheetHeading = selectedStation
    ? "Detail Stasiun"
    : selectedLine
      ? "Detail Jalur"
      : tab === "rute"
        ? "Perencana Rute"
        : tab === "jalur"
          ? "Jelajah Jalur"
          : "Daftar Stasiun";

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground md:flex-row">
      <a
        href="#map"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-primary-foreground"
      >
        Lewati ke peta
      </a>

      {/* Scrim backdrop di belakang bottom sheet mobile (tetap ter-mount agar fade selaras 300ms dengan sheet) */}
      <button
        type="button"
        aria-hidden={!sheetOpen}
        tabIndex={sheetOpen ? 0 : -1}
        aria-label="Tutup panel untuk melihat peta"
        onClick={() => setSheetOpen(false)}
        className={`fixed inset-0 z-20 bg-foreground/20 backdrop-blur-[1px] transition-opacity duration-300 ease-out motion-reduce:transition-none md:hidden ${
          sheetOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* ══════════ SIDEBAR (Desktop) / BOTTOM SHEET (Mobile) ══════════ */}
      <aside
        ref={sheetRef}
        aria-label="Panel transit, jalur, dan stasiun"
        inert={isMobile && !sheetOpen}
        className={`fixed inset-x-0 bottom-0 z-30 flex h-[85dvh] flex-col rounded-t-3xl border-t border-border bg-background shadow-2xl transition-transform duration-300 ease-out motion-reduce:transition-none md:static md:z-20 md:h-full md:w-[380px] md:shrink-0 md:translate-y-0 md:rounded-none md:border-t-0 md:border-r md:shadow-none lg:w-[416px] ${sheetOpen ? "translate-y-0" : "pointer-events-none translate-y-full md:pointer-events-auto"
          }`}
      >
        {/* Handle tarik & header bottom sheet khusus mobile (bisa swipe turun > 70px atau flick cepat untuk tutup) */}
        <div
          onPointerDown={handleSheetPointerDown}
          onPointerMove={handleSheetPointerMove}
          onPointerUp={(e) => finishSheetDrag(e, false)}
          onPointerCancel={(e) => finishSheetDrag(e, true)}
          onClickCapture={handleSheetClickCapture}
          className="flex shrink-0 touch-none flex-col rounded-t-3xl bg-card md:touch-auto md:rounded-none"
        >
          <button
            type="button"
            data-sheet-handle="true"
            aria-expanded={sheetOpen}
            aria-label={sheetOpen ? "Tutup panel ke peta" : "Buka panel"}
            onClick={() => {
              setSheetOpen(false);
              scheduleMapResize();
            }}
            className="flex w-full shrink-0 cursor-pointer items-center justify-center pt-2.5 pb-1 md:hidden"
          >
            <span className="h-1.5 w-11 rounded-full bg-border" aria-hidden="true" />
          </button>

          {/* Header Mobile di dalam Bottom Sheet */}
          <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-1 pb-3 md:hidden">
            <div className="flex min-w-0 items-center gap-2.5">
              {selectedStation || selectedLine ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  aria-label={selectedStation ? "Kembali ke daftar" : "Kembali ke daftar jalur"}
                  onClick={() => {
                    setSelectedStationId(null);
                    setSelectedLineId(null);
                    mapApiRef.current?.clearHighlights();
                    setHash(`tab=${tab}`);
                  }}
                  className="size-10 shrink-0 cursor-pointer rounded-full"
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                </Button>
              ) : (
                <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-2xs">
                  <ModeIcon mode="all" className="size-4" />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-base font-extrabold tracking-tight text-foreground">
                  {mobileSheetHeading}
                </p>
                <p className="truncate text-xs font-medium text-muted-foreground">
                  Transit Jakarta · Menurut jadwal
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="Tentang Transit Jakarta"
                onClick={() => setAboutOpen(true)}
                className="size-11 cursor-pointer rounded-full"
              >
                <Info className="size-4" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="Lihat peta penuh"
                onClick={() => setSheetOpen(false)}
                className="size-11 cursor-pointer rounded-full"
              >
                <ChevronDown className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          {/* Header Desktop */}
          <header className="hidden shrink-0 items-center justify-between gap-2 px-4 pt-4 pb-3 md:flex">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
                <ModeIcon mode="all" className="size-5" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-lg font-extrabold tracking-tight text-foreground">
                    Transit Jakarta
                  </h1>
                  <Badge
                    variant="secondary"
                    className="h-5 shrink-0 px-2 text-xs font-semibold text-muted-foreground"
                  >
                    Jadwal
                  </Badge>
                </div>
                {isOffline ? (
                  <p
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                    className="mt-0.5 flex items-center gap-1.5 truncate text-xs font-semibold text-muted-foreground"
                  >
                    <WifiOff className="size-3.5 shrink-0 text-foreground" aria-hidden="true" />
                    <span>Offline · Jadwal tetap tersedia</span>
                  </p>
                ) : (
                  <p className="truncate text-xs font-medium text-muted-foreground">
                    MRT · Commuter · LRT · Kalayang · TJ · TransJabodetabek · Royaltrans
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Tentang Transit Jakarta"
                title="Tentang"
                onClick={() => setAboutOpen(true)}
                className="size-9 cursor-pointer rounded-full bg-muted/70 text-foreground hover:bg-muted dark:hover:bg-muted"
              >
                <Info className="size-4" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Ganti tema terang/gelap"
                title={theme === "dark" ? "Tema terang" : "Tema gelap"}
                onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
                className="size-9 cursor-pointer rounded-full bg-muted/70 text-foreground hover:bg-muted dark:hover:bg-muted"
              >
                {theme === "dark" ? (
                  <Sun className="size-4" aria-hidden="true" />
                ) : (
                  <Moon className="size-4" aria-hidden="true" />
                )}
              </Button>
            </div>
          </header>
        </div>

        {/* Navigasi 3-Tab Segmented Control (tampil penuh di desktop; di mobile dikendalikan bottom nav) */}
        <Tabs
          value={tab}
          onValueChange={handleTabChange}
          className="flex min-h-0 flex-1 flex-col gap-0"
        >
          <div className="hidden shrink-0 border-b border-border/70 bg-card px-4 pb-3.5 md:block">
            <TabsList className="grid h-13 w-full grid-cols-3 gap-1.5 rounded-2xl bg-muted p-1.5 group-data-horizontal/tabs:h-13">
              <TabsTrigger
                value="rute"
                className="h-full cursor-pointer gap-2 rounded-xl px-3 text-sm font-bold text-muted-foreground transition-[color,background-color,box-shadow] hover:text-foreground data-active:bg-card data-active:text-primary data-active:shadow-xs dark:data-active:border-transparent dark:data-active:bg-card"
              >
                <Compass className="size-4.5 shrink-0" aria-hidden="true" />
                Rute
              </TabsTrigger>
              <TabsTrigger
                value="jalur"
                className="h-full cursor-pointer gap-2 rounded-xl px-3 text-sm font-bold text-muted-foreground transition-[color,background-color,box-shadow] hover:text-foreground data-active:bg-card data-active:text-primary data-active:shadow-xs dark:data-active:border-transparent dark:data-active:bg-card"
              >
                <Waypoints className="size-4.5 shrink-0" aria-hidden="true" />
                Jalur
              </TabsTrigger>
              <TabsTrigger
                value="stasiun"
                className="h-full cursor-pointer gap-2 rounded-xl px-3 text-sm font-bold text-muted-foreground transition-[color,background-color,box-shadow] hover:text-foreground data-active:bg-card data-active:text-primary data-active:shadow-xs dark:data-active:border-transparent dark:data-active:bg-card"
              >
                <MapPinned className="size-4.5 shrink-0" aria-hidden="true" />
                Stasiun
              </TabsTrigger>
            </TabsList>
          </div>

          <Separator className="md:hidden" />

          {/* Area konten scroll utama */}
          <div
            ref={scrollAreaRef}
            className="ptj-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden scroll-pb-24 px-4 pt-4 pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:scroll-pb-6 md:pb-5"
          >
            {selectedStation ? (
              <StationDetailPanel
                data={data}
                station={selectedStation}
                lineById={lineById}
                stationById={stationById}
                schedulesReady={schedulesLoaded}
                onClose={() => {
                  setSelectedStationId(null);
                  mapApiRef.current?.clearHighlights();
                  setHash(`tab=${tab}`);
                }}
                onSelectLine={(id) => handleSelectLine(id, { keepOpen: true })}
                onSelectStation={(id) => handleSelectStation(id)}
                onPreviewTrip={(tripRoute) => {
                  if (tripRoute) {
                    mapApiRef.current?.highlightRoute(tripRoute);
                  } else if (selectedStation) {
                    mapApiRef.current?.clearHighlights();
                    mapApiRef.current?.focusStation(selectedStation.id, { openPopup: false });
                  }
                }}
                onSetOrigin={handleSetOrigin}
                onSetDest={handleSetDest}
              />
            ) : selectedLine ? (
              <LineDetailPanel
                line={selectedLine}
                stationById={stationById}
                schedulesReady={schedulesLoaded}
                onClose={() => {
                  setSelectedLineId(null);
                  mapApiRef.current?.clearHighlights();
                  setHash(`tab=${tab}`);
                }}
                onFocusLine={(id, dirIdx) => {
                  mapApiRef.current?.highlightLine(id, { fit: true, directionIdx: dirIdx ?? null });
                  if (isMobile) setSheetOpen(false);
                }}
                onSelectDirection={(id, dirIdx) => {
                  mapApiRef.current?.highlightLine(id, { fit: false, directionIdx: dirIdx });
                }}
                onSelectStation={(id) => handleSelectStation(id)}
              />
            ) : (
              <>
                {/* ── TAB RUTE ── */}
                <TabsContent value="rute" className="mt-0 space-y-4">
                  <RoutePlanner
                    stations={data?.stations || []}
                    stationById={stationById}
                    searchIndex={searchIndex}
                    schedulesReady={schedulesLoaded}
                    onSearchQueryChange={handleRouteSearchQueryChange}
                    originId={originId}
                    destId={destId}
                    route={route}
                    routeOptions={routeOptions}
                    loopRouteOption={loopRouteOption}
                    directRouteOption={directRouteOption}
                    useLoopRoute={useLoopRoute && Boolean(loopRouteOption)}
                    onChangeUseLoopRoute={(val) => {
                      setUseLoopRoute(val);
                      setSelectedRouteVia(null);
                      setPickedDeparture(null);
                    }}
                    dayDepartures={dayDepartures}
                    selectedRouteIdx={activeRouteIdx}
                    departDate={activeDateIso}
                    todayIso={todayIso}
                    tomorrowIso={tomorrowIso}
                    scheduleTimeFilter={scheduleTimeFilter}
                    departInfo={departInfo}
                    transferBuffers={transferBuffers}
                    defaultTimeLabel={defaultTimeLabel}
                    nowSec={nowSec}
                    locatingOrigin={locatingOrigin}
                    activeTrackingSession={activeTrackingSession}
                    trackingProgress={trackingProgress}
                    transitHandoffDepartures={transitHandoffDepartures}
                    hubTransitStation={hubTransitStation}
                    hubTransitGroups={hubTransitGroups}
                    onConfirmTransitHandoff={handleConfirmTransitHandoff}
                    onSelectHubTransitOption={handlePreviewHubTransitOption}
                    onOpenHubTransit={handleOpenHubTransit}
                    onOpenTrainSwitch={() => setTrainSwitchOpen(true)}
                    trackingEligibility={trackingEligibility}
                    trackingCompletedSummary={trackingCompletedSummary}
                    onDismissTrackingSummary={() => setTrackingCompletedSummary(null)}
                    onStartTracking={handleStartTracking}
                    onStopTracking={handleStopTracking}
                    onToggleFollowMap={handleToggleFollowMap}
                    simState={simState}
                    onStartSimulation={handleStartSimulation}
                    onToggleSimPlay={handleToggleSimPlay}
                    onChangeSimSpeed={handleChangeSimSpeed}
                    onSkipSimStop={handleSkipSimStop}
                    onSetOrigin={setOriginId}
                    onSetDest={setDestId}
                    onSelectRouteIdx={(idx) => {
                      setPickedDeparture(null);
                      setSelectedRouteVia(routeOptionKey(routeOptions[idx]) || null);
                    }}
                    onChangeTransferBuffer={handleChangeTransferBuffer}
                    onChangeDepartDate={(nextIso) => {
                      const next = !nextIso || nextIso === todayIso ? "" : nextIso;
                      setPickedDeparture(null);
                      setDepartDate(next);
                      setScheduleTimeFilter(next ? "any" : "");
                    }}
                    onChangeScheduleTimeFilter={(val) => {
                      setPickedDeparture(null);
                      if (!val && activeDateIso !== todayIso) {
                        setScheduleTimeFilter("any");
                      } else {
                        setScheduleTimeFilter(val);
                      }
                    }}
                    onPickDeparture={(slot) => {
                      const next = applyScheduleDepartureClick(scheduleTimeFilter, slot);
                      setPickedDeparture(next.pickedDeparture);
                      setSelectedRouteVia(routeOptionKey(slot) || routeOptionKey(route) || null);
                    }}
                    baseRouteForBackup={pickedDeparture?.originalRoute || null}
                    onPickLegBackup={(legIndex, backup) => {
                      const nextRoute = rescheduleRouteFromLeg(
                        route,
                        legIndex,
                        backup.departSec,
                        departInfo,
                        data?.lines,
                        {
                          trainId: backup.trainId,
                          crossBranch: backup.crossBranch,
                          shortTurnStopId: backup.shortTurnStopId,
                        }
                      );
                      if (!nextRoute) return;
                      setPickedDeparture((prev) => ({
                        departSec: nextRoute.departSec,
                        arriveSec: nextRoute.arriveSec,
                        customRoute: nextRoute,
                        originalRoute: prev?.originalRoute || route,
                      }));
                    }}
                    onSplitLegAtStop={(legIndex, stopIndex) => {
                      const nextRoute = splitRouteAtLegStop(
                        route,
                        legIndex,
                        stopIndex,
                        departInfo,
                        data?.lines
                      );
                      if (!nextRoute) return;
                      setPickedDeparture((prev) => ({
                        departSec: nextRoute.departSec,
                        arriveSec: nextRoute.arriveSec,
                        customRoute: nextRoute,
                        originalRoute: prev?.originalRoute || route,
                      }));
                    }}
                    onResetLegBackup={() => {
                      setPickedDeparture((prev) =>
                        prev?.originalRoute
                          ? {
                            departSec: prev.originalRoute.departSec,
                            arriveSec: prev.originalRoute.arriveSec,
                          }
                          : null
                      );
                    }}
                    onResetToNow={() => {
                      setDepartDate("");
                      setScheduleTimeFilter("");
                      setPickedDeparture(null);
                    }}
                    onSwap={() => {
                      setOriginId(destId);
                      setDestId(originId);
                    }}
                    onClear={() => {
                      setOriginId(null);
                      setDestId(null);
                      setDepartDate("");
                      setScheduleTimeFilter("");
                      setTransferBuffers({});
                      setSelectedRouteVia(null);
                      setPickedDeparture(null);
                      setUseLoopRoute(false);
                      if (!activeTrackingSession) {
                        mapApiRef.current?.clearHighlights();
                      }
                    }}
                    onLocateOrigin={() => handleLocate(true)}
                    onFocusRoute={() => {
                      const target = activeTrackingSession ? activeTrackingSession.route : route;
                      if (target) {
                        mapApiRef.current?.highlightRoute(target, {
                          fit: true,
                          trackingActive: Boolean(activeTrackingSession),
                        });
                        if (isMobile) setSheetOpen(false);
                      }
                    }}
                    onSelectStation={(id) => handleSelectStation(id)}
                    onSelectLine={(id) => handleSelectLine(id, { keepOpen: true })}
                  />
                </TabsContent>

                {/* ── TAB JALUR ── */}
                <TabsContent value="jalur" className="mt-0 space-y-4">
                  <div className="relative flex items-center">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground"
                    />
                    <Input
                      ref={lineSearchRef}
                      type="text"
                      value={lineQuery}
                      onChange={(e) => setLineQuery(e.target.value)}
                      placeholder="Cari jalur rel, BRT, Non-BRT, atau JAK…"
                      aria-label="Cari jalur transportasi"
                      className="h-11 rounded-2xl border-border/80 bg-card pr-11 pl-9 text-base font-medium shadow-2xs focus-visible:border-primary/50 md:h-10 md:text-sm"
                    />
                    {lineQuery && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Hapus pencarian jalur"
                        onClick={() => setLineQuery("")}
                        className="absolute right-1 size-9 cursor-pointer rounded-full md:size-8"
                      >
                        <X className="size-4 md:size-3.5" aria-hidden="true" />
                      </Button>
                    )}
                  </div>

                  <ModeFilterPills mode={mode} onChange={handleModeChange} />

                  <nav aria-label="Daftar jalur transportasi" className="space-y-4">
                    {(() => {
                      const isSearchLazyLoading =
                        lineQuery.trim().length >= 2 &&
                        (mode === "all" || isPlangMode(mode)) &&
                        (lazyLoading.nonbrt || lazyLoading.mikrotrans);
                      if (
                        !data ||
                        (isPlangMode(mode) && lazyLoading[mode]) ||
                        (groupedLines.length === 0 && isSearchLazyLoading)
                      ) {
                        return (
                          <div role="status" aria-live="polite" className="space-y-3">
                            {isSearchLazyLoading && (
                              <p className="px-1 text-xs font-medium text-muted-foreground">
                                Memuat rute Non-BRT &amp; Mikrotrans…
                              </p>
                            )}
                            <Skeleton className="h-5 w-28" />
                            <Skeleton className="h-16 w-full rounded-2xl" />
                            <Skeleton className="h-16 w-full rounded-2xl" />
                          </div>
                        );
                      }
                      if (groupedLines.length === 0) {
                        return (
                          <Card size="sm" className="rounded-2xl border border-border/80 bg-card py-6 text-center shadow-2xs ring-0">
                            <CardContent className="px-4 text-xs text-muted-foreground">
                              Tidak ada jalur yang cocok dengan “
                              <span className="font-bold text-foreground">{lineQuery}</span>”.
                            </CardContent>
                          </Card>
                        );
                      }
                      return (
                        <>
                          {groupedLines.map(({ mode: m, meta, items }) => (
                            <Card
                              key={m}
                              size="sm"
                              className="gap-0 overflow-hidden rounded-2xl border border-border/80 bg-card py-0 shadow-2xs ring-0"
                            >
                              <CardHeader className="flex flex-row items-center justify-between gap-2 bg-muted/40 px-4 py-3">
                                <CardTitle className="flex items-center gap-2 text-sm font-extrabold text-foreground">
                                  <span
                                    className={`flex size-6 shrink-0 items-center justify-center rounded-md text-primary-foreground shadow-2xs ${meta.bgClass}`}
                                    aria-hidden="true"
                                  >
                                    <ModeIcon mode={m} className="size-3.5" />
                                  </span>
                                  {meta.label}
                                </CardTitle>
                                <Badge
                                  variant="secondary"
                                  className="h-5 px-2 text-2xs font-semibold tabular-nums text-muted-foreground"
                                >
                                  {items.length} jalur
                                </Badge>
                              </CardHeader>

                              <Separator />

                              {m === "bsd" && (
                                <div className="px-3 pt-2.5 pb-1">
                                  <BsdLinkNotice compact />
                                </div>
                              )}

                              <CardContent className="space-y-0.5 px-2 py-1.5">
                                {items.map((l) => {
                                  const displayName = getLineDisplayName(l);
                                  const routeLabel = getLineRouteLabel(l);
                                  const vis = getLineVisual(l, l.mode);
                                  const fareInfo = getLineFareInfo(l, l.mode);
                                  return (
                                    <button
                                      key={l.id}
                                      type="button"
                                      onClick={() => handleSelectLine(l.id, { keepOpen: true })}
                                      className="group flex min-h-14 w-full cursor-pointer touch-manipulation items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition-colors hover:bg-muted/60 active:bg-muted"
                                    >
                                      <ModeRingBadge mode={l.mode} line={l} size="sm" />
                                      <span className="min-w-0 flex-1">
                                        <span className="flex items-center gap-1.5">
                                          <span className="truncate text-sm font-bold text-foreground">
                                            {displayName}
                                          </span>
                                          {vis.colorName && (
                                            <span className="shrink-0 text-2xs font-semibold text-muted-foreground">
                                              · {vis.colorName}
                                            </span>
                                          )}
                                        </span>
                                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                                          {routeLabel ||
                                            `${(l.stations || []).length} ${meta.kind === "halte" ? "halte" : "stasiun"
                                            }`}
                                        </span>
                                        {fareInfo && (
                                          <span className="mt-1 inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-2xs font-semibold text-foreground tabular-nums">
                                            {fareInfo.fareSummary}
                                          </span>
                                        )}
                                      </span>
                                      <ChevronRight
                                        className="size-4 shrink-0 text-muted-foreground/75 transition-transform group-hover:translate-x-0.5"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  );
                                })}
                              </CardContent>
                            </Card>
                          ))}
                          {isSearchLazyLoading && (
                            <p role="status" aria-live="polite" className="px-1 text-xs font-medium text-muted-foreground">
                              Memuat hasil Non-BRT &amp; Mikrotrans…
                            </p>
                          )}
                        </>
                      );
                    })()}
                  </nav>
                </TabsContent>

                {/* ── TAB STASIUN & HALTE ── */}
                <TabsContent value="stasiun" className="mt-0 space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="relative flex min-w-0 flex-1 items-center">
                      <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground"
                      />
                      <Input
                        ref={stationSearchRef}
                        type="text"
                        value={stationQuery}
                        onChange={(e) => setStationQuery(e.target.value)}
                        placeholder="Cari stasiun atau kode (mis. C26)…"
                        aria-label="Cari stasiun atau kode stasiun"
                        className="h-11 rounded-2xl border-border/80 bg-card pr-11 pl-9 text-base font-medium shadow-2xs focus-visible:border-primary/50 md:h-10 md:text-sm"
                      />
                      <div className="absolute right-1 flex items-center">
                        {stationQuery ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Hapus pencarian stasiun"
                            onClick={() => setStationQuery("")}
                            className="size-9 cursor-pointer rounded-full md:size-8"
                          >
                            <X className="size-4 md:size-3.5" aria-hidden="true" />
                          </Button>
                        ) : (
                          <kbd className="pointer-events-none mr-1.5 hidden rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground md:inline-block">
                            /
                          </kbd>
                        )}
                      </div>
                    </div>
                  </div>

                  <ModeFilterPills mode={mode} onChange={handleModeChange} />

                  {mode === "bsd" && <BsdLinkNotice compact />}

                  {(() => {
                    const isStationLazyLoading =
                      stationQuery.trim().length >= 2 &&
                      (mode === "all" || isPlangMode(mode)) &&
                      (lazyLoading.nonbrt || lazyLoading.mikrotrans);
                    if (
                      !data ||
                      (isPlangMode(mode) && lazyLoading[mode]) ||
                      (visibleStations.length === 0 && isStationLazyLoading)
                    ) {
                      return (
                        <div role="status" aria-live="polite" className="space-y-3">
                          {isStationLazyLoading && (
                            <p className="px-1 text-xs font-medium text-muted-foreground">
                              Memuat halte Non-BRT &amp; Mikrotrans…
                            </p>
                          )}
                          <Skeleton className="h-16 w-full rounded-2xl" />
                          <Skeleton className="h-16 w-full rounded-2xl" />
                          <Skeleton className="h-16 w-full rounded-2xl" />
                        </div>
                      );
                    }
                    if (visibleStations.length === 0) {
                      return (
                        <Card size="sm" className="rounded-2xl border border-border/80 bg-card py-6 text-center shadow-2xs ring-0">
                          <CardContent className="px-4 text-xs text-muted-foreground">
                            Tidak ada stasiun yang cocok dengan “
                            <span className="font-bold text-foreground">{stationQuery}</span>”.
                          </CardContent>
                        </Card>
                      );
                    }
                    return (
                      <>
                        <Card
                          size="sm"
                          className="gap-0 overflow-hidden rounded-2xl border border-border/80 bg-card py-0 shadow-2xs ring-0"
                        >
                          <CardHeader className="flex flex-row items-center justify-between gap-2 bg-muted/40 px-4 py-3">
                            <CardTitle className="text-sm font-extrabold text-foreground">
                              {stationQuery ? "Hasil pencarian" : "Daftar stasiun"}
                            </CardTitle>
                            <Badge
                              variant="secondary"
                              className="h-5 px-2 text-2xs font-semibold tabular-nums text-muted-foreground"
                            >
                              {filteredStations.length} stasiun
                            </Badge>
                          </CardHeader>

                          <Separator />

                          <CardContent className="space-y-0.5 px-2 py-1.5">
                            {visibleStations.map((s) => {
                              const sm = MODE_META[s.mode] || MODE_META.tj;
                              const codes = getStationCodes(s);
                              const primaryCode =
                                (mode !== "all" && codes.find((c) => c.mode === mode)) || codes[0];
                              const extraCodes = primaryCode
                                ? codes.filter((c) => c.lineId !== primaryCode.lineId)
                                : [];
                              const krlLineIds = (s.lines || [])
                                .filter((id) => KRL_LINE_META[id])
                                .sort((a, b) => KRL_LINE_META[a].order - KRL_LINE_META[b].order);
                              const lrtLineIds = (s.lines || [])
                                .filter((id) => LRT_LINE_META[id])
                                .sort((a, b) => LRT_LINE_META[a].order - LRT_LINE_META[b].order);
                              const bsdLineIds = (s.lines || [])
                                .filter((id) => BSD_LINE_META[id])
                                .sort((a, b) => BSD_LINE_META[a].order - BSD_LINE_META[b].order);
                              const modes = Array.from(new Set([s.mode, ...(s.modes || [])]));
                              const lineCount = (s.lines || []).length;
                              const primaryVis =
                                primaryCode?.visual ||
                                (krlLineIds.length === 1
                                  ? getLineVisual(krlLineIds[0], "krl")
                                  : bsdLineIds.length > 0
                                    ? getLineVisual(bsdLineIds[0], "bsd")
                                    : { bgClass: sm.bgClass });
                              const subtitleText =
                                krlLineIds.length > 0
                                  ? krlLineIds
                                    .map((id) => KRL_LINE_META[id].name.replace("Commuter Line ", ""))
                                    .join(" · ")
                                  : lrtLineIds.length > 0
                                    ? `${LRT_LINE_META[lrtLineIds[0]].operator} · ${lrtLineIds
                                      .map((id) =>
                                        LRT_LINE_META[id].name
                                          .replace("LRT Jabodebek ", "")
                                          .replace("LRT Jakarta ", "")
                                      )
                                      .join(", ")}`
                                    : bsdLineIds.length > 0
                                      ? `BSD Link · ${bsdLineIds
                                        .map((id) => BSD_LINE_META[id].code)
                                        .join(", ")}`
                                      : `${modes
                                        .map((m) => MODE_META[m]?.short || m)
                                        .join(" · ")}${lineCount > 0 ? ` · ${lineCount} jalur` : ""}`;
                              const isOperational = isStationOperational(s);
                              return (
                                <button
                                  key={s.id}
                                  type="button"
                                  onClick={() => handleSelectStation(s.id)}
                                  className="group flex min-h-15 w-full cursor-pointer touch-manipulation items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition-colors hover:bg-muted/60 active:bg-muted"
                                >
                                  <StationRingCluster
                                    station={s}
                                    codes={codes}
                                    size="md"
                                    preferredMode={mode}
                                    muted={!isOperational}
                                  />
                                  <span className="min-w-0 flex-1">
                                    <span className="flex items-center gap-1.5">
                                      <span
                                        className={`truncate text-sm font-bold ${isOperational ? "text-foreground" : "text-muted-foreground"
                                          }`}
                                      >
                                        {s.name}
                                      </span>
                                      {!isOperational && (
                                        <Badge
                                          variant="secondary"
                                          className="h-5 shrink-0 px-1.5 text-2xs font-semibold text-muted-foreground"
                                        >
                                          Belum beroperasi
                                        </Badge>
                                      )}
                                    </span>
                                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                                      {codes.length > 0 && (
                                        <StationExtraCodePills
                                          codes={codes}
                                          maxVisible={4}
                                          className="shrink-0"
                                        />
                                      )}
                                      <span className="min-w-0 truncate">{subtitleText}</span>
                                    </span>
                                  </span>
                                  <ChevronRight
                                    className="size-4 shrink-0 text-muted-foreground/75 transition-transform group-hover:translate-x-0.5"
                                    aria-hidden="true"
                                  />
                                </button>
                              );
                            })}
                          </CardContent>

                          {filteredStations.length > visibleStations.length && (
                            <div className="border-t border-border/70 p-2.5">
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setStationLimit((n) => n + 40)}
                                className="h-10 w-full cursor-pointer rounded-2xl text-xs font-bold text-primary"
                              >
                                Tampilkan lebih banyak ({filteredStations.length - visibleStations.length}{" "}
                                tersisa)
                              </Button>
                            </div>
                          )}
                        </Card>
                        {isStationLazyLoading && (
                          <p role="status" aria-live="polite" className="px-1 text-xs font-medium text-muted-foreground">
                            Memuat hasil Non-BRT &amp; Mikrotrans…
                          </p>
                        )}
                      </>
                    );
                  })()}
                </TabsContent>
              </>
            )}
          </div>
        </Tabs>

        {/* Footer Desktop */}
        <footer className="hidden shrink-0 border-t border-border/70 bg-card px-4 py-2.5 text-2xs leading-relaxed text-muted-foreground md:block">
          <p className="break-words">
            Jadwal dihitung dari data rencana · Peta{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener"
              className="underline decoration-border underline-offset-2 hover:text-foreground"
            >
              © OpenStreetMap
            </a>{" "}
            ·{" "}
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="cursor-pointer font-semibold text-foreground underline decoration-border underline-offset-2 hover:text-primary"
            >
              Tentang
            </button>
          </p>
        </footer>
      </aside>

      {/* ══════════ AREA PETA FULL-BLEED ══════════ */}
      <main className="relative min-h-0 min-w-0 flex-1">
        <div
          id="map"
          ref={mapContainerRef}
          role="application"
          aria-label="Peta transportasi umum Jakarta"
          onPointerDown={handleMapUserInteract}
          onTouchStart={handleMapUserInteract}
          className="isolate z-0 size-full"
        />

        {/* Pill "Pusatkan kembali" khusus desktop saat live tracking aktif dan user menggeser peta */}
        {activeTrackingSession && !activeTrackingSession.isFollowingMap && (
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() =>
              recenterTrackingMap({
                refreshGps: !activeTrackingSession.isSimulation,
                showSpinner: !activeTrackingSession.isSimulation,
              })
            }
            className="hidden h-9 cursor-pointer touch-manipulation items-center gap-1.5 rounded-full px-3.5 text-xs font-bold shadow-lg animate-in fade-in-0 zoom-in-95 slide-in-from-top-1 duration-200 ease-out motion-reduce:animate-none md:absolute md:top-3 md:left-1/2 md:z-20 md:inline-flex md:-translate-x-1/2"
          >
            <Crosshair className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Pusatkan kembali</span>
          </Button>
        )}

        {/* Bar Pencarian / Kartu Origin-Destination & Filter Moda Mengambang Khusus Mobile (saat peta tampil penuh) */}
        <div
          aria-hidden={sheetOpen}
          inert={sheetOpen}
          className={`pointer-events-none absolute inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-20 space-y-2 transition-[transform,opacity] duration-200 motion-reduce:transition-none md:hidden ${sheetOpen ? "-translate-y-4 opacity-0" : "translate-y-0 opacity-100"
            }`}
        >
          {(() => {
            const isActiveTrip = Boolean(activeTrackingSession && trackingProgress);
            const isRoutePreview = Boolean(
              !activeTrackingSession &&
              originId &&
              destId &&
              !quickOnboard.open &&
              !nearbyRadar.open
            );
            const showTopTripCard = isActiveTrip || isRoutePreview;

            if (!showTopTripCard) {
              return (
                <div
                  className={`flex items-center gap-1.5 rounded-2xl border border-border/80 bg-card/95 p-1 shadow-lg backdrop-blur-md ${sheetOpen ? "pointer-events-none" : "pointer-events-auto"
                    }`}
                >
                  <button
                    type="button"
                    tabIndex={sheetOpen ? -1 : 0}
                    onClick={openMobileQuickSearch}
                    className="flex min-h-9 min-w-0 flex-1 cursor-pointer touch-manipulation items-center gap-2 rounded-xl px-1 text-left transition-colors active:bg-muted/70"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-2xs">
                      <ModeIcon mode="all" className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">
                      {mobileSearchLabel}
                    </span>
                    <Search className="mr-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>

                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    tabIndex={sheetOpen ? -1 : 0}
                    aria-label="Ganti tema terang/gelap"
                    onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
                    className="size-9 shrink-0 cursor-pointer rounded-xl"
                  >
                    {theme === "dark" ? (
                      <Sun className="size-4" aria-hidden="true" />
                    ) : (
                      <Moon className="size-4" aria-hidden="true" />
                    )}
                  </Button>
                </div>
              );
            }

            const destName = isActiveTrip
              ? trackingProgress.destinationStationName ||
              activeTrackingSession.route.to?.name ||
              "Tujuan"
              : stationById[destId]?.name || "Tujuan";
            const isArrived = isActiveTrip && Boolean(trackingProgress.isArrived);
            const activeWalkTransfer = isActiveTrip
              ? (() => {
                const handoff = trackingProgress.transitHandoff;
                if (handoff?.phase !== "at_station") return null;
                const tr = activeTrackingSession.transfers?.[handoff.transferIndex];
                if (!tr || !tr.alightStation || !tr.boardStation) return null;
                if (tr.alightStation.id === tr.boardStation.id) return null;
                const passedIdx = trackingProgress.passedStopIndex ?? 0;
                if (passedIdx < tr.alightStopIndex || passedIdx > tr.stopIndex) return null;
                const walkLeg = (activeTrackingSession.route?.legs || []).find(
                  (l, idx) => l.type === "walk" && idx > tr.fromLegIndex && idx < tr.toLegIndex
                );
                return {
                  hubName: shortTransitHubName(tr.boardStation.name),
                  walkMinutes: walkLeg?.minutes || 3,
                };
              })()
              : null;
            const isTransferWalkPhase =
              isActiveTrip &&
              !isArrived &&
              ((simState.active && simState.guidance?.kind === "walk") ||
                (Boolean(trackingProgress.isTransferWalkReady) &&
                  (Boolean(activeWalkTransfer) ||
                    Boolean(
                      hubTransitMeta?.isBusToRail &&
                      hubTransitMeta?.isAtHub &&
                      hubTransitMeta?.hasArrivedAtAlightStop
                    ))));
            const walkHubName =
              activeWalkTransfer?.hubName ||
              shortTransitHubName(
                hubTransitStation?.name || simState.guidance?.title || ""
              );
            const walkMins =
              activeWalkTransfer?.walkMinutes || hubTransitMeta?.walkMinutes || 3;
            const stopStatus =
              isActiveTrip && !isArrived && !isTransferWalkPhase
                ? getTrackingStopStatus(activeTrackingSession, trackingProgress, simState)
                : { isStoppedAtStation: false, stationName: null };
            const isStoppedAtStation = stopStatus.isStoppedAtStation;
            const topRowLabel = isActiveTrip
              ? isArrived
                ? "Status"
                : isTransferWalkPhase
                  ? "Transit"
                  : isStoppedAtStation
                    ? "Berhenti di"
                    : "Berikutnya"
              : "Asal";
            const topRowText = isActiveTrip
              ? isArrived
                ? `Tiba di ${destName}`
                : isTransferWalkPhase
                  ? `Jalan kaki ke ${walkHubName || "hub"} · ~${walkMins} mnt`
                  : isStoppedAtStation
                    ? stopStatus.stationName
                    : trackingProgress.nextStop?.stationName ||
                    trackingProgress.currentStop?.stationName ||
                    activeTrackingSession.route.from?.name ||
                    "Asal"
              : stationById[originId]?.name || "Asal";

            const handleTopCardEdit = () => {
              if (isActiveTrip && !isArrived && !activeTrackingSession.isSimulation) {
                setTrainSwitchOpen(true);
                return;
              }
              setSelectedStationId(null);
              setSelectedLineId(null);
              setTab("rute");
              setSheetOpen(true);
            };

            return (
              <div
                role="region"
                aria-label={isActiveTrip ? "Ringkasan perjalanan aktif" : "Ringkasan rute"}
                className={`flex items-center gap-3 rounded-2xl border border-border/80 bg-card/95 px-3.5 py-1.5 shadow-lg backdrop-blur-md ${sheetOpen ? "pointer-events-none" : "pointer-events-auto"
                  }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-2.5 py-1">
                    {isActiveTrip && isArrived ? (
                      <CheckCircle2
                        className="size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                    ) : isStoppedAtStation ? (
                      <span
                        aria-hidden="true"
                        className="relative flex size-4 shrink-0 items-center justify-center"
                      >
                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/40 motion-reduce:animate-none" />
                        <span className="relative inline-flex size-3 rounded-full border-2 border-card bg-primary" />
                      </span>
                    ) : (
                      <svg
                        viewBox="0 0 16 16"
                        className="size-4 shrink-0"
                        fill="none"
                        aria-hidden="true"
                      >
                        <circle cx="8" cy="8" r="6.5" className="fill-card stroke-primary" strokeWidth="2" />
                        <circle cx="8" cy="8" r="3" className="fill-primary" />
                      </svg>
                    )}
                    <div className="min-w-0 flex-1">
                      <span
                        className={`block text-3xs leading-none ${isStoppedAtStation
                            ? "font-bold text-primary"
                            : "font-semibold text-muted-foreground"
                          }`}
                      >
                        {topRowLabel}
                      </span>
                      <p
                        className={`mt-0.5 truncate text-sm leading-snug ${isStoppedAtStation
                            ? "font-extrabold text-primary"
                            : "font-bold text-foreground"
                          }`}
                      >
                        {topRowText}
                      </p>
                    </div>
                  </div>

                  <div className="ml-6.5 border-t border-border/60" aria-hidden="true" />

                  <div className="flex min-w-0 items-center gap-2.5 py-1">
                    <svg
                      viewBox="0 0 16 16"
                      className="size-4 shrink-0"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle cx="8" cy="8" r="7.5" className="fill-destructive" />
                      <circle cx="8" cy="8" r="3" className="fill-card" />
                    </svg>
                    <div className="min-w-0 flex-1">
                      <span className="block text-3xs font-semibold leading-none text-muted-foreground">
                        Tujuan
                      </span>
                      <p className="mt-0.5 truncate text-sm font-semibold leading-snug text-muted-foreground">
                        {destName}
                      </p>
                    </div>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  tabIndex={sheetOpen ? -1 : 0}
                  onClick={handleTopCardEdit}
                  className="min-h-10 shrink-0 cursor-pointer touch-manipulation gap-1.5 rounded-full border-border/80 bg-background/80 px-3 text-xs font-bold text-primary hover:bg-muted"
                >
                  <Pencil className="size-3.5 shrink-0" aria-hidden="true" />
                  Edit
                </Button>
              </div>
            );
          })()}

          {isOffline && (
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className={`inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/95 px-3 py-1 text-xs font-semibold text-muted-foreground shadow-sm backdrop-blur-md ${sheetOpen ? "pointer-events-none" : "pointer-events-auto"}`}
            >
              <WifiOff className="size-3.5 shrink-0 text-foreground" aria-hidden="true" />
              <span>Offline · Jadwal tetap tersedia</span>
            </div>
          )}

          {!activeTrackingSession && !(originId && destId && !quickOnboard.open && !nearbyRadar.open) && (
            <div className={sheetOpen ? "pointer-events-none" : "pointer-events-auto"}>
              <ModeFilterPills mode={mode} onChange={handleModeChange} elevated />
            </div>
          )}

          {/* Banner Panduan Simulasi Turn-by-Turn di bawah Search Bar (khusus mobile saat peta tampil penuh) */}
          {activeTrackingSession?.isSimulation && simState.active && simState.guidance && (
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className={`rounded-2xl border border-primary/30 bg-card/95 p-3 shadow-lg backdrop-blur-md ${sheetOpen ? "pointer-events-none" : "pointer-events-auto"
                }`}
            >
              <div className="flex items-start gap-2.5">
                {simState.guidance.line ? (
                  <ModeRingBadge
                    mode={simState.guidance.line.mode}
                    line={simState.guidance.line}
                    size="xs"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary"
                  >
                    {simState.guidance.kind === "arrive" ? (
                      <CheckCircle2 className="size-3.5" />
                    ) : (
                      <Footprints className="size-3.5" />
                    )}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-3xs font-bold tracking-wide text-primary uppercase">
                      {simState.guidance.badge}
                    </span>
                    {simState.dwelling && (
                      <span className="rounded-full bg-primary/12 px-1.5 py-0.5 text-3xs font-semibold text-primary">
                        Jeda baca
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-extrabold leading-snug text-foreground">
                    {simState.guidance.title}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-2xs leading-snug text-muted-foreground">
                    {simState.guidance.kind === "ride"
                      ? simState.guidance.tips?.[0] || simState.guidance.instruction
                      : simState.guidance.instruction}
                  </p>
                </div>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div
                  className="h-full w-full origin-left rounded-full bg-primary transition-transform duration-150 motion-reduce:transition-none"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, simState.progress || 0))})` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* HUD Live GPS Tracking di Peta (di desktop hanya tampil bila sidebar tidak sedang menampilkan kartu GPS di tab Rute) */}
        {hudRendered &&
          hudSnap && (() => {
            const hudSession = hudSnap.session;
            const hudProg = hudSnap.progress;
            const hudSim = hudSnap.sim;
            const hudDestName =
              hudProg.destinationStationName ||
              hudSession.route.to?.name ||
              "Tujuan";
            const hudHandoff = hudProg.transitHandoff;
            const hudPreview = hudProg.upcomingTransitPreview;
            const hudTransitConfirmed =
              hudHandoff?.phase === "confirmed" || hudHandoff?.phase === "auto_confirmed";
            const hudTransferIdx =
              hudHandoff?.phase === "approaching" || hudHandoff?.phase === "at_station"
                ? hudHandoff.transferIndex
                : hudPreview?.kind === "transfer"
                  ? hudPreview.transferIndex
                  : null;
            const hudTransitName =
              hudHandoff?.transitStationName ||
              hudPreview?.transitStationName ||
              hubTransitStation?.name ||
              null;

            const isLowGps = hudProg.signalStatus === "low";
            const isStalled = Boolean(hudProg.isStalled);
            const isStaleGps =
              !isLowGps &&
              Number.isFinite(hudProg.updatedAt) &&
              Date.now() - hudProg.updatedAt > 90_000;
            const routeCode = formatTrackingRouteCode(hudSession, hudProg);
            const stopUnitLabel = getTrackingStopUnit(hudSession, hudProg);
            const hudTerminus = getTrackingActiveTerminus(hudSession, hudProg);
            const scheduleIdentity = routeCode
              ? `${routeCode} · ${hudSession.departureTime}`
              : hudSession.departureTime;

            if (hudSession.isSimulation && hudSim.active) {
              const simStopStatus = getTrackingStopStatus(
                hudSession,
                hudProg,
                hudSim
              );
              const nextName =
                hudProg.nextStop?.stationName ||
                hudProg.currentStop?.stationName ||
                hudDestName;
              const remCount = Number.isFinite(hudProg.remainingStops)
                ? hudProg.remainingStops
                : null;
              const cycleSpeed = () => {
                const order = [1, 2, 0.5];
                const nextSpd = order[(order.indexOf(hudSim.speed) + 1) % order.length];
                handleChangeSimSpeed(nextSpd);
              };
              return (
                <div
                  data-state={hudVisible ? "open" : "closed"}
                  inert={!hudVisible}
                  className={`pointer-events-none absolute right-16 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] left-3 flex max-w-sm flex-col items-start gap-2 md:top-3 md:right-auto md:bottom-auto md:left-3 ${OVERLAY_MOTION_CLS} ${hudVisible ? "z-20" : "z-10"}`}
                >
                  {!hudSession.isFollowingMap && (
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      onClick={() => recenterTrackingMap({ refreshGps: false })}
                      className="pointer-events-auto h-11 cursor-pointer touch-manipulation gap-1.5 rounded-full px-3.5 text-xs font-bold shadow-lg animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-1 duration-200 ease-out motion-reduce:animate-none md:hidden"
                    >
                      <Crosshair className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>Pusatkan kembali</span>
                    </Button>
                  )}
                  <div
                    role="region"
                    aria-label="Kontrol simulasi perjalanan"
                    className={`max-h-[min(56dvh,420px)] w-full space-y-2 overflow-y-auto overscroll-contain rounded-2xl border border-border/80 bg-card/95 px-3 py-2.5 shadow-lg backdrop-blur-md ${hudVisible ? "pointer-events-auto" : "pointer-events-none"}`}
                  >
                    <div>
                      <button
                        type="button"
                        aria-expanded={showHudDetails}
                        aria-label="Tampilkan detail progres simulasi"
                        onClick={() => setShowHudDetails((v) => !v)}
                        className="-mx-1 flex w-[calc(100%+0.5rem)] cursor-pointer touch-manipulation items-baseline justify-between gap-2 rounded-xl px-1 py-0.5 text-left transition-colors hover:bg-muted/60 active:bg-muted"
                      >
                        <span className="flex min-w-0 items-center gap-1.5 text-xs font-extrabold text-foreground">
                          {hudSim.progress >= 0.999 ? (
                            <span className="truncate">Tiba · {hudDestName}</span>
                          ) : simStopStatus.isStoppedAtStation ? (
                            <>
                              <span
                                aria-hidden="true"
                                className="size-2 shrink-0 rounded-full bg-primary animate-pulse motion-reduce:animate-none"
                              />
                              <span className="truncate text-primary">
                                Berhenti di {simStopStatus.stationName}
                              </span>
                            </>
                          ) : (
                            <>
                              <CornerDownRight
                                className="size-3 shrink-0 text-muted-foreground"
                                aria-label="Berikutnya"
                              />
                              <span className="truncate">{nextName}</span>
                            </>
                          )}
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-2xs font-semibold tabular-nums text-muted-foreground">
                          <span>
                            {remCount !== null && remCount > 0 ? `${remCount} ${stopUnitLabel} · ` : ""}
                            {hudProg.etaTime ? `~${hudProg.etaTime}` : hudSession.arriveTime}
                          </span>
                          <ChevronDown
                            className={`size-3.5 shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none ${showHudDetails ? "rotate-180" : ""}`}
                            aria-hidden="true"
                          />
                        </span>
                      </button>

                      <div
                        aria-hidden={!showHudDetails}
                        inert={!showHudDetails}
                        className={`grid transition-[grid-template-rows,opacity] motion-reduce:transition-none ${showHudDetails ? "grid-rows-[1fr] opacity-100 duration-200 ease-out" : "grid-rows-[0fr] opacity-0 duration-150 ease-in"}`}
                      >
                        <div className="min-h-0 overflow-hidden">
                          <div className="mt-2 space-y-1.5 rounded-xl bg-muted/50 px-2.5 py-2 text-2xs text-muted-foreground">
                            {scheduleIdentity && (
                              <p className="truncate font-semibold tabular-nums text-foreground">
                                {scheduleIdentity}
                              </p>
                            )}
                            <MiniPidsRouteStrip
                              session={hudSession}
                              progress={hudProg}
                              stationById={stationById}
                              isStoppedAtStation={simStopStatus.isStoppedAtStation}
                              compact
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="default"
                          size="icon"
                          aria-label={
                            hudSim.playing
                              ? "Jeda simulasi"
                              : hudSim.progress >= 0.999
                                ? "Putar ulang simulasi"
                                : "Lanjutkan simulasi"
                          }
                          onClick={handleToggleSimPlay}
                          className="size-10 cursor-pointer touch-manipulation rounded-full md:size-8"
                        >
                          {hudSim.playing ? (
                            <Pause className="size-3.5" aria-hidden="true" />
                          ) : (
                            <Play className="size-3.5" aria-hidden="true" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          disabled={hudSim.progress >= 0.999}
                          onClick={handleSkipSimStop}
                          aria-label="Lompat ke stasiun berikutnya"
                          className="size-10 cursor-pointer touch-manipulation rounded-full md:size-8"
                        >
                          <SkipForward className="size-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={cycleSpeed}
                          aria-label={`Kecepatan simulasi ${hudSim.speed} kali, ketuk untuk ubah`}
                          className="h-10 min-w-11 cursor-pointer touch-manipulation rounded-full px-2.5 text-xs font-bold tabular-nums md:h-8"
                        >
                          {hudSim.speed}×
                        </Button>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="xs"
                        onClick={handleStopTracking}
                        className="h-10 shrink-0 cursor-pointer touch-manipulation rounded-full px-3.5 text-xs font-bold md:h-8"
                      >
                        Selesai
                      </Button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                data-state={hudVisible ? "open" : "closed"}
                inert={!hudVisible}
                className={`pointer-events-none absolute right-16 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] left-3 flex max-w-sm flex-col items-start gap-2 md:top-3 md:right-auto md:bottom-auto md:left-3 ${OVERLAY_MOTION_CLS} ${hudVisible ? "z-20" : "z-10"}`}
              >
                {!hudSession.isFollowingMap && (
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    onClick={() => recenterTrackingMap({ refreshGps: true, showSpinner: true })}
                    className="pointer-events-auto h-11 cursor-pointer touch-manipulation gap-1.5 rounded-full px-3.5 text-xs font-bold shadow-lg animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-1 duration-200 ease-out motion-reduce:animate-none md:hidden"
                  >
                    <Crosshair className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>Pusatkan kembali</span>
                  </Button>
                )}
                <div
                  role="region"
                  aria-label="Status live GPS tracking"
                  className={`max-h-[min(56dvh,420px)] w-full overflow-y-auto overscroll-contain rounded-3xl border border-border/80 bg-card/95 p-3 shadow-lg backdrop-blur-md ${hudVisible ? "pointer-events-auto" : "pointer-events-none"}`}
                >
                  {/* Baris 1: Status Live / Tertahan + Arah terminus (ketuk untuk detail teknis & nomor KA) */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      aria-expanded={showHudDetails}
                      aria-label={
                        isStalled
                          ? `Status Tertahan, arah ${hudTerminus}. Ketuk untuk detail.`
                          : isLowGps
                            ? `Status Live, sinyal GPS lemah, arah ${hudTerminus}. Ketuk untuk detail.`
                            : `Status Live, GPS akurat, arah ${hudTerminus}. Ketuk untuk detail.`
                      }
                      onClick={() => setShowHudDetails((v) => !v)}
                      className="-ml-1.5 flex min-h-10 min-w-0 flex-1 cursor-pointer touch-manipulation items-center gap-1.5 rounded-xl px-1.5 py-1 text-left text-2xs font-semibold text-muted-foreground transition-colors hover:bg-muted/60 active:bg-muted md:min-h-8"
                    >
                      <span
                        className={`size-2 shrink-0 rounded-full ${isLowGps || isStalled
                          ? "bg-status-warn"
                          : "bg-status-live animate-pulse motion-reduce:animate-none"
                          }`}
                        aria-hidden="true"
                      />
                      <span
                        className={`shrink-0 font-bold ${isStalled ? "text-status-warn" : "text-foreground"}`}
                      >
                        {isStalled ? "Tertahan" : "Live"}
                      </span>
                      <span className="min-w-0 truncate">· Arah {hudTerminus}</span>
                      <ChevronDown
                        className={`size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out motion-reduce:transition-none ${showHudDetails ? "rotate-180" : ""}`}
                        aria-hidden="true"
                      />
                    </button>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {!hudProg.isArrived && (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          aria-label="Ubah tujuan atau arah"
                          title="Ubah tujuan atau arah"
                          onClick={() => setTrainSwitchOpen(true)}
                          className="hidden shrink-0 cursor-pointer touch-manipulation rounded-full px-2.5 text-2xs font-semibold md:inline-flex md:h-7"
                        >
                          <ArrowLeftRight className="size-3" aria-hidden="true" />
                          <span>Ubah</span>
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="secondary"
                        size="xs"
                        onClick={handleStopTracking}
                        className="min-h-10 shrink-0 cursor-pointer touch-manipulation rounded-full px-3 text-2xs font-semibold md:h-7 md:min-h-0 md:px-2.5"
                      >
                        Selesai
                      </Button>
                    </div>
                  </div>

                  {isStalled && hudProg.stallStatusLabel ? (
                    <p className="mt-1 text-2xs font-semibold tabular-nums text-status-warn">
                      {hudProg.stallStatusLabel} · ETA diperbarui otomatis
                    </p>
                  ) : hudProg.delayStatusLabel ? (
                    <p
                      className={`mt-1 text-2xs font-semibold tabular-nums ${hudProg.delayOffsetMinutes > 0
                        ? "text-status-warn"
                        : "text-status-live"
                        }`}
                    >
                      {hudProg.delayStatusLabel}
                    </p>
                  ) : hudSession.trainAdjustment?.summaryText ? (
                    <p className="mt-1 truncate text-2xs font-semibold text-primary">
                      {hudSession.trainAdjustment.summaryText}
                    </p>
                  ) : null}

                  {hudProg.shortTurnWarning && (
                    <p className="mt-1 text-2xs font-semibold leading-snug text-status-warn">
                      {hudProg.shortTurnWarning}
                    </p>
                  )}

                  <div
                    aria-hidden={!showHudDetails}
                    inert={!showHudDetails}
                    className={`grid transition-[grid-template-rows,opacity] motion-reduce:transition-none ${showHudDetails ? "grid-rows-[1fr] opacity-100 duration-200 ease-out" : "grid-rows-[0fr] opacity-0 duration-150 ease-in"}`}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="mt-2 space-y-2 rounded-2xl bg-muted/50 px-3 py-2 text-2xs text-muted-foreground">
                        <div className="space-y-1">
                          <p className="flex min-w-0 items-center gap-1.5 font-medium tabular-nums text-foreground">
                            <span
                              className={`size-1.5 shrink-0 rounded-full ${isLowGps || isStaleGps || isStalled ? "bg-status-warn" : "bg-status-live"
                                }`}
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {isLowGps
                                ? "Sinyal GPS lemah · progres dipertahankan"
                                : isStaleGps
                                  ? "Sinyal GPS tertunda · menunggu pembaruan"
                                  : isStalled
                                    ? `${hudProg.stallStatusLabel || "Tertahan"} · di luar ${stopUnitLabel}`
                                    : `GPS akurat${hudProg.speedLabel
                                      ? ` · ${hudProg.speedLabel}`
                                      : ""
                                    }`}
                            </span>
                          </p>
                          {scheduleIdentity && (
                            <p className="truncate font-semibold tabular-nums text-foreground">
                              {scheduleIdentity}
                            </p>
                          )}
                          <p className="truncate tabular-nums">
                            {hudSession.route.from?.name}{" "}
                            {hudSession.departureTime} → {hudDestName}{" "}
                            {hudSession.arriveTime}
                          </p>
                        </div>
                        <MiniPidsRouteStrip
                          session={hudSession}
                          progress={hudProg}
                          stationById={stationById}
                          isStoppedAtStation={
                            getTrackingStopStatus(hudSession, hudProg, hudSim)
                              .isStoppedAtStation
                          }
                          compact
                        />
                      </div>
                    </div>
                  </div>

                  {/* Baris 2: Pemberhentian berikutnya + ringkasan ETA */}
                  <div className="mt-2">
                    {hudProg.isArrived ? (
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="min-w-0 truncate text-sm font-extrabold text-foreground">
                          Tiba di {hudDestName}
                        </p>
                        <span className="shrink-0 text-xs font-bold tabular-nums text-primary">
                          {hudProg.etaTime}
                        </span>
                      </div>
                    ) : (() => {
                      const hudNextStopName =
                        hudProg.nextStop?.stationName ||
                        hudProg.currentStop?.stationName ||
                        null;
                      return (
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 tabular-nums">
                          <span className="flex min-w-0 items-baseline gap-1 text-xs font-extrabold text-primary">
                            {hudNextStopName && (
                              <span className="truncate text-foreground">{hudNextStopName}</span>
                            )}
                            <span className="shrink-0">
                              {hudNextStopName ? "· " : ""}Tiba ~
                              {hudProg.nextStopEtaTime || hudProg.etaTime}
                            </span>
                            {Number.isFinite(hudProg.nextStopRemainingMinutes) && (
                              <span className="shrink-0 text-2xs font-semibold text-muted-foreground">
                                · {hudProg.nextStopRemainingMinutes} mnt
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 text-2xs font-semibold text-muted-foreground">
                            {hudProg.remainingStops} {stopUnitLabel} ·{" "}
                            <span className="text-foreground">Tiba ~{hudProg.etaTime}</span>
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Pilihan kereta lanjutan terdekat (multi-leg) dalam 1 daftar terpadu tanpa kotak bertumpuk */}
                  {!hudProg.isArrived &&
                    !hudTransitConfirmed &&
                    hudTransferIdx !== null &&
                    transitHandoffDepartures.length > 0 && (
                      <div className="mt-2.5 border-t border-border/60 pt-2">
                        <span className="mb-1.5 flex min-w-0 items-center gap-1 text-2xs font-semibold leading-snug text-muted-foreground tabular-nums">
                          <Repeat className="size-3 shrink-0 text-primary" aria-label="Lanjutan" />
                          <span className="truncate">
                            {shortTransitHubName(hudTransitName)}
                            {hudHandoff?.phase !== "at_station" && hudPreview?.arrivalTime
                              ? ` · ~${hudPreview.arrivalTime}`
                              : ""}
                          </span>
                        </span>
                        <div className="divide-y divide-border/50 overflow-hidden rounded-xl border border-border/60 bg-muted/35">
                          {transitHandoffDepartures.slice(0, 2).map((dep) => {
                            const depLine =
                              hudSession.transfers?.[hudTransferIdx]?.nextLeg?.line || null;
                            return (
                              <button
                                key={dep.id}
                                type="button"
                                onClick={() => handleConfirmTransitHandoff(hudTransferIdx, dep)}
                                className="flex min-h-10 w-full cursor-pointer touch-manipulation items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-muted/80 active:bg-muted md:min-h-9"
                              >
                                <span className="flex min-w-0 items-center gap-1.5">
                                  {depLine && (
                                    <ModeRingBadge
                                      mode={depLine.mode || "krl"}
                                      line={depLine}
                                      size="xs"
                                    />
                                  )}
                                  <span className="truncate font-semibold text-foreground">
                                    {dep.dest || hudPreview?.dest || "Lanjutan"}
                                  </span>
                                  {dep.trainId && (
                                    <span className="shrink-0 text-2xs font-medium tabular-nums text-muted-foreground">
                                      KA {dep.trainId}
                                    </span>
                                  )}
                                </span>
                                <span className="shrink-0 font-bold tabular-nums text-primary">
                                  {dep.departTime}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {/* Status konfirmasi leg lanjutan */}
                  {!hudProg.isArrived && hudTransitConfirmed && hudHandoff?.statusText && (
                    <p className="mt-2 border-t border-border/60 pt-2 text-2xs font-semibold text-primary">
                      {hudHandoff.statusText}
                    </p>
                  )}

                  {/* Pilihan kereta lanjutan terdekat di hub (Quick Onboard) 1 kartu swipe horizontal per moda/line */}
                  {!hudProg.isArrived && !hudHandoff && hubTransitStation && (() => {
                    const busToRailArrTime = hubTransitMeta?.arrivalTime || hudPreview?.arrivalTime || "";
                    const busToRailWalkMin = hubTransitMeta?.isBusToRail
                      ? hubTransitMeta.walkMinutes || 3
                      : null;
                    const resolvedArrivalTime = hubTransitMeta?.isBusToRail
                      ? !hubTransitMeta.isAtHub && busToRailArrTime
                        ? busToRailArrTime
                        : null
                      : !hudProg.quickHubTransit
                        ? hudPreview?.arrivalTime || null
                        : null;
                    return (
                      <HubTransitSwipeCard
                        station={hubTransitStation}
                        arrivalTime={resolvedArrivalTime}
                        walkMinutes={busToRailWalkMin}
                        showCatchStatus={Boolean(hubTransitMeta?.isBusToRail)}
                        groups={hubTransitGroups}
                        onSelectOption={handlePreviewHubTransitOption}
                        onOpenMore={handleOpenHubTransit}
                        compact
                      />
                    );
                  })()}
                </div>
              </div>
            );
          })()}

        {/* Kartu Bawah Sudah di Kereta (terpisah dari Rute, gaya swipeable konsisten dengan Stasiun Terdekat) */}
        {quickOnboardRendered && (
          <div
            data-state={quickOnboardVisible ? "open" : "closed"}
            inert={!quickOnboardVisible}
            className={`absolute right-16 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] left-3 max-w-sm md:top-3 md:right-auto md:bottom-auto md:left-3 md:w-96 ${OVERLAY_MOTION_CLS} ${quickOnboardVisible ? "z-20" : "pointer-events-none z-10"}`}
          >
            <QuickOnboardCard
              quickOnboard={quickOnboard}
              searchIndex={searchIndex}
              onClose={() => setQuickOnboard((prev) => ({ ...prev, open: false }))}
              onSelectStation={handleSelectQuickOnboardStation}
              onConfirm={handleConfirmQuickOnboard}
            />
          </div>
        )}

        {/* Kartu Bawah Transportasi Terdekat (Pre-Boarding, dipicu tombol lokasi ⊕ saat tidak sedang live tracking) */}
        {nearbyRadarRendered && (
          <div
            data-state={nearbyRadarVisible ? "open" : "closed"}
            inert={!nearbyRadarVisible}
            className={`absolute right-16 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] left-3 max-w-sm md:top-3 md:right-auto md:bottom-auto md:left-3 ${OVERLAY_MOTION_CLS} ${nearbyRadarVisible ? "z-20" : "pointer-events-none z-10"}`}
          >
            <NearbyRadarCard
              radar={nearbyRadar}
              floating
              onClose={() => setNearbyRadar((prev) => ({ ...prev, open: false }))}
              onRefresh={() =>
                fetchNearbyRadar({
                  preferredStationId: nearbyRadar.active?.station?.id || null,
                })
              }
              onShowAllModes={() => handleModeChange("all")}
              onSelectLine={(id) => {
                setNearbyRadar((prev) => ({ ...prev, open: false }));
                handleSelectLine(id, { keepOpen: true });
              }}
              onSelectStationOption={handleSelectNearbyRadarStation}
              onStartDepartureTracking={handleStartNearbyDepartureTracking}
              onSetOrigin={(id) => {
                setNearbyRadar((prev) => ({ ...prev, open: false }));
                handleSetOrigin(id);
              }}
              onOpenStationDetail={(id) => {
                setNearbyRadar((prev) => ({ ...prev, open: false }));
                handleSelectStation(id);
              }}
            />
          </div>
        )}

        {/* Banner Ringkasan Auto-Stop saat Tiba di Tujuan pada Peta (disembunyikan saat QuickOnboard/NearbyRadar/Overlay Gaya Peta terbuka agar tidak menumpuk) */}
        {completedBannerRendered && displayCompletedSummary && (
          <div
            role="status"
            aria-live="polite"
            data-state={completedBannerVisible ? "open" : "closed"}
            inert={!completedBannerVisible}
            className={`absolute right-16 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] left-3 max-w-sm rounded-2xl border border-primary/40 bg-card/95 p-3 shadow-lg backdrop-blur-md md:top-3 md:right-auto md:bottom-auto md:left-3 ${OVERLAY_MOTION_CLS} ${completedBannerVisible ? "z-20" : "pointer-events-none z-10"}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Badge className="h-5 rounded-full bg-primary px-2 text-2xs font-bold text-primary-foreground">
                  Tiba di tujuan · {displayCompletedSummary.arrivedTime}
                </Badge>
                <p className="mt-1 text-xs font-extrabold text-foreground">
                  Pelacakan GPS otomatis berhenti
                </p>
                <p className="mt-0.5 text-2xs text-muted-foreground">
                  Tiba di {displayCompletedSummary.stationName}.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Tutup ringkasan kedatangan"
                onClick={() => setTrackingCompletedSummary(null)}
                className="size-10 shrink-0 cursor-pointer rounded-full text-muted-foreground hover:text-foreground md:size-8"
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}

        {/* Kartu Overlay Gaya Peta & Legenda (offset identik dengan QuickOnboardCard, NearbyRadarCard, dan Live Tracking HUD) */}
        {mapStyleRendered && (
          <div
            ref={mapStyleDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-label="Gaya peta dan legenda"
            data-state={mapStyleVisible ? "open" : "closed"}
            inert={!mapStyleVisible}
            className={`ptj-scroll absolute right-16 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] left-3 max-h-[min(64dvh,460px)] max-w-sm overflow-y-auto overscroll-contain rounded-3xl border border-border/80 bg-card/95 p-3.5 shadow-lg backdrop-blur-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50 md:top-3 md:right-16 md:bottom-auto md:left-auto md:w-96 ${OVERLAY_MOTION_CLS} ${mapStyleVisible ? "z-30" : "pointer-events-none z-20"}`}
          >
            <div className="space-y-3.5">
              {/* Bagian 1: Gaya Peta (paling sering diubah) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-foreground">Gaya peta</span>
                  <div className="flex items-center gap-1.5">
                    <Select value={basemap} onValueChange={setBasemap}>
                      <SelectTrigger
                        size="sm"
                        aria-label="Pilih gaya basemap"
                        className="w-36 rounded-xl bg-background text-xs"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper" className="z-50">
                        <SelectItem value="light">Terang</SelectItem>
                        <SelectItem value="dark">Gelap</SelectItem>
                        <SelectItem value="positron">Kalem</SelectItem>
                        <SelectItem value="bright">Cerah</SelectItem>
                        <SelectItem value="liberty">Modern</SelectItem>
                        <SelectItem value="dark3d">Malam</SelectItem>
                        <SelectItem value="osm">OpenStreetMap (2D)</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Tutup gaya peta dan legenda"
                      onClick={() => setMapStyleOpen(false)}
                      className="size-9 shrink-0 cursor-pointer touch-manipulation rounded-full text-muted-foreground hover:text-foreground md:size-8"
                    >
                      <X className="size-4 md:size-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
                <p className="text-2xs leading-snug text-muted-foreground">
                  Gaya vektor mendukung gedung 3D lewat tombol 3D (OpenStreetMap hanya 2D).
                </p>
              </div>

              <Separator />

              {/* Bagian 2: Simbol Peta & Stasiun Transit */}
              <div>
                <p className="mb-2.5 text-2xs font-bold tracking-wider text-muted-foreground uppercase">
                  Legenda Stasiun &amp; Transfer
                </p>
                <ul className="space-y-2.5 text-xs">
                  <li className="flex items-center gap-3">
                    <span aria-hidden="true" className="flex w-10 shrink-0 items-center justify-center">
                      <span className="h-1.5 w-8 rounded-full bg-primary" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold text-foreground">Lin Transportasi Umum</span>
                    </span>
                  </li>

                  <li className="flex items-center gap-3">
                    <span aria-hidden="true" className="flex w-10 shrink-0 items-center justify-center">
                      <span className="size-3 rounded-full border-[3px] border-primary bg-card" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold text-foreground">Stasiun Kereta Api</span>
                    </span>
                  </li>

                  <li className="flex items-center gap-3">
                    <span aria-hidden="true" className="flex w-10 shrink-0 items-center justify-center">
                      <span className="flex size-4 items-center justify-center rounded-full border-2 border-foreground bg-card">
                        <span className="size-1.5 rounded-full bg-primary" />
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold text-foreground">Stasiun Awal / Akhir</span>
                    </span>
                  </li>

                  <li className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 flex w-10 shrink-0 items-center justify-center"
                    >
                      <span className="inline-flex items-center gap-1 rounded-full border-2 border-foreground bg-card px-1.5 py-0.5">
                        <span className="size-2 rounded-full bg-line-krl-b" />
                        <span className="size-2 rounded-full bg-line-krl-c" />
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold text-foreground">Stasiun Transit</span>
                      <span className="block text-xs leading-snug text-muted-foreground">
                        Tidak perlu keluar bangunan stasiun
                      </span>
                    </span>
                  </li>

                  <li className="flex items-center gap-3">
                    <span aria-hidden="true" className="flex w-10 shrink-0 items-center justify-center">
                      <span className="size-3 rounded-full border-2 border-dashed border-muted-foreground/70 bg-muted" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold text-muted-foreground">
                        Stasiun Belum Beroperasi
                      </span>
                    </span>
                  </li>
                </ul>
              </div>

              <Separator />

              {/* Bagian 3: Jalur Transit Aktif (collapsible agar kartu tetap ringkas) */}
              <div>
                <button
                  type="button"
                  aria-expanded={showLegendLines}
                  onClick={() => setShowLegendLines((v) => !v)}
                  className="flex min-h-9 w-full cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-muted/70 active:bg-muted"
                >
                  <span className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">
                    Jalur Transit ({(data?.lines || []).length})
                  </span>
                  <span className="inline-flex items-center gap-1 text-2xs font-semibold text-primary">
                    {showLegendLines ? "Tutup" : "Lihat"}
                    <ChevronDown
                      className={`size-3.5 transition-transform duration-200 ease-out motion-reduce:transition-none ${showLegendLines ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </span>
                </button>
                <div
                  aria-hidden={!showLegendLines}
                  inert={!showLegendLines}
                  className={`grid transition-[grid-template-rows,opacity] motion-reduce:transition-none ${showLegendLines ? "grid-rows-[1fr] opacity-100 duration-200 ease-out" : "grid-rows-[0fr] opacity-0 duration-150 ease-in"}`}
                >
                  <div className="min-h-0 overflow-hidden">
                    <ul className="mt-2 grid grid-cols-2 gap-1.5 text-xs font-medium text-foreground">
                      {(data?.lines || [])
                        .slice()
                        .sort(sortLines)
                        .map((l) => (
                          <li key={l.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setMapStyleOpen(false);
                                handleSelectLine(l.id, { keepOpen: false });
                              }}
                              className="flex min-h-9 w-full min-w-0 cursor-pointer touch-manipulation items-center gap-1.5 rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-muted active:bg-muted/80"
                            >
                              <ModeRingBadge mode={l.mode} line={l} size="xs" />
                              <span className="truncate">
                                {getLineDisplayName(l)
                                  .replace("Commuter Line ", "")
                                  .replace("MRT Jakarta ", "MRT ")
                                  .replace("LRT Jabodebek ", "LRT ")
                                  .replace("LRT Jakarta ", "LRTJ ")
                                  .replace("BSD Link ", "")}
                              </span>
                            </button>
                          </li>
                        ))}
                    </ul>
                  </div>
                </div>
              </div>

              {stats && (
                <p className="border-t border-border/60 pt-2 text-xs tabular-nums text-muted-foreground">
                  {stats.totalLines} jalur · {stats.railStations} stasiun
                  {stats.tjHaltes > 0 ? ` · ${stats.tjHaltes} halte` : ""}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Kontrol Mengambang Peta (kanan bawah di atas dock untuk mobile, kanan atas di desktop) */}
        <div
          className="absolute right-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-20 flex flex-col gap-2 [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:items-end md:top-3 md:bottom-auto md:flex-col"
          aria-label="Kontrol peta"
        >
          {/* Sudah di transportasi (mode cepat di peta, terpisah dari Perencana Rute) */}
          {!activeTrackingSession && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Sudah di transportasi"
              aria-label="Sudah di transportasi"
              aria-pressed={quickOnboard.open}
              disabled={quickOnboard.locating}
              onClick={handleToggleQuickOnboard}
              className={`h-11 w-11 cursor-pointer touch-manipulation rounded-full border border-primary bg-primary text-primary-foreground shadow-md backdrop-blur-md hover:bg-primary/90 md:size-10 ${quickOnboard.open ? "ring-2 ring-primary/40 ring-offset-2 ring-offset-background" : ""
                }`}
            >
              <Navigation
                className={`size-4 fill-current ${quickOnboard.locating ? "animate-pulse" : ""}`}
                aria-hidden="true"
              />
            </Button>
          )}

          {/* Lokasi saya (pre-boarding: pusatkan + buka kartu transportasi terdekat; in-transit: auto-follow aktif / pusatkan ke posisi) */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title={
              activeTrackingSession
                ? activeTrackingSession.isFollowingMap
                  ? "Mengikuti lokasi GPS (aktif)"
                  : "Pusatkan & ikuti lokasi GPS"
                : "Lokasi saya & transportasi terdekat"
            }
            aria-label={
              activeTrackingSession
                ? activeTrackingSession.isFollowingMap
                  ? "Mengikuti lokasi GPS aktif"
                  : "Pusatkan peta ke posisi saat ini"
                : "Lokasi saya dan transportasi terdekat"
            }
            aria-pressed={activeTrackingSession ? activeTrackingSession.isFollowingMap : nearbyRadar.open}
            disabled={locating || (!activeTrackingSession && nearbyRadar.locating)}
            onClick={() => handleLocate(false)}
            className={`h-11 w-11 cursor-pointer touch-manipulation rounded-2xl border shadow-md backdrop-blur-md md:size-10 md:rounded-xl ${activeTrackingSession && activeTrackingSession.isFollowingMap
                ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                : !activeTrackingSession && nearbyRadar.open
                  ? "border-primary bg-accent text-primary ring-2 ring-primary/25 hover:bg-accent/90"
                  : "border-border/80 bg-card/95 text-foreground hover:bg-muted dark:hover:bg-muted"
              }`}
          >
            <Crosshair
              className={`size-4 ${locating || (!activeTrackingSession && nearbyRadar.locating) ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          </Button>

          {/* Toggle Layar Tetap Nyala (Screen Wake Lock) — kontrol perangkat terpisah di bar kanan */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-pressed={keepScreenOn}
            aria-label={keepScreenOn ? "Matikan layar tetap nyala" : "Aktifkan layar tetap nyala"}
            title={
              !wakeLockSupported
                ? "Layar tetap nyala tidak didukung browser ini"
                : keepScreenOn
                  ? "Layar tetap nyala: Aktif"
                  : "Layar tetap nyala: Mati"
            }
            onClick={handleToggleKeepScreenOn}
            className={`relative h-11 w-11 cursor-pointer touch-manipulation rounded-2xl border shadow-md backdrop-blur-md md:size-10 md:rounded-xl ${keepScreenOn
              ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
              : "border-border/80 bg-card/95 text-foreground hover:bg-muted dark:hover:bg-muted"
              }`}
          >
            <Lightbulb className="size-4" aria-hidden="true" />
            {keepScreenOn && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary-foreground"
              />
            )}
          </Button>

          {/* Zoom + / - terpadu (desktop saja; mobile pakai pinch-to-zoom) */}
          <div className="hidden flex-col overflow-hidden rounded-2xl border border-border/80 bg-card/95 shadow-md backdrop-blur-md md:flex md:rounded-xl">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Perbesar peta"
              aria-label="Perbesar peta"
              onClick={() => mapApiRef.current?.zoomIn()}
              className="size-11 cursor-pointer rounded-none text-foreground hover:bg-muted dark:hover:bg-muted md:size-10"
            >
              <Plus className="size-4" aria-hidden="true" />
            </Button>
            <Separator />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Perkecil peta"
              aria-label="Perkecil peta"
              onClick={() => mapApiRef.current?.zoomOut()}
              className="size-11 cursor-pointer rounded-none text-foreground hover:bg-muted dark:hover:bg-muted md:size-10"
            >
              <Minus className="size-4" aria-hidden="true" />
            </Button>
          </div>

          {/* Kontrol 2D / 3D & Reset Kompas */}
          <div className="flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card/95 shadow-md backdrop-blur-md md:rounded-xl">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-pressed={is3D}
              title={is3D ? "Kembali ke tampilan 2D" : "Ubah ke tampilan 3D"}
              aria-label={is3D ? "Kembali ke tampilan 2D" : "Ubah ke tampilan 3D"}
              onClick={() => {
                const next3D = !is3D;
                if (next3D && basemap === "osm") {
                  showToast("Gaya OpenStreetMap tidak mendukung gedung 3D");
                }
                mapApiRef.current?.set3D(next3D);
              }}
              className={`size-11 cursor-pointer rounded-none text-xs font-extrabold tracking-tight md:size-10 ${is3D
                ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                : "text-foreground hover:bg-muted dark:hover:bg-muted"
                }`}
            >
              {is3D ? "2D" : "3D"}
            </Button>
            <MapCompassResetControl
              is3D={is3D}
              bearingRef={compassBearingRef}
              onReset={() => mapApiRef.current?.resetBearing()}
            />
          </div>

          {/* Tampilkan semua + Toggle Overlay Legenda & Basemap */}
          <div className="flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card/95 shadow-md backdrop-blur-md md:rounded-xl">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Tampilkan seluruh jaringan"
              aria-label="Tampilkan seluruh jaringan"
              onClick={handleFitAll}
              className="size-11 cursor-pointer rounded-none text-foreground hover:bg-muted dark:hover:bg-muted md:size-10"
            >
              <Maximize2 className="size-4" aria-hidden="true" />
            </Button>
            <Separator />
            <Button
              ref={mapStyleTriggerRef}
              type="button"
              variant="ghost"
              size="icon"
              aria-pressed={mapStyleOpen}
              title="Legenda & gaya peta"
              aria-label="Buka legenda dan gaya peta"
              onClick={() => {
                setMapStyleOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    setQuickOnboard((q) => (q.open ? { ...q, open: false } : q));
                    setNearbyRadar((r) => (r.open ? { ...r, open: false } : r));
                  }
                  return next;
                });
              }}
              className={`size-11 cursor-pointer rounded-none md:size-10 ${mapStyleOpen
                  ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                  : "text-foreground hover:bg-muted dark:hover:bg-muted"
                }`}
            >
              <Layers className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Toast status — di mobile menyesuaikan offset kartu atas agar tidak menabrak kartu tracking/simulasi/offline */}
        {(() => {
          const hasTopSimBanner = Boolean(
            !sheetOpen &&
              activeTrackingSession?.isSimulation &&
              simState.active &&
              simState.guidance
          );
          const mobileTopCls = sheetOpen
            ? "top-[max(1rem,env(safe-area-inset-top))]"
            : hasTopSimBanner
              ? isOffline
                ? "top-[calc(env(safe-area-inset-top)+16.5rem)]"
                : "top-[calc(env(safe-area-inset-top)+14.5rem)]"
              : isOffline
                ? "top-[calc(env(safe-area-inset-top)+10.5rem)]"
                : activeTrackingSession
                  ? "top-[calc(env(safe-area-inset-top)+8.5rem)]"
                  : "top-[calc(env(safe-area-inset-top)+8rem)]";
          return (
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className={`pointer-events-none fixed left-1/2 z-50 max-w-[calc(100%-2rem)] -translate-x-1/2 break-words rounded-full bg-foreground px-4 py-2 text-center text-xs font-bold text-background shadow-lg transition-[opacity,translate,scale] motion-reduce:transition-none md:absolute md:top-auto md:bottom-6 ${mobileTopCls} ${
                toast.open
                  ? "translate-y-0 scale-100 opacity-100 duration-200 ease-out"
                  : "-translate-y-1.5 scale-95 opacity-0 duration-150 ease-in md:translate-y-1.5"
              }`}
            >
              {toast.text}
            </div>
          );
        })()}

        {swUpdateAvailable && (
          <div
            role="status"
            aria-live="polite"
            className="fixed right-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-3 z-50 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full border border-border bg-card/95 py-1.5 pr-1.5 pl-3.5 text-xs font-semibold text-foreground shadow-lg backdrop-blur-md md:top-auto md:right-4 md:bottom-4 md:left-auto md:mx-0"
          >
            <span>Versi baru tersedia</span>
            <Button
              type="button"
              size="xs"
              onClick={() => window.__PTJ_UPDATE_SW__?.()}
              className="h-7 cursor-pointer rounded-full px-3 text-xs font-bold"
            >
              Muat ulang
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Tutup pemberitahuan pembaruan"
              onClick={() => setSwUpdateAvailable(false)}
              className="size-7 cursor-pointer rounded-full text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        )}

        {/* Overlay memuat / galat */}
        {(!mapReady || mapError) && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-background/85 px-6 text-center backdrop-blur-xs">
            {mapError ? (
              <p className="max-w-sm text-sm font-medium text-destructive">{mapError}</p>
            ) : (
              <>
                <div className="size-9 animate-spin rounded-full border-4 border-muted border-t-primary" />
                <p className="text-xs font-semibold text-muted-foreground">
                  Memuat jaringan transit Jakarta…
                </p>
              </>
            )}
          </div>
        )}
      </main>

      {/* ══════════ FLOATING CAPSULE BOTTOM NAVIGATION (KHUSUS MOBILE) ══════════ */}
      <nav
        aria-label="Navigasi utama mobile"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-2 rounded-full border border-border/80 bg-card/95 p-1.5 shadow-xl backdrop-blur-md">
          {[
            { id: "peta", label: "Peta", icon: <MapIcon className="size-5" aria-hidden="true" />, badge: false },
            { id: "rute", label: "Rute", icon: <Compass className="size-5" aria-hidden="true" />, badge: hasActiveRoute },
            { id: "jalur", label: "Jalur", icon: <Waypoints className="size-5" aria-hidden="true" />, badge: Boolean(selectedLineId) },
            { id: "stasiun", label: "Stasiun", icon: <MapPinned className="size-5" aria-hidden="true" />, badge: Boolean(selectedStationId) },
          ].map(({ id, label, icon, badge }) => {
            const active = id === "peta" ? !sheetOpen : sheetOpen && tab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => handleMobileNavClick(id)}
                className={`relative flex min-h-12 cursor-pointer touch-manipulation flex-col items-center justify-center gap-1 rounded-full px-2 py-1.5 text-xs font-bold transition-[color,background-color,box-shadow,scale] duration-200 active:scale-95 ${active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted/70 hover:text-foreground active:bg-muted"
                  }`}
              >
                <span className="relative">
                  {icon}
                  {badge && !active && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-1 size-2 rounded-full bg-primary ring-2 ring-card"
                    />
                  )}
                </span>
                <span className="leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Dialog Sesuaikan Perjalanan saat Live Tracking */}
      <Dialog open={trainSwitchOpen} onOpenChange={setTrainSwitchOpen}>
        <DialogContent className="flex max-h-[82dvh] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-md">
          <DialogHeader className="shrink-0 border-b border-border px-5 pt-5 pr-12 pb-3.5">
            <DialogTitle className="text-base font-extrabold tracking-tight">
              Sesuaikan perjalanan
              {editModalTimeline?.anchorName ? ` · ${editModalTimeline.anchorName}` : ""}
            </DialogTitle>
            <DialogDescription className="text-xs leading-snug">
              Pilih {editModalTimeline?.stopUnitLabel || "stasiun"} turun
              {activeLegTrainCandidates?.candidates?.length > 0
                ? ", ganti kereta berikutnya"
                : ""}
              {activeLegBranchOptions.length > 0 ? ", atau arah cabang" : ""}.
            </DialogDescription>
          </DialogHeader>

          <div className="ptj-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {activeLegTrainCandidates?.candidates?.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                  Ganti kereta di {activeLegTrainCandidates.anchorStation?.name}
                </p>
                <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/80 bg-card">
                  {activeLegTrainCandidates.candidates.map((cand) => {
                    const deltaLabel =
                      cand.deltaMinutes > 0
                        ? `+${cand.deltaMinutes} mnt`
                        : cand.deltaMinutes === 0
                          ? "Sekarang"
                          : `Lewat ${Math.abs(cand.deltaMinutes)}m`;
                    return (
                      <button
                        key={cand.id}
                        type="button"
                        aria-pressed={cand.isCurrentTrain}
                        onClick={() => handleSelectTrackingTrainCandidate(cand)}
                        className={`flex min-h-11 w-full cursor-pointer touch-manipulation items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors ${cand.isCurrentTrain ? "bg-primary/10" : "hover:bg-muted/60 active:bg-muted"
                          }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className="shrink-0 text-xs font-extrabold tabular-nums text-primary">
                            {cand.departTime}
                          </span>
                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-foreground">
                              <span className="truncate">
                                {cand.dest ? `Arah ${cand.dest}` : "Keberangkatan ini"}
                              </span>
                              {cand.trainId && (
                                <span className="shrink-0 text-2xs font-semibold tabular-nums text-muted-foreground">
                                  KA {cand.trainId}
                                </span>
                              )}
                              {cand.isCurrentTrain && (
                                <Badge
                                  variant="secondary"
                                  className="h-4.5 px-1.5 text-3xs font-bold"
                                >
                                  Aktif
                                </Badge>
                              )}
                            </span>
                            {cand.willReanchor && (
                              <span className="mt-0.5 block truncate text-2xs text-muted-foreground">
                                Kereta telat · selaraskan ke jam sekarang
                              </span>
                            )}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1">
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-3xs font-bold tabular-nums ${cand.deltaMinutes >= 0 && cand.deltaMinutes <= 6
                                ? "bg-accent text-accent-foreground"
                                : "bg-muted text-muted-foreground"
                              }`}
                          >
                            {deltaLabel}
                          </span>
                          <ChevronRight
                            className="size-3.5 text-muted-foreground/70"
                            aria-hidden="true"
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {activeLegBranchOptions.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                  Arah / cabang kereta
                </p>
                <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/80 bg-card">
                  {activeLegBranchOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={opt.isActive}
                      onClick={() => handleSelectTrackingBranch(opt)}
                      className={`flex min-h-11 w-full cursor-pointer touch-manipulation items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors ${opt.isActive ? "bg-primary/10" : "hover:bg-muted/60 active:bg-muted"
                        }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        {opt.line && (
                          <ModeRingBadge
                            mode={opt.line.mode || "krl"}
                            line={opt.line}
                            size="xs"
                          />
                        )}
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-foreground">
                            <span className="truncate">Arah {opt.dest}</span>
                            {opt.isActive && (
                              <Badge
                                variant="secondary"
                                className="h-4.5 px-1.5 text-3xs font-bold"
                              >
                                Aktif
                              </Badge>
                            )}
                          </span>
                          {(opt.via || opt.isShortTurn) && (
                            <span className="mt-0.5 block truncate text-2xs leading-snug text-muted-foreground">
                              {opt.via ? opt.via : ""}
                              {opt.via && opt.isShortTurn ? " · " : ""}
                              {opt.isShortTurn ? `Berakhir di ${opt.terminusStopName}` : ""}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {editModalTimeline && editModalTimeline.items.length > 0 ? (() => {
              const vis = getLineVisual(
                editModalTimeline.activeLine,
                editModalTimeline.activeLine?.mode
              );
              const lineId = editModalTimeline.activeLine?.id || null;
              return (
                <div className="space-y-1.5">
                  <p className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                    {editModalTimeline.canChangeDest
                      ? `Pilih ${editModalTimeline.stopUnitLabel} turun`
                      : `Daftar ${editModalTimeline.stopUnitLabel}`}
                  </p>
                  <ol className="space-y-0.5 rounded-2xl border border-border/80 bg-card p-1.5">
                    {editModalTimeline.items.map((item, idx) => {
                      const isFirst = idx === 0;
                      const isLast = idx === editModalTimeline.items.length - 1;
                      const allCodes = getStationCodes(item.station);
                      const primaryCode =
                        (lineId && allCodes.find((c) => c.lineId === lineId)) ||
                        allCodes[0] ||
                        null;
                      const disabled = item.isPassed || !editModalTimeline.canChangeDest;
                      return (
                        <li key={`${item.station.id}-${idx}`} className="relative">
                          <button
                            type="button"
                            disabled={disabled}
                            aria-pressed={item.isCurrentDest}
                            onClick={() =>
                              !disabled && handleChangeTrackingDestination(item.station.id)
                            }
                            className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs transition-colors md:min-h-10 ${item.isPassed
                                ? "cursor-default opacity-50"
                                : item.isCurrentDest
                                  ? "cursor-pointer touch-manipulation bg-primary/10 font-bold text-foreground active:bg-primary/15"
                                  : editModalTimeline.canChangeDest
                                    ? "cursor-pointer touch-manipulation hover:bg-muted/70 active:bg-muted"
                                    : "cursor-default"
                              }`}
                          >
                            <span className="relative flex w-8 shrink-0 items-center justify-center self-stretch">
                              {!isFirst && (
                                <span
                                  aria-hidden="true"
                                  className={`absolute top-0 bottom-1/2 w-[2.5px] rounded-full ${item.isPassed ? "bg-border" : `opacity-70 ${vis.bgClass}`
                                    }`}
                                />
                              )}
                              {!isLast && (
                                <span
                                  aria-hidden="true"
                                  className={`absolute top-1/2 bottom-0 w-[2.5px] rounded-full ${item.isPassed && !item.isCurrentPosition
                                      ? "bg-border"
                                      : `opacity-70 ${vis.bgClass}`
                                    }`}
                                />
                              )}
                              {primaryCode ? (
                                <ModeRingBadge
                                  mode={primaryCode.mode}
                                  line={lineById[primaryCode.lineId]}
                                  lineId={primaryCode.lineId}
                                  stationPrefix={primaryCode.prefix}
                                  stationNumber={primaryCode.number}
                                  size="xs"
                                  className="relative z-10"
                                />
                              ) : (
                                <span
                                  aria-hidden="true"
                                  className={`relative z-10 size-2.5 rounded-full border-2 bg-card ${item.isPassed ? "border-muted-foreground/50" : vis.borderClass
                                    }`}
                                />
                              )}
                            </span>

                            <span className="min-w-0 flex-1">
                              <span
                                className={`block truncate ${item.isCurrentDest || item.isCurrentPosition
                                    ? "font-bold text-foreground"
                                    : item.isPassed
                                      ? "font-medium text-muted-foreground"
                                      : "font-medium text-foreground"
                                  }`}
                              >
                                {item.station.name}
                              </span>
                            </span>

                            {item.isCurrentPosition && (
                              <Badge
                                variant="secondary"
                                className="h-5 shrink-0 px-1.5 text-3xs font-bold"
                              >
                                Saat ini
                              </Badge>
                            )}
                            {item.isCurrentDest && (
                              <Badge
                                variant="default"
                                className="h-5 shrink-0 px-1.5 text-3xs font-bold"
                              >
                                Tujuan
                              </Badge>
                            )}

                            <span
                              className={`shrink-0 text-xs tabular-nums ${item.isPassed
                                  ? "text-muted-foreground"
                                  : item.isCurrentDest
                                    ? "font-bold text-primary"
                                    : "font-semibold text-muted-foreground"
                                }`}
                            >
                              {item.isPassed
                                ? item.isCurrentPosition
                                  ? ""
                                  : "Lewat"
                                : item.etaLabel || ""}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              );
            })() : (
              <p className="py-3 text-center text-xs text-muted-foreground">
                Penyesuaian perjalanan tidak tersedia pada titik ini.
              </p>
            )}
          </div>

          <DialogFooter className="mx-0 mb-0 shrink-0 rounded-none border-t border-border/60 px-5 py-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setTrainSwitchOpen(false)}
              className="h-11 w-full cursor-pointer touch-manipulation rounded-xl text-xs font-semibold sm:w-auto md:h-9"
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Pratinjau Kereta Lanjutan (Safe Exploration: cek daftar stasiun sebelum pindah sesi) */}
      <Dialog
        open={Boolean(hubTransitPreview)}
        onOpenChange={(open) => {
          if (!open) setHubTransitPreview(null);
        }}
      >
        <DialogContent className="flex max-h-[82dvh] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-md">
          <DialogHeader className="shrink-0 border-b border-border px-5 pt-5 pr-12 pb-3.5">
            <div className="flex items-center gap-2">
              {hubTransitPreview?.line && (
                <ModeRingBadge
                  mode={hubTransitPreview.line.mode || "krl"}
                  line={hubTransitPreview.line}
                  size="sm"
                />
              )}
              <DialogTitle className="min-w-0 truncate text-base font-extrabold tracking-tight">
                Arah {hubTransitPreview?.dest || "Lanjutan"}
                {hubTransitPreview?.trainId ? ` · KA ${hubTransitPreview.trainId}` : ""}
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs leading-snug tabular-nums">
              Dari{" "}
              <span className="font-semibold text-foreground">
                {hubTransitPreview?.originName}
              </span>{" "}
              pukul {hubTransitPreview?.departureTime} · {hubTransitPreview?.totalStops} stasiun
              {hubTransitPreview?.arriveTime ? ` · tiba ~${hubTransitPreview.arriveTime}` : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="ptj-scroll min-h-0 flex-1 overflow-y-auto px-5 py-3.5">
            <p className="mb-2 text-2xs font-bold tracking-wide text-muted-foreground uppercase">
              Daftar perhentian
            </p>
            <ol className="divide-y divide-border/50 overflow-hidden rounded-2xl border border-border/80 bg-card">
              {(hubTransitPreview?.stops || []).map((st, idx, arr) => {
                const isFirst = idx === 0;
                const isLast = idx === arr.length - 1;
                return (
                  <li
                    key={`${st.stationId}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`size-2 shrink-0 rounded-full ${isFirst || isLast ? "bg-primary" : "bg-muted-foreground/45"
                          }`}
                      />
                      <span
                        className={`truncate ${isFirst || isLast
                          ? "font-bold text-foreground"
                          : "font-medium text-foreground/90"
                          }`}
                      >
                        {st.stationName}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 tabular-nums ${isFirst || isLast
                        ? "font-extrabold text-primary"
                        : "font-semibold text-muted-foreground"
                        }`}
                    >
                      {st.time ? (st.exact || isFirst ? st.time : `~${st.time}`) : "—"}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <DialogFooter className="mx-0 mb-0 flex shrink-0 flex-row items-center gap-2 rounded-none border-t border-border/60 px-5 py-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setHubTransitPreview(null)}
              className="h-11 flex-1 cursor-pointer touch-manipulation rounded-xl text-xs font-semibold md:h-9"
            >
              Tutup
            </Button>
            <Button
              type="button"
              variant="default"
              onClick={() => {
                if (hubTransitPreview?.option) {
                  handleConfirmQuickOnboard(hubTransitPreview.option);
                }
              }}
              className="h-11 flex-1 cursor-pointer touch-manipulation rounded-xl text-xs font-bold md:h-9"
            >
              Pindah ke kereta ini
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Tentang */}
      <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
        <DialogContent className="flex max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-lg">
          <DialogHeader className="shrink-0 border-b border-border px-5 pt-5 pr-12 pb-3.5">
            <DialogTitle>Tentang Transit Jakarta</DialogTitle>
            <DialogDescription>
              Peta &amp; jadwal interaktif jaringan transportasi publik Jabodetabek berbasis data
              terbuka dan pengumuman resmi operator.
            </DialogDescription>
          </DialogHeader>
          <div className="ptj-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4 text-xs leading-relaxed text-muted-foreground">
            <div className="rounded-xl border border-border bg-muted/50 p-3">
              <p className="font-semibold text-foreground">100% Informasi Publik &amp; Data Terbuka</p>
              <p className="mt-1">
                Seluruh peta, jalur, dan jadwal berasal dari halaman web serta dokumen publik resmi
                operator yang dapat diakses bebas tanpa login, ditambah data terbuka berlisensi.
                Tidak ada data internal maupun data pribadi.
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-border divide-y divide-border">
              {[
                {
                  title: "Peta, Jalur & Stasiun",
                  badge: "Open Data · ODbL",
                  detail: "Kontributor OpenStreetMap via Overpass API · wajib atribusi © OpenStreetMap",
                  href: "https://www.openstreetmap.org/copyright",
                  linkLabel: "openstreetmap.org/copyright",
                },
                {
                  title: "Commuter Line (KRL & Lokal)",
                  badge: "PDF Publik Resmi",
                  detail: "Gapeka 2026 — SK KP-DJKA No. 116 Tahun 2026 (5 PDF resmi KAI Commuter · berlaku 1 Des 2026)",
                  href: "https://www.kci.id/layanan/info-pelanggan/jadwalcommuterline-gapeka2026",
                  linkLabel: "kci.id/…/jadwalcommuterline-gapeka2026",
                },
                {
                  title: "MRT Jakarta",
                  badge: "Web Publik Resmi",
                  detail: "Jadwal keberangkatan per stasiun (hari biasa & libur) · snapshot 4 Des 2026",
                  href: "https://jakartamrt.co.id/jadwal-keberangkatan",
                  linkLabel: "jakartamrt.co.id/jadwal-keberangkatan",
                },
                {
                  title: "LRT Jabodebek",
                  badge: "Web Publik Resmi",
                  detail: "Jadwal keberangkatan resmi KAI · snapshot 1 Des 2026",
                  href: "https://lrtjabodebek.kai.id/jadwal-keberangkatan",
                  linkLabel: "lrtjabodebek.kai.id/jadwal-keberangkatan",
                },
                {
                  title: "LRT Jakarta",
                  badge: "Web Publik Resmi",
                  detail: "Jadwal keberangkatan resmi PT LRT Jakarta · snapshot 1 Des 2026",
                  href: "https://www.lrtjakarta.co.id/schedule",
                  linkLabel: "lrtjakarta.co.id/schedule",
                },
                {
                  title: "Kalayang / Skytrain Soetta",
                  badge: "Web Publik Resmi",
                  detail: "Tabel jadwal operasional InJourney Airports / Angkasa Pura II · diverifikasi 4 Des 2026",
                  href: "https://airportskytrain.angkasapura2.co.id/skytrain/home/display/0/1",
                  linkLabel: "airportskytrain.angkasapura2.co.id",
                },
                ...(MODE_ORDER.includes("tj")
                  ? [
                    {
                      title: "TransJakarta (BRT, Lintas Koridor, Non-BRT & Mikrotrans)",
                      badge: "GTFS Resmi",
                      detail: "14 Koridor Utama BRT, 17 BRT Lintas Koridor, 64 Non-BRT Reguler, dan 98 Mikrotrans dari feed GTFS resmi PT Transportasi Jakarta",
                      href: "https://transjakarta.co.id",
                      linkLabel: "transjakarta.co.id",
                    },
                  ]
                  : []),
                ...(MODE_ORDER.includes("tjb")
                  ? [
                    {
                      title: "TransJabodetabek (16 Rute Perbatasan)",
                      badge: "GTFS Resmi",
                      detail: "Rute bus lintas wilayah Bodetabek–Jakarta dari feed GTFS resmi PT Transportasi Jakarta",
                      href: "https://transjakarta.co.id",
                      linkLabel: "transjakarta.co.id",
                    },
                  ]
                  : []),
                ...(MODE_ORDER.includes("royaltrans")
                  ? [
                    {
                      title: "Royaltrans (10 Rute Premium)",
                      badge: "GTFS Resmi",
                      detail: "Layanan bus premium non-subsidi PT Transportasi Jakarta dari feed GTFS resmi",
                      href: "https://transjakarta.co.id",
                      linkLabel: "transjakarta.co.id",
                    },
                  ]
                  : []),
                ...(MODE_ORDER.includes("bsd")
                  ? [
                    {
                      title: "BSD Link",
                      badge: "Web Publik",
                      detail: "Informasi rute & interval operasional Sinarmas Land · snapshot 4 Des 2026",
                      href: "https://www.bsdcity.com/access/shuttle-bus-bus-station/",
                      linkLabel: "bsdcity.com/access/shuttle-bus-bus-station",
                    },
                  ]
                  : []),
                {
                  title: "Info Jalur / Peron Stasiun",
                  badge: "CC BY-SA 4.0",
                  detail: "Referensi publik daftar peron stasiun dari Wikipedia Bahasa Indonesia",
                  href: "https://id.wikipedia.org/wiki/Daftar_stasiun_kereta_api_di_Jabodetabek",
                  linkLabel: "id.wikipedia.org",
                },
              ].map((src) => (
                <div key={src.title} className="space-y-1 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-semibold text-foreground">{src.title}</span>
                    <Badge variant="secondary" className="text-2xs font-medium">
                      {src.badge}
                    </Badge>
                  </div>
                  <p>{src.detail}</p>
                  <a
                    href={src.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-8 items-center gap-1 font-medium text-primary underline decoration-border underline-offset-2 hover:decoration-primary"
                  >
                    <span className="break-all">{src.linkLabel}</span>
                    <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              ))}
            </div>

            <p>
              <strong className="text-foreground">Catatan:</strong> jadwal bersifat rencana (bukan
              realtime) dan dapat berubah sewaktu-waktu sesuai kebijakan operator. Aplikasi ini
              independen dan tidak berafiliasi dengan operator mana pun.
            </p>
          </div>
          <DialogFooter className="mx-0 mb-0 shrink-0 rounded-none px-5 py-3.5">
            <Button
              type="button"
              onClick={() => setAboutOpen(false)}
              className="h-10 cursor-pointer rounded-xl px-5"
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
