/**
 * One-off, idempotent repair for a deploy where the code shipped ahead of the
 * DB schema: adds the two columns the live queries select but that were never
 * migrated onto the deployed database —
 *   - venues.maps_url          (public events query selects it → whole feed 500s)
 *   - platform_settings.gst_bps (/public/config + booking select it)
 * Purely additive (ADD COLUMN IF NOT EXISTS), safe to run repeatedly.
 * Run: `npx tsx src/Scripts/fix-missing-columns.ts`
 */
import { sql } from '../db/client.js';

async function main() {
  console.log('▶ Ensuring venues.maps_url…');
  await sql`ALTER TABLE "venues" ADD COLUMN IF NOT EXISTS "maps_url" text`;

  console.log('▶ Ensuring platform_settings.gst_bps…');
  await sql`ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "gst_bps" integer NOT NULL DEFAULT 1800`;

  console.log('▶ Ensuring ticket_types.entry_count…');
  await sql`ALTER TABLE "ticket_types" ADD COLUMN IF NOT EXISTS "entry_count" integer NOT NULL DEFAULT 1`;

  console.log('✅ All columns are present.');
  await sql.end();
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
