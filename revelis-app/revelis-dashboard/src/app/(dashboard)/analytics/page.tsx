"use client";

import { useMemo, useState } from "react";
import { Activity, Radio, AlertCircle, CheckCircle2, AlertTriangle, CalendarClock, Building2, Users, CalendarDays, Ticket, TrendingUp } from "lucide-react";
import { Card, PageHeader, Badge, StatTile, DataTable, type Column } from "@/components/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MultiArea, Bars, Donut, Legend } from "@/components/charts";
import { Skeleton, StatTilesSkeleton, ChartCardSkeleton, TableSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useAuth } from "@/components/auth-context";
import {
  useAnalyticsDashboard,
  useTenantAnalytics,
  useTopEvents,
  useUpcomingEvents,
  useWorkspaceSlugValue,
} from "@/hooks/use-analytics";
import { usePlatformAnalytics } from "@/hooks/use-platform";
import type { CountPoint, RevenuePoint, HealthStatus, TopEvent, UpcomingEvent } from "@/lib/api/analytics.service";
import type { PlatformAnalytics } from "@/lib/api/platform.service";
import { compactInr, num } from "@/lib/mock";

type Gran = "daily" | "weekly" | "monthly";
const granLabel: Record<Gran, string> = { daily: "Daily", weekly: "Weekly", monthly: "Monthly" };

const healthMeta: Record<HealthStatus, { tone: "green" | "amber" | "red"; icon: typeof CheckCircle2; label: string }> = {
  healthy: { tone: "green", icon: CheckCircle2, label: "Healthy" },
  warning: { tone: "amber", icon: AlertTriangle, label: "Needs attention" },
  critical: { tone: "red", icon: AlertCircle, label: "Critical" },
};

function fmtLabel(date: string, gran: Gran) {
  const d = new Date(date);
  if (isNaN(d.getTime())) return date;
  if (gran === "monthly") return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function mergeSalesBookings(sales: CountPoint[], orders: CountPoint[], gran: Gran) {
  const map = new Map<string, { label: string; sold: number; orders: number }>();
  for (const s of sales) map.set(s.date, { label: fmtLabel(s.date, gran), sold: s.count, orders: 0 });
  for (const o of orders) {
    const e = map.get(o.date) ?? { label: fmtLabel(o.date, gran), sold: 0, orders: 0 };
    e.orders = o.count;
    map.set(o.date, e);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v);
}

export default function AnalyticsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "superadmin";
  const [gran, setGran] = useState<Gran>("daily");
  const slug = useWorkspaceSlugValue();

  const dash = useAnalyticsDashboard();
  const ts = useTenantAnalytics();
  const top = useTopEvents();
  const upcoming = useUpcomingEvents();

  const d = dash.data;
  const a = ts.data;
  const showSkeleton = useDelayedLoading(dash.isLoading || ts.isLoading);

  const revenueData = useMemo<{ label: string; value: number }[]>(
    () => (a?.revenue[gran] ?? []).map((p: RevenuePoint) => ({ label: fmtLabel(p.date, gran), value: Math.round(p.revenue / 100) })),
    [a, gran],
  );
  const salesData = useMemo(
    () => (a ? mergeSalesBookings(a.sales[gran], a.bookings[gran], gran) : []),
    [a, gran],
  );

  const bookingDonut = useMemo(() => {
    if (!d) return [];
    const other = Math.max(0, d.totalBookings - d.confirmedBookings - d.cancelledBookings);
    return [
      { label: "Confirmed", value: d.confirmedBookings },
      { label: "Pending", value: other },
      { label: "Cancelled", value: d.cancelledBookings },
    ].filter((x) => x.value > 0);
  }, [d]);

  const filled = d && d.ticketsSold + d.ticketsAvailable > 0 ? Math.round((d.ticketsSold / (d.ticketsSold + d.ticketsAvailable)) * 100) : 0;
  const health = d ? healthMeta[d.healthScore] : null;

  type TopRow = TopEvent & { id: string };
  const topRows: TopRow[] = (top.data ?? []).map((e, i) => ({ ...e, id: `${i}-${e.eventName}` }));
  const topCols: Column<TopRow>[] = [
    { key: "eventName", header: "Event", render: (e) => <span className="font-medium text-text-primary">{e.eventName}</span> },
    { key: "ticketsSold", header: "Sold", render: (e) => num(e.ticketsSold) },
    { key: "attendees", header: "Attendees", render: (e) => num(e.attendees) },
    { key: "checkIns", header: "Check-ins", render: (e) => num(e.checkIns) },
    { key: "revenue", header: "Revenue", render: (e) => <span className="font-semibold text-text-primary">{compactInr(e.revenue / 100)}</span> },
  ];

  // Superadmin → platform-wide analytics across every organizer.
  if (isAdmin) return <AdminAnalytics />;

  // Organizer without a workspace (shouldn't normally happen).
  if (!slug) {
    return (
      <div>
        <PageHeader title="Analytics" icon={<Activity size={20} />} subtitle="Real-time sales, revenue and attendance." />
        <Card className="text-sm text-text-secondary">Analytics are scoped to an organizer workspace. Sign in as an organizer to view them.</Card>
      </div>
    );
  }

  const loading = dash.isLoading || ts.isLoading;
  const errored = dash.isError || ts.isError;

  return (
    <div>
      <PageHeader
        title="Analytics"
        icon={<Activity size={20} />}
        subtitle="Live sales, revenue, bookings and attendance across your events."
        action={
          <div className="flex items-center gap-2">
            <Select value={gran} onValueChange={(v) => setGran(v as Gran)}>
              <SelectTrigger className="w-[140px] rounded-full bg-app-card"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(["daily", "weekly", "monthly"] as Gran[]).map((g) => (
                  <SelectItem key={g} value={g}>{granLabel[g]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Badge tone="green"><Radio size={12} className="animate-pulse" /> Live</Badge>
          </div>
        }
      />

      {errored && (
        <Card className="mb-4 flex items-center gap-2 text-sm text-danger"><AlertCircle size={16} /> Couldn&apos;t load analytics. Please retry.</Card>
      )}

      {showSkeleton && (
        <div>
          <StatTilesSkeleton className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" />
          <StatTilesSkeleton className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <ChartCardSkeleton className="lg:col-span-2" />
            <ChartCardSkeleton />
          </div>
          <ChartCardSkeleton className="mt-4" />
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <TableSkeleton cols={5} rows={5} />
            <div className="space-y-3 rounded-[20px] border border-stroke bg-app-card/80 p-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between gap-3">
                  <Skeleton className="h-3 w-40 max-w-[60%]" />
                  <Skeleton className="h-3 w-16" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {!loading && d && a && (
        <>
          {/* KPIs */}
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Tickets sold" value={num(d.ticketsSold)} accent="pink" />
            <StatTile label="Gross revenue" value={compactInr(d.grossRevenue / 100)} accent="green" />
            <StatTile label="Capacity filled" value={`${filled}%`} accent={filled >= 90 ? "red" : "blue"} />
            <StatTile label="Conversion" value={`${a.bookings.conversionRate}%`} accent="purple" />
          </div>

          {/* Secondary KPIs */}
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Events (published)" value={`${num(d.totalEvents)} (${num(d.publishedEvents)})`} accent="blue" />
            <StatTile label="Checked in" value={`${num(d.attendeesCheckedIn)} / ${num(d.attendeesRegistered)}`} accent="cyan" />
            <StatTile label="Attendance" value={`${a.checkIn.attendancePercentage}%`} accent="purple" />
            <div className="rounded-[20px] border border-stroke bg-app-card/80 p-4 backdrop-blur">
              <div className="text-xs text-text-muted">Workspace health</div>
              {health && (
                <div className="mt-2"><Badge tone={health.tone}><health.icon size={13} /> {health.label}</Badge></div>
              )}
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">Tickets sold & orders ({granLabel[gran]})</h2>
              {salesData.length ? (
                <>
                  <MultiArea data={salesData} keys={[{ key: "sold", label: "Tickets sold", color: "#ff3e9e" }, { key: "orders", label: "Orders", color: "#45c7ff" }]} />
                  <Legend items={[{ label: "Tickets sold", color: "#ff3e9e" }, { label: "Orders", color: "#45c7ff" }]} />
                </>
              ) : <EmptyChart />}
            </Card>
            <Card>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">Bookings</h2>
              {bookingDonut.length ? (
                <>
                  <Donut data={bookingDonut} />
                  <Legend items={bookingDonut.map((b) => ({ label: `${b.label} · ${num(b.value)}` }))} />
                </>
              ) : <EmptyChart />}
            </Card>
          </div>

          <Card className="mt-4">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">Revenue ({granLabel[gran]})</h2>
            {revenueData.length ? <Bars data={revenueData} /> : <EmptyChart />}
          </Card>

          {/* Top events + upcoming */}
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">Top events by revenue</h2>
              <DataTable columns={topCols} rows={topRows} empty="No event sales yet" />
            </div>
            <Card>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-text-muted"><CalendarClock size={15} /> Upcoming events</h2>
              <UpcomingList rows={upcoming.data ?? []} />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function EmptyChart() {
  return <div className="grid h-40 place-items-center text-xs text-text-muted">No data in this range yet.</div>;
}

/** Superadmin — platform-wide analytics across every organizer. */
function AdminAnalytics() {
  const { data, isLoading, isError } = usePlatformAnalytics();
  const showSkeleton = useDelayedLoading(isLoading);

  const revenueData = useMemo(
    () =>
      (data?.revenueTrend ?? []).map((p) => {
        const d = new Date(`${p.month}-01`);
        const label = isNaN(d.getTime()) ? p.month : d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
        return { label, value: Math.round(p.revenue) };
      }),
    [data],
  );

  const orgDonut = useMemo(() => {
    if (!data) return [];
    return [
      { label: "Approved", value: data.organizers.approved },
      { label: "Pending", value: data.organizers.pending },
      { label: "Rejected", value: data.organizers.rejected },
    ].filter((x) => x.value > 0);
  }, [data]);

  type TopOrg = PlatformAnalytics["topOrganizers"][number];
  const topCols: Column<TopOrg>[] = [
    { key: "name", header: "Organizer", render: (o) => <span className="font-medium text-text-primary">{o.name}</span> },
    { key: "city", header: "City", render: (o) => <span className="text-text-secondary">{o.city ?? "—"}</span> },
    { key: "events", header: "Events", render: (o) => num(o.eventsCount) },
    { key: "gmv", header: "GMV", render: (o) => <span className="font-semibold text-text-primary">{compactInr(o.gmv)}</span> },
  ];

  return (
    <div>
      <PageHeader
        title="Platform Analytics"
        icon={<Activity size={20} />}
        subtitle="Organizers, events, revenue and growth across all of Revelis."
        action={<Badge tone="green"><Radio size={12} className="animate-pulse" /> Live</Badge>}
      />

      {isError && <Card className="mb-4 flex items-center gap-2 text-sm text-danger"><AlertCircle size={16} /> Couldn&apos;t load analytics. Please retry.</Card>}

      {showSkeleton && (
        <>
          <StatTilesSkeleton className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" />
          <StatTilesSkeleton className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <ChartCardSkeleton className="lg:col-span-2" />
            <ChartCardSkeleton />
          </div>
        </>
      )}

      {!isLoading && data && (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Organizers" value={num(data.organizers.total)} icon={<Building2 size={18} />} accent="pink" />
            <StatTile label="Gross revenue (GMV)" value={compactInr(data.revenue.gmv)} icon={<TrendingUp size={18} />} accent="green" />
            <StatTile label="Tickets sold" value={num(data.ticketsSold)} icon={<Ticket size={18} />} accent="purple" />
            <StatTile label="Paid orders" value={num(data.revenue.paidOrders)} accent="blue" />
          </div>

          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Users & attendees" value={num(data.users.total)} icon={<Users size={18} />} accent="cyan" />
            <StatTile label="Events (published)" value={`${num(data.events.total)} (${num(data.events.published)})`} icon={<CalendarDays size={18} />} accent="blue" />
            <StatTile label="Events pending review" value={num(data.events.pendingReview)} accent={data.events.pendingReview ? "amber" : "green"} />
            <StatTile label="Organizers pending" value={num(data.organizers.pending)} accent={data.organizers.pending ? "amber" : "green"} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">Revenue — last 6 months</h2>
              {revenueData.length ? <Bars data={revenueData} /> : <EmptyChart />}
            </Card>
            <Card>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">Organizers by status</h2>
              {orgDonut.length ? (
                <>
                  <Donut data={orgDonut} />
                  <Legend items={orgDonut.map((b) => ({ label: `${b.label} · ${num(b.value)}` }))} />
                </>
              ) : <EmptyChart />}
            </Card>
          </div>

          <div className="mt-4">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">Top organizers by revenue</h2>
            <DataTable columns={topCols} rows={data.topOrganizers} empty="No organizer revenue yet." />
          </div>
        </>
      )}
    </div>
  );
}

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
};

function UpcomingList({ rows }: { rows: UpcomingEvent[] }) {
  if (rows.length === 0) return <p className="py-4 text-sm text-text-muted">No upcoming events.</p>;
  return (
    <div className="space-y-3">
      {rows.map((e, i) => (
        <div key={`${e.eventName}-${i}`}>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="truncate font-medium text-text-primary">{e.eventName}</span>
            <span className="text-text-muted">{e.startDate ? fmtDate(e.startDate) : "—"}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span>{num(e.ticketsSold)} sold</span>
            <span className="brand-gradient-text font-semibold">{e.utilizationPercentage}% full</span>
          </div>
        </div>
      ))}
    </div>
  );
}
