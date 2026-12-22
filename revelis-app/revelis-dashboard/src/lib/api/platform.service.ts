import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";

// Cross-tenant platform-admin directory (superadmin only). Not tenant-scoped —
// just the superadmin's Bearer token. Mirrors GET /platform/organizers,
// /platform/users and the organizer verification action.

export type OrganizerStatus = "active" | "pending" | "suspended";

export interface PlatformOrganizer {
  id: string;
  name: string;
  slug: string | null;
  logoUrl: string | null;
  city: string | null;
  status: OrganizerStatus;
  kycVerified: boolean;
  eventsCount: number;
  gmv: number;
  rating: number;
  joinedAt: string;
}

export interface PlatformUser {
  id: string;
  name: string;
  city: string | null;
  avatarUrl: string | null;
  verified: boolean;
  bookings: number;
  spend: number;
  joinedAt: string;
}

export interface PlatformUsersResult {
  items: PlatformUser[];
  stats: { total: number; verified: number; withBookings: number; totalSpend: number };
}

/** Onboarding approval state for a "become an organizer" application. */
export type ApplicationStatus = "pending" | "approved" | "rejected";

/** An organizer application (a tenant workspace + its owner) awaiting review. */
export interface OrganizerApplication {
  id: string;
  organizationName: string;
  slug: string;
  city: string | null;
  ownerName: string;
  email: string | null;
  phone: string | null;
  status: ApplicationStatus;
  rejectionReason: string | null;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

// --- Cross-tenant events (admin "All Events" view) -------------------------

export interface PlatformEvent {
  id: string;
  slug: string;
  title: string;
  shortDescription: string | null;
  description: string | null;
  status: "draft" | "published" | "cancelled" | "completed" | "archived";
  startDateTime: string;
  endDateTime: string;
  maxCapacity: number | null;
  rejectionReason: string | null;
  tenantId: string;
  tenantName: string | null;
  venueName: string | null;
  venueCity: string | null;
  bannerUrl: string | null;
  thumbnailUrl: string | null;
  tiers: Array<{ name: string; price: number; totalQuantity: number }>;
  tags: Array<{ id: string; name: string; slug: string }>;
  createdAt: string;
  updatedAt: string;
}

// --- Cross-tenant settlements ----------------------------------------------

export interface PlatformSettlement {
  id: string;
  tenantId: string;
  organizerName: string | null;
  eventId: string;
  eventTitle: string | null;
  type: string; // 'advance' | 'final'
  grossSales: number; // paise
  platformFee: number; // paise
  refunds: number; // paise
  netPayable: number; // paise
  chequeNo: string | null;
  scheduledDate: string | null;
  status: "pending" | "cheque-issued" | "cleared" | "on-hold";
  createdAt: string;
  updatedAt: string;
}

// --- Platform analytics -----------------------------------------------------

export interface PlatformAnalytics {
  organizers: { total: number; approved: number; pending: number; rejected: number };
  users: { total: number; verified: number };
  events: { total: number; published: number; pendingReview: number };
  revenue: { gmv: number; paidOrders: number };
  ticketsSold: number;
  revenueTrend: Array<{ month: string; revenue: number }>;
  topOrganizers: Array<{ id: string; name: string; gmv: number; eventsCount: number; city: string | null }>;
}

// --- Cross-tenant social content (admin moderation views) ------------------

export interface PlatformStory {
  id: string;
  mediaUrl: string;
  mediaType: string;
  caption: string | null;
  viewsCount: number;
  eventId: string;
  eventTitle: string | null;
  organizerName: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface PlatformGalleryPhoto {
  id: string;
  cdnUrl: string | null;
  originalFileName: string | null;
  eventId: string;
  eventTitle: string | null;
  organizerName: string | null;
}

// --- Payments (cross-tenant, Razorpay-backed) ------------------------------

export interface PlatformPaymentTransaction {
  id: string;
  razorpayPaymentId: string;
  amount: number;
  currency: string;
  status: string;
  organizerName: string | null;
  eventTitle: string | null;
  createdAt: string;
}

export interface PlatformPaymentRefund {
  id: string;
  razorpayRefundId: string;
  amount: number;
  status: string;
  approvalStatus: string;
  reason: string | null;
  organizerName: string | null;
  createdAt: string;
}

export interface PlatformPayments {
  gateway: {
    provider: "razorpay";
    mode: "test" | "production";
    keyId: string | null;
    connected: boolean;
    webhooks: { total: number; failed: number; lastReceivedAt: string | null };
  };
  summary: {
    collected: number;
    gross: number;
    refunded: number;
    net: number;
    orderCount: number;
    transactionCount: number;
    refundCount: number;
    refundsPending: number;
    reconciliationsOpen: number;
    reconciliationsTotal: number;
    disputesOpen: number;
    disputesTotal: number;
  };
  statusBreakdown: Array<{ status: string; count: number; amount: number }>;
  recentTransactions: PlatformPaymentTransaction[];
  recentRefunds: PlatformPaymentRefund[];
}

export const platformService = {
  listOrganizers(): Promise<PlatformOrganizer[]> {
    return apiRequest<PlatformOrganizer[]>(ENDPOINTS.platform.organizers);
  },
  setOrganizerStatus(
    id: string,
    status: "verified" | "rejected" | "pending",
  ): Promise<{ id: string; status: OrganizerStatus; kycVerified: boolean }> {
    return apiRequest(ENDPOINTS.platform.organizerVerification(id), { method: "POST", body: { status } });
  },
  listUsers(): Promise<PlatformUsersResult> {
    return apiRequest<PlatformUsersResult>(ENDPOINTS.platform.users);
  },

  /** Organizer applications, optionally filtered by approval status. */
  listOrganizerApplications(status?: ApplicationStatus): Promise<OrganizerApplication[]> {
    return apiRequest<OrganizerApplication[]>(ENDPOINTS.platform.organizerApplications, {
      query: status ? { status } : undefined,
    });
  },
  approveOrganizerApplication(id: string): Promise<{ id: string; status: ApplicationStatus }> {
    return apiRequest(ENDPOINTS.platform.approveOrganizerApplication(id), { method: "POST" });
  },
  rejectOrganizerApplication(
    id: string,
    reason?: string,
  ): Promise<{ id: string; status: ApplicationStatus }> {
    return apiRequest(ENDPOINTS.platform.rejectOrganizerApplication(id), {
      method: "POST",
      body: { reason: reason ?? null },
    });
  },

  /** Cross-tenant events for the admin "All Events" view. */
  listEvents(status?: string): Promise<PlatformEvent[]> {
    return apiRequest<PlatformEvent[]>(ENDPOINTS.platform.events, {
      query: status && status !== "all" ? { status } : undefined,
    });
  },
  /** Approve (publish) an event as platform admin. */
  approveEvent(id: string): Promise<unknown> {
    return apiRequest(ENDPOINTS.platform.approveEvent(id), { method: "POST" });
  },
  /** Cross-tenant settlements (read-only). */
  listSettlements(): Promise<PlatformSettlement[]> {
    return apiRequest<PlatformSettlement[]>(ENDPOINTS.platform.settlements);
  },
  /** Platform-wide analytics overview. */
  getAnalytics(): Promise<PlatformAnalytics> {
    return apiRequest<PlatformAnalytics>(ENDPOINTS.platform.analytics);
  },
  /** Cross-tenant event stories (read-only). */
  listStories(): Promise<PlatformStory[]> {
    return apiRequest<PlatformStory[]>(ENDPOINTS.platform.stories);
  },
  /** Cross-tenant event gallery photos (read-only). */
  listGallery(): Promise<PlatformGalleryPhoto[]> {
    return apiRequest<PlatformGalleryPhoto[]>(ENDPOINTS.platform.gallery);
  },
  /** Cross-tenant Razorpay-backed payments overview. */
  getPayments(): Promise<PlatformPayments> {
    return apiRequest<PlatformPayments>(ENDPOINTS.platform.payments);
  },
};
