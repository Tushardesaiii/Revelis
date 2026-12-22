import { readFileSync } from 'fs';
import postgres from 'postgres';

const envFile = readFileSync(new URL('./.env', import.meta.url), 'utf8');
const dbUrl = envFile.split('\n').find(l => l.startsWith('DATABASE_URL='))?.replace('DATABASE_URL=', '').trim();
const sql = postgres(dbUrl, { ssl: 'require', max: 1 });

console.log('Fixing assets table schema mismatch...');

// The Drizzle schema expects: id, bucket, key, mime_type, size, uploaded_by (uuid FK to users), created_at, updated_at
// The actual DB has:          id, bucket, key, mime_type, size, url, created_by_user_id, created_at
//
// Fix:
// 1. Add uploaded_by column (maps to created_by_user_id)
// 2. Add updated_at column
// 3. Migrate data from created_by_user_id to uploaded_by
// 4. Keep url and created_by_user_id for backward compat (don't drop them)

try {
  // Step 1: Add uploaded_by column if it doesn't exist
  await sql`ALTER TABLE assets ADD COLUMN IF NOT EXISTS uploaded_by uuid REFERENCES users(id) ON DELETE SET NULL`;
  console.log('✓ Added uploaded_by column');

  // Step 2: Add updated_at column if it doesn't exist
  await sql`ALTER TABLE assets ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now()`;
  console.log('✓ Added updated_at column');

  // Step 3: Migrate existing data from created_by_user_id to uploaded_by
  const migrated = await sql`UPDATE assets SET uploaded_by = created_by_user_id WHERE uploaded_by IS NULL AND created_by_user_id IS NOT NULL`;
  console.log(`✓ Migrated ${migrated.count} rows from created_by_user_id to uploaded_by`);

  // Step 4: Verify final structure
  const cols = await sql`
    SELECT column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_name = 'assets'
    ORDER BY ordinal_position
  `;
  console.log('\nFinal assets table columns:');
  cols.forEach(r => console.log(`  ${r.column_name} | ${r.data_type} | nullable:${r.is_nullable}`));

} catch (e) {
  console.error('Error:', e.message);
} finally {
  await sql.end();
}