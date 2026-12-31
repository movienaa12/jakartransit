import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  Crosshair,
  Footprints,
  LocateFixed,
  Navigation,
  Pause,
  Play,
  Radio,
  Repeat,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Square,
  Ticket,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BsdLinkNotice,
  DEPARTURE_PERIODS,
  ModeIcon,
  ModeRingBadge,
  PeriodFilterTabs,
  PlatformBadge,
  TransitLineRings,
} from "@/components/DetailPanels.jsx";
import TransitSearchBox from "@/components/TransitSearchBox.jsx";
import {
  buildPidsRouteStripWindow,
  canSplitTransferAtStop,
  estimateRouteFare,
  formatRupiah,
  getLineDisplayName,
  getLineVisual,
  getStationCodes,
  getTrackingStopStatus,
  getTrackingTripId,
  isBusMode,
  isDepartureMissed,
  isSchedulePeriod,
  matchesSchedulePeriod,
  SCHEDULE_PERIOD_RANGES,
} from "@/lib/transit.js";

const SPEED_TAG_META = {
  fastest: {
    label: "Tercepat",
    variant: "default",
    className: "h-5 rounded-full bg-primary px-2 text-2xs font-bold text-primary-foreground",
  },
  earliest_arrival: {
    label: "Paling awal",
    variant: "default",
    className: "h-5 rounded-full bg-primary px-2 text-2xs font-bold text-primary-foreground",
  },
  shortest_ride: {
    label: "Tersingkat",
    variant: "outline",
    className:
      "h-5 rounded-full border border-primary/35 bg-accent px-2 text-2xs font-bold text-accent-foreground",
  },
  slowest: {
    label: "Alternatif",
    variant: "secondary",
    className:
      "h-5 rounded-full border border-border/80 bg-muted px-2 text-2xs font-bold text-muted-foreground",
  },
};

function formatDuration(mins) {
  const m = Math.max(1, Math.round(mins || 0));
  if (m < 60) return `${m} mnt`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h} jam ${rem} mnt` : `${h} jam`;
}

function StopRing({ line, stop, size = "xs" }) {
  const allCodes = getStationCodes(stop);
  const primary = allCodes.find((c) => c.lineId === line.id) || allCodes[0] || null;
  if (primary) {
    return (
      <ModeRingBadge
        mode={primary.mode}
        line={primary.lineId === line.id ? line : undefined}
        lineId={primary.lineId}
        stationPrefix={primary.prefix}
        stationNumber={primary.number}
        size={size}
      />
    );
  }
  const vis = getLineVisual(line, line.mode);
  return (
    <span
      aria-hidden="true"
      style={vis.varName ? { borderColor: `var(${vis.varName})` } : undefined}
      className={`size-3 shrink-0 rounded-full border-2 bg-card ${vis.borderClass}`}
    />
  );
}

function getOtherStationCodes(stop, lineId) {
  const allCodes = getStationCodes(stop);
  const primary = allCodes.find((c) => c.lineId === lineId) || allCodes[0] || null;
  return primary ? allCodes.filter((c) => c.lineId !== primary.lineId) : [];
}

function TransferConnector({
  stationName,
  waitMinutes,
  isContinuation,
  isMissed = false,
  nextMorningDepartTime = null,
  onResetSplit,
}) {
  const showWarn = isMissed || Boolean(nextMorningDepartTime);
  return (
    <div className="flex items-center gap-3 py-2">
      <div className="flex w-8 shrink-0 flex-col items-center" aria-hidden="true">
        <span
          className={`flex size-6 items-center justify-center rounded-full border border-dashed ${
            showWarn
              ? "border-status-warn/60 bg-status-warn/15 text-status-warn"
              : "border-border bg-muted/60 text-muted-foreground"
          }`}
        >
          <Repeat className="size-3" />
        </span>
      </div>
      <div
        className={`flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl px-2.5 py-1.5 text-2xs ${
          showWarn
            ? "border border-status-warn/35 bg-status-warn/10"
            : "bg-muted/35"
        }`}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-bold text-foreground">Transit di {stationName}</span>
          {waitMinutes > 0 && !nextMorningDepartTime && (
            <span className="font-semibold tabular-nums text-muted-foreground">
              · tunggu ~{formatDuration(waitMinutes)}
            </span>
          )}
          {nextMorningDepartTime && (
            <span className="rounded-md bg-status-warn/15 px-1.5 py-0.5 text-3xs font-bold tabular-nums text-status-warn">
              Kereta terakhir lewat · besok {nextMorningDepartTime}
            </span>
          )}
          {!nextMorningDepartTime && isMissed && (
            <span className="rounded-md bg-status-warn/15 px-1.5 py-0.5 text-3xs font-bold text-status-warn">
              Sudah berangkat
            </span>
          )}
          {isContinuation && (
            <Badge
              variant="outline"
              className="h-5 border-border/80 bg-card px-1.5 text-3xs font-semibold text-muted-foreground"
            >
              Tanpa keluar gate
            </Badge>
          )}
        </div>
        {onResetSplit && (
          <button
            type="button"
            onClick={onResetSplit}
            className="-my-1 inline-flex min-h-9 shrink-0 cursor-pointer touch-manipulation items-center gap-1 rounded-md px-1.5 text-2xs font-bold text-primary hover:underline md:min-h-6"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            <span>Batal pindah</span>
          </button>
        )}
      </div>
    </div>
  );
}

function RouteLegItem({
  leg,
  legFare,
  isFirstRide = false,
  showOriginWait = false,
  hideContinuationFare = false,
  defaultExpanded = false,
  onPickBackup,
  onSplitAtStop,
  onSelectStation,
  onSelectLine,
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  useEffect(() => {
    if (defaultExpanded) setExpanded(true);
  }, [defaultExpanded]);

  if (leg.type === "walk") {
    return (
      <div className="flex items-start gap-3 py-3">
        <div
          aria-hidden="true"
          className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed border-border bg-muted/60 text-muted-foreground"
        >
          <Footprints className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-foreground">Jalan kaki transit</p>
            <div className="flex shrink-0 items-center gap-1.5">
              {leg.departTime && leg.arriveTime && (
                <span className="text-2xs font-semibold tabular-nums text-muted-foreground">
                  {leg.departTime}–{leg.arriveTime}
                </span>
              )}
              <Badge variant="secondary" className="h-5 shrink-0 px-2 text-2xs font-bold tabular-nums">
                {leg.minutes} mnt
              </Badge>
            </div>
          </div>
          <p className="mt-1 break-words text-xs text-muted-foreground">
            ~{leg.meters} m · {leg.from.name} → {leg.to.name}
          </p>
        </div>
      </div>
    );
  }

  const vis = getLineVisual(leg.line, leg.line.mode);
  const firstStop = leg.stops[0];
  const lastStop = leg.stops[leg.stops.length - 1];
  const middleStops = leg.stops.slice(1, -1);
  const stopTimes = leg.stopTimes || [];
  const firstTime = stopTimes[0]?.time || leg.departTime;
  const lastTime = stopTimes[leg.stops.length - 1]?.time || leg.arriveTime;
  const showWaitPill = isFirstRide && showOriginWait && leg.waitMinutes > 0;
  const showLegFareBadge = Boolean(legFare && !(legFare.isContinuation && hideContinuationFare));
  const hasMetaRow = Boolean(
    leg.trainId || leg.trainDest || leg.isFullRacket || showWaitPill || showLegFareBadge
  );

  return (
    <div className="flex items-stretch gap-3 py-3.5">
      {/* Kolom Timeline Vertikal */}
      <div className="flex w-8 shrink-0 flex-col items-center">
        <ModeRingBadge mode={leg.line.mode} line={leg.line} size="sm" />
        <span
          aria-hidden="true"
          style={vis.varName ? { backgroundColor: `var(${vis.varName})` } : undefined}
          className={`my-1.5 w-[3px] flex-1 rounded-full opacity-70 ${vis.bgClass}`}
        />
        <span
          aria-hidden="true"
          style={vis.varName ? { borderColor: `var(${vis.varName})` } : undefined}
          className={`mb-0.5 size-3 shrink-0 rounded-full border-2 bg-card ${vis.borderClass}`}
        />
      </div>

      {/* Detail Segmen Perjalanan */}
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectLine(leg.line.id)}
            className="min-w-0 cursor-pointer break-words text-left text-sm font-extrabold text-foreground transition-colors hover:text-primary hover:underline"
          >
            {getLineDisplayName(leg.line)}
          </button>
          <Badge variant="secondary" className="h-5 shrink-0 px-2 text-2xs font-extrabold tabular-nums">
            ~{leg.minutes} mnt
          </Badge>
        </div>

        {/* Metadata ringkas 1 baris: nomor kereta, arah, & tarif segmen (tanpa ulang jam naik) */}
        {hasMetaRow && (
          <div className="flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground">
            {leg.trainId && (
              <span className="rounded-md bg-muted px-1.5 py-0.5 font-bold tabular-nums text-foreground">
                KA {leg.trainId}
              </span>
            )}
            {leg.trainDest && (
              <span className="truncate font-medium text-muted-foreground">
                Arah {leg.trainDest}
                {leg.trainVia ? ` · ${leg.trainVia}` : ""}
              </span>
            )}
            {leg.isFullRacket && (
              <Badge variant="outline" className="h-5 border-border bg-card px-1.5 text-3xs font-bold">
                Full Racket
              </Badge>
            )}
            {showLegFareBadge && (
              legFare.isContinuation ? (
                <Badge
                  variant="outline"
                  className="h-5 border-border/80 bg-muted/40 px-2 text-3xs font-semibold text-muted-foreground"
                >
                  1 tarif KRL · tanpa keluar gate
                </Badge>
              ) : (
                <Badge
                  variant={legFare.info.isFree ? "default" : "secondary"}
                  className="h-5 gap-1 px-2 text-3xs font-bold tabular-nums"
                >
                  <Ticket className="size-3" aria-hidden="true" />
                  {legFare.fareLabel}
                  {legFare.periodTag ? ` · ${legFare.periodTag}` : ""}
                </Badge>
              )
            )}
            {showWaitPill && (
              <span className="ml-auto shrink-0 font-semibold tabular-nums text-muted-foreground">
                tunggu {leg.waitMinutes} mnt
              </span>
            )}
          </div>
        )}

        <div className="space-y-1.5 text-xs">
          {/* Stasiun Naik */}
          <button
            type="button"
            onClick={() => onSelectStation(firstStop.id)}
            className="flex min-h-11 w-full cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-xl bg-muted/50 px-2.5 py-1.5 text-left transition-colors hover:bg-muted active:bg-muted/90 md:min-h-10"
          >
            <span className="flex min-w-0 items-center gap-2 font-semibold text-foreground">
              <StopRing line={leg.line} stop={firstStop} size="xs" />
              <span className="min-w-0">
                <span className="block break-words">Naik di {firstStop.name}</span>
                <TransitLineRings
                  codes={getOtherStationCodes(firstStop, leg.line.id)}
                  maxVisible={4}
                  showLabel={false}
                  className="mt-0.5"
                />
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              {leg.platform && <PlatformBadge platform={leg.platform} size="sm" />}
              <span className="font-extrabold tabular-nums text-primary">
                {firstTime || "Naik"}
              </span>
            </span>
          </button>

          {/* Daftar Pilihan Kereta (stabil tanpa muncul-hilang; badge Dipilih berpindah di tempat) */}
          {(() => {
            const anchorOpts =
              Array.isArray(leg.anchorOptions) && leg.anchorOptions.length > 1
                ? leg.anchorOptions.slice(0, 4)
                : [];
            if (!anchorOpts.length || !onPickBackup) return null;
            const isOptionSelected = (opt) =>
              opt.departSec === leg.departSec &&
              (!opt.trainId || !leg.trainId || String(opt.trainId) === String(leg.trainId));

            return (
              <div className="overflow-hidden rounded-xl border border-border/70 bg-card">
                <div className="border-b border-border/50 bg-muted/35 px-2.5 py-1 text-2xs font-semibold text-muted-foreground">
                  Jika terlewat / penuh, pilih kereta lain
                </div>
                <div className="divide-y divide-border/50">
                  {anchorOpts.map((alt) => {
                    const selected = isOptionSelected(alt);
                    const isEarlier = !alt.isBase && alt.deltaMinutes < 0;
                    const isClose = !alt.isBase && alt.deltaMinutes > 0 && alt.deltaMinutes <= 6;
                    const shortDest = String(alt.trainDest || "")
                      .replace(/^(?:Stasiun|Halte|Terminal|Term\.)\s+/i, "")
                      .trim();
                    const viaAndPlat = [alt.via, alt.platform].filter(Boolean).join(" · ");
                    const subText = alt.shortTurnStopName
                      ? `${viaAndPlat ? `${viaAndPlat} · ` : ""}Transit di ${alt.shortTurnStopName}`
                      : viaAndPlat
                        ? `${viaAndPlat}${alt.crossBranch ? " · pindah sebelum JNG" : ""}`
                        : "";
                    const needsMidTransfer = Boolean(alt.crossBranch || alt.shortTurnStopName);
                    return (
                      <button
                        key={`${alt.departSec}-${alt.trainId || alt.trainDest}`}
                        type="button"
                        aria-pressed={selected}
                        aria-label={
                          selected
                            ? `Keberangkatan ${alt.departTime}${
                                shortDest ? ` arah ${shortDest}` : ""
                              } sedang dipilih`
                            : `Ganti ke keberangkatan ${alt.departTime}${
                                shortDest ? ` arah ${shortDest}` : ""
                              }${subText ? `, ${subText}` : ""}`
                        }
                        onClick={() => !selected && onPickBackup(alt)}
                        className={`flex min-h-11 w-full touch-manipulation items-center justify-between gap-2 border-l-2 px-2.5 py-1.5 text-left transition-colors md:min-h-8 ${
                          selected
                            ? "cursor-default border-l-primary bg-accent/55"
                            : "cursor-pointer border-l-transparent hover:bg-muted/60 active:bg-muted"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0 font-extrabold tabular-nums text-primary">
                            {alt.departTime}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-foreground">
                              {shortDest || "Keberangkatan berikutnya"}
                            </span>
                            {subText && (
                              <span
                                className={`block truncate text-3xs ${
                                  needsMidTransfer
                                    ? "font-semibold text-primary"
                                    : "font-medium text-muted-foreground"
                                }`}
                              >
                                {subText}
                              </span>
                            )}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1">
                          {selected ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-primary px-1.5 py-0.5 text-3xs font-bold text-primary-foreground">
                              <CheckCircle2 className="size-3" aria-hidden="true" />
                              <span>Dipilih</span>
                            </span>
                          ) : (
                            <>
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-3xs font-bold tabular-nums ${
                                  isClose || isEarlier
                                    ? "bg-accent text-accent-foreground"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {alt.isBase
                                  ? "Terdekat"
                                  : isEarlier
                                    ? `-${Math.abs(alt.deltaMinutes)} mnt`
                                    : `+${alt.deltaMinutes} mnt`}
                              </span>
                              <ChevronRight
                                className="size-3.5 text-muted-foreground/70"
                                aria-hidden="true"
                              />
                            </>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Daftar Pemberhentian Tengah + Estimasi Jam Tiap Stasiun + Opsi Turun & Pindah */}
          {middleStops.length > 0 && (
            <div className="pl-1">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((v) => !v)}
                className="inline-flex min-h-11 cursor-pointer touch-manipulation items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:bg-muted/80 md:min-h-8"
              >
                <ChevronDown
                  className={`size-3.5 transition-transform duration-200 ease-out motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
                Melewati {middleStops.length} pemberhentian
              </button>
              {(() => {
                const showSplitCol = Boolean(
                  onSplitAtStop &&
                    leg.scheduleSource !== "est" &&
                    middleStops.some((s) => canSplitTransferAtStop(leg.line?.id, s))
                );
                return (
                  <div
                    aria-hidden={!expanded}
                    inert={!expanded}
                    className={`grid transition-[grid-template-rows,opacity] motion-reduce:transition-none ${
                      expanded
                        ? "grid-rows-[1fr] opacity-100 duration-200 ease-out"
                        : "grid-rows-[0fr] opacity-0 duration-150 ease-in"
                    }`}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <ul className="mt-1 ml-2 space-y-1 border-l-2 border-border pl-2.5 text-xs">
                        {middleStops.map((s, idx) => {
                          const stTime = stopTimes[idx + 1];
                          const canSplitHere = showSplitCol && canSplitTransferAtStop(leg.line?.id, s);
                          return (
                            <li key={s.id} className="flex items-center gap-1.5 break-words">
                              <button
                                type="button"
                                onClick={() => onSelectStation(s.id)}
                                className="flex min-h-11 min-w-0 flex-1 cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground active:bg-muted md:min-h-8 md:py-1"
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <StopRing line={leg.line} stop={s} size="xs" />
                                  <span className="min-w-0">
                                    <span className="block truncate font-medium text-foreground">
                                      {s.name}
                                    </span>
                                    <TransitLineRings
                                      codes={getOtherStationCodes(s, leg.line.id)}
                                      maxVisible={4}
                                      showLabel={false}
                                      className="mt-0.5"
                                    />
                                  </span>
                                </span>
                                {stTime?.time && (
                                  <span className="shrink-0 text-2xs font-semibold tabular-nums text-muted-foreground">
                                    {stTime.exact ? stTime.time : `~${stTime.time}`}
                                  </span>
                                )}
                              </button>
                              {showSplitCol && (
                                <button
                                  type="button"
                                  disabled={!canSplitHere}
                                  aria-label={
                                    canSplitHere
                                      ? `Turun dan pindah kereta di ${s.name}`
                                      : `Pindah kereta tidak tersedia di ${s.name}`
                                  }
                                  onClick={() => canSplitHere && onSplitAtStop(idx + 1, s)}
                                  className={`inline-flex min-h-10 shrink-0 touch-manipulation items-center rounded-full border px-2.5 text-3xs font-bold transition-[color,background-color,border-color,scale] md:min-h-7 ${
                                    canSplitHere
                                      ? "cursor-pointer border-border/80 bg-card text-foreground hover:border-primary/40 hover:bg-accent/60 hover:text-accent-foreground active:scale-95"
                                      : "cursor-not-allowed border-border/50 bg-muted/40 text-muted-foreground/60"
                                  }`}
                                >
                                  Pindah
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Stasiun Turun */}
          <button
            type="button"
            onClick={() => onSelectStation(lastStop.id)}
            className="flex min-h-11 w-full cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-xl bg-muted/50 px-2.5 py-1.5 text-left transition-colors hover:bg-muted active:bg-muted/90 md:min-h-10"
          >
            <span className="flex min-w-0 items-center gap-2 font-semibold text-foreground">
              <StopRing line={leg.line} stop={lastStop} size="xs" />
              <span className="min-w-0">
                <span className="block break-words">Turun di {lastStop.name}</span>
                <TransitLineRings
                  codes={getOtherStationCodes(lastStop, leg.line.id)}
                  maxVisible={4}
                  showLabel={false}
                  className="mt-0.5"
                />
              </span>
            </span>
            <span className="shrink-0 font-extrabold tabular-nums text-foreground">
              {lastTime ? (stopTimes[leg.stops.length - 1]?.exact ? lastTime : `~${lastTime}`) : "Turun"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

const HARI_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BULAN_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const TRANSFER_BUFFERS = [
  { min: 3, label: "Normal" },
  { min: 15, label: "15 mnt" },
  { min: 30, label: "30 mnt" },
  { min: 60, label: "1 jam" },
  { min: 120, label: "2 jam" },
];

function formatPlanDate(iso, todayIso, tomorrowIso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return { label: "Hari ini", shortDate: "", dayType: null };
  }
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const shortDate = `${HARI_SHORT[dow]}, ${d} ${BULAN_SHORT[m - 1]}`;
  const dayType = dow === 0 || dow === 6 ? "Akhir pekan" : "Hari kerja";
  if (iso === todayIso) return { label: "Hari ini", shortDate, dayType };
  if (iso === tomorrowIso) return { label: "Besok", shortDate, dayType };
  return { label: shortDate, shortDate, dayType };
}

function shortPidsStopName(name) {
  return String(name || "")
    .replace(/^(?:Stasiun|Halte|Terminal|Term\.)\s+/i, "")
    .trim();
}

export function MiniPidsRouteStrip({
  session,
  progress,
  stationById = {},
  isStoppedAtStation = false,
  compact = false,
  className = "",
}) {
  const win = buildPidsRouteStripWindow(session, progress, { maxStops: compact ? 4 : 5 });
  if (!win || !win.items.length) return null;

  const isStalled = Boolean(progress?.isStalled);
  const vis = win.line ? getLineVisual(win.line, win.line.mode) : null;
  const lineBgStyle = vis?.varName ? { backgroundColor: `var(${vis.varName})` } : undefined;
  const lineBorderStyle = vis?.varName ? { borderColor: `var(${vis.varName})` } : undefined;
  const count = win.items.length;

  return (
    <div
      role="region"
      aria-label="Strip progres pemberhentian"
      className={`overflow-hidden rounded-xl border border-border/70 bg-card/90 ${
        compact ? "px-2 py-2" : "px-2.5 py-2.5"
      } ${className}`}
    >
      <div
        className="grid items-start"
        style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      >
        {win.items.map((item, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === count - 1;
          const isPassed = item.status === "passed";
          const isCurrent = item.status === "current";
          const isNext = item.status === "next";
          const leftPassed = isPassed || isCurrent;
          const rightPassed = isPassed;
          const stObj = item.station || stationById[item.stationId] || null;
          const transitCodes = stObj
            ? getStationCodes(stObj).filter((c) => c.lineId !== item.lineId)
            : [];
          const showRings =
            transitCodes.length > 0 && (item.isTransfer || !isPassed);
          const label = shortPidsStopName(item.stationName);

          return (
            <div
              key={`${item.stationId}-${item.index}`}
              className="flex min-w-0 flex-col items-center px-0.5"
            >
              {/* Jalur linear + simpul pemberhentian */}
              <div className="relative flex h-5 w-full items-center justify-center">
                {!isFirst && (
                  <span
                    aria-hidden="true"
                    style={!leftPassed ? lineBgStyle : undefined}
                    className={`absolute top-1/2 right-1/2 left-0 h-[2.5px] -translate-y-1/2 ${
                      leftPassed
                        ? "bg-muted-foreground/30"
                        : vis?.bgClass || "bg-primary/60"
                    }`}
                  />
                )}
                {!isLast && (
                  <span
                    aria-hidden="true"
                    style={!rightPassed ? lineBgStyle : undefined}
                    className={`absolute top-1/2 right-0 left-1/2 h-[2.5px] -translate-y-1/2 ${
                      rightPassed
                        ? "bg-muted-foreground/30"
                        : vis?.bgClass || "bg-primary/60"
                    }`}
                  />
                )}

                {isCurrent ? (
                  <span
                    aria-current="step"
                    className="relative z-10 flex size-3.5 items-center justify-center"
                  >
                    {!progress?.isArrived && !isStalled && (
                      <span
                        aria-hidden="true"
                        className="absolute inline-flex size-full animate-ping rounded-full bg-primary/45 motion-reduce:animate-none"
                      />
                    )}
                    <span
                      className={`relative inline-flex size-3 rounded-full border-2 border-card shadow-2xs ${
                        isStalled
                          ? "bg-status-warn"
                          : isStoppedAtStation
                            ? "bg-primary ring-2 ring-primary/35"
                            : "bg-primary"
                      }`}
                    />
                  </span>
                ) : isPassed ? (
                  <span
                    aria-hidden="true"
                    className="relative z-10 size-2 rounded-full bg-muted-foreground/45"
                  />
                ) : item.isDestination ? (
                  <span
                    aria-hidden="true"
                    className="relative z-10 size-2.5 rounded-full border-2 border-destructive bg-card"
                  />
                ) : isNext ? (
                  <span
                    aria-hidden="true"
                    className="relative z-10 size-2.5 rounded-full border-2 border-primary bg-card"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    style={lineBorderStyle}
                    className={`relative z-10 size-2 rounded-full border-2 bg-card ${
                      vis?.borderClass || "border-primary/60"
                    }`}
                  />
                )}
              </div>

              {/* Nama pemberhentian rata horizontal (tanpa teks miring) */}
              <span
                title={item.stationName}
                className={`mt-1 line-clamp-2 w-full text-center text-3xs leading-tight break-words ${
                  isCurrent
                    ? "font-extrabold text-primary"
                    : isNext
                      ? "font-bold text-foreground"
                      : isPassed
                        ? "font-medium text-muted-foreground/70"
                        : "font-medium text-muted-foreground"
                }`}
              >
                {label}
              </span>

              {/* Ikon transit mini di simpul transit */}
              {showRings && (
                <TransitLineRings
                  codes={transitCodes}
                  maxVisible={2}
                  showLabel={false}
                  className="mt-1 justify-center gap-0.5"
                />
              )}
            </div>
          );
        })}
      </div>

      {win.remainingAfterWindow > 0 && (
        <p className="mt-1.5 border-t border-border/50 pt-1 text-right text-3xs font-medium tabular-nums text-muted-foreground">
          +{win.remainingAfterWindow} lagi menuju {win.isTransferEnd ? "transit " : ""}
          {shortPidsStopName(win.destinationName)}
        </p>
      )}
    </div>
  );
}

export function HubTransitSwipeCard({
  station,
  arrivalTime = null,
  arrivalLabel = null,
  walkMinutes = null,
  showCatchStatus = false,
  groups = [],
  onSelectOption,
  onOpenMore,
  compact = false,
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const trackRef = useRef(null);
  const scrollLockRef = useRef({ locked: false, timer: null, onEnd: null });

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
    setActiveIdx(0);
    if (trackRef.current) trackRef.current.scrollLeft = 0;
  }, [station?.id]);

  useEffect(() => {
    if (activeIdx >= groups.length && groups.length > 0) {
      releaseScrollLock();
      setActiveIdx(0);
      if (trackRef.current) trackRef.current.scrollLeft = 0;
    }
  }, [activeIdx, groups.length]);

  if (!station) return null;

  const safeIdx = Math.min(activeIdx, Math.max(0, groups.length - 1));
  const activeGroup = groups[safeIdx] || null;
  const moreStation = activeGroup?.station || station;

  const handleSelectTab = (idx) => {
    setActiveIdx(idx);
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
      left: idx * el.clientWidth,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  const handleTrackScroll = () => {
    if (scrollLockRef.current.locked) return;
    const el = trackRef.current;
    if (!el || el.clientWidth <= 0) return;
    const nextIdx = Math.max(0, Math.min(groups.length - 1, Math.round(el.scrollLeft / el.clientWidth)));
    if (nextIdx !== activeIdx) setActiveIdx(nextIdx);
  };

  return (
    <div
      className={
        compact
          ? "mt-2.5 border-t border-border/60 pt-2"
          : "space-y-2 rounded-2xl border border-border/70 bg-muted/25 px-3 py-2.5"
      }
    >
      <div className={`flex items-center justify-between gap-2 ${compact ? "mb-1.5" : "text-xs"}`}>
        <span
          className={`flex min-w-0 flex-1 flex-wrap items-center gap-x-1 gap-y-0.5 leading-snug tabular-nums ${
            compact
              ? "text-2xs font-semibold text-muted-foreground"
              : "font-semibold text-foreground"
          }`}
        >
          <Repeat
            className={compact ? "size-3 shrink-0 text-primary" : "size-3.5 shrink-0 text-primary"}
            aria-label={compact ? "Lanjutan" : undefined}
            aria-hidden={!compact || undefined}
          />
          <span className="min-w-0 truncate">
            {compact ? "" : "Lanjutan · "}
            {String(station.name || "").replace(/^(?:Stasiun|Halte|Terminal|Term\.)\s+/i, "")}
            {arrivalLabel ? ` · ${arrivalLabel}` : arrivalTime ? ` · ~${arrivalTime}` : ""}
          </span>
          {Number.isFinite(walkMinutes) && walkMinutes > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-muted-foreground">
              <span aria-hidden="true">·</span>
              <Footprints className="size-3 shrink-0" aria-hidden="true" />
              <span>{walkMinutes} mnt</span>
            </span>
          )}
        </span>
        <button
          type="button"
          onClick={() => onOpenMore?.(moreStation)}
          className="-my-2 inline-flex min-h-10 shrink-0 cursor-pointer touch-manipulation items-center gap-0.5 rounded-lg px-1.5 text-2xs font-semibold text-primary hover:underline md:my-0 md:min-h-8"
        >
          Lainnya
          <ChevronRight className={compact ? "size-3" : "size-3.5"} aria-hidden="true" />
        </button>
      </div>

      {groups.length > 0 ? (
        <>
          {groups.length > 1 && (
            <div
              role="tablist"
              aria-label={`Pilih jalur lanjutan di ${station.name}`}
              className="ptj-no-scrollbar mb-1.5 flex items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5"
            >
              {groups.map((grp, idx) => {
                const selected = idx === safeIdx;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => handleSelectTab(idx)}
                    className={`inline-flex min-h-10 shrink-0 cursor-pointer touch-manipulation items-center gap-1 rounded-full px-2.5 py-0.5 text-2xs font-semibold transition-colors md:min-h-7 md:px-2 ${
                      selected
                        ? "bg-primary text-primary-foreground shadow-2xs"
                        : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground active:bg-muted/90"
                    }`}
                  >
                    {grp.line && (
                      <ModeRingBadge
                        mode={grp.line.mode || grp.mode || "krl"}
                        line={grp.line}
                        size="2xs"
                      />
                    )}
                    <span className="whitespace-nowrap">{grp.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div
            ref={trackRef}
            onScroll={handleTrackScroll}
            className="ptj-no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-xl border border-border/60"
          >
            {groups.map((grp) => (
              <div
                key={grp.id}
                role="tabpanel"
                aria-label={`${grp.shortLabel} di ${grp.stationName}`}
                className={`w-full shrink-0 snap-start snap-always divide-y divide-border/50 ${
                  compact ? "bg-muted/35" : "bg-card/80"
                }`}
              >
                {grp.items.slice(0, 2).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectOption?.(opt)}
                    className={`flex w-full cursor-pointer touch-manipulation items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs transition-colors active:bg-muted ${
                      compact
                        ? "min-h-11 hover:bg-muted/80 md:min-h-9"
                        : "min-h-11 hover:bg-muted/60 md:min-h-9"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      {opt.line && (
                        <ModeRingBadge
                          mode={opt.line.mode || "krl"}
                          line={opt.line}
                          size="xs"
                        />
                      )}
                      <span className="truncate font-semibold text-foreground">
                        {opt.terminusName || opt.dest}
                      </span>
                      {opt.trainId && (
                        <span className="shrink-0 text-2xs font-medium tabular-nums text-muted-foreground">
                          KA {opt.trainId}
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 tabular-nums">
                      {showCatchStatus && Number.isFinite(opt.deltaMinutes) && opt.deltaMinutes >= 0 && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-3xs font-bold ${
                            opt.deltaMinutes <= 4
                              ? "bg-status-warn/15 text-status-warn"
                              : "bg-status-live/15 text-status-live"
                          }`}
                        >
                          {opt.deltaMinutes <= 4
                            ? `Mepet +${opt.deltaMinutes}m`
                            : `Aman +${opt.deltaMinutes}m`}
                        </span>
                      )}
                      <span className="font-bold text-primary">{opt.departureTime}</span>
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={() => onOpenMore?.(station)}
          className={`flex min-h-10 w-full cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-2xs font-semibold transition-colors active:bg-muted/80 md:min-h-9 ${
            compact
              ? "bg-muted/40 text-foreground hover:bg-muted"
              : "bg-card/80 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          <span className="truncate">Lihat jadwal lanjutan di {station.name}</span>
          <ChevronRight className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export default function RoutePlanner({
  stations,
  stationById,
  searchIndex,
  schedulesReady = true,
  onSearchQueryChange,
  originId,
  destId,
  route,
  routeOptions = [],
  loopRouteOption = null,
  directRouteOption = null,
  useLoopRoute = false,
  onChangeUseLoopRoute,
  dayDepartures = [],
  selectedRouteIdx = 0,
  departDate = "",
  todayIso = "",
  tomorrowIso = "",
  scheduleTimeFilter = "",
  departInfo = null,
  transferBuffers = {},
  defaultTimeLabel = "",
  nowSec = null,
  locatingOrigin,
  activeTrackingSession = null,
  trackingProgress = null,
  transitHandoffDepartures = [],
  hubTransitStation = null,
  hubTransitGroups = [],
  onConfirmTransitHandoff,
  onSelectHubTransitOption,
  onOpenHubTransit,
  onOpenTrainSwitch,
  trackingEligibility = null,
  trackingCompletedSummary = null,
  onDismissTrackingSummary,
  onStartTracking,
  onStopTracking,
  onToggleFollowMap,
  simState = null,
  onStartSimulation,
  onToggleSimPlay,
  onChangeSimSpeed,
  onSkipSimStop,
  onSetOrigin,
  onSetDest,
  onSelectRouteIdx,
  onChangeDepartDate,
  onChangeScheduleTimeFilter,
  onChangeTransferBuffer,
  onPickDeparture,
  baseRouteForBackup = null,
  onPickLegBackup,
  onSplitLegAtStop,
  onResetLegBackup,
  onResetToNow,
  onSwap,
  onClear,
  onLocateOrigin,
  onFocusRoute,
  onSelectStation,
  onSelectLine,
}) {
  const [swapRotation, setSwapRotation] = useState(0);
  const [tripType, setTripType] = useState("oneway"); // "oneway" | "roundtrip"
  const [showFareDetail, setShowFareDetail] = useState(false);
  const [showGateSim, setShowGateSim] = useState(false);
  const [activeDrawer, setActiveDrawer] = useState(null); // null | "time" | "prefs"
  const [showDateInput, setShowDateInput] = useState(false);
  const [selectedBufferStationId, setSelectedBufferStationId] = useState(null);
  const [depPeriod, setDepPeriod] = useState("pagi");
  const [depLimit, setDepLimit] = useState(5);
  const [showTrackingDetails, setShowTrackingDetails] = useState(false);
  const [backupNotice, setBackupNotice] = useState("");
  const [autoExpandLegIdx, setAutoExpandLegIdx] = useState(null);
  const dateInputRef = useRef(null);
  const showTimePicker = activeDrawer === "time";
  const showRoutePrefs = activeDrawer === "prefs";

  useEffect(() => {
    setShowTrackingDetails(false);
  }, [activeTrackingSession?.lockedTripId]);

  useEffect(() => {
    setDepPeriod(isSchedulePeriod(scheduleTimeFilter) ? scheduleTimeFilter : "pagi");
    setDepLimit(5);
    setAutoExpandLegIdx(null);
    setActiveDrawer((prev) => (prev === "prefs" ? null : prev));
  }, [originId, destId, departDate, scheduleTimeFilter]);
  const timeInputRef = useRef(null);
  const isRoundTrip = tripType === "roundtrip";
  const originStation = originId ? stationById[originId] : null;
  const destStation = destId ? stationById[destId] : null;
  const isToday = !departDate || departDate === todayIso;
  const isTomorrow = Boolean(tomorrowIso && departDate === tomorrowIso);
  const isCustomDate = !isToday && !isTomorrow;
  const isAnytime = scheduleTimeFilter === "any";
  const isPeriodFilter = isSchedulePeriod(scheduleTimeFilter);
  const isSpecificTime = Boolean(scheduleTimeFilter && !isAnytime && !isPeriodFilter);
  const isLiveNow = isToday && !scheduleTimeFilter;
  const isPlanAhead = !isToday || isAnytime || isPeriodFilter;
  const dateMeta = formatPlanDate(departDate || todayIso, todayIso, tomorrowIso);
  const timeSummary = isLiveNow
    ? "Sekarang"
    : isAnytime
      ? "Semua jadwal"
      : isPeriodFilter
        ? SCHEDULE_PERIOD_RANGES[scheduleTimeFilter].label
        : scheduleTimeFilter;

  const quickRoutes = useMemo(() => {
    const find = (q) => stations.find((s) => s.name.toLowerCase().includes(q.toLowerCase()));
    const pairs = [
      {
        fromLabel: "Lebak Bulus",
        toLabel: "Bundaran HI",
        sub: "MRT Jakarta · Langsung",
        est: "~26 mnt",
        mode: "mrt",
        lineId: "mrt-M",
        a: find("Lebak Bulus"),
        b: find("Bundaran HI"),
      },
      {
        fromLabel: "Tanah Abang",
        toLabel: "Cikarang",
        sub: "Commuter Line Cikarang · 2 opsi",
        est: "via MRI / KPB",
        mode: "krl",
        lineId: "krl-C",
        a: find("Tanah Abang"),
        b: find("Cikarang"),
      },
      {
        fromLabel: "Dukuh Atas",
        toLabel: "Bogor",
        sub: "Commuter Line Cikarang + Bogor",
        est: "1× transit",
        mode: "krl",
        lineId: "krl-B",
        a: find("Dukuh Atas"),
        b: find("Bogor"),
      },
    ];
    return pairs.filter((p) => p.a && p.b);
  }, [stations]);

  const handleSwapClick = () => {
    setSwapRotation((r) => r + 180);
    onSwap();
  };

  const trackableTripId = getTrackingTripId(trackingEligibility?.targetRoute || route);
  const isTrackingThisTrip = Boolean(
    activeTrackingSession && trackableTripId && activeTrackingSession.lockedTripId === trackableTripId
  );
  const canTrackRoute = Boolean(trackingEligibility?.canTrack);
  const showOriginWait = isLiveNow || isSpecificTime;
  const showTrackAction = isToday || isTrackingThisTrip || canTrackRoute;
  const transferStations = useMemo(() => {
    if (!route || route.sameStation || !route.legs?.length) return [];
    const list = [];
    let seenRide = false;
    for (const leg of route.legs) {
      if (leg.type !== "ride") continue;
      if (seenRide && leg.stops?.[0]) {
        const st = leg.stops[0];
        if (!list.some((x) => x.id === st.id)) list.push(st);
      }
      seenRide = true;
    }
    return list;
  }, [route]);
  const activeBufferStation =
    transferStations.find((s) => s.id === selectedBufferStationId) ||
    transferStations[transferStations.length - 1] ||
    null;
  const activeStationBufferMin =
    (activeBufferStation && transferBuffers[activeBufferStation.id]) || 3;
  const customBufferCount = Object.keys(transferBuffers).length;
  const hasTransferPrefs = transferStations.length > 0 || customBufferCount > 0;
  const hasLoopPrefs = Boolean(loopRouteOption && directRouteOption);
  const hasRoutePrefs = Boolean(originId && destId && route && !route.sameStation) && (hasTransferPrefs || hasLoopPrefs);
  const customPrefsCount =
    (customBufferCount > 0 ? 1 : 0) + (hasLoopPrefs && useLoopRoute ? 1 : 0);
  const hasCustomRoutePrefs = customPrefsCount > 0;
  const routePrefsSummary = [
    customBufferCount > 0
      ? transferStations.length === 1
        ? `Jeda ${formatDuration(activeStationBufferMin)}`
        : `${customBufferCount} jeda`
      : null,
    hasLoopPrefs && useLoopRoute ? loopRouteOption.viaLabel || "Jalur alternatif" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const routeFare = useMemo(() => estimateRouteFare(route, departInfo), [route, departInfo]);
  const activeTripFare = routeFare ? (isRoundTrip ? routeFare.roundTrip : routeFare.oneWay) : null;
  const activeGateSteps = routeFare
    ? routeFare.hasPrepaidTap
      ? activeTripFare?.prepaidSteps || []
      : activeTripFare?.kmtSteps || []
    : [];
  const hasLrtJabodebekOffPeak = Boolean(
    routeFare?.segments?.some((s) => s.info.id === "lrt-jabodebek" && s.periodTag === "Non-sibuk")
  );

  const showDayDepartures =
    route && !route.sameStation && dayDepartures.length > (isPlanAhead ? 0 : 1);

  const showPeriodTabs = (isAnytime || isPeriodFilter) && dayDepartures.length > 0;
  const periodCounts = useMemo(() => {
    const counts = { pagi: 0, siang: 0, sore: 0, malam: 0 };
    for (const s of dayDepartures) {
      for (const p of DEPARTURE_PERIODS) {
        if (matchesSchedulePeriod(s.departSec, p.id)) {
          counts[p.id]++;
          break;
        }
      }
    }
    return counts;
  }, [dayDepartures]);

  const preferredPeriod = isPeriodFilter ? scheduleTimeFilter : depPeriod;
  const activePeriod =
    periodCounts[preferredPeriod] > 0
      ? preferredPeriod
      : DEPARTURE_PERIODS.find((p) => periodCounts[p.id] > 0)?.id || "pagi";
  const filteredDepartures = showPeriodTabs
    ? dayDepartures.filter((s) => matchesSchedulePeriod(s.departSec, activePeriod))
    : dayDepartures;
  const visibleDepartures = filteredDepartures.slice(0, depLimit);
  const remainingDepartures = filteredDepartures.length - visibleDepartures.length;

  const dayDeparturesCard = showDayDepartures ? (
    <Card
      size="sm"
      className="gap-0 overflow-hidden rounded-3xl border border-border/80 bg-card py-0 shadow-xs ring-0"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-muted/35 px-4 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-xs font-extrabold text-foreground">
            Pilih jam berangkat · {dateMeta.label}
          </p>
          {!isToday && dateMeta.dayType && (
            <p className="text-2xs font-medium text-muted-foreground">
              Jadwal {dateMeta.dayType.toLowerCase()}
            </p>
          )}
        </div>
        <Badge
          variant="secondary"
          aria-label={
            showPeriodTabs
              ? `${filteredDepartures.length} dari ${dayDepartures.length} jadwal`
              : `${dayDepartures.length} jadwal`
          }
          className="h-5 shrink-0 px-2 text-xs font-semibold tabular-nums"
        >
          {showPeriodTabs
            ? `${filteredDepartures.length}/${dayDepartures.length}`
            : `${dayDepartures.length} jadwal`}
        </Badge>
      </div>
      {showPeriodTabs && (
        <PeriodFilterTabs
          periods={DEPARTURE_PERIODS}
          counts={periodCounts}
          activeId={activePeriod}
          ariaLabel="Kelompok waktu keberangkatan"
          disableAllEmpty
          onSelect={(id) => {
            setDepPeriod(id);
            setDepLimit(5);
            if (isPeriodFilter) onChangeScheduleTimeFilter?.(id);
          }}
          className="grid grid-cols-4 gap-1.5 border-b border-border/60 bg-muted/25 p-1.5 sm:gap-2"
          itemClassName="px-1.5 text-2xs tabular-nums"
          inactiveClassName="hover:bg-muted/60 hover:text-foreground"
        />
      )}
      <div className="divide-y divide-border/60">
        {visibleDepartures.map((slot, si) => {
          const isPicked =
            slot.departSec === route.departSec && slot.arriveSec === route.arriveSec;
          const rideLegs = slot.legs.filter((l) => l.type === "ride");
          const keyLeg = rideLegs.at(-1);
          const isMulti = rideLegs.length > 1;
          const keyName = keyLeg
            ? getLineDisplayName(keyLeg.line).replace("Commuter Line ", "")
            : "";
          return (
            <button
              key={`${slot.departSec}-${slot.arriveSec}-${si}`}
              type="button"
              aria-pressed={isPicked}
              onClick={() => onPickDeparture?.(slot)}
              className={`flex min-h-12 w-full cursor-pointer touch-manipulation items-center justify-between gap-3 border-l-4 px-3.5 py-2.5 text-left transition-colors ${
                isPicked
                  ? "border-l-primary bg-accent/55"
                  : "border-l-transparent bg-card hover:bg-muted/50 active:bg-muted"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold tabular-nums text-foreground">
                    {slot.departTime} → {slot.arriveTime}
                  </span>
                  {isPicked && (
                    <Badge className="h-5 rounded-full bg-primary px-2 text-3xs font-bold text-primary-foreground">
                      Dipilih
                    </Badge>
                  )}
                </div>
                {keyLeg && (
                  <p className="mt-0.5 truncate text-2xs text-muted-foreground tabular-nums">
                    {isMulti
                      ? `${keyName} ${keyLeg.departTime} dari ${keyLeg.stops[0]?.name}`
                      : `${keyName}${keyLeg.trainId ? ` · KA ${keyLeg.trainId}` : ""}`}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-xs font-bold tabular-nums text-foreground">
                {formatDuration(slot.totalMinutes)}
              </span>
            </button>
          );
        })}
      </div>
      {remainingDepartures > 0 && (
        <div className="border-t border-border/60 p-2.5">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setDepLimit((n) => n + 10)}
            className="h-10 w-full cursor-pointer touch-manipulation rounded-2xl text-xs font-bold text-primary"
          >
            Tampilkan lebih banyak ({remainingDepartures} jadwal lagi)
          </Button>
        </div>
      )}
    </Card>
  ) : null;

  return (
    <div className="flex flex-col gap-4">
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {backupNotice}
      </p>
      {/* Banner Ringkasan Auto-Stop saat Tiba di Tujuan */}
      {!activeTrackingSession && trackingCompletedSummary && (
        <Card
          size="sm"
          role="status"
          aria-live="polite"
          className="gap-0 overflow-hidden rounded-3xl border border-primary/40 bg-card py-0 shadow-xs ring-0"
        >
          <div className="flex items-start justify-between gap-2 bg-primary/10 px-4 py-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge className="h-5 gap-1 rounded-full bg-primary px-2 text-2xs font-bold text-primary-foreground">
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                  Tiba di tujuan
                </Badge>
                {trackingCompletedSummary.arrivedTime && (
                  <span className="text-2xs font-bold tabular-nums text-muted-foreground">
                    {trackingCompletedSummary.arrivedTime} WIB
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs font-extrabold text-foreground">
                Pelacakan GPS otomatis berhenti karena sudah tiba di{" "}
                {trackingCompletedSummary.stationName}.
              </p>
              <p className="mt-0.5 text-2xs text-muted-foreground">
                Filter jadwal terakhir tetap dipertahankan.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Tutup ringkasan kedatangan"
              onClick={onDismissTrackingSummary}
              className="size-11 shrink-0 cursor-pointer rounded-full text-muted-foreground hover:text-foreground md:size-8"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </Card>
      )}

      {/* Kartu Live GPS Tracking Aktif (tenang, fokus ETA stasiun berikutnya -> tujuan akhir, pratinjau transit halus) */}
      {activeTrackingSession && trackingProgress && (() => {
        const destName =
          trackingProgress.destinationStationName || activeTrackingSession.route.to?.name || "Tujuan";
        const currentName =
          trackingProgress.currentStop?.stationName || activeTrackingSession.route.from?.name;
        const nextStop = trackingProgress.nextStop;
        const handoff = trackingProgress.transitHandoff;
        const preview = trackingProgress.upcomingTransitPreview;
        const isAtTransitStation = handoff?.phase === "at_station";
        const isApproachingTransit = handoff?.phase === "approaching";
        const isTransitConfirmed =
          handoff?.phase === "confirmed" || handoff?.phase === "auto_confirmed";
        const nearestTransitDep = transitHandoffDepartures[0] || null;
        const previewDepartTime = nearestTransitDep?.departTime || preview?.departTime || null;
        const isLowGps = trackingProgress.signalStatus === "low";
        const isStalled = Boolean(trackingProgress.isStalled);
        const isStaleGps =
          !isLowGps &&
          Number.isFinite(trackingProgress.updatedAt) &&
          Date.now() - trackingProgress.updatedAt > 90_000;

        const activeRideLeg =
          (Number.isInteger(trackingProgress.currentStop?.legIndex) &&
          activeTrackingSession.route?.legs?.[trackingProgress.currentStop.legIndex]?.type === "ride"
            ? activeTrackingSession.route.legs[trackingProgress.currentStop.legIndex]
            : activeTrackingSession.route?.legs?.find((l) => l.type === "ride")) || null;
        const activeLine = activeRideLeg?.line || null;
        const activeMode = activeLine?.mode;
        const stopUnitLabel =
          activeMode === "mikrotrans" ? "titik" : isBusMode(activeMode) ? "halte" : "stasiun";
        const activeTerminus = (
          activeRideLeg?.trainDest ||
          activeRideLeg?.stops?.[activeRideLeg.stops.length - 1]?.name ||
          destName
        )
          .replace(/^(?:Stasiun|Halte|Terminal|Term\.)\s+/i, "")
          .trim();
        const routeCode = activeTrackingSession.trainId
          ? `KA ${activeTrackingSession.trainId}`
          : activeLine
            ? activeMode === "tj"
              ? `TJ ${activeLine.ref || getLineVisual(activeLine, activeMode)?.code || ""}`.trim()
              : activeMode === "mrt"
                ? "MRT"
                : activeMode === "lrt-jabodebek" || activeMode === "lrt-jakarta"
                  ? `LRT ${getLineVisual(activeLine, activeMode)?.code || ""}`.trim()
                  : activeMode === "kalayang"
                    ? "Kalayang"
                    : activeMode === "krl"
                      ? `KRL ${getLineVisual(activeLine, activeMode)?.code || ""}`.trim()
                      : activeLine.ref || getLineVisual(activeLine, activeMode)?.code || ""
            : "";
        const scheduleIdentity = routeCode
          ? `${routeCode} · ${activeTrackingSession.departureTime}`
          : activeTrackingSession.departureTime;

        return (
          <Card
            size="sm"
            className="gap-0 overflow-hidden rounded-3xl border border-border/80 bg-card py-0 shadow-sm ring-0"
          >
            {/* Header Ringkas & Tenang (ketuk baris Live untuk detail GPS & jadwal) */}
            <div className="border-b border-border/60 bg-muted/30 px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    aria-expanded={showTrackingDetails}
                    aria-label={
                      isStalled
                        ? `Status Tertahan, arah ${activeTerminus}. Ketuk untuk detail.`
                        : isLowGps
                          ? `Status Live, sinyal GPS lemah, arah ${activeTerminus}. Ketuk untuk detail.`
                          : `Status Live, GPS akurat, arah ${activeTerminus}. Ketuk untuk detail.`
                    }
                    onClick={() => setShowTrackingDetails((v) => !v)}
                    className="-ml-1.5 flex min-h-10 max-w-full cursor-pointer items-center gap-1.5 rounded-xl px-1.5 py-1 text-left text-2xs font-semibold text-muted-foreground transition-colors hover:bg-muted/70 md:min-h-7"
                  >
                    <span
                      className={`size-2 shrink-0 rounded-full ${
                        activeTrackingSession.isSimulation
                          ? simState?.playing
                            ? "bg-primary animate-pulse motion-reduce:animate-none"
                            : "bg-muted-foreground"
                          : isLowGps || isStalled
                            ? "bg-status-warn"
                            : "bg-status-live animate-pulse motion-reduce:animate-none"
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`shrink-0 font-bold ${
                        !activeTrackingSession.isSimulation && isStalled
                          ? "text-status-warn"
                          : "text-foreground"
                      }`}
                    >
                      {activeTrackingSession.isSimulation
                        ? "Simulasi"
                        : isStalled
                          ? "Tertahan"
                          : "Live"}
                    </span>
                    <span className="min-w-0 truncate">· Arah {activeTerminus}</span>
                    <ChevronDown
                      className={`size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out motion-reduce:transition-none ${showTrackingDetails ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                  {!activeTrackingSession.isSimulation &&
                  isStalled &&
                  trackingProgress.stallStatusLabel ? (
                    <p className="mt-0.5 text-2xs font-semibold tabular-nums text-status-warn">
                      {trackingProgress.stallStatusLabel} · ETA diperbarui otomatis
                    </p>
                  ) : trackingProgress.delayStatusLabel ? (
                    <p
                      className={`mt-0.5 text-2xs font-semibold tabular-nums ${
                        trackingProgress.delayOffsetMinutes > 0
                          ? "text-status-warn"
                          : "text-status-live"
                      }`}
                    >
                      {trackingProgress.delayStatusLabel}
                    </p>
                  ) : activeTrackingSession.trainAdjustment?.summaryText ? (
                    <p className="mt-0.5 truncate text-2xs font-semibold text-primary">
                      {activeTrackingSession.trainAdjustment.summaryText}
                    </p>
                  ) : null}
                  {trackingProgress.shortTurnWarning && (
                    <p className="mt-1 flex items-center gap-1 text-2xs font-semibold text-status-warn">
                      <AlertTriangle className="size-3 shrink-0" aria-hidden="true" />
                      <span>{trackingProgress.shortTurnWarning}</span>
                    </p>
                  )}
                  <p className="mt-0.5 truncate text-xs font-bold text-foreground">
                    {activeTrackingSession.route.from?.name} → {destName}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={onStopTracking}
                  className="h-11 shrink-0 cursor-pointer rounded-full px-3 text-xs font-semibold md:h-8"
                >
                  <Square className="size-3" aria-hidden="true" />
                  Selesai
                </Button>
              </div>

              {/* Panduan & kontrol khusus mode Simulasi Perjalanan */}
              {activeTrackingSession.isSimulation && simState?.active && (
                <div className="mt-2.5 space-y-2 border-t border-border/60 pt-2.5">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <div
                      className="h-full w-full origin-left rounded-full bg-primary transition-transform duration-150 motion-reduce:transition-none"
                      style={{ transform: `scaleX(${Math.max(0, Math.min(1, simState.progress || 0))})` }}
                    />
                  </div>

                  {simState.guidance && (
                    <div
                      role="status"
                      aria-live="polite"
                      aria-atomic="true"
                      className="rounded-2xl border border-primary/25 bg-card p-2.5 shadow-2xs"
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
                          <p className="mt-0.5 text-2xs leading-relaxed text-muted-foreground">
                            {simState.guidance.instruction}
                          </p>
                          {simState.guidance.tips?.[0] && (
                            <p className="mt-1 text-2xs font-medium text-foreground/85">
                              {simState.guidance.tips[0]}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        onClick={onToggleSimPlay}
                        className="h-10 cursor-pointer touch-manipulation rounded-full px-3 text-xs font-bold md:h-8"
                      >
                        {simState.playing ? (
                          <>
                            <Pause className="size-3.5" aria-hidden="true" />
                            Jeda
                          </>
                        ) : (
                          <>
                            <Play className="size-3.5" aria-hidden="true" />
                            {simState.progress >= 0.999 ? "Ulang" : "Lanjut"}
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={simState.progress >= 0.999}
                        onClick={onSkipSimStop}
                        aria-label="Lompat ke stasiun berikutnya"
                        className="h-10 cursor-pointer touch-manipulation rounded-full px-2.5 text-xs font-semibold md:h-8"
                      >
                        <SkipForward className="size-3.5" aria-hidden="true" />
                        Lompat
                      </Button>
                    </div>

                    <div
                      role="group"
                      aria-label="Kecepatan simulasi"
                      className="inline-flex items-center rounded-full bg-muted p-0.5"
                    >
                      {[0.5, 1, 2].map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          aria-pressed={simState.speed === spd}
                          onClick={() => onChangeSimSpeed?.(spd)}
                          className={`h-10 min-w-10 cursor-pointer touch-manipulation rounded-full px-2 text-2xs font-bold tabular-nums transition-colors md:h-7 md:min-w-0 ${
                            simState.speed === spd
                              ? "bg-card text-foreground shadow-2xs"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {spd}×
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div
                aria-hidden={!showTrackingDetails}
                inert={!showTrackingDetails}
                className={`grid transition-[grid-template-rows,opacity] motion-reduce:transition-none ${
                  showTrackingDetails
                    ? "grid-rows-[1fr] opacity-100 duration-200 ease-out"
                    : "grid-rows-[0fr] opacity-0 duration-150 ease-in"
                }`}
              >
                <div className="min-h-0 overflow-hidden">
                  <div className="mt-2 space-y-1.5 rounded-2xl bg-card/80 px-3 py-2 text-2xs text-muted-foreground">
                    <p className="flex min-w-0 items-center gap-1.5 font-medium tabular-nums text-foreground">
                      <span
                        className={`size-1.5 shrink-0 rounded-full ${
                          isLowGps || isStaleGps || isStalled ? "bg-status-warn" : "bg-status-live"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {isLowGps
                          ? "Sinyal GPS lemah · progres dipertahankan"
                          : isStaleGps
                            ? "Sinyal GPS tertunda · menunggu pembaruan"
                            : isStalled
                              ? `${trackingProgress.stallStatusLabel || "Tertahan"} · di luar ${stopUnitLabel}`
                              : `GPS akurat${
                                  trackingProgress.speedLabel
                                    ? ` · ${trackingProgress.speedLabel}`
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
                      {activeTrackingSession.route.from?.name}{" "}
                      {activeTrackingSession.departureTime} → {destName}{" "}
                      {activeTrackingSession.arriveTime}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <CardContent className="space-y-2.5 px-4 py-3">
              {/* Hierarki ETA: Fokus Utama Status Berhenti / Stasiun Berikutnya + "Tiba", diikuti Tujuan */}
              {(() => {
                const stopStatus = getTrackingStopStatus(
                  activeTrackingSession,
                  trackingProgress,
                  simState
                );
                const isStoppedHere =
                  !trackingProgress.isArrived && stopStatus.isStoppedAtStation;
                return (
                  <>
                    <div className="overflow-hidden rounded-2xl border border-border/70 bg-muted/30">
                      <div className="px-3.5 py-2.5">
                        <div className="flex items-baseline justify-between gap-3">
                          <div className="min-w-0">
                            <span
                              className={`block text-2xs ${
                                isStoppedHere
                                  ? "font-bold text-primary"
                                  : "font-medium text-muted-foreground"
                              }`}
                            >
                              {trackingProgress.isArrived
                                ? "Status perjalanan"
                                : isStoppedHere
                                  ? "Berhenti di"
                                  : `${stopUnitLabel[0].toUpperCase()}${stopUnitLabel.slice(1)} berikutnya`}
                            </span>
                            <span
                              className={`mt-0.5 block truncate text-sm font-bold ${
                                isStoppedHere ? "text-primary" : "text-foreground"
                              }`}
                            >
                              {trackingProgress.isArrived
                                ? `Tiba di ${destName}`
                                : isStoppedHere
                                  ? stopStatus.stationName
                                  : nextStop?.stationName || destName}
                            </span>
                          </div>
                          <div className="shrink-0 text-right tabular-nums">
                            <span className="block text-sm font-extrabold leading-tight text-primary">
                              {trackingProgress.isArrived
                                ? `Tiba ${trackingProgress.etaTime}`
                                : trackingProgress.nextStopEtaTime
                                  ? `Tiba ~${trackingProgress.nextStopEtaTime}`
                                  : `Tiba ~${trackingProgress.etaTime}`}
                            </span>
                            <span className="mt-0.5 block text-2xs font-semibold text-muted-foreground">
                              {trackingProgress.isArrived
                                ? "Selesai"
                                : Number.isFinite(trackingProgress.nextStopRemainingMinutes)
                                  ? `${trackingProgress.nextStopRemainingMinutes} mnt lagi`
                                  : `${trackingProgress.remainingMinutes} mnt lagi`}
                            </span>
                          </div>
                        </div>
                        {!trackingProgress.isArrived &&
                          !isStoppedHere &&
                          currentName &&
                          currentName !== nextStop?.stationName && (
                            <span className="mt-1 block truncate text-2xs text-muted-foreground">
                              Terakhir di {currentName}
                            </span>
                          )}
                      </div>

                      {!trackingProgress.isArrived && (
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border/60 bg-card/60 px-3.5 py-2 text-xs">
                          <span className="max-w-full shrink-0 truncate text-muted-foreground">
                            Tujuan{" "}
                            <span className="font-semibold text-foreground">{destName}</span>
                          </span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            <span className="font-bold text-foreground">Tiba ~{trackingProgress.etaTime}</span>
                            {" · "}
                            {trackingProgress.remainingMinutes} mnt
                            {trackingProgress.remainingStops > 0
                              ? ` · ${trackingProgress.remainingStops} ${stopUnitLabel}`
                              : ""}
                          </span>
                        </div>
                      )}
                    </div>

                    <MiniPidsRouteStrip
                      session={activeTrackingSession}
                      progress={trackingProgress}
                      stationById={stationById}
                      isStoppedAtStation={isStoppedHere}
                    />
                  </>
                );
              })()}

              {/* Kereta Lanjutan Terdekat (multi-leg) langsung tampil tanpa ketuk dulu: KA · arah · jam */}
              {!trackingProgress.isArrived &&
                !isTransitConfirmed &&
                (preview?.kind === "transfer" || isAtTransitStation) && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="space-y-1.5 rounded-2xl border border-border/70 bg-muted/25 px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-1.5 font-semibold text-foreground">
                        <Repeat className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        <span className="truncate tabular-nums">
                          Lanjutan dari {handoff?.transitStationName || preview?.transitStationName}
                          {!isAtTransitStation && preview?.arrivalTime
                            ? ` · tiba ~${preview.arrivalTime}`
                            : ""}
                        </span>
                      </span>
                      {Number.isFinite(handoff?.distanceMeters) && isAtTransitStation && (
                        <span className="shrink-0 text-2xs tabular-nums text-muted-foreground">
                          ~{handoff.distanceMeters} m
                        </span>
                      )}
                    </div>

                    {transitHandoffDepartures.length > 0 ? (
                      <div className="divide-y divide-border/50 overflow-hidden rounded-xl border border-border/60 bg-card/80">
                        {transitHandoffDepartures.slice(0, 3).map((dep) => {
                          const targetTransferIdx =
                            handoff?.transferIndex ?? preview?.transferIndex;
                          const depLine =
                            activeTrackingSession.transfers?.[targetTransferIdx]?.nextLeg?.line ||
                            null;
                          return (
                            <button
                              key={dep.id}
                              type="button"
                              onClick={() =>
                                onConfirmTransitHandoff?.(targetTransferIdx, dep)
                              }
                              className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-muted/60 md:min-h-9"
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
                                  {dep.dest || preview?.dest || preview?.shortLineName}
                                </span>
                                {dep.trainId && (
                                  <span className="shrink-0 text-2xs font-medium tabular-nums text-muted-foreground">
                                    KA {dep.trainId}
                                  </span>
                                )}
                                {dep.platform && (
                                  <PlatformBadge platform={dep.platform} size="sm" />
                                )}
                              </span>
                              <span className="shrink-0 font-bold tabular-nums text-primary">
                                {dep.departTime}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="truncate text-xs text-muted-foreground">
                        {preview?.shortLineName}
                        {preview?.dest ? ` (${preview.dest})` : ""}
                        {previewDepartTime ? ` · ~${previewDepartTime}` : ""}
                      </p>
                    )}
                  </div>
                )}

              {/* Status Konfirmasi Leg Lanjutan (1 baris halus) */}
              {!trackingProgress.isArrived && isTransitConfirmed && handoff?.statusText && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center justify-between gap-2 rounded-2xl border border-border/70 bg-muted/25 px-3 py-2 text-xs"
                >
                  <span className="flex min-w-0 items-center gap-1.5 font-medium text-foreground">
                    <CheckCircle2 className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate">{handoff.statusText}</span>
                  </span>
                  {handoff.departTime && (
                    <span className="shrink-0 font-semibold tabular-nums text-muted-foreground">
                      {handoff.departTime}
                    </span>
                  )}
                </div>
              )}

              {/* Kereta Lanjutan Terdekat di Hub (Quick Onboard) 1 kartu swipe horizontal per moda/line */}
              {!trackingProgress.isArrived && !handoff && hubTransitStation && (
                <HubTransitSwipeCard
                  station={hubTransitStation}
                  arrivalTime={!trackingProgress.quickHubTransit ? preview?.arrivalTime || null : null}
                  groups={hubTransitGroups}
                  onSelectOption={onSelectHubTransitOption}
                  onOpenMore={onOpenHubTransit}
                  compact={false}
                />
              )}

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant={activeTrackingSession.isFollowingMap ? "default" : "outline"}
                  size="sm"
                  aria-pressed={activeTrackingSession.isFollowingMap}
                  onClick={onToggleFollowMap}
                  className="h-11 flex-1 cursor-pointer touch-manipulation rounded-xl text-xs font-semibold md:h-9"
                >
                  <LocateFixed className="size-3.5" aria-hidden="true" />
                  {activeTrackingSession.isFollowingMap ? "Mengikuti peta" : "Ikuti peta"}
                </Button>
                {!trackingProgress.isArrived && onOpenTrainSwitch && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Sesuaikan tujuan atau kereta"
                    onClick={onOpenTrainSwitch}
                    className="h-11 cursor-pointer touch-manipulation rounded-xl px-3 text-xs font-semibold md:h-9"
                  >
                    <ArrowLeftRight className="size-3.5" aria-hidden="true" />
                    Ubah
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onFocusRoute}
                  className="h-11 cursor-pointer touch-manipulation rounded-xl px-3 text-xs font-semibold md:h-9"
                >
                  <Navigation className="size-3.5" aria-hidden="true" />
                  Fokus rute
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* Kartu Rencanakan Perjalanan — ringkas: input asal/tujuan + bilah parameter 1 baris */}
      <Card size="sm" className="gap-3 overflow-visible rounded-3xl border border-border/80 bg-card py-4 shadow-xs ring-0">
        <CardHeader className="flex flex-row items-center justify-between gap-2 px-4 py-0">
          <div className="min-w-0">
            <CardTitle className="text-base font-extrabold tracking-tight text-foreground">
              Rencanakan Perjalanan
            </CardTitle>
            {(!originId || !destId) && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Pilih stasiun awal, tujuan &amp; waktu berangkat
              </p>
            )}
          </div>
          {(originId || destId || scheduleTimeFilter || !isToday || customBufferCount > 0 || useLoopRoute) && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                setActiveDrawer(null);
                onClear?.();
              }}
              className="h-10 shrink-0 cursor-pointer touch-manipulation rounded-full px-3 text-xs font-semibold text-muted-foreground hover:text-foreground md:h-8"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset
            </Button>
          )}
        </CardHeader>

        <CardContent className="space-y-2.5 px-4">
          {/* Kotak Input Dari / Tujuan dengan Tombol Swap Berjarak Jelas */}
          <div className="flex items-center gap-2.5 rounded-2xl bg-muted/40 p-3">
            <div className="flex min-w-0 flex-1 items-stretch gap-2.5">
              {/* Penanda konsisten 1:1 dengan peta: Lingkaran konsentris (Dari) -> 3 titik -> Pin tetes air (Tujuan) */}
              <div
                className="flex w-5 shrink-0 flex-col items-center justify-between py-4"
                aria-hidden="true"
              >
                <span className="flex size-4 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-card shadow-2xs">
                  <span className="size-1.5 rounded-full bg-primary" />
                </span>

                <span className="my-1.5 flex flex-1 flex-col items-center justify-center gap-1.5">
                  <span className="size-1 rounded-full bg-muted-foreground/40" />
                  <span className="size-1 rounded-full bg-muted-foreground/40" />
                  <span className="size-1 rounded-full bg-muted-foreground/40" />
                </span>

                <svg viewBox="0 0 20 24" className="h-5 w-4 shrink-0" fill="none">
                  <path
                    d="M10 1.5C5.58 1.5 2 5.08 2 9.5c0 5.6 7.05 12.1 7.6 12.6a.6.6 0 0 0 .8 0C10.95 21.6 18 15.1 18 9.5 18 5.08 14.42 1.5 10 1.5Z"
                    className="fill-destructive"
                  />
                  <circle cx="10" cy="9.5" r="2.75" className="fill-card" />
                </svg>
              </div>

              <div className="min-w-0 flex-1 space-y-2.5">
                <TransitSearchBox
                  id="originInput"
                  label="Stasiun asal (Dari)"
                  visibleLabel="Dari"
                  placeholder="Stasiun asal"
                  filterType="station"
                  operationalOnly
                  limit={7}
                  valueLabel={originStation?.name || ""}
                  searchIndex={searchIndex}
                  inputClassName="bg-card"
                  rightAction={
                    originId ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={locatingOrigin}
                        title="Gunakan stasiun terdekat sebagai asal"
                        aria-label="Gunakan stasiun terdekat sebagai asal"
                        onClick={onLocateOrigin}
                        className="size-9 cursor-pointer touch-manipulation rounded-full text-primary hover:bg-accent md:size-8"
                      >
                        <Crosshair
                          className={`size-4 md:size-3.5 ${locatingOrigin ? "animate-spin" : ""}`}
                          aria-hidden="true"
                        />
                      </Button>
                    ) : null
                  }
                  onSelect={(item) => onSetOrigin(item.id)}
                  onClear={() => onSetOrigin(null)}
                  onQueryChange={onSearchQueryChange}
                />

                <TransitSearchBox
                  id="destInput"
                  label="Stasiun tujuan"
                  visibleLabel="Tujuan"
                  placeholder="Stasiun tujuan"
                  filterType="station"
                  operationalOnly
                  limit={7}
                  valueLabel={destStation?.name || ""}
                  searchIndex={searchIndex}
                  inputClassName="bg-card"
                  onSelect={(item) => onSetDest(item.id)}
                  onClear={() => onSetDest(null)}
                  onQueryChange={onSearchQueryChange}
                />
              </div>
            </div>

            <Button
              type="button"
              variant="default"
              size="icon"
              title="Tukar Dari dan Tujuan"
              aria-label="Tukar Dari dan Tujuan"
              disabled={!originId && !destId}
              onClick={handleSwapClick}
              className="size-11 shrink-0 cursor-pointer touch-manipulation rounded-full shadow-md active:translate-y-0 active:scale-95 md:size-10"
            >
              <ArrowUpDown
                style={{ transform: `rotate(${swapRotation}deg)` }}
                className="size-4 transition-transform duration-200 motion-reduce:transition-none"
                aria-hidden="true"
              />
            </Button>
          </div>

          {/* Bilah Parameter 1 Baris + Drawer Inline (dibungkus 1 node agar space-y induk tidak menyisakan celah saat drawer tertutup) */}
          <div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-expanded={showTimePicker}
                onClick={() => setActiveDrawer((v) => (v === "time" ? null : "time"))}
                className={`flex min-h-11 min-w-0 flex-1 cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left transition-colors md:min-h-10 ${
                  showTimePicker
                    ? "border-primary/45 bg-accent/60 text-foreground"
                    : "border-border/70 bg-muted/40 text-foreground hover:bg-muted/70 active:bg-muted"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Clock className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate text-xs font-bold">
                    {timeSummary} · {dateMeta.label}
                  </span>
                </span>
                <ChevronDown
                  className={`size-3.5 shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none ${
                    showTimePicker ? "rotate-180 text-primary" : "text-muted-foreground"
                  }`}
                  aria-hidden="true"
                />
              </button>

              {hasRoutePrefs && (
                <button
                  type="button"
                  aria-expanded={showRoutePrefs}
                  aria-label={
                    hasCustomRoutePrefs
                      ? `Opsi rute aktif: ${routePrefsSummary}`
                      : "Atur opsi rute dan jeda transit"
                  }
                  onClick={() => setActiveDrawer((v) => (v === "prefs" ? null : "prefs"))}
                  className={`inline-flex min-h-11 shrink-0 cursor-pointer touch-manipulation items-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-bold transition-colors md:min-h-10 ${
                    showRoutePrefs || hasCustomRoutePrefs
                      ? "border-primary/45 bg-accent/65 text-accent-foreground"
                      : "border-border/70 bg-muted/40 text-foreground hover:bg-muted/70 active:bg-muted"
                  }`}
                >
                  <SlidersHorizontal className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>Opsi</span>
                  {hasCustomRoutePrefs && (
                    <span className="inline-flex size-4 items-center justify-center rounded-full bg-primary text-3xs font-extrabold tabular-nums text-primary-foreground">
                      {customPrefsCount}
                    </span>
                  )}
                  <ChevronDown
                    className={`size-3.5 shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none ${
                      showRoutePrefs ? "rotate-180 text-primary" : "text-muted-foreground"
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>

            {/* Ringkasan halus saat opsi rute dikustomisasi & panel tertutup */}
            {hasRoutePrefs && hasCustomRoutePrefs && !showRoutePrefs && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-accent/40 px-3 py-1.5 text-2xs font-semibold text-accent-foreground">
                <span className="truncate">Opsi aktif: {routePrefsSummary}</span>
                <button
                  type="button"
                  onClick={() => setActiveDrawer("prefs")}
                  className="relative shrink-0 cursor-pointer touch-manipulation rounded-md px-1 py-0.5 font-bold text-primary transition-colors hover:underline active:bg-primary/10 after:absolute after:-inset-2 after:content-[''] md:after:inset-0"
                >
                  Ubah
                </button>
              </div>
            )}

            {/* Panel Inline: Atur Tanggal & Jam Berangkat */}
            <div
              aria-hidden={!showTimePicker}
              inert={!showTimePicker}
              className={`grid transition-[grid-template-rows,opacity] motion-reduce:transition-none ${
                showTimePicker
                  ? "grid-rows-[1fr] opacity-100 duration-200 ease-out"
                  : "grid-rows-[0fr] opacity-0 duration-150 ease-in"
              }`}
            >
              <div className="min-h-0 overflow-hidden">
                <div className="mt-3 space-y-3 rounded-2xl border border-border/70 bg-muted/30 p-3">
                  {/* Bagian 1: Tanggal */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <span className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">
                        Tanggal
                      </span>
                      {dateMeta.shortDate && (
                        <span className="text-xs font-semibold text-muted-foreground">
                          {dateMeta.shortDate}
                          {dateMeta.dayType ? ` · ${dateMeta.dayType}` : ""}
                        </span>
                      )}
                    </div>
                    <div
                      role="group"
                      aria-label="Pilih tanggal keberangkatan"
                      className="grid grid-cols-3 gap-2 rounded-xl bg-muted p-1"
                    >
                      <button
                        type="button"
                        aria-pressed={isToday && !showDateInput}
                        onClick={() => {
                          setShowDateInput(false);
                          onChangeDepartDate?.(todayIso);
                        }}
                        className={`min-h-11 cursor-pointer touch-manipulation rounded-lg px-2 text-xs font-bold transition-[color,background-color,box-shadow] md:h-9 md:min-h-0 ${
                          isToday && !showDateInput
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground hover:text-foreground active:bg-muted/80"
                        }`}
                      >
                        Hari ini
                      </button>
                      <button
                        type="button"
                        aria-pressed={isTomorrow && !showDateInput}
                        onClick={() => {
                          setShowDateInput(false);
                          onChangeDepartDate?.(tomorrowIso);
                        }}
                        className={`min-h-11 cursor-pointer touch-manipulation rounded-lg px-2 text-xs font-bold transition-[color,background-color,box-shadow] md:h-9 md:min-h-0 ${
                          isTomorrow && !showDateInput
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground hover:text-foreground active:bg-muted/80"
                        }`}
                      >
                        Besok
                      </button>
                      <button
                        type="button"
                        aria-pressed={isCustomDate || showDateInput}
                        onClick={() => {
                          setShowDateInput(true);
                          setTimeout(() => {
                            dateInputRef.current?.focus();
                            try {
                              dateInputRef.current?.showPicker?.();
                            } catch {
                              // Abaikan bila browser menolak showPicker tanpa gestur langsung.
                            }
                          }, 0);
                        }}
                        className={`min-h-11 cursor-pointer touch-manipulation rounded-lg px-2 text-xs font-bold transition-[color,background-color,box-shadow] md:h-9 md:min-h-0 ${
                          isCustomDate || showDateInput
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground hover:text-foreground active:bg-muted/80"
                        }`}
                      >
                        Tanggal lain
                      </button>
                    </div>

                    {(isCustomDate || showDateInput) && (
                      <Input
                        ref={dateInputRef}
                        id="departDateInput"
                        type="date"
                        aria-label="Tanggal keberangkatan"
                        min={todayIso || undefined}
                        value={departDate || todayIso}
                        onChange={(e) => {
                          if (e.target.value) onChangeDepartDate?.(e.target.value);
                        }}
                        className="h-11 w-full rounded-xl border-border/80 bg-card px-3 text-base font-bold tabular-nums text-foreground shadow-none md:h-9 md:text-sm"
                      />
                    )}
                  </div>

                  {/* Bagian 2: Jam berangkat */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <span className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">
                        Jam berangkat
                      </span>
                      <span className="text-xs font-semibold text-muted-foreground">WIB</span>
                    </div>
                    <div
                      role="group"
                      aria-label="Pilih mode jam berangkat"
                      className="grid grid-cols-3 gap-2 rounded-xl bg-muted p-1"
                    >
                      <button
                        type="button"
                        disabled={!isToday}
                        aria-pressed={isLiveNow}
                        title={!isToday ? "Hanya tersedia untuk hari ini" : undefined}
                        onClick={() => {
                          setShowDateInput(false);
                          onChangeScheduleTimeFilter?.("");
                        }}
                        className={`min-h-11 touch-manipulation rounded-lg px-2 text-xs font-bold transition-[color,background-color,box-shadow] md:h-9 md:min-h-0 ${
                          !isToday
                            ? "cursor-not-allowed text-muted-foreground opacity-50"
                            : isLiveNow
                            ? "cursor-pointer bg-card text-foreground shadow-2xs"
                            : "cursor-pointer text-muted-foreground hover:text-foreground active:bg-muted/80"
                        }`}
                      >
                        Sekarang
                      </button>
                      <button
                        type="button"
                        aria-pressed={isAnytime || isPeriodFilter}
                        onClick={() => onChangeScheduleTimeFilter?.("any")}
                        className={`min-h-11 cursor-pointer touch-manipulation rounded-lg px-1.5 text-xs font-bold transition-[color,background-color,box-shadow] md:h-9 md:min-h-0 ${
                          isAnytime || isPeriodFilter
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground hover:text-foreground active:bg-muted/80"
                        }`}
                      >
                        Semua jadwal
                      </button>
                      <button
                        type="button"
                        aria-pressed={isSpecificTime}
                        onClick={() => {
                          if (!isSpecificTime) {
                            onChangeScheduleTimeFilter?.(isToday ? defaultTimeLabel || "08:00" : "08:00");
                          }
                          setTimeout(() => {
                            timeInputRef.current?.focus();
                            try {
                              timeInputRef.current?.showPicker?.();
                            } catch {
                              // Abaikan bila browser menolak showPicker.
                            }
                          }, 0);
                        }}
                        className={`min-h-11 cursor-pointer touch-manipulation rounded-lg px-2 text-xs font-bold transition-[color,background-color,box-shadow] md:h-9 md:min-h-0 ${
                          isSpecificTime
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground hover:text-foreground active:bg-muted/80"
                        }`}
                      >
                        Pilih jam
                      </button>
                    </div>

                    {isSpecificTime && (
                      <Input
                        ref={timeInputRef}
                        id="departTimeInput"
                        type="time"
                        aria-label="Jam berangkat"
                        value={scheduleTimeFilter}
                        onChange={(e) => onChangeScheduleTimeFilter?.(e.target.value)}
                        className="h-11 w-full rounded-xl border-border/80 bg-card px-3 text-base font-bold tabular-nums text-foreground shadow-none md:h-9 md:text-sm"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Panel Inline: Opsi Rute (Jeda Transit & Pilihan Jalur Lingkar) */}
            {hasRoutePrefs && (
              <div
                aria-hidden={!showRoutePrefs}
                inert={!showRoutePrefs}
                className={`grid transition-[grid-template-rows,opacity] motion-reduce:transition-none ${
                  showRoutePrefs
                    ? "grid-rows-[1fr] opacity-100 duration-200 ease-out"
                    : "grid-rows-[0fr] opacity-0 duration-150 ease-in"
                }`}
              >
                <div className="min-h-0 overflow-hidden">
                  <div className="mt-3 divide-y divide-border/60 rounded-2xl border border-border/70 bg-muted/30">
                    {hasTransferPrefs && (
                      <div className="space-y-2.5 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="block text-xs font-bold text-foreground">
                              Jeda transit
                              {transferStations.length === 1 && activeBufferStation
                                ? ` di ${activeBufferStation.name}`
                                : ""}
                            </span>
                            <p className="mt-0.5 text-2xs text-muted-foreground">
                              Minimal waktu pindah jalur sebelum naik kereta berikutnya
                            </p>
                          </div>
                          <span className="shrink-0 text-2xs font-semibold tabular-nums text-primary">
                            {customBufferCount === 0
                              ? "Normal (3 mnt)"
                              : transferStations.length === 1
                              ? `Min. ${formatDuration(activeStationBufferMin)}`
                              : `${customBufferCount} stasiun`}
                          </span>
                        </div>

                        {transferStations.length > 1 && (
                          <div
                            role="group"
                            aria-label="Pilih stasiun untuk atur jeda transit"
                            className="flex flex-wrap items-center gap-2"
                          >
                            {transferStations.map((st) => {
                              const picked = activeBufferStation?.id === st.id;
                              const stMin = transferBuffers[st.id] || 3;
                              return (
                                <button
                                  key={st.id}
                                  type="button"
                                  aria-pressed={picked}
                                  onClick={() => setSelectedBufferStationId(st.id)}
                                  className={`inline-flex min-h-10 cursor-pointer touch-manipulation items-center gap-1 rounded-full border px-3 text-xs font-bold transition-colors md:min-h-8 ${
                                    picked
                                      ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                                      : "border-border/80 bg-card text-foreground hover:bg-muted active:bg-muted/80"
                                  }`}
                                >
                                  <span>{st.name}</span>
                                  {stMin > 3 && (
                                    <span
                                      className={`text-2xs font-semibold tabular-nums ${
                                        picked ? "opacity-90" : "text-primary"
                                      }`}
                                    >
                                      · {formatDuration(stMin)}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {activeBufferStation && (
                          <div
                            role="group"
                            aria-label={`Pilih minimal jeda tunggu di ${activeBufferStation.name}`}
                            className="grid grid-cols-5 gap-1 rounded-xl bg-muted p-1"
                          >
                            {TRANSFER_BUFFERS.map((b) => {
                              const active = activeStationBufferMin === b.min;
                              return (
                                <button
                                  key={b.min}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() =>
                                    onChangeTransferBuffer?.(activeBufferStation.id, b.min)
                                  }
                                  className={`min-h-10 min-w-0 cursor-pointer touch-manipulation rounded-lg px-1 text-2xs font-bold transition-[color,background-color,box-shadow] md:h-9 md:min-h-0 ${
                                    active
                                      ? "bg-card text-foreground shadow-2xs"
                                      : "text-muted-foreground hover:text-foreground active:bg-muted/80"
                                  }`}
                                >
                                  {b.label}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {hasLoopPrefs && (
                      <div className="space-y-2 p-3">
                        <div className="min-w-0">
                          <span className="block text-xs font-bold text-foreground">
                            Pilihan jalur lingkar
                          </span>
                          <p className="mt-0.5 text-2xs text-muted-foreground">
                            Pilih lintasan yang ingin dilewati pada koridor lingkar
                          </p>
                        </div>
                        <div
                          role="radiogroup"
                          aria-label="Pilih jalur utama atau alternatif memutar"
                          className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1"
                        >
                          {[
                            {
                              val: false,
                              title: directRouteOption.viaLabel || "Jalur utama",
                              tag: "Rute utama",
                              opt: directRouteOption,
                            },
                            {
                              val: true,
                              title: loopRouteOption.viaLabel || "Jalur memutar",
                              tag: "Alternatif memutar",
                              opt: loopRouteOption,
                            },
                          ].map(({ val, title, tag, opt }) => {
                            const active = useLoopRoute === val;
                            return (
                              <button
                                key={tag}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                onClick={() => onChangeUseLoopRoute?.(val)}
                                className={`flex min-h-11 cursor-pointer touch-manipulation flex-col items-start justify-center rounded-lg px-2.5 py-2 text-left transition-[color,background-color,box-shadow] ${
                                  active
                                    ? "bg-card text-foreground shadow-2xs"
                                    : "text-muted-foreground hover:text-foreground active:bg-muted/80"
                                }`}
                              >
                                <span className="text-3xs font-bold tracking-wide text-muted-foreground uppercase">
                                  {tag}
                                </span>
                                <span className="mt-0.5 line-clamp-1 text-xs font-extrabold text-foreground">
                                  {title}
                                </span>
                                <span className="mt-0.5 text-2xs font-medium tabular-nums text-muted-foreground">
                                  {formatDuration(opt.totalMinutes)}
                                  {opt.transfers > 0 ? ` · ${opt.transfers}× transit` : " · langsung"}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Tombol GPS Stasiun Terdekat — tampil penuh hanya saat asal belum diisi */}
          {!originId && (
            <Button
              type="button"
              variant="secondary"
              disabled={locatingOrigin}
              onClick={onLocateOrigin}
              className="h-11 w-full cursor-pointer touch-manipulation rounded-2xl px-3 text-xs font-bold text-secondary-foreground md:h-10"
            >
              <Crosshair
                className={`size-3.5 shrink-0 text-primary ${locatingOrigin ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span className="truncate">
                {locatingOrigin ? "Mencari…" : "Gunakan stasiun terdekat sebagai asal"}
              </span>
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Hasil Rute */}
      {originId && destId ? (
        route ? (
          route.sameStation ? (
            <Card size="sm" className="rounded-3xl border border-border/80 bg-card py-5 text-center shadow-xs ring-0">
              <CardContent className="px-4 text-xs text-muted-foreground">
                Titik <span className="font-bold text-foreground">Dari</span> dan{" "}
                <span className="font-bold text-foreground">Tujuan</span> sama. Pilih stasiun yang
                berbeda.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {/* Daftar Opsi Rute bergaya Google Maps (Tercepat / Alternatif + rantai jalur) */}
              {routeOptions.length > 1 && (
                <Card
                  size="sm"
                  className="gap-0 overflow-hidden rounded-3xl border border-border/80 bg-card py-0 shadow-xs ring-0"
                >
                  <div className="flex items-center justify-between border-b border-border/60 bg-muted/35 px-4 py-2">
                    <span className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                      {routeOptions.length} rute tersedia
                    </span>
                    <span className="text-2xs font-medium text-muted-foreground">
                      Pilih untuk lihat detail
                    </span>
                  </div>
                  <div role="radiogroup" aria-label="Pilih opsi rute" className="divide-y divide-border/70">
                    {routeOptions.map((opt, idx) => {
                      const active = idx === selectedRouteIdx;
                      const firstRide = opt.legs.find((l) => l.type === "ride");
                      const optFare = estimateRouteFare(opt, departInfo);
                      const totalWalkMin = opt.legs
                        .filter((l) => l.type === "walk")
                        .reduce((acc, l) => acc + (l.minutes || 0), 0);

                      return (
                        <button
                          key={`${opt.viaLabel}-${idx}`}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onSelectRouteIdx?.(idx)}
                          className={`relative flex w-full cursor-pointer touch-manipulation items-start gap-3 border-l-4 px-3.5 py-3 text-left transition-colors ${
                            active
                              ? "border-l-primary bg-accent/45"
                              : "border-l-transparent bg-card hover:bg-muted/50 active:bg-muted"
                          }`}
                        >
                          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                            <ModeIcon
                              mode={firstRide?.line?.mode || "krl"}
                              className="size-3.5"
                            />
                          </span>

                          <div className="min-w-0 flex-1 space-y-1.5">
                            {/* Baris 1: Jam berangkat – tiba + label Tercepat / Paling lambat + durasi */}
                            <div className="flex items-baseline justify-between gap-2">
                              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                <span className="text-sm font-extrabold tabular-nums text-foreground">
                                  {opt.departTime}–{opt.arriveTime}
                                </span>
                                {opt.speedTag && SPEED_TAG_META[opt.speedTag] && (
                                  <Badge
                                    variant={SPEED_TAG_META[opt.speedTag].variant}
                                    className={SPEED_TAG_META[opt.speedTag].className}
                                  >
                                    {SPEED_TAG_META[opt.speedTag].label}
                                  </Badge>
                                )}
                              </div>
                              <span className="shrink-0 text-xs font-extrabold tabular-nums text-foreground">
                                {formatDuration(opt.totalMinutes)}
                              </span>
                            </div>

                            {/* Baris 2: Rantai segmen jalur (chevron menempel di kanan pil agar baris baru tidak diawali '>') */}
                            <div className="flex flex-wrap items-center gap-1 text-2xs">
                              {opt.legs.map((leg, li) => (
                                <span key={li} className="inline-flex items-center gap-1">
                                  {leg.type === "walk" ? (
                                    <span className="inline-flex items-center gap-0.5 rounded-md bg-muted px-1.5 py-0.5 text-2xs font-semibold text-muted-foreground">
                                      <Footprints className="size-3" aria-hidden="true" />
                                      {leg.minutes} mnt
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-card py-0.5 pr-2 pl-0.5 font-bold text-foreground">
                                      <ModeRingBadge
                                        mode={leg.line.mode}
                                        line={leg.line}
                                        size="xs"
                                      />
                                      <span className="max-w-[140px] truncate">
                                        {leg.line.mode === "mikrotrans"
                                          ? "Mikrotrans"
                                          : getLineDisplayName(leg.line).replace("Commuter Line ", "")}
                                      </span>
                                    </span>
                                  )}
                                  {li < opt.legs.length - 1 && (
                                    <ChevronRight
                                      className="size-3 shrink-0 text-muted-foreground/70"
                                      aria-hidden="true"
                                    />
                                  )}
                                </span>
                              ))}
                            </div>

                            {/* Baris 3: Ringkasan via, transit, jalan kaki & estimasi tarif */}
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-2xs text-muted-foreground">
                              {opt.viaLabel && opt.viaLabel !== "Langsung" && (
                                <>
                                  <span className="font-semibold text-foreground/80">
                                    {opt.viaLabel}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                </>
                              )}
                              <span className="tabular-nums">
                                {opt.transfers === 0 ? "Langsung" : `${opt.transfers}× transit`}
                              </span>
                              {totalWalkMin > 0 && (
                                <span className="inline-flex items-center gap-0.5 tabular-nums">
                                  <span aria-hidden="true">·</span>
                                  <Footprints className="size-3" aria-hidden="true" />
                                  {totalWalkMin} mnt
                                </span>
                              )}
                              {optFare && (
                                <span className="inline-flex items-center gap-1 font-bold tabular-nums text-foreground">
                                  <span aria-hidden="true">·</span>
                                  <Ticket className="size-3 text-muted-foreground" aria-hidden="true" />
                                  {isRoundTrip
                                    ? `${optFare.roundTrip.totalFareLabel} PP`
                                    : optFare.oneWay.totalFareLabel}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </Card>
              )}

              {/* Pada mode rencana (besok/tanggal sendiri/kapan saja), tampilkan daftar jadwal di atas tiket */}
              {isPlanAhead && dayDeparturesCard}

              {route.legs?.some((l) => l.type === "ride" && l.line?.mode === "bsd") && (
                <BsdLinkNotice compact />
              )}

              {/* Kartu Tiket / Detail Perjalanan Rute Terpilih */}
              <Card
                size="sm"
                className="gap-0 overflow-hidden rounded-3xl border border-border/80 bg-card py-0 shadow-sm ring-0"
              >
                <div className="bg-primary px-4 pt-4 pb-4 text-primary-foreground dark:bg-accent dark:text-accent-foreground">
                  <div className="space-y-3">
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-2xs font-bold tracking-wider text-primary-foreground/90 uppercase dark:text-muted-foreground">
                          {route.viaLabel && route.viaLabel !== "Langsung"
                            ? route.viaLabel
                            : "Detail perjalanan"}
                          {route.speedTag && SPEED_TAG_META[route.speedTag]
                            ? ` · ${SPEED_TAG_META[route.speedTag].label}`
                            : ""}
                          {route.nextDay
                            ? " · Besok"
                            : Number.isFinite(route.arriveSec) && route.arriveSec >= 86400
                              ? " · Tiba besok"
                              : ""}
                        </p>
                        <span className="shrink-0 rounded-full bg-primary-foreground/18 px-2.5 py-0.5 text-2xs font-extrabold tabular-nums dark:bg-primary/20 dark:text-accent-foreground">
                          {formatDuration(route.totalMinutes)}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-baseline gap-2">
                        {route.departTime && route.arriveTime ? (
                          <span className="text-2xl font-extrabold leading-none tracking-tight tabular-nums dark:text-foreground">
                            {route.departTime} → {route.arriveTime}
                          </span>
                        ) : (
                          <span className="text-2xl font-extrabold leading-none tracking-tight tabular-nums dark:text-foreground">
                            {formatDuration(route.totalMinutes)}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-2xs font-medium text-primary-foreground/90 tabular-nums dark:text-muted-foreground">
                        {route.transfers === 0 ? "Langsung" : `${route.transfers}× transit`} ·{" "}
                        {route.totalStops} pemberhentian
                        {showOriginWait && route.waitMinutes > 0
                          ? ` · tunggu ${route.waitMinutes} mnt`
                          : ""}
                      </p>

                      {/* Rantai Jalur Ringkas 1 Baris (menggantikan kotak Dari/Tujuan duplikat) */}
                      <div className="mt-2.5 flex flex-wrap items-center gap-1 text-2xs">
                        {route.legs
                          .filter((l) => l.type === "ride")
                          .map((leg, li, arr) => (
                            <span
                              key={`${leg.line.id}-${li}`}
                              className="inline-flex items-center gap-1"
                            >
                              <span className="inline-flex items-center gap-1 rounded-full bg-primary-foreground/15 py-0.5 pr-2 pl-0.5 font-bold text-primary-foreground dark:bg-card/85 dark:text-foreground">
                                <ModeRingBadge mode={leg.line.mode} line={leg.line} size="2xs" />
                                <span className="max-w-[120px] truncate">
                                  {leg.line.mode === "mikrotrans"
                                    ? "Mikrotrans"
                                    : getLineDisplayName(leg.line).replace("Commuter Line ", "")}
                                </span>
                              </span>
                              {li < arr.length - 1 && (
                                <ChevronRight
                                  className="size-3 shrink-0 opacity-75"
                                  aria-hidden="true"
                                />
                              )}
                            </span>
                          ))}
                      </div>

                      {isTrackingThisTrip ? (
                        <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-primary-foreground/20 px-2 py-0.5 text-2xs font-bold text-primary-foreground dark:bg-primary/25 dark:text-foreground">
                          <Radio className="size-3" aria-hidden="true" />
                          Sedang dilacak · {activeTrackingSession.departureTime}
                        </p>
                      ) : trackingEligibility?.resolvedFromAnytime &&
                        trackingEligibility?.targetRoute?.departTime ? (
                        <p className="mt-2 text-2xs font-medium text-primary-foreground/85 tabular-nums dark:text-muted-foreground">
                          Lacak GPS mengunci jadwal terdekat ({trackingEligibility.targetRoute.departTime})
                        </p>
                      ) : null}
                    </div>

                    <div className={`grid gap-2 ${showTrackAction ? "grid-cols-3" : "grid-cols-2"}`}>
                      {showTrackAction &&
                        (isTrackingThisTrip && !activeTrackingSession?.isSimulation ? (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            aria-pressed={true}
                            onClick={onStopTracking}
                            className="h-10 w-full cursor-pointer touch-manipulation rounded-full bg-primary-foreground px-2 text-xs font-bold text-primary hover:bg-primary-foreground/90 dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90 md:h-9"
                          >
                            <Square className="size-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">Stop GPS</span>
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={!canTrackRoute}
                            title={!canTrackRoute ? trackingEligibility?.reason : undefined}
                            onClick={() => onStartTracking?.(route)}
                            className="h-10 w-full cursor-pointer touch-manipulation rounded-full bg-primary-foreground px-2 text-xs font-bold text-primary hover:bg-primary-foreground/90 disabled:cursor-not-allowed disabled:opacity-55 dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90 md:h-9"
                          >
                            <Navigation className="size-3.5 shrink-0 fill-current" aria-hidden="true" />
                            <span className="truncate">Lacak</span>
                          </Button>
                        ))}
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        aria-pressed={Boolean(activeTrackingSession?.isSimulation)}
                        onClick={() => {
                          if (activeTrackingSession?.isSimulation) {
                            onStopTracking?.();
                          } else {
                            onStartSimulation?.(route);
                          }
                        }}
                        className={`h-10 w-full cursor-pointer touch-manipulation rounded-full px-2 text-xs font-bold md:h-9 ${
                          !showTrackAction
                            ? "bg-primary-foreground text-primary hover:bg-primary-foreground/90 dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90"
                            : "bg-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/30 dark:bg-card dark:text-foreground dark:hover:bg-muted"
                        }`}
                      >
                        {activeTrackingSession?.isSimulation ? (
                          <>
                            <Square className="size-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">Stop Sim</span>
                          </>
                        ) : (
                          <>
                            <Play className="size-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">Simulasi</span>
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={onFocusRoute}
                        className="h-10 w-full cursor-pointer touch-manipulation rounded-full bg-primary-foreground/15 px-2 text-xs font-bold text-primary-foreground hover:bg-primary-foreground/25 dark:bg-card dark:text-foreground dark:hover:bg-muted md:h-9"
                      >
                        <Navigation className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">Fokus peta</span>
                      </Button>
                    </div>
                  </div>
                  {!isTrackingThisTrip && !canTrackRoute && trackingEligibility?.reason && (
                    <p className="mt-2 text-2xs font-medium text-primary-foreground/85 dark:text-muted-foreground">
                      {trackingEligibility.reason}
                    </p>
                  )}
                </div>

                {/* Pemisah Perforasi Tiket */}
                <div className="relative flex items-center" aria-hidden="true">
                  <span className="-ml-2.5 size-5 shrink-0 rounded-full border border-border/80 bg-background" />
                  <div className="w-full border-t border-dashed border-border" />
                  <span className="-mr-2.5 size-5 shrink-0 rounded-full border border-border/80 bg-background" />
                </div>

                {/* Banner Pemulihan 1-Ketuk saat Jadwal Rute Hari Ini Sudah Lewat */}
                {isToday &&
                  !route.nextDay &&
                  route.hasRealSchedule &&
                  onResetToNow &&
                  isDepartureMissed(route.departSec, nowSec) && (
                    <div
                      role="status"
                      className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-status-warn/10 px-4 py-2.5 text-xs"
                    >
                      <span className="flex min-w-0 items-center gap-1.5 font-semibold text-foreground">
                        <AlertTriangle
                          className="size-3.5 shrink-0 text-status-warn"
                          aria-hidden="true"
                        />
                        <span className="truncate tabular-nums">
                          Keberangkatan {route.departTime} sudah lewat
                        </span>
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        onClick={onResetToNow}
                        className="h-10 shrink-0 cursor-pointer touch-manipulation rounded-full px-3 text-2xs font-bold md:h-8"
                      >
                        Perbarui sekarang
                      </Button>
                    </div>
                  )}

                {/* Strip Ringkasan Tarif & Saldo Aman Kartu Prepaid (ringkas 1 baris, buka untuk PP & catatan) */}
                {routeFare && activeTripFare && (
                  <div className="border-b border-dashed border-border bg-muted/35 text-xs">
                    <button
                      type="button"
                      aria-expanded={showFareDetail}
                      onClick={() => setShowFareDetail((v) => !v)}
                      className="flex min-h-11 w-full cursor-pointer touch-manipulation items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors hover:bg-muted/60 active:bg-muted md:min-h-10"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Ticket className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        <span className="truncate font-bold tabular-nums text-foreground">
                          {activeTripFare.totalFareLabel}
                          {isRoundTrip && !routeFare.isFree ? " PP" : ""}
                          <span className="font-medium text-muted-foreground">
                            {routeFare.hasPrepaidTap
                              ? ` · Min. saldo ${formatRupiah(activeTripFare.safePrepaidBalance)}`
                              : routeFare.hasKmtOrTicket
                              ? ` · KMT min. ${formatRupiah(activeTripFare.safeKmtBalance)}`
                              : routeFare.hasTicketOnly
                              ? " · Tiket Access by KAI"
                              : " · Tanpa kartu tap"}
                          </span>
                        </span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 text-2xs font-semibold text-primary">
                        {showFareDetail ? "Tutup" : "Detail & PP"}
                        <ChevronDown
                          className={`size-3.5 transition-transform duration-200 ease-out motion-reduce:transition-none ${showFareDetail ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        />
                      </span>
                    </button>

                    <div
                      aria-hidden={!showFareDetail}
                      inert={!showFareDetail}
                      className={`grid transition-[grid-template-rows,opacity] motion-reduce:transition-none ${
                        showFareDetail
                          ? "grid-rows-[1fr] opacity-100 duration-200 ease-out"
                          : "grid-rows-[0fr] opacity-0 duration-150 ease-in"
                      }`}
                    >
                      <div className="min-h-0 overflow-hidden">
                        <div className="space-y-2.5 border-t border-border/60 px-4 pt-2.5 pb-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-foreground">Tarif &amp; saldo kartu</span>
                          <div
                            role="group"
                            aria-label="Pilih sekali jalan atau pulang-pergi"
                            className="inline-flex gap-1 rounded-xl bg-muted p-1"
                          >
                            <button
                              type="button"
                              aria-pressed={!isRoundTrip}
                              onClick={() => setTripType("oneway")}
                              className={`min-h-10 cursor-pointer touch-manipulation rounded-lg px-2.5 text-xs font-bold transition-colors md:h-8 md:min-h-0 ${
                                !isRoundTrip
                                  ? "bg-card text-foreground shadow-2xs"
                                  : "text-muted-foreground hover:text-foreground active:bg-muted/80"
                              }`}
                            >
                              Sekali jalan
                            </button>
                            <button
                              type="button"
                              aria-pressed={isRoundTrip}
                              onClick={() => setTripType("roundtrip")}
                              className={`min-h-10 cursor-pointer touch-manipulation rounded-lg px-2.5 text-xs font-bold transition-colors md:h-8 md:min-h-0 ${
                                isRoundTrip
                                  ? "bg-card text-foreground shadow-2xs"
                                  : "text-muted-foreground hover:text-foreground active:bg-muted/80"
                              }`}
                            >
                              Pulang-pergi
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div className="rounded-2xl bg-card px-3 py-2.5">
                            <p className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                              {isRoundTrip ? "Estimasi tarif PP" : "Estimasi tarif"}
                            </p>
                            <p className="mt-0.5 text-sm font-extrabold tabular-nums text-foreground">
                              {activeTripFare.totalFareLabel}
                            </p>
                            <p className="mt-0.5 text-xs leading-snug text-muted-foreground tabular-nums">
                              {routeFare.isFree
                                ? isRoundTrip
                                  ? "Pergi + pulang gratis"
                                  : "Layanan gratis"
                                : activeTripFare.prepaidFare > 0 &&
                                  (activeTripFare.ticketFare > 0 || activeTripFare.basoettaFare > 0)
                                ? `Kartu ${formatRupiah(activeTripFare.prepaidFare)} + tiket ${formatRupiah(
                                    activeTripFare.ticketFare + activeTripFare.basoettaFare
                                  )}`
                                : isRoundTrip
                                ? "Pergi + pulang (2 arah)"
                                : routeFare.segments.length > 1
                                ? `${routeFare.segments.length} moda berbayar`
                                : "1 arah perjalanan"}
                            </p>
                          </div>

                          <div className="rounded-2xl bg-card px-3 py-2.5">
                            <p className="inline-flex items-center gap-1 text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                              <CreditCard className="size-3" aria-hidden="true" />
                              {isRoundTrip ? "Saldo aman di kartu (PP)" : "Saldo aman di kartu"}
                            </p>
                            {routeFare.hasPrepaidTap ? (
                              <>
                                <p className="mt-0.5 text-sm font-extrabold tabular-nums text-foreground">
                                  {formatRupiah(activeTripFare.safePrepaidBalance)}
                                </p>
                                <p className="mt-0.5 text-xs leading-snug text-muted-foreground tabular-nums">
                                  Aman semua gate · sisa{" "}
                                  {formatRupiah(activeTripFare.remainingAfterPrepaid)}
                                </p>
                              </>
                            ) : routeFare.hasKmtOrTicket ? (
                              <>
                                <p className="mt-0.5 text-sm font-extrabold tabular-nums text-foreground">
                                  {formatRupiah(activeTripFare.safeKmtBalance)} (KMT)
                                </p>
                                <p className="mt-0.5 text-xs leading-snug text-muted-foreground tabular-nums">
                                  Kartu bank pakai tiket QR ({formatRupiah(activeTripFare.basoettaFare)})
                                </p>
                              </>
                            ) : (
                              <>
                                <p className="mt-0.5 text-sm font-extrabold text-foreground">
                                  Tidak perlu kartu tap
                                </p>
                                <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                                  {routeFare.hasTicketOnly
                                    ? isRoundTrip
                                      ? "Pesan 2× tiket via Access by KAI"
                                      : "Pesan tiket via Access by KAI"
                                    : "Gratis (Rp 0), langsung naik di halte"}
                                </p>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Catatan tambahan lintas kartu / integrasi / jam sibuk */}
                        <div className="space-y-1 text-xs leading-relaxed text-muted-foreground">
                          {routeFare.hasPrepaidTap && routeFare.hasTicketOnly && (
                            <p>
                              Segmen KA Lokal tidak memakai tap kartu—pesan{" "}
                              {isRoundTrip ? "2× tiket" : "tiket"} (
                              <span className="font-bold tabular-nums text-foreground">
                                {formatRupiah(activeTripFare.ticketFare)}
                              </span>
                              ) via Access by KAI.
                            </p>
                          )}
                          {routeFare.hasPrepaidTap && routeFare.hasKmtOrTicket && (
                            <p>
                              Segmen Basoetta memakai tiket QR (
                              <span className="font-bold tabular-nums text-foreground">
                                {formatRupiah(activeTripFare.basoettaFare)}
                              </span>
                              ) atau KMT terpisah min.{" "}
                              <span className="font-bold tabular-nums text-foreground">
                                {formatRupiah(activeTripFare.safeKmtBalance)}
                              </span>
                              .
                            </p>
                          )}
                          {routeFare.jakLingkoEligible && (
                            <p>
                              <span className="font-bold text-foreground">
                                Integrasi JakLingko (maks {isRoundTrip ? "Rp 20.000 PP" : "Rp 10.000"}):
                              </span>{" "}
                              berlaku jika kartu sudah diaktivasi, namun batas saldo min. tap-in gate awal
                              tetap berlaku.
                            </p>
                          )}
                          {isRoundTrip && hasLrtJabodebekOffPeak && (
                            <p>
                              Jika perjalanan pulang bertepatan jam sibuk LRT Jabodebek (06.00–08.59 /
                              16.00–19.59 hari kerja), siapkan cadangan tambahan hingga +Rp 10.000.
                            </p>
                          )}
                        </div>

                        {/* Simulasi saldo tiap gate (muncul saat pindah moda atau mode Pulang-pergi) */}
                        {activeGateSteps.length >= 2 && (
                          <div className="pt-0.5">
                            <button
                              type="button"
                              aria-expanded={showGateSim}
                              onClick={() => setShowGateSim((v) => !v)}
                              className="inline-flex min-h-11 cursor-pointer touch-manipulation items-center gap-1.5 rounded-full bg-card px-3.5 py-1.5 text-xs font-bold text-primary shadow-2xs ring-1 ring-border/75 transition-colors hover:bg-muted active:bg-muted/80 md:min-h-9"
                            >
                              <ChevronDown
                                className={`size-3.5 transition-transform duration-200 ease-out motion-reduce:transition-none ${showGateSim ? "rotate-180" : ""}`}
                                aria-hidden="true"
                              />
                              {showGateSim
                                ? "Sembunyikan simulasi tap-in"
                                : `Simulasi saldo tiap tap-in (${activeGateSteps.length} gate)`}
                            </button>

                            <div
                              aria-hidden={!showGateSim}
                              inert={!showGateSim}
                              className={`grid transition-[grid-template-rows,opacity] motion-reduce:transition-none ${
                                showGateSim
                                  ? "grid-rows-[1fr] opacity-100 duration-200 ease-out"
                                  : "grid-rows-[0fr] opacity-0 duration-150 ease-in"
                              }`}
                            >
                              <div className="min-h-0 overflow-hidden">
                                <ol className="mt-2 divide-y divide-border/60 overflow-hidden rounded-2xl bg-card">
                                  {activeGateSteps.map((st, si) => (
                                    <li
                                      key={`${st.phase}-${st.label}-${si}`}
                                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-1.5">
                                          <Badge
                                            variant={st.phase === "Pulang" ? "secondary" : "outline"}
                                            className="h-5 px-1.5 text-2xs font-bold"
                                          >
                                            {st.phase}
                                          </Badge>
                                          <span className="truncate font-bold text-foreground">
                                            {st.label}
                                          </span>
                                        </div>
                                        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                                          Min. tap {formatRupiah(st.minTap)} · potong{" "}
                                          {formatRupiah(st.fare)}
                                        </p>
                                      </div>
                                      <div className="shrink-0 text-right tabular-nums">
                                        <p className="font-extrabold text-foreground">
                                          {formatRupiah(st.balanceBefore)} → {formatRupiah(st.balanceAfter)}
                                        </p>
                                        <p className="text-2xs font-semibold text-muted-foreground">
                                          Tap-in lolos
                                        </p>
                                      </div>
                                    </li>
                                  ))}
                                </ol>
                              </div>
                            </div>
                          </div>
                        )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Daftar Segmen Rute + Pemisah Transit Eksplisit */}
                <CardContent className="px-4 py-1">
                  {(() => {
                    const firstRideIdx = route.legs.findIndex((l) => l.type === "ride");
                    return route.legs.map((leg, idx) => {
                      const prevLeg = idx > 0 ? route.legs[idx - 1] : null;
                      const legFare = routeFare?.legFareByIndex?.get(idx) || null;
                      const showTransferBridge =
                        prevLeg?.type === "ride" && leg.type === "ride" && leg.stops?.[0];
                      const transferWaitMin =
                        showTransferBridge &&
                        Number.isFinite(leg.departSec) &&
                        Number.isFinite(prevLeg.arriveSec)
                          ? Math.max(0, Math.round((leg.departSec - prevLeg.arriveSec) / 60))
                          : 0;
                      const transferStation = showTransferBridge ? leg.stops[0] : null;
                      const isTransferMissed = Boolean(
                        showTransferBridge &&
                          isToday &&
                          !route.nextDay &&
                          leg.scheduleSource !== "est" &&
                          isDepartureMissed(leg.departSec, nowSec)
                      );
                      const isNextMorningTransfer = Boolean(
                        showTransferBridge &&
                          Number.isFinite(leg.departSec) &&
                          Number.isFinite(prevLeg.arriveSec) &&
                          leg.departSec >= 86400 &&
                          leg.departSec - prevLeg.arriveSec > 3 * 3600
                      );
                      const isSplitRoute = Boolean(
                        baseRouteForBackup && baseRouteForBackup.legs?.length !== route.legs.length
                      );
                      const isCustomSameLineTransfer = Boolean(
                        isSplitRoute &&
                          showTransferBridge &&
                          prevLeg.line?.id === leg.line?.id
                      );
                      return (
                        <div
                          key={`${leg.type}-${idx}-${route.viaLabel || ""}`}
                          className={idx > 0 ? "border-t border-border/60" : ""}
                        >
                          {showTransferBridge && (
                            <TransferConnector
                              stationName={transferStation.name}
                              waitMinutes={transferWaitMin}
                              isContinuation={Boolean(legFare?.isContinuation)}
                              isMissed={isTransferMissed}
                              nextMorningDepartTime={
                                isNextMorningTransfer ? leg.departTime || null : null
                              }
                              onResetSplit={
                                isCustomSameLineTransfer && onResetLegBackup
                                  ? () => {
                                      setAutoExpandLegIdx(null);
                                      onResetLegBackup();
                                      setBackupNotice("Pilihan pindah dibatalkan, kembali ke rute semula.");
                                    }
                                  : undefined
                              }
                            />
                          )}
                          <RouteLegItem
                            leg={leg}
                            legFare={legFare}
                            isFirstRide={idx === firstRideIdx}
                            showOriginWait={showOriginWait}
                            hideContinuationFare={showTransferBridge}
                            defaultExpanded={autoExpandLegIdx === idx}
                            onPickBackup={
                              onPickLegBackup
                                ? (alt) => {
                                    setAutoExpandLegIdx(
                                      alt.crossBranch || alt.shortTurnStopId ? idx : null
                                    );
                                    onPickLegBackup(idx, alt);
                                    setBackupNotice(
                                      `Jadwal digeser ke keberangkatan ${alt.departTime}${
                                        alt.trainDest ? ` arah ${alt.trainDest}` : ""
                                      }${alt.via ? ` (${alt.via})` : ""}.`
                                    );
                                  }
                                : undefined
                            }
                            onSplitAtStop={
                              onSplitLegAtStop
                                ? (stopIndex, st) => {
                                    setAutoExpandLegIdx(null);
                                    onSplitLegAtStop(idx, stopIndex);
                                    setBackupNotice(
                                      `Turun & pindah kereta di ${st.name}; jadwal lanjutan diperbarui.`
                                    );
                                  }
                                : undefined
                            }
                            onSelectStation={onSelectStation}
                            onSelectLine={onSelectLine}
                          />
                        </div>
                      );
                    });
                  })()}
                </CardContent>

                <div className="flex items-start gap-2 border-t border-dashed border-border bg-muted/35 px-4 py-3 text-2xs leading-relaxed text-muted-foreground">
                  <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <p>
                    {route.hasRealSchedule
                      ? "Jam naik mengikuti jadwal resmi (Gapeka 2026 / operator); tanda ~ adalah estimasi tiba."
                      : "Estimasi waktu berdasarkan jarak antar titik (menurut jadwal)."}{" "}
                    Ketuk stasiun untuk papan keberangkatan.
                  </p>
                </div>
              </Card>

              {!isPlanAhead && dayDeparturesCard}
            </div>
          )
        ) : !schedulesReady ? (
          <Card size="sm" className="rounded-3xl border border-border/80 bg-card py-4 shadow-xs ring-0">
            <CardContent className="space-y-2.5 px-4">
              <Skeleton className="h-4 w-36 rounded-md" />
              <Skeleton className="h-14 w-full rounded-2xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </CardContent>
          </Card>
        ) : (
          <Card size="sm" className="rounded-3xl border border-border/80 bg-card py-5 text-center shadow-xs ring-0">
            <CardContent className="px-4">
              <p className="text-sm font-bold text-foreground">Rute belum ditemukan</p>
              <p className="mt-1 break-words text-xs text-muted-foreground">
                Belum ada jalur terhubung antar dua titik ini dalam jarak transfer 550 m.
              </p>
            </CardContent>
          </Card>
        )
      ) : (
        /* Kartu Rute Populer Bergaya Tiket Ringkas */
        <div className="space-y-2.5">
          {quickRoutes.length > 0 && (
            <>
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-extrabold tracking-tight text-foreground">
                  Rute populer
                </h2>
                <span className="text-2xs font-medium text-muted-foreground">
                  Ketuk untuk coba
                </span>
              </div>

              <div className="space-y-2.5">
                {quickRoutes.map((q) => (
                  <button
                    key={`${q.fromLabel}-${q.toLabel}`}
                    type="button"
                    onClick={() => {
                      onSetOrigin(q.a.id);
                      onSetDest(q.b.id);
                    }}
                    className="group block w-full cursor-pointer touch-manipulation text-left"
                  >
                    <Card
                      size="sm"
                      className="gap-2.5 rounded-3xl border border-border/80 bg-card py-3.5 shadow-2xs ring-0 transition-[border-color,box-shadow,scale] group-hover:border-primary/40 group-hover:shadow-sm group-active:scale-[0.99]"
                    >
                      <CardContent className="space-y-2.5 px-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <ModeRingBadge mode={q.mode} lineId={q.lineId} size="xs" />
                            <span className="truncate text-xs font-semibold text-muted-foreground">
                              {q.sub}
                            </span>
                          </div>
                          <Badge
                            variant="secondary"
                            className="h-5 shrink-0 px-2 text-2xs font-bold text-foreground"
                          >
                            {q.est}
                          </Badge>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-extrabold text-foreground">
                            {q.fromLabel}
                          </span>
                          <span
                            className="flex min-w-8 flex-1 items-center gap-1 text-muted-foreground/70"
                            aria-hidden="true"
                          >
                            <span className="size-1.5 rounded-full bg-primary" />
                            <span className="h-px flex-1 border-t border-dashed border-border" />
                            <ModeIcon mode={q.mode} className="size-3.5 text-primary" />
                            <span className="h-px flex-1 border-t border-dashed border-border" />
                            <ArrowRight className="size-3 text-primary" />
                          </span>
                          <span className="truncate text-sm font-extrabold text-foreground">
                            {q.toLabel}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  </button>
                ))}
              </div>
            </>
          )}

          <p className="px-1 pt-1 text-xs leading-relaxed text-muted-foreground">
            Tips: Ketuk langsung stasiun di peta untuk melihat jadwal keberangkatan atau
            menjadikannya titik asal &amp; tujuan.
          </p>
        </div>
      )}
    </div>
  );
}
