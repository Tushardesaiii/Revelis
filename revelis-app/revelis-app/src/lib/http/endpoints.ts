// Single source of truth for every backend HTTP path the app calls.
//
// Why this file exists: these paths used to live inline at ~57 call sites across
// `src/services/api/*` and `src/features/**/api.ts`. A backend route rename was
// therefore a find-and-replace across the codebase with zero compile-time
// safety — miss one string and the failure only surfaced at runtime, as a 404
// from a screen nobody re-tested. Routing every request through `ENDPOINTS`
// makes a rename a one-line edit here, and makes a typo'd or removed endpoint a
// TypeScript error instead of a production 404.
//
// Conventions:
//  - Static paths are string constants.
//  - Parameterized paths are functions returning the built path.
//  - `encodeURIComponent` is applied exactly where the original call sites
//    applied it, and nowhere else — these builders must reproduce the previous
//    URLs byte-for-byte.

/** Freeze the tree so a path can't be reassigned at runtime. */
function deepFreeze<T>(value: T): T {
  for (const key of Object.getOwnPropertyNames(value as object)) {
    const inner = (value as Record<string, unknown>)[key];
    if (inner && typeof inner === 'object') deepFreeze(inner);
  }
  return Object.freeze(value);
}

export const ENDPOINTS = deepFreeze({
  /** Passwordless phone-OTP auth + session lifecycle. */
  auth: {
    sendOtp: '/auth/send-otp',
    verifyOtp: '/auth/verify-otp',
    me: '/auth/me',
    logout: '/auth/logout',
    /** DELETE — server-side erasure of the account. */
    account: '/auth/account',
  },

  /** Authenticated consumer profile surface. */
  consumer: {
    profile: '/consumer/profile',
    avatar: '/consumer/avatar',
  },

  /** Unauthenticated, cross-tenant discovery: events. */
  events: {
    list: '/public/events',
    trending: '/public/events/trending',
    detail: (eventId: string) => `/public/events/${encodeURIComponent(eventId)}`,
  },

  /** Unauthenticated public artist directory. */
  artists: {
    list: '/public/artists',
    detail: (idOrSlug: string) => `/public/artists/${encodeURIComponent(idOrSlug)}`,
    events: (idOrSlug: string) => `/public/artists/${encodeURIComponent(idOrSlug)}/events`,
  },

  /** Unauthenticated public organizer profiles + discovery rail. */
  organizers: {
    list: '/public/organizers',
    detail: (idOrSlug: string) => `/public/organizers/${encodeURIComponent(idOrSlug)}`,
  },

  /** Consumer event-likes. */
  likes: {
    list: '/consumer/likes',
    /** POST to like, DELETE to unlike. */
    forEvent: (eventId: string) => `/consumer/events/${encodeURIComponent(eventId)}/like`,
  },

  /** Consumer bookings (orders). */
  bookings: {
    /** GET lists the buyer's bookings; POST creates one. */
    root: '/consumer/bookings',
    detail: (bookingId: string) => `/consumer/bookings/${encodeURIComponent(bookingId)}`,
  },

  /** Issued tickets, scoped to the buyer. */
  tickets: {
    list: '/consumer/tickets',
  },

  /** Consumer wallet + Razorpay recharge. */
  wallet: {
    root: '/consumer/wallet',
    recharge: '/consumer/wallet/recharge',
    rechargeVerify: '/consumer/wallet/recharge/verify',
  },

  /** Checkout and Razorpay order creation / verification. */
  payments: {
    checkout: '/consumer/checkout',
    checkoutWithCoins: '/consumer/checkout/coins',
    createOrder: '/consumer/payments/create-order',
    verify: '/consumer/payments/verify',
  },

  /** Consumer refund requests. */
  refunds: {
    root: '/consumer/refunds',
    detail: (refundId: string) => `/consumer/refunds/${encodeURIComponent(refundId)}`,
  },

  /** Consumer notification inbox. */
  notifications: {
    list: '/consumer/notifications',
    read: (notificationId: string) =>
      `/consumer/notifications/${encodeURIComponent(notificationId)}/read`,
    readAll: '/consumer/notifications/read-all',
  },

  /** Trusted contacts + tenant-scoped emergency SOS. */
  safety: {
    emergencyAlert: '/sos/emergency-alert',
    trustedContacts: '/consumer/trusted-contacts',
  },

  /** Event stories: public rail + attendee submission. */
  stories: {
    /** Cross-tenant public story rail. */
    public: '/public/stories',
    /** POST — submit an attendee story (ticket-gated). */
    submit: '/consumer/stories',
    /** POST — presigned direct-to-storage upload URL for video stories. */
    uploadUrl: '/consumer/stories/upload-url',
    mine: '/consumer/stories/mine',
  },

  /** Vibes: profiles, per-event matching, groups and chat. */
  vibes: {
    profile: '/vibes/profile',
    matches: '/vibes/matches',
    groups: '/vibes/groups',
    participation: (eventId: string) =>
      `/vibes/events/${encodeURIComponent(eventId)}/participation`,
    mode: (eventId: string) => `/vibes/events/${encodeURIComponent(eventId)}/mode`,
    attendance: (eventId: string) => `/vibes/events/${encodeURIComponent(eventId)}/attendance`,
    candidates: (eventId: string) => `/vibes/events/${encodeURIComponent(eventId)}/candidates`,
    swipe: (eventId: string) => `/vibes/events/${encodeURIComponent(eventId)}/swipe`,
    changePartner: (eventId: string) =>
      `/vibes/events/${encodeURIComponent(eventId)}/change-partner`,
    groupJoin: (eventId: string) => `/vibes/events/${encodeURIComponent(eventId)}/group/join`,
    groupChange: (eventId: string) => `/vibes/events/${encodeURIComponent(eventId)}/group/change`,
    /** `roomType` is a closed union ('match' | 'group'), so it is not encoded. */
    chat: (roomType: string, roomId: string) =>
      `/vibes/chat/${roomType}/${encodeURIComponent(roomId)}`,
    /** Websocket path, appended to the ws(s):// form of the API base. */
    ws: '/ws/vibes',
  },

  /** Platform-wide runtime config (fees, GST). */
  config: {
    get: '/public/config',
  },

  /** Gateway-supported payment methods, proxied from Razorpay. */
  paymentMethods: {
    get: '/public/payment-methods',
  },

  /** Revelis AI assistant — the app never calls Gemini directly. */
  ai: {
    chat: '/ai/chat',
  },
} as const);

export type Endpoints = typeof ENDPOINTS;
