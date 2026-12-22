/**
 * Direct super-admin seed — bypasses createUserRecord/createAuthAccount
 * and inserts using the actual PlanetScale column names.
 *
 *   npx tsx src/Scripts/seed-superadmin-direct.ts
 */
import { sql } from '../db/client.js';
import { hashPassword } from '../lib/password.js';

const EMAIL = 'admin@revelis.app';
const PASSWORD = 'Admin@Revelis2026';
async function main() {
  console.log('▶ Seeding super-admin auth account…\n');

  const passwordHash = await hashPassword(PASSWORD);

  // Check if auth account already exists
  const existing = await sql`
    SELECT id FROM auth_accounts
    WHERE provider = 'email' AND provider_account_id = ${EMAIL}
    LIMIT 1
  `;

  if (existing.length > 0) {
    console.log(`✅ Super-admin already exists: ${EMAIL}`);
    await sql.end();
    process.exit(0);
  }

  // Get the platform admin user id
  const adminUser = await sql`SELECT id FROM users WHERE is_platform_admin = true LIMIT 1`;
  if (!adminUser.length) throw new Error('No platform admin user found — run the INSERT first');
  const USER_ID = adminUser[0].id as string;
  console.log(`• Using user ID: ${USER_ID}`);

  // Insert auth account
  await sql`
    INSERT INTO auth_accounts (
      user_id, provider, provider_account_id, email,
      password_hash, is_primary, is_verified
    ) VALUES (
      ${USER_ID}, 'email', ${EMAIL}, ${EMAIL},
      ${passwordHash}, true, true
    )
  `;

  console.log('✅ Done. Sign in with:');
  console.log(`   Email:    ${EMAIL}`);
  console.log(`   Password: ${PASSWORD}`);
  console.log(`   User ID:  ${USER_ID}\n`);

  await sql.end();
  process.exit(0);
}

main().catch(async (err) => {
  console.error('\n❌ Seed failed:', err instanceof Error ? err.message : err);
  await sql.end();
  process.exit(1);
});