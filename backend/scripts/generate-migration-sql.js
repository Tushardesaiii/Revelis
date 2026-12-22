#!/usr/bin/env node
// Generates a single consolidated SQL file from all Drizzle migrations.
// Run: node backend/scripts/generate-migration-sql.js
// Output: backend/full_migration.sql

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const drizzleDir = path.resolve(__dirname, '../drizzle');
const journalPath = path.join(drizzleDir, 'meta', '_journal.json');
const outputPath = path.resolve(__dirname, '../full_migration.sql');

const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8'));

const lines = [];

lines.push('-- ============================================================');
lines.push('-- REVELIS FULL MIGRATION SQL FOR PLANETSCALE');
lines.push('-- Run this in the PlanetScale web console as pscale_admin');
lines.push('-- ============================================================');
lines.push('');
lines.push('-- Step 1: Grant CREATE privilege to the API user');
lines.push('GRANT CREATE ON SCHEMA public TO pscale_api_sagwlu2ob5h8;');
lines.push('');
lines.push('-- Step 2: Create migrations tracking table');
lines.push('CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (');
lines.push('  id SERIAL PRIMARY KEY,');
lines.push('  hash TEXT NOT NULL,');
lines.push('  created_at BIGINT');
lines.push(');');
lines.push('');

for (const entry of journal.entries) {
  const sqlFile = path.join(drizzleDir, `${entry.tag}.sql`);
  if (!fs.existsSync(sqlFile)) {
    lines.push(`-- WARNING: Migration file not found: ${entry.tag}.sql`);
    lines.push('');
    continue;
  }

  lines.push(`-- ============================================================`);
  lines.push(`-- Migration: ${entry.tag}`);
  lines.push(`-- ============================================================`);

  let content = fs.readFileSync(sqlFile, 'utf8');
  // Remove Drizzle breakpoint markers (they're not valid SQL)
  content = content.replace(/--> statement-breakpoint/g, '');
  // Trim extra blank lines
  content = content.replace(/\n{3,}/g, '\n\n').trim();

  lines.push(content);
  lines.push('');

  // Record migration in tracking table
  lines.push(`INSERT INTO "__drizzle_migrations" (hash, created_at)`);
  lines.push(`  SELECT '${entry.tag}', ${entry.when}`);
  lines.push(`  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '${entry.tag}');`);
  lines.push('');
}

lines.push('-- ============================================================');
lines.push('-- Post-migration: ensure API user has full DML access');
lines.push('-- ============================================================');
lines.push('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pscale_api_sagwlu2ob5h8;');
lines.push('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO pscale_api_sagwlu2ob5h8;');
lines.push('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO pscale_api_sagwlu2ob5h8;');
lines.push('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO pscale_api_sagwlu2ob5h8;');
lines.push('');
lines.push('-- Done!');
lines.push(`SELECT 'Migration complete. Tables created: ' || count(*) FROM information_schema.tables WHERE table_schema = 'public';`);

const output = lines.join('\n');
fs.writeFileSync(outputPath, output, 'utf8');

const sizeKB = Math.round(output.length / 1024);
console.log(`Generated: ${outputPath}`);
console.log(`Size: ${sizeKB} KB`);
console.log(`Migrations: ${journal.entries.length}`);