import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";

// Event photo galleries are media assets linked to an event with role 'gallery'
// (backend media module). Responses use the standard { success, data } envelope
// (a global interceptor wraps the media controllers' raw c.json()).

export interface GalleryPhoto {
  id: string; // media asset id (used to unlink/remove)
  originalFileName: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  displayOrder: number;
  cdnUrl: string;
  originalUrl: string;
}

export const galleryService = {
  list(eventId: string): Promise<GalleryPhoto[]> {
    return apiRequest<GalleryPhoto[]>(ENDPOINTS.gallery.listByEvent(eventId), { tenant: true });
  },

  /** Upload a base64 image and link it to the event's gallery. */
  upload(eventId: string, image: string, fileName?: string): Promise<GalleryPhoto> {
    return apiRequest<GalleryPhoto>(ENDPOINTS.media.uploadDirect, {
      method: "POST",
      tenant: true,
      body: { image, entityType: "event", entityId: eventId, role: "gallery", fileName },
    });
  },

  /** Remove a photo from the event gallery (unlink). */
  remove(eventId: string, mediaAssetId: string): Promise<{ success: boolean }> {
    return apiRequest<{ success: boolean }>(ENDPOINTS.media.link, {
      method: "DELETE",
      tenant: true,
      body: { mediaAssetId, entityType: "event", entityId: eventId, role: "gallery" },
    });
  },
};
