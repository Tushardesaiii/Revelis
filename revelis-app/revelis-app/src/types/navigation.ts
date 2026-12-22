/**
 * Typed route params for Expo Router.
 * Use with useLocalSearchParams<RouteParams['eventDetail']>() etc.
 */

export type RouteParams = {
  // Auth
  otpVerify: { phone: string };

  // Onboarding
  interestDna: undefined;
  dnaResult: { type: string };

  // Events
  eventDetail: { eventId: string };
  eventGallery: { eventId: string; initialIndex?: string };
  eventMap: { eventId: string };

  // Booking
  passSelect: { eventId: string };
  bookingSummary: { eventId: string; passTypeId: string; quantity: string };
  payment: { bookingId: string };
  bookingConfirmation: { bookingId: string };
  ticketDetail: { ticketId: string };

  // Group Booking
  groupCreate: { eventId: string };
  groupLobby: { groupId: string };
  groupSplit: { groupId: string };

  // Garba Buddy
  buddyProfile: { buddyId: string };

  // Organizer
  organizerDashboard: { eventId: string };
  organizerScanner: { eventId: string };
  organizerAnalytics: { eventId: string };

  // Search
  search: { query?: string; category?: string; city?: string };

  // Profile
  editProfile: undefined;
  wallet: undefined;
  bookingHistory: undefined;
  settings: undefined;

  // Safety
  sos: { eventId: string };

  // Stories
  storyViewer: { eventId: string; storyId?: string };

  // Chat
  groupChat: { groupId: string };
};

/**
 * All valid route paths in the app.
 * Mirrors the file-based routing structure under app/.
 */
export type AppRoute = keyof RouteParams;
