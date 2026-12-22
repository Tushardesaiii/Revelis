"use client";

import { Users, BadgeCheck, AlertCircle } from "lucide-react";
import { PageHeader, Badge, DataTable, StatTile, Card, Avatar, type Column } from "@/components/ui";
import { StatTilesSkeleton, TableSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { usePlatformUsers } from "@/hooks/use-platform";
import { friendlyMessage, type PlatformUser } from "@/lib/api";
import { compactInr } from "@/lib/mock";

const num0 = (n: number) => new Intl.NumberFormat("en-IN").format(n);
const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "0%");

export default function UsersPage() {
  const { data, isLoading, isError, error } = usePlatformUsers();
  const showSkeleton = useDelayedLoading(isLoading);

  const rows = data?.items ?? [];
  const stats = data?.stats;

  const cols: Column<PlatformUser>[] = [
    {
      key: "name",
      header: "User",
      render: (u) => (
        <div className="flex items-center gap-3">
          <Avatar name={u.name} src={u.avatarUrl ?? undefined} />
          <div>
            <div className="flex items-center gap-1 font-medium text-text-primary">
              {u.name}
              {u.verified && <BadgeCheck size={14} className="text-neon-blue" />}
            </div>
            <div className="text-xs text-text-muted">{u.city ?? "—"}</div>
          </div>
        </div>
      ),
    },
    { key: "bookings", header: "Bookings", render: (u) => u.bookings },
    {
      key: "spend",
      header: "Lifetime spend",
      render: (u) => <span className="text-text-primary">₹{u.spend.toLocaleString("en-IN")}</span>,
    },
    {
      key: "verified",
      header: "Status",
      render: (u) => <Badge tone={u.verified ? "green" : "amber"}>{u.verified ? "Verified" : "Unverified"}</Badge>,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Users & Attendees"
        icon={<Users size={20} />}
        subtitle="Every reveler on the platform — verification, bookings and lifetime spend."
      />

      {showSkeleton ? (
        <>
          <StatTilesSkeleton className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" />
          <TableSkeleton cols={4} rows={8} />
        </>
      ) : isError ? (
        <Card className="flex items-center gap-2 text-sm text-danger">
          <AlertCircle size={16} /> {friendlyMessage(error)}
        </Card>
      ) : isLoading ? null : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Total users" value={num0(stats?.total ?? 0)} accent="pink" />
            <StatTile label="Verified" value={pct(stats?.verified ?? 0, stats?.total ?? 0)} accent="green" />
            <StatTile label="With bookings" value={num0(stats?.withBookings ?? 0)} accent="blue" />
            <StatTile label="Lifetime spend" value={compactInr(stats?.totalSpend ?? 0)} accent="purple" />
          </div>
          <DataTable columns={cols} rows={rows} empty="No users yet." />
          {stats && rows.length < stats.total && (
            <p className="mt-3 text-center text-xs text-text-muted">
              Showing the {num0(rows.length)} most recent of {num0(stats.total)} users.
            </p>
          )}
        </>
      )}
    </div>
  );
}
