/**
 * Promote a user to platform admin by email or username.
 * Run with: node promote-admin.mjs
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

  // Promote tushar@speedmvps.com (the real dashboard user)
  const result = await client.query(`
    UPDATE users
    SET is_platform_admin = true
    WHERE email = 'tushar@speedmvps.com'
    RETURNING id, email, username, is_platform_admin
  `);

  if (result.rows.length === 0) {
    console.log('No user found with email tushar@speedmvps.com');
    // Try by username
    const r2 = await client.query(`
      UPDATE users
      SET is_platform_admin = true
      WHERE username = 'tushar'
      RETURNING id, email, username, is_platform_admin
    `);
    if (r2.rows.length === 0) {
      console.log('No user found with username tushar either.');
    } else {
      console.log('✅ Promoted by username:', JSON.stringify(r2.rows[0], null, 2));
    }
  } else {
    console.log('✅ Promoted:', JSON.stringify(result.rows[0], null, 2));
  }

  // Verify final state
  const check = await client.query(`
    SELECT id, email, username, is_platform_admin
    FROM users
    WHERE is_platform_admin = true
    ORDER BY created_at
  `);
  console.log('\n=== All platform admins after update ===');
  for (const r of check.rows) {
    console.log(JSON.stringify(r));
  }

  await client.end();
}

run().catch(async (err) => {
  console.error('Fatal error:', err.message);
  await client.end().catch(() => {});
  process.exit(1);
});