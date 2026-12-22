/**
 * Add `maps_url` to venues (idempotent). Additive.
 * Run: `npm run create:venue-maps`.
 *
 * Stores the exact Google Maps URL an organizer pasted (share/short link or
 * place URL) so the app's "Get Directions" can open the precise place instead of
 * only reconstructing a link from lat/lng.
 */
import { sql } from '../db/client.js';

async function main() {
  console.log('▶ Altering venues (maps_url)…');

  await sql`ALTER TABLE venues ADD COLUMN IF NOT EXISTS maps_url text`;

  console.log('✅ venues.maps_url is ready.');
  await sql.end();
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
