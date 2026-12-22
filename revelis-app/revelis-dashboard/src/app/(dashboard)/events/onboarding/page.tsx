"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Send,
  Clock,
  CircleCheck,
  Rocket,
  CalendarDays,
} from "lucide-react";
import { Card, PageHeader, Badge, GradientButton } from "@/components/ui";
import { EventForm, type EventFormValues } from "@/components/event-form";
import { useCreateEvent } from "@/hooks/use-events";
import { friendlyMessage } from "@/lib/api";

export default function EventOnboardingPage() {
  const router = useRouter();
  const createEvent = useCreateEvent();
  const [error, setError] = useState("");
  const [createdSlug, setCreatedSlug] = useState<string | null>(null);
  const [createdTitle, setCreatedTitle] = useState("");

  const handleSubmit = (v: EventFormValues) => {
    setError("");
    createEvent.mutate(
      {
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
        termsAndConditions: v.terms.trim() || undefined,
        cancellationPolicy: v.cancellation.trim() || undefined,
        faq: v.faq.length ? v.faq : undefined,
        bannerImage: v.bannerImg[0] ?? null,
        thumbnailImage: v.thumbImg[0] ?? v.bannerImg[0] ?? null,
        artistIds: v.lineup.map((a) => a.id),
        status: "draft",
      },
      {
        onSuccess: (event) => {
          setCreatedTitle(v.title.trim());
          setCreatedSlug(event.slug);
        },
        onError: (err) => setError(friendlyMessage(err)),
      },
    );
  };

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Event Onboarding"
        icon={<Sparkles size={20} />}
        subtitle="New events don't go live automatically. Complete onboarding and send a request — the Revelis team reviews and approves it, then your event goes live."
      />

      <EventForm mode="create" submitting={createEvent.isPending} submitError={error} onSubmit={handleSubmit} />

      {createdSlug && <SubmittedModal title={createdTitle} eventHref={`/events/${createdSlug}`} router={router} />}
    </div>
  );
}

function SubmittedModal({ title, eventHref, router }: { title: string; eventHref: string; router: ReturnType<typeof useRouter> }) {
  const timeline = [
    { label: "Request submitted", icon: Send, done: true },
    { label: "Under review by Revelis team", icon: Clock, done: false, current: true },
    { label: "Approved", icon: CircleCheck, done: false },
    { label: "Event goes live", icon: Rocket, done: false },
  ];
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <Card className="w-full max-w-md text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-success/30 bg-success/10 text-success">
          <CircleCheck size={26} />
        </div>
        <h2 className="mt-4 text-xl font-semibold text-text-primary">Request submitted 🎉</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-text-secondary">
          <span className="font-medium text-text-primary">{title}</span> has been created and sent for review. Once approved, it goes live and starts selling.
        </p>
        <div className="mx-auto mt-6 max-w-sm space-y-3 text-left">
          {timeline.map((t) => (
            <div key={t.label} className="flex items-center gap-3">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${t.done ? "border border-success/40 bg-success/10 text-success" : t.current ? "holo text-text-primary" : "border border-stroke bg-app-elevated text-text-muted"}`}>
                <t.icon size={15} />
              </span>
              <span className={`text-sm ${t.current ? "font-medium text-text-primary" : "text-text-secondary"}`}>{t.label}</span>
              {t.current && <Badge tone="amber">Pending</Badge>}
            </div>
          ))}
        </div>
        <div className="mt-6 flex justify-center gap-3">
          <button onClick={() => router.push(eventHref)} className="shimmer inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-text-primary">
            <CalendarDays size={15} /> Go to event
          </button>
          <Link href="/events"><GradientButton outline>All events</GradientButton></Link>
        </div>
      </Card>
    </div>
  );
}
