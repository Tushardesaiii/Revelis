// Centralized TanStack Query keys so invalidation stays consistent.
export const qk = {
  events: {
    all: ["events"] as const,
    list: (params?: Record<string, unknown>) => ["events", "list", params ?? {}] as const,
    detail: (slug: string) => ["events", "detail", slug] as const,
    tickets: (eventId: string) => ["events", "tickets", eventId] as const,
  },
  stories: {
    all: ["stories"] as const,
    list: (params?: Record<string, unknown>) => ["stories", "list", params ?? {}] as const,
  },
  organizer: {
    me: ["organizer", "me"] as const,
  },
  workspace: {
    status: ["workspace", "status"] as const,
  },
  artists: {
    all: ["artists"] as const,
    list: (params?: Record<string, unknown>) => ["artists", "list", params ?? {}] as const,
    detail: (id: string) => ["artists", "detail", id] as const,
    directory: (q: string) => ["artists", "directory", q] as const,
  },
  categories: {
    all: ["categories"] as const,
  },
};
