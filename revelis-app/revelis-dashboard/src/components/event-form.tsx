"use client";

import { useEffect, useState } from "react";
import { resolveMediaUrl } from "@/lib/media";
import {
  Check,
  ChevronRight,
  ChevronLeft,
  Send,
  Save,
  MapPin,
  ImagePlus,
  X,
  AlertCircle,
  Loader2,
  Trash2,
  Plus,
} from "lucide-react";
import { GradientButton, FeatureNote } from "@/components/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArtistPicker, type PickedArtist } from "@/components/artist-picker";
import { Combobox } from "@/components/combobox";
import { useCategories } from "@/hooks/use-categories";
import { fileToDataUri, geoService, type ResolvedMaps } from "@/lib/api";
import { parseLatLng } from "@/lib/maps";
import { searchCities } from "@/lib/locations";

const steps = ["Event Details", "Venue & Dates", "Tiers & Pricing", "Lineup", "Media", "Policies & FAQ", "Review & Submit"];

const field =
  "w-full rounded-xl border border-stroke bg-app-elevated px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none";
const label = "mb-1.5 block text-xs font-medium text-text-secondary";

function isHttpUrl(s: string): boolean {
  return /^https?:\/\//i.test(s.trim());
}

// A ticket tier captured by the form. id/slug are present when editing an existing
// tier (so it can be PATCHed) and absent for a newly-added tier.
export interface EventFormTier {
  id?: string;
  slug?: string;
  name: string;
  entry: number;
  price: number;
  quantity: number;
  isRefundable?: boolean;
}

// One offered event date: a calendar day with its own start/end time (IST).
export interface EventFormDate {
  date: string; // yyyy-mm-dd
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

// Everything the form collects. Emitted verbatim on submit; the parent maps it to
// the create or update service call. Coordinates + mapsUrl are derived from mapsLink.
export interface EventFormValues {
  title: string;
  tagline: string;
  category: string;
  city: string;
  desc: string;
  venue: string;
  address: string;
  mapsLink: string;
  mapsUrl?: string;
  latitude?: number;
  longitude?: number;
  capacity: string;
  dates: EventFormDate[];
  tiers: EventFormTier[];
  bannerImg: string[];
  thumbImg: string[];
  lineup: PickedArtist[];
  terms: string;
  cancellation: string;
  faq: { question: string; answer: string }[];
}

export interface EventFormProps {
  mode: "create" | "edit";
  initial?: Partial<EventFormValues>;
  submitting: boolean;
  /** Server-side error surfaced on the Review step. */
  submitError?: string;
  onSubmit: (values: EventFormValues) => void;
}

const entryLabel = (e: number) => (e === 1 ? "Solo" : `${e} entry`);

export function EventForm({ mode, initial, submitting, submitError, onSubmit }: EventFormProps) {
  const { data: categories, isLoading: categoriesLoading } = useCategories();

  const [step, setStep] = useState(0);
  const [error, setError] = useState("");

  // --- form state, seeded from `initial` (edit) or sensible defaults (create) ---
  const [title, setTitle] = useState(initial?.title ?? "");
  const [tagline, setTagline] = useState(initial?.tagline ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  // Fall back to the platform's first canonical category until the organizer picks
  // one (in edit mode the event's category is already seeded). Derived rather than
  // set via an effect so there's no cascading render.
  const effectiveCategory = category || categories?.[0]?.label || "";

  const [city, setCity] = useState(initial?.city ?? "Ahmedabad");
  const [desc, setDesc] = useState(initial?.desc ?? "");
  const [venue, setVenue] = useState(initial?.venue ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  // Organizer pastes a Google Maps link (incl. share/short links) or "lat, lng".
  const [mapsLink, setMapsLink] = useState(initial?.mapsLink ?? "");
  const [resolved, setResolved] = useState<ResolvedMaps | null>(null);
  const [resolving, setResolving] = useState(false);
  const [capacity, setCapacity] = useState<string>(initial?.capacity ?? "");
  const localCoords = parseLatLng(mapsLink);
  const coords = localCoords ?? (resolved ? { latitude: resolved.latitude, longitude: resolved.longitude } : null);
  const mapsUrl = isHttpUrl(mapsLink) ? (resolved?.resolvedUrl ?? mapsLink.trim()) : undefined;

  // Resolve share/short links (no inline coords) on the backend, debounced. This is
  // a genuine external-system sync (geocode round-trip), so the immediate spinner /
  // reset writes below are intentional — hence the scoped rule disable.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const value = mapsLink.trim();
    if (parseLatLng(value) || !isHttpUrl(value)) {
      setResolved(null);
      setResolving(false);
      return;
    }
    let cancelled = false;
    setResolving(true);
    const t = setTimeout(async () => {
      const r = await geoService.resolveMaps(value);
      if (!cancelled) {
        setResolved(r);
        setResolving(false);
      }
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [mapsLink]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const [dates, setDates] = useState<EventFormDate[]>(
    initial?.dates && initial.dates.length ? initial.dates : [{ date: "", startTime: "18:00", endTime: "23:00" }],
  );
  const [tiers, setTiers] = useState<EventFormTier[]>(
    initial?.tiers && initial.tiers.length
      ? initial.tiers
      : [{ name: "General", entry: 1, price: 499, quantity: 500, isRefundable: true }],
  );
  const [bannerImg, setBannerImg] = useState<string[]>(initial?.bannerImg ?? []);
  const [thumbImg, setThumbImg] = useState<string[]>(initial?.thumbImg ?? []);
  const [lineup, setLineup] = useState<PickedArtist[]>(initial?.lineup ?? []);
  const [terms, setTerms] = useState(initial?.terms ?? "");
  const [cancellation, setCancellation] = useState(initial?.cancellation ?? "");
  const [faq, setFaq] = useState<{ question: string; answer: string }[]>(
    initial?.faq && initial.faq.length ? initial.faq : [{ question: "", answer: "" }],
  );

  const isLast = step === steps.length - 1;
  const busy = submitting;

  // Per-step validation. Returns the first problem on a step, or null if it's complete.
  const stepError = (i: number): string | null => {
    switch (i) {
      case 0:
        if (!title.trim()) return "Add an event title.";
        if (!tagline.trim()) return "Add a short one-line tagline.";
        if (!desc.trim()) return "Add a full description.";
        return null;
      case 1:
        if (!venue.trim()) return "Add the venue name.";
        if (!address.trim()) return "Add the venue address so attendees can find it.";
        if (!mapsLink.trim()) return "Add a Google Maps link or coordinates for the venue.";
        if (resolving) return "Resolving the Google Maps link — give it a second.";
        if (!coords) return "That Google Maps link / coordinates couldn't be read. Paste a maps link or 'lat, lng'.";
        if (!capacity.trim() || Number(capacity) <= 0) return "Add the total capacity.";
        if (dates.length === 0) return "Add at least one event date.";
        if (dates.some((d) => !d.date)) return "Pick a date for every entry.";
        if (dates.some((d) => !d.startTime || !d.endTime)) return "Set a start and end time for every date.";
        if (dates.some((d) => d.endTime <= d.startTime)) return "End time must be after start time for every date.";
        {
          const keys = dates.map((d) => `${d.date}T${d.startTime}`);
          if (new Set(keys).size !== keys.length) return "Two dates have the same day and start time.";
        }
        return null;
      case 2:
        if (tiers.length === 0) return "Add at least one ticket tier.";
        if (tiers.some((t) => !t.name.trim())) return "Give every tier a name.";
        if (tiers.some((t) => !(t.price > 0))) return "Set a price for every tier.";
        if (tiers.some((t) => !(t.quantity > 0))) return "Set a quantity for every tier.";
        return null;
      case 3:
        if (lineup.length === 0) return "Add at least one artist to the lineup.";
        return null;
      case 4:
        if (bannerImg.length === 0) return "Upload a feature image.";
        if (thumbImg.length === 0) return "Upload a cover thumbnail.";
        return null;
      case 5:
        if (!terms.trim()) return "Add the event's terms & conditions.";
        if (!cancellation.trim()) return "Add the cancellation & refund policy.";
        if (faq.some((f) => (f.question.trim() && !f.answer.trim()) || (!f.question.trim() && f.answer.trim())))
          return "Every FAQ needs both a question and an answer.";
        if (!faq.some((f) => f.question.trim() && f.answer.trim())) return "Add at least one FAQ (question + answer).";
        return null;
      default:
        return null;
    }
  };

  const stepValid = (i: number) => stepError(i) === null;

  const goNext = () => {
    const err = stepError(step);
    if (err) {
      setError(err);
      return;
    }
    setError("");
    setStep((s) => s + 1);
  };

  const goTo = (i: number) => {
    setError("");
    setStep(i);
  };

  const submit = () => {
    for (const i of [0, 1, 2, 3, 4, 5]) {
      const v = stepError(i);
      if (v) {
        setStep(i);
        setError(v);
        return;
      }
    }
    setError("");
    const cleanFaq = faq
      .map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }))
      .filter((f) => f.question && f.answer);
    onSubmit({
      title,
      tagline,
      category: effectiveCategory,
      city,
      desc,
      venue,
      address,
      mapsLink,
      mapsUrl,
      latitude: coords?.latitude,
      longitude: coords?.longitude,
      capacity,
      dates,
      tiers,
      bannerImg,
      thumbImg,
      lineup,
      terms,
      cancellation,
      faq: cleanFaq,
    });
  };

  return (
    <div className="grid flex-1 gap-6 lg:grid-cols-[240px_1fr] lg:grid-rows-1">
      {/* Timeline sidebar */}
      <aside className="lg:sticky lg:top-20 lg:self-start">
        {steps.map((s, i) => {
          const current = i === step;
          const last = i === steps.length - 1;
          const status: "current" | "done" | "error" | "pending" = current
            ? "current"
            : i < step
              ? stepValid(i)
                ? "done"
                : "error"
              : "pending";
          return (
            <button key={s} onClick={() => goTo(i)} className="flex w-full gap-3 text-left">
              <div className="flex flex-col items-center self-stretch">
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-semibold transition ${
                    status === "done"
                      ? "border border-success/50 bg-success/10 text-success"
                      : status === "error"
                        ? "border border-danger/50 bg-danger/10 text-danger"
                        : status === "current"
                          ? "holo text-text-primary"
                          : "border border-stroke bg-app-elevated text-text-muted"
                  }`}
                >
                  {status === "done" ? <Check size={14} /> : status === "error" ? <AlertCircle size={14} /> : i + 1}
                </span>
                {!last && (
                  <span className={`mt-1 w-px grow ${status === "done" ? "bg-success/40" : status === "error" ? "bg-danger/40" : "bg-stroke"}`} />
                )}
              </div>
              <div className={last ? "pt-1" : "pb-7 pt-1"}>
                <div
                  className={`text-sm ${
                    current ? "font-medium text-text-primary" : status === "done" ? "text-text-secondary" : status === "error" ? "text-danger" : "text-text-muted"
                  }`}
                >
                  {s}
                </div>
                <div className={`text-[11px] ${status === "error" ? "text-danger/80" : "text-text-muted"}`}>
                  {status === "done" ? "Completed" : status === "current" ? "In progress" : status === "error" ? "Incomplete" : "Pending"}
                </div>
              </div>
            </button>
          );
        })}
      </aside>

      {/* Body */}
      <div className="lg:pl-8">
        <div className="rounded-2xl border border-stroke bg-app-card/40 p-5 lg:border-0 lg:bg-transparent lg:p-0">
          {/* Step 1 — Event details */}
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <label className={label}>Event title</label>
                <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Soulbeats Navratri Mahotsav 2026" />
              </div>
              <div>
                <label className={label}>Tagline</label>
                <input className={field} value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={200} placeholder="One punchy line shown under the title, e.g., 9 nights of live Garba" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={label}>Category</label>
                  <Select value={effectiveCategory} onValueChange={setCategory} disabled={categoriesLoading}>
                    <SelectTrigger>
                      <SelectValue placeholder={categoriesLoading ? "Loading categories…" : undefined} />
                    </SelectTrigger>
                    <SelectContent>
                      {(categories ?? []).map((c) => <SelectItem key={c.id} value={c.label}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className={label}>City</label>
                  <Combobox
                    value={city}
                    onChange={setCity}
                    search={searchCities}
                    allowCustom
                    placeholder="Search city…"
                  />
                </div>
              </div>
              <div>
                <label className={label}>Description</label>
                <textarea className={`${field} h-28 resize-none`} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Tell attendees what makes your event special…" />
              </div>
            </div>
          )}

          {/* Step 2 — Venue & dates */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={label}>Venue</label>
                  <input className={field} value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="e.g., GMDC Ground" />
                </div>
                <div>
                  <label className={label}>Total capacity</label>
                  <input type="number" min={0} className={field} value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="15000" />
                </div>
              </div>
              <div>
                <label className={label}>Venue address</label>
                <input className={field} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="e.g., Nr. Vastrapur Lake, University Road, Ahmedabad" />
              </div>
              <div>
                <label className={label}>
                  Google Maps link or coordinates
                  <span className="ml-1 font-normal normal-case text-text-muted">(required — powers exact directions on the app &amp; ticket)</span>
                </label>
                <input
                  className={field}
                  value={mapsLink}
                  onChange={(e) => setMapsLink(e.target.value)}
                  placeholder="Paste any Google Maps link (incl. share links), or 23.0225, 72.5714"
                />
                {mapsLink.trim() && (
                  resolving ? (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-text-muted">
                      <Loader2 size={13} className="animate-spin" />
                      Resolving location from the link…
                    </p>
                  ) : coords ? (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-success">
                      <MapPin size={13} />
                      Location pinned · {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}
                      {mapsUrl ? " · exact link saved for directions" : ""}
                    </p>
                  ) : (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-danger">
                      <AlertCircle size={13} />
                      Couldn&apos;t read this link. Paste a Google Maps share/place link or &quot;lat, lng&quot;.
                    </p>
                  )
                )}
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className={label}>Event dates &amp; times</label>
                  <span className="text-xs text-text-muted">Buyers pick which date to book</span>
                </div>
                {dates.map((d, i) => (
                  <div key={i} className="flex flex-wrap items-end gap-2 rounded-xl border border-stroke bg-app-elevated/40 p-2.5">
                    <div className="min-w-[150px] flex-1">
                      <span className="mb-1 block text-[11px] text-text-muted">Date</span>
                      <input
                        type="date"
                        className={field}
                        value={d.date}
                        onChange={(e) => setDates((rows) => rows.map((r, j) => (j === i ? { ...r, date: e.target.value } : r)))}
                      />
                    </div>
                    <div className="w-[110px]">
                      <span className="mb-1 block text-[11px] text-text-muted">Start</span>
                      <input
                        type="time"
                        className={field}
                        value={d.startTime}
                        onChange={(e) => setDates((rows) => rows.map((r, j) => (j === i ? { ...r, startTime: e.target.value } : r)))}
                      />
                    </div>
                    <div className="w-[110px]">
                      <span className="mb-1 block text-[11px] text-text-muted">End</span>
                      <input
                        type="time"
                        className={field}
                        value={d.endTime}
                        onChange={(e) => setDates((rows) => rows.map((r, j) => (j === i ? { ...r, endTime: e.target.value } : r)))}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setDates((rows) => rows.filter((_, j) => j !== i))}
                      disabled={dates.length === 1}
                      className="mb-0.5 rounded-lg border border-stroke p-2 text-text-muted hover:border-danger/40 hover:text-danger disabled:opacity-30"
                      aria-label="Remove date"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setDates((rows) => [...rows, { date: "", startTime: "18:00", endTime: "23:00" }])}
                  className="flex items-center gap-1.5 rounded-lg border border-dashed border-bright-stroke px-3 py-2 text-xs font-medium text-text-secondary hover:border-neon-pink/50 hover:text-neon-pink"
                >
                  <Plus size={14} /> Add another date
                </button>
              </div>
              <FeatureNote>The address and map pin power the &quot;Get Directions&quot; button on the event page and every ticket. Capacity feeds the live occupancy counter and the sell-out forecast.</FeatureNote>
            </div>
          )}

          {/* Step 3 — Tiers & pricing */}
          {step === 2 && (
            <div className="space-y-3">
              <span className="text-sm font-medium text-text-secondary">Ticket tiers</span>
              <div className="hidden grid-cols-[1fr_120px_110px_110px_90px_32px] gap-2 px-1 text-[11px] uppercase tracking-wider text-text-muted sm:grid">
                <span>Name</span><span>Entry type</span><span>Price</span><span>Quantity</span><span>Refundable</span><span />
              </div>

              {tiers.map((t, i) => (
                <div key={i} className="grid grid-cols-[1fr_100px_90px_60px] items-center gap-2 rounded-xl border border-stroke bg-app-elevated px-3 py-2 sm:grid-cols-[1fr_120px_110px_110px_90px_32px]">
                  <input
                    className="min-w-0 rounded-lg border border-transparent bg-app-card px-2 py-1 text-sm text-text-primary transition-colors hover:border-stroke focus:border-neon-pink focus:bg-app-elevated focus:outline-none"
                    value={t.name}
                    placeholder="Tier name"
                    onChange={(e) => setTiers((ts) => ts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                  />
                  <Select value={String(t.entry)} onValueChange={(v) => setTiers((ts) => ts.map((x, j) => (j === i ? { ...x, entry: +v } : x)))}>
                    <SelectTrigger className="rounded-lg border-0 bg-app-card px-2 py-1 text-sm text-text-primary focus:outline-none"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <SelectItem key={n} value={String(n)}>{n === 1 ? "Solo" : `${n} People`}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-1 rounded-lg bg-app-card px-2 py-1 focus-within:ring-1 focus-within:ring-neon-pink">
                    <span className="select-none text-text-muted">₹</span>
                    <input type="number" min={0} inputMode="numeric" placeholder="0" className="w-full bg-transparent text-sm text-text-primary focus:outline-none" value={t.price === 0 ? "" : t.price} onChange={(e) => setTiers((ts) => ts.map((x, j) => (j === i ? { ...x, price: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)) } : x)))} />
                  </div>
                  <input type="number" min={0} inputMode="numeric" placeholder="Qty" className="rounded-lg bg-app-card px-2 py-1 text-sm text-text-primary focus:outline-none" value={t.quantity === 0 ? "" : t.quantity} onChange={(e) => setTiers((ts) => ts.map((x, j) => (j === i ? { ...x, quantity: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)) } : x)))} />
                  <label className="flex items-center justify-center gap-1 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-stroke bg-app-card text-neon-pink focus:ring-neon-pink focus:ring-offset-0 focus:outline-none"
                      checked={!!t.isRefundable}
                      onChange={(e) => setTiers((ts) => ts.map((x, j) => (j === i ? { ...x, isRefundable: e.target.checked } : x)))}
                    />
                    <span className="text-xs text-text-secondary sm:hidden">Refundable</span>
                  </label>
                  <button type="button" onClick={() => setTiers((ts) => ts.filter((_, j) => j !== i))} className="hidden text-text-muted hover:text-danger sm:block" aria-label="Remove tier">✕</button>
                </div>
              ))}

              <button type="button" onClick={() => setTiers((t) => [...t, { name: "", entry: 1, price: 0, quantity: 0, isRefundable: true }])} className="text-xs font-medium text-neon-pink hover:underline">+ Add tier</button>
              <FeatureNote>Each tier becomes a ticket type. Quantity is the number of tickets available for that tier. Offline gate scanning is enabled by default.</FeatureNote>
            </div>
          )}

          {/* Step 4 — Lineup */}
          {step === 3 && (
            <div className="space-y-4">
              <span className="text-sm font-medium text-text-secondary">Artist lineup</span>
              <ArtistPicker value={lineup} onChange={setLineup} />
              <FeatureNote>Search the global artist directory and attach performers to this event. Can&apos;t find someone? Add them inline — they&apos;ll be contributed to the shared directory. At least one artist is required.</FeatureNote>
            </div>
          )}

          {/* Step 5 — Media */}
          {step === 4 && (
            <div className="space-y-6">
              <ImageField label="Feature image" hint="The poster shown on event cards, the swipe feed and the app hero. (1 image, required)" images={bannerImg} setImages={setBannerImg} max={1} />
              <ImageField label="Cover thumbnail" hint="A square-ish image used in compact lists. (1 image, required)" images={thumbImg} setImages={setThumbImg} max={1} />
              <FeatureNote>Images are optimized and stored on Revelis&apos; CDN, then synced to the mobile app automatically.</FeatureNote>
            </div>
          )}

          {/* Step 6 — Policies & FAQ */}
          {step === 5 && (
            <div className="space-y-4">
              <div>
                <label className={label}>Terms &amp; Conditions</label>
                <textarea className={`${field} h-28 resize-none`} value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="Entry rules, prohibited items, ID requirements, age policy…" />
              </div>
              <div>
                <label className={label}>Cancellation &amp; Refund Policy</label>
                <textarea className={`${field} h-24 resize-none`} value={cancellation} onChange={(e) => setCancellation(e.target.value)} placeholder="e.g., Full refund up to 48h before the event; no refunds after." />
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-text-secondary">FAQ</span>
                  <button type="button" onClick={() => setFaq((f) => [...f, { question: "", answer: "" }])} className="text-xs font-medium text-neon-pink hover:underline">+ Add question</button>
                </div>
                {faq.map((f, i) => (
                  <div key={i} className="space-y-2 rounded-xl border border-stroke bg-app-elevated p-3">
                    <div className="flex items-center gap-2">
                      <input
                        className={field}
                        value={f.question}
                        placeholder={`Question ${i + 1} — e.g., Is there parking?`}
                        onChange={(e) => setFaq((fs) => fs.map((x, j) => (j === i ? { ...x, question: e.target.value } : x)))}
                      />
                      {faq.length > 1 && (
                        <button type="button" onClick={() => setFaq((fs) => fs.filter((_, j) => j !== i))} className="shrink-0 text-text-muted hover:text-danger" aria-label="Remove question"><X size={16} /></button>
                      )}
                    </div>
                    <textarea
                      className={`${field} h-20 resize-none`}
                      value={f.answer}
                      placeholder="Answer"
                      onChange={(e) => setFaq((fs) => fs.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)))}
                    />
                  </div>
                ))}
              </div>
              <FeatureNote>Terms, the refund policy and every FAQ appear on the event page in the app under &quot;More&quot;. All are required so attendees always see complete, accurate details.</FeatureNote>
            </div>
          )}

          {/* Step 7 — Review & submit */}
          {step === 6 && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-text-primary">{title || "Untitled event"}</h3>
              {tagline && <p className="text-sm font-medium text-text-primary">{tagline}</p>}
              <p className="text-sm text-text-secondary">{desc || "No description yet."}</p>
              <div className="flex flex-wrap gap-2 text-xs text-text-muted">
                <span className="rounded-full bg-app-elevated px-2.5 py-1">{effectiveCategory}</span>
                <span className="rounded-full bg-app-elevated px-2.5 py-1">{city}</span>
                {venue && <span className="rounded-full bg-app-elevated px-2.5 py-1">{venue}</span>}
                {coords && <span className="rounded-full bg-app-elevated px-2.5 py-1">📍 pinned</span>}
                {dates.filter((d) => d.date).map((d, i) => (
                  <span key={i} className="rounded-full bg-app-elevated px-2.5 py-1">
                    {d.date} · {d.startTime}–{d.endTime}
                  </span>
                ))}
                {capacity && <span className="rounded-full bg-app-elevated px-2.5 py-1">{capacity} cap</span>}
                {lineup.length > 0 && <span className="rounded-full bg-app-elevated px-2.5 py-1">{lineup.length} artist{lineup.length > 1 ? "s" : ""}</span>}
                {terms.trim() && <span className="rounded-full bg-app-elevated px-2.5 py-1">T&amp;C ✓</span>}
                {cancellation.trim() && <span className="rounded-full bg-app-elevated px-2.5 py-1">Refund policy ✓</span>}
                {faq.some((f) => f.question.trim() && f.answer.trim()) && (
                  <span className="rounded-full bg-app-elevated px-2.5 py-1">{faq.filter((f) => f.question.trim() && f.answer.trim()).length} FAQ</span>
                )}
              </div>
              {lineup.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {lineup.map((a) => (
                    <span key={a.id} className="rounded-full border border-stroke bg-app-elevated px-2.5 py-1 text-xs text-text-secondary">{a.stageName}</span>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {tiers.filter((t) => t.name.trim()).map((t, i) => (
                  <div key={i} className="rounded-xl border border-stroke bg-app-elevated p-3">
                    <div className="text-xs text-text-muted">{t.name}</div>
                    <div className="text-lg font-semibold text-text-primary">₹{t.price}</div>
                    <div className="text-[11px] text-text-muted">{entryLabel(t.entry)} · {t.quantity} qty</div>
                  </div>
                ))}
              </div>

              {(submitError || error) && (
                <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger">
                  <AlertCircle size={14} /> {submitError || error}
                </div>
              )}

              {mode === "create" ? (
                <div className="rounded-2xl border border-neon-purple/20 bg-neon-purple/[0.06] px-4 py-3 text-xs text-text-secondary">
                  On submit, this event is created in <span className="font-medium text-text-primary">Pending review</span> status. The Revelis team approves it before it goes live — you can&apos;t sell tickets until then.
                </div>
              ) : (
                <div className="rounded-2xl border border-neon-purple/20 bg-neon-purple/[0.06] px-4 py-3 text-xs text-text-secondary">
                  Changes save immediately and apply to the live event across the app — no re-approval needed.
                </div>
              )}
              <div className="flex gap-3">
                <GradientButton onClick={submit} disabled={busy}>
                  {busy ? (
                    <><Loader2 size={15} className="animate-spin" /> {mode === "create" ? "Submitting…" : "Saving…"}</>
                  ) : mode === "create" ? (
                    <><Send size={15} /> Send request</>
                  ) : (
                    <><Save size={15} /> Save changes</>
                  )}
                </GradientButton>
              </div>
            </div>
          )}

          {/* Inline error on non-final steps */}
          {error && !isLast && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger">
              <AlertCircle size={14} /> {error}
            </div>
          )}

          <div className="mt-6 flex justify-between pt-4">
            <button disabled={step === 0} onClick={() => setStep((s) => s - 1)} className="flex items-center gap-1 text-sm text-text-secondary disabled:opacity-30"><ChevronLeft size={16} /> Back</button>
            {!isLast && <GradientButton onClick={goNext}>Next <ChevronRight size={16} /></GradientButton>}
          </div>
        </div>
      </div>
    </div>
  );
}

function ImageField({
  label: lbl,
  hint,
  images,
  setImages,
  max,
}: {
  label: string;
  hint?: string;
  images: string[];
  setImages: React.Dispatch<React.SetStateAction<string[]>>;
  max: number;
}) {
  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    const dataUris = await Promise.all(Array.from(files).map((f) => fileToDataUri(f)));
    setImages((prev) => [...prev, ...dataUris].slice(0, max));
  };
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className={label}>{lbl}</span>
        <span className="text-[11px] text-text-muted">{images.length}/{max}</span>
      </div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {images.map((src, i) => (
          <div key={i} className="group relative aspect-square overflow-hidden rounded-xl border border-stroke">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={resolveMediaUrl(src)} alt="" className="h-full w-full object-cover" />
            <button onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white opacity-0 transition group-hover:opacity-100" aria-label="Remove image">
              <X size={13} />
            </button>
          </div>
        ))}
        {images.length < max && (
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-bright-stroke text-text-muted transition hover:border-neon-pink/50 hover:text-text-secondary">
            <ImagePlus size={18} />
            <span className="text-[10px]">Upload</span>
            <input type="file" accept="image/*" multiple={max > 1} className="hidden" onChange={(e) => onFiles(e.target.files)} />
          </label>
        )}
      </div>
      {hint && <p className="mt-1.5 text-[11px] text-text-muted">{hint}</p>}
    </div>
  );
}
