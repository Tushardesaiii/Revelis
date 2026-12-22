// src/modules/artist/services/trendingService.ts
import { db } from '../../../db/client.js';
import { artists, artistFollowers } from '../../../db/schema/artist.js';
import { eq, and, count, desc, isNull } from 'drizzle-orm';
import { resolveCdnUrl } from '../../../lib/media-url.js';

export class TrendingService {
  async getTrending(tenantId: string, limit = 10, offset = 0) {
    const sub = db
      .select({ artistId: artistFollowers.artistId, score: count().as('score') })
      .from(artistFollowers)
      .where(eq(artistFollowers.tenantId, tenantId))
      .groupBy(artistFollowers.artistId)
      .as('sub');

    const rows = await db
      .select({
        id: artists.id,
        stageName: artists.stageName,
        slug: artists.slug,
        profileImageUrl: artists.profileImageUrl,
        bio: artists.bio,
        featured: artists.featured,
        verified: artists.verified,
        trendingScore: sub.score
      })
      .from(artists)
      .leftJoin(sub, eq(sub.artistId, artists.id))
      .where(and(eq(artists.tenantId, tenantId), isNull(artists.deletedAt)))
      .orderBy(desc(sub.score))
      .limit(limit)
      .offset(offset);

    // Same baked-URL staleness fix as directoryService.mapArtist — see lib/media-url.ts.
    return rows.map((r) => ({ ...r, profileImageUrl: resolveCdnUrl(undefined, r.profileImageUrl) }));
  }
}

export const trendingService = new TrendingService();
