import { readFileSync } from 'fs';
import postgres from 'postgres';

const envFile = readFileSync(new URL('./.env', import.meta.url), 'utf8');
const dbUrl = envFile.split('\n').find(l => l.startsWith('DATABASE_URL='))?.replace('DATABASE_URL=', '').trim();
const sql = postgres(dbUrl, { ssl: 'require', max: 1 });

// Check all tables that have schema mismatches
const tables = ['assets', 'event_dates'];

for (const table of tables) {
  const cols = await sql`
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_name = ${table}
    ORDER BY ordinal_position
  `;
  console.log(`\n=== ${table} ===`);
  if (cols.length === 0) {
    console.log('  TABLE DOES NOT EXIST');
  } else {
    cols.forEach(r => console.log(`  ${r.column_name} | ${r.data_type} | nullable:${r.is_nullable}`));
  }
}

// Also check __drizzle_migrations table
const migrations = await sql`
  SELECT table_name FROM information_schema.tables WHERE table_name = '__drizzle_migrations'
`;
console.log('\n__drizzle_migrations table exists:', migrations.length > 0);

await sql.end();