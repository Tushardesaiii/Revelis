import { apiRequest, apiRequestWithMeta } from "./client";
import { ENDPOINTS } from "./endpoints";
import { assetsService } from "./assets.service";
import type { BackendStory, StoryOwnerType } from "./types";

export interface CreateStoryInput {
  ownerType: StoryOwnerType;
  ownerId: string;
  /** base64 data URI of the media (image only for now) */
  image: string;
  caption?: string;
}

export const storiesService = {
  async list(params?: { ownerType?: StoryOwnerType; ownerId?: string; limit?: number; page?: number }) {
    const { data, meta } = await apiRequestWithMeta<BackendStory[]>(ENDPOINTS.stories.list, {
      tenant: true,
      query: { limit: 50, ...params },
    });
    return { items: data ?? [], meta };
  },

  /** Upload the media, then create the story pointing at the served URL. */
  async create(input: CreateStoryInput): Promise<BackendStory> {
    const asset = await assetsService.upload(input.image, "gallery");
    return apiRequest<BackendStory>(ENDPOINTS.stories.create, {
      method: "POST",
      tenant: true,
      body: {
        ownerType: input.ownerType,
        ownerId: input.ownerId,
        mediaUrl: asset.url,
        mediaType: "image",
        ...(input.caption ? { caption: input.caption } : {}),
      },
    });
  },

  /**
   * "Add to app" — re-points a submitted story at an event so it joins the
   * public story rail (the consumer feed only serves ownerType='event').
   * Refreshes the 24h window server-side, so it goes live for a full day.
   */
  promote(id: string, eventId: string): Promise<BackendStory> {
    return apiRequest<BackendStory>(ENDPOINTS.stories.promote(id), {
      method: "POST",
      tenant: true,
      body: { eventId },
    });
  },

  remove(id: string): Promise<BackendStory> {
    return apiRequest<BackendStory>(ENDPOINTS.stories.detail(id), { method: "DELETE", tenant: true });
  },
};
