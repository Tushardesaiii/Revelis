"use client";

import Link from "next/link";
import { useState } from "react";
import {
  UserCog,
  BadgeCheck,
  ShieldQuestion,
  MapPin,
  Building2,
  Sparkles,
  CheckCircle2,
  Pencil,
  X,
  Globe,
  AtSign,
  Share2,
  Play,
  Mail,
  Phone,
  Siren,
  CalendarDays,
  Ticket,
  ImageOff,
  ArrowRight,
} from "lucide-react";
import { Card, PageHeader, Badge, StatTile, GradientButton } from "@/components/ui";
import { ProfileSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import { useAuth } from "@/components/auth-context";
import { useMyOrganizer, useUpdateOrganizer } from "@/hooks/use-organizer";
import { useEvents } from "@/hooks/use-events";
import { OrganizerProfileForm } from "@/components/organizer-profile-form";
import { resolveMediaUrl } from "@/lib/media";
import { friendlyMessage, type VerificationStatus, type BackendOrganizer, type BackendEvent } from "@/lib/api";

const verifyTone: Record<VerificationStatus, "green" | "amber" | "red"> = {
  verified: "green",
  pending: "amber",
  rejected: "red",
};

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
};

export default function ProfilePage() {
  const { user } = useAuth();
  const { data: profile, isLoading } = useMyOrganizer();
  const showSkeleton = useDelayedLoading(isLoading);
  const { data: events } = useEvents();
  const update = useUpdateOrganizer(profile?.slug, profile?.updatedAt);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  if (user?.role === "superadmin") {
    return (
      <div>
        <PageHeader title="Organizer Profile" icon={<UserCog size={20} />} subtitle="Profiles belong to organizer accounts." />
        <Card className="text-sm text-text-secondary">
          You&apos;re signed in as a platform admin — there&apos;s no organizer profile here. Manage organizers from the{" "}
          <Link href="/organizers" className="text-neon-pink hover:underline">Organizers</Link> page.
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div>
        <PageHeader title="Organizer Profile" icon={<UserCog size={20} />} />
        {showSkeleton && <ProfileSkeleton />}
      </div>
    );
  }

  if (!profile) {
    return (
      <div>
        <PageHeader title="Organizer Profile" icon={<UserCog size={20} />} subtitle="Set up your public organizer profile." />
        <Card className="py-12 text-center">
          <p className="text-sm text-text-secondary">You haven&apos;t set up your profile yet.</p>
          <Link href="/onboarding" className="shimmer mt-3 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-text-primary">
            <Sparkles size={15} /> Complete onboarding
          </Link>
        </Card>
      </div>
    );
  }

  // ---- Edit mode ----
  if (editing) {
    return (
      <div>
        <PageHeader title="Edit Profile" icon={<Pencil size={20} />} subtitle="Update how attendees see you across Revelis." />
        <div className="mb-4">
          <button onClick={() => setEditing(false)} className="inline-flex items-center gap-1.5 rounded-full border border-bright-stroke bg-app-elevated px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary">
            <X size={15} /> Cancel
          </button>
        </div>
        <Card>
          <OrganizerProfileForm
            key={profile.updatedAt}
            initial={profile}
            submitting={update.isPending}
            error={update.isError ? friendlyMessage(update.error) : ""}
            submitLabel="Save changes"
            onSubmit={(values) => {
              setSaved(false);
              update.mutate(values, { onSuccess: () => { setSaved(true); setEditing(false); } });
            }}
          />
        </Card>
      </div>
    );
  }

  // ---- View mode ----
  const myEvents = events ?? [];
  const stats = {
    total: myEvents.length,
    live: myEvents.filter((e) => e.status === "published").length,
    pending: myEvents.filter((e) => e.status === "draft").length,
    upcoming: myEvents.filter((e) => e.status === "published" && new Date(e.startDateTime) > new Date()).length,
  };

  return (
    <div>
      <PageHeader
        title="My Profile"
        icon={<UserCog size={20} />}
        subtitle="How attendees see you across Revelis."
        action={<GradientButton onClick={() => setEditing(true)}><Pencil size={15} /> Edit profile</GradientButton>}
      />

      {saved && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-success/30 bg-success/[0.07] px-3 py-2 text-xs text-success">
          <CheckCircle2 size={14} /> Profile updated.
        </div>
      )}

      {/* Hero */}
      <Card className="mb-5 overflow-hidden p-0">
        <div className="relative h-36 bg-app-elevated sm:h-44">
          {profile.coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resolveMediaUrl(profile.coverImage)} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full brand-gradient opacity-30" />
          )}
        </div>
        <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end">
          <div className="relative z-10 -mt-12 grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl border-4 border-app-card bg-app-elevated shadow-lg">
            {profile.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={resolveMediaUrl(profile.logo)} alt="" className="h-full w-full object-cover" />
            ) : (
              <Building2 size={30} className="text-text-muted" />
            )}
          </div>
          <div className="min-w-0 flex-1 sm:pb-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-xl font-semibold text-text-primary">{profile.displayName || profile.name}</h2>
              <Badge tone={verifyTone[profile.verificationStatus]}>
                {profile.verificationStatus === "verified" ? <BadgeCheck size={12} /> : <ShieldQuestion size={12} />} {profile.verificationStatus}
              </Badge>
            </div>
            {profile.displayName && profile.displayName !== profile.name && (
              <div className="text-xs text-text-muted">{profile.name}</div>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-text-muted">
              {(profile.city || profile.country) && (
                <span className="flex items-center gap-1"><MapPin size={12} /> {[profile.city, profile.state, profile.country].filter(Boolean).join(", ")}</span>
              )}
            </div>
            <SocialLinks profile={profile} />
          </div>
        </div>
      </Card>

      {/* Stats */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Total events" value={String(stats.total)} icon={<CalendarDays size={18} />} accent="pink" />
        <StatTile label="Live" value={String(stats.live)} accent="green" />
        <StatTile label="Pending review" value={String(stats.pending)} accent="amber" />
        <StatTile label="Upcoming" value={String(stats.upcoming)} icon={<Ticket size={18} />} accent="blue" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* About + My events */}
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-text-muted">About</h2>
            <p className="whitespace-pre-line text-sm text-text-secondary">{profile.description || profile.bio || "No description yet. Add one to tell attendees who you are."}</p>
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-text-muted">My events</h2>
              <Link href="/events" className="text-xs font-medium text-neon-pink hover:underline">View all</Link>
            </div>
            {myEvents.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm text-text-muted">No events yet.</p>
                <Link href="/events/onboarding" className="mt-3 inline-block"><GradientButton><Sparkles size={15} /> Onboard your first event</GradientButton></Link>
              </div>
            ) : (
              <div className="space-y-2">
                {myEvents.slice(0, 6).map((e) => <EventRow key={e.id} event={e} />)}
              </div>
            )}
          </Card>
        </div>

        {/* Support & safety */}
        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">Support & safety</h2>
            <ContactRow icon={<Mail size={14} />} label="Support email" value={profile.supportEmail} />
            <ContactRow icon={<Phone size={14} />} label="Support phone" value={profile.supportPhone} />
            <ContactRow icon={<Siren size={14} className="text-danger" />} label="Emergency helpline" value={profile.emergencyHelplineNumber} />
            <ContactRow icon={<Phone size={14} className="text-success" />} label="Emergency WhatsApp" value={profile.emergencyWhatsappNumber} />
          </Card>
        </div>
      </div>
    </div>
  );
}

function SocialLinks({ profile }: { profile: BackendOrganizer }) {
  const links: { url: string | null; icon: React.ReactNode; label: string }[] = [
    { url: profile.website, icon: <Globe size={15} />, label: "Website" },
    { url: profile.instagram, icon: <AtSign size={15} />, label: "Instagram" },
    { url: profile.facebook, icon: <Share2 size={15} />, label: "Facebook" },
    { url: profile.twitterX, icon: <span className="text-xs font-bold">X</span>, label: "X" },
    { url: profile.youtube, icon: <Play size={15} />, label: "YouTube" },
  ];
  const present = links.filter((l) => l.url);
  if (present.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {present.map((l) => (
        <a
          key={l.label}
          href={l.url!}
          target="_blank"
          rel="noreferrer"
          title={l.label}
          className="grid h-8 w-8 place-items-center rounded-lg border border-stroke bg-app-elevated text-text-secondary transition hover:border-neon-pink/40 hover:text-text-primary"
        >
          {l.icon}
        </a>
      ))}
    </div>
  );
}

function ContactRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | null }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-stroke py-2 last:border-0">
      <span className="flex items-center gap-2 text-xs text-text-muted">{icon} {label}</span>
      <span className="truncate text-sm text-text-primary">{value || <span className="text-text-muted">—</span>}</span>
    </div>
  );
}

function EventRow({ event: e }: { event: BackendEvent }) {
  const statusLabel = e.status === "draft" ? "pending" : e.status === "published" ? "live" : e.status;
  const tone = e.status === "published" ? "green" : e.status === "draft" ? "amber" : e.status === "cancelled" ? "red" : "blue";
  const img = e.thumbnailUrl ?? e.bannerUrl;
  return (
    <Link href={`/events/${e.slug}`} className="group flex items-center gap-3 rounded-xl border border-stroke bg-app-elevated p-2 transition hover:border-neon-pink/40">
      <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-app-card">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={resolveMediaUrl(img)} alt="" className="h-full w-full object-cover" />
        ) : (
          <ImageOff size={16} className="text-text-muted" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-text-primary group-hover:text-neon-pink">{e.title}</div>
        <div className="text-xs text-text-muted">{fmtDate(e.startDateTime)}{e.venueCity ? ` · ${e.venueCity}` : ""}</div>
      </div>
      <Badge tone={tone}>{statusLabel}</Badge>
      <ArrowRight size={15} className="text-text-muted transition group-hover:translate-x-0.5 group-hover:text-text-primary" />
    </Link>
  );
}
