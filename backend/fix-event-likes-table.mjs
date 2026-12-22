/**
 * Create the event_likes table in the live DB.
 * Run with: node fix-event-likes-table.mjs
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
    WHERE table_schema = 'public' AND table_name = 'event_likes'
  `);

  if (exists.rows.length > 0) {
    console.log('✓ event_likes table already exists — nothing to do.');
    await client.end();
    return;
  }

  console.log('Creating event_likes table...');

  await client.query(`
    CREATE TABLE "public"."event_likes" (
      "id"         uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
      "event_id"   uuid        NOT NULL REFERENCES "public"."events"("id") ON DELETE CASCADE,
      "user_id"    uuid        NOT NULL REFERENCES "public"."users"("id") ON DELETE CASCADE,
      "created_at" timestamptz NOT NULL DEFAULT now()
    )
  `);
  console.log('✓ Table created');

  await client.query(`CREATE UNIQUE INDEX IF NOT EXISTS "event_likes_event_user_unique" ON "public"."event_likes" USING btree ("event_id", "user_id")`);
  await client.query(`CREATE INDEX IF NOT EXISTS "event_likes_event_id_idx" ON "public"."event_likes" USING btree ("event_id")`);
  await client.query(`CREATE INDEX IF NOT EXISTS "event_likes_user_id_idx" ON "public"."event_likes" USING btree ("user_id")`);
  console.log('✓ Indexes created');

  await client.end();
  console.log('\n✅ event_likes table created. The mobile app feed should now load.');
}

run().catch(async (err) => {
  console.error('Fatal error:', err.message);
  await client.end().catch(() => {});
  process.exit(1);
});