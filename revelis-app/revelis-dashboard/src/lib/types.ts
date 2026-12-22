// ---------------------------------------------------------------------------
// Revelis Console — domain types
// Ported / adapted from the revelis-app and revelis-onground-app mobile clients
// so the dashboard speaks the same language as the rest of the platform.
// ---------------------------------------------------------------------------

export type Role = "organizer" | "superadmin";

export type ID = string;

// --- Organizer (account a superadmin oversees) -----------------------------
export type OrganizerStatus = "active" | "pending" | "suspended";

export interface Organizer {
  id: ID;
  name: string;
  logo: string;
  city: string;
  status: OrganizerStatus;
  rating: number;
  eventsCount: number;
  gmv: number; // gross merchandise value, ₹
  joinedAt: string;
  kycVerified: boolean;
}

// --- Event ------------------------------------------------------------------
export type EventStatus = "draft" | "live" | "selling" | "soldout" | "completed";

export interface TicketTier {
  key: "vip" | "couple" | "family" | "female" | "stag" | "general" | "season";
  name: string;
  price: number;
  sold: number;
  capacity: number;
}

export interface RevEvent {
  id: ID;
  title: string;
  subtitle: string;
  organizerId: ID;
  city: string;
  venue: string;
  poster: string;
  startDate: string;
  endDate: string;
  nights: number;
  category: string;
  status: EventStatus;
  capacity: number;
  ticketsSold: number;
  revenue: number;
  matchScoreAvg: number;
  tiers: TicketTier[];
  isFeatured: boolean;
  accessibility: boolean;
}

// --- Booking / Payments -----------------------------------------------------
export type PaymentStatus = "completed" | "pending" | "failed" | "refunded";
export type PaymentMethod = "upi" | "card" | "wallet" | "netbanking";

export interface Booking {
  id: ID;
  eventId: ID;
  userId: ID;
  userName: string;
  tier: string;
  qty: number;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  isGroup: boolean;
  channel: "app" | "web" | "offline";
  createdAt: string;
}

// --- Refunds ----------------------------------------------------------------
export type RefundStatus = "requested" | "approved" | "processing" | "completed" | "rejected";
export interface RefundRequest {
  id: ID;
  bookingId: ID;
  eventTitle: string;
  userName: string;
  amount: number;
  reason: string;
  refundTo: "wallet" | "original" | "bank";
  status: RefundStatus;
  requestedAt: string;
  slaMinutes: number; // target instant-refund SLA
}

// --- Settlements (manual cheque payout to the organizer) -------------------
// Revelis collects all ticket payments and handles refunds. The organizer's
// net proceeds (sales − platform fee − refunds) are settled by physical cheque:
// an optional advance a few days before the event, and the balance once it ends.
export type SettlementStatus = "pending" | "cheque-issued" | "cleared" | "on-hold";
export type SettlementType = "advance" | "final";
export interface Settlement {
  id: ID;
  organizerId: ID;
  eventTitle: string;
  grossSales: number;
  platformFee: number;
  refunds: number;
  netPayable: number;
  type: SettlementType;
  /** cheque number once issued */
  chequeNo?: string;
  /** date the cheque is handed over */
  scheduledDate: string;
  status: SettlementStatus;
}

// --- Reconciliation ---------------------------------------------------------
export type ReconStatus = "matched" | "unmatched" | "disputed";
export interface ReconEntry {
  id: ID;
  ref: string;
  gateway: "razorpay" | "phonepe" | "stripe";
  bookingAmount: number;
  settledAmount: number;
  diff: number;
  status: ReconStatus;
  date: string;
}

// --- Bot / fraud detection --------------------------------------------------
export type FraudVerdict = "blocked" | "flagged" | "cleared" | "review";
export interface FraudSignal {
  id: ID;
  actor: string;
  signal: string;
  riskScore: number; // 0-100
  verdict: FraudVerdict;
  device: string;
  ip: string;
  detectedAt: string;
}

// --- SOS (mirrors the mobile app's SOSAlert model) --------------------------
export type SOSType = "medical" | "security" | "harassment" | "lost" | "general";
export type SOSStatus = "active" | "acknowledged" | "resolved" | "cancelled";
/** Trusted contact notified on an alert — matches the app's contact shape. */
export interface SOSContact {
  name: string;
  relation?: string;
  phone: string;
}
export interface SOSAlert {
  id: ID;
  userName: string;
  /** The SOS user's own contact number. */
  userPhone: string;
  eventTitle: string;
  type: SOSType;
  status: SOSStatus;
  zone: string;
  /** GPS coordinates captured when the alert was raised (app shares these live). */
  location: { lat: number; lng: number };
  /** Trusted contacts notified alongside the response team. */
  trustedContacts: SOSContact[];
  raisedAt: string;
  respondedInSec?: number;
}

// --- Parking ----------------------------------------------------------------
export interface ParkingZone {
  id: ID;
  name: string;
  type: "car" | "bike" | "valet" | "ev";
  price: number;
  total: number;
  booked: number;
  walkMin: number;
}

// --- Live garba map / occupancy --------------------------------------------
export interface GroundZone {
  id: ID;
  name: string;
  capacity: number;
  inside: number;
  status: "open" | "filling" | "full" | "closed";
}

// --- Floor plan -------------------------------------------------------------
export type FloorZoneType = "stage" | "vip" | "food" | "parking" | "restroom" | "medical" | "exit" | "dance";
export interface FloorZone {
  id: ID;
  name: string;
  type: FloorZoneType;
  x: number;
  y: number;
  w: number;
  h: number;
}

// --- Social: buddy / vibe matches (moderation) -----------------------------
export type ModStatus = "approved" | "pending" | "flagged" | "removed";
export interface BuddyProfile {
  id: ID;
  name: string;
  age: number;
  city: string;
  matchScore: number;
  verified: boolean;
  reports: number;
  status: ModStatus;
}

// --- Stories / posts (moderation) ------------------------------------------
export interface Story {
  id: ID;
  author: string;
  eventTitle: string;
  thumb: string;
  type: "image" | "video";
  views: number;
  likes: number;
  reports: number;
  status: ModStatus;
  createdAt: string;
  /** True when the organizer posted it themselves (deletable); user stories are read-only. */
  byOrganizer?: boolean;
}

// --- Event chat groups ------------------------------------------------------
export interface ChatGroup {
  id: ID;
  eventTitle: string;
  members: number;
  messages: number;
  flagged: number;
  lastActive: string;
  status: "active" | "muted" | "archived";
}

// --- Reviews ----------------------------------------------------------------
export interface Review {
  id: ID;
  author: string;
  eventTitle: string;
  rating: number;
  text: string;
  verified: boolean;
  status: ModStatus;
  createdAt: string;
}

// --- Gallery ----------------------------------------------------------------
export interface GalleryAlbum {
  id: ID;
  eventTitle: string;
  cover: string;
  photos: number;
  downloads: number;
  faceTagged: boolean;
  status: "published" | "processing" | "draft";
}

// --- Interest DNA segments --------------------------------------------------
export interface DnaSegment {
  type: string;
  share: number; // %
  traits: string[];
  topCategory: string;
}

// --- Generic chart points ---------------------------------------------------
export interface SeriesPoint {
  label: string;
  value: number;
  [k: string]: string | number;
}
export interface MultiPoint {
  label: string;
  [k: string]: number | string;
}

// --- Dynamic pricing --------------------------------------------------------
export interface PriceSuggestion {
  id: ID;
  eventTitle: string;
  tier: string;
  current: number;
  suggested: number;
  reason: string;
  demandIndex: number; // 0-100
  uplift: number; // projected ₹ uplift
}

// --- Wallet -----------------------------------------------------------------
export interface WalletTxn {
  id: ID;
  type: "topup" | "spend" | "refund" | "cashback" | "payout";
  amount: number;
  description: string;
  createdAt: string;
}

// --- AI marketing -----------------------------------------------------------
export interface CampaignAsset {
  id: ID;
  channel: "instagram" | "whatsapp" | "push" | "email";
  headline: string;
  body: string;
  ctr: number;
  status: "draft" | "scheduled" | "live";
}
