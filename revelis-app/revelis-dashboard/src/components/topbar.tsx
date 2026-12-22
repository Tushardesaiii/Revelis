"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Search,
  Menu,
  LogOut,
  Siren,
  ShieldAlert,
  Undo2,
  Ticket,
  Banknote,
  Sparkles,
  CheckCheck,
} from "lucide-react";
import { UserCog } from "lucide-react";
import { useAuth } from "./auth-context";
import { useMyOrganizer } from "@/hooks/use-organizer";
import { resolveMediaUrl } from "@/lib/media";
import { dashNotifications, type DashNotificationKind } from "@/lib/mock";

const kindMeta: Record<DashNotificationKind, { icon: typeof Bell; tone: string }> = {
  sos: { icon: Siren, tone: "text-danger" },
  fraud: { icon: ShieldAlert, tone: "text-warning" },
  refund: { icon: Undo2, tone: "text-neon-pink" },
  booking: { icon: Ticket, tone: "text-success" },
  payout: { icon: Banknote, tone: "text-neon-purple" },
  system: { icon: Sparkles, tone: "text-neon-blue" },
};

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { user, logout } = useAuth();
  const { data: organizer } = useMyOrganizer();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [items, setItems] = useState(dashNotifications);

  const unread = items.filter((n) => n.unread).length;
  const markAllRead = () => setItems((arr) => arr.map((n) => ({ ...n, unread: false })));

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-stroke bg-app-black/80 px-4 py-3 backdrop-blur-xl">
      <button
        onClick={onMenu}
        className="grid h-9 w-9 place-items-center rounded-lg border border-stroke text-text-secondary lg:hidden"
        aria-label="Open menu"
      >
        <Menu size={18} />
      </button>

      <div className="relative hidden flex-1 md:block">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input
          placeholder="Search events, organizers, bookings…"
          className="w-full max-w-md rounded-full border border-stroke bg-app-card py-2 pl-9 pr-4 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none"
        />
      </div>

      <div className="ml-auto flex items-center gap-2">
        

        {/* User menu */}
        <div className="relative">
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-2"
          >
            {organizer?.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={resolveMediaUrl(organizer.logo)} alt="" className="h-7 w-7 rounded-full border border-stroke object-cover" />
            ) : (
              <span className="grid h-7 w-7 place-items-center rounded-full brand-gradient text-xs font-bold text-white">
                {user?.initials ?? "?"}
              </span>
            )}
            <span className="hidden text-left sm:block">
              <span className="block max-w-[160px] truncate text-xs font-medium text-text-secondary">
                {organizer?.displayName || organizer?.name || user?.name}
              </span>
              <span className="block max-w-[160px] truncate text-[11px] text-text-muted">
                {user?.email}
              </span>
            </span>
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 z-20 mt-2 w-60 rounded-2xl border border-stroke bg-app-card p-1.5 shadow-xl shadow-black/40">
                <div className="flex items-center gap-3 px-3 py-2.5">
                  {organizer?.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={resolveMediaUrl(organizer.logo)} alt="" className="h-10 w-10 rounded-xl border border-stroke object-cover" />
                  ) : (
                    <span className="grid h-10 w-10 place-items-center rounded-xl brand-gradient text-sm font-bold text-white">{user?.initials ?? "?"}</span>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-text-primary">{organizer?.displayName || organizer?.name || user?.name}</div>
                    <div className="truncate text-xs text-text-muted">{user?.email}</div>
                  </div>
                </div>
                <div className="my-1 border-t border-stroke" />
                {user?.role === "organizer" && (
                  <Link
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-text-secondary transition hover:bg-app-elevated hover:text-text-primary"
                  >
                    <UserCog size={15} /> View profile
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-danger transition hover:bg-danger/10"
                >
                  <LogOut size={15} /> Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
