/**
 * Standalone script to add missing columns to the artists table.
 * Run with: node run-artists-migration.mjs
 * Uses DATABASE_URL from backend/.env
 */
import { readFileSync } from 'fs';
import { createRequire } from 'module';

// Parse .env manually
const envContent = readFileSync(new URL('./.env', import.meta.url), 'utf8');
const env = {};
for (const line of envContent.split('\n')) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const idx = trimmed.indexOf('=');
  if (idx === -1) continue;
  env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
}

// Use DATABASE_URL parsed from backend/.env
const DATABASE_URL = env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('DATABASE_URL not found in .env');
  process.exit(1);
}

console.log('Connecting to database...');
console.log('URL (masked):', DATABASE_URL.replace(/:([^:@]+)@/, ':***@'));

const require = createRequire(import.meta.url);
let pg;
try {
  pg = require('pg');
} catch {
  console.error('pg package not found. Run: npm install pg');
  process.exit(1);
}

const { Client } = pg;
// Strip sslrootcert=system from the URL — pg on Windows can't resolve it;
// we pass ssl options directly instead.
const cleanUrl = DATABASE_URL.replace(/[&?]sslrootcert=[^&]*/g, '');
const client = new Client({ connectionString: cleanUrl, ssl: { rejectUnauthorized: false } });

async function run() {
  await client.connect();
  console.log('Connected.\n');

  const steps = [
    {
      name: 'Add verification_status column (existing rows → verified)',
      sql: `ALTER TABLE "public"."artists" ADD COLUMN IF NOT EXISTS "verification_status" "artist_verification_status" NOT NULL DEFAULT 'verified'`,
    },
    {
      name: 'Change verification_status default to pending for new artists',
      sql: `ALTER TABLE "public"."artists" ALTER COLUMN "verification_status" SET DEFAULT 'pending'`,
    },
    {
      name: 'Add created_by_user_id column',
      sql: `ALTER TABLE "public"."artists" ADD COLUMN IF NOT EXISTS "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL`,
    },
    {
      name: 'Add source column',
      sql: `ALTER TABLE "public"."artists" ADD COLUMN IF NOT EXISTS "source" varchar(20) NOT NULL DEFAULT 'platform'`,
    },
    {
      name: 'Create index on created_by_user_id',
      sql: `CREATE INDEX IF NOT EXISTS "artists_created_by_user_id_idx" ON "artists" USING btree ("created_by_user_id")`,
    },
  ];

  let allOk = true;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    process.stdout.write(`Step ${i + 1}: ${step.name}... `);
    try {
      await client.query(step.sql);
      console.log('✓ OK');
    } catch (err) {
      console.log('✗ FAILED');
      console.error(`  Error: ${err.message}`);
      allOk = false;
    }
  }

  await client.end();

  if (allOk) {
    console.log('\n✅ All steps completed successfully. Custom artist feature should now work.');
  } else {
    console.log('\n⚠️  Some steps failed (see errors above). The pscale_api_* user may lack DDL permissions.');
    console.log('   You need to run the failing SQL statements in the PlanetScale console with an admin user.');
  }
}

run().catch(async (err) => {
  console.error('Fatal error:', err.message);
  await client.end().catch(() => {});
  process.exit(1);
});