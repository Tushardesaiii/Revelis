/**
 * Audit which tables exist in the live DB vs the Drizzle schema.
 * Run with: node audit-missing-tables.mjs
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

// All tables defined in the Drizzle schema (from the schema files)
const SCHEMA_TABLES = [
  'users',
  'tenants',
  'tenant_members',
  'sessions',
  'auth_accounts',
  'signup_verification_sessions',
  'verification_tokens',
  'email_verification_tokens',
  'otp_verifications',
  'verification_events',
  'verification_request_logs',
  'profile',
  'organizers',
  'events',
  'event_dates',
  'event_likes',
  'event_series',
  'event_tags',
  'tags',
  'categories',
  'venues',
  'artists',
  'ticket_types',
  'issued_tickets',
  'issued_ticket_counters',
  'issued_ticket_events',
  'booking_orders',
  'booking_order_items',
  'booking_order_item_attendees',
  'booking_order_counters',
  'attendees',
  'payments',
  'user_wallets',
  'ledger',
  'inventory_reservations',
  'inventory_events',
  'assets',
  'storage_objects',
  'storage_variants',
  'storage_integrity_reports',
  'platform_settings',
  'audit_logs',
  'marketing_campaigns',
  'marketing_subscribers',
  'marketing_campaign_deliveries',
  'email_campaigns',
  'email_campaign_recipients',
  'email_deliveries',
  'email_outbox',
  'email_events',
  'email_subscribers',
  'email_preferences',
  'email_suppressions',
  'email_bounces',
  'email_complaints',
  'email_audit_logs',
  'email_segments',
  'email_templates',
];

async function run() {
  await client.connect();
  console.log('Connected.\n');

  const result = await client.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    ORDER BY table_name
  `);
  const liveTables = new Set(result.rows.map(r => r.table_name));

  console.log('=== Tables in live DB ===');
  console.log([...liveTables].join(', '));
  console.log(`\nTotal: ${liveTables.size} tables\n`);

  const missing = SCHEMA_TABLES.filter(t => !liveTables.has(t));
  const extra = [...liveTables].filter(t => !SCHEMA_TABLES.includes(t) && !t.startsWith('drizzle'));

  console.log('=== Missing tables (in schema but NOT in live DB) ===');
  if (missing.length === 0) {
    console.log('None — all schema tables exist!');
  } else {
    missing.forEach(t => console.log(`  ✗ ${t}`));
  }

  console.log('\n=== Extra tables (in live DB but NOT in schema) ===');
  if (extra.length === 0) {
    console.log('None');
  } else {
    extra.forEach(t => console.log(`  + ${t}`));
  }

  await client.end();
}

run().catch(async (err) => {
  console.error('Fatal error:', err.message);
  await client.end().catch(() => {});
  process.exit(1);
});