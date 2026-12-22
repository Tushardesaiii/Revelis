import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";

// Tenant-level analytics (backend src/modules/tenant-analytics). All revenue
// figures are in PAISE (×100) — divide by 100 for rupees before formatting.

export type HealthStatus = "healthy" | "warning" | "critical";

export interface TenantDashboard {
  tenantId: string;
  tenantName: string;
  totalEvents: number;
  publishedEvents: number;
  upcomingEvents: number;
  completedEvents: number;
  ticketsSold: number;
  ticketsAvailable: number;
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  attendeesRegistered: number;
  attendeesCheckedIn: number;
  grossRevenue: number; // paise
  healthScore: HealthStatus;
  lastUpdatedAt: string;
}

export interface CountPoint {
  date: string;
  count: number;
}
export interface RevenuePoint {
  date: string;
  revenue: number; // paise
}

export interface TenantAnalytics {
  sales: { daily: CountPoint[]; weekly: CountPoint[]; monthly: CountPoint[] };
  revenue: { daily: RevenuePoint[]; weekly: RevenuePoint[]; monthly: RevenuePoint[] };
  bookings: {
    daily: CountPoint[];
    weekly: CountPoint[];
    monthly: CountPoint[];
    total: number;
    confirmed: number;
    cancelled: number;
    conversionRate: number;
  };
  attendee: { dailyGrowth: CountPoint[]; weeklyGrowth: CountPoint[]; monthlyGrowth: CountPoint[]; assignmentRate: number };
  checkIn: {
    dailyCheckIns: CountPoint[];
    weeklyCheckIns: CountPoint[];
    monthlyCheckIns: CountPoint[];
    attendancePercentage: number;
  };
  marketing: {
    campaignsCount: number;
    emailSends: number;
    opens: number;
    clicks: number;
    unsubscribes: number;
  };
  lastUpdatedAt: string;
}

export interface TopEvent {
  eventName: string;
  ticketsSold: number;
  attendees: number;
  revenue: number; // paise
  checkIns: number;
}

export interface UpcomingEvent {
  eventName: string;
  startDate: string;
  ticketsSold: number;
  utilizationPercentage: number;
}

export const analyticsService = {
  dashboard(slug: string): Promise<TenantDashboard> {
    return apiRequest<TenantDashboard>(ENDPOINTS.analytics.dashboard(slug), { tenant: true });
  },
  analytics(slug: string): Promise<TenantAnalytics> {
    return apiRequest<TenantAnalytics>(ENDPOINTS.analytics.analytics(slug), { tenant: true });
  },
  topEvents(slug: string): Promise<TopEvent[]> {
    return apiRequest<TopEvent[]>(ENDPOINTS.analytics.topEvents(slug), {
      tenant: true,
      query: { sortBy: "revenue", sortOrder: "desc", limit: 8 },
    });
  },
  upcomingEvents(slug: string): Promise<UpcomingEvent[]> {
    return apiRequest<UpcomingEvent[]>(ENDPOINTS.analytics.upcomingEvents(slug), { tenant: true });
  },
};
