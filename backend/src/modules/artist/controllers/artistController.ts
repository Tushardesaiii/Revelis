// src/modules/artist/controllers/artistController.ts
import type { Context } from 'hono';
import { artistService } from '../services/artistService.js';
import { artistRepository } from '../repositories/artistRepository.js';
import { ArtistCreateSchema } from '../validators/artistCreateValidator.js';
import { ArtistUpdateSchema } from '../validators/artistUpdateValidator.js';
import { resolveCdnUrl } from '../../../lib/media-url.js';

// This tenant-scoped CRUD module is separate from directoryService.ts's
// platform-wide artist directory but writes the same profileImageUrl/
// coverImageUrl columns as a client-supplied absolute URL — same baked-URL
// staleness bug, same fix (see lib/media-url.ts).
function withFreshArtistImages<T extends { profileImageUrl?: string | null; coverImageUrl?: string | null }>(
  row: T | null | undefined
): T | null | undefined {
  if (!row) return row;
  return {
    ...row,
    profileImageUrl: resolveCdnUrl(undefined, row.profileImageUrl ?? null),
    coverImageUrl: resolveCdnUrl(undefined, row.coverImageUrl ?? null)
  };
}

export const createArtist = async (c: Context) => {
  const payload = await c.req.json();
  const tenant = c.get('tenant');
  const tenantId = tenant?.id as string;
  const parsed = ArtistCreateSchema.parse({ ...payload, tenantId });
  const artist = await artistService.create(parsed);
  return c.json(withFreshArtistImages(artist), 201);
};

export const getArtist = async (c: Context) => {
  const slug = c.req.param('slug') as string;
  const tenant = c.get('tenant');
  const tenantId = tenant?.id as string;
  const artist = await artistService.findBySlug(tenantId, slug);
  if (!artist) return c.json({ error: 'Artist not found' }, 404);
  return c.json(withFreshArtistImages(artist));
};

export const listArtists = async (c: Context) => {
  const tenant = c.get('tenant');
  const tenantId = tenant?.id as string;
  const query = c.req.query();
  const artistsList = await artistRepository.list({ tenantId, ...query } as any);
  return c.json((artistsList as any[]).map((a) => withFreshArtistImages(a)));
};

export const updateArtist = async (c: Context) => {
  const slug = c.req.param('slug') as string;
  const tenant = c.get('tenant');
  const tenantId = tenant?.id as string;
  const payload = await c.req.json();
  const parsed = ArtistUpdateSchema.parse({ ...payload, tenantId, slug });
  const existing = await artistService.findBySlug(tenantId, slug);
  if (!existing) return c.json({ error: 'Artist not found' }, 404);
  const updated = await artistService.update(tenantId, existing.id, parsed, parsed.version ?? 0);
  return c.json(withFreshArtistImages(updated));
};

export const deleteArtist = async (c: Context) => {
  const slug = c.req.param('slug') as string;
  const tenant = c.get('tenant');
  const tenantId = tenant?.id as string;
  const existing = await artistService.findBySlug(tenantId, slug);
  if (!existing) return c.json({ error: 'Artist not found' }, 404);
  await artistService.softDelete(tenantId, existing.id);
  return c.json({ success: true }, 200);
};
