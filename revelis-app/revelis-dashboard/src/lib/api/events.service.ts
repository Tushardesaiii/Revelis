import { apiRequest, apiRequestWithMeta } from "./client";
import { ENDPOINTS } from "./endpoints";
import { assetsService } from "./assets.service";
import type {
  BackendEvent,
  BackendTicketType,
  BackendVenue,
  BackendCategory,
} from "./types";

const TZ = "Asia/Kolkata";

// A draft tier captured by the onboarding wizard.
export interface DraftTier {
  name: string;
  price: number;
  quantity: number;
  entry?: number;
  isRefundable?: boolean;
}

// One offered event date: a calendar day with its own start/end time (IST).
export interface DraftEventDate {
  date: string; // yyyy-mm-dd
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface CreateEventInput {
  title: string;
  /** One-line tagline shown under the title (backend shortDescription). */
  shortDescription?: string;
  description?: string;
  /** Full terms & conditions text shown on the app event page. */
  termsAndConditions?: string;
  /** Cancellation / refund policy shown on the app event page. */
  cancellationPolicy?: string;
  /** Organizer-authored FAQ shown on the app event page. */
  faq?: { question: string; answer: string }[];
  categoryName?: string;
  city: string;
  venueName?: string;
  /** Full street address of the venue (feeds Google Maps + the ticket). */
  address?: string;
  /** Real venue coordinates, when the organizer pins a location. */
  latitude?: number;
  longitude?: number;
  /** Exact Google Maps URL the organizer pasted; powers the app's Get Directions. */
  mapsUrl?: string | null;
  capacity?: number;
  /** One or more dates the event runs; buyers pick which to book. */
  dates: DraftEventDate[];
  tiers: DraftTier[];
  /** base64 data URIs (optional) */
  bannerImage?: string | null;
  thumbnailImage?: string | null;
  /** Artist UUIDs to attach as the event lineup (optional). */
  artistIds?: string[];
  /** draft = pending review (default); published = live */
  status?: "draft" | "published";
}

// A tier being saved from the edit form. `id`/`slug` are present when the tier
// already exists (→ PATCH); absent for a newly-added tier (→ POST).
export interface EditableTier extends DraftTier {
  id?: string;
  slug?: string;
}

export interface UpdateEventInput extends Omit<CreateEventInput, "tiers"> {
  /** Slug of the event being edited (PATCH target). */
  slug: string;
  /** The event's updatedAt when the form loaded — optimistic-lock guard. */
  lastKnownUpdatedAt: string;
  tiers: EditableTier[];
  /**
   * The event's current ticket types, so we can diff: existing tiers dropped from
   * the form are deleted, tiers with an id are patched, new tiers are created.
   */
  existingTicketTypes: BackendTicketType[];
  /**
   * Image fields carry either a data: URI (freshly picked → upload), an existing
   * http(s)/cdn URL (unchanged → keep as-is), or null (cleared → remove).
   */
  bannerImage?: string | null;
  thumbnailImage?: string | null;
}

const isDataUri = (v?: string | null): v is string => typeof v === "string" && v.startsWith("data:");

// yyyy-mm-dd + HH:mm → ISO datetime with IST offset.
function toIstIso(date: string, time: string) {
  return `${date}T${time}:00+05:30`;
}

// Turn the wizard's date rows into the backend `dates` payload plus the overall
// span (earliest start → latest end) the event record stores.
function buildDatesPayload(rows: DraftEventDate[]) {
  const dates = rows.map((d) => ({
    startDateTime: toIstIso(d.date, d.startTime),
    endDateTime: toIstIso(d.date, d.endTime),
  }));
  const startMs = Math.min(...dates.map((d) => new Date(d.startDateTime).getTime()));
  const endMs = Math.max(...dates.map((d) => new Date(d.endDateTime).getTime()));
  return {
    dates,
    startDateTime: new Date(startMs).toISOString(),
    endDateTime: new Date(endMs).toISOString(),
  };
}

export const eventsService = {
  async list(params?: { status?: string; search?: string; limit?: number; page?: number }) {
    const { data, meta } = await apiRequestWithMeta<BackendEvent[]>(ENDPOINTS.events.list, {
      tenant: true,
      query: { limit: 100, ...params },
    });
    return { items: data ?? [], meta };
  },

  get(slug: string) {
    return apiRequest<BackendEvent>(ENDPOINTS.events.detail(slug), { tenant: true });
  },

  update(slug: string, body: Record<string, unknown>) {
    return apiRequest<BackendEvent>(ENDPOINTS.events.detail(slug), { method: "PATCH", tenant: true, body });
  },

  publish(slug: string, lastKnownUpdatedAt: string) {
    return apiRequest<BackendEvent>(ENDPOINTS.events.detail(slug), {
      method: "PATCH",
      tenant: true,
      body: { status: "published", visibility: "public", lastKnownUpdatedAt },
    });
  },

  listTicketTypes(eventId: string) {
    return apiRequest<BackendTicketType[]>(ENDPOINTS.ticketTypes.list, {
      tenant: true,
      query: { eventId, limit: 100 },
    });
  },

  // --- internal helpers for the create orchestration ----------------------

  async findOrCreateVenue(input: {
    name: string;
    city: string;
    capacity?: number;
    address?: string;
    latitude?: number;
    longitude?: number;
    mapsUrl?: string | null;
  }): Promise<string | null> {
    const { name, city, capacity, address, latitude, longitude, mapsUrl } = input;
    const hasCoords = typeof latitude === "number" && typeof longitude === "number";
    try {
      const existing = await apiRequest<BackendVenue[]>(ENDPOINTS.venues.list, { tenant: true, query: { search: name, limit: 20 } });
      const match = existing?.find((v) => v.name.trim().toLowerCase() === name.trim().toLowerCase());
      // Reuse an existing venue, but backfill its coordinates/address/map link if
      // the organizer supplied real ones (keeps the map + directions accurate).
      if (match) {
        // Backfill coordinates/address on the existing venue (PATCH is by slug).
        if ((hasCoords || address || mapsUrl) && match.slug) {
          await apiRequest<BackendVenue>(ENDPOINTS.venues.detail(match.slug), {
            method: "PATCH",
            tenant: true,
            body: {
              ...(address ? { addressLine1: address } : {}),
              ...(hasCoords ? { latitude, longitude } : {}),
              ...(mapsUrl ? { mapsUrl } : {}),
            },
          }).catch(() => null);
        }
        return match.id;
      }
      const created = await apiRequest<BackendVenue>(ENDPOINTS.venues.create, {
        method: "POST",
        tenant: true,
        body: {
          name,
          addressLine1: address?.trim() || name,
          city,
          state: "Gujarat",
          country: "India",
          ...(hasCoords ? { latitude, longitude } : {}),
          ...(mapsUrl ? { mapsUrl } : {}),
          ...(capacity ? { capacity } : {}),
        },
      });
      return created?.id ?? null;
    } catch {
      return null; // venue is optional — don't block event creation
    }
  },

  async findOrCreateCategory(name: string): Promise<string | null> {
    try {
      const existing = await apiRequest<BackendCategory[]>(ENDPOINTS.categories.eventCategoriesList, {
        tenant: true,
        query: { search: name, limit: 20 },
      });
      const match = existing?.find((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase());
      if (match) return match.id;
      const created = await apiRequest<BackendCategory>(ENDPOINTS.categories.eventCategoriesCreate, {
        method: "POST",
        tenant: true,
        body: { name },
      });
      return created?.id ?? null;
    } catch {
      return null;
    }
  },

  /**
   * Full event-creation flow: upload images → resolve venue & category →
   * create the event (draft) → create one ticket type per tier. Returns the
   * created event. Throws if the core event create fails.
   */
  async createFull(input: CreateEventInput): Promise<BackendEvent> {
    const [bannerAssetId, thumbnailAssetId] = await Promise.all([
      input.bannerImage ? assetsService.upload(input.bannerImage, "banner").then((a) => a.id).catch(() => null) : Promise.resolve(null),
      input.thumbnailImage ? assetsService.upload(input.thumbnailImage, "thumbnail").then((a) => a.id).catch(() => null) : Promise.resolve(null),
    ]);

    const [venueId, categoryId] = await Promise.all([
      input.venueName
        ? this.findOrCreateVenue({
            name: input.venueName,
            city: input.city,
            capacity: input.capacity,
            address: input.address,
            latitude: input.latitude,
            longitude: input.longitude,
            mapsUrl: input.mapsUrl,
          })
        : Promise.resolve(null),
      input.categoryName ? this.findOrCreateCategory(input.categoryName) : Promise.resolve(null),
    ]);

    const { dates, startDateTime, endDateTime } = buildDatesPayload(input.dates);

    const event = await apiRequest<BackendEvent>(ENDPOINTS.events.create, {
      method: "POST",
      tenant: true,
      body: {
        title: input.title,
        ...(input.description ? { description: input.description } : {}),
        // Explicit tagline → shortDescription; fall back to a trimmed description.
        ...(input.shortDescription
          ? { shortDescription: input.shortDescription.slice(0, 500) }
          : input.description
            ? { shortDescription: input.description.slice(0, 200) }
            : {}),
        ...(input.termsAndConditions ? { termsAndConditions: input.termsAndConditions } : {}),
        ...(input.cancellationPolicy ? { cancellationPolicy: input.cancellationPolicy } : {}),
        ...(input.faq && input.faq.length ? { faq: input.faq } : {}),
        startDateTime,
        endDateTime,
        dates,
        timezone: TZ,
        ...(venueId ? { venueId } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(bannerAssetId ? { bannerAssetId } : {}),
        ...(thumbnailAssetId ? { thumbnailAssetId } : {}),
        ...(input.capacity ? { maxCapacity: input.capacity } : {}),
        ...(input.artistIds && input.artistIds.length ? { artistIds: input.artistIds } : {}),
        status: input.status ?? "draft",
      },
    });

    // Create ticket tiers (best-effort per tier; a failed tier doesn't void the event).
    await Promise.all(
      input.tiers
        .filter((t) => t.name.trim() && t.quantity > 0)
        .map((t) =>
          apiRequest<BackendTicketType>(ENDPOINTS.ticketTypes.create, {
            method: "POST",
            tenant: true,
            body: {
              eventId: event.id,
              name: t.name.trim(),
              price: t.price,
              totalQuantity: t.quantity,
              entryCount: t.entry && t.entry > 0 ? t.entry : 1,
              isRefundable: t.isRefundable ?? false,
              status: "active",
              visibility: "public",
            },
          }).catch(() => null),
        ),
    );

    return event;
  },

  /**
   * Full event-edit flow, mirroring createFull but for an existing event — works
   * regardless of the event's status (draft OR published). Uploads any newly-picked
   * images, resolves the venue & category, PATCHes every event field (optimistic-
   * locked on the event's updatedAt), then reconciles ticket tiers: existing tiers
   * dropped from the form are deleted, tiers with an id are updated, new tiers are
   * created. Returns the updated event.
   */
  async updateFull(input: UpdateEventInput): Promise<BackendEvent> {
    // Only touch an image field that actually changed: a fresh data: URI is uploaded,
    // an explicit null clears it, and an unchanged existing URL is left alone (omitted).
    const imagePatch: Record<string, unknown> = {};
    if (input.bannerImage === null) {
      imagePatch.bannerAssetId = null;
    } else if (isDataUri(input.bannerImage)) {
      const asset = await assetsService.upload(input.bannerImage, "banner").catch(() => null);
      if (asset) imagePatch.bannerAssetId = asset.id;
    }
    if (input.thumbnailImage === null) {
      imagePatch.thumbnailAssetId = null;
    } else if (isDataUri(input.thumbnailImage)) {
      const asset = await assetsService.upload(input.thumbnailImage, "thumbnail").catch(() => null);
      if (asset) imagePatch.thumbnailAssetId = asset.id;
    }

    const [venueId, categoryId] = await Promise.all([
      input.venueName
        ? this.findOrCreateVenue({
            name: input.venueName,
            city: input.city,
            capacity: input.capacity,
            address: input.address,
            latitude: input.latitude,
            longitude: input.longitude,
            mapsUrl: input.mapsUrl,
          })
        : Promise.resolve(null),
      input.categoryName ? this.findOrCreateCategory(input.categoryName) : Promise.resolve(null),
    ]);

    const { dates, startDateTime, endDateTime } = buildDatesPayload(input.dates);

    const event = await this.update(input.slug, {
      title: input.title,
      shortDescription: input.shortDescription?.trim() ? input.shortDescription.trim().slice(0, 500) : null,
      description: input.description?.trim() ? input.description.trim() : null,
      termsAndConditions: input.termsAndConditions?.trim() ? input.termsAndConditions.trim() : null,
      cancellationPolicy: input.cancellationPolicy?.trim() ? input.cancellationPolicy.trim() : null,
      faq: input.faq && input.faq.length ? input.faq : null,
      startDateTime,
      endDateTime,
      dates,
      timezone: TZ,
      ...(venueId ? { venueId } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(input.capacity ? { maxCapacity: input.capacity } : {}),
      artistIds: input.artistIds ?? [],
      ...imagePatch,
      lastKnownUpdatedAt: input.lastKnownUpdatedAt,
    });

    await this.syncTicketTypes(event.id, input.tiers, input.existingTicketTypes);

    return event;
  },

  /**
   * Reconcile an event's ticket tiers against the edited form (best-effort per tier
   * so one failure — e.g. shrinking quantity below what's already sold — never voids
   * the whole edit).
   */
  async syncTicketTypes(eventId: string, tiers: EditableTier[], existing: BackendTicketType[]) {
    const validTiers = tiers.filter((t) => t.name.trim() && t.quantity > 0);
    const keptIds = new Set(validTiers.map((t) => t.id).filter(Boolean));
    const byId = new Map(existing.map((e) => [e.id, e]));

    // Delete tiers the organizer removed.
    await Promise.all(
      existing
        .filter((e) => !keptIds.has(e.id))
        .map((e) =>
          apiRequest(ENDPOINTS.ticketTypes.detail(e.slug), {
            method: "DELETE",
            tenant: true,
            body: { lastKnownUpdatedAt: e.updatedAt },
          }).catch(() => null),
        ),
    );

    // Update existing tiers; create brand-new ones.
    await Promise.all(
      validTiers.map((t) => {
        const entryCount = t.entry && t.entry > 0 ? t.entry : 1;
        if (t.id && t.slug) {
          const ex = byId.get(t.id);
          return apiRequest<BackendTicketType>(ENDPOINTS.ticketTypes.detail(t.slug), {
            method: "PATCH",
            tenant: true,
            body: {
              name: t.name.trim(),
              price: t.price,
              totalQuantity: t.quantity,
              entryCount,
              isRefundable: t.isRefundable ?? false,
              lastKnownUpdatedAt: ex?.updatedAt,
            },
          }).catch(() => null);
        }
        return apiRequest<BackendTicketType>(ENDPOINTS.ticketTypes.create, {
          method: "POST",
          tenant: true,
          body: {
            eventId,
            name: t.name.trim(),
            price: t.price,
            totalQuantity: t.quantity,
            entryCount,
            isRefundable: t.isRefundable ?? false,
            status: "active",
            visibility: "public",
          },
        }).catch(() => null);
      }),
    );
  },
};
