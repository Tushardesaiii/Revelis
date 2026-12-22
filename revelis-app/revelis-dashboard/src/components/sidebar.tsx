"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { navGroups, allItems } from "@/lib/nav";
import { useRole } from "./auth-context";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { role } = useRole();

  // The active item is the one whose href is the longest prefix of the current
  // path — so /events/onboarding highlights "Event Onboarding", not "All Events".
  const activeHref = allItems
    .filter((it) =>
      it.href === "/" ? pathname === "/" : pathname === it.href || pathname.startsWith(it.href + "/"),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav className="flex h-full flex-col gap-6 overflow-y-auto px-3 py-5">
      <Link href="/" onClick={onNavigate} className="flex items-center gap-2.5 px-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/revelis-logo.png" alt="Revelis" className="h-9 w-9 rounded-xl object-contain" />
        <div className="leading-tight">
          <div className="text-sm font-semibold text-text-primary">Revelis</div>
        </div>
      </Link>

      {navGroups.map((group) => {
        const items = group.items.filter((it) => !it.roles || it.roles.includes(role));
        if (items.length === 0) return null;
        return (
          <div key={group.title}>
            <div className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-text-muted">
              {group.title}
            </div>
            <div className="flex flex-col gap-0.5">
              {items.map((it) => {
                const active = it.href === activeHref;
                const Icon = it.icon;
                return (
                  <Link
                    key={it.href}
                    href={it.href}
                    onClick={onNavigate}
                    className={clsx(
                      "group relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition",
                      active
                        ? "bg-white/[0.06] font-medium text-text-primary"
                        : "text-text-secondary hover:bg-white/[0.03] hover:text-text-primary",
                    )}
                  >
                    {active && (
                      <span className="holo-bar absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full" />
                    )}
                    <Icon
                      size={17}
                      className={clsx(active ? "text-white" : "text-text-muted group-hover:text-text-secondary")}
                    />
                    <span className="truncate">{it.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}

      
    </nav>
  );
}
