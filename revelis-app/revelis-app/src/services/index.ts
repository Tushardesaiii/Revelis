import type {
  IAuthService,
  IEventService,
  IBookingService,
  ITicketService,
  IUserService,
  IWalletService,
  IRefundService,
  ISafetyService,
  IReviewService,
  IGalleryService,
  INotificationService,
  IChatService,
  IGarbaBuddyService,
  IOrganizerService,
  ISearchService,
  IVibesService,
  IArtistService,
} from './types';

import { MockAuthService } from './mock/auth.mock';
import { MockEventService } from './mock/events.mock';
import { MockBookingService } from './mock/booking.mock';
import { MockTicketService } from './mock/tickets.mock';
import { MockUserService } from './mock/user.mock';
import { MockWalletService } from './mock/wallet.mock';
import { MockRefundService } from './mock/refund.mock';
import { MockSafetyService } from './mock/safety.mock';
import { MockReviewService } from './mock/reviews.mock';
import { MockGalleryService } from './mock/gallery.mock';
import { MockNotificationService } from './mock/notifications.mock';
import { MockChatService } from './mock/chat.mock';
import { MockGarbaBuddyService } from './mock/garba-buddy.mock';
import { MockOrganizerService } from './mock/organizer.mock';
import { MockSearchService } from './mock/search.mock';
import { MockArtistService } from './mock/artist.mock';

import ENV from '@/config/env';
import { ApiAuthService } from './api/auth.api';
import { ApiEventService } from './api/events.api';
import { ApiBookingService } from './api/booking.api';
import { ApiPaymentService, type IPaymentService } from './api/payment.api';
import { ApiUserService } from './api/user.api';
import { ApiNotificationService } from './api/notification.api';
import { ApiTicketService } from './api/ticket.api';
import { ApiRefundService } from './api/refund.api';
import { ApiWalletService } from './api/wallet.api';
import { ApiSearchService } from './api/search.api';
import { ApiSafetyService } from './api/safety.api';
import { ApiVibesService } from './api/vibes.api';
import { MockVibesService } from './mock/vibes.service';
import { ApiArtistService } from './api/artist.api';

// When IS_MOCK is false in env, swap mock classes for API adapters here.
// All consumers import from this file — zero changes needed downstream.
// Services are migrated to the real backend one feature at a time; everything
// not yet migrated stays on its mock implementation so the app keeps working.

export const authService: IAuthService = ENV.IS_MOCK
  ? new MockAuthService()
  : new ApiAuthService();
export const eventService: IEventService = ENV.IS_MOCK
  ? new MockEventService()
  : new ApiEventService();
export const bookingService: IBookingService = ENV.IS_MOCK
  ? new MockBookingService()
  : new ApiBookingService();
// Payment service (Razorpay order creation + verification). Only available
// against the real backend; in mock mode the checkout flow completes locally.
export const paymentService: IPaymentService | null = ENV.IS_MOCK
  ? null
  : new ApiPaymentService();
export const ticketService: ITicketService = ENV.IS_MOCK
  ? new MockTicketService()
  : new ApiTicketService();
export const userService: IUserService = ENV.IS_MOCK
  ? new MockUserService()
  : new ApiUserService();
export const walletService: IWalletService = ENV.IS_MOCK
  ? new MockWalletService()
  : new ApiWalletService();
export const refundService: IRefundService = ENV.IS_MOCK
  ? new MockRefundService()
  : new ApiRefundService();
export const safetyService: ISafetyService = ENV.IS_MOCK
  ? new MockSafetyService()
  : new ApiSafetyService();
export const reviewService: IReviewService = new MockReviewService();
export const galleryService: IGalleryService = new MockGalleryService();
export const notificationService: INotificationService = ENV.IS_MOCK
  ? new MockNotificationService()
  : new ApiNotificationService();
export const chatService: IChatService = new MockChatService();
export const garbaBuddyService: IGarbaBuddyService = new MockGarbaBuddyService();
export const organizerService: IOrganizerService = new MockOrganizerService();
export const searchService: ISearchService = ENV.IS_MOCK
  ? new MockSearchService()
  : new ApiSearchService();
export const vibesService: IVibesService = ENV.IS_MOCK
  ? new MockVibesService()
  : new ApiVibesService();
export const artistService: IArtistService = ENV.IS_MOCK
  ? new MockArtistService()
  : new ApiArtistService();

// Re-export types for convenience
export type {
  IAuthService,
  IEventService,
  IBookingService,
  ITicketService,
  IUserService,
  IWalletService,
  IRefundService,
  ISafetyService,
  IReviewService,
  IGalleryService,
  INotificationService,
  IChatService,
  IGarbaBuddyService,
  IOrganizerService,
  ISearchService,
  IArtistService,
};

// Mock EVENT data is no longer re-exported — every screen now reads real events
// from the backend (see @/features/events). CURRENT_USER_ID remains only because
// the not-yet-migrated social/chat features still key off it.
export { CURRENT_USER_ID } from './mock/data';
