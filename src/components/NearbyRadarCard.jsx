import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Compass,
  Footprints,
  Navigation,
  Radar,
  RefreshCw,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AirportCodeBadge,
  ModeRingBadge,
  PlatformBadge,
  StationRingCluster,
} from "@/components/DetailPanels.jsx";
import {
  formatDistanceLabel,
  getLineVisual,
  getStationCodes,
  isAirportDestination,
  isBusMode,
  isPlangMode,
  MODE_META,
} from "@/lib/transit.js";

function formatWalkLabel(meters) {
  if (!Number.isFinite(meters)) return "";
  const mins = Math.max(1, Math.round(meters / 75));
  return `${formatDistanceLabel(meters)} · ~${mins} mnt`;
}

function formatMinutesBadge(minutesLeft, isNow) {
  if (isNow || minutesLeft <= 0) return "Sekarang";
  if (minutesLeft < 60) return `${minutesLeft} mnt`;
  const h = Math.floor(minutesLeft / 60);
  const m = minutesLeft % 60;
  return m ? `${h}j ${m}m` : `${h} jam`;
}

function groupDeparturesByDirection(departures) {
  const map = new Map();
  for (const dep of departures || []) {
    const label = dep.dest || dep.lineName || "Keberangkatan";
    const key = `${dep.lineId || dep.mode || ""}|${label}`;
    let grp = map.get(key);
    if (!grp) {
      grp = { key, label, lineId: dep.lineId, mode: dep.mode, items: [] };
      map.set(key, grp);
    }
    if (grp.items.length < 2) grp.items.push(dep);
  }
  return Array.from(map.values());
}

function NearbyStationSlide({
  item,
  slideRef,
  onStartDepartureTracking,
  onSelectLine,
}) {
  const station = item.station;
  const isBus = item.kind === "bus" || isBusMode(station.mode);
  const busRoutes = item.routes || [];
  const directionGroups = useMemo(
    () => groupDeparturesByDirection(item.departures),
    [item.departures]
  );
  const [selectedDirKey, setSelectedDirKey] = useState(() => directionGroups[0]?.key || "");

  useEffect(() => {
    if (
      directionGroups.length > 0 &&
      !directionGroups.some((g) => g.key === selectedDirKey)
    ) {
      setSelectedDirKey(directionGroups[0].key);
    }
  }, [directionGroups, selectedDirKey]);

  const activeDir =
    directionGroups.find((g) => g.key === selectedDirKey) || directionGroups[0] || null;
  const visibleDepartures = activeDir ? activeDir.items.slice(0, 2) : [];

  if (isBus) {
    const visibleRoutes = busRoutes.slice(0, 4);
    const extraRoutes = Math.max(0, busRoutes.length - visibleRoutes.length);
    return (
      <div
        ref={slideRef}
        className="w-full shrink-0 snap-start snap-always px-3 py-2.5"
      >
        <div className="max-h-[168px] space-y-2 overflow-y-auto overscroll-y-contain">
          {visibleRoutes.length > 0 ? (
            <ul className="space-y-1.5" aria-label={`Rute yang melintas di ${station.name}`}>
              {visibleRoutes.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => onSelectLine?.(r.id)}
                    className="flex min-h-11 w-full cursor-pointer touch-manipulation items-center gap-2.5 rounded-xl border border-border/70 bg-background/70 px-2.5 py-2 text-left transition-colors hover:bg-muted/60 active:bg-muted"
                  >
                    <ModeRingBadge mode={r.mode} line={r.line} size="xs" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-foreground">{r.name}</p>
                      {r.routeLabel && (
                        <p className="truncate text-2xs text-muted-foreground">{r.routeLabel}</p>
                      )}
                    </div>
                    {r.fareSummary && (
                      <Badge
                        variant="secondary"
                        className="h-5 shrink-0 px-1.5 text-3xs font-bold tabular-nums"
                      >
                        {r.mode === "mikrotrans"
                          ? "Gratis"
                          : r.fareSummary.split(" ")[0] === "Rp"
                            ? r.fareSummary.split(" ").slice(0, 2).join(" ")
                            : r.fareSummary}
                      </Badge>
                    )}
                    <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border border-border/70 bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
              {MODE_META[station.mode]?.label || "Bus"} melintas di titik ini.
            </div>
          )}

          <p className="px-0.5 text-2xs text-muted-foreground">
            Berjalan berkala tanpa jadwal jam tetap
            {extraRoutes > 0 ? ` · +${extraRoutes} rute lainnya` : ""}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={slideRef}
      className="w-full shrink-0 snap-start snap-always space-y-2 px-3 py-2.5"
    >
      {directionGroups.length > 1 && (
        <div
          role="tablist"
          aria-label={`Pilih arah di ${station.name}`}
          className="ptj-no-scrollbar flex items-center gap-1 overflow-x-auto overscroll-x-contain rounded-xl bg-muted/60 p-1"
        >
          {directionGroups.map((grp) => {
            const selected = grp.key === activeDir?.key;
            return (
              <button
                key={grp.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setSelectedDirKey(grp.key)}
                className={`inline-flex min-h-10 flex-1 shrink-0 cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-lg px-2.5 py-1 text-2xs font-bold transition-colors active:bg-muted/80 md:min-h-8 ${
                  selected
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <ModeRingBadge mode={grp.mode} lineId={grp.lineId} size="2xs" />
                <span className="whitespace-nowrap">{grp.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="max-h-[168px] overflow-y-auto overscroll-y-contain">
        {visibleDepartures.length > 0 ? (
          <ul className="space-y-1.5" aria-label={`2 jadwal terdekat di ${station.name}`}>
            {visibleDepartures.map((dep) => {
              const vis = getLineVisual(dep.lineId, dep.mode);
              return (
                <li
                  key={dep.id}
                  className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-background/70 px-2.5 py-2"
                >
                  <ModeRingBadge mode={dep.mode} lineId={dep.lineId} size="xs" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-foreground">
                        {dep.dest || dep.lineName}
                      </span>
                      {isAirportDestination(dep.dest, dep.lineId) && <AirportCodeBadge />}
                      {dep.trainId && (
                        <Badge
                          variant="secondary"
                          className="h-4 shrink-0 px-1.5 text-3xs font-bold tabular-nums text-muted-foreground"
                        >
                          KA {dep.trainId}
                        </Badge>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground">
                      {dep.platform && <PlatformBadge platform={dep.platform} size="sm" />}
                      <span className="min-w-0 truncate">
                        {[
                          vis?.code || null,
                          dep.via || (!dep.platform ? dep.lineName : null),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-extrabold tabular-nums text-foreground">
                      {dep.time}
                    </p>
                    <p
                      className={`text-2xs font-bold tabular-nums ${
                        dep.isNow ? "text-primary" : "text-muted-foreground"
                      }`}
                    >
                      {formatMinutesBadge(dep.minutesLeft, dep.isNow)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon-sm"
                    title={`Mulai tracking ${dep.dest || dep.lineName} (${dep.time})`}
                    aria-label={`Mulai tracking ke ${dep.dest || dep.lineName} pukul ${dep.time}`}
                    onClick={() => onStartDepartureTracking(station, dep)}
                    className="size-11 shrink-0 cursor-pointer touch-manipulation rounded-xl text-primary hover:bg-primary hover:text-primary-foreground md:size-8"
                  >
                    <Navigation className="size-4 md:size-3.5" aria-hidden="true" />
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="rounded-xl border border-border/70 bg-muted/40 px-3 py-3 text-center text-xs text-muted-foreground">
            {item.isOperationalEnded
              ? "Jam operasional hari ini telah berakhir. Jadwal berikutnya mulai besok pagi."
              : "Belum ada jadwal keberangkatan tersedia untuk stasiun ini."}
          </div>
        )}
      </div>
    </div>
  );
}

export default function NearbyRadarCard({
  radar,
  onClose,
  onRefresh,
  onShowAllModes,
  onSelectLine,
  onStartDepartureTracking,
  onSetOrigin,
  onOpenStationDetail,
  floating = false,
}) {
  const slides = useMemo(() => {
    if (!radar?.stations?.length) {
      return radar?.active
        ? [
            {
              ...radar.active,
              departures: radar.departures || [],
              isOperationalEnded: Boolean(radar.isOperationalEnded),
            },
          ]
        : [];
    }
    return radar.stations.map((item) => ({
      ...item,
      departures: item.departures ?? (item.station.id === radar.active?.station?.id ? radar.departures : []),
      isOperationalEnded:
        item.isOperationalEnded ??
        (item.station.id === radar.active?.station?.id ? Boolean(radar.isOperationalEnded) : false),
    }));
  }, [radar]);

  const [slideIdx, setSlideIdx] = useState(0);
  const [activeSlideHeight, setActiveSlideHeight] = useState(null);
  const trackRef = useRef(null);
  const slideRefs = useRef([]);
  const chromeSwipeRef = useRef(null);
  const scrollLockRef = useRef({ locked: false, timer: null, onEnd: null });
  const firstSlideId = slides[0]?.station?.id || "";

  const releaseScrollLock = () => {
    const lock = scrollLockRef.current;
    if (lock.timer !== null) {
      clearTimeout(lock.timer);
      lock.timer = null;
    }
    if (lock.onEnd && trackRef.current) {
      trackRef.current.removeEventListener("scrollend", lock.onEnd);
    }
    lock.onEnd = null;
    lock.locked = false;
  };

  useEffect(() => releaseScrollLock, []);

  useEffect(() => {
    releaseScrollLock();
    setSlideIdx(0);
    if (trackRef.current) trackRef.current.scrollLeft = 0;
  }, [firstSlideId, slides.length]);

  const safeIdx = Math.min(slideIdx, Math.max(0, slides.length - 1));

  useEffect(() => {
    const el = slideRefs.current[safeIdx];
    if (!el) {
      setActiveSlideHeight(null);
      return undefined;
    }
    const measure = () => setActiveSlideHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [safeIdx, slides.length, radar?.open, radar?.locating, radar?.error]);

  if (!radar?.open) return null;

  const currentSlide = slides[safeIdx] || null;
  const activeStation = currentSlide?.station || null;
  const stationCodes = activeStation ? getStationCodes(activeStation) : [];

  const handleTrackScroll = () => {
    if (scrollLockRef.current.locked) return;
    const el = trackRef.current;
    if (!el || el.clientWidth <= 0) return;
    const nextIdx = Math.max(
      0,
      Math.min(slides.length - 1, Math.round(el.scrollLeft / el.clientWidth))
    );
    if (nextIdx !== slideIdx) setSlideIdx(nextIdx);
  };

  const scrollToSlide = (idx) => {
    const clamped = Math.max(0, Math.min(slides.length - 1, idx));
    setSlideIdx(clamped);
    const el = trackRef.current;
    if (!el) return;
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    releaseScrollLock();
    if (!reduceMotion) {
      const onEnd = () => releaseScrollLock();
      scrollLockRef.current.locked = true;
      scrollLockRef.current.onEnd = onEnd;
      el.addEventListener("scrollend", onEnd, { once: true });
      scrollLockRef.current.timer = setTimeout(releaseScrollLock, 450);
    }
    el.scrollTo({
      left: clamped * el.clientWidth,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  const handleChromeTouchStart = (e) => {
    const t = e.touches?.[0];
    chromeSwipeRef.current = t ? { x: t.clientX, y: t.clientY } : null;
  };

  const handleChromeTouchEnd = (e) => {
    const start = chromeSwipeRef.current;
    chromeSwipeRef.current = null;
    if (!start || slides.length <= 1) return;
    const t = e.changedTouches?.[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy) * 1.3) return;
    scrollToSlide(dx < 0 ? safeIdx + 1 : safeIdx - 1);
  };

  return (
    <Card
      size="sm"
      role="region"
      aria-label="Transportasi terdekat"
      className={`flex max-h-[min(48dvh,380px)] flex-col gap-0 overflow-hidden border border-border/80 bg-card py-0 ring-0 ${
        floating
          ? "rounded-3xl bg-card/95 shadow-lg backdrop-blur-md"
          : "rounded-2xl shadow-xs"
      }`}
    >
      <CardHeader
        onTouchStart={handleChromeTouchStart}
        onTouchEnd={handleChromeTouchEnd}
        className="flex shrink-0 flex-row items-center justify-between gap-1.5 bg-muted/40 px-3 py-2"
      >
        <div className="flex min-w-0 items-center gap-2">
          {activeStation && !radar.locating ? (
            stationCodes.length > 0 ? (
              <StationRingCluster station={activeStation} codes={stationCodes} size="xs" />
            ) : (
              <ModeRingBadge
                mode={activeStation.mode}
                line={currentSlide?.routes?.[0]?.line}
                lineId={activeStation.lines?.[0] || null}
                size="xs"
              />
            )
          ) : (
            <span
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary"
            >
              <Radar className={`size-4 ${radar.locating ? "animate-pulse" : ""}`} />
            </span>
          )}
          <div className="min-w-0">
            <CardTitle className="truncate text-sm font-extrabold text-foreground">
              {activeStation ? activeStation.name : "Transportasi Terdekat"}
            </CardTitle>
            <p className="mt-0.5 flex min-w-0 items-center gap-1 text-2xs font-medium tabular-nums text-muted-foreground">
              {radar.locating ? (
                <span className="truncate">Mengunci lokasi GPS…</span>
              ) : currentSlide ? (
                <>
                  {MODE_META[activeStation?.mode]?.short && (
                    <span className="shrink-0">{MODE_META[activeStation?.mode]?.short} ·</span>
                  )}
                  <Footprints className="size-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{formatWalkLabel(currentSlide.meters)}</span>
                </>
              ) : (
                <span className="truncate">Dari jarak paling dekat</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Perbarui transportasi terdekat"
            title="Perbarui lokasi & rute terdekat"
            disabled={radar.locating}
            onClick={onRefresh}
            className="size-10 cursor-pointer touch-manipulation rounded-full text-muted-foreground hover:text-foreground md:size-8"
          >
            <RefreshCw
              className={`size-4 md:size-3.5 ${radar.locating ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Tutup kartu transportasi terdekat"
            onClick={onClose}
            className="size-10 cursor-pointer touch-manipulation rounded-full text-muted-foreground hover:text-foreground md:size-8"
          >
            <X className="size-4 md:size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </CardHeader>

      <Separator className="shrink-0" />

      {radar.locating ? (
        <CardContent className="space-y-2 px-3 py-2.5" role="status" aria-live="polite">
          <Skeleton className="h-9 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </CardContent>
      ) : radar.error ? (
        <CardContent className="px-3 py-2.5">
          <div
            role="status"
            aria-live="polite"
            className={`flex flex-col gap-2.5 rounded-xl border p-3 ${
              radar.isEmptyState
                ? "border-border/80 bg-muted/45"
                : "border-destructive/25 bg-destructive/5"
            }`}
          >
            <div className="flex items-start gap-2 text-xs text-foreground">
              {radar.isEmptyState ? (
                <Radar className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
              )}
              <p className="leading-relaxed">{radar.error}</p>
            </div>
            <div className="flex items-center justify-end gap-2">
              {radar.canShowAllModes && onShowAllModes ? (
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  onClick={onShowAllModes}
                  className="h-10 cursor-pointer touch-manipulation rounded-xl px-3 text-xs font-bold md:h-9"
                >
                  Lihat semua moda
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onRefresh}
                  className="h-10 cursor-pointer touch-manipulation rounded-xl px-3 text-xs font-bold md:h-9"
                >
                  Coba lagi
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      ) : slides.length > 0 ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div
            ref={trackRef}
            onScroll={handleTrackScroll}
            style={activeSlideHeight ? { height: `${activeSlideHeight}px` } : undefined}
            className="ptj-no-scrollbar flex min-h-0 shrink snap-x snap-mandatory items-start overflow-x-auto overflow-y-hidden overscroll-x-contain"
          >
            {slides.map((item, idx) => (
              <NearbyStationSlide
                key={item.station.id}
                item={item}
                slideRef={(node) => {
                  slideRefs.current[idx] = node;
                }}
                onStartDepartureTracking={onStartDepartureTracking}
                onSelectLine={onSelectLine}
              />
            ))}
          </div>

          {activeStation && (() => {
            const currentIsBus = currentSlide?.kind === "bus" || isBusMode(activeStation.mode);
            const currentIsPlang = Boolean(activeStation.isPlang || isPlangMode(activeStation.mode));
            return (
              <div className="flex shrink-0 items-center gap-2 border-t border-border/50 px-3 py-2">
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  onClick={() => onSetOrigin(activeStation.id)}
                  className="h-10 flex-1 cursor-pointer touch-manipulation gap-1.5 rounded-xl text-xs font-bold md:h-9"
                >
                  <Compass className="size-3.5" aria-hidden="true" />
                  Jadikan asal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onOpenStationDetail(activeStation.id)}
                  className="h-10 flex-1 cursor-pointer touch-manipulation rounded-xl text-xs font-bold md:h-9"
                >
                  {currentIsBus
                    ? currentIsPlang
                      ? "Detail bus stop"
                      : "Detail halte"
                    : "Jadwal lengkap"}
                </Button>
              </div>
            );
          })()}

          {slides.length > 1 && (() => {
            const hasNext = safeIdx < slides.length - 1;
            const targetIdx = hasNext ? safeIdx + 1 : safeIdx - 1;
            const neighbor = slides[targetIdx];
            return (
              <div
                onTouchStart={handleChromeTouchStart}
                onTouchEnd={handleChromeTouchEnd}
                className="flex shrink-0 items-center justify-between gap-2 border-t border-border/50 bg-muted/25 px-3 py-0.5"
              >
                <div
                  role="tablist"
                  aria-label="Geser stasiun terdekat"
                  className="flex shrink-0 items-center gap-0.5"
                >
                  {slides.map((item, idx) => {
                    const active = idx === safeIdx;
                    return (
                      <button
                        key={item.station.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={`${item.station.name} (${formatDistanceLabel(item.meters)})`}
                        onClick={() => scrollToSlide(idx)}
                        className="group relative flex min-h-11 min-w-8 cursor-pointer touch-manipulation items-center justify-center after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] md:min-h-8 md:min-w-6 md:after:inset-0"
                      >
                        <span
                          className={`block h-1.5 rounded-full transition-colors duration-150 ${
                            active
                              ? "w-5 bg-primary"
                              : "w-1.5 bg-muted-foreground/35 group-hover:bg-muted-foreground/60"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                {neighbor && (
                  <button
                    type="button"
                    onClick={() => scrollToSlide(targetIdx)}
                    className="inline-flex min-h-10 min-w-0 cursor-pointer touch-manipulation items-center gap-1.5 rounded-lg px-1.5 py-1 text-2xs font-semibold text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground active:bg-muted md:min-h-8"
                  >
                    {!hasNext && <ChevronLeft className="size-3.5 shrink-0" aria-hidden="true" />}
                    <ModeRingBadge
                      mode={neighbor.station.mode}
                      lineId={neighbor.station.lines?.[0] || null}
                      size="2xs"
                    />
                    <span className="truncate text-foreground">{neighbor.station.name}</span>
                    {Number.isFinite(neighbor.meters) && (
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {formatDistanceLabel(neighbor.meters)}
                      </span>
                    )}
                    {hasNext && <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />}
                  </button>
                )}
              </div>
            );
          })()}
        </div>
      ) : null}
    </Card>
  );
}
