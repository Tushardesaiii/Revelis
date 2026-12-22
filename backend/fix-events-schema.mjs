/**
 * Add missing columns to the events table.
 * Run with: node fix-events-schema.mjs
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

  // Check what columns events table actually has
  const cols = await client.query(`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'events'
    ORDER BY ordinal_position
  `);
  const colNames = cols.rows.map(r => r.column_name);
  console.log('=== events table columns ===');
  console.log(colNames.join(', '));
  console.log('');

  const steps = [
    {
      name: 'Add faq column to events (jsonb, nullable)',
      sql: `ALTER TABLE "public"."events" ADD COLUMN IF NOT EXISTS "faq" jsonb`,
      needed: !colNames.includes('faq'),
    },
    {
      name: 'Add rejection_reason column to events',
      sql: `ALTER TABLE "public"."events" ADD COLUMN IF NOT EXISTS "rejection_reason" text`,
      needed: !colNames.includes('rejection_reason'),
    },
    {
      name: 'Add deleted_at column to events',
      sql: `ALTER TABLE "public"."events" ADD COLUMN IF NOT EXISTS "deleted_at" timestamptz`,
      needed: !colNames.includes('deleted_at'),
    },
  ];

  let allOk = true;
  for (const step of steps) {
    if (!step.needed) {
      console.log(`✓ SKIP (already exists): ${step.name}`);
      continue;
    }
    process.stdout.write(`Adding: ${step.name}... `);
    try {
      await client.query(step.sql);
      console.log('✓ OK');
    } catch (err) {
      console.log('✗ FAILED');
      console.error(`  Error: ${err.message}`);
      allOk = false;
    }
  }

  // Verify final state
  const cols2 = await client.query(`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'events'
    ORDER BY ordinal_position
  `);
  console.log('\n=== events table columns after migration ===');
  console.log(cols2.rows.map(r => r.column_name).join(', '));

  await client.end();

  if (allOk) {
    console.log('\n✅ Events schema fixed. Event creation should now work.');
  } else {
    console.log('\n⚠️  Some steps failed.');
  }
}

run().catch(async (err) => {
  console.error('Fatal error:', err.message);
  await client.end().catch(() => {});
  process.exit(1);
});