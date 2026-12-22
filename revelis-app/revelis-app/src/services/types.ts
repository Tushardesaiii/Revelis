import type {
  Artist,
  User,
  Event,
  Booking,
  Ticket,
  InterestDNA,
  MatchScoreBreakdown,
  WalletTransaction,
  RefundRequest,
  SOSAlert,
  Review,
  Notification,
  EventStory,
  ChatMessage,
  GarbaBuddy,
  OrganizerDashboard,
  SearchFilters,
  PassType,
  VibeMode,
  VibeAttendance,
  VibeProfile,
  PartnerMatch,
  VibeGroup,
  VibeChatMessage,
} from '@/types';

// ---------------------------------------------------------------------------
// Vibes (consumer matchmaking)
// ---------------------------------------------------------------------------

export type VibeRoomType = 'partner' | 'group';

export interface VibeProfileState {
  onboarded: boolean;
  consented: boolean;
  tags: Record<string, string[]>;
}

export interface VibeParticipation {
  eventId: string;
  mode: VibeMode;
  attendance: VibeAttendance | null;
  groupId: string | null;
  partnerChangesUsed: number;
  groupChangesUsed: number;
}

export interface IVibesService {
  getProfile(): Promise<VibeProfileState>;
  updateProfile(input: { tags?: Record<string, string[]>; onboarded?: boolean; consented?: boolean }): Promise<VibeProfileState>;
  getParticipation(eventId: string): Promise<VibeParticipation>;
  setMode(eventId: string, mode: VibeMode): Promise<VibeParticipation>;
  setAttendance(eventId: string, attendance: VibeAttendance): Promise<VibeParticipation>;
  getCandidates(eventId: string, limit?: number): Promise<VibeProfile[]>;
  swipe(eventId: string, targetUserId: string, decision: 'accept' | 'reject'): Promise<PartnerMatch | null>;
  changePartner(eventId: string): Promise<{ changesLeft: number }>;
  getMatches(eventId?: string): Promise<PartnerMatch[]>;
  joinGroup(eventId: string): Promise<VibeGroup>;
  changeGroup(eventId: string): Promise<{ group: VibeGroup | null; changesLeft: number }>;
  getGroups(): Promise<VibeGroup[]>;
  getChatHistory(roomType: VibeRoomType, roomId: string): Promise<VibeChatMessage[]>;
  sendChatMessage(roomType: VibeRoomType, roomId: string, body: string): Promise<VibeChatMessage>;
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export interface IAuthService {
  sendOtp(phone: string): Promise<{ success: boolean; message: string }>;
  verifyOtp(phone: string, otp: string): Promise<{ user: User; token: string }>;
  getSession(): Promise<{ user: User | null; token: string | null }>;
  logout(): Promise<void>;
  deleteAccount(): Promise<void>;
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export interface IEventService {
  getFeaturedEvents(city: string): Promise<Event[]>;
  getRecommendedEvents(city: string, userId: string): Promise<Event[]>;
  getTrendingEvents(city: string): Promise<Event[]>;
  getAllEvents(
    city: string,
    page: number,
    pageSize: number,
  ): Promise<{ events: Event[]; total: number; hasMore: boolean }>;
  getEventById(eventId: string): Promise<Event>;
  getEventsByCategory(city: string, category: string): Promise<Event[]>;
  searchEvents(filters: SearchFilters): Promise<{ events: Event[]; total: number }>;
  /** Bookable pass / ticket types for an event. */
  getEventPasses(eventId: string): Promise<PassType[]>;
}

// ---------------------------------------------------------------------------
// Booking
// ---------------------------------------------------------------------------

export interface IBookingService {
  createBooking(
    eventId: string,
    passes: Array<{ passTypeId: string; quantity: number }>,
    parking?: string,
  ): Promise<Booking>;
  getBookingById(bookingId: string): Promise<Booking>;
  getUserBookings(userId: string): Promise<Booking[]>;
  cancelBooking(bookingId: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// Tickets
// ---------------------------------------------------------------------------

export interface ITicketService {
  getTicketsByBooking(bookingId: string): Promise<Ticket[]>;
  getUserTickets(userId: string): Promise<Ticket[]>;
  enableOfflineMode(ticketId: string): Promise<{ qrToken: string; expiresAt: string }>;
  refreshQR(ticketId: string): Promise<{ qrToken: string }>;
}

// ---------------------------------------------------------------------------
// User
// ---------------------------------------------------------------------------

export interface IUserService {
  getProfile(userId: string): Promise<User>;
  updateProfile(userId: string, data: Partial<User>): Promise<User>;
  updateInterestDNA(userId: string, dna: InterestDNA): Promise<InterestDNA>;
  getMatchScore(userId: string, eventId: string): Promise<MatchScoreBreakdown>;
  /** Upload a profile photo (base64). Returns the stored avatar URL. */
  uploadAvatar(userId: string, base64: string, mimeType: string): Promise<string>;
}

// ---------------------------------------------------------------------------
// Wallet
// ---------------------------------------------------------------------------

export interface WalletRechargeOrder {
  razorpayOrderId: string;
  amount: number;
  currency: string;
  keyId: string;
}

export interface WalletVerifyInput {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface IWalletService {
  getBalance(userId: string): Promise<{ balance: number; rewardPoints: number }>;
  getTransactions(userId: string): Promise<WalletTransaction[]>;
  addMoney(userId: string, amount: number): Promise<WalletTransaction>;
  sendToFriend(
    userId: string,
    friendId: string,
    amount: number,
  ): Promise<WalletTransaction>;
  
  // New backend integrations
  getWallet(): Promise<{ balance: number; rewardPoints: number; transactions: WalletTransaction[] }>;
  createRechargeOrder(amount: number): Promise<WalletRechargeOrder>;
  verifyRecharge(input: WalletVerifyInput): Promise<{ success: boolean; balance: number }>;
}

// ---------------------------------------------------------------------------
// Refund
// ---------------------------------------------------------------------------

export interface IRefundService {
  requestRefund(bookingId: string, reason: string, refundTo?: 'wallet' | 'original'): Promise<RefundRequest>;
  getRefundStatus(refundId: string): Promise<RefundRequest>;
}

// ---------------------------------------------------------------------------
// Safety
// ---------------------------------------------------------------------------

export interface ISafetyService {
  triggerSOS(
    userId: string,
    eventId: string,
    type: string,
  ): Promise<SOSAlert>;
  getTrustedContacts(
    userId: string,
  ): Promise<Array<{ name: string; relation?: string; phone: string }>>;
  updateTrustedContacts(
    userId: string,
    contacts: Array<{ name: string; relation?: string; phone: string }>,
  ): Promise<void>;
  shareLiveLocation(userId: string, contactIds: string[]): Promise<void>;
}

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------

export interface IReviewService {
  getEventReviews(eventId: string): Promise<Review[]>;
  submitReview(
    eventId: string,
    data: Omit<Review, 'id' | 'createdAt'>,
  ): Promise<Review>;
}

// ---------------------------------------------------------------------------
// Gallery
// ---------------------------------------------------------------------------

export interface IGalleryService {
  getEventGallery(
    eventId: string,
    filter?: string,
  ): Promise<Array<{ id: string; url: string; type: string }>>;
  findMyPhotos(
    eventId: string,
    userId: string,
  ): Promise<Array<{ id: string; url: string }>>;
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export interface INotificationService {
  getNotifications(userId: string): Promise<Notification[]>;
  markAsRead(notificationId: string): Promise<void>;
  markAllRead(userId: string): Promise<void>;
}

// Stories have no service-layer interface: the rail reads the real
// /public/stories feed via services/api/stories.api.ts, and submission posts to
// /consumer/stories. There is deliberately no mock implementation to fall back to.

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------

export interface IChatService {
  getGroupMessages(groupId: string): Promise<ChatMessage[]>;
  sendMessage(
    groupId: string,
    userId: string,
    text: string,
  ): Promise<ChatMessage>;
}

// ---------------------------------------------------------------------------
// Garba Buddy
// ---------------------------------------------------------------------------

export interface IGarbaBuddyService {
  getMatches(userId: string, eventId: string): Promise<GarbaBuddy[]>;
  sendRequest(
    userId: string,
    buddyId: string,
    eventId: string,
  ): Promise<{ status: string }>;
  acceptRequest(requestId: string): Promise<void>;
  skipBuddy(userId: string, buddyId: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// Organizer
// ---------------------------------------------------------------------------

export interface IOrganizerService {
  getDashboard(eventId: string): Promise<OrganizerDashboard>;
  getEvents(organizerId: string): Promise<Event[]>;
  createEvent(data: Partial<Event>): Promise<Event>;
  updateEvent(eventId: string, data: Partial<Event>): Promise<Event>;
}

// ---------------------------------------------------------------------------
// Artists
// ---------------------------------------------------------------------------

export interface IArtistService {
  listArtists(limit?: number): Promise<Artist[]>;
  getArtist(idOrSlug: string): Promise<Artist | null>;
  /** All events (upcoming + past) this artist performs at, via the real link. */
  getArtistEvents(idOrSlug: string): Promise<Event[]>;
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

export interface ISearchService {
  search(filters: SearchFilters): Promise<{ events: Event[]; total: number }>;
  getSuggestions(query: string): Promise<string[]>;
  getTrendingSearches(city: string): Promise<string[]>;
}
