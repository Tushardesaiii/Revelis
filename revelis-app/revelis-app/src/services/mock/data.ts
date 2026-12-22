import type {
  User,
  Event,
  Venue,
  Ticket,
  Booking,
  Review,
  WalletTransaction,
  Notification,
  EventStory,
  ChatMessage,
  GarbaBuddy,
  ParkingZone,
  PassType,
  SOSAlert,
  RefundRequest,
  OrganizerDashboard,
} from '@/types';
import { POSTERS } from './images';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Real (free, public) profile photos so avatars look like actual people.
// pravatar keys off the seed, so each user gets a stable, unique face.
const avatar = (seed: string) =>
  `https://i.pravatar.cc/300?u=${encodeURIComponent(seed)}`;

// User-generated content (stories, gallery, review snaps) — random real-looking
// photos. Event posters & artist photos come from bundled assets (see ./images).
const eventImg = (seed: string) =>
  `https://picsum.photos/seed/${seed}/800/400`;

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export const CURRENT_USER_ID = 'u1';

export const mockUsers: User[] = [
  {
    id: 'u1',
    name: 'Arjun Patel',
    phone: '+919876543210',
    email: 'arjun@revelis.app',
    avatar: avatar('arjun'),
    city: 'Ahmedabad',
    interests: ['garba', 'music', 'comedy', 'sports'],
    dna: {
      categories: ['garba', 'music', 'comedy'],
      socialVibe: 'extrovert',
      energyLevel: 'high-energy',
      budgetRange: 'mid',
      groupSize: 'small-group',
      result: { type: 'The Night Owl', traits: ['social', 'energetic', 'spontaneous'] },
    },
    isVerified: true,
    isOrganizer: false,
    createdAt: '2024-06-15T10:00:00Z',
  },
  {
    id: 'u2',
    name: 'Riya Shah',
    phone: '+919812345678',
    email: 'riya@mail.com',
    avatar: avatar('riya'),
    city: 'Ahmedabad',
    interests: ['garba', 'art', 'food'],
    dna: null,
    isVerified: true,
    isOrganizer: false,
    createdAt: '2024-07-01T08:30:00Z',
  },
  {
    id: 'u3',
    name: 'Karan Mehta',
    phone: '+919823456789',
    email: 'karan@mail.com',
    avatar: avatar('karan'),
    city: 'Ahmedabad',
    interests: ['music', 'EDM', 'sports'],
    dna: null,
    isVerified: true,
    isOrganizer: false,
    createdAt: '2024-07-10T14:00:00Z',
  },
  {
    id: 'u4',
    name: 'Neha Desai',
    phone: '+919834567890',
    email: 'neha@mail.com',
    avatar: avatar('neha'),
    city: 'Surat',
    interests: ['garba', 'comedy', 'family'],
    dna: null,
    isVerified: true,
    isOrganizer: false,
    createdAt: '2024-07-20T11:00:00Z',
  },
  {
    id: 'u5',
    name: 'Harsh Joshi',
    phone: '+919845678901',
    email: 'harsh@mail.com',
    avatar: avatar('harsh'),
    city: 'Ahmedabad',
    interests: ['comedy', 'music', 'sports'],
    dna: null,
    isVerified: false,
    isOrganizer: false,
    createdAt: '2024-08-01T09:00:00Z',
  },
  {
    id: 'u6',
    name: 'Palak Trivedi',
    phone: '+919856789012',
    email: 'palak@mail.com',
    avatar: avatar('palak'),
    city: 'Ahmedabad',
    interests: ['garba', 'art', 'food'],
    dna: null,
    isVerified: true,
    isOrganizer: false,
    createdAt: '2024-08-10T16:00:00Z',
  },
  {
    id: 'u7',
    name: 'Dhruv Raval',
    phone: '+919867890123',
    email: 'dhruv@mail.com',
    avatar: avatar('dhruv'),
    city: 'Vadodara',
    interests: ['music', 'EDM', 'sports'],
    dna: null,
    isVerified: true,
    isOrganizer: true,
    createdAt: '2024-05-01T12:00:00Z',
  },
  {
    id: 'u8',
    name: 'Aishwarya Nair',
    phone: '+919878901234',
    email: 'aishwarya@mail.com',
    avatar: avatar('aishwarya'),
    city: 'Ahmedabad',
    interests: ['garba', 'music', 'comedy'],
    dna: null,
    isVerified: true,
    isOrganizer: false,
    createdAt: '2024-08-20T13:00:00Z',
  },
  {
    id: 'u9',
    name: 'Kunal Bhatt',
    phone: '+919889012345',
    email: 'kunal@mail.com',
    avatar: avatar('kunal'),
    city: 'Rajkot',
    interests: ['sports', 'comedy', 'family'],
    dna: null,
    isVerified: true,
    isOrganizer: true,
    createdAt: '2024-06-01T10:00:00Z',
  },
];

// ---------------------------------------------------------------------------
// Venues
// ---------------------------------------------------------------------------

export const mockVenues: Venue[] = [
  {
    id: 'v1',
    name: 'GMDC Ground',
    address: 'University Area, GMDC Ground, Ahmedabad 380015',
    city: 'Ahmedabad',
    lat: 23.0396,
    lng: 72.5537,
    capacity: 25000,
    amenities: ['parking', 'food-court', 'restrooms', 'medical', 'wheelchair-access'],
    parkingZones: [],
    gates: ['Gate A - North', 'Gate B - South', 'Gate C - VIP'],
    accessibility: ['wheelchair-ramps', 'sign-language', 'dedicated-seating'],
  },
  {
    id: 'v2',
    name: 'Narendra Modi Stadium',
    address: 'Motera, Sabarmati, Ahmedabad 380005',
    city: 'Ahmedabad',
    lat: 23.0916,
    lng: 72.5959,
    capacity: 132000,
    amenities: ['parking', 'food-court', 'restrooms', 'medical', 'atm', 'ev-charging'],
    parkingZones: [],
    gates: ['Gate 1 - Main', 'Gate 2 - East', 'Gate 3 - West', 'Gate 4 - VIP'],
    accessibility: ['wheelchair-ramps', 'dedicated-seating', 'hearing-loop'],
  },
  {
    id: 'v3',
    name: 'EKA Arena by TransStadia',
    address: 'Kankaria Lake Front, Maninagar, Ahmedabad 380008',
    city: 'Ahmedabad',
    lat: 23.0069,
    lng: 72.5979,
    capacity: 20000,
    amenities: ['parking', 'food-court', 'restrooms', 'medical'],
    parkingZones: [],
    gates: ['Main Entrance', 'VIP Entrance'],
    accessibility: ['wheelchair-ramps', 'dedicated-seating'],
  },
  {
    id: 'v4',
    name: 'The Habitat',
    address: 'CG Road, Navrangpura, Ahmedabad 380009',
    city: 'Ahmedabad',
    lat: 23.0312,
    lng: 72.5603,
    capacity: 400,
    amenities: ['food-court', 'restrooms', 'bar'],
    parkingZones: [],
    gates: ['Main Entrance'],
    accessibility: ['wheelchair-ramps'],
  },
  {
    id: 'v5',
    name: 'Rajpath Club',
    address: 'Rajpath Rangoli Rd, Bodakdev, Ahmedabad 380054',
    city: 'Ahmedabad',
    lat: 23.0362,
    lng: 72.5073,
    capacity: 8000,
    amenities: ['parking', 'food-court', 'restrooms', 'pool', 'medical'],
    parkingZones: [],
    gates: ['Gate 1 - Main', 'Gate 2 - Members'],
    accessibility: ['wheelchair-ramps', 'dedicated-seating'],
  },
  {
    id: 'v6',
    name: 'Karnavati Club',
    address: 'SG Highway, Ahmedabad 380015',
    city: 'Ahmedabad',
    lat: 23.0281,
    lng: 72.5068,
    capacity: 5000,
    amenities: ['parking', 'food-court', 'restrooms', 'bar'],
    parkingZones: [],
    gates: ['Main Gate', 'Side Gate'],
    accessibility: ['wheelchair-ramps'],
  },
  {
    id: 'v7',
    name: 'PVR INOX Acropolis',
    address: 'Acropolis Mall, Thaltej, Ahmedabad 380059',
    city: 'Ahmedabad',
    lat: 23.0455,
    lng: 72.5012,
    capacity: 300,
    amenities: ['food-court', 'restrooms', 'parking'],
    parkingZones: [],
    gates: ['Mall Entrance'],
    accessibility: ['wheelchair-ramps', 'hearing-loop'],
  },
];

// ---------------------------------------------------------------------------
// Parking Zones
// ---------------------------------------------------------------------------

export const mockParkingZones: ParkingZone[] = [
  { id: 'pz1', venueId: 'v1', name: 'Zone A - Car', type: 'car', price: 200, availability: 340, walkTime: 3, gateProximity: 'Gate A - North' },
  { id: 'pz2', venueId: 'v1', name: 'Zone B - Bike', type: 'bike', price: 50, availability: 800, walkTime: 5, gateProximity: 'Gate B - South' },
  { id: 'pz3', venueId: 'v1', name: 'Valet', type: 'valet', price: 500, availability: 50, walkTime: 1, gateProximity: 'Gate C - VIP' },
  { id: 'pz4', venueId: 'v2', name: 'Lot P1 - Car', type: 'car', price: 300, availability: 2000, walkTime: 7, gateProximity: 'Gate 1 - Main' },
  { id: 'pz5', venueId: 'v2', name: 'Lot P2 - Bike', type: 'bike', price: 100, availability: 5000, walkTime: 10, gateProximity: 'Gate 2 - East' },
  { id: 'pz6', venueId: 'v2', name: 'EV Charging', type: 'ev', price: 400, availability: 20, walkTime: 5, gateProximity: 'Gate 1 - Main' },
  { id: 'pz7', venueId: 'v3', name: 'Basement - Car', type: 'car', price: 250, availability: 500, walkTime: 2, gateProximity: 'Main Entrance' },
  { id: 'pz8', venueId: 'v5', name: 'Club Parking', type: 'car', price: 150, availability: 200, walkTime: 2, gateProximity: 'Gate 1 - Main' },
  { id: 'pz9', venueId: 'v6', name: 'Member Lot', type: 'car', price: 100, availability: 150, walkTime: 3, gateProximity: 'Main Gate' },
];

// Attach parking zones to venues
mockVenues.forEach((v) => {
  v.parkingZones = mockParkingZones.filter((pz) => pz.venueId === v.id);
});

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export const mockEvents: Event[] = []; // dummy events removed — app uses real backend events only

// ---------------------------------------------------------------------------
// Pass Types
// ---------------------------------------------------------------------------

export const mockPassTypes: PassType[] = [
  // Neon Garba Nights
  { id: 'pt1', eventId: 'e1', name: 'General', price: 799, description: 'Ground access for one night', perks: ['Ground access', 'Complimentary water'], maxQuantity: 10, available: 4200 },
  { id: 'pt2', eventId: 'e1', name: 'Silver', price: 1499, description: 'Elevated platform + food coupon', perks: ['Elevated platform', '₹200 food coupon', 'Priority entry'], maxQuantity: 6, available: 1500 },
  { id: 'pt3', eventId: 'e1', name: 'Gold VIP', price: 2999, description: 'VIP lounge with premium amenities', perks: ['VIP lounge', 'Unlimited food', 'Artist meet & greet', 'Valet parking'], maxQuantity: 4, available: 300 },

  // Moonlight Garba Fest
  { id: 'pt4', eventId: 'e2', name: 'General', price: 499, description: 'General admission', perks: ['Ground access'], maxQuantity: 10, available: 3000 },
  { id: 'pt5', eventId: 'e2', name: 'Premium', price: 999, description: 'Premium seating and food', perks: ['Premium seating', '₹150 food coupon'], maxQuantity: 6, available: 800 },

  // Shreeji Garba Utsav
  { id: 'pt6', eventId: 'e3', name: 'Standard', price: 599, description: 'Club ground access', perks: ['Ground access', 'Parking included'], maxQuantity: 8, available: 2000 },
  { id: 'pt7', eventId: 'e3', name: 'VIP', price: 1999, description: 'VIP area with premium perks', perks: ['VIP area', 'Premium food', 'Complimentary drinks'], maxQuantity: 4, available: 400 },

  // United Garba Festival
  { id: 'pt8', eventId: 'e4', name: 'General', price: 699, description: 'General admission', perks: ['Ground access'], maxQuantity: 10, available: 2500 },

  // Arijit Singh
  { id: 'pt9', eventId: 'e5', name: 'Silver', price: 1499, description: 'Upper tier seating', perks: ['Assigned seat', 'Binoculars rental'], maxQuantity: 8, available: 15000 },
  { id: 'pt10', eventId: 'e5', name: 'Gold', price: 3499, description: 'Lower tier, closer to stage', perks: ['Lower tier seat', 'Snack box'], maxQuantity: 6, available: 8000 },
  { id: 'pt11', eventId: 'e5', name: 'Diamond', price: 7999, description: 'Front row & backstage access', perks: ['Front row', 'Backstage access', 'Artist photo-op', 'Dinner'], maxQuantity: 2, available: 200 },

  // Zakir Khan
  { id: 'pt12', eventId: 'e6', name: 'Standard', price: 799, description: 'General admission', perks: ['Assigned seat'], maxQuantity: 4, available: 200 },
  { id: 'pt13', eventId: 'e6', name: 'Front Row', price: 1499, description: 'Front two rows', perks: ['Front row seat', 'Meet & greet'], maxQuantity: 2, available: 30 },

  // EDM Night
  { id: 'pt14', eventId: 'e7', name: 'GA', price: 999, description: 'General admission standing', perks: ['Standing area', 'Glow bands'], maxQuantity: 8, available: 5000 },
  { id: 'pt15', eventId: 'e7', name: 'VIP Pit', price: 2499, description: 'VIP pit near stage', perks: ['VIP pit', 'Free bar', 'Priority entry'], maxQuantity: 4, available: 500 },

  // Comedy Club Night
  { id: 'pt16', eventId: 'e8', name: 'Standard', price: 599, description: 'Seat + 1 drink', perks: ['Assigned seat', '1 complimentary drink'], maxQuantity: 4, available: 80 },

  // Family Movie Night
  { id: 'pt17', eventId: 'e9', name: 'Single', price: 250, description: 'One seat', perks: ['Seat', 'Popcorn'], maxQuantity: 10, available: 100 },
  { id: 'pt18', eventId: 'e9', name: 'Family 4-Pack', price: 800, description: '4 seats at a discount', perks: ['4 seats', 'Popcorn + drinks'], maxQuantity: 2, available: 25 },

  // IPL Screening
  { id: 'pt19', eventId: 'e10', name: 'General', price: 150, description: 'Lawn seating', perks: ['Lawn seating'], maxQuantity: 10, available: 500 },
  { id: 'pt20', eventId: 'e10', name: 'Lounge', price: 500, description: 'Couch + table', perks: ['Lounge seating', 'Table service'], maxQuantity: 4, available: 60 },
];

// ---------------------------------------------------------------------------
// Bookings & Tickets
// ---------------------------------------------------------------------------

export const mockTickets: Ticket[] = [
  {
    id: 't1',
    eventId: 'e1',
    userId: 'u1',
    passType: 'pt2',
    passName: 'Silver',
    price: 1499,
    quantity: 2,
    gate: 'Gate A - North',
    seat: 'Platform B - Row 3',
    parkingZone: 'pz1',
    qrToken: 'qr_t1_abc123def',
    isOfflineReady: false,
    bookingId: 'b1',
    status: 'active',
    createdAt: '2025-09-20T14:30:00Z',
  },
  {
    id: 't2',
    eventId: 'e5',
    userId: 'u1',
    passType: 'pt10',
    passName: 'Gold',
    price: 3499,
    quantity: 1,
    gate: 'Gate 4 - VIP',
    seat: 'Section C - Seat 42',
    parkingZone: 'pz4',
    qrToken: 'qr_t2_xyz789ghi',
    isOfflineReady: true,
    bookingId: 'b2',
    status: 'active',
    createdAt: '2025-09-18T10:00:00Z',
  },
  {
    id: 't3',
    eventId: 'e6',
    userId: 'u1',
    passType: 'pt12',
    passName: 'Standard',
    price: 799,
    quantity: 2,
    gate: 'Main Entrance',
    seat: 'Row D - Seats 7,8',
    parkingZone: '',
    qrToken: 'qr_t3_jkl456mno',
    isOfflineReady: false,
    bookingId: 'b3',
    status: 'active',
    createdAt: '2025-10-01T16:45:00Z',
  },
];

export const mockBookings: Booking[] = [
  {
    id: 'b1',
    userId: 'u1',
    eventId: 'e1',
    tickets: [mockTickets[0]],
    totalAmount: 3198,
    walletUsed: 200,
    paymentMethod: 'upi',
    paymentStatus: 'completed',
    idempotencyKey: 'idem_b1_001',
    createdAt: '2025-09-20T14:30:00Z',
  },
  {
    id: 'b2',
    userId: 'u1',
    eventId: 'e5',
    tickets: [mockTickets[1]],
    totalAmount: 3799,
    walletUsed: 0,
    paymentMethod: 'card',
    paymentStatus: 'completed',
    idempotencyKey: 'idem_b2_002',
    createdAt: '2025-09-18T10:00:00Z',
  },
  {
    id: 'b3',
    userId: 'u1',
    eventId: 'e6',
    tickets: [mockTickets[2]],
    totalAmount: 1598,
    walletUsed: 0,
    paymentMethod: 'upi',
    paymentStatus: 'completed',
    idempotencyKey: 'idem_b3_003',
    createdAt: '2025-10-01T16:45:00Z',
  },
];

// ---------------------------------------------------------------------------
// Wallet Transactions
// ---------------------------------------------------------------------------

export const mockWalletTransactions: WalletTransaction[] = [
  { id: 'wt1', userId: 'u1', type: 'credit', amount: 500, description: 'Added via UPI', relatedBookingId: '', createdAt: '2025-09-15T09:00:00Z' },
  { id: 'wt2', userId: 'u1', type: 'debit', amount: 200, description: 'Used for Neon Garba booking', relatedBookingId: 'b1', createdAt: '2025-09-20T14:30:00Z' },
  { id: 'wt3', userId: 'u1', type: 'cashback', amount: 150, description: 'Cashback on first booking', relatedBookingId: 'b1', createdAt: '2025-09-20T14:31:00Z' },
  { id: 'wt4', userId: 'u1', type: 'credit', amount: 1000, description: 'Added via UPI', relatedBookingId: '', createdAt: '2025-09-25T12:00:00Z' },
  { id: 'wt5', userId: 'u1', type: 'debit', amount: 300, description: 'Sent to Riya Shah', relatedBookingId: '', createdAt: '2025-09-28T18:00:00Z' },
];

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export const mockNotifications: Notification[] = [
  { id: 'n1', type: 'booking', title: 'Booking Confirmed', body: 'Your Neon Garba Nights tickets are confirmed. 2x Silver passes.', icon: 'ticket', actionUrl: '/bookings/b1', isRead: true, createdAt: '2025-09-20T14:31:00Z' },
  { id: 'n2', type: 'social', title: 'Riya is going!', body: 'Riya Shah is also attending Neon Garba Nights. Say hi!', icon: 'users', actionUrl: '/events/e1', isRead: false, createdAt: '2025-09-22T10:00:00Z' },
  { id: 'n3', type: 'promo', title: '20% off EDM Night', body: 'Use code BASS20 for 20% off EDM Night ft. Ritviz. Limited seats!', icon: 'percent', actionUrl: '/events/e7', isRead: false, createdAt: '2025-10-10T08:00:00Z' },
  { id: 'n4', type: 'reminder', title: 'Zakir Khan Tomorrow', body: 'Your show is tomorrow at 8 PM. Don\'t forget your tickets!', icon: 'clock', actionUrl: '/bookings/b3', isRead: false, createdAt: '2025-10-14T18:00:00Z' },
  { id: 'n5', type: 'safety', title: 'Safety Tip', body: 'Share your live location with trusted contacts before heading to the event.', icon: 'shield', actionUrl: '/safety', isRead: false, createdAt: '2025-10-04T17:00:00Z' },
  { id: 'n6', type: 'system', title: 'App Update Available', body: 'Revelis v2.1 is out with faster ticket scanning and group booking improvements.', icon: 'download', actionUrl: '', isRead: false, createdAt: '2025-10-12T09:00:00Z' },
];

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------

export const mockReviews: Review[] = [
  { id: 'r1', userId: 'u2', eventId: 'e1', rating: 5, text: 'Best garba experience in Ahmedabad. The neon setup was unreal!', photos: [eventImg('review-1')], isVerified: true, categories: { crowd: 5, sound: 5, safety: 4, parking: 3, value: 5 }, createdAt: '2024-10-14T08:00:00Z' },
  { id: 'r2', userId: 'u3', eventId: 'e1', rating: 4, text: 'Amazing energy but parking was a mess. Plan to arrive early.', photos: [], isVerified: true, categories: { crowd: 5, sound: 4, safety: 4, parking: 2, value: 4 }, createdAt: '2024-10-14T10:00:00Z' },
  { id: 'r3', userId: 'u4', eventId: 'e2', rating: 5, text: 'Perfect for families. Loved the acoustic garba sets.', photos: [eventImg('review-3')], isVerified: true, categories: { crowd: 4, sound: 5, safety: 5, parking: 4, value: 5 }, createdAt: '2024-10-12T09:00:00Z' },
  { id: 'r4', userId: 'u8', eventId: 'e5', rating: 5, text: 'Arijit live is a spiritual experience. Worth every rupee.', photos: [eventImg('review-4'), eventImg('review-4b')], isVerified: true, categories: { crowd: 5, sound: 5, safety: 5, parking: 4, value: 4 }, createdAt: '2024-09-29T08:00:00Z' },
  { id: 'r5', userId: 'u5', eventId: 'e6', rating: 4, text: 'Zakir was hilarious as always. Venue was too small for the crowd though.', photos: [], isVerified: true, categories: { crowd: 3, sound: 4, safety: 4, parking: 3, value: 4 }, createdAt: '2024-10-16T12:00:00Z' },
  { id: 'r6', userId: 'u6', eventId: 'e1', rating: 5, text: 'Kirtidan Gadhvi night was absolute fire. VIP lounge was worth the upgrade.', photos: [eventImg('review-6')], isVerified: true, categories: { crowd: 5, sound: 5, safety: 5, parking: 4, value: 5 }, createdAt: '2024-10-13T11:00:00Z' },
];

// ---------------------------------------------------------------------------
// Stories
// ---------------------------------------------------------------------------

// Stories are never seeded with example data — an event has a story only once one
// is genuinely uploaded (via the event dashboard). Kept as an empty export so the
// mock story service still type-checks without inventing placeholder stories.
export const mockStories: EventStory[] = [];

// ---------------------------------------------------------------------------
// Chat Messages
// ---------------------------------------------------------------------------

export const mockChatMessages: ChatMessage[] = [
  { id: 'cm1', groupId: 'g1', userId: 'u1', text: 'Who\'s coming for Neon Garba opening night?', type: 'text', createdAt: '2025-09-25T10:00:00Z' },
  { id: 'cm2', groupId: 'g1', userId: 'u2', text: 'I\'m in! Got my silver pass 🎉', type: 'text', createdAt: '2025-09-25T10:05:00Z' },
  { id: 'cm3', groupId: 'g1', userId: 'u3', text: 'Same. Should we get matching outfits?', type: 'text', createdAt: '2025-09-25T10:08:00Z' },
  { id: 'cm4', groupId: 'g1', userId: 'u1', text: 'Absolutely. Let\'s meet at Law Garden for shopping this weekend.', type: 'text', createdAt: '2025-09-25T10:12:00Z' },
  { id: 'cm5', groupId: 'g1', userId: 'system', text: 'Palak Trivedi was invited to the group', type: 'system', createdAt: '2025-09-26T14:00:00Z' },
];

// ---------------------------------------------------------------------------
// Garba Buddies
// ---------------------------------------------------------------------------

export const mockGarbaBuddies: GarbaBuddy[] = [
  { id: 'gb1', userId: 'u2', name: 'Riya Shah', age: 24, city: 'Ahmedabad', avatar: avatar('riya'), bio: 'Garba enthusiast & foodie. Looking for a squad for Navratri!', interests: ['garba', 'food', 'art'], matchScore: 92, personalityTags: ['social', 'creative', 'chill'], isVerified: true, privacyLevel: 'public' },
  { id: 'gb2', userId: 'u6', name: 'Palak Trivedi', age: 22, city: 'Ahmedabad', avatar: avatar('palak'), bio: 'First Navratri in the city. Want to find cool people to garba with.', interests: ['garba', 'music', 'photography'], matchScore: 88, personalityTags: ['adventurous', 'energetic', 'friendly'], isVerified: true, privacyLevel: 'public' },
  { id: 'gb3', userId: 'u8', name: 'Aishwarya Nair', age: 26, city: 'Ahmedabad', avatar: avatar('aishwarya'), bio: 'Music lover, garba dancer. Let\'s match the rhythm!', interests: ['garba', 'music', 'dance'], matchScore: 85, personalityTags: ['passionate', 'social', 'creative'], isVerified: true, privacyLevel: 'friends' },
  { id: 'gb4', userId: 'u4', name: 'Neha Desai', age: 25, city: 'Surat', avatar: avatar('neha'), bio: 'Traveling to Ahmedabad for Navratri. Need a local garba crew!', interests: ['garba', 'travel', 'comedy'], matchScore: 78, personalityTags: ['fun', 'spontaneous', 'explorer'], isVerified: true, privacyLevel: 'public' },
];

// ---------------------------------------------------------------------------
// Refund Requests
// ---------------------------------------------------------------------------

export const mockRefundRequests: RefundRequest[] = [
  {
    id: 'ref1',
    bookingId: 'b3',
    amount: 1598,
    reason: 'Schedule conflict',
    refundTo: 'wallet',
    status: 'requested',
    timeline: [
      { label: 'Refund Requested', date: '2025-10-02T10:00:00Z', completed: true },
      { label: 'Under Review', date: '', completed: false },
      { label: 'Processed', date: '', completed: false },
      { label: 'Credited', date: '', completed: false },
    ],
  },
];

// ---------------------------------------------------------------------------
// SOS Alerts
// ---------------------------------------------------------------------------

export const mockSOSAlerts: SOSAlert[] = [];

// ---------------------------------------------------------------------------
// Trusted Contacts
// ---------------------------------------------------------------------------

export const mockTrustedContacts: Array<{ userId: string; contacts: Array<{ name: string; relation?: string; phone: string }> }> = [
  {
    userId: 'u1',
    contacts: [
      { name: 'Mom', relation: 'Mother', phone: '+919800000001' },
      { name: 'Karan Mehta', relation: 'Friend', phone: '+919823456789' },
    ],
  },
];

// ---------------------------------------------------------------------------
// Gallery
// ---------------------------------------------------------------------------

export const mockGallery: Array<{ id: string; eventId: string; url: string; type: string; userId?: string }> = [
  { id: 'gal1', eventId: 'e1', url: eventImg('gal-garba-1'), type: 'image' },
  { id: 'gal2', eventId: 'e1', url: eventImg('gal-garba-2'), type: 'image' },
  { id: 'gal3', eventId: 'e1', url: eventImg('gal-garba-3'), type: 'video' },
  { id: 'gal4', eventId: 'e1', url: eventImg('gal-garba-4'), type: 'image', userId: 'u1' },
  { id: 'gal5', eventId: 'e5', url: eventImg('gal-arijit-1'), type: 'image' },
  { id: 'gal6', eventId: 'e5', url: eventImg('gal-arijit-2'), type: 'video' },
  { id: 'gal7', eventId: 'e5', url: eventImg('gal-arijit-3'), type: 'image', userId: 'u1' },
  { id: 'gal8', eventId: 'e7', url: eventImg('gal-edm-1'), type: 'image' },
  { id: 'gal9', eventId: 'e7', url: eventImg('gal-edm-2'), type: 'video' },
];

// ---------------------------------------------------------------------------
// Organizer Dashboard
// ---------------------------------------------------------------------------

export const mockOrganizerDashboards: OrganizerDashboard[] = [
  {
    eventId: 'e1',
    totalSales: 9500,
    ticketsSold: 8200,
    revenue: 8945000,
    topCategories: ['garba', 'live-music'],
    demographicBreakdown: [
      { ageGroup: '18-24', percentage: 42 },
      { ageGroup: '25-34', percentage: 35 },
      { ageGroup: '35-44', percentage: 15 },
      { ageGroup: '45+', percentage: 8 },
    ],
    realtimeAttendees: 0,
  },
  {
    eventId: 'e5',
    totalSales: 38000,
    ticketsSold: 35000,
    revenue: 87500000,
    topCategories: ['concert', 'bollywood'],
    demographicBreakdown: [
      { ageGroup: '18-24', percentage: 38 },
      { ageGroup: '25-34', percentage: 40 },
      { ageGroup: '35-44', percentage: 16 },
      { ageGroup: '45+', percentage: 6 },
    ],
    realtimeAttendees: 0,
  },
];

// ---------------------------------------------------------------------------
// Wallet State (mutable)
// ---------------------------------------------------------------------------

export const walletState: Record<string, { balance: number; rewardPoints: number }> = {
  u1: { balance: 1150, rewardPoints: 450 },
};
