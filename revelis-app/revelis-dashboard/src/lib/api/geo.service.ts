import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";

export interface ResolvedMaps {
  latitude: number;
  longitude: number;
  /** The expanded (final) Google Maps URL coordinates were read from. */
  resolvedUrl: string;
}

// Server-side helpers that need to reach past browser CORS.
export const geoService = {
  /**
   * Resolve a pasted Google Maps link — including short/share links
   * (maps.app.goo.gl) and /place/ URLs that carry no coordinates in their text —
   * into lat/lng by following redirects on the backend. Returns null when the
   * link can't be resolved (or the endpoint isn't available yet).
   */
  async resolveMaps(url: string): Promise<ResolvedMaps | null> {
    try {
      const res = await apiRequest<{ result: ResolvedMaps | null }>(ENDPOINTS.geo.resolveMaps, {
        query: { url },
      });
      return res?.result ?? null;
    } catch {
      return null;
    }
  },
};
