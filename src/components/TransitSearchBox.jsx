import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ModeIcon, ModeRingBadge, StationExtraCodePills, StationRingCluster } from "@/components/DetailPanels.jsx";
import { MODE_META, runSearch } from "@/lib/transit.js";

export default function TransitSearchBox({
  id,
  label,
  visibleLabel,
  placeholder,
  searchIndex,
  filterType = "all",
  operationalOnly = false,
  limit = 8,
  valueLabel,
  onSelect,
  onClear,
  inputRef,
  leadingIcon,
  shortcutHint,
  rightAction,
  inputClassName = "",
}) {
  const [query, setQuery] = useState(valueLabel ?? "");
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (valueLabel !== undefined) setQuery(valueLabel);
  }, [valueLabel]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return runSearch(searchIndex, query, { type: filterType, limit, operationalOnly });
  }, [searchIndex, query, filterType, limit, operationalOnly]);

  const pick = (item) => {
    if (!item) return;
    if (valueLabel !== undefined) setQuery(item.name);
    setOpen(false);
    onSelect(item);
  };

  return (
    <div ref={wrapRef} className="relative min-w-0 flex-1">
      {id && (
        <label
          htmlFor={id}
          className={
            visibleLabel
              ? "mb-0.5 block text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase"
              : "sr-only"
          }
        >
          {visibleLabel || label}
        </label>
      )}
      <div className="relative flex items-center">
        {leadingIcon && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          >
            {leadingIcon}
          </span>
        )}
        <Input
          ref={inputRef}
          id={id}
          type="text"
          value={query}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          aria-label={label}
          aria-expanded={open && Boolean(query.trim())}
          aria-autocomplete="list"
          className={`h-11 w-full rounded-xl border-border/70 text-sm font-medium shadow-none md:h-10 ${
            leadingIcon ? "pl-9" : ""
          } ${rightAction ? "pr-16" : "pr-10"} ${inputClassName}`}
          onFocus={() => {
            if (query.trim()) setOpen(true);
          }}
          onChange={(e) => {
            const v = e.target.value;
            setQuery(v);
            setActiveIdx(0);
            setOpen(Boolean(v.trim()));
            if (!v.trim()) onClear?.();
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              if (open) {
                e.stopPropagation();
                e.nativeEvent.stopPropagation();
                setOpen(false);
              }
              return;
            }
            if (!open || !results.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIdx((i) => (i + 1) % results.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIdx((i) => (i - 1 + results.length) % results.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              pick(results[activeIdx]);
            }
          }}
        />
        <div className="absolute right-1.5 flex items-center gap-0.5">
          {query ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Hapus ${label}`}
              className="size-8 cursor-pointer rounded-full text-muted-foreground hover:text-foreground"
              onClick={() => {
                setQuery("");
                setOpen(false);
                onClear?.();
                inputRef?.current?.focus();
              }}
            >
              <X className="size-3.5" aria-hidden="true" />
            </Button>
          ) : (
            shortcutHint && (
              <kbd className="pointer-events-none mr-1 hidden rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground md:inline-block">
                {shortcutHint}
              </kbd>
            )
          )}
          {rightAction}
        </div>
      </div>

      {open && query.trim() && (
        <ul
          role="listbox"
          aria-label={`Pilihan ${label}`}
          className="absolute top-full right-0 left-0 z-50 mt-2 max-h-64 overflow-y-auto overflow-x-hidden rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl"
        >
          {results.length === 0 ? (
            <li className="px-3 py-4 text-center text-xs text-muted-foreground">
              Tidak ada hasil untuk “
              <span className="font-semibold text-foreground">{query}</span>”.
            </li>
          ) : (
            results.map((item, idx) => {
              const meta = MODE_META[item.mode] || MODE_META.tj;
              const isInactive = item.type === "station" && item.operational === false;
              return (
                <li key={`${item.type}-${item.id}`} role="option" aria-selected={idx === activeIdx}>
                  <button
                    type="button"
                    className={`flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                      idx === activeIdx ? "bg-accent text-accent-foreground" : "hover:bg-muted/70"
                    }`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pick(item);
                    }}
                  >
                    {item.type === "station" && item.codes?.length > 0 ? (
                      <StationRingCluster codes={item.codes} size="sm" muted={isInactive} />
                    ) : (
                      <ModeRingBadge
                        mode={item.mode}
                        lineId={item.type === "line" ? item.id : item.primaryLineId}
                        size="xs"
                        muted={isInactive}
                      />
                    )}
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block line-clamp-2 text-[12.5px] leading-snug font-bold break-words ${
                          isInactive ? "text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        {item.name}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                        {item.type === "station" && item.codes?.length > 1 && (
                          <StationExtraCodePills
                            codes={item.codes.slice(1)}
                            maxVisible={2}
                            className="shrink-0"
                          />
                        )}
                        <span className="min-w-0 truncate">
                          {isInactive ? "Belum aktif" : item.sub}
                        </span>
                      </span>
                    </span>
                    <span
                      title={isInactive ? `${meta.label} · Belum aktif` : meta.label}
                      className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${
                        isInactive
                          ? "bg-muted/60 text-muted-foreground/70"
                          : "bg-muted/80 text-muted-foreground"
                      }`}
                    >
                      <ModeIcon mode={item.mode} className="size-3.5" />
                      <span className="sr-only">{meta.label}</span>
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
