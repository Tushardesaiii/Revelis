// Fix missing columns in the artists table
// Run: node fix-artists-schema.mjs

import 'dotenv/config';
import postgres from 'postgres';

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error('DATABASE_URL must be set in backend/.env or the environment.');
}

const sql = postgres(DATABASE_URL, { ssl: 'require' });

async function main() {
  // 1. Check what columns currently exist
  const cols = await sql`
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_name = 'artists'
    ORDER BY ordinal_position
  `;
  console.log('Current artists columns:', cols.map(c => c.column_name));

  // 2. Check if the enum type exists
  const enumCheck = await sql`
    SELECT typname FROM pg_type WHERE typname = 'artist_verification_status'
  `;
  console.log('Enum exists:', enumCheck.length > 0);

  // 3. Add missing columns with IF NOT EXISTS guards
  const missing = [];

  // created_by_user_id
  const hasCBU = cols.some(c => c.column_name === 'created_by_user_id');
  if (!hasCBU) {
    console.log('Adding created_by_user_id...');
    await sql`ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL`;
    missing.push('created_by_user_id');
  }

  // source
  const hasSource = cols.some(c => c.column_name === 'source');
  if (!hasSource) {
    console.log('Adding source...');
    await sql`ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "source" varchar(20) NOT NULL DEFAULT 'platform'`;
    missing.push('source');
  }

  // verification_status (enum)
  const hasVS = cols.some(c => c.column_name === 'verification_status');
  if (!hasVS) {
    console.log('Adding verification_status...');
    // Ensure enum type exists first
    if (enumCheck.length === 0) {
      await sql`CREATE TYPE "artist_verification_status" AS ENUM('pending', 'verified', 'rejected')`;
      console.log('Created enum artist_verification_status');
    }
    await sql`ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "verification_status" "artist_verification_status" NOT NULL DEFAULT 'pending'`;
    missing.push('verification_status');
  }

  if (missing.length === 0) {
    console.log('All required columns already exist!');
  } else {
    console.log('Added columns:', missing);
  }

  // 4. Verify final state
  const finalCols = await sql`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'artists' ORDER BY ordinal_position
  `;
  console.log('Final artists columns:', finalCols.map(c => c.column_name));

  await sql.end();
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});