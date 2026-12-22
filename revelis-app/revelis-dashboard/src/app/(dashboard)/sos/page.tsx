"use client";

import { useMemo, useState } from "react";
import { Siren, Heart, Shield, UserX, HelpCircle, Phone, Users, AlertCircle } from "lucide-react";
import { Card, PageHeader, Badge, StatTile, FeatureNote } from "@/components/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ListCardsSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useAuthStore } from "@/stores/auth.store";
import { useEvents } from "@/hooks/use-events";
import { useSosAlerts, useUpdateSosStatus } from "@/hooks/use-sos";
import type { BackendSosAlert } from "@/lib/api/sos.service";
import { friendlyMessage } from "@/lib/api";
import type { SOSStatus } from "@/lib/types";

const typeIcon: Record<string, typeof Siren> = {
  medical: Heart,
  security: Shield,
  harassment: UserX,
  lost: HelpCircle,
};
const typeColor: Record<string, string> = {
  medical: "text-danger",
  security: "text-warning",
  harassment: "text-neon-pink",
  lost: "text-neon-blue",
};
const iconFor = (type: string) => typeIcon[type] ?? Siren;
const colorFor = (type: string) => typeColor[type] ?? "text-neon-purple";

const statusTone: Record<SOSStatus, "red" | "amber" | "green" | "neutral"> = {
  active: "red",
  acknowledged: "amber",
  resolved: "green",
  cancelled: "neutral",
};
const statusLabel: Record<SOSStatus, string> = {
  active: "Active",
  acknowledged: "Acknowledged",
  resolved: "Resolved",
  cancelled: "Cancelled",
};
const severityTone: Record<string, "red" | "amber" | "blue" | "neutral"> = {
  critical: "red",
  high: "amber",
  medium: "blue",
  low: "neutral",
};

const fmtDateTime = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};

export default function SOSPage() {
  const slug = useAuthStore((s) => s.workspace?.slug ?? null);
  const [scope, setScope] = useState<string>("all");
  const { data: events } = useEvents();
  const { data, isLoading, isError, error } = useSosAlerts(scope === "all" ? undefined : scope);
  const showSkeleton = useDelayedLoading(isLoading);
  const statusM = useUpdateSosStatus();

  const alerts = useMemo(() => data ?? [], [data]);

  // SOS alerts are tenant-scoped; superadmin has no workspace.
  if (!slug) {
    return (
      <div>
        <PageHeader title="SOS Console" icon={<Siren size={20} />} subtitle="Dispatch and resolve in-app emergency alerts for your events." />
        <Card className="text-sm text-text-secondary">The SOS console is scoped to an organizer workspace. Sign in as an organizer to view it.</Card>
      </div>
    );
  }

  const active = alerts.filter((a) => a.status === "active");
  const acknowledged = alerts.filter((a) => a.status === "acknowledged");
  const resolved = alerts.filter((a) => a.status === "resolved");
  const responded = alerts.filter((a) => a.respondedInSec != null);
  const avgResponse = responded.length
    ? Math.round(responded.reduce((s, a) => s + (a.respondedInSec ?? 0), 0) / responded.length)
    : null;

  const advance = (a: BackendSosAlert) => {
    const next: SOSStatus | null = a.status === "active" ? "acknowledged" : a.status === "acknowledged" ? "resolved" : null;
    if (next) statusM.mutate({ id: a.id, status: next });
  };

  return (
    <div>
      <PageHeader
        title="SOS Console"
        icon={<Siren size={20} />}
        subtitle="Feature #12 — in-app emergency button. Dispatch, track and resolve safety alerts with trusted-contact and location context."
        action={
          <Select value={scope} onValueChange={setScope}>
            <SelectTrigger className="w-[220px] rounded-full bg-app-card">
              <SelectValue placeholder="All events" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All events</SelectItem>
              {(events ?? []).map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Active alerts" value={String(active.length)} accent={active.length ? "pink" : "green"} />
        <StatTile label="Avg response" value={avgResponse != null ? `${avgResponse}s` : "—"} accent="green" />
        <StatTile label="Acknowledged" value={String(acknowledged.length)} accent="amber" />
        <StatTile label="Resolved" value={String(resolved.length)} accent="blue" />
      </div>

      {active.length > 0 && (
        <div className="mb-4 rounded-2xl border border-danger/40 bg-danger/[0.07] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-danger">
            <span className="animate-pulse-ring h-2.5 w-2.5 rounded-full bg-danger" /> {active.length} active emergenc
            {active.length > 1 ? "ies" : "y"} — dispatch now
          </div>
        </div>
      )}

      {isError ? (
        <Card className="flex items-center gap-2 text-sm text-danger"><AlertCircle size={16} /> {friendlyMessage(error)}</Card>
      ) : showSkeleton ? (
        <ListCardsSkeleton count={4} />
      ) : isLoading ? null : (
        <div className="space-y-3">
          {alerts.map((a) => {
            const Icon = iconFor(a.type);
            return (
              <Card key={a.id} className={a.status === "active" ? "border-danger/40" : ""}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-app-elevated">
                      <Icon size={18} className={colorFor(a.type)} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-medium text-text-primary">{a.userName ?? "Unknown"}</span>
                        {a.userPhone && (
                          <span className="flex items-center gap-1 text-xs text-text-secondary">
                            <Phone size={11} className="text-success" /> {a.userPhone}
                          </span>
                        )}
                        <Badge tone={severityTone[a.severity] ?? "neutral"}>{a.severity}</Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
                        <span className="font-medium text-text-secondary">{a.eventTitle ?? "No event"}</span>
                        <span>· {fmtDateTime(a.raisedAt)}</span>
                        {a.zone && <span>· {a.zone}</span>}
                      </div>
                      {a.details && <p className="mt-1 text-xs text-text-secondary">{a.details}</p>}
                      {a.trustedContacts.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="flex items-center gap-1 text-text-muted">
                            <Users size={11} /> Near contacts
                          </span>
                          {a.trustedContacts.map((c) => (
                            <span
                              key={c.phone}
                              className="flex items-center gap-1 rounded-full border border-stroke bg-app-elevated px-2 py-0.5 text-text-secondary"
                            >
                              <Phone size={10} className="text-success" />
                              <span className="text-text-primary">{c.name}</span>
                              {c.relation && <span className="text-text-muted">· {c.relation}</span>}
                              <span className="text-text-muted">· {c.phone}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {a.respondedInSec != null && <span className="text-xs text-text-muted">responded in {a.respondedInSec}s</span>}
                    <Badge tone={statusTone[a.status]}>{statusLabel[a.status]}</Badge>
                    {(a.status === "active" || a.status === "acknowledged") && (
                      <button
                        onClick={() => advance(a)}
                        disabled={statusM.isPending}
                        className="shimmer rounded-lg px-3 py-1.5 text-xs font-semibold text-text-primary disabled:opacity-60"
                      >
                        {a.status === "active" ? "Acknowledge" : "Mark resolved"}
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
          {alerts.length === 0 && <Card className="text-center text-sm text-text-muted">No SOS alerts for this scope.</Card>}
        </div>
      )}

      <FeatureNote>
        SOS shares the reporter&apos;s location + trusted contacts with the response team. Acknowledge an alert to start the
        response clock, then mark it resolved once handled. Harassment alerts are flagged for women&apos;s-safety escalation.
      </FeatureNote>
    </div>
  );
}
