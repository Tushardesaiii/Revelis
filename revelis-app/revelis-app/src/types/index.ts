// ---------------------------------------------------------------------------
// User
// ---------------------------------------------------------------------------

export interface User {
  id: string;
  name: string;
  phone: string;
  email: string;
  avatar: string;
  city: string;
  interests: string[];
  dna: InterestDNA | null;
  isVerified: boolean;
  isOrganizer: boolean;
  createdAt: string;
  /** Optional onboarding fields persisted to the consumer profile. */
  gender?: string | null;
  dob?: string | null;
}

// ---------------------------------------------------------------------------
// Event
// ---------------------------------------------------------------------------

export interface FaqItem {
  question: string;
  answer: string;
}

// One bookable occurrence of an event (a specific date + start/end time).
export interface EventDate {
  id: string;
  startDateTime: string;
  endDateTime: string;
}

export interface Event {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  images: string[];
  venue: Venue;
  city: string;
  startDate: string;
  endDate: string;
  startTime: string;
  // The distinct dates this event runs; buyers pick one when booking. Always has
  // ≥1 entry from the backend (falls back to the event span for single-date events).
  dates?: EventDate[];
  category: string;
  tags: string[];
  priceFrom: number;
  matchScore: number;
  attendeeCount: number;
  /** Public count of likes on this event (from the backend). */
  likeCount: number;
  friendsGoing: string[];
  artistLineup: string[];
  // Rich artist lineup (id/slug/photo) from the public event-detail fetch.
  // Optional because list/feed fetches only carry `artistLineup` names.
  artists?: EventArtist[];
  safetyFeatures: string[];
  refundPolicy: string;
  // Organizer-authored event policies + FAQ, from the public event-detail fetch.
  termsAndConditions?: string | null;
  cancellationPolicy?: string | null;
  faq?: FaqItem[];
  isLive: boolean;
  isFeatured: boolean;
  organizerId: string;
  // Real organizer card data, attached on the event-detail fetch. Optional
  // because list/feed fetches don't include it.
  organizer?: Organizer | null;
  // Count of genuine bookings in the trailing week, set only by the trending
  // endpoint. Drives "N booked this week" copy; absent on non-trending fetches.
  trendingScore?: number;
}

// ---------------------------------------------------------------------------
// Organizer
// ---------------------------------------------------------------------------

export interface Organizer {
  id: string;
  name: string;
  slug?: string | null;
  bio?: string | null;
  description?: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  website?: string | null;
  instagram?: string | null;
  city?: string | null;
  verified?: boolean;
  eventCount?: number;
}

// ---------------------------------------------------------------------------
// Artist
// ---------------------------------------------------------------------------

// A performer from the global artist directory (backend stageName → name).
export interface Artist {
  id: string;
  slug: string;
  name: string;
  realName?: string;
  bio?: string;
  shortBio?: string;
  photoUrl?: string;
  coverUrl?: string;
  city?: string;
  genres: string[];
  instagram?: string;
  youtube?: string;
  spotify?: string;
  website?: string;
  verified: boolean;
  followerCount: number;
  eventCount: number;
}

// Lightweight artist reference attached to a public event's lineup.
export interface EventArtist {
  id: string;
  slug: string;
  name: string;
  photoUrl?: string | null;
  headline?: boolean;
}

// ---------------------------------------------------------------------------
// Venue
// ---------------------------------------------------------------------------

export interface Venue {
  id: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  /** Exact Google Maps URL the organizer pasted; opened as-is for directions. */
  mapsUrl?: string | null;
  capacity: number;
  amenities: string[];
  parkingZones: ParkingZone[];
  gates: string[];
  accessibility: string[];
}

// ---------------------------------------------------------------------------
// Ticket & Booking
// ---------------------------------------------------------------------------

export type TicketStatus = 'active' | 'used' | 'cancelled' | 'expired';

export interface Ticket {
  id: string;
  eventId: string;
  userId: string;
  passType: string;
  passName: string;
  price: number;
  currency?: string;
  quantity: number;
  gate: string;
  seat: string;
  parkingZone: string;
  qrToken: string;
  isOfflineReady: boolean;
  bookingId: string;
  status: TicketStatus;
  createdAt: string;
  // Human-readable ticket number (e.g. COUPLE-2026-000006) and event snapshot
  // captured at issue time — lets "My Tickets" render real event details without
  // a separate event lookup. Optional so mock tickets stay valid.
  ticketNumber?: string;
  eventTitle?: string;
  eventImage?: string;
  venueName?: string;
  city?: string;
  /** Live availability of this ticket type: remaining spots and total capacity. */
  available?: number;
  total?: number;
  /** People admitted per ticket (Couple = 2, etc.). */
  persons?: number;
  // The specific booked occurrence: start (eventDate) + end, plus timezone.
  eventDate?: string;
  eventEndDate?: string;
  eventTimezone?: string;
  // Full venue location so the ticket can show the address + a directions button.
  venueAddress?: string;
  venueState?: string;
  venueCountry?: string;
  venueLat?: number;
  venueLng?: number;
  /** Exact Google Maps URL the organizer pasted; opened as-is for directions. */
  venueMapsUrl?: string;
}

export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: Ticket[];
  totalAmount: number;
  walletUsed: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  idempotencyKey: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Review
// ---------------------------------------------------------------------------

export interface ReviewCategories {
  crowd: number;
  sound: number;
  safety: number;
  parking: number;
  value: number;
}

export interface Review {
  id: string;
  userId: string;
  eventId: string;
  rating: number;
  text: string;
  photos: string[];
  isVerified: boolean;
  categories: ReviewCategories;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Garba Buddy
// ---------------------------------------------------------------------------

export type PrivacyLevel = 'public' | 'friends' | 'private';

export interface GarbaBuddy {
  id: string;
  userId: string;
  name: string;
  age: number;
  city: string;
  avatar: string;
  bio: string;
  interests: string[];
  matchScore: number;
  personalityTags: string[];
  isVerified: boolean;
  privacyLevel: PrivacyLevel;
}

// ---------------------------------------------------------------------------
// Vibes Matching (event-scoped social matching after booking)
// ---------------------------------------------------------------------------

/** How a user wants to experience an event they've booked. */
export type VibeMode = 'solo' | 'partner' | 'group';
export type Gender = 'male' | 'female';
export type SwipeDecision = 'accept' | 'reject';
/** Whether the user has confirmed attendance for their vibe selection. */
export type VibeAttendance = 'going' | 'not-going';

/** A potential partner / group member for a specific event. */
export interface VibeProfile {
  id: string;
  userId: string;
  name: string;
  age: number;
  gender: Gender;
  city: string;
  avatar: string;
  bio: string;
  /** Vibe-match percentage with the current user (0-100). */
  matchScore: number;
  interests: string[];
  personalityTags: string[];
  isVerified: boolean;
  /** Mock: whether this person has already swiped right on you. */
  likesYou: boolean;
}

/** A confirmed mutual 1:1 partner match for an event. */
export interface PartnerMatch {
  id: string;
  eventId: string;
  /** Event title (backend-provided) for chat-list display. */
  eventTitle?: string;
  profile: VibeProfile;
  matchedAt: string;
  /** ISO timestamp — chat opens 72h before the event. */
  chatActivatesAt: string;
}

/** A vibe-matched group for an event (kept 50:50 male:female). */
export interface VibeGroup {
  id: string;
  eventId: string;
  /** Event title (backend-provided) for chat-list display. */
  eventTitle?: string;
  /** Event-based display name, e.g. "Arijit Singh · Squad 2". */
  name: string;
  members: VibeProfile[];
  /** Group vibe-match percentage (0-100). */
  vibeScore: number;
  /** ISO timestamp — group chat opens 72h before the event. */
  chatActivatesAt: string;
}

/** A single message in a partner/group vibe chat room. */
export interface VibeChatMessage {
  id: string;
  senderUserId: string;
  senderName: string;
  body: string;
  isMine: boolean;
  createdAt: string;
}

/** The current user's vibe choice for one event. */
export interface EventVibeSelection {
  eventId: string;
  eventTitle: string;
  eventPoster: string;
  mode: VibeMode;
  groupId?: string;
  /** Number of times the user re-rolled their group (max 3). */
  groupChangesUsed: number;
  /** Number of times the user re-rolled their partner deck (max 3). */
  partnerChangesUsed?: number;
  /** Confirmed attendance — set once the user says they're going (or not). */
  attendance?: VibeAttendance;
}

// ---------------------------------------------------------------------------
// Wallet
// ---------------------------------------------------------------------------

export type WalletTransactionType = 'credit' | 'debit' | 'refund' | 'cashback';

export interface WalletTransaction {
  id: string;
  userId: string;
  type: WalletTransactionType;
  amount: number;
  description: string;
  relatedBookingId: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Notification
// ---------------------------------------------------------------------------

export type NotificationType =
  | 'booking'
  | 'reminder'
  | 'social'
  | 'promo'
  | 'safety'
  | 'system';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  icon: string;
  actionUrl: string;
  isRead: boolean;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Interest DNA
// ---------------------------------------------------------------------------

export type SocialVibe = 'introvert' | 'ambivert' | 'extrovert';
export type EnergyLevel = 'chill' | 'moderate' | 'high-energy';
export type BudgetRange = 'budget' | 'mid' | 'premium' | 'luxury';
export type GroupSizePreference = 'solo' | 'duo' | 'small-group' | 'crowd';

export interface InterestDNA {
  categories: string[];
  socialVibe: SocialVibe;
  energyLevel: EnergyLevel;
  budgetRange: BudgetRange;
  groupSize: GroupSizePreference;
  result: {
    type: string;
    traits: string[];
  };
}

// ---------------------------------------------------------------------------
// Parking
// ---------------------------------------------------------------------------

export type ParkingType = 'car' | 'bike' | 'valet' | 'ev';

export interface ParkingZone {
  id: string;
  venueId: string;
  name: string;
  type: ParkingType;
  price: number;
  availability: number;
  walkTime: number;
  gateProximity: string;
}

// ---------------------------------------------------------------------------
// SOS
// ---------------------------------------------------------------------------

export type SOSType = 'medical' | 'security' | 'harassment' | 'lost' | 'general';
export type SOSStatus = 'active' | 'acknowledged' | 'resolved' | 'cancelled';

export interface SOSAlert {
  id: string;
  userId: string;
  eventId: string;
  type: SOSType;
  status: SOSStatus;
  location: { lat: number; lng: number };
  trustedContacts: string[];
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Organizer Dashboard
// ---------------------------------------------------------------------------

export interface DemographicBreakdown {
  ageGroup: string;
  percentage: number;
}

export interface OrganizerDashboard {
  eventId: string;
  totalSales: number;
  ticketsSold: number;
  revenue: number;
  topCategories: string[];
  demographicBreakdown: DemographicBreakdown[];
  realtimeAttendees: number;
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

export type SortBy = 'relevance' | 'date' | 'price-low' | 'price-high' | 'match-score';

export interface SearchFilters {
  query: string;
  city: string;
  category: string;
  dateRange: { start: string; end: string };
  priceRange: { min: number; max: number };
  matchScoreMin: number;
  friendsGoing: boolean;
  sortBy: SortBy;
}

// ---------------------------------------------------------------------------
// Match Score
// ---------------------------------------------------------------------------

export interface MatchScoreBreakdown {
  musicTaste: number;
  socialVibe: number;
  locationFit: number;
  budgetFit: number;
  friendsGoing: number;
  total: number;
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

export type PaymentMethod = 'upi' | 'card' | 'wallet' | 'netbanking';
export type PaymentIntentStatus = 'created' | 'processing' | 'succeeded' | 'failed';

export interface PaymentIntent {
  id: string;
  bookingId: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  status: PaymentIntentStatus;
  idempotencyKey: string;
}

// ---------------------------------------------------------------------------
// Refund
// ---------------------------------------------------------------------------

export type RefundStatus = 'requested' | 'approved' | 'processing' | 'completed' | 'rejected';
export type RefundDestination = 'wallet' | 'original' | 'bank';

export interface RefundRequest {
  id: string;
  bookingId: string;
  amount: number;
  reason: string;
  refundTo: RefundDestination;
  status: RefundStatus;
  timeline: { label: string; date: string; completed: boolean }[];
}

// ---------------------------------------------------------------------------
// Stories
// ---------------------------------------------------------------------------

export type StoryMediaType = 'image' | 'video';

// A relative (0-1 of canvas width/height) position so elements land in the
// same spot regardless of the screen the story is edited or viewed on.
export interface StoryElementTransform {
  x: number;
  y: number;
  rotation: number;
  scale: number;
}

export interface StoryTextElement extends StoryElementTransform {
  id: string;
  kind: 'text';
  text: string;
  color: string;
  fontWeight: '400' | '500' | '600';
  align: 'left' | 'center' | 'right';
  background: 'none' | 'pill' | 'solid';
}

export interface StoryStickerElement extends StoryElementTransform {
  id: string;
  kind: 'sticker';
  emoji: string;
}

export type StoryElement = StoryTextElement | StoryStickerElement;

// A single freehand pen stroke, encoded as an SVG path in a 0-1000 x 0-1000
// viewBox so it scales consistently between the editor and the viewer.
export interface StoryDrawPath {
  d: string;
  color: string;
  strokeWidth: number;
}

export interface EventStory {
  id: string;
  eventId: string;
  userId: string;
  mediaUrl: string;
  type: StoryMediaType;
  viewCount: number;
  likeCount: number;
  createdAt: string;
  /** @deprecated superseded by `elements` — kept for older mock stories that only ever had one text overlay. */
  text?: string;
  /** @deprecated superseded by `elements` */
  textColor?: string;
  /** @deprecated superseded by `elements` */
  textSize?: number;
  /** @deprecated superseded by `elements` */
  textY?: number;
  filter?: string;
  elements?: StoryElement[];
  drawing?: StoryDrawPath[];
}

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------

export type ChatMessageType = 'text' | 'image' | 'poll' | 'system';

export interface ChatMessage {
  id: string;
  groupId: string;
  userId: string;
  text: string;
  type: ChatMessageType;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Venue Map
// ---------------------------------------------------------------------------

export type ZoneType = 'stage' | 'vip' | 'food' | 'parking' | 'restroom' | 'medical' | 'exit';

export interface VenueMapZone {
  id: string;
  venueId: string;
  name: string;
  type: ZoneType;
  coordinates: { x: number; y: number }[];
  isSelected: boolean;
  description: string;
}

// ---------------------------------------------------------------------------
// Pass Types
// ---------------------------------------------------------------------------

export interface PassType {
  id: string;
  eventId: string;
  name: string;
  price: number;
  description: string;
  perks: string[];
  maxQuantity: number;
  available: number;
  /** Ticket type capacity (total spots). Optional — absent for legacy payloads. */
  total?: number;
  /** People admitted per ticket (Couple = 2, etc.). Defaults to 1. */
  persons?: number;
}

// ---------------------------------------------------------------------------
// Multi-Night Pass
// ---------------------------------------------------------------------------

export interface MultiNightPass {
  id: string;
  eventId: string;
  nights: number;
  passType: string;
  discount: number;
  totalPrice: number;
}
