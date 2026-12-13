import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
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
import { ModeRingBadge, StationRingCluster } from "@/components/DetailPanels.jsx";
import TransitSearchBox from "@/components/TransitSearchBox.jsx";
import {
  getLineVisual,
  getStationCodes,
  groupQuickOnboardByCorridor,
  normalize,
  shortOnboardModeLabel,
} from "@/lib/transit.js";

function formatDistanceLabel(meters) {
  if (!Number.isFinite(meters)) return "";
  if (meters >= 1000) {
    return `~${(meters / 1000).toFixed(1).replace(".", ",")} km`;
  }
  return `~${meters} m`;
}

export function formatQuickOnboardDirection(rawLabel) {
  const cleaned = String(rawLabel || "")
    .replace(/\barah\s+(utara|selatan|barat|timur)\b/gi, "$1")
    .replace(/^arah\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned ? `Arah ${cleaned}` : "Arah tujuan";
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
  const slides = useMemo(() => {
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

  const [slideIdx, setSlideIdx] = useState(0);
  const [showManualStation, setShowManualStation] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");
  const footerSwipeStartXRef = useRef(null);
  const firstSlideId = slides[0]?.station?.id || "";

  useEffect(() => {
    setSlideIdx(0);
  }, [firstSlideId, slides.length]);

  useEffect(() => {
    if (!quickOnboard?.open) {
      setShowManualStation(false);
      setFilterQuery("");
    }
  }, [quickOnboard?.open]);

  const safeIdx = Math.min(slideIdx, Math.max(0, slides.length - 1));
  const currentSlide = slides[safeIdx] || null;
  const activeStation = currentSlide?.station || null;

  useEffect(() => {
    setFilterQuery("");
  }, [activeStation?.id]);

  const corridorGroups = useMemo(() => {
    if (!currentSlide?.options?.length) return [];
    const grouped = groupQuickOnboardByCorridor(currentSlide.options);
    const nq = normalize(filterQuery);
    const filtered = nq ? grouped.filter((grp) => matchesCorridorFilter(grp, nq)) : grouped;
    return filtered.slice().sort((a, b) => {
      if (Boolean(a.movedTowardNextStop) !== Boolean(b.movedTowardNextStop)) {
        return a.movedTowardNextStop ? -1 : 1;
      }
      return 0;
    });
  }, [currentSlide?.options, filterQuery]);

  if (!quickOnboard?.open) return null;

  const stationCodes = activeStation ? getStationCodes(activeStation) : [];
  const goToSlide = (idx) => {
    if (slides.length <= 1) return;
    const clamped = Math.max(0, Math.min(slides.length - 1, idx));
    setSlideIdx(clamped);
  };

  const handleFooterTouchStart = (e) => {
    footerSwipeStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleFooterTouchEnd = (e) => {
    const startX = footerSwipeStartXRef.current;
    footerSwipeStartXRef.current = null;
    if (startX === null || slides.length <= 1) return;
    const endX = e.changedTouches?.[0]?.clientX ?? startX;
    const dx = endX - startX;
    if (Math.abs(dx) < 36) return;
    goToSlide(dx < 0 ? safeIdx + 1 : safeIdx - 1);
  };

  return (
    <Card
      size="sm"
      role="region"
      aria-label="Sudah di transportasi"
      className="flex h-[clamp(310px,46dvh,370px)] flex-col gap-0 overflow-hidden rounded-3xl border border-border/80 bg-card/95 py-0 shadow-lg ring-0 backdrop-blur-md"
    >
      <div className="shrink-0 bg-muted/40">
        <CardHeader className="flex flex-row items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {activeStation && !quickOnboard.locating ? (
              stationCodes.length > 0 ? (
                <StationRingCluster station={activeStation} codes={stationCodes} size="sm" />
              ) : (
                <ModeRingBadge
                  mode={activeStation.mode}
                  lineId={activeStation.lines?.[0] || null}
                  size="sm"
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
              <CardTitle className="truncate text-[13px] font-extrabold text-foreground">
                {activeStation ? activeStation.name : "Sudah di transportasi"}
              </CardTitle>
              <p className="truncate text-[11px] font-medium tabular-nums text-muted-foreground">
                {quickOnboard.locating
                  ? "Mendeteksi titik transit terdekat…"
                  : quickOnboard.transitStationName
                    ? "Transit · pilih arah lanjutan"
                    : currentSlide
                      ? `Sudah di transportasi${
                          Number.isFinite(currentSlide.meters)
                            ? ` · ${formatDistanceLabel(currentSlide.meters)}`
                            : ""
                        }`
                      : "Pilih stasiun, halte, atau plang saat ini"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {!quickOnboard.locating && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Ganti titik transit manual"
                aria-pressed={showManualStation}
                title="Ganti stasiun / halte"
                onClick={() => setShowManualStation((v) => !v)}
                className={`size-11 cursor-pointer touch-manipulation rounded-full md:size-8 ${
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
              className="size-11 cursor-pointer touch-manipulation rounded-full text-muted-foreground hover:text-foreground md:size-8"
            >
              <X className="size-4 md:size-3.5" aria-hidden="true" />
            </Button>
          </div>
        </CardHeader>

        {!quickOnboard.locating && activeStation && !showManualStation && (
          <div className="px-3.5 pb-2.5">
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
                placeholder="Cari koridor atau tujuan (mis. 9C, Manggarai)…"
                className="h-9 rounded-xl border-border/70 bg-background pr-8 pl-8 text-xs md:h-8"
              />
              {filterQuery && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Hapus filter koridor"
                  onClick={() => setFilterQuery("")}
                  className="absolute top-1/2 right-1 size-7 -translate-y-1/2 cursor-pointer rounded-full text-muted-foreground hover:text-foreground"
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
          className="flex-1 min-h-0 space-y-2 overflow-y-auto overscroll-contain touch-pan-y px-3.5 py-3"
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
            <div className="shrink-0 px-3.5 pt-2.5">
              <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {quickOnboard.error}
              </p>
            </div>
          )}

          {(!activeStation || showManualStation) && (
            <div className="shrink-0 border-b border-border/50 px-3.5 py-2.5">
              <TransitSearchBox
                id="quickOnboardStationInput"
                label="Pilih titik transit saat ini"
                placeholder="Ketik nama stasiun, halte, atau plang…"
                filterType="station"
                operationalOnly
                limit={6}
                valueLabel={activeStation?.name || ""}
                searchIndex={searchIndex}
                inputClassName="h-10 bg-background text-xs md:h-9"
                onSelect={(picked) => {
                  setShowManualStation(false);
                  onSelectStation?.(picked.id);
                }}
                onClear={() => setShowManualStation(true)}
              />
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-3.5 py-2.5">
            {currentSlide ? (
              corridorGroups.length > 0 ? (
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
                          <ModeRingBadge mode={grp.line?.mode || "krl"} line={grp.line} size="xs" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-xs font-bold text-foreground">
                                {formatQuickOnboardDirection(grp.corridorLabel)}
                              </span>
                              {grp.movedTowardNextStop && (
                                <Badge
                                  variant="secondary"
                                  className="h-4 shrink-0 px-1.5 text-[10px] font-bold text-primary"
                                >
                                  Searah GPS
                                </Badge>
                              )}
                            </div>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {grp.nextStopName ? `Berikutnya: ${grp.nextStopName}` : grp.lineName}
                              {grp.nextStopName && grp.lineName
                                ? ` · ${grp.lineName.replace("Commuter Line ", "")}`
                                : ""}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-primary">
                          <Navigation className="size-3.5 fill-current" aria-hidden="true" />
                          GPS
                        </span>
                      </div>

                      {grp.shortTurnWarning && (
                        <p className="flex items-center gap-1 text-[11px] font-semibold leading-snug text-status-warn">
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
                  <span className="font-semibold text-foreground">“{filterQuery.trim()}”</span> di{" "}
                  {activeStation.name}.
                </div>
              ) : (
                <div className="rounded-xl border border-border/70 bg-muted/40 px-3 py-2.5 text-center text-xs text-muted-foreground">
                  Belum ada keberangkatan aktif di sekitar {activeStation.name} saat ini.
                </div>
              )
            ) : null}
          </div>

          {slides.length > 1 && (() => {
            const hasNext = safeIdx < slides.length - 1;
            const targetIdx = hasNext ? safeIdx + 1 : safeIdx - 1;
            const neighbor = slides[targetIdx];
            return (
              <div
                onTouchStart={handleFooterTouchStart}
                onTouchEnd={handleFooterTouchEnd}
                className="flex shrink-0 touch-pan-x items-center justify-between gap-2 border-t border-border/50 bg-muted/25 px-3.5 py-1.5"
              >
                <div
                  role="tablist"
                  aria-label="Geser stasiun terdekat"
                  className="flex shrink-0 items-center gap-1.5"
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
                        className={`h-1.5 cursor-pointer touch-manipulation rounded-full transition-all ${
                          active
                            ? "w-5 bg-primary"
                            : "w-1.5 bg-muted-foreground/35 hover:bg-muted-foreground/60"
                        }`}
                      />
                    );
                  })}
                </div>

                {neighbor && (
                  <button
                    type="button"
                    onClick={() => goToSlide(targetIdx)}
                    className="inline-flex min-h-8 min-w-0 cursor-pointer touch-manipulation items-center gap-1.5 rounded-lg px-1.5 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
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
                      <span className="shrink-0 tabular-nums opacity-80">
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
