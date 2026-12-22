// src/modules/artist/controllers/discoveryController.ts
import type { Context } from 'hono';
import { ArtistDiscoveryQuerySchema } from '../validators/discoveryValidator.js';
import { discoveryService } from '../services/discoveryService.js';
import { resolveCdnUrl } from '../../../lib/media-url.js';

export const discoverArtists = async (c: Context) => {
  const tenant = c.get('tenant');
  const tenantId = tenant?.id;
  const query = c.req.query();
  const payload = ArtistDiscoveryQuerySchema.parse({ tenantId, ...query });

  const results = (await discoveryService.discover(payload)) as any[];
  // Same baked-URL staleness fix as directoryService.mapArtist — see lib/media-url.ts.
  const withFreshImages = results.map((r) => ({
    ...r,
    profileImageUrl: resolveCdnUrl(undefined, r.profileImageUrl ?? null),
    coverImageUrl: resolveCdnUrl(undefined, r.coverImageUrl ?? null)
  }));
  return c.json(withFreshImages);
};
