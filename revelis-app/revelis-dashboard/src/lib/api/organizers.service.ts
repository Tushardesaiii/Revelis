import { apiRequest, apiRequestWithMeta } from "./client";
import { ENDPOINTS } from "./endpoints";
import { assetsService } from "./assets.service";
import type { BackendOrganizer } from "./types";

// The fields the onboarding/profile form edits. Images may be passed as a
// base64 data URI (newly picked) or an existing absolute URL (unchanged).
export interface OrganizerProfileInput {
  name: string;
  displayName?: string | null;
  description?: string | null;
  bio?: string | null;
  logo?: string | null; // data URI or URL
  coverImage?: string | null; // data URI or URL
  website?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  twitterX?: string | null;
  youtube?: string | null;
  supportEmail?: string | null;
  supportPhone?: string | null;
  emergencyHelplineNumber?: string | null;
  emergencyWhatsappNumber?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
}

const isDataUri = (v: string | null | undefined): v is string => !!v && v.startsWith("data:");

// Drop empty strings so optional URL/email fields don't fail backend validation.
function clean(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (v === "" || v === undefined) continue;
    out[k] = v;
  }
  return out;
}

// Upload any data-URI images, returning the asset id + url to persist.
async function resolveImages(input: OrganizerProfileInput) {
  const result: Record<string, unknown> = {};
  if (isDataUri(input.logo)) {
    const a = await assetsService.upload(input.logo, "cover");
    result.logo = a.url;
    result.logoAssetId = a.id;
  } else if (input.logo !== undefined) {
    result.logo = input.logo;
  }
  if (isDataUri(input.coverImage)) {
    const a = await assetsService.upload(input.coverImage, "banner");
    result.coverImage = a.url;
    result.bannerAssetId = a.id;
  } else if (input.coverImage !== undefined) {
    result.coverImage = input.coverImage;
  }
  return result;
}

function toBody(input: OrganizerProfileInput, images: Record<string, unknown>) {
  const { logo: _l, coverImage: _c, ...rest } = input;
  void _l;
  void _c;
  return clean({ ...rest, ...images });
}

export const organizersService = {
  /** The current tenant's organizer profile, or null if not created yet. */
  async myProfile(): Promise<BackendOrganizer | null> {
    const { data } = await apiRequestWithMeta<BackendOrganizer[]>(ENDPOINTS.organizers.list, {
      tenant: true,
      query: { limit: 1, sortBy: "createdAt", sortOrder: "asc" },
    });
    return data?.[0] ?? null;
  },

  get(slug: string) {
    return apiRequest<BackendOrganizer>(ENDPOINTS.organizers.detail(slug), { tenant: true });
  },

  async create(input: OrganizerProfileInput): Promise<BackendOrganizer> {
    const images = await resolveImages(input);
    return apiRequest<BackendOrganizer>(ENDPOINTS.organizers.create, {
      method: "POST",
      tenant: true,
      body: toBody(input, images),
    });
  },

  async update(slug: string, lastKnownUpdatedAt: string, input: OrganizerProfileInput): Promise<BackendOrganizer> {
    const images = await resolveImages(input);
    return apiRequest<BackendOrganizer>(ENDPOINTS.organizers.detail(slug), {
      method: "PATCH",
      tenant: true,
      body: { ...toBody(input, images), lastKnownUpdatedAt },
    });
  },
};
