import type {
  Organizer,
  RevEvent,
  Booking,
  Settlement,
  FraudSignal,
  ParkingZone,
  GroundZone,
  FloorZone,
  BuddyProfile,
  Story,
  ChatGroup,
  Review,
  GalleryAlbum,
  DnaSegment,
  SeriesPoint,
  MultiPoint,
  PriceSuggestion,
  CampaignAsset,
} from "./types";

// All data is deterministic (no Math.random / Date.now) so SSR and client render
// match. Dates are fixed around the Navratri 2026 window.

const POSTER = (seed: string) =>
  `https://picsum.photos/seed/revelis-${seed}/400/300`;

// --- Organizers -------------------------------------------------------------
export const organizers: Organizer[] = [
  { id: "org_1", name: "Soulbeats Productions", logo: POSTER("soul"), city: "Ahmedabad", status: "active", rating: 4.8, eventsCount: 12, gmv: 18450000, joinedAt: "2023-04-11", kycVerified: true },
  { id: "org_2", name: "Rangilo Garba Co.", logo: POSTER("rangilo"), city: "Vadodara", status: "active", rating: 4.6, eventsCount: 8, gmv: 9200000, joinedAt: "2023-08-02", kycVerified: true },
  { id: "org_3", name: "Navratri Nights LLP", logo: POSTER("nights"), city: "Surat", status: "active", rating: 4.4, eventsCount: 6, gmv: 6750000, joinedAt: "2024-01-19", kycVerified: true },
  { id: "org_4", name: "Dhol Dynamics", logo: POSTER("dhol"), city: "Rajkot", status: "pending", rating: 0, eventsCount: 1, gmv: 0, joinedAt: "2026-05-28", kycVerified: false },
  { id: "org_5", name: "Garba Galaxy Events", logo: POSTER("galaxy"), city: "Ahmedabad", status: "suspended", rating: 3.1, eventsCount: 4, gmv: 1200000, joinedAt: "2024-06-30", kycVerified: true },
];

// --- Events -----------------------------------------------------------------
const tier = (key: string, name: string, price: number, sold: number, capacity: number) =>
  ({ key, name, price, sold, capacity } as RevEvent["tiers"][number]);

export const events: RevEvent[] = [
  {
    id: "e_1", title: "Soulbeats Navratri Mahotsav", subtitle: "9 Nights · Live Orchestra",
    organizerId: "org_1", city: "Ahmedabad", venue: "GMDC Ground", poster: POSTER("e1"),
    startDate: "2026-10-11", endDate: "2026-10-19", nights: 9, category: "Navratri", status: "selling",
    capacity: 15000, ticketsSold: 11240, revenue: 9870000, matchScoreAvg: 88, isFeatured: true, accessibility: true,
    tiers: [
      tier("season", "9-Night Season Pass", 4999, 1820, 2500),
      tier("couple", "Couple Pass", 1499, 3100, 4000),
      tier("female", "Female Pass", 599, 2600, 3000),
      tier("stag", "Stag Pass", 999, 2120, 3000),
      tier("vip", "VIP Lounge", 3499, 1600, 2500),
    ],
  },
  {
    id: "e_2", title: "Rangilo Raas Garba", subtitle: "Traditional · No DJ",
    organizerId: "org_2", city: "Vadodara", venue: "Akota Stadium", poster: POSTER("e2"),
    startDate: "2026-10-11", endDate: "2026-10-19", nights: 9, category: "Navratri", status: "selling",
    capacity: 9000, ticketsSold: 5400, revenue: 4120000, matchScoreAvg: 84, isFeatured: true, accessibility: false,
    tiers: [
      tier("season", "Season Pass", 3499, 900, 1500),
      tier("couple", "Couple Pass", 1199, 1800, 2500),
      tier("female", "Female Pass", 499, 1500, 2000),
      tier("general", "General", 799, 1200, 3000),
    ],
  },
  {
    id: "e_3", title: "Surat Sheri Garba", subtitle: "Street-style · Family",
    organizerId: "org_3", city: "Surat", venue: "VR Surat Grounds", poster: POSTER("e3"),
    startDate: "2026-10-12", endDate: "2026-10-19", nights: 8, category: "Navratri", status: "selling",
    capacity: 7000, ticketsSold: 6300, revenue: 3540000, matchScoreAvg: 79, isFeatured: false, accessibility: true,
    tiers: [
      tier("family", "Family Pass (4)", 1999, 1100, 1200),
      tier("couple", "Couple Pass", 999, 1700, 2000),
      tier("general", "General", 599, 3500, 3800),
    ],
  },
  {
    id: "e_4", title: "Dhol Dynamics Dandiya", subtitle: "DJ Fusion Night",
    organizerId: "org_4", city: "Rajkot", venue: "Race Course Ground", poster: POSTER("e4"),
    startDate: "2026-10-18", endDate: "2026-10-19", nights: 2, category: "Dandiya", status: "draft",
    capacity: 4000, ticketsSold: 0, revenue: 0, matchScoreAvg: 0, isFeatured: false, accessibility: false,
    tiers: [tier("general", "General", 699, 0, 4000)],
  },
  {
    id: "e_5", title: "Soulbeats Sharad Poonam", subtitle: "Full-moon Finale",
    organizerId: "org_1", city: "Ahmedabad", venue: "GMDC Ground", poster: POSTER("e5"),
    startDate: "2026-10-25", endDate: "2026-10-25", nights: 1, category: "Garba", status: "soldout",
    capacity: 12000, ticketsSold: 12000, revenue: 5400000, matchScoreAvg: 91, isFeatured: true, accessibility: true,
    tiers: [
      tier("vip", "VIP", 2999, 2000, 2000),
      tier("couple", "Couple Pass", 1299, 5000, 5000),
      tier("general", "General", 699, 5000, 5000),
    ],
  },
  {
    id: "e_6", title: "Rangilo Closing Raas", subtitle: "Last Night Special",
    organizerId: "org_2", city: "Vadodara", venue: "Akota Stadium", poster: POSTER("e6"),
    startDate: "2025-10-11", endDate: "2025-10-19", nights: 9, category: "Navratri", status: "completed",
    capacity: 9000, ticketsSold: 8700, revenue: 6210000, matchScoreAvg: 86, isFeatured: false, accessibility: true,
    tiers: [tier("season", "Season Pass", 3299, 1400, 1500), tier("general", "General", 749, 7300, 7500)],
  },
  {
    id: "e_7", title: "Garba Galaxy Mega Night", subtitle: "Glow Garba · LED Arena",
    organizerId: "org_5", city: "Ahmedabad", venue: "Sabarmati Riverfront", poster: POSTER("e7"),
    startDate: "2026-10-14", endDate: "2026-10-16", nights: 3, category: "Garba", status: "draft",
    capacity: 6000, ticketsSold: 0, revenue: 0, matchScoreAvg: 0, isFeatured: false, accessibility: true,
    tiers: [tier("couple", "Couple Pass", 1299, 0, 2000), tier("general", "General", 749, 0, 4000)],
  },
  {
    id: "e_8", title: "Navratri Nights Grand Finale", subtitle: "Live Dhol · Celebrity Night",
    organizerId: "org_3", city: "Surat", venue: "VR Surat Grounds", poster: POSTER("e8"),
    startDate: "2026-10-17", endDate: "2026-10-19", nights: 3, category: "Navratri", status: "draft",
    capacity: 8000, ticketsSold: 0, revenue: 0, matchScoreAvg: 0, isFeatured: false, accessibility: false,
    tiers: [tier("vip", "VIP Lounge", 2999, 0, 1000), tier("couple", "Couple Pass", 1499, 0, 3000), tier("general", "General", 899, 0, 4000)],
  },
];

export const eventById = (id: string) => events.find((e) => e.id === id);
export const orgById = (id: string) => organizers.find((o) => o.id === id);

// Richer per-event content for the detail screen (mirrors the consumer app).
export interface EventExtras {
  description: string;
  lineup: string[];
  mapsLink: string;
}
export const eventExtras: Record<string, EventExtras> = {
  e_1: {
    description:
      "9 electric nights of authentic Garba under the Ahmedabad sky — live orchestra, a 200-ft dandiya arena, gourmet food court and India's safest event experience.",
    lineup: ["Aditya Gadhvi", "Kirtidan Gadhvi", "Geeta Rabari"],
    mapsLink: "https://maps.google.com/?q=GMDC+Ground+Ahmedabad",
  },
  e_2: {
    description: "Traditional no-DJ raas garba with a live orchestra. Pure beats, pure energy, every night.",
    lineup: ["Falguni Pathak", "Atul Purohit"],
    mapsLink: "https://maps.google.com/?q=Akota+Stadium+Vadodara",
  },
  e_3: {
    description: "Street-style, family-friendly garba in the heart of Surat with food stalls and kids' zones.",
    lineup: ["Aishwarya Majmudar", "Sachin-Jigar"],
    mapsLink: "https://maps.google.com/?q=VR+Surat",
  },
  e_4: {
    description: "Two nights of high-energy DJ-fusion dandiya in Rajkot.",
    lineup: ["DJ NYK", "Geeta Rabari"],
    mapsLink: "https://maps.google.com/?q=Race+Course+Ground+Rajkot",
  },
  e_5: {
    description: "The grand full-moon finale — one unforgettable night under Sharad Poonam.",
    lineup: ["Aditya Gadhvi"],
    mapsLink: "https://maps.google.com/?q=GMDC+Ground+Ahmedabad",
  },
  e_6: {
    description: "The closing-night special raas to wrap up Navratri in Vadodara.",
    lineup: ["Atul Purohit"],
    mapsLink: "https://maps.google.com/?q=Akota+Stadium+Vadodara",
  },
};
export const extrasFor = (id: string): EventExtras =>
  eventExtras[id] ?? { description: "", lineup: [], mapsLink: "" };

// --- Bookings ---------------------------------------------------------------
const names = ["Aarav Shah", "Diya Patel", "Vivaan Mehta", "Ananya Joshi", "Kabir Desai", "Isha Trivedi", "Arjun Modi", "Sara Bhatt", "Reyansh Vyas", "Myra Soni", "Dev Raval", "Aisha Kapadia"];
export const bookings: Booking[] = Array.from({ length: 24 }).map((_, i) => {
  const ev = events[i % 3];
  const tierObj = ev.tiers[i % ev.tiers.length];
  const statuses: Booking["status"][] = ["completed", "completed", "completed", "pending", "failed", "refunded"];
  return {
    id: `bk_${1000 + i}`,
    eventId: ev.id,
    userId: `u_${i}`,
    userName: names[i % names.length],
    tier: tierObj.name,
    qty: (i % 3) + 1,
    amount: tierObj.price * ((i % 3) + 1),
    method: (["upi", "card", "wallet", "netbanking"] as const)[i % 4],
    status: statuses[i % statuses.length],
    isGroup: i % 4 === 0,
    channel: (["app", "app", "web", "offline"] as const)[i % 4],
    createdAt: `2026-06-0${(i % 8) + 1}`,
  };
});

// --- Settlements (manual cheque payouts to organizers) ----------------------
// netPayable = grossSales − platformFee (6%) − refunds.
// An "advance" cheque is handed a few days before the event; the "final" cheque
// settles the balance once the event has finished.
export const settlements: Settlement[] = [
  { id: "st_1", organizerId: "org_1", eventTitle: "Soulbeats Navratri Mahotsav", grossSales: 9870000, platformFee: 592200, refunds: 38500, netPayable: 4500000, type: "advance", chequeNo: "CHQ-100482", scheduledDate: "2026-10-06", status: "cheque-issued" },
  { id: "st_2", organizerId: "org_1", eventTitle: "Soulbeats Navratri Mahotsav", grossSales: 9870000, platformFee: 592200, refunds: 38500, netPayable: 4739300, type: "final", scheduledDate: "2026-10-22", status: "pending" },
  { id: "st_3", organizerId: "org_2", eventTitle: "Rangilo Raas Garba", grossSales: 4120000, platformFee: 247200, refunds: 12000, netPayable: 1800000, type: "advance", chequeNo: "CHQ-100455", scheduledDate: "2026-10-06", status: "cleared" },
  { id: "st_4", organizerId: "org_3", eventTitle: "Surat Sheri Garba", grossSales: 3540000, platformFee: 212400, refunds: 5000, netPayable: 3322600, type: "final", scheduledDate: "2026-10-22", status: "pending" },
  { id: "st_5", organizerId: "org_5", eventTitle: "Garba Galaxy Night", grossSales: 1200000, platformFee: 72000, refunds: 60000, netPayable: 1068000, type: "final", scheduledDate: "2026-10-22", status: "on-hold" },
];

// --- Fraud / bot ------------------------------------------------------------
export const fraudSignals: FraudSignal[] = [
  { id: "fr_1", actor: "+91 98•••• 4412", signal: "120 booking attempts / 2 min", riskScore: 96, verdict: "blocked", device: "Headless Chrome", ip: "103.21.x.x", detectedAt: "2026-06-08 11:32" },
  { id: "fr_2", actor: "card •••• 7781", signal: "Velocity: 14 cards, 1 device", riskScore: 88, verdict: "flagged", device: "iPhone 15", ip: "49.36.x.x", detectedAt: "2026-06-08 10:51" },
  { id: "fr_3", actor: "u_8841", signal: "Disposable email + VPN", riskScore: 72, verdict: "review", device: "Pixel 8", ip: "185.220.x.x", detectedAt: "2026-06-08 09:14" },
  { id: "fr_4", actor: "+91 91•••• 0090", signal: "OTP retries x9", riskScore: 64, verdict: "review", device: "Android WebView", ip: "157.32.x.x", detectedAt: "2026-06-08 08:40" },
  { id: "fr_5", actor: "u_2210", signal: "Normal pattern", riskScore: 12, verdict: "cleared", device: "iPhone 14", ip: "49.37.x.x", detectedAt: "2026-06-08 08:05" },
];

// --- Parking ----------------------------------------------------------------
export const parkingZones: ParkingZone[] = [
  { id: "pk_1", name: "P1 — Main Car", type: "car", price: 150, total: 800, booked: 620, walkMin: 3 },
  { id: "pk_2", name: "P2 — Two-wheeler", type: "bike", price: 50, total: 1500, booked: 1340, walkMin: 5 },
  { id: "pk_3", name: "Valet Premium", type: "valet", price: 400, total: 120, booked: 98, walkMin: 1 },
  { id: "pk_4", name: "EV Charging Bay", type: "ev", price: 200, total: 60, booked: 22, walkMin: 4 },
];

// --- Live ground occupancy --------------------------------------------------
export const groundZones: GroundZone[] = [
  { id: "gz_1", name: "Dance Floor A", capacity: 4000, inside: 3680, status: "filling" },
  { id: "gz_2", name: "Dance Floor B", capacity: 4000, inside: 4000, status: "full" },
  { id: "gz_3", name: "VIP Lounge", capacity: 2500, inside: 1610, status: "open" },
  { id: "gz_4", name: "Food Court", capacity: 2000, inside: 1180, status: "open" },
  { id: "gz_5", name: "Stage Pit", capacity: 2500, inside: 2300, status: "filling" },
];

// --- Floor plan -------------------------------------------------------------
export const floorZones: FloorZone[] = [
  { id: "fz_1", name: "Main Stage", type: "stage", x: 32, y: 4, w: 36, h: 14 },
  { id: "fz_2", name: "Dance Floor A", type: "dance", x: 8, y: 22, w: 38, h: 30 },
  { id: "fz_3", name: "Dance Floor B", type: "dance", x: 54, y: 22, w: 38, h: 30 },
  { id: "fz_4", name: "VIP Lounge", type: "vip", x: 8, y: 56, w: 24, h: 18 },
  { id: "fz_5", name: "Food Court", type: "food", x: 38, y: 56, w: 24, h: 18 },
  { id: "fz_6", name: "Medical", type: "medical", x: 68, y: 56, w: 12, h: 10 },
  { id: "fz_7", name: "Restrooms", type: "restroom", x: 82, y: 56, w: 10, h: 10 },
  { id: "fz_8", name: "Gate 1", type: "exit", x: 2, y: 78, w: 14, h: 8 },
  { id: "fz_9", name: "Gate 2", type: "exit", x: 44, y: 78, w: 14, h: 8 },
  { id: "fz_10", name: "Parking", type: "parking", x: 64, y: 70, w: 30, h: 16 },
];

// --- Buddy / vibe (moderation) ---------------------------------------------
export const buddies: BuddyProfile[] = [
  { id: "bd_1", name: "Aarav Shah", age: 24, city: "Ahmedabad", matchScore: 92, verified: true, reports: 0, status: "approved" },
  { id: "bd_2", name: "Diya Patel", age: 22, city: "Vadodara", matchScore: 88, verified: true, reports: 0, status: "approved" },
  { id: "bd_3", name: "Unknown_9921", age: 0, city: "—", matchScore: 31, verified: false, reports: 4, status: "flagged" },
  { id: "bd_4", name: "Kabir Desai", age: 27, city: "Surat", matchScore: 76, verified: false, reports: 1, status: "pending" },
  { id: "bd_5", name: "Spam Bot 22", age: 0, city: "—", matchScore: 8, verified: false, reports: 12, status: "removed" },
];

// --- Stories ----------------------------------------------------------------
export const stories: Story[] = [
  { id: "st_1", author: "Diya Patel", eventTitle: "Soulbeats Navratri Mahotsav", thumb: POSTER("st1"), type: "video", views: 12400, likes: 3200, reports: 0, status: "approved", createdAt: "2026-06-08 21:00" },
  { id: "st_2", author: "Vivaan Mehta", eventTitle: "Rangilo Raas Garba", thumb: POSTER("st2"), type: "image", views: 5400, likes: 1100, reports: 0, status: "approved", createdAt: "2026-06-08 20:30" },
  { id: "st_3", author: "anon_44", eventTitle: "Surat Sheri Garba", thumb: POSTER("st3"), type: "image", views: 220, likes: 4, reports: 7, status: "flagged", createdAt: "2026-06-08 20:10" },
  { id: "st_4", author: "Isha Trivedi", eventTitle: "Soulbeats Navratri Mahotsav", thumb: POSTER("st4"), type: "video", views: 9800, likes: 2600, reports: 1, status: "pending", createdAt: "2026-06-08 19:55" },
];

// --- Chat groups ------------------------------------------------------------
export const chatGroups: ChatGroup[] = [
  { id: "cg_1", eventTitle: "Soulbeats Navratri Mahotsav", members: 1840, messages: 24500, flagged: 3, lastActive: "2m ago", status: "active" },
  { id: "cg_2", eventTitle: "Rangilo Raas Garba", members: 920, messages: 9800, flagged: 0, lastActive: "12m ago", status: "active" },
  { id: "cg_3", eventTitle: "Surat Sheri Garba", members: 640, messages: 5400, flagged: 1, lastActive: "1h ago", status: "active" },
  { id: "cg_4", eventTitle: "Garba Galaxy Night", members: 210, messages: 1200, flagged: 9, lastActive: "3d ago", status: "muted" },
];

// --- Reviews ----------------------------------------------------------------
export const reviews: Review[] = [
  { id: "rv_1", author: "Ananya Joshi", eventTitle: "Rangilo Closing Raas", rating: 5, text: "Best traditional garba, sound was crisp!", verified: true, status: "approved", createdAt: "2025-10-20" },
  { id: "rv_2", author: "Arjun Modi", eventTitle: "Rangilo Closing Raas", rating: 4, text: "Great vibe but parking was chaotic.", verified: true, status: "approved", createdAt: "2025-10-20" },
  { id: "rv_3", author: "fake_user", eventTitle: "Rangilo Closing Raas", rating: 1, text: "Spam link → bit.ly/xyz", verified: false, status: "flagged", createdAt: "2025-10-21" },
  { id: "rv_4", author: "Sara Bhatt", eventTitle: "Rangilo Closing Raas", rating: 5, text: "Loved the live orchestra night.", verified: true, status: "pending", createdAt: "2025-10-21" },
];

// --- Gallery ----------------------------------------------------------------
export const galleries: GalleryAlbum[] = [
  { id: "ga_1", eventTitle: "Rangilo Closing Raas", cover: POSTER("ga1"), photos: 1240, downloads: 8600, faceTagged: true, status: "published" },
  { id: "ga_2", eventTitle: "Soulbeats Sharad Poonam", cover: POSTER("ga2"), photos: 980, downloads: 5400, faceTagged: true, status: "processing" },
  { id: "ga_3", eventTitle: "Surat Sheri Garba", cover: POSTER("ga3"), photos: 320, downloads: 0, faceTagged: false, status: "draft" },
];

// --- Interest DNA -----------------------------------------------------------
export const dnaSegments: DnaSegment[] = [
  { type: "The Traditionalist", share: 34, traits: ["Live orchestra", "No-DJ", "Family"], topCategory: "Raas Garba" },
  { type: "The Night Owl", share: 26, traits: ["DJ fusion", "Late nights", "Crowd"], topCategory: "Dandiya" },
  { type: "The Social Butterfly", share: 22, traits: ["Group", "Buddy match", "Stories"], topCategory: "Navratri" },
  { type: "The Premium Reveler", share: 18, traits: ["VIP", "Valet", "Lounge"], topCategory: "VIP Nights" },
];

// --- Time series ------------------------------------------------------------
export const salesSeries: SeriesPoint[] = [
  { label: "Mon", value: 420000 },
  { label: "Tue", value: 510000 },
  { label: "Wed", value: 680000 },
  { label: "Thu", value: 740000 },
  { label: "Fri", value: 1120000 },
  { label: "Sat", value: 1680000 },
  { label: "Sun", value: 1340000 },
];

export const liveAnalytics: MultiPoint[] = Array.from({ length: 12 }).map((_, i) => ({
  label: `${i * 2}:00`,
  attendees: 800 + Math.round(Math.sin(i / 2) * 600) + i * 180,
  scans: 600 + Math.round(Math.cos(i / 3) * 400) + i * 150,
}));

export const demandSeries: MultiPoint[] = [
  { label: "T-14d", actual: 1200, predicted: 1180 },
  { label: "T-12d", actual: 1900, predicted: 1850 },
  { label: "T-10d", actual: 2600, predicted: 2700 },
  { label: "T-8d", actual: 3800, predicted: 3900 },
  { label: "T-6d", actual: 5200, predicted: 5400 },
  { label: "T-4d", actual: 7100, predicted: 7600 },
  { label: "T-2d", actual: 9200, predicted: 10200 },
  { label: "T-0", actual: 11240, predicted: 13500 },
];

// --- Dynamic pricing --------------------------------------------------------
export const priceSuggestions: PriceSuggestion[] = [
  { id: "ps_1", eventTitle: "Soulbeats Navratri Mahotsav", tier: "Couple Pass", current: 1499, suggested: 1799, reason: "78% sold, 6 days out — demand surge", demandIndex: 86, uplift: 270000 },
  { id: "ps_2", eventTitle: "Soulbeats Navratri Mahotsav", tier: "Stag Pass", current: 999, suggested: 1199, reason: "Stag:Female ratio skewed, throttle stag", demandIndex: 71, uplift: 176000 },
  { id: "ps_3", eventTitle: "Rangilo Raas Garba", tier: "Female Pass", current: 499, suggested: 449, reason: "Boost female ratio for balance", demandIndex: 40, uplift: -22000 },
  { id: "ps_4", eventTitle: "Surat Sheri Garba", tier: "General", current: 599, suggested: 699, reason: "92% sold — near capacity", demandIndex: 94, uplift: 120000 },
];

// --- AI marketing -----------------------------------------------------------
export const campaignAssets: CampaignAsset[] = [
  { id: "ca_1", channel: "instagram", headline: "9 Nights. 1 Beat. 🔥", body: "Soulbeats Navratri Mahotsav — season passes going fast. Tap to grab yours.", ctr: 4.8, status: "live" },
  { id: "ca_2", channel: "whatsapp", headline: "Your squad is going 👀", body: "6 of your friends booked Day 3. Don't miss the garba. Couple passes from ₹1499.", ctr: 9.2, status: "live" },
  { id: "ca_3", channel: "push", headline: "Gates open in 2 hours", body: "Beat the rush — pre-book parking & skip the queue tonight.", ctr: 6.1, status: "scheduled" },
  { id: "ca_4", channel: "email", headline: "Sharad Poonam — Full Moon Finale", body: "The grand finale is almost sold out. Last VIP tables remaining.", ctr: 2.4, status: "draft" },
];

// --- Dashboard notifications ------------------------------------------------
export type DashNotificationKind = "booking" | "refund" | "sos" | "payout" | "fraud" | "system";
export interface DashNotification {
  id: string;
  kind: DashNotificationKind;
  title: string;
  body: string;
  time: string;
  unread: boolean;
  href: string;
}

export const dashNotifications: DashNotification[] = [
  { id: "n_1", kind: "sos", title: "Active SOS — Dance Floor B", body: "Isha Trivedi raised a medical alert. Dispatch now.", time: "2m ago", unread: true, href: "/sos" },
  { id: "n_3", kind: "refund", title: "2 refunds awaiting approval", body: "Kabir Desai & Myra Soni requested instant refunds.", time: "24m ago", unread: true, href: "/refunds" },
  { id: "n_4", kind: "booking", title: "Sales milestone", body: "Soulbeats Navratri Mahotsav crossed ₹98L revenue.", time: "1h ago", unread: false, href: "/analytics" },
  { id: "n_5", kind: "payout", title: "Payout scheduled", body: "70% tranche (₹92.7L) releases on Jun 11.", time: "3h ago", unread: false, href: "/payouts" },
  { id: "n_6", kind: "system", title: "Sell-out forecast", body: "Soulbeats Navratri Mahotsav is on track to sell out by Oct 16.", time: "5h ago", unread: false, href: "/analytics" },
];

// Auth is fully backend-driven now (organizers + superadmin authenticate via
// the real Hono API — see hooks/use-auth). No mock accounts here.

// --- Formatters -------------------------------------------------------------
export const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export const compactInr = (n: number) => {
  if (Math.abs(n) >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`;
  if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
  if (Math.abs(n) >= 1000) return `₹${(n / 1000).toFixed(1)}K`;
  return `₹${n}`;
};

// `num` is a real formatter, not mock data — it now lives in lib/utils. Re-exported
// here only so the pages still importing it from this module keep working.
export { num } from "./utils";
