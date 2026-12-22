"use client";

import { useEffect, useMemo, useState } from "react";
import { Accessibility, Check, MapPin, Plus, Trash2, Pencil, X, Ban, Loader2, AlertCircle } from "lucide-react";
import { Card, PageHeader, Badge, StatTile, Progress, FeatureNote, GradientButton } from "@/components/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatTilesSkeleton, ListCardsSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useEvents } from "@/hooks/use-events";
import { useAccessZones, useAccessRequests, useZoneMutations, useRequestMutations } from "@/hooks/use-accessibility";
import type { AccessZone, AccessRequest, AccessRequestStatus } from "@/lib/api/accessibility.service";
import { friendlyMessage } from "@/lib/api";
import { num } from "@/lib/mock";
import { useRole } from "@/components/auth-context";

const field = "w-full rounded-xl border border-stroke bg-app-elevated px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none";
const label = "mb-1.5 block text-xs font-medium text-text-secondary";

const statusTone: Record<AccessRequestStatus, "green" | "amber" | "neutral"> = { confirmed: "green", pending: "amber", cancelled: "neutral" };

export default function AccessibilityPage() {
  const { role } = useRole();
  const { data: events, isLoading: eventsLoading } = useEvents();
  const showSkeleton = useDelayedLoading(eventsLoading);
  const [eventId, setEventId] = useState<string>("");

  useEffect(() => {
    if (!eventId && events && events.length > 0) setEventId(events[0].id);
  }, [events, eventId]);

  // Accessibility is organizer-only — it is tenant-scoped and superadmins have
  // no tenant workspace. Show a clear message instead of a broken page.
  if (role !== "organizer") {
    return (
      <div>
        <PageHeader
          title="Wheelchair & Accessibility Booking"
          icon={<Accessibility size={20} />}
          subtitle="Reserve accessible seating, ramps and companion spots per event."
        />
        <Card className="flex items-center gap-2 text-sm text-text-muted">
          <AlertCircle size={16} className="shrink-0 text-amber-400" />
          This page is only available to organizers. Accessibility zones and requests are managed per tenant.
        </Card>
      </div>
    );
  }

  const { data: zones } = useAccessZones(eventId || undefined);
  const { data: requests } = useAccessRequests(eventId || undefined);
  const zoneM = useZoneMutations(eventId);
  const reqM = useRequestMutations(eventId);

  const [zoneModal, setZoneModal] = useState<{ open: boolean; zone?: AccessZone }>({ open: false });
  const [reqModalOpen, setReqModalOpen] = useState(false);

  const spotsUsed = (zones ?? []).reduce((s, z) => s + z.used, 0);
  const spotsTotal = (zones ?? []).reduce((s, z) => s + z.total, 0);
  const confirmed = (requests ?? []).filter((r) => r.status === "confirmed").length;
  const pending = (requests ?? []).filter((r) => r.status === "pending").length;

  return (
    <div>
      <PageHeader
        title="Wheelchair & Accessibility Booking"
        icon={<Accessibility size={20} />}
        subtitle="Reserve accessible seating, ramps and companion spots per event. Manage allocation and gate routing."
        action={
          <Select value={eventId} onValueChange={setEventId}>
            <SelectTrigger className="w-[220px] rounded-full bg-app-card"><SelectValue placeholder="Select event" /></SelectTrigger>
            <SelectContent>
              {(events ?? []).map((e) => <SelectItem key={e.id} value={e.id}>{e.title}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />

      {showSkeleton ? (
        <>
          <StatTilesSkeleton className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" />
          <ListCardsSkeleton count={3} />
        </>
      ) : eventsLoading ? null : (events ?? []).length === 0 ? (
        <Card className="py-12 text-center text-sm text-text-secondary">Create an event first to manage accessibility.</Card>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Accessible spots" value={`${num(spotsUsed)} / ${num(spotsTotal)}`} accent="pink" />
            <StatTile label="Requests" value={String((requests ?? []).length)} accent="purple" />
            <StatTile label="Confirmed" value={String(confirmed)} accent="green" />
            <StatTile label="Pending" value={String(pending)} accent="amber" />
          </div>

          {/* Inventory */}
          <Card className="mb-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-text-muted">Accessible inventory</h2>
              <GradientButton className="px-3 py-1.5 text-xs" onClick={() => setZoneModal({ open: true })}><Plus size={14} /> Add zone</GradientButton>
            </div>
            {(zones ?? []).length === 0 ? (
              <p className="py-4 text-sm text-text-muted">No accessible zones configured yet.</p>
            ) : (
              <div className="space-y-4">
                {(zones ?? []).map((z) => {
                  const pct = z.total ? Math.min(100, Math.round((z.used / z.total) * 100)) : 0;
                  return (
                    <div key={z.id}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 text-text-secondary">
                          {z.name}
                          {z.gate && <Badge tone="blue"><MapPin size={10} /> {z.gate}</Badge>}
                        </span>
                        <span className="flex items-center gap-2 text-text-muted">
                          {z.used}/{z.total}
                          <button onClick={() => setZoneModal({ open: true, zone: z })} className="text-text-muted hover:text-text-primary" title="Edit"><Pencil size={13} /></button>
                          <button onClick={() => zoneM.remove.mutate(z.id)} className="text-text-muted hover:text-danger" title="Delete"><Trash2 size={13} /></button>
                        </span>
                      </div>
                      <Progress value={pct} tone={pct >= 90 ? "red" : "blue"} />
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Requests */}
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-text-muted">Requests</h2>
            <GradientButton className="px-3 py-1.5 text-xs" onClick={() => setReqModalOpen(true)}><Plus size={14} /> Add request</GradientButton>
          </div>
          <div className="space-y-3">
            {(requests ?? []).length === 0 ? (
              <Card className="py-8 text-center text-sm text-text-muted">No accessibility requests for this event yet.</Card>
            ) : (
              (requests ?? []).map((r) => (
                <Card key={r.id}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-app-elevated text-neon-blue"><Accessibility size={18} /></span>
                      <div>
                        <div className="font-medium text-text-primary">{r.attendeeName}</div>
                        <div className="text-xs text-text-muted">{r.need}{r.contact ? ` · ${r.contact}` : ""}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {r.gate && <Badge tone="blue"><MapPin size={11} /> {r.gate}</Badge>}
                      <Badge tone={statusTone[r.status]}>{r.status}</Badge>
                      {r.status !== "confirmed" && (
                        <button onClick={() => reqM.update.mutate({ id: r.id, body: { status: "confirmed" } })} className="shimmer rounded-lg px-3 py-1.5 text-xs font-semibold text-text-primary"><Check size={13} className="inline" /> Confirm</button>
                      )}
                      {r.status !== "cancelled" && (
                        <button onClick={() => reqM.update.mutate({ id: r.id, body: { status: "cancelled" } })} className="rounded-lg border border-stroke px-2.5 py-1.5 text-xs text-text-secondary hover:text-danger" title="Cancel"><Ban size={13} /></button>
                      )}
                      <button onClick={() => reqM.remove.mutate(r.id)} className="rounded-lg border border-stroke px-2.5 py-1.5 text-xs text-text-secondary hover:text-danger" title="Delete"><Trash2 size={13} /></button>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>

          <FeatureNote>Configure accessible spots per event and confirm requests here. Spots link to the nearest step-free gate.</FeatureNote>
        </>
      )}

      {zoneModal.open && (
        <ZoneModal
          zone={zoneModal.zone}
          busy={zoneM.create.isPending || zoneM.update.isPending}
          error={zoneM.create.isError ? friendlyMessage(zoneM.create.error) : zoneM.update.isError ? friendlyMessage(zoneM.update.error) : ""}
          onClose={() => setZoneModal({ open: false })}
          onSubmit={(vals) => {
            if (zoneModal.zone) {
              zoneM.update.mutate({ id: zoneModal.zone.id, body: vals }, { onSuccess: () => setZoneModal({ open: false }) });
            } else {
              zoneM.create.mutate(vals, { onSuccess: () => setZoneModal({ open: false }) });
            }
          }}
        />
      )}

      {reqModalOpen && (
        <RequestModal
          busy={reqM.create.isPending}
          error={reqM.create.isError ? friendlyMessage(reqM.create.error) : ""}
          onClose={() => setReqModalOpen(false)}
          onSubmit={(vals) => reqM.create.mutate(vals, { onSuccess: () => setReqModalOpen(false) })}
        />
      )}
    </div>
  );
}

function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-text-primary">{title}</h2>
            <button onClick={onClose} aria-label="Close" className="text-text-muted hover:text-text-primary"><X size={18} /></button>
          </div>
          {children}
        </Card>
      </div>
    </div>
  );
}

function ZoneModal({
  zone,
  busy,
  error,
  onClose,
  onSubmit,
}: {
  zone?: AccessZone;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (v: { name: string; gate: string | null; total: number; used: number }) => void;
}) {
  const [name, setName] = useState(zone?.name ?? "");
  const [gate, setGate] = useState(zone?.gate ?? "");
  const [total, setTotal] = useState(String(zone?.total ?? 0));
  const [used, setUsed] = useState(String(zone?.used ?? 0));
  const [err, setErr] = useState("");

  const submit = () => {
    if (!name.trim()) return setErr("Name is required.");
    onSubmit({ name: name.trim(), gate: gate.trim() || null, total: Number(total) || 0, used: Number(used) || 0 });
  };

  return (
    <ModalShell title={zone ? "Edit zone" : "Add accessible zone"} onClose={onClose}>
      <div className="space-y-3">
        <div><label className={label}>Name</label><input className={field} value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} placeholder="e.g., Wheelchair spots (Gate 1)" /></div>
        <div><label className={label}>Gate / area</label><input className={field} value={gate} onChange={(e) => setGate(e.target.value)} placeholder="Gate 1" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={label}>Total spots</label><input type="number" min={0} className={field} value={total} onChange={(e) => setTotal(e.target.value)} /></div>
          <div><label className={label}>Used</label><input type="number" min={0} className={field} value={used} onChange={(e) => setUsed(e.target.value)} /></div>
        </div>
        {(err || error) && <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger"><AlertCircle size={14} /> {err || error}</div>}
        <div className="flex justify-end gap-3 pt-1">
          <GradientButton outline onClick={onClose}>Cancel</GradientButton>
          <GradientButton onClick={submit} disabled={busy}>{busy ? <><Loader2 size={15} className="animate-spin" /> Saving…</> : <><Check size={15} /> Save</>}</GradientButton>
        </div>
      </div>
    </ModalShell>
  );
}

function RequestModal({
  busy,
  error,
  onClose,
  onSubmit,
}: {
  busy: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (v: { attendeeName: string; need: string; gate: string | null; contact: string | null }) => void;
}) {
  const [attendeeName, setName] = useState("");
  const [need, setNeed] = useState("");
  const [gate, setGate] = useState("");
  const [contact, setContact] = useState("");
  const [err, setErr] = useState("");

  const submit = () => {
    if (!attendeeName.trim()) return setErr("Attendee name is required.");
    if (!need.trim()) return setErr("Describe the accessibility need.");
    onSubmit({ attendeeName: attendeeName.trim(), need: need.trim(), gate: gate.trim() || null, contact: contact.trim() || null });
  };

  return (
    <ModalShell title="Add accessibility request" onClose={onClose}>
      <div className="space-y-3">
        <div><label className={label}>Attendee name</label><input className={field} value={attendeeName} onChange={(e) => { setName(e.target.value); setErr(""); }} placeholder="Full name" /></div>
        <div><label className={label}>Need</label><input className={field} value={need} onChange={(e) => { setNeed(e.target.value); setErr(""); }} placeholder="e.g., Wheelchair + companion seat" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={label}>Gate (optional)</label><input className={field} value={gate} onChange={(e) => setGate(e.target.value)} placeholder="Gate 1" /></div>
          <div><label className={label}>Contact (optional)</label><input className={field} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Phone / email" /></div>
        </div>
        {(err || error) && <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger"><AlertCircle size={14} /> {err || error}</div>}
        <div className="flex justify-end gap-3 pt-1">
          <GradientButton outline onClick={onClose}>Cancel</GradientButton>
          <GradientButton onClick={submit} disabled={busy}>{busy ? <><Loader2 size={15} className="animate-spin" /> Adding…</> : <><Plus size={15} /> Add request</>}</GradientButton>
        </div>
      </div>
    </ModalShell>
  );
}
