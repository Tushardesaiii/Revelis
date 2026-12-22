// Single source of truth for every backend HTTP path the console calls.
//
// Why this file exists: the endpoint strings used to be inlined at each call
// site across the *.service.ts modules — ~66 unique paths spread over 20+ files.
// A backend path rename was therefore a find-and-replace with no compile-time
// safety: a missed occurrence, a typo, or a stale duplicate only surfaced at
// runtime as a 404. With the paths centralized here, a rename is a one-line
// edit, and every parameterized path is a typed function so the compiler
// catches a missing or misordered argument.
//
// Conventions:
//  - Static paths are string constants.
//  - Parameterized paths are functions: `detail: (id: string) => ...`.
//  - Paths that differ only by HTTP method share the same constant (e.g. the
//    list/create pair on a collection), so a rename stays a single edit.
//  - Interpolation matches the previous call sites byte-for-byte. Notably, the
//    codebase does NOT encodeURIComponent any path segment; do not add it here
//    without auditing the affected endpoints, as it would change request URLs.

/** Recursively freezes the endpoint tree (path builder functions are left as-is). */
function deepFreeze<T>(value: T): T {
  for (const child of Object.values(value as object)) {
    if (child && typeof child === "object") deepFreeze(child);
  }
  return Object.freeze(value);
}

// Collection bases, so a rename touches exactly one line even when a path is
// reused across HTTP methods or across service modules.
const EVENTS = "/events";
const TICKET_TYPES = "/ticket-types";
const VENUES = "/venues";
const EVENT_CATEGORIES = "/event-categories";
const ORGANIZERS = "/organizers";
const STORIES = "/stories";
const SETTLEMENTS = "/settlements";
const TENANTS = "/tenants";
const PLATFORM_ARTISTS = "/platform/artists";
const PLATFORM_ORGANIZERS = "/platform/organizers";
const PLATFORM_ORGANIZER_APPLICATIONS = "/platform/organizer-applications";
const PLATFORM_EVENTS = "/platform/events";
const PLATFORM_SETTINGS = "/platform/settings";
const ARTIST_DIRECTORY = "/artists/directory";
const ADMIN_REFUNDS = "/admin/refunds";
const SOS_ALERTS = "/sos/alerts";
const ACCESSIBILITY_ZONES = "/accessibility/zones";
const ACCESSIBILITY_REQUESTS = "/accessibility/requests";
const ORGANIZER_WITHDRAWALS = "/organizer/withdrawals";

export const ENDPOINTS = deepFreeze({
  auth: {
    login: "/auth/login",
    registerOrganizer: "/auth/organizer/register",
    logout: "/auth/logout",
    me: "/auth/me",
    refresh: "/auth/refresh",
  },

  tenants: {
    /** GET /tenants — the workspaces the current user belongs to. */
    list: TENANTS,
  },

  events: {
    list: EVENTS,
    create: EVENTS,
    detail: (slug: string) => `${EVENTS}/${slug}`,
  },

  ticketTypes: {
    list: TICKET_TYPES,
    create: TICKET_TYPES,
    detail: (slug: string) => `${TICKET_TYPES}/${slug}`,
  },

  venues: {
    list: VENUES,
    create: VENUES,
    detail: (slug: string) => `${VENUES}/${slug}`,
  },

  categories: {
    /** Public taxonomy shared with the mobile app's Interest DNA picker. */
    publicList: "/public/categories",
    eventCategoriesList: EVENT_CATEGORIES,
    eventCategoriesCreate: EVENT_CATEGORIES,
  },

  artists: {
    // Superadmin management (no tenant header).
    platformList: PLATFORM_ARTISTS,
    platformCreate: PLATFORM_ARTISTS,
    platformDetail: (id: string) => `${PLATFORM_ARTISTS}/${id}`,
    platformVerification: (id: string) => `${PLATFORM_ARTISTS}/${id}/verification`,
    // Shared directory, tenant-scoped (search / recommended / contribute).
    directory: ARTIST_DIRECTORY,
  },

  organizers: {
    list: ORGANIZERS,
    create: ORGANIZERS,
    detail: (slug: string) => `${ORGANIZERS}/${slug}`,
  },

  platform: {
    organizers: PLATFORM_ORGANIZERS,
    organizerVerification: (id: string) => `${PLATFORM_ORGANIZERS}/${id}/verification`,
    users: "/platform/users",
    organizerApplications: PLATFORM_ORGANIZER_APPLICATIONS,
    approveOrganizerApplication: (id: string) => `${PLATFORM_ORGANIZER_APPLICATIONS}/${id}/approve`,
    rejectOrganizerApplication: (id: string) => `${PLATFORM_ORGANIZER_APPLICATIONS}/${id}/reject`,
    events: PLATFORM_EVENTS,
    approveEvent: (id: string) => `${PLATFORM_EVENTS}/${id}/approve`,
    settlements: "/platform/settlements",
    analytics: "/platform/analytics",
    stories: "/platform/stories",
    gallery: "/platform/gallery",
    payments: "/platform/payments",
  },

  approvals: {
    /** Cross-tenant event review queue (platform-admin only). */
    listForReview: `${PLATFORM_EVENTS}/review`,
    approve: (id: string) => `${PLATFORM_EVENTS}/${id}/approve`,
    reject: (id: string) => `${PLATFORM_EVENTS}/${id}/reject`,
  },

  settings: {
    /** Global superadmin-only platform configuration (GET + PUT). */
    platform: PLATFORM_SETTINGS,
  },

  analytics: {
    // Tenant-level analytics (backend src/modules/tenant-analytics).
    dashboard: (slug: string) => `${TENANTS}/${slug}/dashboard`,
    analytics: (slug: string) => `${TENANTS}/${slug}/analytics`,
    topEvents: (slug: string) => `${TENANTS}/${slug}/top-events`,
    upcomingEvents: (slug: string) => `${TENANTS}/${slug}/upcoming-events`,
  },

  settlements: {
    list: SETTLEMENTS,
    generate: `${SETTLEMENTS}/generate`,
    detail: (id: string) => `${SETTLEMENTS}/${id}`,
    status: (id: string) => `${SETTLEMENTS}/${id}/status`,
  },

  wallet: {
    get: "/organizer/wallet",
    transactions: "/organizer/wallet/transactions",
    withdrawalsList: ORGANIZER_WITHDRAWALS,
    withdrawalsCreate: ORGANIZER_WITHDRAWALS,
  },

  refunds: {
    list: ADMIN_REFUNDS,
    approve: (id: string) => `${ADMIN_REFUNDS}/${id}/approve`,
    reject: (id: string) => `${ADMIN_REFUNDS}/${id}/reject`,
  },

  reconciliation: {
    reports: "/admin/reconciliation/reports",
    run: "/admin/reconciliation/run",
  },

  stories: {
    list: STORIES,
    create: STORIES,
    detail: (id: string) => `${STORIES}/${id}`,
    promote: (id: string) => `${STORIES}/${id}/promote`,
  },

  gallery: {
    /** Photos linked to an event with role 'gallery' (backend media module). */
    listByEvent: (eventId: string) => `/media/gallery/event/${eventId}`,
  },

  media: {
    uploadDirect: "/media/upload-direct",
    link: "/media/link",
  },

  assets: {
    upload: "/assets/upload",
  },

  sos: {
    alerts: SOS_ALERTS,
    alertStatus: (id: string) => `${SOS_ALERTS}/${id}/status`,
  },

  accessibility: {
    zonesList: ACCESSIBILITY_ZONES,
    zonesCreate: ACCESSIBILITY_ZONES,
    zoneDetail: (id: string) => `${ACCESSIBILITY_ZONES}/${id}`,
    requestsList: ACCESSIBILITY_REQUESTS,
    requestsCreate: ACCESSIBILITY_REQUESTS,
    requestDetail: (id: string) => `${ACCESSIBILITY_REQUESTS}/${id}`,
  },

  geo: {
    /** Server-side Google Maps link resolution (reaches past browser CORS). */
    resolveMaps: "/public/geo/resolve-maps",
  },
} as const);

export type Endpoints = typeof ENDPOINTS;
