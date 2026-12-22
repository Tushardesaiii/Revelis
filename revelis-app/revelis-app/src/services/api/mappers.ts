// Translates backend payload shapes into the app's domain types (src/types).
// Keeping this in one place means screens and stores never see backend field
// naming (e.g. fullName, phoneNumber, phoneVerifiedAt).

import type {
  Artist,
  Booking,
  Event,
  Notification,
  Organizer,
  PassType,
  PaymentStatus,
  RefundRequest,
  RefundStatus,
  Ticket,
  TicketStatus,
  User,
  Venue,
} from '@/types';
import { resolveMediaUrl } from '@/lib/media-url';

// --- Artists (/public/artists) --------------------------------------------

export function mapArtist(dto: any): Artist {
  return {
    id: dto?.id ?? '',
    slug: dto?.slug ?? dto?.id ?? '',
    name: dto?.stageName ?? dto?.name ?? 'Artist',
    realName: dto?.realName ?? undefined,
    bio: dto?.bio ?? undefined,
    shortBio: dto?.shortBio ?? undefined,
    photoUrl: resolveMediaUrl(dto?.photoUrl) ?? undefined,
    coverUrl: resolveMediaUrl(dto?.coverUrl) ?? undefined,
    city: dto?.city ?? undefined,
    genres: Array.isArray(dto?.genres) ? dto.genres : [],
    instagram: dto?.instagramUrl ?? undefined,
    youtube: dto?.youtubeUrl ?? undefined,
    spotify: dto?.spotifyUrl ?? undefined,
    website: dto?.websiteUrl ?? undefined,
    verified: !!dto?.verified,
    followerCount: typeof dto?.followerCount === 'number' ? dto.followerCount : 0,
    eventCount: typeof dto?.eventCount === 'number' ? dto.eventCount : 0,
  };
}

export function mapOrganizer(dto: any): Organizer | null {
  if (!dto || !dto.id) return null;
  return {
    id: dto.id,
    name: dto.name ?? 'Organizer',
    slug: dto.slug ?? null,
    bio: dto.bio ?? null,
    description: dto.description ?? null,
    logoUrl: resolveMediaUrl(dto.logoUrl),
    coverUrl: resolveMediaUrl(dto.coverUrl),
    website: dto.website ?? null,
    instagram: dto.instagram ?? null,
    city: dto.city ?? null,
    verified: !!dto.verified,
    eventCount: typeof dto.eventCount === 'number' ? dto.eventCount : undefined,
  };
}

export function mapBackendUser(raw: any, fallbackPhone = ''): User {
  return {
    id: raw?.id ?? '',
    name: raw?.fullName ?? raw?.full_name ?? raw?.username ?? 'Guest',
    phone: raw?.phoneNumber ?? raw?.phone ?? fallbackPhone,
    email: raw?.email ?? '',
    avatar: resolveMediaUrl(raw?.avatarUrl ?? raw?.avatar) ?? '',
    city: raw?.city ?? '',
    interests: Array.isArray(raw?.interests) ? raw.interests : [],
    dna: null,
    isVerified: !!(raw?.phoneVerifiedAt ?? raw?.emailVerifiedAt ?? raw?.isVerified),
    isOrganizer: !!raw?.isOrganizer,
    createdAt: raw?.createdAt ?? new Date().toISOString(),
    gender: raw?.gender ?? null,
    dob: raw?.dateOfBirth ?? raw?.dob ?? null,
  };
}

// --- Public events (/public/events) ---------------------------------------

function mapVenue(v: any): Venue {
  const address = [v?.addressLine1, v?.addressLine2].filter(Boolean).join(', ');
  return {
    id: v?.id ?? '',
    name: v?.name ?? 'Venue to be announced',
    address,
    city: v?.city ?? '',
    lat: typeof v?.latitude === 'number' ? v.latitude : 0,
    lng: typeof v?.longitude === 'number' ? v.longitude : 0,
    mapsUrl: v?.mapsUrl ?? null,
    capacity: v?.capacity ?? 0,
    amenities: [],
    parkingZones: [],
    gates: [],
    accessibility: [],
  };
}

function timeFromIso(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

// Fields the backend doesn't yet provide (matchScore, attendeeCount,
// friendsGoing, safetyFeatures, parking/seat-map) default to neutral values.
// Tracked under Pending Backend Requirements in the integration report.
export function mapPublicEvent(dto: any): Event {
  return {
    id: dto?.id ?? '',
    title: dto?.title ?? '',
    subtitle: dto?.shortDescription ?? '',
    description: dto?.description ?? '',
    images: Array.isArray(dto?.images)
      ? dto.images.map((u: any) => resolveMediaUrl(u)).filter(Boolean)
      : [],
    venue: mapVenue(dto?.venue),
    city: dto?.venue?.city ?? '',
    startDate: dto?.startDateTime ?? '',
    endDate: dto?.endDateTime ?? '',
    startTime: timeFromIso(dto?.startDateTime),
    // The concrete bookable dates the buyer chooses from. Always ≥1 from the API.
    dates: Array.isArray(dto?.dates)
      ? dto.dates.map((d: any) => ({
          id: d?.id ?? '',
          startDateTime: d?.startDateTime ?? '',
          endDateTime: d?.endDateTime ?? '',
        }))
      : [],
    category: dto?.category?.name ?? '',
    tags: Array.isArray(dto?.tags) ? dto.tags.map((t: any) => t?.name).filter(Boolean) : [],
    priceFrom: typeof dto?.priceFrom === 'number' ? dto.priceFrom : 0,
    matchScore: typeof dto?.matchScore === 'number' ? dto.matchScore : 0,
    attendeeCount: 0,
    likeCount: typeof dto?.likeCount === 'number' ? dto.likeCount : 0,
    friendsGoing: [],
    artistLineup: Array.isArray(dto?.artists)
      ? dto.artists.map((a: any) => a?.stageName).filter(Boolean)
      : [],
    artists: Array.isArray(dto?.artists)
      ? dto.artists.map((a: any) => ({
          id: a?.id ?? '',
          slug: a?.slug ?? a?.id ?? '',
          name: a?.stageName ?? 'Artist',
          photoUrl: resolveMediaUrl(a?.photoUrl),
          headline: !!a?.headline,
        }))
      : [],
    safetyFeatures: [],
    refundPolicy: dto?.cancellationPolicy ?? '',
    termsAndConditions: dto?.termsAndConditions ?? null,
    cancellationPolicy: dto?.cancellationPolicy ?? null,
    faq: Array.isArray(dto?.faq)
      ? dto.faq
          .filter((f: any) => f?.question && f?.answer)
          .map((f: any) => ({ question: String(f.question), answer: String(f.answer) }))
      : [],
    isLive: !!dto?.isLive,
    isFeatured: !!dto?.isFeatured,
    organizerId: dto?.organizerId ?? '',
    organizer: mapOrganizer(dto?.organizer),
    ...(typeof dto?.trendingScore === 'number' ? { trendingScore: dto.trendingScore } : {}),
  };
}

// --- Ticket types / passes ------------------------------------------------

export function mapPassType(t: any, eventId: string): PassType {
  return {
    id: t?.id ?? '',
    eventId,
    name: t?.name ?? 'Pass',
    price: typeof t?.price === 'number' ? t.price : Number(t?.price ?? 0),
    description: t?.description ?? '',
    perks: Array.isArray(t?.perks) ? t.perks : [],
    maxQuantity: t?.maxPerOrder ?? t?.maxQuantity ?? 10,
    available: typeof t?.available === 'number' ? t.available : 0,
    total: typeof t?.totalQuantity === 'number' ? t.totalQuantity : undefined,
    persons: typeof t?.entryCount === 'number' ? t.entryCount : 1,
  };
}

// --- Bookings -------------------------------------------------------------

function mapPaymentStatus(status: string | undefined): PaymentStatus {
  switch (status) {
    case 'confirmed':
    case 'paid':
    case 'completed':
      return 'completed';
    case 'cancelled':
    case 'expired':
      return 'failed';
    case 'refunded':
    case 'partially_refunded':
      return 'refunded';
    default:
      return 'pending';
  }
}

// --- Notifications --------------------------------------------------------

function mapNotificationType(t: string | undefined): Notification['type'] {
  const v = (t ?? '').toLowerCase();
  if (v.includes('booking')) return 'booking';
  if (v.includes('remind')) return 'reminder';
  if (v.includes('safety') || v.includes('sos')) return 'safety';
  if (v.includes('promo') || v.includes('offer')) return 'promo';
  if (
    v.includes('invite') ||
    v.includes('group') ||
    v.includes('friend') ||
    v.includes('poll') ||
    v.includes('story')
  ) {
    return 'social';
  }
  return 'system';
}

export function mapNotification(raw: any): Notification {
  return {
    id: raw?.id ?? '',
    type: mapNotificationType(raw?.type),
    title: raw?.title ?? '',
    body: raw?.message ?? raw?.body ?? '',
    icon: '',
    actionUrl: raw?.entityType && raw?.entityId ? `${raw.entityType}/${raw.entityId}` : '',
    isRead: !!raw?.readAt || !!raw?.isRead,
    createdAt: raw?.createdAt ?? new Date().toISOString(),
  };
}

export function mapBooking(order: any): Booking {
  return {
    id: order?.id ?? '',
    userId: order?.purchaserUserId ?? '',
    eventId: order?.eventId ?? '',
    tickets: [],
    totalAmount: Number(order?.totalAmount ?? 0),
    walletUsed: 0,
    paymentMethod: order?.source ?? '',
    paymentStatus: mapPaymentStatus(order?.status),
    idempotencyKey: order?.orderNumber ?? order?.id ?? '',
    createdAt: order?.createdAt ?? new Date().toISOString(),
  };
}

// --- Issued tickets -------------------------------------------------------

function mapTicketStatus(s: string | undefined): TicketStatus {
  switch (s) {
    case 'checked_in':
      return 'used';
    case 'cancelled':
    case 'invalidated':
    case 'refunded':
      return 'cancelled';
    case 'issued':
    case 'transferred':
    default:
      return 'active';
  }
}

export function mapTicket(raw: any): Ticket {
  return {
    id: raw?.id ?? '',
    eventId: raw?.eventId ?? '',
    userId: raw?.purchaserUserId ?? '',
    passType: raw?.ticketTypeSlug ?? '',
    passName: raw?.ticketTypeName ?? 'Pass',
    price: Number(raw?.unitPrice ?? 0),
    currency: raw?.currency ?? undefined,
    quantity: 1,
    gate: '',
    seat: '',
    parkingZone: '',
    // The QR encodes the cryptographic per-ticket token issued by the backend —
    // unique to this ticket and what the scanner validates. Fall back to the
    // human ticket number, then the id, so the QR is never blank/duplicated.
    qrToken: raw?.qrCodeToken ?? raw?.ticketNumber ?? raw?.id ?? '',
    isOfflineReady: false,
    bookingId: raw?.bookingOrderId ?? '',
    status: mapTicketStatus(raw?.status),
    createdAt: raw?.issuedAt ?? new Date().toISOString(),
    ticketNumber: raw?.ticketNumber ?? undefined,
    eventTitle: raw?.eventTitle ?? undefined,
    eventImage: resolveMediaUrl(raw?.eventImage) ?? undefined,
    venueName: raw?.venueName ?? undefined,
    city: raw?.venueCity ?? undefined,
    available: typeof raw?.ticketTypeAvailable === 'number' ? raw.ticketTypeAvailable : undefined,
    total: typeof raw?.ticketTypeTotal === 'number' ? raw.ticketTypeTotal : undefined,
    persons: typeof raw?.ticketTypeEntryCount === 'number' ? raw.ticketTypeEntryCount : undefined,
    // The specific booked occurrence (backend already coalesces to the event span
    // for legacy/single-date tickets) + full venue location for directions.
    eventDate: raw?.eventStartDateTime ?? undefined,
    eventEndDate: raw?.eventEndDateTime ?? undefined,
    eventTimezone: raw?.eventTimezone ?? undefined,
    venueAddress:
      [raw?.venueAddressLine1, raw?.venueAddressLine2].filter(Boolean).join(', ') || undefined,
    venueState: raw?.venueState ?? undefined,
    venueCountry: raw?.venueCountry ?? undefined,
    venueLat: raw?.venueLatitude != null ? Number(raw.venueLatitude) : undefined,
    venueLng: raw?.venueLongitude != null ? Number(raw.venueLongitude) : undefined,
    venueMapsUrl: raw?.venueMapsUrl ?? undefined,
  };
}

// --- Refunds --------------------------------------------------------------

function mapRefundStatus(raw: any): RefundStatus {
  if (raw?.approvalStatus === 'rejected') return 'rejected';
  if (raw?.approvalStatus === 'pending') return 'requested';
  const s = (raw?.status ?? '').toLowerCase();
  if (s === 'processed' || s === 'completed') return 'completed';
  if (s === 'failed') return 'rejected';
  return 'processing';
}

export function mapRefund(raw: any): RefundRequest {
  return {
    id: raw?.id ?? '',
    bookingId: raw?.bookingOrderId ?? '',
    amount: Number(raw?.amount ?? 0),
    reason: raw?.reason ?? raw?.rejectionReason ?? '',
    refundTo: 'original',
    status: mapRefundStatus(raw),
    timeline: [],
  };
}
