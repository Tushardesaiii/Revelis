"use client";

import Link from "next/link";
import { Building2, BadgeCheck, AlertCircle, MapPin, Star, CalendarDays } from "lucide-react";
import { PageHeader, Badge, DataTable, StatTile, Card, Avatar, type Column } from "@/components/ui";
import { StatTilesSkeleton, TableSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { usePlatformOrganizers } from "@/hooks/use-platform";
import { friendlyMessage, type PlatformOrganizer } from "@/lib/api";
import { compactInr } from "@/lib/mock";

const statusTone = { active: "green", pending: "amber", suspended: "red" } as const;
const statusLabel = { active: "Active", pending: "Pending", suspended: "Suspended" } as const;
const num0 = (n: number) => new Intl.NumberFormat("en-IN").format(n);

export default function OrganizersPage() {
  const { data: rows = [], isLoading, isError, error } = usePlatformOrganizers();
  const showSkeleton = useDelayedLoading(isLoading);

  // Read-only directory — this page shows general organizer info. Approving or
  // rejecting *applications* lives on the dedicated Organizer Applications page.
  const cols: Column<PlatformOrganizer>[] = [
    {
      key: "name",
      header: "Organizer",
      render: (o) => (
        <div className="flex items-center gap-3">
          <Avatar name={o.name} src={o.logoUrl ?? undefined} />
          <div>
            <div className="flex items-center gap-1 font-medium text-text-primary">
              {o.name}
              {o.kycVerified && <BadgeCheck size={14} className="text-neon-blue" />}
            </div>
            <div className="flex items-center gap-1 text-xs text-text-muted"><MapPin size={11} /> {o.city ?? "—"}</div>
          </div>
        </div>
      ),
    },
    { key: "events", header: "Events", render: (o) => <span className="flex items-center gap-1 text-text-secondary"><CalendarDays size={12} className="text-text-muted" /> {num0(o.eventsCount)}</span> },
    { key: "gmv", header: "GMV", render: (o) => <span className="text-text-primary">{compactInr(o.gmv)}</span> },
    { key: "rating", header: "Rating", render: (o) => (o.rating ? <span className="flex items-center gap-1 text-text-secondary"><Star size={12} className="text-warning" /> {o.rating}</span> : <span className="text-text-muted">—</span>) },
    { key: "status", header: "Status", render: (o) => <Badge tone={statusTone[o.status]}>{statusLabel[o.status]}</Badge>, className: "text-right" },
  ];

  const combinedGmv = rows.reduce((s, r) => s + r.gmv, 0);

  return (
    <div>
      <PageHeader
        title="Organizers"
        icon={<Building2 size={20} />}
        subtitle="Directory of every organizer on Revelis. Review and approve new applications from Organizer Applications."
        action={
          <Link href="/organizer-applications" className="inline-flex items-center gap-1.5 rounded-full border border-bright-stroke bg-app-elevated px-4 py-2 text-sm font-medium text-text-secondary transition hover:text-text-primary">
            Organizer Applications
          </Link>
        }
      />

      {showSkeleton ? (
        <>
          <StatTilesSkeleton className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" />
          <TableSkeleton cols={5} rows={6} />
        </>
      ) : isError ? (
        <Card className="flex items-center gap-2 text-sm text-danger">
          <AlertCircle size={16} /> {friendlyMessage(error)}
        </Card>
      ) : isLoading ? null : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Total organizers" value={String(rows.length)} accent="pink" />
            <StatTile label="Active" value={String(rows.filter((r) => r.status === "active").length)} accent="green" />
            <StatTile label="Pending KYC" value={String(rows.filter((r) => !r.kycVerified).length)} accent="amber" />
            <StatTile label="Combined GMV" value={compactInr(combinedGmv)} accent="blue" />
          </div>
          <DataTable columns={cols} rows={rows} empty="No organizers yet." />
        </>
      )}
    </div>
  );
}
