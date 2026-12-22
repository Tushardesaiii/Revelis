"use client";

import { useEffect, useRef, useState } from "react";
import { resolveMediaUrl } from "@/lib/media";
import { Search, X, Plus, Loader2, Mic2, Sparkles, UserPlus, ImagePlus, Clock } from "lucide-react";
import { Avatar, Badge } from "@/components/ui";
import {
  useSearchArtists,
  useRecommendedArtists,
  useContributeArtist,
} from "@/hooks/use-artists";
import { fileToDataUri, friendlyMessage } from "@/lib/api";
import type { Artist, ContributeArtistInput } from "@/lib/api";

export interface PickedArtist {
  id: string;
  stageName: string;
  photoUrl?: string | null;
}

const field =
  "w-full rounded-xl border border-stroke bg-app-elevated px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none";

function toPicked(a: Artist): PickedArtist {
  return { id: a.id, stageName: a.stageName, photoUrl: a.photoUrl ?? null };
}

/** A custom (organizer-created) artist not yet promoted to the global directory. */
function isPendingCustom(a: Artist): boolean {
  return a.verificationStatus !== "verified";
}

export function ArtistPicker({
  value,
  onChange,
}: {
  value: PickedArtist[];
  onChange: (next: PickedArtist[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Debounce the typeahead query (~250ms).
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  const { data: results = [], isFetching } = useSearchArtists(debounced);
  const { data: recommended = [], isLoading: recLoading } = useRecommendedArtists(12);

  // Close the dropdown on outside click.
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const selectedIds = new Set(value.map((a) => a.id));
  const matches = results.filter((a) => !selectedIds.has(a.id));
  const exact = results.some((a) => a.stageName.trim().toLowerCase() === debounced.toLowerCase());
  const recMatches = recommended.filter((a) => !selectedIds.has(a.id));

  const add = (a: Artist) => {
    if (selectedIds.has(a.id)) return;
    onChange([...value, toPicked(a)]);
  };
  const remove = (id: string) => onChange(value.filter((a) => a.id !== id));

  const openForm = () => {
    setAdding(true);
    setOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Selected chips */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((a) => (
            <span key={a.id} className="inline-flex items-center gap-2 rounded-full border border-stroke bg-app-elevated py-1 pl-1 pr-2.5 text-sm text-text-primary">
              <Avatar name={a.stageName} src={a.photoUrl ?? undefined} />
              {a.stageName}
              <button type="button" onClick={() => remove(a.id)} className="text-text-muted hover:text-danger" aria-label={`Remove ${a.stageName}`}>
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Search box + dropdown */}
      <div ref={boxRef} className="relative">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            className={`${field} pl-9`}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            placeholder="Search artists by name…"
          />
          {isFetching && <Loader2 size={15} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-text-muted" />}
        </div>

        {open && debounced.length >= 1 && (
          <div className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-stroke bg-app-card shadow-xl shadow-black/50">
            {matches.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => { add(a); setOpen(false); }}
                className="flex w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-white/[0.04]"
              >
                <Avatar name={a.stageName} src={a.photoUrl ?? undefined} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-text-primary">{a.stageName}</span>
                    {isPendingCustom(a) && <Badge tone="amber">Your artist</Badge>}
                  </div>
                  <div className="truncate text-xs text-text-muted">
                    {[a.city, a.genres.slice(0, 2).join(", ")].filter(Boolean).join(" · ") || "—"}
                  </div>
                </div>
              </button>
            ))}

            {matches.length === 0 && !isFetching && (
              <div className="px-3 py-2 text-xs text-text-muted">No matching artists.</div>
            )}

            {/* Add-as-new affordance when there's no exact match */}
            {!exact && (
              <button
                type="button"
                onClick={openForm}
                className="flex w-full items-center gap-2 border-t border-stroke px-3 py-2 text-left text-sm text-neon-pink transition hover:bg-white/[0.04]"
              >
                <Plus size={15} /> Add &quot;{debounced}&quot; as a new artist
              </button>
            )}
          </div>
        )}
      </div>

      {/* Custom artist form (opens in place, spans full width) */}
      {adding && (
        <CustomArtistForm
          initialName={query.trim()}
          onCancel={() => setAdding(false)}
          onCreated={(artist) => {
            add(artist);
            setAdding(false);
            setQuery("");
            setDebounced("");
          }}
        />
      )}

      {/* Recommended browse grid — shown when not actively searching/adding */}
      {!debounced && !adding && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-medium text-text-secondary">
              <Sparkles size={13} className="text-neon-pink" /> Recommended artists
            </div>
            <button
              type="button"
              onClick={openForm}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neon-pink hover:opacity-80"
            >
              <UserPlus size={13} /> Add a custom artist
            </button>
          </div>

          {recLoading ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl border border-stroke bg-app-elevated/40" />
              ))}
            </div>
          ) : recMatches.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {recMatches.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => add(a)}
                  className="group flex items-center gap-2.5 rounded-xl border border-stroke bg-app-elevated px-2.5 py-2 text-left transition hover:border-neon-pink/40 hover:bg-white/[0.04]"
                >
                  <Avatar name={a.stageName} src={a.photoUrl ?? undefined} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-text-primary">{a.stageName}</span>
                      {isPendingCustom(a) && <Badge tone="amber">Yours</Badge>}
                    </div>
                    <div className="truncate text-xs text-text-muted">
                      {[a.city, a.genres.slice(0, 1).join(", ")].filter(Boolean).join(" · ") || "Artist"}
                    </div>
                  </div>
                  <Plus size={15} className="shrink-0 text-text-muted transition group-hover:text-neon-pink" />
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-bright-stroke px-3 py-6 text-center">
              <p className="text-sm text-text-secondary">No artists in the directory yet.</p>
              <button
                type="button"
                onClick={openForm}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-neon-pink hover:opacity-80"
              >
                <UserPlus size={13} /> Create your first artist
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function CustomArtistForm({
  initialName,
  onCancel,
  onCreated,
}: {
  initialName: string;
  onCancel: () => void;
  onCreated: (artist: Artist) => void;
}) {
  const contribute = useContributeArtist();
  const [stageName, setStageName] = useState(initialName);
  const [realName, setRealName] = useState("");
  const [city, setCity] = useState("");
  const [genres, setGenres] = useState("");
  const [shortBio, setShortBio] = useState("");
  const [bio, setBio] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [spotifyUrl, setSpotifyUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [cover, setCover] = useState<string | null>(null);
  const [err, setErr] = useState("");

  const pick = async (file: File | undefined, set: (v: string) => void) => {
    if (!file) return;
    set(await fileToDataUri(file));
  };

  const submit = () => {
    if (stageName.trim().length < 2) {
      setErr("Stage name is required.");
      return;
    }
    setErr("");
    const clean = (v: string) => (v.trim() ? v.trim() : null);
    const input: ContributeArtistInput = {
      stageName: stageName.trim(),
      realName: clean(realName),
      city: clean(city),
      genres: genres.split(",").map((g) => g.trim()).filter(Boolean),
      shortBio: clean(shortBio),
      bio: clean(bio),
      instagramUrl: clean(instagramUrl),
      youtubeUrl: clean(youtubeUrl),
      spotifyUrl: clean(spotifyUrl),
      websiteUrl: clean(websiteUrl),
      ...(photo ? { imageBase64: photo } : {}),
      ...(cover ? { coverBase64: cover } : {}),
    };
    contribute.mutate(input, {
      onSuccess: (artist) => onCreated(artist),
      onError: (e) => setErr(friendlyMessage(e)),
    });
  };

  return (
    <div className="space-y-3 rounded-xl border border-neon-pink/30 bg-app-elevated/40 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
        <Mic2 size={15} className="text-neon-pink" /> New custom artist
      </div>

      {/* Images */}
      <div className="flex flex-wrap gap-3">
        <ImageUpload label="Profile photo" value={photo} onPick={(f) => pick(f, setPhoto)} shape="circle" />
        <ImageUpload label="Cover image" value={cover} onPick={(f) => pick(f, setCover)} shape="wide" />
      </div>

      <input className={field} value={stageName} onChange={(e) => setStageName(e.target.value)} placeholder="Stage name *" />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input className={field} value={realName} onChange={(e) => setRealName(e.target.value)} placeholder="Real name" />
        <input className={field} value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" />
      </div>
      <input className={field} value={genres} onChange={(e) => setGenres(e.target.value)} placeholder="Genres (comma separated, e.g. techno, house)" />
      <input className={field} value={shortBio} onChange={(e) => setShortBio(e.target.value)} placeholder="Short bio (one line)" />
      <textarea className={`${field} min-h-[80px] resize-y`} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Full bio" />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input className={field} value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} placeholder="Instagram (URL or @handle)" />
        <input className={field} value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} placeholder="YouTube (URL)" />
        <input className={field} value={spotifyUrl} onChange={(e) => setSpotifyUrl(e.target.value)} placeholder="Spotify (URL)" />
        <input className={field} value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="Website (URL)" />
      </div>

      <div className="flex items-start gap-1.5 rounded-lg bg-app-elevated/60 px-2.5 py-2 text-[11px] text-text-secondary">
        <Clock size={12} className="mt-0.5 shrink-0 text-neon-pink" />
        This artist is added to your lineup right away. It&apos;s also sent to Revelis to be listed permanently so other
        organizers can find them — that review doesn&apos;t block your event.
      </div>

      {err && <div className="text-xs text-danger">{err}</div>}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary">
          Cancel
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={contribute.isPending}
          className="shimmer inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-text-primary disabled:opacity-60"
        >
          {contribute.isPending ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />} Add to lineup
        </button>
      </div>
    </div>
  );
}

function ImageUpload({
  label,
  value,
  onPick,
  shape,
}: {
  label: string;
  value: string | null;
  onPick: (file: File | undefined) => void;
  shape: "circle" | "wide";
}) {
  const box = shape === "circle" ? "h-16 w-16 rounded-full" : "h-16 w-28 rounded-lg";
  return (
    <label className="flex cursor-pointer flex-col items-center gap-1 text-[11px] text-text-muted">
      <div className={`flex ${box} items-center justify-center overflow-hidden border border-dashed border-bright-stroke bg-app-elevated`}>
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={resolveMediaUrl(value)} alt="" className="h-full w-full object-cover" />
        ) : (
          <ImagePlus size={18} className="text-text-muted" />
        )}
      </div>
      {label}
      <input type="file" accept="image/*" className="hidden" onChange={(e) => onPick(e.target.files?.[0])} />
    </label>
  );
}
