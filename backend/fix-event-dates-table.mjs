/**
 * Create the event_dates table in the live DB.
 * Run with: node fix-event-dates-table.mjs
 */
import { createRequire } from 'module';
import 'dotenv/config';

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error('DATABASE_URL must be set in backend/.env or the environment.');
}

const require = createRequire(import.meta.url);
const { Client } = require('pg');

const client = new Client({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function run() {
  await client.connect();
  console.log('Connected.\n');

  // Check if table already exists
  const exists = await client.query(`
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'event_dates'
  `);

  if (exists.rows.length > 0) {
    console.log('✓ event_dates table already exists — nothing to do.');
    await client.end();
    return;
  }

  console.log('Creating event_dates table...');

  await client.query(`
    CREATE TABLE "public"."event_dates" (
      "id"              uuid          NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
      "tenant_id"       uuid          NOT NULL REFERENCES "public"."tenants"("id") ON DELETE RESTRICT,
      "event_id"        uuid          NOT NULL REFERENCES "public"."events"("id") ON DELETE CASCADE,
      "start_date_time" timestamptz   NOT NULL,
      "end_date_time"   timestamptz   NOT NULL,
      "display_order"   integer       NOT NULL DEFAULT 0,
      "created_at"      timestamptz   NOT NULL DEFAULT now(),
      "updated_at"      timestamptz   NOT NULL DEFAULT now()
    )
  `);
  console.log('✓ Table created');

  // Create indexes
  await client.query(`CREATE INDEX IF NOT EXISTS "event_dates_event_id_idx"    ON "public"."event_dates" USING btree ("event_id")`);
  await client.query(`CREATE INDEX IF NOT EXISTS "event_dates_tenant_id_idx"   ON "public"."event_dates" USING btree ("tenant_id")`);
  await client.query(`CREATE INDEX IF NOT EXISTS "event_dates_event_order_idx" ON "public"."event_dates" USING btree ("event_id", "display_order")`);
  console.log('✓ Indexes created');

  await client.end();
  console.log('\n✅ event_dates table created. Event creation should now work end-to-end.');
}

run().catch(async (err) => {
  console.error('Fatal error:', err.message);
  await client.end().catch(() => {});
  process.exit(1);
});