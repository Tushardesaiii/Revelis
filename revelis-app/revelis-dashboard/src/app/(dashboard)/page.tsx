"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  IndianRupee,
  Ticket,
  Siren,
  Undo2,
  ArrowUpRight,
  Sparkles,
  Building2,
  Users,
  CreditCard,
  ClipboardCheck,
  CalendarDays,
} from "lucide-react";
import { useRole } from "@/components/auth-context";
import { Card, StatTile, PageHeader, Badge, SectionTitle, CardTitle } from "@/components/ui";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { AreaTrend } from "@/components/charts";
import { Skeleton, StatTilesSkeleton, ChartCardSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { compactInr, num } from "@/lib/mock";
import { useAnalyticsDashboard, useTenantAnalytics, useTopEvents } from "@/hooks/use-analytics";
import { usePlatformAnalytics, usePlatformPayments } from "@/hooks/use-platform";
import { useEvents } from "@/hooks/use-events";
import type { RevenuePoint } from "@/lib/api/analytics.service";

function fmtMonth(month: string) {
  const d = new Date(`${month}-01`);
  if (isNaN(d.getTime())) return month;
  return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
}

function fmtDay(date: string) {
  const d = new Date(date);
  if (isNaN(d.getTime())) return date;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

// Week-over-week revenue change from the daily series (last 7 vs prior 7).
function weekOverWeek(daily: RevenuePoint[]): number | null {
  if (!daily || daily.length < 8) return null;
  const last7 = daily.slice(-7).reduce((s, p) => s + p.revenue, 0);
  const prev7 = daily.slice(-14, -7).reduce((s, p) => s + p.revenue, 0);
  if (prev7 === 0) return last7 > 0 ? 100 : null;
  return ((last7 - prev7) / prev7) * 100;
}

export default function OverviewPage() {
  const { role } = useRole();
  const isAdmin = role === "superadmin";

  const dashQ = useAnalyticsDashboard();
  const tsQ = useTenantAnalytics();
  const dash = dashQ.data;
  const ts = tsQ.data;
  const { data: topEvents } = useTopEvents();
  const { data: events } = useEvents(undefined, { enabled: !isAdmin });
  const showSkeleton = useDelayedLoading(dashQ.isLoading || tsQ.isLoading);

  // SOS / refunds live in modules not yet wired here — leave the attention
  // banner data-driven (hidden) until those backends are connected.
  const activeSos = 0;
  const pendingRefunds = 0;

  const ticketsSold = dash?.ticketsSold ?? 0;
  const refundedTickets = dash?.cancelledBookings ?? 0;
  const netTickets = Math.max(0, ticketsSold - refundedTickets);
  const gmv = (dash?.grossRevenue ?? 0) / 100;

  // Daily revenue series for the sales chart (paise → rupees).
  const salesData = useMemo(
    () => (ts?.revenue.daily ?? []).map((p) => ({ label: fmtDay(p.date), value: Math.round(p.revenue / 100) })),
    [ts],
  );
  const wow = useMemo(() => weekOverWeek(ts?.revenue.daily ?? []), [ts]);

  // Top events: published events enriched with sold/revenue from analytics.
  const topRows = useMemo(() => {
    const byName = new Map((topEvents ?? []).map((t) => [t.eventName, t]));
    return (events ?? [])
      .filter((e) => e.status === "published")
      .map((e) => {
        const stats = byName.get(e.title);
        return {
          event: e,
          sold: stats?.ticketsSold ?? 0,
          revenue: (stats?.revenue ?? 0) / 100,
        };
      })
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 3);
  }, [events, topEvents]);

  // Superadmin → platform-wide overview (cross-tenant data).
  if (isAdmin) return <AdminOverview />;

  return (
    <div>
      <PageHeader
        title={isAdmin ? "Platform Overview" : "Organizer Overview"}
        subtitle={
          isAdmin
            ? "Everything happening across Revelis right now — sales, trust, on-ground safety and money movement."
            : "Your events at a glance — sales velocity, fan demand and what needs your attention."
        }
        action={
          <div className="flex items-center gap-3">
            <Select defaultValue="this_week">
              <SelectTrigger className="w-[140px] rounded-full bg-app-card px-3 py-2 text-xs font-medium text-text-secondary border border-stroke">
                <SelectValue placeholder="Timeline" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="this_week">This week</SelectItem>
                <SelectItem value="this_month">This month</SelectItem>
                <SelectItem value="all_time">All time</SelectItem>
              </SelectContent>
            </Select>

            <Link href="/events/onboarding">
              <span className="holo inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-text-primary">
                <Sparkles size={16} /> New Event
              </span>
            </Link>
          </div>
        }
      />

      {/* Live attention banner */}
      {(activeSos > 0 || (isAdmin && pendingRefunds > 0)) && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-danger/30 bg-danger/[0.06] px-4 py-3">
          <span className="animate-pulse-ring grid h-2.5 w-2.5 place-items-center rounded-full bg-danger" />
          <span className="text-sm font-medium text-text-primary">Needs attention:</span>
          {activeSos > 0 && (
            <Link href="/sos">
              <Badge tone="red">
                <Siren size={12} /> {activeSos} active SOS
              </Badge>
            </Link>
          )}
          {isAdmin && pendingRefunds > 0 && (
            <Link href="/refunds">
              <Badge tone="pink">
                <Undo2 size={12} /> {pendingRefunds} refunds queued
              </Badge>
            </Link>
          )}
        </div>
      )}

      {showSkeleton ? (
        <>
          <StatTilesSkeleton className="grid grid-cols-2 gap-3 lg:grid-cols-4" />
          <ChartCardSkeleton className="mt-6" />
          <div className="mt-6">
            <SectionTitle>Top Events</SectionTitle>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="rounded-[20px] border border-stroke bg-app-card/80 p-5">
                  <Skeleton className="h-5 w-12 rounded-full" />
                  <Skeleton className="mt-3 h-4 w-3/4" />
                  <Skeleton className="mt-2 h-3 w-1/3" />
                  <div className="mt-3 flex items-end justify-between">
                    <div>
                      <Skeleton className="h-5 w-20" />
                      <Skeleton className="mt-2 h-3 w-24" />
                    </div>
                    <Skeleton className="h-5 w-12" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
      <>
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="GMV" value={compactInr(gmv)} icon={<IndianRupee size={18} />} accent="pink" />
        <StatTile label="Tickets sold" value={num(ticketsSold)} icon={<Ticket size={18} />} accent="purple" />
        <StatTile label="Tickets refunded" value={num(refundedTickets)} icon={<Undo2 size={18} />} accent="blue" />
        <StatTile label="Net tickets" value={num(netTickets)} icon={<Ticket size={18} />} accent="green" />
      </div>

      {/* Charts row */}
      <div className="mt-6">
        <Card className="w-full">
          <CardTitle right={wow !== null ? <Badge tone={wow >= 0 ? "green" : "red"}>{wow >= 0 ? "+" : ""}{wow.toFixed(0)}% WoW</Badge> : undefined}>Daily Sales</CardTitle>
          <AreaTrend data={salesData} />
        </Card>
      </div>

      {/* Events table teaser */}
      <div className="mt-6">
        <SectionTitle right={<Link href="/events" className="text-xs font-medium text-neon-pink">View all →</Link>}>
          Top Events
        </SectionTitle>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {topRows.map(({ event: e, sold, revenue }) => {
            const pct = e.maxCapacity ? Math.round((sold / e.maxCapacity) * 100) : 0;
            return (
              <Link key={e.id} href={`/events/${e.slug}`}>
                <Card className="h-full transition hover:border-neon-pink/40">
                  <div className="flex items-center justify-between">
                    <Badge tone="green">live</Badge>
                    <ArrowUpRight size={16} className="text-text-muted" />
                  </div>
                  <div className="mt-3 font-semibold text-text-primary">{e.title}</div>
                  <div className="text-xs text-text-muted">{e.venueCity ?? "—"}</div>
                  <div className="mt-3 flex items-end justify-between">
                    <div>
                      <div className="text-lg font-semibold text-text-primary">{compactInr(revenue)}</div>
                      <div className="text-xs text-text-muted">{num(sold)} / {num(e.maxCapacity ?? 0)} sold</div>
                    </div>
                    <div className="text-right">
                      <div className="brand-gradient-text text-lg font-bold">{pct}%</div>
                      <div className="text-xs text-text-muted">capacity</div>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
      </>
      )}
    </div>
  );
}

/** Platform-wide overview for the superadmin — real cross-tenant data. */
function AdminOverview() {
  const aQ = usePlatformAnalytics();
  const pQ = usePlatformPayments();
  const a = aQ.data;
  const p = pQ.data;
  const showSkeleton = useDelayedLoading(aQ.isLoading || pQ.isLoading);

  const salesData = useMemo(
    () => (a?.revenueTrend ?? []).map((r) => ({ label: fmtMonth(r.month), value: Math.round(r.revenue) })),
    [a],
  );

  const attention: { href: string; tone: "amber" | "pink" | "red"; icon: typeof ClipboardCheck; label: string }[] = [];
  if (a?.organizers.pending) attention.push({ href: "/organizer-applications", tone: "amber", icon: ClipboardCheck, label: `${a.organizers.pending} organizer application${a.organizers.pending > 1 ? "s" : ""}` });
  if (a?.events.pendingReview) attention.push({ href: "/approvals", tone: "pink", icon: CalendarDays, label: `${a.events.pendingReview} event${a.events.pendingReview > 1 ? "s" : ""} to review` });
  if (p?.summary.refundsPending) attention.push({ href: "/payments", tone: "red", icon: Undo2, label: `${p.summary.refundsPending} refund${p.summary.refundsPending > 1 ? "s" : ""} pending` });

  return (
    <div>
      <PageHeader
        title="Platform Overview"
        subtitle="Everything across Revelis right now — organizers, sales, money movement and what needs attention."
        action={<Badge tone="green">Live</Badge>}
      />

      {attention.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-warning/30 bg-warning/[0.06] px-4 py-3">
          <span className="animate-pulse-ring grid h-2.5 w-2.5 place-items-center rounded-full bg-warning" />
          <span className="text-sm font-medium text-text-primary">Needs attention:</span>
          {attention.map((x) => (
            <Link key={x.href} href={x.href}>
              <Badge tone={x.tone}><x.icon size={12} /> {x.label}</Badge>
            </Link>
          ))}
        </div>
      )}

      {showSkeleton ? (
        <>
          <StatTilesSkeleton className="grid grid-cols-2 gap-3 lg:grid-cols-4" />
          <StatTilesSkeleton className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4" />
          <ChartCardSkeleton className="mt-6" />
        </>
      ) : !a || !p ? (
        <Card className="text-sm text-text-secondary">Couldn&apos;t load the platform overview. Please retry.</Card>
      ) : (
        <>
          {/* Money + growth KPIs */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="GMV" value={compactInr(a.revenue.gmv)} icon={<IndianRupee size={18} />} accent="pink" />
            <StatTile label="Collected (Razorpay)" value={compactInr(p.summary.collected)} icon={<CreditCard size={18} />} accent="green" />
            <StatTile label="Net revenue" value={compactInr(p.summary.net)} accent="purple" />
            <StatTile label="Refunded" value={compactInr(p.summary.refunded)} icon={<Undo2 size={18} />} accent="blue" />
          </div>

          {/* Platform scale KPIs */}
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Organizers" value={num(a.organizers.total)} icon={<Building2 size={18} />} accent="pink" />
            <StatTile label="Users & attendees" value={num(a.users.total)} icon={<Users size={18} />} accent="cyan" />
            <StatTile label="Events (published)" value={`${num(a.events.total)} (${num(a.events.published)})`} icon={<CalendarDays size={18} />} accent="blue" />
            <StatTile label="Tickets sold" value={num(a.ticketsSold)} icon={<Ticket size={18} />} accent="green" />
          </div>

          {/* Revenue trend */}
          <div className="mt-6">
            <Card className="w-full">
              <CardTitle>Revenue — last 6 months</CardTitle>
              {salesData.length ? <AreaTrend data={salesData} /> : <div className="grid h-40 place-items-center text-xs text-text-muted">No revenue in this range yet.</div>}
            </Card>
          </div>

          {/* Top organizers */}
          <div className="mt-6">
            <SectionTitle right={<Link href="/organizers" className="text-xs font-medium text-neon-pink">View all →</Link>}>Top Organizers</SectionTitle>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {a.topOrganizers.map((o) => (
                <Card key={o.id} className="h-full">
                  <div className="flex items-center justify-between">
                    <Badge tone="pink">organizer</Badge>
                    <ArrowUpRight size={16} className="text-text-muted" />
                  </div>
                  <div className="mt-3 font-semibold text-text-primary">{o.name}</div>
                  <div className="text-xs text-text-muted">{o.city ?? "—"}</div>
                  <div className="mt-3 flex items-end justify-between">
                    <div>
                      <div className="text-lg font-semibold text-text-primary">{compactInr(o.gmv)}</div>
                      <div className="text-xs text-text-muted">GMV</div>
                    </div>
                    <div className="text-right">
                      <div className="brand-gradient-text text-lg font-bold">{num(o.eventsCount)}</div>
                      <div className="text-xs text-text-muted">events</div>
                    </div>
                  </div>
                </Card>
              ))}
              {a.topOrganizers.length === 0 && (
                <Card className="text-sm text-text-muted">No organizer revenue yet.</Card>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
