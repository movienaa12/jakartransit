import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ModeRingBadge, StationExtraCodePills, StationRingCluster } from "@/components/DetailPanels.jsx";
import { runSearch } from "@/lib/transit.js";

export default function TransitSearchBox({
  id,
  label,
  visibleLabel,
  placeholder,
  searchIndex,
  filterType = "all",
  filterMode = "all",
  operationalOnly = false,
  limit = 8,
  valueLabel,
  onSelect,
  onClear,
  onQueryChange,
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
  const listboxId = id ? `${id}-listbox` : undefined;
  const isDropdownOpen = open && Boolean(query.trim());
  const [dropdownRendered, setDropdownRendered] = useState(false);
  const lastResultsRef = useRef([]);
  const lastQueryRef = useRef("");

  useEffect(() => {
    if (isDropdownOpen) {
      setDropdownRendered(true);
      return undefined;
    }
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduce) {
      setDropdownRendered(false);
      return undefined;
    }
    const timer = setTimeout(() => setDropdownRendered(false), 150);
    return () => clearTimeout(timer);
  }, [isDropdownOpen]);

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
    return runSearch(searchIndex, query, { type: filterType, mode: filterMode, limit, operationalOnly });
  }, [searchIndex, query, filterType, filterMode, limit, operationalOnly]);

  if (isDropdownOpen) {
    lastResultsRef.current = results;
    lastQueryRef.current = query;
  }
  const displayResults = isDropdownOpen ? results : lastResultsRef.current;
  const displayQuery = isDropdownOpen ? query : lastQueryRef.current;
  const showDropdown = isDropdownOpen || dropdownRendered;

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
              ? "mb-1 block text-xs font-bold tracking-wide text-muted-foreground uppercase"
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
          role="combobox"
          value={query}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          aria-label={label}
          aria-expanded={open && Boolean(query.trim())}
          aria-controls={open && Boolean(query.trim()) ? listboxId : undefined}
          aria-activedescendant={
            open && Boolean(query.trim()) && results.length > 0 && listboxId
              ? `${listboxId}-option-${activeIdx}`
              : undefined
          }
          aria-autocomplete="list"
          className={`h-11 w-full rounded-xl border-border/70 text-base font-medium shadow-none md:h-10 md:text-sm ${
            leadingIcon ? "pl-9" : ""
          } ${rightAction ? "pr-20" : "pr-11"} ${inputClassName}`}
          onFocus={() => {
            if (query.trim()) setOpen(true);
          }}
          onChange={(e) => {
            const v = e.target.value;
            setQuery(v);
            setActiveIdx(0);
            setOpen(Boolean(v.trim()));
            onQueryChange?.(v);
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
        <div className="absolute right-1 flex items-center gap-1">
          {query ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Hapus ${label}`}
              className="size-9 cursor-pointer rounded-full text-muted-foreground hover:text-foreground md:size-8"
              onClick={() => {
                setQuery("");
                setOpen(false);
                onClear?.();
                inputRef?.current?.focus();
              }}
            >
              <X className="size-4 md:size-3.5" aria-hidden="true" />
            </Button>
          ) : (
            shortcutHint && (
              <kbd className="pointer-events-none mr-1 hidden rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground md:inline-block">
                {shortcutHint}
              </kbd>
            )
          )}
          {rightAction}
        </div>
      </div>

      {showDropdown && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`Pilihan ${label}`}
          aria-hidden={!isDropdownOpen}
          inert={!isDropdownOpen}
          data-state={isDropdownOpen ? "open" : "closed"}
          className={`absolute top-full right-0 left-0 z-50 mt-2 max-h-64 origin-top overflow-y-auto overflow-x-hidden rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-top-1 data-[state=open]:duration-200 data-[state=open]:ease-out data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:slide-out-to-top-1 data-[state=closed]:duration-150 data-[state=closed]:ease-in data-[state=closed]:fill-mode-forwards motion-reduce:animate-none ${
            isDropdownOpen ? "" : "pointer-events-none"
          }`}
        >
          {displayResults.length === 0 ? (
            <li className="px-3 py-4 text-center text-xs text-muted-foreground">
              Tidak ada hasil untuk “
              <span className="font-semibold text-foreground">{displayQuery}</span>”.
            </li>
          ) : (
            displayResults.map((item, idx) => {
              const isInactive = item.type === "station" && item.operational === false;
              return (
                <li
                  key={`${item.type}-${item.id}`}
                  id={listboxId ? `${listboxId}-option-${idx}` : undefined}
                  role="option"
                  aria-selected={idx === activeIdx}
                >
                  <button
                    type="button"
                    className={`flex min-h-11 w-full cursor-pointer touch-manipulation items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors active:bg-muted ${
                      idx === activeIdx ? "bg-accent text-accent-foreground" : "hover:bg-muted/70"
                    }`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(item)}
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
                        className={`block line-clamp-2 text-sm leading-snug font-bold break-words ${
                          isInactive ? "text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        {item.name}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        {item.type === "station" && item.codes?.length > 0 && (
                          <StationExtraCodePills
                            codes={item.codes}
                            maxVisible={3}
                            className="shrink-0"
                          />
                        )}
                        <span className="min-w-0 truncate">
                          {isInactive ? "Belum aktif" : item.sub}
                        </span>
                      </span>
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
