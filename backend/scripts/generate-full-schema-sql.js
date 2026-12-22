#!/usr/bin/env node
/**
 * Generates a complete, self-contained SQL file to create the entire Revelis
 * schema from scratch on PlanetScale PostgreSQL.
 *
 * Strategy: concatenate all 48 drizzle migration SQL files in order, but
 * PREPEND the base schema (users, tenants, assets tables) that existed before
 * the drizzle migration system was set up.
 *
 * The base schema is derived from the schema TypeScript files via drizzle-kit
 * introspection of the 0018 snapshot (the last snapshot before email marketing
 * was added, which is the earliest complete snapshot we have).
 *
 * Run: node backend/scripts/generate-full-schema-sql.js
 * Output: backend/PLANETSCALE_FULL_MIGRATION.sql
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const drizzleDir = path.resolve(__dirname, '../drizzle');
const journalPath = path.join(drizzleDir, 'meta', '_journal.json');
const outputPath = path.resolve(__dirname, '../PLANETSCALE_FULL_MIGRATION.sql');

const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8'));

// Base schema that existed BEFORE migration 0001.
// These tables are referenced by ALTER TABLE in 0001+ but never created there.
// Derived from the schema TypeScript files (users, tenants, assets, organizers).
const BASE_SCHEMA = `
-- ============================================================
-- BASE SCHEMA (tables that existed before Drizzle migrations)
-- ============================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- users (base table, referenced by all auth migrations)
CREATE TABLE IF NOT EXISTS "users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "avatar_url" text,
  "role" text NOT NULL DEFAULT 'user',
  "is_active" boolean NOT NULL DEFAULT true,
  "is_platform_admin" boolean NOT NULL DEFAULT false,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone,
  "last_seen_at" timestamp with time zone,
  "phone" text,
  "email" text,
  "phone_verified" boolean NOT NULL DEFAULT false,
  "email_verified" boolean NOT NULL DEFAULT false,
  "onboarding_completed" boolean NOT NULL DEFAULT false,
  "referral_code" text,
  "referred_by_user_id" uuid,
  "coins_balance" integer NOT NULL DEFAULT 0,
  "avatar_asset_id" uuid
);

CREATE INDEX IF NOT EXISTS "users_email_idx" ON "users" USING btree ("email");
CREATE INDEX IF NOT EXISTS "users_phone_idx" ON "users" USING btree ("phone");
CREATE INDEX IF NOT EXISTS "users_referral_code_idx" ON "users" USING btree ("referral_code");
CREATE UNIQUE INDEX IF NOT EXISTS "users_referral_code_unique" ON "users" USING btree ("referral_code") WHERE "referral_code" IS NOT NULL;

-- assets (referenced by tenants, users, events, etc.)
CREATE TABLE IF NOT EXISTS "assets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "bucket" text NOT NULL,
  "key" text NOT NULL,
  "mime_type" text NOT NULL,
  "size" integer NOT NULL,
  "url" text NOT NULL,
  "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "assets_created_by_user_id_idx" ON "assets" USING btree ("created_by_user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "assets_key_unique" ON "assets" USING btree ("key");

-- tenants (organizer accounts)
CREATE TABLE IF NOT EXISTS "tenants" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "slug" text NOT NULL,
  "logo_asset_id" uuid REFERENCES "assets"("id") ON DELETE SET NULL,
  "description" text,
  "status" text NOT NULL DEFAULT 'active',
  "verification_status" text NOT NULL DEFAULT 'unverified',
  "created_by" uuid REFERENCES "users"("id") ON DELETE RESTRICT,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone,
  "approval_status" text NOT NULL DEFAULT 'pending',
  "approved_at" timestamp with time zone,
  "approved_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "tenants_slug_unique" ON "tenants" USING btree ("slug");
CREATE INDEX IF NOT EXISTS "tenants_status_idx" ON "tenants" USING btree ("status");
CREATE INDEX IF NOT EXISTS "tenants_created_by_idx" ON "tenants" USING btree ("created_by");

-- tenant_members
CREATE TABLE IF NOT EXISTS "tenant_members" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "role" text NOT NULL DEFAULT 'member',
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "tenant_members_tenant_user_unique" ON "tenant_members" USING btree ("tenant_id", "user_id");
CREATE INDEX IF NOT EXISTS "tenant_members_tenant_id_idx" ON "tenant_members" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "tenant_members_user_id_idx" ON "tenant_members" USING btree ("user_id");
`;

const lines = [];

lines.push('-- ============================================================');
lines.push('-- REVELIS COMPLETE SCHEMA FOR PLANETSCALE POSTGRESQL');
lines.push('-- Run this in the PlanetScale web console (runs as pscale_admin)');
lines.push('-- This creates ALL 152 tables from scratch.');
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
lines.push(BASE_SCHEMA);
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
  // Remove Drizzle breakpoint markers
  content = content.replace(/--> statement-breakpoint/g, '');
  // Trim extra blank lines
  content = content.replace(/\n{3,}/g, '\n\n').trim();

  lines.push(content);
  lines.push('');

  // Record migration as applied
  lines.push(`INSERT INTO "__drizzle_migrations" (hash, created_at)`);
  lines.push(`  SELECT '${entry.tag}', ${entry.when}`);
  lines.push(`  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '${entry.tag}');`);
  lines.push('');
}

// Note: 0048_full_schema_from_scratch is already in the journal and recorded above.

lines.push('-- ============================================================');
lines.push('-- Post-migration: ensure API user has full DML access');
lines.push('-- ============================================================');
lines.push('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pscale_api_sagwlu2ob5h8;');
lines.push('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO pscale_api_sagwlu2ob5h8;');
lines.push('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO pscale_api_sagwlu2ob5h8;');
lines.push('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO pscale_api_sagwlu2ob5h8;');
lines.push('');
lines.push('-- Verify');
lines.push(`SELECT 'Tables created: ' || count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE';`);

const output = lines.join('\n');
fs.writeFileSync(outputPath, output, 'utf8');

const sizeKB = Math.round(output.length / 1024);
const lineCount = output.split('\n').length;
console.log(`Generated: ${outputPath}`);
console.log(`Size: ${sizeKB} KB, Lines: ${lineCount}`);
console.log(`Migrations included: ${journal.entries.length}`);