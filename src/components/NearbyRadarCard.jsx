import {
  AlertCircle,
  Compass,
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
import { ModeRingBadge, StationRingCluster } from "@/components/DetailPanels.jsx";
import { getLineVisual, getStationCodes } from "@/lib/transit.js";

function formatDistanceLabel(meters) {
  if (!Number.isFinite(meters)) return "";
  if (meters >= 1000) {
    return `~${(meters / 1000).toFixed(1).replace(".", ",")} km`;
  }
  return `~${meters} m`;
}

function formatMinutesBadge(minutesLeft, isNow) {
  if (isNow || minutesLeft <= 0) return "Sekarang";
  if (minutesLeft < 60) return `${minutesLeft} mnt`;
  const h = Math.floor(minutesLeft / 60);
  const m = minutesLeft % 60;
  return m ? `${h}j ${m}m` : `${h} jam`;
}

export default function NearbyRadarCard({
  radar,
  onClose,
  onRefresh,
  onSelectStationOption,
  onStartDepartureTracking,
  onSetOrigin,
  onOpenStationDetail,
  floating = false,
}) {
  if (!radar?.open) return null;

  const active = radar.active;
  const activeStation = active?.station || null;
  const stationCodes = activeStation ? getStationCodes(activeStation) : [];
  const hasSecondary = Boolean(radar.secondary && radar.stations?.length > 1);

  return (
    <Card
      size="sm"
      role="region"
      aria-label="Radar keberangkatan stasiun terdekat"
      className={`gap-0 overflow-hidden rounded-2xl border border-border/80 bg-card py-0 ring-0 ${
        floating ? "bg-card/95 shadow-xl backdrop-blur-md" : "shadow-xs"
      }`}
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 bg-muted/40 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary"
          >
            <Radar className={`size-4 ${radar.locating ? "animate-pulse" : ""}`} />
          </span>
          <div className="min-w-0">
            <CardTitle className="truncate text-[13px] font-extrabold text-foreground">
              {activeStation ? activeStation.name : "Stasiun Terdekat"}
            </CardTitle>
            <p className="truncate text-[11px] font-medium text-muted-foreground">
              {radar.locating
                ? "Mengunci lokasi GPS…"
                : active
                  ? `Jarak ${formatDistanceLabel(active.meters)} · Keberangkatan berikutnya`
                  : "Papan keberangkatan instan"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {active && !radar.locating && (
            <Badge
              variant="secondary"
              className="hidden h-5 px-2 text-[11px] font-bold tabular-nums text-foreground sm:inline-flex"
            >
              {formatDistanceLabel(active.meters)}
            </Badge>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Perbarui radar stasiun terdekat"
            title="Perbarui lokasi & jadwal"
            disabled={radar.locating}
            onClick={onRefresh}
            className="size-10 cursor-pointer rounded-full text-muted-foreground hover:text-foreground md:size-8"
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
            aria-label="Tutup radar stasiun terdekat"
            onClick={onClose}
            className="size-10 cursor-pointer rounded-full text-muted-foreground hover:text-foreground md:size-8"
          >
            <X className="size-4 md:size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </CardHeader>

      <Separator />

      <CardContent className="space-y-2.5 px-3.5 py-3">
        {radar.locating ? (
          <div className="space-y-2" role="status" aria-live="polite">
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
        ) : radar.error ? (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col gap-2.5 rounded-xl border border-destructive/25 bg-destructive/5 p-3"
          >
            <div className="flex items-start gap-2 text-xs text-foreground">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
              <p className="leading-relaxed">{radar.error}</p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onRefresh}
                className="h-9 cursor-pointer rounded-xl px-3 text-xs font-bold"
              >
                Coba lagi
              </Button>
            </div>
          </div>
        ) : activeStation ? (
          <>
            {hasSecondary && (
              <div
                role="group"
                aria-label="Pilih stasiun terdekat di sekitar"
                className="flex flex-wrap items-center gap-1.5"
              >
                {radar.stations.map((item) => {
                  const isCurrent = item.station.id === activeStation.id;
                  return (
                    <Button
                      key={item.station.id}
                      type="button"
                      size="sm"
                      variant={isCurrent ? "default" : "outline"}
                      aria-pressed={isCurrent}
                      onClick={() => onSelectStationOption(item.station.id)}
                      className="h-9 max-w-full cursor-pointer rounded-full px-3 text-xs font-bold"
                    >
                      <span className="truncate">{item.station.name}</span>
                      <span className="shrink-0 opacity-80 tabular-nums">
                        {formatDistanceLabel(item.meters)}
                      </span>
                    </Button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2">
              {stationCodes.length > 0 ? (
                <StationRingCluster station={activeStation} codes={stationCodes} size="sm" />
              ) : (
                <ModeRingBadge mode={activeStation.mode} size="sm" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-foreground">{activeStation.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {formatDistanceLabel(active.meters)}
                  {radar.dateLabel ? ` · ${radar.dateLabel}` : ""}
                </p>
              </div>
            </div>

            {radar.departures?.length > 0 ? (
              <ul className="space-y-1.5" aria-label="Daftar keberangkatan berikutnya">
                {radar.departures.map((dep) => {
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
                          {dep.trainId && (
                            <Badge
                              variant="secondary"
                              className="h-4 shrink-0 px-1.5 text-[10px] font-bold tabular-nums text-muted-foreground"
                            >
                              KA {dep.trainId}
                            </Badge>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {vis?.code ? `${vis.code} · ` : ""}
                          {dep.via || dep.platform || dep.lineName}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-extrabold tabular-nums text-foreground">
                          {dep.time}
                        </p>
                        <p
                          className={`text-[11px] font-bold tabular-nums ${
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
                        onClick={() => onStartDepartureTracking(activeStation, dep)}
                        className="size-10 shrink-0 cursor-pointer rounded-xl text-primary hover:bg-primary hover:text-primary-foreground md:size-8"
                      >
                        <Navigation className="size-4 md:size-3.5" aria-hidden="true" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="rounded-xl border border-border/70 bg-muted/40 px-3 py-3 text-center text-xs text-muted-foreground">
                {radar.isOperationalEnded
                  ? "Jam operasional hari ini telah berakhir. Jadwal berikutnya mulai besok pagi."
                  : "Belum ada jadwal keberangkatan tersedia untuk stasiun ini."}
              </div>
            )}

            <div className="flex items-center gap-2 pt-0.5">
              <Button
                type="button"
                size="sm"
                variant="default"
                onClick={() => onSetOrigin(activeStation.id)}
                className="h-10 flex-1 cursor-pointer gap-1.5 rounded-xl text-xs font-bold md:h-9"
              >
                <Compass className="size-3.5" aria-hidden="true" />
                Jadikan asal
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onOpenStationDetail(activeStation.id)}
                className="h-10 flex-1 cursor-pointer rounded-xl text-xs font-bold md:h-9"
              >
                Jadwal lengkap
              </Button>
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
