import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  Footprints,
  Navigation,
  Search,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ModeRingBadge,
  StationExtraCodePills,
  StationRingCluster,
} from "@/components/DetailPanels.jsx";
import {
  getLineVisual,
  formatDistanceLabel,
  getStationCodes,
  groupQuickOnboardByCorridor,
  normalize,
  runSearch,
  shortOnboardModeLabel,
} from "@/lib/transit.js";

export function formatQuickOnboardDirection(rawLabel) {
  const cleaned = String(rawLabel || "")
    .replace(/\barah\s+(utara|selatan|barat|timur)\b/gi, "$1")
    .replace(/^arah\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned ? `Arah ${cleaned}` : "Arah tujuan";
}

const QUICK_ONBOARD_MODE_FILTERS = [
  { id: "all", label: "Semua" },
  { id: "rail", label: "KRL/Rel" },
  { id: "brt", label: "BRT" },
  { id: "mikrotrans", label: "Mikrotrans" },
];

function matchesOnboardModeFilter(mode, filterId) {
  if (!filterId || filterId === "all") return true;
  if (filterId === "rail") {
    return (
      mode === "krl" ||
      mode === "mrt" ||
      mode === "lrt-jabodebek" ||
      mode === "lrt-jakarta" ||
      mode === "kalayang"
    );
  }
  if (filterId === "brt") {
    return (
      mode === "tj" ||
      mode === "tj-lintas" ||
      mode === "nonbrt" ||
      mode === "tjb" ||
      mode === "royaltrans" ||
      mode === "bsd"
    );
  }
  if (filterId === "mikrotrans") {
    return mode === "mikrotrans";
  }
  return true;
}

function matchesCorridorFilter(grp, normQuery) {
  if (!normQuery) return true;
  const vis = grp.line ? getLineVisual(grp.line, grp.line.mode) : null;
  const stopNames = (grp.longestOption?.stops || grp.selectedOption?.stops || [])
    .map((s) => s?.station?.name || "")
    .join(" ");
  const hay = normalize(
    `${vis?.code || ""} ${grp.line?.ref || ""} ${grp.lineName || ""} ${grp.lineId || ""} ${grp.corridorLabel || ""} ${(grp.termini || []).join(" ")} ${grp.nextStopName || ""} ${stopNames}`
  );
  return hay.includes(normQuery);
}

export default function QuickOnboardCard({
  quickOnboard,
  searchIndex,
  onClose,
  onSelectStation,
  onConfirm,
}) {
  const allSlides = useMemo(() => {
    if (Array.isArray(quickOnboard?.slides) && quickOnboard.slides.length > 0) {
      return quickOnboard.slides;
    }
    if (quickOnboard?.station) {
      return [
        {
          station: quickOnboard.station,
          meters: quickOnboard.meters,
          modeLabel: shortOnboardModeLabel(quickOnboard.station.mode),
          options: quickOnboard.options || [],
        },
      ];
    }
    return [];
  }, [quickOnboard]);

  const [modeFilter, setModeFilter] = useState("all");
  const showModeFilterPills = useMemo(() => {
    const buckets = new Set();
    for (const s of allSlides) {
      const m = s.station?.mode;
      if (matchesOnboardModeFilter(m, "rail")) buckets.add("rail");
      else if (matchesOnboardModeFilter(m, "brt")) buckets.add("brt");
      else if (matchesOnboardModeFilter(m, "mikrotrans")) buckets.add("mikrotrans");
    }
    return buckets.size > 1;
  }, [allSlides]);

  const slides = useMemo(() => {
    if (modeFilter === "all") return allSlides;
    return allSlides.filter((s) => matchesOnboardModeFilter(s.station?.mode, modeFilter));
  }, [allSlides, modeFilter]);

  const [slideIdx, setSlideIdx] = useState(0);
  const [showManualStation, setShowManualStation] = useState(false);
  const [manualQuery, setManualQuery] = useState("");
  const [filterQuery, setFilterQuery] = useState("");
  const listRef = useRef(null);
  const chromeSwipeRef = useRef(null);
  const snapTimerRef = useRef(null);
  const wheelLockRef = useRef(0);
  const firstSlideId = slides[0]?.station?.id || "";

  const clearDragStyle = () => {
    if (snapTimerRef.current !== null) {
      clearTimeout(snapTimerRef.current);
      snapTimerRef.current = null;
    }
    const el = listRef.current;
    if (el) {
      el.style.transform = "";
      el.style.transition = "";
    }
  };

  useEffect(() => clearDragStyle, []);

  useEffect(() => {
    clearDragStyle();
    setSlideIdx(0);
  }, [firstSlideId, slides.length, modeFilter]);

  useEffect(() => {
    if (!quickOnboard?.open) {
      clearDragStyle();
      setShowManualStation(false);
      setManualQuery("");
      setFilterQuery("");
      setModeFilter("all");
    }
  }, [quickOnboard?.open]);

  const safeIdx = Math.min(slideIdx, Math.max(0, slides.length - 1));
  const currentSlide = slides[safeIdx] || null;
  const activeStation = currentSlide?.station || null;
  const isManualMode = showManualStation || allSlides.length === 0;

  useEffect(() => {
    setFilterQuery("");
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [activeStation?.id]);

  const manualResults = useMemo(() => {
    if (!isManualMode || !manualQuery.trim()) return [];
    return runSearch(searchIndex, manualQuery, {
      type: "station",
      operationalOnly: true,
      limit: 8,
    });
  }, [isManualMode, searchIndex, manualQuery]);

  const allCorridorGroups = useMemo(() => {
    if (!currentSlide?.options?.length) return [];
    return groupQuickOnboardByCorridor(currentSlide.options);
  }, [currentSlide?.options]);

  const showCorridorSearch = allCorridorGroups.length >= 5 || Boolean(filterQuery.trim());

  const corridorGroups = useMemo(() => {
    if (!allCorridorGroups.length) return [];
    const nq = normalize(filterQuery);
    const filtered = nq
      ? allCorridorGroups.filter((grp) => matchesCorridorFilter(grp, nq))
      : allCorridorGroups;
    return filtered.slice().sort((a, b) => {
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
      if (Boolean(a.movedTowardNextStop) !== Boolean(b.movedTowardNextStop)) {
        return a.movedTowardNextStop ? -1 : 1;
      }
      if ((a.scheduleMatchScore || 0) !== (b.scheduleMatchScore || 0)) {
        return (b.scheduleMatchScore || 0) - (a.scheduleMatchScore || 0);
      }
      return 0;
    });
  }, [allCorridorGroups, filterQuery]);

  if (!quickOnboard?.open) return null;

  const stationCodes = activeStation ? getStationCodes(activeStation) : [];
  const goToSlide = (idx) => {
    if (slides.length <= 1) return;
    const clamped = Math.max(0, Math.min(slides.length - 1, idx));
    setSlideIdx(clamped);
    if (listRef.current) listRef.current.scrollTop = 0;
  };

  // Pointer Events: jalan untuk sentuhan, mouse (DevTools Responsive), dan pen dengan geseran visual real-time.
  const snapBackDragStyle = () => {
    const el = listRef.current;
    if (!el || !el.style.transform) {
      clearDragStyle();
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      clearDragStyle();
      return;
    }
    el.style.transition = "transform 160ms ease-out";
    el.style.transform = "translate3d(0px, 0, 0)";
    if (snapTimerRef.current !== null) clearTimeout(snapTimerRef.current);
    snapTimerRef.current = setTimeout(clearDragStyle, 170);
  };

  const handleSwipePointerDown = (e) => {
    if (slides.length <= 1 || isManualMode) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    clearDragStyle();
    chromeSwipeRef.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      axis: null,
      swiped: false,
    };
  };

  const handleSwipePointerMove = (e) => {
    const start = chromeSwipeRef.current;
    if (!start || start.id !== e.pointerId || slides.length <= 1 || isManualMode) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!start.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      start.axis = Math.abs(dx) > Math.abs(dy) * 1.25 ? "h" : "v";
    }
    if (start.axis !== "h") return;
    const el = listRef.current;
    if (!el) return;
    const atEdge = (safeIdx === 0 && dx > 0) || (safeIdx === slides.length - 1 && dx < 0);
    const visualDx = atEdge ? dx * 0.28 : Math.max(-110, Math.min(110, dx));
    el.style.transition = "none";
    el.style.transform = `translate3d(${Math.round(visualDx)}px, 0, 0)`;
  };

  const handleSwipePointerUp = (e) => {
    const start = chromeSwipeRef.current;
    if (!start || start.id !== e.pointerId || slides.length <= 1) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const targetIdx = dx < 0 ? safeIdx + 1 : safeIdx - 1;
    const canSwitch = targetIdx >= 0 && targetIdx < slides.length;
    if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy) * 1.3 || !canSwitch) {
      snapBackDragStyle();
      chromeSwipeRef.current = start.axis === "h" ? { ...start, swiped: true } : null;
      return;
    }
    // Tandai swipe agar klik di baris koridor tidak ikut memulai tracking.
    chromeSwipeRef.current = { ...start, swiped: true };
    clearDragStyle();
    goToSlide(targetIdx);
  };

  const handleSwipePointerCancel = () => {
    snapBackDragStyle();
    chromeSwipeRef.current = null;
  };

  const handleSwipeClickCapture = (e) => {
    if (chromeSwipeRef.current?.swiped) {
      e.preventDefault();
      e.stopPropagation();
    }
    chromeSwipeRef.current = null;
  };

  // Geser horizontal trackpad / Shift+scroll.
  const handleSwipeWheel = (e) => {
    if (slides.length <= 1) return;
    const dx = e.deltaX || (e.shiftKey ? e.deltaY : 0);
    if (Math.abs(dx) < 30 || Math.abs(dx) <= Math.abs(e.shiftKey ? 0 : e.deltaY)) return;
    const now = Date.now();
    if (now - wheelLockRef.current < 450) return;
    wheelLockRef.current = now;
    goToSlide(dx > 0 ? safeIdx + 1 : safeIdx - 1);
  };

  return (
    <Card
      size="sm"
      role="region"
      aria-label="Sudah di transportasi"
      onPointerDown={handleSwipePointerDown}
      onPointerMove={handleSwipePointerMove}
      onPointerUp={handleSwipePointerUp}
      onPointerCancel={handleSwipePointerCancel}
      onClickCapture={handleSwipeClickCapture}
      onWheel={handleSwipeWheel}
      className="flex max-h-[min(46dvh,370px)] flex-col gap-0 overflow-hidden rounded-3xl border border-border/80 bg-card/95 py-0 shadow-lg ring-0 backdrop-blur-md"
    >
      <div className="shrink-0 bg-muted/40">
        <CardHeader className="flex flex-row items-center justify-between gap-1.5 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            {activeStation && !quickOnboard.locating ? (
              stationCodes.length > 0 ? (
                <StationRingCluster station={activeStation} codes={stationCodes} size="xs" />
              ) : (
                <ModeRingBadge
                  mode={activeStation.mode}
                  lineId={activeStation.lines?.[0] || null}
                  size="xs"
                />
              )
            ) : (
              <span
                aria-hidden="true"
                className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary"
              >
                <Navigation
                  className={`size-4 fill-current ${quickOnboard.locating ? "animate-pulse" : ""}`}
                  aria-hidden="true"
                />
              </span>
            )}
            <div className="min-w-0">
              <CardTitle className="truncate text-sm font-extrabold text-foreground">
                {activeStation ? activeStation.name : "Sudah di transportasi"}
              </CardTitle>
              <p className="mt-0.5 flex min-w-0 items-center gap-1 text-2xs font-medium tabular-nums text-muted-foreground">
                <span className="inline-flex h-4 shrink-0 items-center gap-0.5 rounded-full bg-primary/12 px-1.5 text-3xs font-bold text-primary">
                  <Navigation className="size-2.5 fill-current" aria-hidden="true" />
                  Onboard
                </span>
                {currentSlide?.corridorBadge && (
                  <Badge
                    variant="secondary"
                    className="h-4 shrink-0 px-1.5 text-3xs font-bold text-primary"
                  >
                    {currentSlide.corridorBadge}
                  </Badge>
                )}
                {quickOnboard.locating ? (
                  <span className="truncate">Mendeteksi GPS…</span>
                ) : quickOnboard.transitStationName ? (
                  <span className="truncate">Transit · pilih arah</span>
                ) : currentSlide && Number.isFinite(currentSlide.meters) ? (
                  <>
                    <Footprints className="size-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{formatDistanceLabel(currentSlide.meters)}</span>
                  </>
                ) : (
                  <span className="truncate">Pilih titik transit</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            {!quickOnboard.locating && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Ganti titik transit manual"
                aria-pressed={showManualStation}
                title="Ganti stasiun / halte"
                onClick={() => {
                  setShowManualStation((v) => !v);
                  setManualQuery("");
                }}
                className={`size-10 cursor-pointer touch-manipulation rounded-full md:size-8 ${
                  showManualStation
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Search className="size-4 md:size-3.5" aria-hidden="true" />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Tutup panel sudah di transportasi"
              onClick={onClose}
              className="size-10 cursor-pointer touch-manipulation rounded-full text-muted-foreground hover:text-foreground md:size-8"
            >
              <X className="size-4 md:size-3.5" aria-hidden="true" />
            </Button>
          </div>
        </CardHeader>

        {!quickOnboard.locating && !isManualMode && (showCorridorSearch || showModeFilterPills) && (
          <div className="space-y-1.5 px-3 pb-2">
            {showCorridorSearch && (
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  aria-label="Filter koridor atau tujuan"
                  placeholder="Cari koridor atau tujuan…"
                  className="h-10 rounded-xl border-border/70 bg-background py-1 pr-9 pl-8 text-base md:h-8 md:text-sm"
                />
                {filterQuery && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Hapus filter koridor"
                    onClick={() => setFilterQuery("")}
                    className="absolute top-1/2 right-1 size-8 -translate-y-1/2 cursor-pointer touch-manipulation rounded-full text-muted-foreground hover:text-foreground md:size-7"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </Button>
                )}
              </div>
            )}
            {showModeFilterPills && (
              <div
                role="group"
                aria-label="Filter moda transportasi"
                className="ptj-no-scrollbar -my-1.5 flex items-center gap-1.5 overflow-x-auto py-1.5"
              >
                {QUICK_ONBOARD_MODE_FILTERS.map((mf) => {
                  const active = modeFilter === mf.id;
                  return (
                    <button
                      key={mf.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setModeFilter(mf.id)}
                      className={`relative h-7 shrink-0 cursor-pointer touch-manipulation rounded-full border px-2.5 text-2xs font-semibold transition-[color,background-color,border-color,scale] after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] active:scale-95 md:after:inset-0 ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border/70 bg-background/80 text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      {mf.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {!quickOnboard.locating && isManualMode && (
          <div className="px-3 pb-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="quickOnboardStationInput"
                type="search"
                value={manualQuery}
                onChange={(e) => setManualQuery(e.target.value)}
                aria-label="Pilih titik transit saat ini"
                placeholder="Ketik nama stasiun, halte, atau bus stop…"
                autoComplete="off"
                spellCheck={false}
                className="h-10 rounded-xl border-border/70 bg-background py-1 pr-9 pl-8 text-base md:h-8 md:text-sm"
              />
              {manualQuery && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Hapus pencarian titik transit"
                  onClick={() => setManualQuery("")}
                  className="absolute top-1/2 right-1 size-8 -translate-y-1/2 cursor-pointer touch-manipulation rounded-full text-muted-foreground hover:text-foreground md:size-7"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      <Separator className="shrink-0" />

      {quickOnboard.locating ? (
        <CardContent
          className="flex-1 min-h-0 space-y-2 overflow-y-auto overscroll-contain touch-pan-y px-3 py-2.5"
          role="status"
          aria-live="polite"
        >
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </CardContent>
      ) : (
        <>
          {quickOnboard.error && (
            <div className="shrink-0 px-3 pt-2">
              <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {quickOnboard.error}
              </p>
            </div>
          )}

          {isManualMode ? (
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-2.5">
              {manualQuery.trim() ? (
                manualResults.length > 0 ? (
                  <ul
                    role="listbox"
                    aria-label="Hasil pencarian titik transit"
                    className="space-y-1.5"
                  >
                    {manualResults.map((item) => (
                      <li key={`${item.type}-${item.id}`} role="option">
                        <button
                          type="button"
                          onClick={() => {
                            setShowManualStation(false);
                            setManualQuery("");
                            setModeFilter("all");
                            onSelectStation?.(item.id);
                          }}
                          className="flex min-h-11 w-full cursor-pointer touch-manipulation items-center gap-2.5 rounded-xl border border-border/70 bg-background/70 px-2.5 py-2 text-left text-xs transition-colors hover:bg-muted/60 active:bg-muted"
                        >
                          {item.codes?.length > 0 ? (
                            <StationRingCluster codes={item.codes} size="xs" />
                          ) : (
                            <ModeRingBadge
                              mode={item.mode}
                              lineId={item.primaryLineId}
                              size="xs"
                            />
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-bold text-foreground">
                              {item.name}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-2xs text-muted-foreground">
                              {item.codes?.length > 0 && (
                                <StationExtraCodePills
                                  codes={item.codes}
                                  maxVisible={3}
                                  className="shrink-0"
                                />
                              )}
                              <span className="min-w-0 truncate">{item.sub}</span>
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="rounded-xl border border-border/70 bg-muted/40 px-3 py-2.5 text-center text-xs text-muted-foreground">
                    Tidak ada hasil untuk{" "}
                    <span className="font-semibold text-foreground">“{manualQuery.trim()}”</span>.
                  </div>
                )
              ) : (
                <div className="rounded-xl border border-border/70 bg-muted/40 px-3 py-2.5 text-center text-xs text-muted-foreground">
                  Ketik nama stasiun, halte, atau bus stop untuk memilih manual.
                </div>
              )}
            </div>
          ) : slides.length === 0 ? (
            <div className="px-3 py-3 text-center">
              <p className="text-xs text-muted-foreground">
                Belum ada titik{" "}
                <span className="font-semibold text-foreground">
                  {QUICK_ONBOARD_MODE_FILTERS.find((m) => m.id === modeFilter)?.label || "moda ini"}
                </span>{" "}
                di sekitar lokasi saat ini.
              </p>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setModeFilter("all")}
                className="mt-2 h-8 cursor-pointer touch-manipulation rounded-full px-3 text-2xs font-semibold"
              >
                Tampilkan semua moda
              </Button>
            </div>
          ) : (
            <div
              ref={listRef}
              className="min-h-0 flex-1 select-none overflow-y-auto overscroll-contain touch-pan-y px-3 py-2"
            >
              {corridorGroups.length > 0 ? (
                <div className="space-y-1.5">
                  {corridorGroups.map((grp) => (
                    <button
                      key={grp.key}
                      type="button"
                      onClick={() =>
                        onConfirm?.(grp.selectedOption, null, {
                          shortTurnWarning: grp.shortTurnWarning,
                          shortTurnStopId: grp.shortTurnStopId,
                          corridorStops: grp.longestOption?.stops || null,
                        })
                      }
                      className="flex min-h-12 w-full cursor-pointer touch-manipulation flex-col gap-1 rounded-xl border border-border/70 bg-background/70 px-2.5 py-2 text-left transition-colors hover:bg-muted/60 active:bg-muted"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <ModeRingBadge
                            mode={grp.line?.mode || "krl"}
                            line={grp.line}
                            size="xs"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-xs font-bold leading-snug text-foreground">
                              {formatQuickOnboardDirection(grp.corridorLabel)}
                            </p>
                            <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-2xs text-muted-foreground">
                              <span className="flex min-w-0 items-center gap-1">
                                {grp.nextStopName && (
                                  <>
                                    <CornerDownRight
                                      className="size-3 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span className="sr-only">Berikutnya </span>
                                  </>
                                )}
                                <span className="min-w-0 truncate">
                                  {grp.nextStopName || grp.lineName}
                                </span>
                              </span>
                              {grp.movedTowardNextStop && (
                                <Badge
                                  variant="secondary"
                                  className="h-4 shrink-0 whitespace-nowrap px-1.5 text-3xs font-bold text-primary"
                                >
                                  Searah GPS
                                </Badge>
                              )}
                              {grp.scheduleMatchBadge && (
                                <Badge
                                  variant="secondary"
                                  className="h-4 shrink-0 whitespace-nowrap bg-primary/10 px-1.5 text-3xs font-bold text-primary"
                                >
                                  {grp.scheduleMatchBadge}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-2xs font-semibold text-primary">
                          <Navigation className="size-3.5 fill-current" aria-hidden="true" />
                          GPS
                        </span>
                      </div>

                      {grp.shortTurnWarning && (
                        <p className="flex items-center gap-1 text-2xs font-semibold leading-snug text-status-warn">
                          <AlertTriangle className="size-3 shrink-0" aria-hidden="true" />
                          <span>{grp.shortTurnWarning}</span>
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              ) : filterQuery.trim() ? (
                <div className="rounded-xl border border-border/70 bg-muted/40 px-3 py-2.5 text-center text-xs text-muted-foreground">
                  Tidak ada koridor cocok dengan{" "}
                  <span className="font-semibold text-foreground">“{filterQuery.trim()}”</span>{" "}
                  di {currentSlide?.station?.name}.
                </div>
              ) : (
                <div className="rounded-xl border border-border/70 bg-muted/40 px-3 py-2.5 text-center text-xs text-muted-foreground">
                  Belum ada keberangkatan aktif di sekitar {currentSlide?.station?.name} saat ini.
                </div>
              )}
            </div>
          )}

          {slides.length > 1 && (() => {
            const hasNext = safeIdx < slides.length - 1;
            const targetIdx = hasNext ? safeIdx + 1 : safeIdx - 1;
            const neighbor = slides[targetIdx];
            return (
              <div
                className="flex shrink-0 items-center justify-between gap-2 border-t border-border/50 bg-muted/25 px-3 py-0.5"
              >
                {slides.length > 4 ? (
                  <div className="flex shrink-0 items-center gap-0.5">
                    {safeIdx > 0 && (
                      <button
                        type="button"
                        aria-label="Titik transit sebelumnya"
                        onClick={() => goToSlide(safeIdx - 1)}
                        className="relative inline-flex size-9 cursor-pointer touch-manipulation items-center justify-center rounded-full text-muted-foreground transition-colors after:absolute after:-inset-1 after:content-[''] hover:bg-muted/70 hover:text-foreground active:bg-muted md:size-7 md:after:inset-0"
                      >
                        <ChevronLeft className="size-3.5" aria-hidden="true" />
                      </button>
                    )}
                    <span
                      aria-live="polite"
                      className="rounded-full bg-muted px-2 py-0.5 text-2xs font-bold tabular-nums text-muted-foreground"
                    >
                      {safeIdx + 1}/{slides.length}
                    </span>
                  </div>
                ) : (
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
                          onClick={() => goToSlide(idx)}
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
                )}

                {neighbor && (
                  <button
                    type="button"
                    onClick={() => goToSlide(targetIdx)}
                    className="inline-flex min-h-10 min-w-0 cursor-pointer touch-manipulation items-center gap-1.5 rounded-lg px-1.5 py-1 text-2xs font-semibold text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground active:bg-muted md:min-h-8"
                  >
                    {!hasNext && (
                      <ChevronLeft className="size-3.5 shrink-0" aria-hidden="true" />
                    )}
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
                    {hasNext && (
                      <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
            );
          })()}
        </>
      )}
    </Card>
  );
}
