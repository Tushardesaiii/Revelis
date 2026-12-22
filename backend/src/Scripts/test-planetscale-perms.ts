import 'dotenv/config';
import postgres from 'postgres';

const url = process.env.DATABASE_URL!;

function buildCleanUrl(rawUrl: string): { url: string; ssl: any } {
  let sslmode: string | null = null;
  let cleanUrl = rawUrl;
  try {
    const parsed = new URL(rawUrl);
    sslmode = parsed.searchParams.get('sslmode');
    parsed.searchParams.delete('sslmode');
    parsed.searchParams.delete('sslrootcert');
    parsed.searchParams.delete('sslcert');
    parsed.searchParams.delete('sslkey');
    cleanUrl = parsed.toString();
  } catch {}

  let ssl: any;
  if (sslmode === 'disable') ssl = false;
  else if (sslmode === 'verify-full' || sslmode === 'verify-ca') ssl = { rejectUnauthorized: true };
  else if (sslmode === 'require') ssl = 'require';
  else ssl = 'prefer';

  return { url: cleanUrl, ssl };
}

async function main() {
  const { url: cleanUrl, ssl } = buildCleanUrl(url);
  const sql = postgres(cleanUrl, { ssl, max: 1, connect_timeout: 15 });

  try {
    // 1. Check current user and database
    const whoami = await sql`SELECT current_user, current_database(), version()`;
    console.log('Connected as:', whoami[0]);

    // 2. Check schemas
    const schemas = await sql`SELECT schema_name, schema_owner FROM information_schema.schemata ORDER BY schema_name`;
    console.log('\nSchemas:', schemas);

    // 3. Check privileges on public schema
    const privs = await sql`SELECT has_schema_privilege(current_user, 'public', 'CREATE') as can_create, has_schema_privilege(current_user, 'public', 'USAGE') as can_use`;
    console.log('\nPublic schema privileges:', privs[0]);

    // 4. Check existing tables
    const tables = await sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`;
    console.log('\nExisting tables:', tables.map(t => t.table_name));

    // 5. Try a simple CREATE TABLE without schema prefix
    try {
      await sql`CREATE TABLE IF NOT EXISTS _test_perms (id SERIAL PRIMARY KEY, val TEXT)`;
      console.log('\n✓ CREATE TABLE (no schema prefix) works');
      await sql`DROP TABLE IF EXISTS _test_perms`;
      console.log('✓ DROP TABLE works');
    } catch (e: any) {
      console.log('\n✗ CREATE TABLE (no schema prefix) failed:', e.message);
    }

    // 6. Try CREATE TABLE with explicit public schema
    try {
      await sql`CREATE TABLE IF NOT EXISTS "public"._test_perms2 (id SERIAL PRIMARY KEY, val TEXT)`;
      console.log('CREATE TABLE (public. prefix) works');
      await sql`DROP TABLE IF EXISTS "public"._test_perms2`;
    } catch (e: any) {
      console.log(' CREATE TABLE (public. prefix) failed:', e.message);
    }

    // 7. Try CREATE TYPE
    try {
      await sql`CREATE TYPE _test_enum AS ENUM('a', 'b')`;
      console.log('CREATE TYPE works');
      await sql`DROP TYPE _test_enum`;
    } catch (e: any) {
      console.log('CREATE TYPE failed:', e.message);
    }

    // 8. Check search_path
    const sp = await sql`SHOW search_path`;
    console.log('\nSearch path:', sp[0]);

  } finally {
    await sql.end();
  }
}

main().catch(console.error);