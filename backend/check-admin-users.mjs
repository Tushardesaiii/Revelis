/**
 * Check which users have is_platform_admin = true in the live DB.
 * Run with: node check-admin-users.mjs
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

  // Discover actual columns in users table
  const cols = await client.query(`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users'
    ORDER BY ordinal_position
  `);
  const colNames = cols.rows.map(r => r.column_name);
  console.log('=== users table columns ===');
  console.log(colNames.join(', '));
  console.log('');

  // Build safe select using only columns that exist
  const wantCols = ['id', 'email', 'username', 'phone_number', 'mobile', 'phone', 'is_platform_admin', 'created_at'];
  const safeCols = wantCols.filter(c => colNames.includes(c));
  const selectCols = safeCols.join(', ');

  // List all platform admins
  const admins = await client.query(`SELECT ${selectCols} FROM users WHERE is_platform_admin = true ORDER BY created_at`);
  console.log('=== Users with is_platform_admin = true ===');
  if (admins.rows.length === 0) {
    console.log('NONE — no platform admin exists!');
  } else {
    for (const r of admins.rows) {
      console.log(JSON.stringify(r, null, 2));
    }
  }
  console.log('');

  // List all users (oldest first, up to 20)
  const all = await client.query(`SELECT ${selectCols} FROM users ORDER BY created_at LIMIT 20`);
  console.log('=== All users (up to 20, oldest first) ===');
  for (const r of all.rows) {
    console.log(`  [${r.is_platform_admin ? 'ADMIN' : '     '}] ${JSON.stringify(r)}`);
  }

  await client.end();
}

run().catch(async (err) => {
  console.error('Fatal error:', err.message);
  await client.end().catch(() => {});
  process.exit(1);
});