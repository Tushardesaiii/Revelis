import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";
import { fileToDataUri } from "./assets.service";
import type { Artist, VerificationStatus } from "./types";

// Global artist directory.
//
//  • Superadmin management (no tenant header — just the superadmin Bearer token)
//    lives under /platform/artists and mirrors /platform/organizers.
//  • Organizers contribute to / search the shared directory under /artists/*
//    with the active tenant attached (`tenant: true`).
//
// Artist images are sent inline as base64 data URIs (imageBase64 / coverBase64);
// the backend uploads them to R2 and returns the resolved photoUrl/coverUrl.
// We intentionally do NOT use assetsService here — superadmin has no tenant.

/** Editable artist fields shared by create + update (all optional on update). */
export interface ArtistInput {
  stageName: string;
  realName?: string | null;
  bio?: string | null;
  shortBio?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  genres?: string[];
  languages?: string[];
  instagramUrl?: string | null;
  youtubeUrl?: string | null;
  spotifyUrl?: string | null;
  websiteUrl?: string | null;
  bookingEmail?: string | null;
  managementContact?: string | null;
  verified?: boolean;
  featured?: boolean;
  active?: boolean;
  /** base64 data URI for the profile photo (optional). */
  imageBase64?: string | null;
  /** base64 data URI for the cover image (optional). */
  coverBase64?: string | null;
}

export type ArtistUpdateInput = Partial<ArtistInput>;

/**
 * Fields an organizer can contribute to the global directory. Mirrors the full
 * set the consumer app showcases on an artist profile, so a custom artist reads
 * exactly like a platform one. All optional except the stage name.
 */
export interface ContributeArtistInput {
  stageName: string;
  realName?: string | null;
  bio?: string | null;
  shortBio?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  genres?: string[];
  languages?: string[];
  instagramUrl?: string | null;
  youtubeUrl?: string | null;
  spotifyUrl?: string | null;
  websiteUrl?: string | null;
  /** base64 data URI for the profile photo (optional). */
  imageBase64?: string | null;
  /** base64 data URI for the cover image (optional). */
  coverBase64?: string | null;
}

export interface ListPlatformArtistsParams {
  search?: string;
  page?: number;
  limit?: number;
  verified?: boolean;
  featured?: boolean;
  status?: VerificationStatus;
}

export const artistsService = {
  // --- superadmin (platform) -----------------------------------------------

  listPlatform(params?: ListPlatformArtistsParams): Promise<Artist[]> {
    return apiRequest<Artist[]>(ENDPOINTS.artists.platformList, { query: { ...params } });
  },

  get(id: string): Promise<Artist> {
    return apiRequest<Artist>(ENDPOINTS.artists.platformDetail(id));
  },

  create(input: ArtistInput): Promise<Artist> {
    return apiRequest<Artist>(ENDPOINTS.artists.platformCreate, { method: "POST", body: input });
  },

  update(id: string, input: ArtistUpdateInput): Promise<Artist> {
    return apiRequest<Artist>(ENDPOINTS.artists.platformDetail(id), { method: "PATCH", body: input });
  },

  remove(id: string): Promise<{ id: string }> {
    return apiRequest<{ id: string }>(ENDPOINTS.artists.platformDetail(id), { method: "DELETE" });
  },

  /** Approve / reject / re-queue an artist. Only "verified" artists are usable by event managers. */
  setVerification(id: string, status: VerificationStatus): Promise<Artist> {
    return apiRequest<Artist>(ENDPOINTS.artists.platformVerification(id), {
      method: "POST",
      body: { status },
    });
  },

  // --- organizer (tenant-scoped directory) ---------------------------------

  searchDirectory(q: string, limit = 10): Promise<Artist[]> {
    return apiRequest<Artist[]>(ENDPOINTS.artists.directory, { tenant: true, query: { q, limit } });
  },

  /**
   * A browseable set of artists to show before the organizer types anything —
   * the global directory plus this tenant's own custom artists. Same endpoint as
   * search, just without a query term.
   */
  recommended(limit = 12): Promise<Artist[]> {
    return apiRequest<Artist[]>(ENDPOINTS.artists.directory, { tenant: true, query: { limit } });
  },

  contribute(input: ContributeArtistInput): Promise<Artist> {
    return apiRequest<Artist>(ENDPOINTS.artists.directory, { method: "POST", tenant: true, body: input });
  },

  // --- helpers --------------------------------------------------------------

  /** Read a File as a base64 data URI for the imageBase64/coverBase64 fields. */
  fileToBase64(file: File): Promise<string> {
    return fileToDataUri(file);
  },
};
