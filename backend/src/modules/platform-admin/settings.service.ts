import { desc, eq, sql } from 'drizzle-orm';

import { db } from '../../db/client.js';
import { platformSettings } from '../../db/schema/platform-settings.js';

// Global, superadmin-curated configuration. There is exactly one row (guaranteed
// by the migration seed + singleton unique index); we always read/update the
// most-recent one and lazily create a default if somehow missing.

const DEFAULT_CONVENIENCE_FEE_BPS = 900; // 9%
const DEFAULT_GST_BPS = 1800; // 18%

export interface PlatformSettingsDTO {
  convenienceFeeBps: number;
  convenienceFeePercent: number;
  gstBps: number;
  gstPercent: number;
  updatedAt: string | null;
}

function toDto(row: typeof platformSettings.$inferSelect | null): PlatformSettingsDTO {
  const bps = row?.convenienceFeeBps ?? DEFAULT_CONVENIENCE_FEE_BPS;
  const gstBps = row?.gstBps ?? DEFAULT_GST_BPS;
  return {
    convenienceFeeBps: bps,
    convenienceFeePercent: bps / 100,
    gstBps,
    gstPercent: gstBps / 100,
    updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null
  };
}

async function readRow(): Promise<typeof platformSettings.$inferSelect | null> {
  // Try the full Drizzle select (includes gst_bps). If the column doesn't exist
  // yet in the live DB (error 42703), fall back to a raw query without it and
  // synthesise the default so the rest of the service still works.
  let row: typeof platformSettings.$inferSelect | undefined;
  try {
    [row] = await db.select().from(platformSettings).orderBy(desc(platformSettings.updatedAt)).limit(1);
  } catch (err: any) {
    const code: string = err?.code ?? err?.cause?.code ?? '';
    if (code === '42703') {
      // gst_bps column missing — query without it and fill in the default.
      const rows = await db.execute<{
        id: string;
        singleton: boolean;
        convenience_fee_bps: number;
        updated_by_user_id: string | null;
        created_at: Date;
        updated_at: Date;
      }>(sql`SELECT "id","singleton","convenience_fee_bps","updated_by_user_id","created_at","updated_at"
             FROM "platform_settings" ORDER BY "updated_at" DESC LIMIT 1`);
      const raw = (rows as any).rows?.[0] ?? rows[0];
      if (raw) {
        row = {
          id: raw.id,
          singleton: raw.singleton,
          convenienceFeeBps: raw.convenience_fee_bps,
          gstBps: DEFAULT_GST_BPS,
          updatedByUserId: raw.updated_by_user_id,
          createdAt: raw.created_at,
          updatedAt: raw.updated_at
        } as typeof platformSettings.$inferSelect;
      }
    } else {
      throw err;
    }
  }
  if (row) return row;
  // Self-heal: create the singleton default row if it doesn't exist yet.
  const [created] = await db
    .insert(platformSettings)
    .values({ singleton: true, convenienceFeeBps: DEFAULT_CONVENIENCE_FEE_BPS })
    .onConflictDoNothing({ target: platformSettings.singleton })
    .returning();
  if (created) return created;
  const [existing] = await db.select().from(platformSettings).limit(1);
  return existing ?? null;
}

export async function getPlatformSettings(): Promise<PlatformSettingsDTO> {
  return toDto(await readRow());
}

// --- fees, cached for the booking hot path ----------------------------------

let cachedBps: number | null = null;
let cachedGstBps: number | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 60_000;

async function refreshCache(): Promise<typeof platformSettings.$inferSelect | null> {
  const row = await readRow();
  cachedBps = row?.convenienceFeeBps ?? DEFAULT_CONVENIENCE_FEE_BPS;
  cachedGstBps = row?.gstBps ?? DEFAULT_GST_BPS;
  cachedAt = Date.now();
  return row;
}

/** The configured convenience fee in basis points (cached ~60s). */
export async function getConvenienceFeeBps(): Promise<number> {
  const now = Date.now();
  if (cachedBps !== null && now - cachedAt < CACHE_TTL_MS) return cachedBps;
  await refreshCache();
  return cachedBps ?? DEFAULT_CONVENIENCE_FEE_BPS;
}

/** The configured GST rate in basis points (cached ~60s). */
export async function getGstBps(): Promise<number> {
  const now = Date.now();
  if (cachedGstBps !== null && now - cachedAt < CACHE_TTL_MS) return cachedGstBps;
  await refreshCache();
  return cachedGstBps ?? DEFAULT_GST_BPS;
}

/** Update the platform-wide fees (convenience fee + GST, basis points). */
export async function updatePlatformSettings(
  input: { convenienceFeeBps?: number; gstBps?: number },
  updatedByUserId: string | null
): Promise<PlatformSettingsDTO> {
  const current = await readRow();
  const nextConvenience = input.convenienceFeeBps ?? current?.convenienceFeeBps ?? DEFAULT_CONVENIENCE_FEE_BPS;
  const nextGst = input.gstBps ?? current?.gstBps ?? DEFAULT_GST_BPS;
  let updated: typeof platformSettings.$inferSelect | undefined;

  async function tryUpdate(includeGst: boolean) {
    if (current) {
      const setClause: Record<string, any> = {
        convenienceFeeBps: nextConvenience,
        updatedByUserId,
        updatedAt: new Date()
      };
      if (includeGst) setClause.gstBps = nextGst;
      [updated] = await db
        .update(platformSettings)
        .set(setClause)
        .where(eq(platformSettings.id, current.id))
        .returning();
    } else {
      const vals: Record<string, any> = { singleton: true, convenienceFeeBps: nextConvenience, updatedByUserId };
      if (includeGst) vals.gstBps = nextGst;
      [updated] = await db
        .insert(platformSettings)
        .values(vals as any)
        .returning();
    }
  }

  try {
    await tryUpdate(true);
  } catch (err: any) {
    const code: string = err?.code ?? err?.cause?.code ?? '';
    if (code === '42703') {
      // gst_bps column missing — update without it; treat nextGst as in-memory only.
      await tryUpdate(false);
    } else {
      throw err;
    }
  }

  // Invalidate the hot-path cache so the new rates apply immediately.
  cachedBps = updated?.convenienceFeeBps ?? nextConvenience;
  cachedGstBps = updated?.gstBps ?? nextGst;
  cachedAt = Date.now();
  return toDto(updated ?? null);
}
