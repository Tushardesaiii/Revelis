// Backend DTOs (the shapes returned by the Hono API) used by the service layer.
// These mirror the response payloads documented in the backend README and the
// auth/tenants modules; we keep them narrow to what the dashboard consumes.

import type { SessionTokens } from "./session";

/** Tenant member roles (backend RBAC, README §3). Ranked owner > … > viewer. */
export type TenantMemberRole = "owner" | "admin" | "manager" | "staff" | "viewer";

/** The authenticated user as returned by /auth/login and /auth/me. */
export interface BackendUser {
  id: string;
  username: string;
  fullName: string;
  email?: string | null;
  phoneNumber?: string | null;
  avatarUrl?: string | null;
  emailVerifiedAt?: string | null;
  phoneVerifiedAt?: string | null;
  /** Platform/super admin — runs the console across all tenants. */
  isPlatformAdmin?: boolean;
}

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn?: {
    accessToken: string;
    refreshToken: string;
  };
}

/** Payload returned by POST /auth/login, /auth/refresh, /auth/signup/verify. */
export interface AuthResult {
  user: BackendUser;
  session: { id: string; expiresAt: string };
  tokens: AuthTokensResponse;
}

/** Organizer onboarding approval state — gates dashboard access. */
export type OrganizerApprovalStatus = "pending" | "approved" | "rejected";

/** A tenant the user belongs to — GET /tenants returns one per membership. */
export interface TenantRecord {
  id: string;
  name: string;
  slug: string;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  email?: string | null;
  phone?: string | null;
  isVerified: boolean;
  isActive: boolean;
  approvalStatus: OrganizerApprovalStatus;
  rejectionReason?: string | null;
}

export interface TenantListItem {
  tenant: TenantRecord;
  role: TenantMemberRole;
}

// --- Events ----------------------------------------------------------------

export type BackendEventStatus = "draft" | "published" | "cancelled" | "completed" | "archived";
export type EventVisibility = "public" | "private" | "unlisted";

/** Event as returned by the authenticated /events endpoints (image URLs resolved). */
export interface BackendEvent {
  id: string;
  tenantId: string;
  venueId: string | null;
  categoryId: string | null;
  title: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  startDateTime: string;
  endDateTime: string;
  timezone: string;
  bannerAssetId: string | null;
  thumbnailAssetId: string | null;
  maxCapacity: number | null;
  status: BackendEventStatus;
  visibility: EventVisibility;
  publishedAt: string | null;
  isFeatured: boolean;
  cancellationPolicy: string | null;
  venueCity: string | null;
  createdAt: string;
  updatedAt: string;
  // Resolved by the backend service layer:
  bannerUrl: string | null;
  thumbnailUrl: string | null;
  images: string[];
  tags: Array<{ id: string; name: string; slug: string }>;
  // Present on the single-event detail response (GET /events/:slug) so the edit
  // form can prefill every field the onboarding wizard captured. Absent on list rows.
  venue?: {
    id: string;
    name: string | null;
    city: string | null;
    addressLine1: string | null;
    addressLine2: string | null;
    state: string | null;
    country: string | null;
    latitude: number | null;
    longitude: number | null;
    mapsUrl: string | null;
    capacity: number | null;
  } | null;
  category?: { id: string; name: string | null } | null;
  termsAndConditions?: string | null;
  faq?: Array<{ question: string; answer: string }>;
  dates?: Array<{ id: string | null; startDateTime: string; endDateTime: string }>;
  artists?: Array<{ id: string; slug: string; stageName: string; photoUrl: string | null; headline: boolean }>;
}

export interface BackendTicketType {
  id: string;
  eventId: string;
  name: string;
  slug: string;
  description: string | null;
  price: string; // numeric(14,2) serialized as string
  currency: string;
  totalQuantity: number;
  soldQuantity: number;
  reservedQuantity: number;
  availableQuantity?: number;
  minPerOrder: number;
  maxPerOrder: number;
  /** People admitted per ticket (Solo = 1, Couple = 2, …); organizer-set Entry type. */
  entryCount?: number;
  isRefundable?: boolean;
  status: "draft" | "active" | "paused" | "sold_out" | "archived";
  visibility: "public" | "hidden" | "invite_only";
  updatedAt: string;
}

export interface BackendVenue {
  id: string;
  name: string;
  slug: string;
  city: string;
  state: string;
  country: string;
  addressLine1: string;
  capacity: number | null;
}

export interface BackendCategory {
  id: string;
  name: string;
  slug: string;
}

export interface UploadedAsset {
  id: string;
  key: string;
  url: string;
  width: number | null;
  height: number | null;
  mimeType: string;
  size: number;
}

// --- Organizer profile -----------------------------------------------------

export type VerificationStatus = "pending" | "verified" | "rejected";

export interface OrganizerSocialLink {
  platform: string;
  url: string;
}

export interface BackendOrganizer {
  id: string;
  tenantId: string;
  name: string;
  displayName: string | null;
  username: string | null;
  slug: string;
  description: string | null;
  bio: string | null;
  logoAssetId: string | null;
  bannerAssetId: string | null;
  logo: string | null;
  coverImage: string | null;
  website: string | null;
  instagram: string | null;
  facebook: string | null;
  twitterX: string | null;
  youtube: string | null;
  verificationStatus: VerificationStatus;
  supportEmail: string | null;
  supportPhone: string | null;
  emergencyHelplineNumber: string | null;
  emergencyWhatsappNumber: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  socialLinks?: OrganizerSocialLink[];
}

// --- Artists ---------------------------------------------------------------

/** Where the artist record originated. */
export type ArtistSource = "platform" | "organizer";

/** Artist as returned by every artist endpoint (image URLs resolved). */
export interface Artist {
  id: string;
  slug: string;
  stageName: string;
  realName: string | null;
  bio: string | null;
  shortBio: string | null;
  photoUrl: string | null;
  coverUrl: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  genres: string[];
  languages: string[];
  instagramUrl: string | null;
  youtubeUrl: string | null;
  spotifyUrl: string | null;
  websiteUrl: string | null;
  bookingEmail: string | null;
  managementContact: string | null;
  verified: boolean;
  /** Superadmin governance gate. Only "verified" artists are usable by event managers. */
  verificationStatus: VerificationStatus;
  featured: boolean;
  active: boolean;
  source: ArtistSource;
  followerCount: number;
  eventCount: number;
  createdAt: string;
}

// --- Stories ---------------------------------------------------------------

export type StoryOwnerType = "user" | "organizer" | "event";
export type StoryMediaType = "image" | "video";

export interface BackendStory {
  id: string;
  tenantId: string;
  ownerType: StoryOwnerType;
  ownerId: string;
  /** The event this story is for. On a pending submission it's the attendee's
   *  chosen destination; null only for legacy rows predating the column. */
  eventId: string | null;
  eventTitle?: string | null;
  mediaUrl: string;
  mediaType: StoryMediaType;
  caption: string | null;
  /** Video-only overlay layers, re-rendered at playback (images arrive flattened). */
  overlayElements?: unknown;
  expiresAt: string;
  createdByUserId: string | null;
  createdAt: string;
  creator?: { username: string; fullName: string; avatarAssetId: string | null } | null;
  viewsCount: number;
  reactions: Array<{ id: string; reactionType: string }>;
  replies: Array<{ id: string; message: string }>;
}

export type { SessionTokens };
