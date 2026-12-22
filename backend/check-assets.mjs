import { readFileSync } from 'fs';
import postgres from 'postgres';

// Read DATABASE_URL from .env
const envFile = readFileSync(new URL('./.env', import.meta.url), 'utf8');
const dbUrl = envFile.split('\n').find(l => l.startsWith('DATABASE_URL='))?.replace('DATABASE_URL=', '').trim();

if (!dbUrl) {
  console.error('DATABASE_URL not found in backend/.env');
  process.exit(1);
}

const sql = postgres(dbUrl, { ssl: 'require', max: 1 });

// Check assets table columns
const cols = await sql`
  SELECT column_name, data_type, is_nullable, column_default
  FROM information_schema.columns
  WHERE table_name = 'assets'
  ORDER BY ordinal_position
`;

console.log('=== assets table columns ===');
cols.forEach(r => console.log(`  ${r.column_name} | ${r.data_type} | nullable:${r.is_nullable} | default:${r.column_default}`));

const tableCheck = await sql`SELECT table_name FROM information_schema.tables WHERE table_name = 'assets'`;
console.log('\nTable exists:', tableCheck.length > 0);

await sql.end();