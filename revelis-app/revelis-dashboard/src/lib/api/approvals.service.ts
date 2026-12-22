import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";

// Cross-tenant event review (platform-admin only). These endpoints are NOT
// tenant-scoped, so no x-tenant-slug — just the superadmin's Bearer token.

export interface ReviewTier {
  name: string;
  price: number;
  totalQuantity: number;
}

export interface ReviewEvent {
  id: string;
  slug: string;
  title: string;
  shortDescription: string | null;
  description: string | null;
  startDateTime: string;
  endDateTime: string;
  status: string;
  maxCapacity: number | null;
  bannerUrl: string | null;
  thumbnailUrl: string | null;
  rejectionReason: string | null;
  tenantId: string;
  tenantName: string | null;
  venueName: string | null;
  venueCity: string | null;
  tiers: ReviewTier[];
  createdAt: string;
}

export const approvalsService = {
  listForReview(status: string = "draft"): Promise<ReviewEvent[]> {
    return apiRequest<ReviewEvent[]>(ENDPOINTS.approvals.listForReview, { query: { status } });
  },
  approve(id: string): Promise<ReviewEvent> {
    return apiRequest<ReviewEvent>(ENDPOINTS.approvals.approve(id), { method: "POST" });
  },
  reject(id: string, reason: string): Promise<ReviewEvent> {
    return apiRequest<ReviewEvent>(ENDPOINTS.approvals.reject(id), { method: "POST", body: { reason } });
  },
};
