"use client";

import { useState } from "react";
import { ImagePlus, X, Building2, Globe, AtSign, Share2, Play, Phone, Mail, Siren, AlertCircle, Loader2, Check, MapPin } from "lucide-react";
import { fileToDataUri, type BackendOrganizer, type OrganizerProfileInput } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/media";
import { SearchSelect } from "@/components/search-select";
import { COUNTRIES, statesFor, citiesFor } from "@/lib/locations";

const field =
  "w-full rounded-xl border border-stroke bg-app-elevated px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none disabled:opacity-60";
const label = "mb-1.5 block text-xs font-medium text-text-secondary";

interface FormState {
  name: string;
  displayName: string;
  description: string;
  city: string;
  state: string;
  country: string;
  website: string;
  instagram: string;
  facebook: string;
  twitterX: string;
  youtube: string;
  supportEmail: string;
  supportPhone: string;
  emergencyHelplineNumber: string;
  emergencyWhatsappNumber: string;
}

const s = (v: string | null | undefined) => v ?? "";

function initialState(initial: BackendOrganizer | null | undefined, defaultName?: string): FormState {
  return {
    name: s(initial?.name) || s(defaultName),
    displayName: s(initial?.displayName),
    description: s(initial?.description) || s(initial?.bio),
    city: s(initial?.city),
    state: s(initial?.state),
    country: s(initial?.country) || "India",
    website: s(initial?.website),
    instagram: s(initial?.instagram),
    facebook: s(initial?.facebook),
    twitterX: s(initial?.twitterX),
    youtube: s(initial?.youtube),
    supportEmail: s(initial?.supportEmail),
    supportPhone: s(initial?.supportPhone),
    emergencyHelplineNumber: s(initial?.emergencyHelplineNumber),
    emergencyWhatsappNumber: s(initial?.emergencyWhatsappNumber),
  };
}

export interface OrganizerProfileFormProps {
  initial?: BackendOrganizer | null;
  onSubmit: (values: OrganizerProfileInput) => void;
  submitting?: boolean;
  error?: string;
  submitLabel?: string;
  defaultName?: string;
}

export function OrganizerProfileForm({ initial, onSubmit, submitting, error, submitLabel = "Save", defaultName }: OrganizerProfileFormProps) {
  const [form, setForm] = useState<FormState>(() => initialState(initial, defaultName));
  const [logo, setLogo] = useState<string | null>(initial?.logo ?? null);
  const [cover, setCover] = useState<string | null>(initial?.coverImage ?? null);
  const [localError, setLocalError] = useState("");

  const set = (k: keyof FormState, v: string) => setForm((f) => ({ ...f, [k]: v }));

  // Location is dependent: changing country clears the (now-mismatched) state &
  // city; changing state clears the city.
  const setCountry = (v: string) => setForm((f) => ({ ...f, country: v, state: "", city: "" }));
  const setStateVal = (v: string) => setForm((f) => ({ ...f, state: v, city: "" }));

  const pick = async (file: File | undefined, setter: (v: string) => void) => {
    if (!file) return;
    setter(await fileToDataUri(file));
  };

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (form.name.trim().length < 2) {
      setLocalError("Organization name is required.");
      return;
    }
    setLocalError("");
    const trimmedOrNull = (v: string) => (v.trim() ? v.trim() : null);
    onSubmit({
      name: form.name.trim(),
      displayName: trimmedOrNull(form.displayName),
      description: trimmedOrNull(form.description),
      city: trimmedOrNull(form.city),
      state: trimmedOrNull(form.state),
      country: trimmedOrNull(form.country),
      website: trimmedOrNull(form.website),
      instagram: trimmedOrNull(form.instagram),
      facebook: trimmedOrNull(form.facebook),
      twitterX: trimmedOrNull(form.twitterX),
      youtube: trimmedOrNull(form.youtube),
      supportEmail: trimmedOrNull(form.supportEmail),
      supportPhone: trimmedOrNull(form.supportPhone),
      emergencyHelplineNumber: trimmedOrNull(form.emergencyHelplineNumber),
      emergencyWhatsappNumber: trimmedOrNull(form.emergencyWhatsappNumber),
      logo,
      coverImage: cover,
    });
  };

  const shownError = error || localError;

  return (
    <form onSubmit={submit} className="space-y-8">
      {/* ---- Branding ---- */}
      <section className="space-y-4">
        <SectionTitle>Branding</SectionTitle>

        {/* Cover + logo */}
        <div className="relative">
          <label className="group relative block h-40 cursor-pointer overflow-hidden rounded-2xl border border-stroke bg-app-elevated">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={resolveMediaUrl(cover)} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-text-muted">
                <ImagePlus size={22} /> <span className="text-xs">Upload cover banner</span>
              </div>
            )}
            <span className="absolute inset-0 hidden items-center justify-center bg-black/40 text-xs font-medium text-white group-hover:flex">Change cover</span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0], setCover)} />
          </label>
          {cover && (
            <button type="button" onClick={() => setCover(null)} className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white"><X size={14} /></button>
          )}

          {/* Logo overlapping the cover */}
          <label className="group absolute -bottom-6 left-5 grid h-20 w-20 cursor-pointer place-items-center overflow-hidden rounded-2xl border-2 border-app-black bg-app-elevated shadow-lg">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={resolveMediaUrl(logo)} alt="" className="h-full w-full object-cover" />
            ) : (
              <Building2 size={22} className="text-text-muted" />
            )}
            <span className="absolute inset-0 hidden items-center justify-center bg-black/50 group-hover:flex"><ImagePlus size={16} className="text-white" /></span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0], setLogo)} />
          </label>
        </div>
        <div className="h-4" />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label}>Organization name *</label>
            <input className={field} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Soulbeats Productions" disabled={submitting} />
          </div>
          <div>
            <label className={label}>Display name</label>
            <input className={field} value={form.displayName} onChange={(e) => set("displayName", e.target.value)} placeholder="Shown publicly (optional)" disabled={submitting} />
          </div>
        </div>
        <div>
          <label className={label}>About / description</label>
          <textarea className={`${field} h-28 resize-none`} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Tell attendees who you are and what you host…" disabled={submitting} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className={label}>Country</label>
            <SearchSelect
              value={form.country}
              onChange={setCountry}
              options={COUNTRIES}
              placeholder="Select country"
              icon={<MapPin size={15} />}
              disabled={submitting}
            />
          </div>
          <div>
            <label className={label}>State / Region</label>
            {statesFor(form.country).length > 0 ? (
              <SearchSelect
                value={form.state}
                onChange={setStateVal}
                options={statesFor(form.country)}
                placeholder="Select state"
                allowCustom
                disabled={submitting}
              />
            ) : (
              <input className={field} value={form.state} onChange={(e) => set("state", e.target.value)} placeholder="State / region" disabled={submitting} />
            )}
          </div>
          <div>
            <label className={label}>City</label>
            <SearchSelect
              value={form.city}
              onChange={(v) => set("city", v)}
              options={citiesFor(form.country, form.state)}
              placeholder="Select or type city"
              allowCustom
              disabled={submitting}
            />
          </div>
        </div>
      </section>

      {/* ---- Links ---- */}
      <section className="space-y-4">
        <SectionTitle>Links & socials</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <IconInput icon={<Globe size={15} />} value={form.website} onChange={(v) => set("website", v)} placeholder="https://yoursite.com" disabled={submitting} />
          <IconInput icon={<AtSign size={15} />} value={form.instagram} onChange={(v) => set("instagram", v)} placeholder="https://instagram.com/…" disabled={submitting} />
          <IconInput icon={<Share2 size={15} />} value={form.facebook} onChange={(v) => set("facebook", v)} placeholder="https://facebook.com/…" disabled={submitting} />
          <IconInput icon={<span className="text-xs font-bold">X</span>} value={form.twitterX} onChange={(v) => set("twitterX", v)} placeholder="https://x.com/…" disabled={submitting} />
          <IconInput icon={<Play size={15} />} value={form.youtube} onChange={(v) => set("youtube", v)} placeholder="https://youtube.com/@…" disabled={submitting} />
        </div>
        <p className="text-[11px] text-text-muted">Links must be full URLs (start with https://).</p>
      </section>

      {/* ---- Support & safety ---- */}
      <section className="space-y-4">
        <SectionTitle>Support & safety</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <IconInput icon={<Mail size={15} />} type="email" value={form.supportEmail} onChange={(v) => set("supportEmail", v)} placeholder="support@yourorg.com" disabled={submitting} />
          <IconInput icon={<Phone size={15} />} value={form.supportPhone} onChange={(v) => set("supportPhone", v)} placeholder="Support phone" disabled={submitting} />
          <IconInput icon={<Siren size={15} className="text-danger" />} value={form.emergencyHelplineNumber} onChange={(v) => set("emergencyHelplineNumber", v)} placeholder="Emergency helpline" disabled={submitting} />
          <IconInput icon={<Phone size={15} className="text-success" />} value={form.emergencyWhatsappNumber} onChange={(v) => set("emergencyWhatsappNumber", v)} placeholder="Emergency WhatsApp" disabled={submitting} />
        </div>
      </section>

      {shownError && (
        <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger">
          <AlertCircle size={14} /> {shownError}
        </div>
      )}

      <div className="flex justify-end">
        <button type="submit" disabled={submitting} className="shimmer inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-text-primary disabled:cursor-not-allowed disabled:opacity-70">
          {submitting ? <><Loader2 size={16} className="animate-spin" /> Saving…</> : <><Check size={16} /> {submitLabel}</>}
        </button>
      </div>
    </form>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-sm font-semibold uppercase tracking-wider text-text-muted">{children}</h3>;
}

function IconInput({
  icon,
  value,
  onChange,
  placeholder,
  type = "text",
  disabled,
}: {
  icon: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 grid -translate-y-1/2 place-items-center text-text-muted">{icon}</span>
      <input
        type={type}
        className={`${field} pl-9`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
      />
    </div>
  );
}
