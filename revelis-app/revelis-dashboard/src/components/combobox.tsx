"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A searchable single-select. Type to filter a (possibly large) option list;
 * pick a suggestion or — when `allowCustom` — keep whatever was typed. Styled to
 * match the design tokens used by the plain <Select>.
 */
export function Combobox({
  value,
  onChange,
  options,
  search,
  placeholder = "Search…",
  allowCustom = false,
  disabled = false,
  limit = 50,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  /** Full option list (used when no custom `search` is provided). */
  options?: string[];
  /** Custom filter (e.g. ranked prefix search). Overrides `options`. */
  search?: (query: string, limit: number) => string[];
  placeholder?: string;
  allowCustom?: boolean;
  disabled?: boolean;
  limit?: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    if (search) return search(query, limit);
    const all = options ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, limit);
    return all.filter((o) => o.toLowerCase().includes(q)).slice(0, limit);
  }, [search, options, query, limit]);

  // Close + reset the typed query on outside click.
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => setActive(0), [query, open]);

  const commit = (v: string) => {
    onChange(v);
    setOpen(false);
    setQuery("");
  };

  const showCustom =
    allowCustom &&
    query.trim().length > 0 &&
    !results.some((r) => r.toLowerCase() === query.trim().toLowerCase());

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
      setOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (results[active]) commit(results[active]);
      else if (showCustom) commit(query.trim());
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  };

  return (
    <div ref={boxRef} className={cn("relative", className)}>
      <div className="relative">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input
          className="w-full rounded-xl border border-stroke bg-app-elevated px-3 py-2.5 pl-9 pr-8 text-sm text-text-primary placeholder:text-text-muted outline-none transition focus:border-neon-pink/50 disabled:cursor-not-allowed disabled:opacity-50"
          value={open ? query : value}
          disabled={disabled}
          placeholder={value || placeholder}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-muted opacity-80" />
      </div>

      {open && (
        <div className="absolute z-40 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-stroke bg-app-card p-1 shadow-xl shadow-black/50">
          {results.map((opt, i) => {
            const selected = opt === value;
            return (
              <button
                key={opt}
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => commit(opt)}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition",
                  i === active ? "bg-white/[0.06] text-text-primary" : "text-text-secondary",
                )}
              >
                <span className="truncate">{opt}</span>
                {selected && <Check size={14} className="shrink-0 text-neon-pink" />}
              </button>
            );
          })}

          {showCustom && (
            <button
              type="button"
              onClick={() => commit(query.trim())}
              className="flex w-full items-center gap-2 rounded-lg border-t border-stroke px-3 py-2 text-left text-sm text-neon-pink transition hover:bg-white/[0.04]"
            >
              Use &quot;{query.trim()}&quot;
            </button>
          )}

          {results.length === 0 && !showCustom && (
            <div className="px-3 py-2 text-xs text-text-muted">No matches.</div>
          )}
        </div>
      )}
    </div>
  );
}
