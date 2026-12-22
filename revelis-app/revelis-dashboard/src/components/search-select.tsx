"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, Check } from "lucide-react";

/**
 * A compact, searchable select. Fully controlled via `value`/`onChange`.
 *
 * With `allowCustom`, the search box doubles as free-text entry — the typed
 * value is committed on Enter/blur, so fields like "city" work even when the
 * place isn't in the suggested list.
 */
export function SearchSelect({
  value,
  onChange,
  options,
  placeholder = "Select…",
  disabled,
  allowCustom = false,
  icon,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder?: string;
  disabled?: boolean;
  allowCustom?: boolean;
  icon?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const commit = (v: string) => {
    onChange(v);
    setOpen(false);
    setQ("");
  };

  // On outside-click/blur with allowCustom, keep whatever was typed.
  const commitAndClose = () => {
    if (allowCustom && q.trim()) onChange(q.trim());
    setOpen(false);
    setQ("");
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) commitAndClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    const t = setTimeout(() => searchRef.current?.focus(), 0);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, q]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return options;
    return options.filter((o) => o.toLowerCase().includes(term));
  }, [q, options]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex w-full items-center gap-2 rounded-xl border border-stroke bg-app-elevated px-3 py-2.5 text-left text-sm transition hover:border-neon-pink/40 focus:border-neon-pink/50 focus:outline-none disabled:opacity-60"
      >
        {icon && <span className="text-text-muted">{icon}</span>}
        <span className={`flex-1 truncate ${value ? "text-text-primary" : "text-text-muted"}`}>
          {value || placeholder}
        </span>
        <ChevronDown size={14} className={`shrink-0 text-text-muted transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1.5 w-full min-w-[13rem] overflow-hidden rounded-xl border border-stroke bg-app-card shadow-xl">
          <div className="flex items-center gap-2 border-b border-stroke px-3 py-2">
            <Search size={14} className="text-text-muted" />
            <input
              ref={searchRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (filtered.length > 0) commit(filtered[0]);
                  else if (allowCustom && q.trim()) commit(q.trim());
                }
              }}
              placeholder={allowCustom ? "Search or type…" : "Search…"}
              className="w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
            />
          </div>
          <ul role="listbox" className="max-h-56 overflow-y-auto py-1">
            {filtered.map((o) => {
              const active = o === value;
              return (
                <li key={o}>
                  <button
                    type="button"
                    onClick={() => commit(o)}
                    className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-white/[0.04] ${
                      active ? "text-neon-pink" : "text-text-secondary"
                    }`}
                  >
                    <span className="flex-1 truncate">{o}</span>
                    {active && <Check size={14} className="text-neon-pink" />}
                  </button>
                </li>
              );
            })}
            {allowCustom && q.trim() && !filtered.some((o) => o.toLowerCase() === q.trim().toLowerCase()) && (
              <li>
                <button
                  type="button"
                  onClick={() => commit(q.trim())}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-text-primary transition hover:bg-white/[0.04]"
                >
                  Use “{q.trim()}”
                </button>
              </li>
            )}
            {filtered.length === 0 && !allowCustom && (
              <li className="px-3 py-4 text-center text-xs text-text-muted">No matches</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
