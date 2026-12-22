"use client";

import { useState } from "react";
import { resolveMediaUrl } from "@/lib/media";
import {
  Mic2,
  Plus,
  BadgeCheck,
  Star,
  AlertCircle,
  Pencil,
  Trash2,
  ImagePlus,
  X,
  Loader2,
  Check,
  Clock,
  ShieldCheck,
  Ban,
} from "lucide-react";
import {
  PageHeader,
  Badge,
  DataTable,
  StatTile,
  Card,
  Avatar,
  ShimmerButton,
  type Column,
} from "@/components/ui";
import { StatTilesSkeleton, TableSkeleton } from "@/components/skeletons";
import { useDelayedLoading } from "@/hooks/use-delayed-loading";
import {
  usePlatformArtists,
  useCreateArtist,
  useUpdateArtist,
  useDeleteArtist,
  useSetArtistVerification,
} from "@/hooks/use-artists";
import { fileToDataUri, friendlyMessage, type Artist, type ArtistInput, type VerificationStatus } from "@/lib/api";

const num0 = (n: number) => new Intl.NumberFormat("en-IN").format(n);

const field =
  "w-full rounded-xl border border-stroke bg-app-elevated px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none disabled:opacity-60";
const label = "mb-1.5 block text-xs font-medium text-text-secondary";

function VerificationBadge({ status }: { status: VerificationStatus }) {
  if (status === "verified")
    return (
      <Badge tone="green">
        <BadgeCheck size={12} /> Verified
      </Badge>
    );
  if (status === "rejected")
    return (
      <Badge tone="red">
        <Ban size={12} /> Rejected
      </Badge>
    );
  return (
    <Badge tone="amber">
      <Clock size={12} /> Pending review
    </Badge>
  );
}

type StatusFilter = "all" | VerificationStatus;

export default function ArtistsPage() {
  const { data: rows = [], isLoading, isError, error } = usePlatformArtists();
  const deleteArtist = useDeleteArtist();
  const setVerification = useSetArtistVerification();
  const showSkeleton = useDelayedLoading(isLoading);

  const [editing, setEditing] = useState<Artist | null>(null);
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const remove = (a: Artist) => {
    if (!window.confirm(`Delete artist "${a.stageName}"? This cannot be undone.`)) return;
    deleteArtist.mutate(a.id);
  };

  const decide = (a: Artist, status: VerificationStatus) => {
    if (status === "rejected" && !window.confirm(`Reject "${a.stageName}"? Event managers won't be able to use it.`))
      return;
    setBusyId(a.id);
    setVerification.mutate({ id: a.id, status }, { onSettled: () => setBusyId(null) });
  };

  const pendingCount = rows.filter((r) => r.verificationStatus === "pending").length;
  const visibleRows = filter === "all" ? rows : rows.filter((r) => r.verificationStatus === filter);

  const cols: Column<Artist>[] = [
    {
      key: "artist",
      header: "Artist",
      render: (a) => (
        <div className="flex items-center gap-3">
          <Avatar name={a.stageName} src={a.photoUrl ?? undefined} />
          <div>
            <div className="flex items-center gap-1 font-medium text-text-primary">
              {a.stageName}
              {a.verified && <BadgeCheck size={14} className="text-neon-blue" />}
            </div>
            <div className="text-xs text-text-muted">{a.city ?? "—"}</div>
          </div>
        </div>
      ),
    },
    {
      key: "genres",
      header: "Genres",
      render: (a) =>
        a.genres.length ? (
          <div className="flex flex-wrap gap-1">
            {a.genres.slice(0, 3).map((g) => (
              <Badge key={g} tone="purple">
                {g}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-text-muted">—</span>
        ),
    },
    { key: "events", header: "Events", render: (a) => num0(a.eventCount) },
    { key: "followers", header: "Followers", render: (a) => num0(a.followerCount) },
    {
      key: "status",
      header: "Status",
      render: (a) => (
        <div className="flex flex-wrap gap-1">
          <VerificationBadge status={a.verificationStatus} />
          {a.featured && <Badge tone="purple">Featured</Badge>}
          <Badge tone={a.source === "platform" ? "blue" : "neutral"}>
            {a.source === "platform" ? "Platform" : "Organizer"}
          </Badge>
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      render: (a) => {
        const busy = busyId === a.id;
        return (
          <div className="flex flex-wrap justify-end gap-2">
            {a.verificationStatus !== "verified" && (
              <button
                onClick={() => decide(a, "verified")}
                disabled={busy}
                className="rounded-lg border border-success/40 px-2 py-1 text-xs text-success hover:bg-success/10 disabled:opacity-50"
              >
                {busy ? <Loader2 size={13} className="inline animate-spin" /> : <ShieldCheck size={13} className="inline" />} Approve
              </button>
            )}
            {a.verificationStatus === "pending" && (
              <button
                onClick={() => decide(a, "rejected")}
                disabled={busy}
                className="rounded-lg border border-danger/40 px-2 py-1 text-xs text-danger hover:bg-danger/10 disabled:opacity-50"
              >
                <Ban size={13} className="inline" /> Reject
              </button>
            )}
            <button
              onClick={() => setEditing(a)}
              className="rounded-lg border border-stroke px-2 py-1 text-xs text-text-secondary hover:border-bright-stroke hover:text-text-primary"
            >
              <Pencil size={13} className="inline" /> Edit
            </button>
            <button
              onClick={() => remove(a)}
              disabled={deleteArtist.isPending}
              className="rounded-lg border border-danger/40 px-2 py-1 text-xs text-danger hover:bg-danger/10 disabled:opacity-50"
            >
              <Trash2 size={13} className="inline" /> Delete
            </button>
          </div>
        );
      },
      className: "text-right",
    },
  ];

  return (
    <div>
      <PageHeader
        title="Artists"
        icon={<Mic2 size={20} />}
        subtitle="Platform-wide artist directory"
        action={
          <ShimmerButton onClick={() => setCreating(true)}>
            <Plus size={15} /> New Artist
          </ShimmerButton>
        }
      />

      {showSkeleton ? (
        <>
          <StatTilesSkeleton className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3" count={3} />
          <TableSkeleton cols={6} rows={6} />
        </>
      ) : isError ? (
        <Card className="flex items-center gap-2 text-sm text-danger">
          <AlertCircle size={16} /> {friendlyMessage(error)}
        </Card>
      ) : isLoading ? null : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Total artists" value={String(rows.length)} accent="pink" icon={<Mic2 size={15} />} />
            <StatTile
              label="Pending review"
              value={String(pendingCount)}
              accent="amber"
              icon={<Clock size={15} />}
            />
            <StatTile
              label="Verified"
              value={String(rows.filter((r) => r.verificationStatus === "verified").length)}
              accent="green"
              icon={<BadgeCheck size={15} />}
            />
            <StatTile
              label="Featured"
              value={String(rows.filter((r) => r.featured).length)}
              accent="purple"
              icon={<Star size={15} />}
            />
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            {(
              [
                { key: "all", label: `All (${rows.length})` },
                { key: "pending", label: `Pending (${pendingCount})` },
                { key: "verified", label: "Verified" },
                { key: "rejected", label: "Rejected" },
              ] as { key: StatusFilter; label: string }[]
            ).map((t) => (
              <button
                key={t.key}
                onClick={() => setFilter(t.key)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  filter === t.key
                    ? "border-neon-pink/50 bg-neon-pink/10 text-neon-pink"
                    : "border-stroke text-text-secondary hover:border-bright-stroke hover:text-text-primary"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <DataTable columns={cols} rows={visibleRows} empty="No artists in this view." />
        </>
      )}

      {(creating || editing) && (
        <ArtistModal artist={editing} onClose={() => { setCreating(false); setEditing(null); }} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Create / edit modal
// ---------------------------------------------------------------------------

interface FormState {
  stageName: string;
  realName: string;
  shortBio: string;
  bio: string;
  city: string;
  state: string;
  country: string;
  genres: string;
  languages: string;
  instagramUrl: string;
  youtubeUrl: string;
  spotifyUrl: string;
  websiteUrl: string;
  bookingEmail: string;
  managementContact: string;
  verified: boolean;
  featured: boolean;
}

const s = (v: string | null | undefined) => v ?? "";

function toForm(a: Artist | null): FormState {
  return {
    stageName: s(a?.stageName),
    realName: s(a?.realName),
    shortBio: s(a?.shortBio),
    bio: s(a?.bio),
    city: s(a?.city),
    state: s(a?.state),
    country: s(a?.country),
    genres: (a?.genres ?? []).join(", "),
    languages: (a?.languages ?? []).join(", "),
    instagramUrl: s(a?.instagramUrl),
    youtubeUrl: s(a?.youtubeUrl),
    spotifyUrl: s(a?.spotifyUrl),
    websiteUrl: s(a?.websiteUrl),
    bookingEmail: s(a?.bookingEmail),
    managementContact: s(a?.managementContact),
    // New artists created by the superadmin are trusted → default to verified so
    // they're usable immediately; uncheck to leave one in the pending queue.
    verified: a ? a.verified : true,
    featured: a?.featured ?? false,
  };
}

const splitList = (v: string) =>
  v
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

function ArtistModal({ artist, onClose }: { artist: Artist | null; onClose: () => void }) {
  const isEdit = !!artist;
  const create = useCreateArtist();
  const update = useUpdateArtist();
  const busy = create.isPending || update.isPending;

  const [form, setForm] = useState<FormState>(() => toForm(artist));
  const [photo, setPhoto] = useState<string | null>(artist?.photoUrl ?? null);
  const [cover, setCover] = useState<string | null>(artist?.coverUrl ?? null);
  // Track whether the image was freshly picked (data URI) vs the existing URL.
  const [photoChanged, setPhotoChanged] = useState(false);
  const [coverChanged, setCoverChanged] = useState(false);
  const [err, setErr] = useState("");

  const set = (k: keyof FormState, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  const pick = async (file: File | undefined, setter: (v: string) => void, changed: (v: boolean) => void) => {
    if (!file) return;
    setter(await fileToDataUri(file));
    changed(true);
  };

  const trimmedOrNull = (v: string) => (v.trim() ? v.trim() : null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.stageName.trim().length < 2) {
      setErr("Stage name is required.");
      return;
    }
    setErr("");
    const payload: ArtistInput = {
      stageName: form.stageName.trim(),
      realName: trimmedOrNull(form.realName),
      shortBio: trimmedOrNull(form.shortBio),
      bio: trimmedOrNull(form.bio),
      city: trimmedOrNull(form.city),
      state: trimmedOrNull(form.state),
      country: trimmedOrNull(form.country),
      genres: splitList(form.genres),
      languages: splitList(form.languages),
      instagramUrl: trimmedOrNull(form.instagramUrl),
      youtubeUrl: trimmedOrNull(form.youtubeUrl),
      spotifyUrl: trimmedOrNull(form.spotifyUrl),
      websiteUrl: trimmedOrNull(form.websiteUrl),
      bookingEmail: trimmedOrNull(form.bookingEmail),
      managementContact: trimmedOrNull(form.managementContact),
      verified: form.verified,
      featured: form.featured,
      ...(photoChanged && photo ? { imageBase64: photo } : {}),
      ...(coverChanged && cover ? { coverBase64: cover } : {}),
    };

    const onDone = { onSuccess: () => onClose(), onError: (e2: Error) => setErr(friendlyMessage(e2)) };
    if (isEdit && artist) update.mutate({ id: artist.id, input: payload }, onDone);
    else create.mutate(payload, onDone);
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto"
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
      >
      <Card>
        <div className="mb-4 flex items-start justify-between">
          <h2 className="text-lg font-semibold text-text-primary">{isEdit ? "Edit artist" : "New artist"}</h2>
          <button onClick={onClose} className="text-text-muted hover:text-text-primary" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-5">
          {/* Images */}
          <div className="flex flex-wrap gap-4">
            <ImagePicker label="Profile photo" value={photo} onPick={(f) => pick(f, setPhoto, setPhotoChanged)} onClear={() => { setPhoto(null); setPhotoChanged(true); }} />
            <ImagePicker label="Cover (optional)" value={cover} wide onPick={(f) => pick(f, setCover, setCoverChanged)} onClear={() => { setCover(null); setCoverChanged(true); }} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label}>Stage name *</label>
              <input className={field} value={form.stageName} onChange={(e) => set("stageName", e.target.value)} placeholder="DJ Nucleya" disabled={busy} />
            </div>
            <div>
              <label className={label}>Real name</label>
              <input className={field} value={form.realName} onChange={(e) => set("realName", e.target.value)} placeholder="Udyan Sagar" disabled={busy} />
            </div>
          </div>

          <div>
            <label className={label}>Short bio</label>
            <input className={field} value={form.shortBio} onChange={(e) => set("shortBio", e.target.value)} placeholder="One-line tagline" disabled={busy} />
          </div>
          <div>
            <label className={label}>Bio</label>
            <textarea className={`${field} h-24 resize-none`} value={form.bio} onChange={(e) => set("bio", e.target.value)} placeholder="Full biography…" disabled={busy} />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div><label className={label}>City</label><input className={field} value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="Mumbai" disabled={busy} /></div>
            <div><label className={label}>State</label><input className={field} value={form.state} onChange={(e) => set("state", e.target.value)} placeholder="Maharashtra" disabled={busy} /></div>
            <div><label className={label}>Country</label><input className={field} value={form.country} onChange={(e) => set("country", e.target.value)} placeholder="India" disabled={busy} /></div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className={label}>Genres (comma-separated)</label><input className={field} value={form.genres} onChange={(e) => set("genres", e.target.value)} placeholder="EDM, Bass, Bollywood" disabled={busy} /></div>
            <div><label className={label}>Languages (comma-separated)</label><input className={field} value={form.languages} onChange={(e) => set("languages", e.target.value)} placeholder="Hindi, English" disabled={busy} /></div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className={label}>Instagram URL</label><input className={field} value={form.instagramUrl} onChange={(e) => set("instagramUrl", e.target.value)} placeholder="https://instagram.com/…" disabled={busy} /></div>
            <div><label className={label}>YouTube URL</label><input className={field} value={form.youtubeUrl} onChange={(e) => set("youtubeUrl", e.target.value)} placeholder="https://youtube.com/@…" disabled={busy} /></div>
            <div><label className={label}>Spotify URL</label><input className={field} value={form.spotifyUrl} onChange={(e) => set("spotifyUrl", e.target.value)} placeholder="https://open.spotify.com/…" disabled={busy} /></div>
            <div><label className={label}>Website URL</label><input className={field} value={form.websiteUrl} onChange={(e) => set("websiteUrl", e.target.value)} placeholder="https://…" disabled={busy} /></div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className={label}>Booking email</label><input type="email" className={field} value={form.bookingEmail} onChange={(e) => set("bookingEmail", e.target.value)} placeholder="bookings@…" disabled={busy} /></div>
            <div><label className={label}>Management contact</label><input className={field} value={form.managementContact} onChange={(e) => set("managementContact", e.target.value)} placeholder="Agency / phone" disabled={busy} /></div>
          </div>

          <div className="flex flex-wrap gap-6">
            <Toggle checked={form.verified} onChange={(v) => set("verified", v)} label="Verified" disabled={busy} />
            <Toggle checked={form.featured} onChange={(v) => set("featured", v)} label="Featured" disabled={busy} />
          </div>

          {err && (
            <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger">
              <AlertCircle size={14} /> {err}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-1">
            <ShimmerButton outline onClick={onClose}>Cancel</ShimmerButton>
            <ShimmerButton type="submit" disabled={busy}>
              {busy ? <><Loader2 size={15} className="animate-spin" /> Saving…</> : <><Check size={15} /> {isEdit ? "Save changes" : "Create artist"}</>}
            </ShimmerButton>
          </div>
        </form>
      </Card>
      </div>
    </div>
  );
}

function ImagePicker({
  label: lbl,
  value,
  wide,
  onPick,
  onClear,
}: {
  label: string;
  value: string | null;
  wide?: boolean;
  onPick: (file: File | undefined) => void;
  onClear: () => void;
}) {
  return (
    <div>
      <span className={label}>{lbl}</span>
      <div className="relative">
        <label
          className={`group relative grid cursor-pointer place-items-center overflow-hidden rounded-2xl border border-stroke bg-app-elevated ${
            wide ? "h-24 w-44" : "h-24 w-24"
          }`}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resolveMediaUrl(value)} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-1 text-text-muted">
              <ImagePlus size={18} />
              <span className="text-[10px]">Upload</span>
            </div>
          )}
          <span className="absolute inset-0 hidden items-center justify-center bg-black/40 text-[10px] font-medium text-white group-hover:flex">Change</span>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => onPick(e.target.files?.[0])} />
        </label>
        {value && (
          <button type="button" onClick={onClear} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white" aria-label="Remove image">
            <X size={13} />
          </button>
        )}
      </div>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label: lbl,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-text-secondary">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-neon-pink" />
      {lbl}
    </label>
  );
}
