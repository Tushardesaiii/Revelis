"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Pencil, AlertCircle } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { EventForm, type EventFormValues, type EventFormDate, type EventFormTier } from "@/components/event-form";
import { useEvent, useEventTickets, useUpdateEvent } from "@/hooks/use-events";
import { EventDetailSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { friendlyMessage, type BackendEvent, type BackendTicketType } from "@/lib/api";

// Format a UTC ISO datetime as its IST wall-clock date (yyyy-mm-dd) and time (HH:mm),
// so the edit form shows the exact date/time the organizer originally entered.
function istDateParts(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  let hour = get("hour");
  if (hour === "24") hour = "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${hour}:${get("minute")}` };
}

function buildInitial(event: BackendEvent, tickets: BackendTicketType[] | undefined): Partial<EventFormValues> {
  const lat = event.venue?.latitude ?? null;
  const lng = event.venue?.longitude ?? null;
  const mapsLink = event.venue?.mapsUrl ?? (lat != null && lng != null ? `${lat}, ${lng}` : "");

  const dates: EventFormDate[] = (event.dates ?? []).map((d) => {
    const start = istDateParts(d.startDateTime);
    const end = istDateParts(d.endDateTime);
    return { date: start.date, startTime: start.time, endTime: end.time };
  });

  const tiers: EventFormTier[] = (tickets ?? []).map((t) => ({
    id: t.id,
    slug: t.slug,
    name: t.name,
    entry: t.entryCount && t.entryCount > 0 ? t.entryCount : 1,
    price: Number(t.price ?? 0),
    quantity: t.totalQuantity ?? 0,
    isRefundable: t.isRefundable ?? false,
  }));

  return {
    title: event.title,
    tagline: event.shortDescription ?? "",
    category: event.category?.name ?? "",
    city: event.venue?.city ?? "Ahmedabad",
    desc: event.description ?? "",
    venue: event.venue?.name ?? "",
    address: event.venue?.addressLine1 ?? "",
    mapsLink,
    capacity: event.maxCapacity != null ? String(event.maxCapacity) : event.venue?.capacity != null ? String(event.venue.capacity) : "",
    dates: dates.length ? dates : undefined,
    tiers: tiers.length ? tiers : undefined,
    bannerImg: event.bannerUrl ? [event.bannerUrl] : [],
    thumbImg: event.thumbnailUrl ? [event.thumbnailUrl] : [],
    lineup: (event.artists ?? []).map((a) => ({ id: a.id, stageName: a.stageName, photoUrl: a.photoUrl })),
    terms: event.termsAndConditions ?? "",
    cancellation: event.cancellationPolicy ?? "",
    faq: event.faq ?? [],
  };
}

export default function EditEventPage() {
  const { id: slug } = useParams<{ id: string }>();
  const router = useRouter();

  const { data: event, isLoading, isError, error } = useEvent(slug);
  const { data: tickets, isLoading: ticketsLoading } = useEventTickets(event?.id);
  const update = useUpdateEvent();
  const [saveError, setSaveError] = useState("");

  const loading = isLoading || (!!event && ticketsLoading);
  const showSkeleton = useDelayedLoading(loading);

  // Seed the form once, from a stable snapshot taken when the data first arrives.
  const initial = useMemo(
    () => (event ? buildInitial(event, tickets) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [event?.id, tickets],
  );

  if (loading) {
    return showSkeleton ? <EventDetailSkeleton /> : null;
  }

  if (isError || !event) {
    return (
      <div>
        <PageHeader title="Event not found" subtitle="This event doesn't exist or you don't have access." />
        {isError && <p className="mb-3 flex items-center gap-2 text-sm text-danger"><AlertCircle size={15} /> {friendlyMessage(error)}</p>}
        <Link href="/events" className="text-sm font-medium text-neon-pink hover:underline">← Back to all events</Link>
      </div>
    );
  }

  const handleSubmit = (v: EventFormValues) => {
    setSaveError("");
    update.mutate(
      {
        slug: event.slug,
        lastKnownUpdatedAt: event.updatedAt,
        title: v.title.trim(),
        shortDescription: v.tagline.trim() || undefined,
        description: v.desc.trim() || undefined,
        categoryName: v.category,
        city: v.city,
        venueName: v.venue.trim() || undefined,
        address: v.address.trim() || undefined,
        latitude: v.latitude,
        longitude: v.longitude,
        mapsUrl: v.mapsUrl,
        capacity: v.capacity ? Number(v.capacity) : undefined,
        dates: v.dates,
        tiers: v.tiers,
        existingTicketTypes: tickets ?? [],
        termsAndConditions: v.terms.trim() || undefined,
        cancellationPolicy: v.cancellation.trim() || undefined,
        faq: v.faq.length ? v.faq : undefined,
        bannerImage: v.bannerImg[0] ?? null,
        thumbnailImage: v.thumbImg[0] ?? null,
        artistIds: v.lineup.map((a) => a.id),
      },
      {
        onSuccess: () => router.push(`/events/${event.slug}`),
        onError: (err) => setSaveError(friendlyMessage(err)),
      },
    );
  };

  return (
    <div className="flex h-full flex-col">
      <Link href={`/events/${event.slug}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary">
        <ArrowLeft size={15} /> Back to event
      </Link>
      <PageHeader
        title="Edit Event"
        icon={<Pencil size={20} />}
        subtitle="Update any part of this event. Changes apply immediately across the app — this works for live (published) events too."
      />

      <EventForm mode="edit" initial={initial} submitting={update.isPending} submitError={saveError} onSubmit={handleSubmit} />
    </div>
  );
}
