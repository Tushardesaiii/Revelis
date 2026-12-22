"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, Check } from "lucide-react";

/** A small, curated list of dialling codes (India first). */
export interface Country {
  name: string;
  iso: string;
  dial: string; // e.g. "+91"
  flag: string; // emoji
}

export const COUNTRIES: Country[] = [
  { name: "India", iso: "IN", dial: "+91", flag: "🇮🇳" },
  { name: "United States", iso: "US", dial: "+1", flag: "🇺🇸" },
  { name: "United Kingdom", iso: "GB", dial: "+44", flag: "🇬🇧" },
  { name: "United Arab Emirates", iso: "AE", dial: "+971", flag: "🇦🇪" },
  { name: "Canada", iso: "CA", dial: "+1", flag: "🇨🇦" },
  { name: "Australia", iso: "AU", dial: "+61", flag: "🇦🇺" },
  { name: "Singapore", iso: "SG", dial: "+65", flag: "🇸🇬" },
  { name: "Saudi Arabia", iso: "SA", dial: "+966", flag: "🇸🇦" },
  { name: "Qatar", iso: "QA", dial: "+974", flag: "🇶🇦" },
  { name: "Kuwait", iso: "KW", dial: "+965", flag: "🇰🇼" },
  { name: "Bahrain", iso: "BH", dial: "+973", flag: "🇧🇭" },
  { name: "Oman", iso: "OM", dial: "+968", flag: "🇴🇲" },
  { name: "Nepal", iso: "NP", dial: "+977", flag: "🇳🇵" },
  { name: "Sri Lanka", iso: "LK", dial: "+94", flag: "🇱🇰" },
  { name: "Bangladesh", iso: "BD", dial: "+880", flag: "🇧🇩" },
  { name: "Pakistan", iso: "PK", dial: "+92", flag: "🇵🇰" },
  { name: "Malaysia", iso: "MY", dial: "+60", flag: "🇲🇾" },
  { name: "Indonesia", iso: "ID", dial: "+62", flag: "🇮🇩" },
  { name: "Thailand", iso: "TH", dial: "+66", flag: "🇹🇭" },
  { name: "Philippines", iso: "PH", dial: "+63", flag: "🇵🇭" },
  { name: "Germany", iso: "DE", dial: "+49", flag: "🇩🇪" },
  { name: "France", iso: "FR", dial: "+33", flag: "🇫🇷" },
  { name: "Spain", iso: "ES", dial: "+34", flag: "🇪🇸" },
  { name: "Italy", iso: "IT", dial: "+39", flag: "🇮🇹" },
  { name: "Netherlands", iso: "NL", dial: "+31", flag: "🇳🇱" },
  { name: "Ireland", iso: "IE", dial: "+353", flag: "🇮🇪" },
  { name: "Switzerland", iso: "CH", dial: "+41", flag: "🇨🇭" },
  { name: "Sweden", iso: "SE", dial: "+46", flag: "🇸🇪" },
  { name: "Norway", iso: "NO", dial: "+47", flag: "🇳🇴" },
  { name: "Denmark", iso: "DK", dial: "+45", flag: "🇩🇰" },
  { name: "New Zealand", iso: "NZ", dial: "+64", flag: "🇳🇿" },
  { name: "South Africa", iso: "ZA", dial: "+27", flag: "🇿🇦" },
  { name: "Nigeria", iso: "NG", dial: "+234", flag: "🇳🇬" },
  { name: "Kenya", iso: "KE", dial: "+254", flag: "🇰🇪" },
  { name: "Egypt", iso: "EG", dial: "+20", flag: "🇪🇬" },
  { name: "Japan", iso: "JP", dial: "+81", flag: "🇯🇵" },
  { name: "China", iso: "CN", dial: "+86", flag: "🇨🇳" },
  { name: "Hong Kong", iso: "HK", dial: "+852", flag: "🇭🇰" },
  { name: "South Korea", iso: "KR", dial: "+82", flag: "🇰🇷" },
  { name: "Turkey", iso: "TR", dial: "+90", flag: "🇹🇷" },
  { name: "Brazil", iso: "BR", dial: "+55", flag: "🇧🇷" },
  { name: "Mexico", iso: "MX", dial: "+52", flag: "🇲🇽" },
  { name: "Portugal", iso: "PT", dial: "+351", flag: "🇵🇹" },
  { name: "Belgium", iso: "BE", dial: "+32", flag: "🇧🇪" },
  { name: "Poland", iso: "PL", dial: "+48", flag: "🇵🇱" },
];

export const DEFAULT_COUNTRY = COUNTRIES[0];

/**
 * Phone field with a searchable country-code dropdown. Fully controlled:
 * the parent owns `country` (dial code) and `number` (national digits) and
 * composes the E.164 value as `country.dial + number`.
 */
export function PhoneInput({
  country,
  number,
  onCountry,
  onNumber,
  disabled,
  placeholder = "98765 43210",
}: {
  country: Country;
  number: string;
  onCountry: (c: Country) => void;
  onNumber: (v: string) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    // focus the search box when the menu opens
    const t = setTimeout(() => searchRef.current?.focus(), 0);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return COUNTRIES;
    return COUNTRIES.filter(
      (c) => c.name.toLowerCase().includes(term) || c.dial.includes(term) || c.iso.toLowerCase().includes(term),
    );
  }, [q]);

  const select = (c: Country) => {
    onCountry(c);
    setOpen(false);
    setQ("");
  };

  return (
    <div ref={rootRef} className="relative">
      <div className="flex items-stretch gap-2">
        {/* Country selector */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={open}
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-stroke bg-app-elevated px-3 py-3 text-sm text-text-primary transition hover:border-neon-pink/40 focus:border-neon-pink/50 focus:outline-none disabled:opacity-60"
        >
          <span className="text-base leading-none">{country.flag}</span>
          <span className="tabular-nums">{country.dial}</span>
          <ChevronDown size={14} className={`text-text-muted transition ${open ? "rotate-180" : ""}`} />
        </button>

        {/* National number */}
        <input
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          disabled={disabled}
          className="w-full rounded-xl border border-stroke bg-app-elevated px-3.5 py-3 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none disabled:opacity-60"
          placeholder={placeholder}
          value={number}
          // Keep only digits so the composed E.164 is always valid.
          onChange={(e) => onNumber(e.target.value.replace(/[^\d]/g, ""))}
        />
      </div>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1.5 w-72 max-w-[85vw] overflow-hidden rounded-xl border border-stroke bg-app-card shadow-xl">
          <div className="flex items-center gap-2 border-b border-stroke px-3 py-2">
            <Search size={14} className="text-text-muted" />
            <input
              ref={searchRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search country or code…"
              className="w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
            />
          </div>
          <ul role="listbox" className="max-h-60 overflow-y-auto py-1">
            {filtered.map((c) => {
              const active = c.iso === country.iso;
              return (
                <li key={c.iso}>
                  <button
                    type="button"
                    onClick={() => select(c)}
                    className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition hover:bg-white/[0.04] ${
                      active ? "text-neon-pink" : "text-text-secondary"
                    }`}
                  >
                    <span className="text-base leading-none">{c.flag}</span>
                    <span className="flex-1 truncate text-text-primary">{c.name}</span>
                    <span className="tabular-nums text-text-muted">{c.dial}</span>
                    {active && <Check size={14} className="text-neon-pink" />}
                  </button>
                </li>
              );
            })}
            {filtered.length === 0 && (
              <li className="px-3 py-4 text-center text-xs text-text-muted">No matches</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
