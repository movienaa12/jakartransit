import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  Flag,
  MapPin,
  Moon,
  Navigation,
  Plane,
  Sun,
  Sunrise,
  Sunset,
  Ticket,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BSD_LINE_META,
  findOppositePlang,
  getBoardNextStopNames,
  getDepartureTripStops,
  getDisplayLineStations,
  getLineDirections,
  getLineDisplayName,
  getLineFareInfo,
  getLineRouteLabel,
  getLineSchedule,
  getLineVisual,
  getModeIconPath,
  getStationBoard,
  getStationCodes,
  getStationFareGroups,
  getStationLineCode,
  getStationOneWayInfo,
  getStationPlatformGuide,
  getStationServiceInfo,
  isAirportDestination,
  isBusMode,
  isPlangMode,
  isStationOperational,
  KRL_LINE_META,
  MODE_META,
  sortLines,
} from "@/lib/transit.js";

function formatDotClock(timeStr) {
  return String(timeStr || "").replace(":", ".");
}

function formatPlatformParts(raw) {
  const s = String(raw || "").trim();
  const m = s.match(/^(Peron|Jalur)\s+(.+)$/i);
  if (!m) return { kind: "Peron", text: s };
  const kind = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
  const nums = m[2].split(/\s*,\s*/);
  const allInt = nums.length >= 3 && nums.every((n) => /^\d+$/.test(n));
  if (allInt) {
    const ints = nums.map(Number);
    const consecutive = ints.every((n, i) => i === 0 || n === ints[i - 1] + 1);
    if (consecutive) return { kind, text: `${ints[0]}–${ints[ints.length - 1]}` };
  }
  return { kind, text: m[2] };
}

export function PlatformBadge({ platform, size = "md", className = "" }) {
  if (!platform) return null;
  const { kind, text } = formatPlatformParts(platform);
  const title = `Peron / ${platform} (acuan umum, cek papan stasiun)`;

  if (size === "sm") {
    return (
      <span
        title={title}
        aria-label={`Berangkat dari ${platform}`}
        className={`inline-flex h-5 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-primary/30 bg-accent px-1.5 text-2xs font-bold leading-none tabular-nums text-accent-foreground select-none ${className}`}
      >
        <span className="font-semibold opacity-80">{kind}</span>
        <span className="font-extrabold">{text}</span>
      </span>
    );
  }

  return (
    <span
      title={title}
      aria-label={`Berangkat dari ${platform}`}
      className={`inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-2.5 text-xs leading-none tabular-nums text-primary-foreground shadow-2xs select-none ${className}`}
    >
      <span className="font-semibold opacity-90">{kind}</span>
      <span className="font-black">{text}</span>
    </span>
  );
}

export function AirportCodeBadge({ className = "" }) {
  return (
    <span
      title="Bandara Internasional Soekarno-Hatta (CGK)"
      aria-label="Bandara Soekarno-Hatta CGK"
      className={`inline-flex h-5 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-primary/30 bg-accent px-1.5 text-2xs font-extrabold leading-none tracking-wide text-accent-foreground select-none ${className}`}
    >
      <Plane className="size-3 shrink-0" aria-hidden="true" />
      CGK
    </span>
  );
}

export const DEPARTURE_PERIODS = [
  { id: "pagi", label: "Pagi", range: "04–11", icon: Sunrise, match: (sec) => sec < 11 * 3600 },
  { id: "siang", label: "Siang", range: "11–15", icon: Sun, match: (sec) => sec >= 11 * 3600 && sec < 15 * 3600 },
  { id: "sore", label: "Sore", range: "15–19", icon: Sunset, match: (sec) => sec >= 15 * 3600 && sec < 19 * 3600 },
  { id: "malam", label: "Malam", range: "19–24", icon: Moon, match: (sec) => sec >= 19 * 3600 },
];

const STATION_PERIODS = [
  { id: "all", label: "Semua", range: "04–24", icon: Clock, match: () => true },
  ...DEPARTURE_PERIODS,
];

export function PeriodFilterTabs({
  periods,
  counts,
  activeId,
  onSelect,
  ariaLabel,
  className = "",
  itemClassName = "",
  inactiveClassName = "hover:text-foreground",
  disableAllEmpty = false,
}) {
  return (
    <div role="group" aria-label={ariaLabel} className={className}>
      {periods.map((p) => {
        const PeriodIcon = p.icon;
        const count = counts[p.id] || 0;
        const active = activeId === p.id;
        const disabled = (disableAllEmpty || p.id !== "all") && count === 0;
        return (
          <button
            key={p.id}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            title={`${p.label} (${p.range} WIB) · ${count} jadwal`}
            onClick={() => onSelect(p.id)}
            className={`flex min-h-11 min-w-0 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 transition-[color,background-color,box-shadow] md:min-h-10 ${itemClassName} ${
              disabled
                ? "cursor-not-allowed text-muted-foreground opacity-50"
                : active
                ? "cursor-pointer bg-card text-foreground shadow-2xs"
                : `cursor-pointer text-muted-foreground active:bg-muted/80 ${inactiveClassName}`
            }`}
          >
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap text-2xs font-bold leading-none tabular-nums sm:gap-1 sm:text-xs">
              <PeriodIcon
                className={`size-3 shrink-0 sm:size-3.5 ${active ? "text-primary" : ""}`}
                aria-hidden="true"
              />
              <span>{p.label}</span>
            </span>
            <span className="whitespace-nowrap text-3xs font-medium leading-none tabular-nums text-muted-foreground sm:text-2xs">
              {p.range}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function FareInfoCard({ fareInfo, className = "" }) {
  const [isRoundTrip, setIsRoundTrip] = useState(false);

  if (!fareInfo) return null;

  const minBalanceSub =
    fareInfo.tapPolicy === "prepaid"
      ? isRoundTrip
        ? "Agar tap-in pergi & pulang lolos"
        : "Saldo minimal saat tap-in"
      : fareInfo.tapPolicy === "kmt-or-ticket"
      ? "Kartu bank beli tiket di mesin/app"
      : fareInfo.tapPolicy === "ticket-only"
      ? isRoundTrip
        ? "Beli 2× tiket via Access by KAI"
        : "Beli tiket via Access by KAI / loket"
      : "Langsung naik di halte resmi";

  const displayedFare =
    isRoundTrip && fareInfo.roundTripFareSummary
      ? fareInfo.roundTripFareSummary
      : fareInfo.fareSummary;
  const displayedBalance =
    isRoundTrip && fareInfo.roundTripSafeBalanceLabel
      ? fareInfo.roundTripSafeBalanceLabel
      : fareInfo.minBalanceLabel;

  return (
    <Card
      size="sm"
      className={`gap-0 rounded-2xl border border-border/80 bg-card py-0 shadow-xs ring-0 ${className}`}
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 px-4 pt-4 pb-3">
        <CardTitle className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
          <span className="flex size-7 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <Ticket className="size-3.5" aria-hidden="true" />
          </span>
          Tarif &amp; saldo tap
        </CardTitle>
        <div
          role="group"
          aria-label="Mode tarif sekali jalan atau pulang-pergi"
          className="inline-flex gap-2 rounded-xl bg-muted p-1"
        >
          <button
            type="button"
            aria-pressed={!isRoundTrip}
            onClick={() => setIsRoundTrip(false)}
            className={`min-h-11 cursor-pointer touch-manipulation rounded-lg px-3 text-xs font-bold transition-colors active:bg-muted/80 md:h-9 md:min-h-0 ${
              !isRoundTrip
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            1 arah
          </button>
          <button
            type="button"
            aria-pressed={isRoundTrip}
            onClick={() => setIsRoundTrip(true)}
            className={`min-h-11 cursor-pointer touch-manipulation rounded-lg px-3 text-xs font-bold transition-colors active:bg-muted/80 md:h-9 md:min-h-0 ${
              isRoundTrip
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            PP
          </button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 px-4 pb-4">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-2xl bg-muted/40 px-3 py-2.5">
            <p className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
              {isRoundTrip ? "Tarif pulang-pergi" : "Tarif"}
            </p>
            <p className="mt-0.5 text-sm font-extrabold tabular-nums text-foreground">
              {displayedFare}
            </p>
          </div>
          <div className="rounded-2xl bg-muted/40 px-3 py-2.5">
            <p className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
              {isRoundTrip ? "Saldo aman kartu (PP)" : "Saldo min. tap-in"}
            </p>
            <p className="mt-0.5 text-sm font-extrabold tabular-nums text-foreground">
              {displayedBalance}
            </p>
            <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
              {minBalanceSub}
            </p>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">{fareInfo.fareDetail}</p>

        {fareInfo.cards.length > 0 && (
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-2xs font-bold tracking-wide text-muted-foreground uppercase">
              <CreditCard className="size-3" aria-hidden="true" />
              Kartu / metode bayar
            </p>
            <div className="flex flex-wrap gap-1.5">
              {fareInfo.cards.map((card) => (
                <Badge
                  key={card}
                  variant="outline"
                  className="h-5 rounded-full border-border/80 bg-card px-2 text-2xs font-semibold text-foreground"
                >
                  {card}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {fareInfo.note && (
          <p className="break-words border-t border-dashed border-border pt-2.5 text-2xs leading-relaxed text-muted-foreground">
            {fareInfo.note}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function OneWayStationNotice({ info, className = "" }) {
  if (!info) return null;
  return (
    <Card
      size="sm"
      role="note"
      className={`gap-0 rounded-2xl border border-border/80 bg-muted/45 py-3 shadow-none ring-0 ${className}`}
    >
      <CardContent className="flex items-start gap-2.5 px-3.5 text-xs leading-relaxed text-muted-foreground">
        <span
          aria-hidden="true"
          className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-card text-foreground shadow-2xs"
        >
          <ArrowRight className="size-3.5" />
        </span>
        <div className="min-w-0 space-y-1">
          <p className="font-bold text-foreground">Stasiun satu arah ({info.directionLabel})</p>
          <p className="text-xs leading-relaxed text-muted-foreground">{info.detail}</p>
          {info.alternative && (
            <p className="text-xs font-medium leading-relaxed text-foreground/85">
              {info.alternative}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function BsdLinkNotice({ compact = false, className = "" }) {
  if (compact) {
    return (
      <div
        role="note"
        className={`flex items-start gap-2 rounded-2xl border border-border/80 bg-muted/55 px-3 py-2 text-2xs leading-relaxed text-muted-foreground ${className}`}
      >
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-foreground/75" aria-hidden="true" />
        <p className="min-w-0">
          <span className="font-bold text-foreground">Jadwal BSD Link berbasis interval:</span> sesuai
          papan informasi Terminal Intermoda BSD (tarif gratis). Untuk estimasi kedatangan &amp; live
          tracking, cek aplikasi OneSmile.
        </p>
      </div>
    );
  }

  return (
    <Card
      size="sm"
      role="note"
      className={`gap-0 rounded-3xl border border-border/80 bg-muted/45 py-3 shadow-none ring-0 ${className}`}
    >
      <CardContent className="flex items-start gap-2.5 px-4 text-xs leading-relaxed text-muted-foreground">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-card text-foreground shadow-2xs">
          <AlertTriangle className="size-3.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 space-y-0.5">
          <p className="font-bold text-foreground">Jadwal BSD Link berbasis interval (Gratis)</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Rute &amp; jam operasional mengacu pada papan informasi Terminal Intermoda BSD dan dapat
            berubah sewaktu-waktu. Cek estimasi kedatangan &amp; live tracking di aplikasi OneSmile.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export function ModeIcon({ mode, className = "size-4" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d={getModeIconPath(mode)} />
    </svg>
  );
}

/**
 * Cincin ikon jalur / kode stasiun resmi (lingkaran untuk KRL/MRT/LRT, kotak membulat untuk lokal LW/LJ/LM).
 * Jika `stationPrefix` & `stationNumber` diberikan (mis. "C" + "26" atau "LW" + "01"),
 * tampil dalam tata letak 2 baris bergaya penomoran resmi KAI Commuter / MRT / LRT.
 */
export function ModeRingBadge({
  mode,
  line,
  lineId,
  code,
  stationPrefix,
  stationNumber,
  size = "md",
  muted = false,
  className = "",
}) {
  const vis = getLineVisual(line || lineId, mode);
  const isNumbered = Boolean(stationPrefix && stationNumber !== undefined);
  const isSquare = vis.shape === "square";
  const toneCls = muted
    ? "border-dashed border-muted-foreground/55 bg-muted/65 text-muted-foreground"
    : vis.filled
      ? `${vis.bgClass} ${vis.borderClass} text-primary-foreground [text-shadow:0_0.5px_1.5px_oklch(0_0_0_/_0.32)]`
      : `bg-card text-foreground ${vis.borderClass}`;
  const tokenStyle =
    !muted && vis.varName
      ? vis.filled
        ? { backgroundColor: `var(${vis.varName})`, borderColor: `var(${vis.varName})` }
        : { borderColor: `var(${vis.varName})` }
      : undefined;

  const shapeCls = isSquare
    ? size === "2xs"
      ? "rounded-[5px]"
      : size === "xs"
      ? "rounded-[6px]"
      : size === "sm"
      ? "rounded-md"
      : size === "lg"
      ? "rounded-lg"
      : "rounded-[10px]"
    : "rounded-full";

  if (isNumbered) {
    const ringSizeCls =
      size === "xs"
        ? "size-8 border-2"
        : size === "sm"
        ? "size-9 border-[2.5px]"
        : size === "lg"
        ? "size-12 border-[3.5px]"
        : "size-10 border-[3px]";
    const prefixCls =
      size === "xs"
        ? "text-[7.5px]"
        : size === "sm"
        ? "text-[8px]"
        : size === "lg"
        ? "text-[10.5px]"
        : "text-[9px]";
    const numberCls =
      size === "xs"
        ? "text-[10.5px]"
        : size === "sm"
        ? "text-[11.5px]"
        : size === "lg"
        ? "text-[15.5px]"
        : "text-[13px]";

    return (
      <span
        aria-hidden="true"
        style={tokenStyle}
        className={`flex shrink-0 flex-col items-center justify-center shadow-2xs select-none ${shapeCls} ${ringSizeCls} ${toneCls} ${className}`}
      >
        <span className={`font-extrabold leading-none tracking-tight ${prefixCls}`}>
          {stationPrefix}
        </span>
        <span className={`mt-0.5 font-black leading-none tabular-nums tracking-tight ${numberCls}`}>
          {stationNumber || "\u00A0"}
        </span>
      </span>
    );
  }

  const raw = String(code || vis.code || "T");
  const jakMatch = raw.match(/^JAK\.?(.+)$/i);
  if (jakMatch) {
    const jakNum = jakMatch[1];
    const compactNum = jakNum.length >= 4;
    const jakSizeCls =
      size === "2xs"
        ? "size-5 border-2"
        : size === "xs"
        ? "size-6 border-2"
        : size === "sm"
        ? "size-8 border-[2.5px]"
        : size === "lg"
        ? "size-12 border-[3.5px]"
        : "size-10 border-[3px]";
    const jakTopCls =
      size === "2xs"
        ? "text-[5.5px]"
        : size === "xs"
        ? "text-[6.5px]"
        : size === "sm"
        ? "text-[7.5px]"
        : size === "lg"
        ? "text-[10px]"
        : "text-[8.5px]";
    const jakNumCls =
      size === "2xs"
        ? "text-[6.5px]"
        : size === "xs"
        ? compactNum
          ? "text-[7px]"
          : "text-[8px]"
        : size === "sm"
        ? compactNum
          ? "text-[8px]"
          : "text-[10px]"
        : size === "lg"
        ? compactNum
          ? "text-[11px]"
          : "text-[13.5px]"
        : compactNum
          ? "text-[9.5px]"
          : "text-[11.5px]";
    return (
      <span
        aria-hidden="true"
        style={tokenStyle}
        className={`flex shrink-0 flex-col items-center justify-center rounded-full shadow-2xs select-none ${jakSizeCls} ${toneCls} ${className}`}
      >
        <span className={`font-extrabold leading-none tracking-tight ${jakTopCls}`}>JAK</span>
        <span className={`mt-px font-black leading-none tabular-nums tracking-tight ${jakNumCls}`}>
          {jakNum}
        </span>
      </span>
    );
  }
  const label = raw.length > 4 ? raw.slice(0, 4) : raw;
  const compactText = label.length >= 4;
  const sizeCls =
    size === "2xs"
      ? "size-5 border-2 text-[8px]"
      : size === "xs"
      ? "size-6 border-2 text-[9px]"
      : size === "sm"
      ? `size-8 border-[2.5px] ${compactText ? "text-[9.5px]" : "text-[11px]"}`
      : size === "lg"
      ? `size-12 border-[3.5px] ${compactText ? "text-xs" : "text-sm"}`
      : `size-10 border-[3.5px] ${compactText ? "text-[10.5px]" : "text-xs"}`;

  return (
    <span
      aria-hidden="true"
      style={tokenStyle}
      className={`flex shrink-0 items-center justify-center font-extrabold tracking-tight shadow-2xs select-none ${shapeCls} ${sizeCls} ${toneCls} ${className}`}
    >
      {label}
    </span>
  );
}

/**
 * Deretan cincin jalur transit mini (20px) rapi di bawah nama stasiun — mampu menampung
 * 2, 3, 4+ logo rute (mis. Manggarai: B, A; Duri: T, A; Cikarang: LW, LJ; Jakarta Kota: TP)
 * tanpa menggeser garis rel vertikal maupun membuat baris terasa penuh.
 */
export function TransitLineRings({
  codes,
  lineById = {},
  maxVisible = 5,
  showLabel = true,
  className = "",
}) {
  if (!codes || codes.length === 0) return null;
  const shown = codes.length <= maxVisible + 1 ? codes : codes.slice(0, maxVisible);
  const rest = codes.length - shown.length;

  return (
    <span className={`inline-flex flex-wrap items-center gap-1 ${className}`}>
      {showLabel && (
        <span className="mr-0.5 text-2xs font-medium text-muted-foreground">Transit</span>
      )}
      {shown.map((c) => (
        <span
          key={c.lineId}
          title={`${c.code}${c.visual?.name ? ` — ${c.visual.name}` : ""}`}
          className="inline-flex"
        >
          <ModeRingBadge
            mode={c.mode}
            line={lineById[c.lineId]}
            lineId={c.lineId}
            code={c.prefix}
            size="2xs"
          />
        </span>
      ))}
      {rest > 0 && (
        <span className="inline-flex h-5 items-center rounded-full bg-muted px-1.5 text-2xs font-bold tabular-nums text-muted-foreground">
          +{rest}
        </span>
      )}
    </span>
  );
}

/**
 * Tumpukan cincin kode stasiun ringkas (maks. 2 cincin bertumpuk rapi + lencana "+N" bila ≥3)
 * untuk kebutuhan tampilan padat satu slot.
 */
export function StackedStationRings({
  station,
  preferredLineId,
  lineById = {},
  size = "xs",
  maxRings = 2,
  muted = false,
  className = "",
}) {
  const allCodes = getStationCodes(station);
  if (allCodes.length === 0) return null;

  const ordered = preferredLineId
    ? [
        ...allCodes.filter((c) => c.lineId === preferredLineId),
        ...allCodes.filter((c) => c.lineId !== preferredLineId),
      ]
    : allCodes;

  const shown = ordered.slice(0, maxRings);
  const extra = ordered.length - shown.length;
  const overlapCls = size === "sm" ? "-ml-2.5" : "-ml-2";

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center ${className}`}
    >
      {shown.map((c, idx) => (
        <ModeRingBadge
          key={c.lineId}
          mode={c.mode}
          line={lineById[c.lineId]}
          lineId={c.lineId}
          stationPrefix={c.prefix}
          stationNumber={c.number}
          size={size}
          muted={muted}
          className={
            idx === 0
              ? "relative z-20 ring-2 ring-card"
              : `relative z-10 ring-2 ring-card ${overlapCls}`
          }
        />
      ))}
      {extra > 0 && (
        <span className="relative z-30 -ml-1.5 flex h-4 min-w-4 items-center justify-center self-end rounded-full bg-foreground px-1 text-[8.5px] font-extrabold tabular-nums text-background ring-2 ring-card">
          +{extra}
        </span>
      )}
    </span>
  );
}

/**
 * Pil ringkas kode stasiun tambahan untuk stasiun transit multi-lin (mis. "LW01", "LJ01")
 * agar daftar tetap rapi, sejajar, dan tidak melelahkan mata.
 */
export function StationExtraCodePills({ codes, maxVisible = 3, className = "" }) {
  return (
    <TransitLineRings
      codes={codes}
      maxVisible={maxVisible}
      showLabel={false}
      className={className}
    />
  );
}

/**
 * Slot kiri tunggal yang tenang & sejajar untuk daftar stasiun dan hasil pencarian.
 * Menampilkan simbol moda transportasi (MRT, Commuter, LRT, Kalayang, BSD Link)
 * agar daftar stasiun bersih dan konsisten.
 */
export function StationRingCluster({ station, size = "md", preferredMode, muted }) {
  const isMuted = muted ?? (station ? !isStationOperational(station) : false);
  const modes = Array.from(new Set([station?.mode, ...(station?.modes || [])].filter(Boolean)));
  const activeMode =
    (preferredMode && preferredMode !== "all" && modes.includes(preferredMode) && preferredMode) ||
    modes[0] ||
    "krl";
  const mm = MODE_META[activeMode] || MODE_META.krl;

  const boxSizeCls =
    size === "xs" ? "size-8 rounded-lg" : size === "sm" ? "size-9 rounded-xl" : "size-10 rounded-xl";
  const iconSizeCls = size === "xs" ? "size-4" : "size-4.5";

  return (
    <span
      aria-hidden="true"
      title={mm.label}
      className={`flex shrink-0 items-center justify-center shadow-2xs ${boxSizeCls} ${
        isMuted ? "bg-muted text-muted-foreground" : `${mm.bgClass} text-primary-foreground`
      }`}
    >
      <ModeIcon mode={activeMode} className={iconSizeCls} />
    </span>
  );
}

export function LineDetailPanel({
  line,
  stationById,
  schedulesReady = true,
  onClose,
  onFocusLine,
  onSelectDirection,
  onSelectStation,
}) {
  const [showAllDirs, setShowAllDirs] = useState(false);
  const [expandedDirs, setExpandedDirs] = useState({});
  const [activeDirIdx, setActiveDirIdx] = useState(0);

  useEffect(() => {
    setShowAllDirs(false);
    setExpandedDirs({});
    setActiveDirIdx(0);
  }, [line.id]);

  const meta = MODE_META[line.mode] || MODE_META.tj;
  const vis = getLineVisual(line, line.mode);
  const displayName = getLineDisplayName(line);
  const routeLabel = getLineRouteLabel(line);
  const directions = getLineDirections(line);
  const hasMultiDir = directions.length >= 2;
  const safeDirIdx = hasMultiDir ? Math.min(activeDirIdx, directions.length - 1) : 0;
  const stations = getDisplayLineStations(line, stationById, safeDirIdx);
  const sched = schedulesReady ? getLineSchedule(line.id) : null;
  const fareInfo = getLineFareInfo(line, line.mode);

  const handleDirectionChange = (idx) => {
    setActiveDirIdx(idx);
    onSelectDirection?.(line.id, idx);
  };

  return (
    <div className="space-y-4">
      {/* Kartu Hero Detail Jalur */}
      <Card size="sm" className="gap-3 rounded-2xl border border-border/80 bg-card py-4 shadow-xs ring-0">
        <CardContent className="space-y-3.5 px-4">
          <div className="flex items-start gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Kembali ke daftar jalur"
              onClick={onClose}
              className="hidden size-11 shrink-0 cursor-pointer rounded-full md:inline-flex md:size-9"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Button>

            <ModeRingBadge mode={line.mode} line={line} size="md" />

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                  <span
                    aria-hidden="true"
                    style={vis.varName ? { backgroundColor: `var(${vis.varName})` } : undefined}
                    className={`size-2 shrink-0 rounded-full ${vis.bgClass}`}
                  />
                  {meta.label}
                </span>
                {vis.colorName && (
                  <Badge variant="secondary" className="h-5 px-2 text-2xs font-semibold">
                    {vis.colorName}
                  </Badge>
                )}
                <span className="text-2xs font-medium text-muted-foreground tabular-nums">
                  · {stations.length} {meta.kind === "halte" ? "halte" : "stasiun"}
                </span>
              </div>
              <h2 className="mt-1 break-words text-base font-extrabold leading-snug tracking-tight text-foreground">
                {displayName}
              </h2>
              {routeLabel && (
                <p className="mt-0.5 break-words text-xs text-muted-foreground">{routeLabel}</p>
              )}
            </div>
          </div>

          <Button
            type="button"
            variant="default"
            onClick={() => onFocusLine(line.id, hasMultiDir ? safeDirIdx : null)}
            className="h-11 w-full cursor-pointer rounded-2xl text-xs font-bold shadow-xs md:h-10"
          >
            <Navigation className="size-4" aria-hidden="true" />
            Fokus jalur di peta
          </Button>
        </CardContent>
      </Card>

      {line.mode === "bsd" && <BsdLinkNotice />}

      <FareInfoCard fareInfo={fareInfo} />

      {/* Kartu Jadwal Operasi */}
      {!schedulesReady ? (
        <Card size="sm" className="rounded-3xl border border-border/80 bg-card py-4 shadow-xs ring-0">
          <CardContent className="space-y-2 px-4">
            <Skeleton className="h-4 w-32 rounded-md" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </CardContent>
        </Card>
      ) : sched && (
        <Card size="sm" className="gap-0 rounded-3xl border border-border/80 bg-card py-0 shadow-xs ring-0">
          <CardHeader className="flex flex-row items-center justify-between gap-2 px-4 pt-4 pb-2.5">
            <CardTitle className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
              <span className="flex size-7 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <Clock className="size-3.5" aria-hidden="true" />
              </span>
              Jadwal operasi
            </CardTitle>
            <Badge
              variant="secondary"
              title={sched.disclaimer}
              className="h-5 px-2 text-2xs font-semibold text-muted-foreground"
            >
              Menurut jadwal
            </Badge>
          </CardHeader>

          <CardContent className="space-y-3 px-4 pb-4">
            <div className="divide-y divide-border/70">
              {sched.groups.map((g, gi) => {
                const dirs = Array.isArray(g.dirs) ? g.dirs : [];
                const collapsedCount = !showAllDirs && dirs.length > 3 ? dirs.length - 2 : 0;
                const shownDirs = collapsedCount > 0 ? dirs.slice(0, 2) : dirs;
                return (
                  <div key={gi} className="space-y-2 py-3 first:pt-1 last:pb-1">
                    <p className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                      {g.day}
                    </p>
                    {dirs.length > 0 && (
                      <div className="overflow-hidden rounded-2xl bg-muted/40 divide-y divide-border/60">
                        {shownDirs.map((d, di) => {
                          const dirLabel = d.from ? `${d.from} → ${d.to}` : `Ke ${d.to}`;
                          const freqText = d.hw
                            ? `Tiap ${d.hw}`
                            : d.n
                            ? `${d.n} perjalanan/hari`
                            : "";
                          const times = Array.isArray(d.times) ? d.times : [];
                          const dirKey = `${gi}-${di}`;
                          const autoOpen = times.length > 0 && times.length <= 12;
                          const canToggle = times.length > 12;
                          const isOpen = autoOpen || Boolean(expandedDirs[dirKey]);

                          const rowHeader = (
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="line-clamp-2 font-bold text-foreground">{dirLabel}</p>
                                {(freqText || d.peak || d.noDep || canToggle) && (
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground">
                                    {freqText && <span>{freqText}</span>}
                                    {d.peak && (
                                      <span className="rounded-md bg-accent px-1.5 py-0.5 text-2xs font-semibold text-accent-foreground">
                                        Sibuk {d.peak}
                                      </span>
                                    )}
                                    {d.noDep && (
                                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-2xs font-semibold text-muted-foreground">
                                        Jeda {d.noDep}
                                      </span>
                                    )}
                                    {canToggle && (
                                      <span className="inline-flex items-center gap-0.5 font-semibold text-primary">
                                        {isOpen ? "Sembunyikan jam" : `${times.length} jam`}
                                        <ChevronDown
                                          className={`size-3 transition-transform duration-200 ease-out motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
                                          aria-hidden="true"
                                        />
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                              <span className="shrink-0 font-extrabold tabular-nums text-foreground">
                                {formatDotClock(d.first)}–{formatDotClock(d.last)}
                              </span>
                            </div>
                          );

                          return (
                            <div key={di} className="text-xs">
                              {canToggle ? (
                                <button
                                  type="button"
                                  aria-expanded={isOpen}
                                  onClick={() =>
                                    setExpandedDirs((prev) => ({
                                      ...prev,
                                      [dirKey]: !prev[dirKey],
                                    }))
                                  }
                                  className="block w-full cursor-pointer touch-manipulation px-3 py-2.5 text-left transition-colors hover:bg-muted/70 active:bg-muted"
                                >
                                  {rowHeader}
                                </button>
                              ) : (
                                <div className="px-3 py-2.5">{rowHeader}</div>
                              )}
                              {times.length > 0 &&
                                (canToggle ? (
                                  <div
                                    aria-hidden={!isOpen}
                                    inert={!isOpen}
                                    className={`grid transition-[grid-template-rows,opacity] motion-reduce:transition-none ${
                                      isOpen
                                        ? "grid-rows-[1fr] opacity-100 duration-200 ease-out"
                                        : "grid-rows-[0fr] opacity-0 duration-150 ease-in"
                                    }`}
                                  >
                                    <div className="min-h-0 overflow-hidden">
                                      <div className="px-3 pt-0.5 pb-2.5">
                                        <div className="flex flex-wrap gap-1.5">
                                          {times.map((t, ti) => (
                                            <span
                                              key={`${t}-${ti}`}
                                              className="rounded-lg border border-border/75 bg-card px-2 py-0.5 text-2xs font-bold tabular-nums text-foreground"
                                            >
                                              {formatDotClock(t)}
                                            </span>
                                          ))}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="-mt-0.5 px-3 pb-2.5">
                                    <div className="flex flex-wrap gap-1.5">
                                      {times.map((t, ti) => (
                                        <span
                                          key={`${t}-${ti}`}
                                          className="rounded-lg border border-border/75 bg-card px-2 py-0.5 text-2xs font-bold tabular-nums text-foreground"
                                        >
                                          {formatDotClock(t)}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                            </div>
                          );
                        })}
                        {dirs.length > 3 && (
                          <button
                            type="button"
                            aria-expanded={showAllDirs}
                            onClick={() => setShowAllDirs((v) => !v)}
                            className="flex min-h-11 w-full cursor-pointer touch-manipulation items-center justify-center gap-1.5 bg-card/70 px-3 py-2 text-xs font-bold text-primary transition-colors hover:bg-muted/70 active:bg-muted md:min-h-9"
                          >
                            <ChevronDown
                              className={`size-3.5 transition-transform duration-200 ease-out motion-reduce:transition-none ${showAllDirs ? "rotate-180" : ""}`}
                              aria-hidden="true"
                            />
                            {showAllDirs
                              ? "Sembunyikan relasi parsial"
                              : `Lihat ${collapsedCount} relasi lainnya`}
                          </button>
                        )}
                      </div>
                    )}
                    {Array.isArray(g.lines) && (
                      <div className="space-y-1">
                        {g.lines.map((t, ti) => (
                          <p key={ti} className="break-words text-xs text-muted-foreground">
                            {t}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {sched.note && (
              <p className="break-words border-t border-dashed border-border pt-2.5 text-2xs leading-relaxed text-muted-foreground">
                {sched.note}
              </p>
            )}
            <p className="break-words text-xs leading-relaxed text-muted-foreground">
              Sumber:{" "}
              {sched.srcUrl ? (
                <a
                  href={sched.srcUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-foreground underline decoration-border underline-offset-2 hover:text-primary"
                >
                  {sched.src}
                </a>
              ) : (
                sched.src
              )}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Pemilih arah perjalanan 2 opsi untuk Mikrotrans / Non-BRT dua arah */}
      {hasMultiDir && (
        <div
          role="group"
          aria-label="Pilih arah perjalanan"
          className="grid grid-cols-2 gap-1.5 rounded-2xl border border-border/80 bg-muted p-1.5"
        >
          {directions.slice(0, 2).map((d, idx) => {
            const active = safeDirIdx === idx;
            const rawDest =
              d.headsign ||
              String(d.label || "")
                .replace(/^arah\s+/i, "")
                .split(/\s+[–—-]\s+/)
                .pop()
                ?.trim() ||
              stationById[d.stations?.[d.stations.length - 1]]?.name ||
              "";
            const compactLabel = rawDest ? `Arah ${rawDest}` : d.label;
            return (
              <button
                key={d.id ?? idx}
                type="button"
                aria-pressed={active}
                title={`${d.label} (${(d.stations || []).length} titik)`}
                onClick={() => handleDirectionChange(idx)}
                className={`flex min-h-11 min-w-0 cursor-pointer touch-manipulation items-center justify-center rounded-xl px-2 py-1.5 text-center text-xs font-bold transition-colors active:bg-muted/80 md:min-h-9 ${
                  active
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span className="line-clamp-2 leading-tight">{compactLabel}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Kartu Timeline Pemberhentian dengan Kode Stasiun Resmi */}
      <Card size="sm" className="gap-0 rounded-3xl border border-border/80 bg-card py-0 shadow-xs ring-0">
        <CardHeader className="flex flex-row items-center justify-between gap-2 px-4 pt-4 pb-2">
          <CardTitle className="text-sm font-bold text-foreground">
            Daftar {meta.kind === "halte" ? "halte" : "stasiun"}
          </CardTitle>
          <Badge variant="secondary" className="h-5 px-2 text-2xs font-semibold tabular-nums">
            {stations.length} titik
          </Badge>
        </CardHeader>

        <CardContent className="px-3 pb-3">
          {stations.length === 0 ? (
            <p className="px-1 py-3 text-xs text-muted-foreground">
              Daftar pemberhentian tidak tersedia untuk jalur ini.
            </p>
          ) : (
            <ol className="relative space-y-0.5">
              {stations.map((s, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === stations.length - 1;
                const isOperational = isStationOperational(s);
                const prevOperational = idx > 0 ? isStationOperational(stations[idx - 1]) : true;
                const nextOperational =
                  idx < stations.length - 1 ? isStationOperational(stations[idx + 1]) : true;
                const topSegMuted = !isOperational || !prevOperational;
                const bottomSegMuted = !isOperational || !nextOperational;
                const lineCode = getStationLineCode(s, line.id);
                const otherCodes = getStationCodes(s).filter((c) => c.lineId !== line.id);

                return (
                  <li key={`${s.id}-${idx}`} className="relative">
                    <button
                      type="button"
                      onClick={() => onSelectStation(s.id)}
                      className="group flex min-h-13 w-full cursor-pointer touch-manipulation items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-muted/70 active:bg-muted"
                    >
                      <span className="relative flex w-9 shrink-0 items-center justify-center self-stretch">
                        {!isFirst && (
                          <span
                            aria-hidden="true"
                            style={!topSegMuted && vis.varName ? { backgroundColor: `var(${vis.varName})` } : undefined}
                            className={`absolute top-0 bottom-1/2 w-[3px] rounded-full ${
                              topSegMuted ? "bg-muted-foreground/35" : `opacity-65 ${vis.bgClass}`
                            }`}
                          />
                        )}
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            style={!bottomSegMuted && vis.varName ? { backgroundColor: `var(${vis.varName})` } : undefined}
                            className={`absolute top-1/2 bottom-0 w-[3px] rounded-full ${
                              bottomSegMuted
                                ? "bg-muted-foreground/35"
                                : `opacity-65 ${vis.bgClass}`
                            }`}
                          />
                        )}
                        {lineCode ? (
                          <ModeRingBadge
                            mode={line.mode}
                            line={line}
                            stationPrefix={lineCode.prefix}
                            stationNumber={lineCode.number}
                            size="sm"
                            muted={!isOperational}
                            className="relative z-10 transition-transform group-hover:scale-105"
                          />
                        ) : isOperational ? (
                          <ModeRingBadge
                            mode={line.mode}
                            line={line}
                            code={vis.code}
                            size="sm"
                            className="relative z-10 transition-transform group-hover:scale-105"
                          />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="relative z-10 flex size-3 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/55 bg-muted transition-transform group-hover:scale-110"
                          />
                        )}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span
                          className={`block break-words text-sm font-bold ${
                            isOperational ? "text-foreground" : "text-muted-foreground"
                          }`}
                        >
                          {s.name}
                        </span>
                        {otherCodes.length > 0 && (
                          <TransitLineRings
                            codes={otherCodes}
                            maxVisible={5}
                            className="mt-1"
                          />
                        )}
                      </span>

                      {!isOperational ? (
                        <Badge
                          variant="secondary"
                          className="h-5 shrink-0 px-2 text-2xs font-semibold text-muted-foreground"
                        >
                          Belum beroperasi
                        </Badge>
                      ) : isFirst || isLast ? (
                        <Badge
                          variant={isFirst ? "default" : "secondary"}
                          className="h-5 shrink-0 px-2 text-2xs font-bold"
                        >
                          {isFirst ? "Awal" : "Akhir"}
                        </Badge>
                      ) : (
                        <ChevronRight
                          className="size-4 shrink-0 text-muted-foreground/70 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TripStopTimeline({ trip, group, lineObj, lineById = {}, vis, onSelectStation }) {
  if (!trip || trip.stops.length < 2) {
    return (
      <p className="text-2xs text-muted-foreground">
        Rincian jam per stasiun belum tersedia untuk perjalanan ini.
      </p>
    );
  }
  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-2 text-2xs font-bold tracking-wide text-muted-foreground uppercase">
        <span>Rute hingga {trip.stops[trip.stops.length - 1].station.name}</span>
        <span className="tabular-nums">{trip.stops.length - 1} perhentian lagi</span>
      </div>
      <ol className="space-y-0.5">
        {trip.stops.map((stop, si) => {
          const isFirst = si === 0;
          const isLast = si === trip.stops.length - 1;
          const allCodes = getStationCodes(stop.station);
          const primaryCode =
            allCodes.find((c) => c.lineId === group.lineId) || allCodes[0] || null;
          const transitCodes = primaryCode
            ? allCodes.filter((c) => c.lineId !== primaryCode.lineId)
            : [];
          return (
            <li key={`${stop.station.id}-${si}`} className="relative">
              <button
                type="button"
                disabled={isFirst || !onSelectStation}
                onClick={() => !isFirst && onSelectStation?.(stop.station.id)}
                className={`flex min-h-10 w-full touch-manipulation items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-left text-xs transition-colors ${
                  isFirst
                    ? "cursor-default font-bold text-foreground"
                    : "cursor-pointer hover:bg-card/80 active:bg-muted"
                }`}
              >
                <span className="relative flex w-8 shrink-0 items-center justify-center self-stretch">
                  {!isFirst && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-0 bottom-1/2 w-[2.5px] rounded-full opacity-70 ${vis.bgClass}`}
                    />
                  )}
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-1/2 bottom-0 w-[2.5px] rounded-full opacity-70 ${vis.bgClass}`}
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
                      className={`relative z-10 size-2.5 rounded-full border-2 bg-card ${vis.borderClass}`}
                    />
                  )}
                </span>

                <span className="min-w-0 flex-1">
                  <span
                    className={`block truncate ${
                      isFirst || isLast ? "font-bold text-foreground" : "font-medium text-foreground"
                    }`}
                  >
                    {stop.station.name}
                  </span>
                  {transitCodes.length > 0 && (
                    <TransitLineRings
                      codes={transitCodes}
                      lineById={lineById}
                      maxVisible={5}
                      className="mt-1"
                    />
                  )}
                </span>

                {isLast && (
                  <Badge
                    variant="secondary"
                    className="h-5 shrink-0 px-1.5 text-2xs font-bold text-muted-foreground"
                  >
                    {stop.continuationStop ? "Lanjut · Akhir" : "Akhir"}
                  </Badge>
                )}

                <span
                  className={`shrink-0 text-xs tabular-nums ${
                    isFirst || isLast
                      ? "font-extrabold text-foreground"
                      : "font-semibold text-muted-foreground"
                  }`}
                >
                  {stop.exact ? "" : "~"}
                  {formatDotClock(stop.time)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {trip.continuation && (
        <div className="mt-2 rounded-xl border border-dashed border-border bg-card/80 px-2.5 py-2 text-2xs leading-snug text-muted-foreground">
          <span className="font-bold text-foreground">
            Lanjut sebagai KA {trip.continuation.tid}
          </span>
          {trip.continuation.dest && (
            <span>
              {" "}
              → {trip.continuation.dest}
              {trip.continuation.via ? ` (${trip.continuation.via})` : ""}
            </span>
          )}
          {trip.continuation.time && (
            <span className="font-semibold tabular-nums text-foreground">
              {" "}
              · ber. {formatDotClock(trip.continuation.time)}
            </span>
          )}
        </div>
      )}
    </>
  );
}

export function StationDetailPanel({
  data = null,
  station,
  lineById,
  stationById = {},
  schedulesReady = true,
  onClose,
  onSelectLine,
  onSelectStation,
  onPreviewTrip,
  onSetOrigin,
  onSetDest,
}) {
  const [, setTick] = useState(0);
  const [showAllCodes, setShowAllCodes] = useState(false);
  const [boardTab, setBoardTab] = useState("upcoming"); // "upcoming" | "all"
  const [allPeriod, setAllPeriod] = useState("all"); // "all" | "pagi" | "siang" | "sore" | "malam"
  const [expandedRowKey, setExpandedRowKey] = useState(null);
  const [showPlatformGuide, setShowPlatformGuide] = useState(false);
  const selectedAllTripRef = useRef(null);

  useEffect(() => {
    if (boardTab !== "all" || !expandedRowKey?.startsWith("all-")) return;
    const el = selectedAllTripRef.current;
    if (!el || typeof el.scrollIntoView !== "function") return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
  }, [boardTab, expandedRowKey]);

  useEffect(() => {
    setShowAllCodes(false);
    setBoardTab("upcoming");
    setAllPeriod("all");
    setExpandedRowKey(null);
    setShowPlatformGuide(false);
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, [station.id]);

  const meta = MODE_META[station.mode] || MODE_META.tj;
  const isOperational = isStationOperational(station);
  const oneWayInfo = getStationOneWayInfo(station);
  const isPlang = Boolean(station.isPlang || isPlangMode(station.mode));
  const lines = (station.lines || []).map((id) => lineById[id]).filter(Boolean);
  const stationCodes = getStationCodes(station);
  const codedLineIds = new Set(stationCodes.map((c) => c.lineId));
  const extraLintasLines = lines
    .filter((l) => !codedLineIds.has(l.id) && l.mode === "tj-lintas")
    .sort(sortLines);
  const extraNonBrtLines = lines
    .filter((l) => !codedLineIds.has(l.id) && (l.mode === "nonbrt" || l.mode === "mikrotrans"))
    .sort(sortLines);
  const modes = Array.from(new Set([station.mode, ...(station.modes || [])]));
  const board = schedulesReady
    ? getStationBoard(station, lineById)
    : { hasData: false, items: [], allItems: [], extraCount: 0, srcs: [], notes: [], dateLabel: "" };
  const platformGuide = schedulesReady && isOperational
    ? getStationPlatformGuide(station, board.allItems?.length ? board.allItems : board.items, {
        stationById,
        lineById,
      })
    : [];
  const fareGroups = getStationFareGroups(station, lineById);
  const serviceInfos = data && isOperational ? getStationServiceInfo(data, station.id) : [];
  const serviceInfoByLine = Object.fromEntries(serviceInfos.map((info) => [info.lineId, info]));
  const oneWayNotice = serviceInfos.find((info) => info.isOneWay && info.skippedNote);
  const oppositePlang =
    data && isPlang && isOperational ? findOppositePlang(data, station.id) : null;

  const visibleCodes =
    showAllCodes || stationCodes.length <= 4 ? stationCodes : stationCodes.slice(0, 3);
  const hiddenCodeCount = stationCodes.length - visibleCodes.length;

  return (
    <div className="space-y-4">
      {/* Kartu Hero Stasiun dengan Cincin Kode Stasiun Resmi (bergaya KAI Commuter / MRT / LRT) */}
      <Card size="sm" className="gap-3 rounded-2xl border border-border/80 bg-card py-4 shadow-xs ring-0">
        <CardContent className="space-y-3.5 px-4">
          <div className="flex items-start gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Kembali ke daftar"
              onClick={onClose}
              className="hidden size-11 shrink-0 cursor-pointer rounded-full md:inline-flex md:size-9"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Button>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-2xs font-medium text-muted-foreground">
                  {isPlang ? "Bus stop" : meta.kind === "halte" ? "Halte" : "Stasiun"}
                  {lines.length ? ` · ${lines.length} jalur` : ""}
                </span>
                {!isOperational && (
                  <Badge
                    variant="secondary"
                    className="h-5 px-2 text-2xs font-semibold text-muted-foreground"
                  >
                    Belum beroperasi
                  </Badge>
                )}
                {oneWayInfo && (
                  <Badge
                    variant="outline"
                    className="h-5 gap-1 whitespace-nowrap border-border bg-muted/70 px-2 text-2xs font-bold text-foreground"
                  >
                    <ArrowRight className="size-3 shrink-0" aria-hidden="true" />
                    <span>{oneWayInfo.shortTag || "1 arah"}</span>
                  </Badge>
                )}
              </div>
              <h2 className="mt-0.5 break-words text-lg font-extrabold leading-tight tracking-tight text-foreground">
                {station.name}
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
              {modes.map((m) => {
                const mm = MODE_META[m] || MODE_META.tj;
                return (
                  <span
                    key={m}
                    title={mm.label}
                    aria-label={mm.label}
                    className={`flex size-8 items-center justify-center rounded-xl shadow-2xs ${
                      isOperational
                        ? `${mm.bgClass} text-primary-foreground`
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <ModeIcon mode={m} className="size-4" />
                  </span>
                );
              })}
            </div>
          </div>

          {/* Catatan layanan searah (mis. Pasar Senen, JIS, Non-BRT ekspres 7R/7T/7U) */}
          {oneWayNotice && (
            <div className="space-y-1 rounded-xl border border-border bg-muted/55 px-3 py-2.5">
              <Badge variant="secondary" className="gap-1 bg-background text-xs font-semibold text-foreground">
                <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
                Hanya arah {oneWayNotice.toward}
              </Badge>
              {oneWayNotice.skippedNote && (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {oneWayNotice.skippedNote}
                </p>
              )}
            </div>
          )}

          {/* Daftar Cincin Kode Stasiun Resmi — konsisten untuk 1 maupun banyak jalur */}
          {oneWayInfo && <OneWayStationNotice info={oneWayInfo} />}
          {stationCodes.length > 0 && (
            <div
              role="group"
              aria-label="Kode penomoran stasiun"
              className="space-y-1.5 rounded-2xl bg-muted/45 p-2"
            >
              {visibleCodes.map((c) => {
                const targetLine = lineById[c.lineId];
                const lineName = targetLine ? getLineDisplayName(targetLine) : c.visual.name;
                const label = `${c.code} — ${lineName}`;
                return (
                  <button
                    key={c.lineId}
                    type="button"
                    title={label}
                    aria-label={`Buka jalur ${label}`}
                    onClick={() => targetLine && onSelectLine(c.lineId)}
                    className="group flex min-h-12 w-full cursor-pointer touch-manipulation items-center gap-3 rounded-xl bg-card/85 px-2.5 py-2 text-left transition-[color,background-color,scale] hover:bg-card active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <ModeRingBadge
                      mode={c.mode}
                      line={targetLine}
                      lineId={c.lineId}
                      stationPrefix={c.prefix}
                      stationNumber={c.number}
                      size={stationCodes.length === 1 ? "md" : "sm"}
                      muted={!isOperational}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold text-foreground">
                        {lineName}
                      </span>
                      <span className="block text-xs font-medium text-muted-foreground tabular-nums">
                        {isBusMode(c.mode) ? "Kode halte" : "Kode stasiun"} {c.code}
                        {!isOperational ? " · Belum beroperasi" : ""}
                      </span>
                    </span>
                    {targetLine && (
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}

              {hiddenCodeCount > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAllCodes(true)}
                  aria-label={`Tampilkan ${hiddenCodeCount} jalur lainnya`}
                  className="h-11 w-full cursor-pointer rounded-xl text-xs font-bold text-primary md:h-9"
                >
                  Lihat {hiddenCodeCount} jalur lainnya
                </Button>
              )}
            </div>
          )}

          {/* Chip rute Lintas Koridor & Non-BRT yang singgah di halte BRT ini */}
          {stationCodes.length > 0 && (extraLintasLines.length > 0 || extraNonBrtLines.length > 0) && (
            <div className="space-y-2.5 rounded-2xl bg-muted/45 p-2.5">
              {extraLintasLines.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-1 text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                    Lintas Koridor ({extraLintasLines.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {extraLintasLines.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        title={`${getLineDisplayName(l)} · ${getLineRouteLabel(l)}`}
                        onClick={() => onSelectLine(l.id)}
                        className="inline-flex min-h-10 cursor-pointer touch-manipulation items-center gap-1.5 rounded-full border border-border/80 bg-card pr-2.5 pl-1 text-xs font-bold text-foreground transition-[color,background-color,border-color,scale] hover:bg-muted/70 active:scale-95 md:min-h-8"
                      >
                        <ModeRingBadge mode={l.mode} line={l} size="xs" />
                        <span className="max-w-[10rem] truncate">{l.to || l.ref}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {extraNonBrtLines.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-1 text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                    Non-BRT Reguler ({extraNonBrtLines.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {extraNonBrtLines.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        title={`${getLineDisplayName(l)} · ${getLineRouteLabel(l)}`}
                        onClick={() => onSelectLine(l.id)}
                        className="inline-flex min-h-10 cursor-pointer touch-manipulation items-center gap-1.5 rounded-xl border border-border/80 bg-card pr-2.5 pl-1 text-xs font-bold text-foreground transition-[color,background-color,border-color,scale] hover:bg-muted/70 active:scale-95 md:min-h-8"
                      >
                        <ModeRingBadge mode={l.mode} line={l} size="xs" />
                        <span className="max-w-[10rem] truncate">{l.to || l.ref}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Daftar koridor untuk halte/plang tanpa nomor stasiun */}
          {stationCodes.length === 0 && lines.length > 0 && (
            <div className="space-y-1.5 rounded-2xl bg-muted/45 p-2.5">
              <p className="px-1 text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                {station.mode === "bsd" ? "Koridor yang melintas" : "Rute yang melintas"}
              </p>
              <div className="space-y-1">
                {lines.map((l) => {
                  const sInfo = serviceInfoByLine[l.id];
                  const dirText = sInfo?.directions?.length
                    ? sInfo.directions.length === 1
                      ? `Arah ${sInfo.directions[0].headsign || l.to || ""}`
                      : sInfo.directions.map((d) => d.headsign).filter(Boolean).join(" / ")
                    : null;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => onSelectLine(l.id)}
                      className="flex min-h-11 w-full cursor-pointer touch-manipulation items-center gap-2.5 rounded-xl bg-card px-2.5 py-2 text-left transition-colors hover:bg-muted/70 active:bg-muted"
                    >
                      <ModeRingBadge mode={l.mode} line={l} size="xs" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-foreground">
                          {getLineDisplayName(l)}
                        </span>
                        {dirText && (
                          <span className="block truncate text-2xs font-medium text-muted-foreground">
                            {dirText}
                          </span>
                        )}
                      </span>
                      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Plang seberang jalan (arah sebaliknya) untuk Non-BRT & Mikrotrans */}
          {oppositePlang && onSelectStation && (
            <Button
              type="button"
              variant="outline"
              onClick={() => onSelectStation(oppositePlang.station.id)}
              className="flex h-auto min-h-11 w-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl border-border bg-card px-3 py-2.5 text-left hover:bg-muted/70"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <ArrowLeftRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-foreground">
                    Arah {oppositePlang.headsign || "sebaliknya"}
                  </span>
                  <span className="block truncate text-2xs font-medium text-muted-foreground">
                    Bus stop {oppositePlang.station.name} · ±{oppositePlang.meters} m
                  </span>
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Button>
          )}

          {/* Aksi cepat Dari / Tujuan (hanya untuk stasiun yang sudah beroperasi) */}
          {isOperational && (
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="default"
                className="h-11 min-w-0 cursor-pointer rounded-2xl text-xs font-bold shadow-xs md:h-10"
                onClick={() => onSetOrigin(station.id)}
              >
                <MapPin className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Dari sini</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11 min-w-0 cursor-pointer rounded-2xl border-border bg-card text-xs font-bold text-foreground hover:bg-muted md:h-10"
                onClick={() => onSetDest(station.id)}
              >
                <Flag className="size-4 shrink-0 text-destructive" aria-hidden="true" />
                <span className="truncate">Ke sini</span>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {station.mode === "bsd" && <BsdLinkNotice />}

      {/* Papan Keberangkatan Bergaya Tiket */}
      {!isOperational ? (
        <Card size="sm" className="rounded-3xl border border-border/80 bg-card py-6 text-center shadow-xs ring-0">
          <CardContent className="space-y-1.5 px-4">
            <p className="text-sm font-bold text-foreground">Stasiun belum beroperasi</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Stasiun ini belum melayani naik-turun penumpang. Rangkaian kereta saat ini melintas
              tanpa berhenti sambil menunggu penyelesaian fasilitas akses stasiun.
            </p>
          </CardContent>
        </Card>
      ) : !schedulesReady && (!isBusMode(station.mode) || station.mode === "bsd") ? (
        <Card size="sm" className="rounded-3xl border border-border/80 bg-card py-4 shadow-xs ring-0">
          <CardContent className="space-y-2.5 px-4">
            <Skeleton className="h-4 w-36 rounded-md" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </CardContent>
        </Card>
      ) : !board.hasData ? (
        isBusMode(station.mode) && station.mode !== "bsd" ? null : (
          <Card size="sm" className="rounded-3xl border border-border/80 bg-card py-6 text-center shadow-xs ring-0">
            <CardContent className="px-4">
              <p className="text-sm font-bold text-foreground">Papan jadwal belum tersedia</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {station.mode === "bsd"
                  ? "Jadwal per keberangkatan BSD Link belum tersedia. Pilih koridor di atas untuk melihat jam operasional."
                  : "Data per-keberangkatan tersedia untuk Commuter Line, MRT, dan LRT."}
              </p>
            </CardContent>
          </Card>
        )
      ) : (
        <div className="space-y-3">
          {/* Kartu ringkas Panduan Peron bergaya papan arah stasiun */}
          {platformGuide.length > 0 && (
            <Card
              size="sm"
              className="gap-0 overflow-hidden rounded-3xl border border-border/80 bg-card py-0 shadow-xs ring-0"
            >
              <button
                type="button"
                aria-expanded={showPlatformGuide}
                onClick={() => setShowPlatformGuide((v) => !v)}
                className="flex min-h-11 w-full cursor-pointer touch-manipulation items-center justify-between gap-2 bg-muted/45 px-4 py-2.5 text-left transition-colors hover:bg-muted/70 active:bg-muted md:min-h-10"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="text-sm font-extrabold text-foreground">Panduan peron</span>
                  <Badge
                    variant="secondary"
                    className="h-5 shrink-0 px-2 text-2xs font-semibold tabular-nums text-muted-foreground"
                  >
                    {platformGuide.length} peron
                  </Badge>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-2xs font-semibold text-primary">
                  {showPlatformGuide ? "Sembunyikan" : "Tampilkan"}
                  <ChevronDown
                    className={`size-3.5 transition-transform duration-200 ease-out motion-reduce:transition-none ${showPlatformGuide ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </span>
              </button>

              <div
                aria-hidden={!showPlatformGuide}
                inert={!showPlatformGuide}
                className={`grid transition-[grid-template-rows,opacity] motion-reduce:transition-none ${
                  showPlatformGuide
                    ? "grid-rows-[1fr] opacity-100 duration-200 ease-out"
                    : "grid-rows-[0fr] opacity-0 duration-150 ease-in"
                }`}
              >
                <div className="min-h-0 overflow-hidden">
                  <Separator />
                  <CardContent className="divide-y divide-border/60 px-3.5 py-1">
                    {platformGuide.map((grp) => {
                      const { kind, text } = formatPlatformParts(grp.platform);
                      return (
                        <div key={grp.platform} className="flex items-start gap-3 py-2.5">
                          <div
                            aria-label={grp.platform}
                            className="flex min-w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-primary px-2 py-1.5 text-center leading-none tabular-nums text-primary-foreground shadow-2xs select-none"
                          >
                            <span className="text-[9.5px] font-semibold tracking-wide uppercase opacity-85">
                              {kind}
                            </span>
                            <span className="mt-0.5 text-sm font-black">{text}</span>
                          </div>

                          <div className="min-w-0 flex-1 space-y-2">
                            {grp.entries.map((entry) => {
                              const lineObj = lineById[entry.lineId];
                              const vis = getLineVisual(lineObj || entry.lineId, entry.mode);
                              return (
                                <div key={entry.key} className="flex min-w-0 items-stretch gap-2">
                                  <span
                                    aria-hidden="true"
                                    style={
                                      vis.varName
                                        ? { backgroundColor: `var(${vis.varName})` }
                                        : undefined
                                    }
                                    className={`w-[3px] shrink-0 rounded-full ${vis.bgClass}`}
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <ModeRingBadge
                                        mode={entry.mode}
                                        line={lineObj}
                                        lineId={entry.lineId}
                                        size="2xs"
                                      />
                                      <span className="break-words text-xs font-extrabold leading-snug text-foreground">
                                        {entry.dest}
                                      </span>
                                      {entry.isAirport && <AirportCodeBadge />}
                                      {entry.viaGroup && (
                                        <Badge
                                          variant="outline"
                                          className="h-4.5 border-border bg-muted/40 px-1.5 text-2xs font-semibold text-muted-foreground"
                                        >
                                          {entry.viaGroup}
                                        </Badge>
                                      )}
                                    </div>
                                    {entry.nextStops.length > 0 && (
                                      <p className="mt-0.5 break-words text-xs font-medium leading-snug text-muted-foreground">
                                        Lewat {entry.nextStops.join(" · ")}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </CardContent>
                </div>
              </div>
            </Card>
          )}

          {/* Pilihan tampilan jadwal: Akan datang vs Semua jadwal tersedia hari ini */}
          {(board.allItems?.length || 0) > 0 && (
            <div
              role="group"
              aria-label="Tampilan jadwal stasiun"
              className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1.5"
            >
              <button
                type="button"
                aria-pressed={boardTab === "upcoming"}
                onClick={() => {
                  setBoardTab("upcoming");
                  setExpandedRowKey(null);
                  onPreviewTrip?.(null);
                }}
                className={`min-h-11 cursor-pointer touch-manipulation rounded-xl text-xs font-bold transition-[color,background-color,box-shadow] active:bg-muted/80 md:h-9 md:min-h-0 ${
                  boardTab === "upcoming"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Akan datang
              </button>
              <button
                type="button"
                aria-pressed={boardTab === "all"}
                onClick={() => {
                  setBoardTab("all");
                  setExpandedRowKey(null);
                  onPreviewTrip?.(null);
                }}
                className={`min-h-11 cursor-pointer touch-manipulation rounded-xl text-xs font-bold transition-[color,background-color,box-shadow] active:bg-muted/80 md:h-9 md:min-h-0 ${
                  boardTab === "all"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Semua jadwal ({board.allItems.length} arah)
              </button>
            </div>
          )}

          {boardTab === "upcoming" ? (
            board.items.length === 0 ? (
              <Card
                size="sm"
                className="rounded-3xl border border-border/80 bg-card py-6 text-center shadow-xs ring-0"
              >
                <CardContent className="space-y-2.5 px-4">
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      Tidak ada keberangkatan dalam 45 menit ke depan
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">{board.dateLabel}</p>
                  </div>
                  {(board.allItems?.length || 0) > 0 && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setBoardTab("all")}
                      className="h-11 cursor-pointer rounded-full px-4 text-xs font-bold md:h-9"
                    >
                      Lihat semua jadwal hari ini
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : (
              <>
                {board.items.map((g) => {
                  const lineObj = lineById[g.lineId];
                  const vis = getLineVisual(lineObj || g.lineId, g.mode);
                  const firstVia = g.viaGroup || g.rows.find((r) => r.via)?.via || g.lineName;
                  const nextStopNames = getBoardNextStopNames(station, g, {
                    stationById,
                    lineById,
                    limit: 3,
                  });
                  const isAirportGroup = isAirportDestination(g.dest, g.lineId);
                  const vehicleWord =
                    g.mode === "tj" || g.mode === "tjb" || g.mode === "royaltrans" || g.mode === "bsd" ? "Bus terakhir" : "Kereta terakhir";

                  return (
                    <Card
                      key={g.key}
                      size="sm"
                      className="relative gap-0 overflow-hidden rounded-3xl border border-border/80 bg-card py-0 shadow-xs ring-0"
                    >
                      <span
                        aria-hidden="true"
                        style={vis.varName ? { backgroundColor: `var(${vis.varName})` } : undefined}
                        className={`pointer-events-none absolute inset-y-0 left-0 w-1 ${vis.bgClass}`}
                      />
                      {/* Header grup arah — judul + stasiun kunci di kiri, penanda peron kontras tinggi di kanan */}
                      <CardHeader className="flex flex-col items-stretch gap-1.5 bg-muted/45 pr-4 pl-5 py-3">
                        <div className="flex w-full items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <CardTitle className="break-words text-sm font-extrabold leading-snug text-foreground">
                                Arah {g.dest}
                              </CardTitle>
                              {isAirportGroup && <AirportCodeBadge />}
                            </div>
                            {nextStopNames.length > 0 && (
                              <p className="mt-0.5 break-words text-xs font-medium leading-snug text-muted-foreground">
                                Lewat {nextStopNames.join(" · ")}
                              </p>
                            )}
                            {firstVia && (
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <Badge
                                  variant="outline"
                                  className="h-5 max-w-full truncate whitespace-nowrap border-border bg-card px-2 text-xs font-semibold text-muted-foreground"
                                >
                                  {firstVia}
                                </Badge>
                              </div>
                            )}
                          </div>
                          {g.platform && <PlatformBadge platform={g.platform} size="md" />}
                        </div>
                      </CardHeader>

                      <Separator />

                      {/* Daftar keberangkatan berikutnya */}
                      <CardContent className="divide-y divide-border/60 pr-2 pl-3 py-1">
                        {g.rows.map((r, ri) => {
                          const subParts = [];
                          if (g.lineName && g.lineName !== firstVia) subParts.push(g.lineName);
                          if (r.via && r.via !== firstVia) subParts.push(r.via);
                          const subText = subParts.join(" · ") || g.lineName;
                          const rowKey = `up-${g.key}-${r.tid || r.depSec}-${ri}`;
                          const isExpanded = expandedRowKey === rowKey;
                          const trip = isExpanded
                            ? getDepartureTripStops(station, r, g, { stationById, lineById })
                            : null;

                          const toggleTrip = () => {
                            if (isExpanded) {
                              setExpandedRowKey(null);
                              onPreviewTrip?.(null);
                            } else {
                              const nextTrip = getDepartureTripStops(station, r, g, {
                                stationById,
                                lineById,
                              });
                              setExpandedRowKey(rowKey);
                              onPreviewTrip?.(nextTrip?.route || null);
                            }
                          };

                          return (
                            <div key={rowKey} className="py-1">
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                onClick={toggleTrip}
                                className={`flex w-full cursor-pointer touch-manipulation items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition-colors active:bg-muted ${
                                  isExpanded
                                    ? "bg-accent/45"
                                    : r.isNow
                                    ? "bg-accent/55 ring-1 ring-primary/25 hover:bg-accent/70"
                                    : "hover:bg-muted/60"
                                }`}
                              >
                                <ModeRingBadge
                                  mode={g.mode}
                                  line={lineObj}
                                  lineId={g.lineId}
                                  size="md"
                                />

                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                    <span className="truncate text-sm font-extrabold text-foreground">
                                      {r.dest || g.dest || g.lineName}
                                    </span>
                                    {isAirportDestination(r.dest || g.dest, g.lineId) && (
                                      <AirportCodeBadge />
                                    )}
                                    {r.racket && (
                                      <Badge
                                        variant="outline"
                                        title="Full Racket"
                                        className="h-5 px-1.5 text-2xs font-bold"
                                      >
                                        R
                                      </Badge>
                                    )}
                                  </div>

                                  {(r.tid || (subText && subText !== (r.dest || g.dest))) && (
                                    <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                                      {r.tid && (
                                        <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-2xs font-bold leading-none tabular-nums text-foreground/85">
                                          KA {r.tid}
                                        </span>
                                      )}
                                      {subText && subText !== (r.dest || g.dest) && (
                                        <>
                                          <span
                                            className={`size-1.5 shrink-0 rounded-full ${vis.bgClass}`}
                                            aria-hidden="true"
                                          />
                                          <span className="truncate">{subText}</span>
                                        </>
                                      )}
                                    </div>
                                  )}

                                  {r.ket && (
                                    <p className="mt-1 break-words text-xs leading-snug text-muted-foreground">
                                      {r.ket}
                                    </p>
                                  )}
                                </div>

                                {/* Kolom ETA ala papan keberangkatan modern */}
                                <div className="shrink-0 text-right tabular-nums">
                                  {r.isNow ? (
                                    <Badge className="inline-flex h-6 items-center gap-1.5 rounded-full bg-primary px-2.5 text-xs font-extrabold text-primary-foreground shadow-2xs">
                                      <span className="relative flex size-2" aria-hidden="true">
                                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary-foreground opacity-60 motion-reduce:animate-none" />
                                        <span className="relative inline-flex size-2 rounded-full bg-primary-foreground" />
                                      </span>
                                      Tiba
                                    </Badge>
                                  ) : (
                                    <div className="text-base font-extrabold leading-none text-foreground">
                                      {r.mins <= 90 ? `${r.mins} mnt` : formatDotClock(r.time)}
                                    </div>
                                  )}
                                  <div className="mt-1 flex items-center justify-end gap-1 text-2xs font-semibold text-muted-foreground">
                                    <span>{formatDotClock(r.time)}</span>
                                    <ChevronDown
                                      className={`size-3 transition-transform duration-200 ease-out motion-reduce:transition-none ${
                                        isExpanded ? "rotate-180 text-primary" : ""
                                      }`}
                                      aria-hidden="true"
                                    />
                                  </div>
                                </div>
                              </button>

                              {isExpanded && (
                                <div className="mx-1 mt-1 mb-2 animate-in fade-in-0 slide-in-from-top-1 duration-200 ease-out motion-reduce:animate-none rounded-2xl bg-muted/40 px-3 py-2.5">
                                  <TripStopTimeline
                                    trip={trip}
                                    group={g}
                                    lineObj={lineObj}
                                    lineById={lineById}
                                    vis={vis}
                                    onSelectStation={onSelectStation}
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </CardContent>

                      {/* Footer tiket keberangkatan terakhir */}
                      <div className="flex items-center justify-between gap-2 border-t border-dashed border-border bg-muted/30 pr-4 pl-5 py-2.5 text-xs">
                        <span className="truncate text-muted-foreground">
                          {vehicleWord} ke {g.lastDest || g.dest}
                          {g.lastTid ? ` · KA ${g.lastTid}` : ""}
                        </span>
                        <span className="shrink-0 font-extrabold tabular-nums text-foreground">
                          {formatDotClock(g.lastTime)}
                        </span>
                      </div>
                    </Card>
                  );
                })}

                {board.extraCount > 0 && (
                  <p className="text-center text-xs text-muted-foreground">
                    {board.extraCount} arah lainnya tidak ditampilkan
                  </p>
                )}
              </>
            )
          ) : (
            /* Tab Semua jadwal: filter periode waktu + seluruh jadwal hari ini per arah tanpa nested scroll */
            (() => {
              const allItems = board.allItems || [];
              const periodCounts = { all: 0, pagi: 0, siang: 0, sore: 0, malam: 0 };
              for (const g of allItems) {
                for (const r of g.allRows) {
                  periodCounts.all++;
                  for (const p of STATION_PERIODS) {
                    if (p.id !== "all" && p.match(r.depSec)) {
                      periodCounts[p.id]++;
                      break;
                    }
                  }
                }
              }
              const activePeriodObj =
                STATION_PERIODS.find((p) => p.id === allPeriod) || STATION_PERIODS[0];

              return (
                <div className="space-y-4">
                  <div className="relative">
                    <PeriodFilterTabs
                      periods={STATION_PERIODS}
                      counts={periodCounts}
                      activeId={allPeriod}
                      ariaLabel="Filter periode waktu keberangkatan"
                      onSelect={(id) => {
                        setAllPeriod(id);
                        setExpandedRowKey(null);
                        onPreviewTrip?.(null);
                      }}
                      className="ptj-no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-2xl bg-muted p-1.5 pr-7 sm:grid sm:grid-cols-5 sm:pr-1.5"
                      itemClassName="min-w-[70px] shrink-0 sm:min-w-0"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 right-0 w-7 rounded-r-2xl bg-gradient-to-l from-muted via-muted/80 to-transparent sm:hidden"
                    />
                  </div>

                  {allItems.map((g) => {
                    const lineObj = lineById[g.lineId];
                    const vis = getLineVisual(lineObj || g.lineId, g.mode);
                    const nextStopNames = getBoardNextStopNames(station, g, {
                      stationById,
                      lineById,
                      limit: 3,
                    });
                    const isAirportGroup = isAirportDestination(g.dest, g.lineId);
                    const filteredRows =
                      allPeriod === "all"
                        ? g.allRows
                        : g.allRows.filter((r) => activePeriodObj.match(r.depSec));
                    const nextUpcomingRow = g.allRows.find((r) => !r.passed) || null;
                    const rowKeyOf = (r) => `all-${g.key}-${r.tid || ""}-${r.depSec}-${r.dest || ""}`;
                    const activeRow = filteredRows.find((r) => expandedRowKey === rowKeyOf(r));
                    const activeTrip = activeRow
                      ? getDepartureTripStops(station, activeRow, g, { stationById, lineById })
                      : null;

                    return (
                      <Card
                        key={`all-${g.key}`}
                        size="sm"
                        className="relative gap-0 overflow-hidden rounded-3xl border border-border/80 bg-card py-0 shadow-xs ring-0"
                      >
                        <span
                          aria-hidden="true"
                          style={vis.varName ? { backgroundColor: `var(${vis.varName})` } : undefined}
                          className={`pointer-events-none absolute inset-y-0 left-0 w-1 ${vis.bgClass}`}
                        />
                        <CardHeader className="flex flex-col items-stretch gap-1.5 bg-muted/45 pr-4 pl-5 py-3">
                          <div className="flex w-full min-w-0 items-start justify-between gap-3">
                            <div className="flex min-w-0 flex-1 items-start gap-2">
                              <ModeRingBadge
                                mode={g.mode}
                                line={lineObj}
                                lineId={g.lineId}
                                size="xs"
                                className="mt-0.5"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <CardTitle className="break-words text-sm font-extrabold leading-snug text-foreground">
                                    Arah {g.dest}
                                  </CardTitle>
                                  {isAirportGroup && <AirportCodeBadge />}
                                </div>
                                {nextStopNames.length > 0 && (
                                  <p className="mt-0.5 break-words text-xs font-medium leading-snug text-muted-foreground">
                                    Lewat {nextStopNames.join(" · ")}
                                  </p>
                                )}
                                <p className="truncate text-xs font-medium tabular-nums text-muted-foreground">
                                  {allPeriod === "all"
                                    ? `${g.totalCount} jadwal · ${formatDotClock(g.firstTime)}–${formatDotClock(g.lastTime)}`
                                    : `${filteredRows.length} dari ${g.totalCount} jadwal · ${activePeriodObj.label}`}
                                </p>
                              </div>
                            </div>
                            {g.platform && <PlatformBadge platform={g.platform} size="md" />}
                          </div>
                          {g.viaGroup && (
                            <div className="flex flex-wrap items-center gap-1.5 pl-8">
                              <Badge
                                variant="outline"
                                className="h-5 shrink-0 whitespace-nowrap border-border bg-card px-2 text-xs font-semibold text-muted-foreground"
                              >
                                {g.viaGroup}
                              </Badge>
                            </div>
                          )}
                        </CardHeader>

                        <Separator />

                        <CardContent className="space-y-2.5 pr-3.5 pl-4.5 py-3">
                          {filteredRows.length === 0 ? (
                            <p className="py-2 text-center text-xs text-muted-foreground">
                              Tidak ada jadwal pada periode {activePeriodObj.label.toLowerCase()}.
                            </p>
                          ) : (
                            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                              {filteredRows.map((r) => {
                                const rowKey = rowKeyOf(r);
                                const isPicked = expandedRowKey === rowKey;
                                const isNextUp = r === nextUpcomingRow;
                                return (
                                  <button
                                    key={rowKey}
                                    type="button"
                                    aria-pressed={isPicked}
                                    title={
                                      r.tid
                                        ? `KA ${r.tid}${r.dest ? ` · Berakhir di ${r.dest}` : ""}${r.via ? ` · ${r.via}` : ""}`
                                        : `Berangkat ${formatDotClock(r.time)}${r.dest ? ` · Berakhir di ${r.dest}` : ""}`
                                    }
                                    onClick={() => {
                                      if (isPicked) {
                                        setExpandedRowKey(null);
                                        onPreviewTrip?.(null);
                                      } else {
                                        const nextTrip = getDepartureTripStops(station, r, g, {
                                          stationById,
                                          lineById,
                                        });
                                        setExpandedRowKey(rowKey);
                                        onPreviewTrip?.(nextTrip?.route || null);
                                      }
                                    }}
                                    className={`flex min-h-11 w-full cursor-pointer touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl border px-2 py-1.5 text-xs font-bold tabular-nums transition-[color,background-color,border-color,scale] active:scale-95 ${
                                      isPicked
                                        ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                                        : isNextUp
                                        ? "border-primary/50 bg-accent text-accent-foreground"
                                        : r.passed
                                        ? "border-border/60 bg-muted/40 text-muted-foreground hover:bg-muted"
                                        : "border-border/80 bg-card text-foreground hover:bg-muted/70"
                                    }`}
                                  >
                                    <span
                                      className={`leading-none ${
                                        r.passed && !isPicked
                                          ? "line-through decoration-muted-foreground/60"
                                          : ""
                                      }`}
                                    >
                                      {formatDotClock(r.time)}
                                    </span>
                                    {r.tid && (
                                      <span
                                        className={`text-2xs leading-none font-semibold ${
                                          isPicked ? "opacity-90" : "text-muted-foreground"
                                        }`}
                                      >
                                        KA {r.tid}
                                      </span>
                                    )}
                                    {g.dests?.length > 1 && r.dest && (
                                      <span
                                        className={`max-w-full truncate text-2xs leading-tight font-medium ${
                                          isPicked ? "opacity-90" : "text-muted-foreground"
                                        }`}
                                      >
                                        {r.dest}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {activeRow && (
                            <div
                              ref={selectedAllTripRef}
                              className="rounded-2xl bg-muted/40 px-3 py-2.5"
                            >
                              <div className="mb-1.5 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-foreground">
                                  <span>Berakhir di {activeRow.dest || g.dest}</span>
                                  {activeRow.tid && (
                                    <span className="rounded-md bg-card px-1.5 py-0.5 text-2xs font-bold tabular-nums text-foreground">
                                      KA {activeRow.tid}
                                    </span>
                                  )}
                                  {activeRow.racket && (
                                    <Badge
                                      variant="outline"
                                      title="Full Racket"
                                      className="h-5 px-1.5 text-2xs font-bold"
                                    >
                                      Full Racket
                                    </Badge>
                                  )}
                                  {activeRow.via && (
                                    <span className="text-xs font-medium text-muted-foreground">
                                      · {activeRow.via}
                                    </span>
                                  )}
                                </div>
                                {activeRow.ket && (
                                  <p className="text-xs leading-snug text-muted-foreground">
                                    {activeRow.ket}
                                  </p>
                                )}
                              </div>
                              <TripStopTimeline
                                trip={activeTrip}
                                group={g}
                                lineObj={lineObj}
                                lineById={lineById}
                                vis={vis}
                                onSelectStation={onSelectStation}
                              />
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* Ringkasan Tarif & Saldo Minimum Tap-In Moda di Stasiun/Halte */}
      {fareGroups.length > 0 && (
        <Card
          size="sm"
          className="gap-0 overflow-hidden rounded-3xl border border-border/80 bg-card py-0 shadow-xs ring-0"
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 px-4 pt-3.5 pb-2">
            <CardTitle className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
              <span className="flex size-6 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <Ticket className="size-3.5" aria-hidden="true" />
              </span>
              Tarif &amp; saldo tap
            </CardTitle>
            <span className="text-2xs font-semibold text-muted-foreground">
              Kartu prepaid / tiket
            </span>
          </CardHeader>
          <CardContent className="divide-y divide-border/60 px-4 pb-3">
            {fareGroups.map((fg) => (
              <div key={fg.id} className="space-y-1 py-2.5 first:pt-1 last:pb-0.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-xs font-bold text-foreground">{fg.label}</span>
                  <Badge
                    variant={fg.isFree ? "default" : "secondary"}
                    className="h-5 px-2 text-2xs font-bold tabular-nums"
                  >
                    {fg.fareSummary}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1 font-semibold text-foreground/85 tabular-nums">
                    <CreditCard className="size-3 text-muted-foreground" aria-hidden="true" />
                    {fg.tapPolicy === "prepaid"
                      ? `Min. tap-in ${fg.minBalanceLabel}`
                      : fg.tapPolicy === "kmt-or-ticket"
                      ? `Min. tap ${fg.minBalanceLabel} · kartu bank beli tiket`
                      : fg.tapPolicy === "ticket-only"
                      ? "Tidak perlu kartu tap · tiket Access by KAI"
                      : "Tidak perlu kartu untuk tap"}
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Catatan sumber jadwal */}
      {(board.hasData || !isBusMode(station.mode) || station.mode === "bsd") && (
        <div className="space-y-1 px-1 text-xs leading-relaxed text-muted-foreground">
          <p className="font-medium text-muted-foreground">
            {board.dateLabel} · Diperbarui tiap 30 dtk
          </p>
          {board.srcText && <p className="break-words">Sumber: {board.srcText}.</p>}
          {board.hasGapeka && (
            <p className="break-words">
              R = Full Racket · via Pasar Senen = jalur utara · via Manggarai = jalur selatan
            </p>
          )}
          {board.notes.map((n, i) => (
            <p key={i} className="break-words text-foreground">
              {n}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
