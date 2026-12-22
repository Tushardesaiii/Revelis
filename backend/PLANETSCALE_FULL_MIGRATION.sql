-- ============================================================
-- REVELIS COMPLETE SCHEMA FOR PLANETSCALE POSTGRESQL
-- Run this in the PlanetScale web console (runs as pscale_admin)
-- This creates ALL 152 tables from scratch.
-- ============================================================

-- Step 1: Grant CREATE privilege to the API user
GRANT CREATE ON SCHEMA public TO pscale_api_sagwlu2ob5h8;

-- Step 2: Create migrations tracking table
CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (
  id SERIAL PRIMARY KEY,
  hash TEXT NOT NULL,
  created_at BIGINT
);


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


-- ============================================================
-- Migration: 0001_auth_sessions
-- ============================================================
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_hash" text;

UPDATE "users"
SET "password_hash" = COALESCE("password_hash", '')
WHERE "password_hash" IS NULL;

ALTER TABLE "users" ALTER COLUMN "password_hash" SET NOT NULL;

CREATE TABLE IF NOT EXISTS "sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "refresh_token_hash" text NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "user_agent" text,
  "ip_address" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "sessions_user_id_idx" ON "sessions" USING btree ("user_id");
CREATE INDEX IF NOT EXISTS "sessions_expires_at_idx" ON "sessions" USING btree ("expires_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0001_auth_sessions', 1716379200000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0001_auth_sessions');

-- ============================================================
-- Migration: 0002_identity_provider_auth
-- ============================================================
ALTER TABLE "users" DROP COLUMN IF EXISTS "email";
ALTER TABLE "users" DROP COLUMN IF EXISTS "phone";
ALTER TABLE "users" DROP COLUMN IF EXISTS "password_hash";

DO $$
BEGIN
  CREATE TYPE "auth_provider" AS ENUM ('email', 'phone', 'google', 'apple', 'whatsapp', 'magic_link');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "verification_token_type" AS ENUM ('email_verify', 'phone_otp', 'password_reset', 'invite');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "auth_accounts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "provider" "auth_provider" NOT NULL,
  "email" text,
  "phone" text,
  "password_hash" text,
  "provider_account_id" text,
  "is_primary" boolean DEFAULT false NOT NULL,
  "is_verified" boolean DEFAULT false NOT NULL,
  "last_login_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "verification_tokens" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "type" "verification_token_type" NOT NULL,
  "target" text NOT NULL,
  "token_hash" text NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "used_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "auth_accounts_user_id_idx" ON "auth_accounts" USING btree ("user_id");
CREATE INDEX IF NOT EXISTS "auth_accounts_provider_idx" ON "auth_accounts" USING btree ("provider");
CREATE INDEX IF NOT EXISTS "auth_accounts_email_idx" ON "auth_accounts" USING btree ("email");
CREATE INDEX IF NOT EXISTS "auth_accounts_phone_idx" ON "auth_accounts" USING btree ("phone");
CREATE UNIQUE INDEX IF NOT EXISTS "auth_accounts_provider_account_unique" ON "auth_accounts" USING btree ("provider", "provider_account_id") WHERE "provider_account_id" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "auth_accounts_primary_unique" ON "auth_accounts" USING btree ("user_id") WHERE "is_primary" = true;
CREATE INDEX IF NOT EXISTS "verification_tokens_user_id_idx" ON "verification_tokens" USING btree ("user_id");
CREATE INDEX IF NOT EXISTS "verification_tokens_type_idx" ON "verification_tokens" USING btree ("type");
CREATE INDEX IF NOT EXISTS "verification_tokens_target_idx" ON "verification_tokens" USING btree ("target");
CREATE INDEX IF NOT EXISTS "verification_tokens_expires_at_idx" ON "verification_tokens" USING btree ("expires_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0002_identity_provider_auth', 1716382800000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0002_identity_provider_auth');

-- ============================================================
-- Migration: 0003_tenant_rbac
-- ============================================================
ALTER TABLE "tenants"
  ADD COLUMN IF NOT EXISTS "cover_asset_id" uuid REFERENCES "assets"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "website" text,
  ADD COLUMN IF NOT EXISTS "email" text,
  ADD COLUMN IF NOT EXISTS "phone" text,
  ADD COLUMN IF NOT EXISTS "city" text,
  ADD COLUMN IF NOT EXISTS "state" text,
  ADD COLUMN IF NOT EXISTS "country" text,
  ADD COLUMN IF NOT EXISTS "is_verified" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE RESTRICT;

UPDATE "tenants"
SET
  "cover_asset_id" = COALESCE("cover_asset_id", "banner_asset_id"),
  "is_verified" = COALESCE("is_verified", "verification_status" = 'verified'),
  "is_active" = COALESCE("is_active", "status" = 'active'),
  "created_by_user_id" = COALESCE("created_by_user_id", "created_by")
WHERE
  "cover_asset_id" IS NULL
  OR "created_by_user_id" IS NULL
  OR "is_verified" IS NULL
  OR "is_active" IS NULL;

ALTER TABLE "tenant_members"
  ADD COLUMN IF NOT EXISTS "invited_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "joined_at" timestamp with time zone NOT NULL DEFAULT now();

UPDATE "tenant_members"
SET
  "invited_by_user_id" = COALESCE("invited_by_user_id", "invited_by"),
  "joined_at" = COALESCE("joined_at", "created_at")
WHERE
  "invited_by_user_id" IS NULL
  OR "joined_at" IS NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'tenant_member_role'
  ) THEN
    ALTER TYPE "tenant_member_role" RENAME TO "tenant_member_role_legacy";
  END IF;
END $$;

CREATE TYPE "tenant_member_role" AS ENUM ('owner', 'admin', 'manager', 'staff', 'viewer');

ALTER TABLE "tenant_members"
  ALTER COLUMN "role" TYPE "tenant_member_role"
  USING (
    CASE "role"::text
      WHEN 'owner' THEN 'owner'
      WHEN 'admin' THEN 'admin'
      WHEN 'event_manager' THEN 'manager'
      WHEN 'marketing_manager' THEN 'staff'
      WHEN 'support' THEN 'viewer'
      ELSE 'viewer'
    END
  )::"tenant_member_role";

DROP TYPE IF EXISTS "tenant_member_role_legacy";

CREATE INDEX IF NOT EXISTS "tenants_name_idx" ON "tenants" USING btree ("name");
CREATE INDEX IF NOT EXISTS "tenants_created_by_user_id_idx" ON "tenants" USING btree ("created_by_user_id");
CREATE INDEX IF NOT EXISTS "tenants_is_active_idx" ON "tenants" USING btree ("is_active");
CREATE INDEX IF NOT EXISTS "tenants_created_at_idx" ON "tenants" USING btree ("created_at");
CREATE INDEX IF NOT EXISTS "tenant_members_tenant_id_idx" ON "tenant_members" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "tenant_members_user_id_idx" ON "tenant_members" USING btree ("user_id");
CREATE INDEX IF NOT EXISTS "tenant_members_role_idx" ON "tenant_members" USING btree ("role");
CREATE INDEX IF NOT EXISTS "tenant_members_created_at_idx" ON "tenant_members" USING btree ("created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "tenant_members_tenant_user_unique" ON "tenant_members" USING btree ("tenant_id", "user_id");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0003_tenant_rbac', 1716422400000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0003_tenant_rbac');

-- ============================================================
-- Migration: 0004_venue_infrastructure
-- ============================================================
CREATE TABLE IF NOT EXISTS "venues" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "slug" text NOT NULL,
  "description" text,
  "address_line_1" text NOT NULL,
  "address_line_2" text,
  "landmark" text,
  "city" text NOT NULL,
  "state" text NOT NULL,
  "country" text NOT NULL,
  "postal_code" text,
  "latitude" numeric(10, 7),
  "longitude" numeric(10, 7),
  "capacity" integer,
  "contact_email" text,
  "contact_phone" text,
  "website" text,
  "cover_asset_id" uuid REFERENCES "assets"("id") ON DELETE SET NULL,
  "is_active" boolean NOT NULL DEFAULT true,
  "is_verified" boolean NOT NULL DEFAULT false,
  "created_by_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
  "updated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'venues'
      AND column_name = 'address'
  ) AND NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'venues'
      AND column_name = 'address_line_1'
  ) THEN
    ALTER TABLE "venues" RENAME COLUMN "address" TO "address_line_1";
  END IF;
END $$;

ALTER TABLE "venues"
  ADD COLUMN IF NOT EXISTS "slug" text,
  ADD COLUMN IF NOT EXISTS "description" text,
  ADD COLUMN IF NOT EXISTS "address_line_1" text,
  ADD COLUMN IF NOT EXISTS "address_line_2" text,
  ADD COLUMN IF NOT EXISTS "landmark" text,
  ADD COLUMN IF NOT EXISTS "postal_code" text,
  ADD COLUMN IF NOT EXISTS "latitude" numeric(10, 7),
  ADD COLUMN IF NOT EXISTS "longitude" numeric(10, 7),
  ADD COLUMN IF NOT EXISTS "capacity" integer,
  ADD COLUMN IF NOT EXISTS "contact_email" text,
  ADD COLUMN IF NOT EXISTS "contact_phone" text,
  ADD COLUMN IF NOT EXISTS "website" text,
  ADD COLUMN IF NOT EXISTS "cover_asset_id" uuid REFERENCES "assets"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "is_verified" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "created_by_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS "updated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;

UPDATE "venues"
SET
  "slug" = COALESCE(
    "slug",
    lower(regexp_replace("name", '[^a-z0-9]+', '-', 'g')) || '-' || substr("id"::text, 1, 8)
  ),
  "is_active" = COALESCE("is_active", true),
  "is_verified" = COALESCE("is_verified", false)
WHERE "slug" IS NULL
   OR "is_active" IS NULL
   OR "is_verified" IS NULL;

UPDATE "venues" AS v
SET
  "created_by_user_id" = COALESCE(v."created_by_user_id", t."created_by_user_id"),
  "updated_by_user_id" = COALESCE(v."updated_by_user_id", t."created_by_user_id")
FROM "tenants" AS t
WHERE t."id" = v."tenant_id";

UPDATE "venues"
SET "created_by_user_id" = "updated_by_user_id"
WHERE "created_by_user_id" IS NULL;

ALTER TABLE "venues"
  ALTER COLUMN "slug" SET NOT NULL,
  ALTER COLUMN "address_line_1" SET NOT NULL,
  ALTER COLUMN "city" SET NOT NULL,
  ALTER COLUMN "state" SET NOT NULL,
  ALTER COLUMN "country" SET NOT NULL,
  ALTER COLUMN "created_by_user_id" SET NOT NULL,
  ALTER COLUMN "is_active" SET NOT NULL,
  ALTER COLUMN "is_verified" SET NOT NULL,
  ALTER COLUMN "created_at" SET NOT NULL,
  ALTER COLUMN "updated_at" SET NOT NULL;

CREATE INDEX IF NOT EXISTS "venues_tenant_id_idx" ON "venues" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "venues_tenant_name_idx" ON "venues" USING btree ("tenant_id", "name");
CREATE INDEX IF NOT EXISTS "venues_tenant_city_idx" ON "venues" USING btree ("tenant_id", "city");
CREATE INDEX IF NOT EXISTS "venues_tenant_is_active_idx" ON "venues" USING btree ("tenant_id", "is_active");
CREATE INDEX IF NOT EXISTS "venues_tenant_is_verified_idx" ON "venues" USING btree ("tenant_id", "is_verified");
CREATE INDEX IF NOT EXISTS "venues_tenant_created_at_idx" ON "venues" USING btree ("tenant_id", "created_at");
CREATE INDEX IF NOT EXISTS "venues_slug_idx" ON "venues" USING btree ("slug");
CREATE INDEX IF NOT EXISTS "venues_city_idx" ON "venues" USING btree ("city");
CREATE INDEX IF NOT EXISTS "venues_created_at_idx" ON "venues" USING btree ("created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "venues_tenant_slug_unique" ON "venues" USING btree ("tenant_id", "slug") WHERE "deleted_at" IS NULL;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0004_venue_infrastructure', 1769068800000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0004_venue_infrastructure');

-- ============================================================
-- Migration: 0005_event_system
-- ============================================================
DO $$
BEGIN
  CREATE TYPE "event_status" AS ENUM ('draft', 'published', 'cancelled', 'completed', 'archived');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "event_visibility" AS ENUM ('public', 'private', 'unlisted');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "categories" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "slug" text NOT NULL,
  "description" text,
  "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone
);

ALTER TABLE "categories"
  ADD COLUMN IF NOT EXISTS "tenant_id" uuid REFERENCES "tenants"("id") ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS "description" text,
  ADD COLUMN IF NOT EXISTS "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "updated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;

UPDATE "categories" AS c
SET "tenant_id" = src."tenant_id"
FROM (
  SELECT DISTINCT ON (e."category_id") e."category_id", e."tenant_id"
  FROM "events" e
  WHERE e."category_id" IS NOT NULL
  ORDER BY e."category_id", e."created_at" ASC
) AS src
WHERE c."id" = src."category_id"
  AND c."tenant_id" IS NULL;

CREATE TABLE IF NOT EXISTS "tags" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "slug" text NOT NULL,
  "description" text,
  "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone
);

ALTER TABLE "tags"
  ADD COLUMN IF NOT EXISTS "tenant_id" uuid REFERENCES "tenants"("id") ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS "description" text,
  ADD COLUMN IF NOT EXISTS "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "updated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;

UPDATE "tags" AS t
SET "tenant_id" = src."tenant_id"
FROM (
  SELECT DISTINCT ON (et."tag_id") et."tag_id", e."tenant_id"
  FROM "event_tags" et
  INNER JOIN "events" e ON e."id" = et."event_id"
  ORDER BY et."tag_id", et."created_at" ASC
) AS src
WHERE t."id" = src."tag_id"
  AND t."tenant_id" IS NULL;

CREATE TABLE IF NOT EXISTS "event_series" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "description" text,
  "timezone" text NOT NULL,
  "start_date_time" timestamp with time zone,
  "end_date_time" timestamp with time zone,
  "is_active" boolean NOT NULL DEFAULT true,
  "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone,
  CONSTRAINT "event_series_date_range_check" CHECK (
    "start_date_time" IS NULL OR "end_date_time" IS NULL OR "end_date_time" > "start_date_time"
  )
);

ALTER TABLE "event_series"
  ADD COLUMN IF NOT EXISTS "description" text,
  ADD COLUMN IF NOT EXISTS "timezone" text,
  ADD COLUMN IF NOT EXISTS "start_date_time" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "end_date_time" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "updated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;

UPDATE "event_series"
SET "timezone" = COALESCE("timezone", 'Asia/Kolkata')
WHERE "timezone" IS NULL;

ALTER TABLE "event_series"
  ALTER COLUMN "timezone" SET NOT NULL;

CREATE TABLE IF NOT EXISTS "events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "venue_id" uuid REFERENCES "venues"("id") ON DELETE SET NULL,
  "category_id" uuid REFERENCES "categories"("id") ON DELETE SET NULL,
  "event_series_id" uuid REFERENCES "event_series"("id") ON DELETE SET NULL,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "short_description" text,
  "description" text,
  "start_date_time" timestamp with time zone NOT NULL,
  "end_date_time" timestamp with time zone NOT NULL,
  "timezone" text NOT NULL,
  "banner_asset_id" uuid REFERENCES "assets"("id") ON DELETE SET NULL,
  "thumbnail_asset_id" uuid REFERENCES "assets"("id") ON DELETE SET NULL,
  "max_capacity" integer,
  "status" "event_status" NOT NULL DEFAULT 'draft',
  "visibility" "event_visibility" NOT NULL DEFAULT 'public',
  "published_at" timestamp with time zone,
  "is_featured" boolean NOT NULL DEFAULT false,
  "meta_title" text,
  "meta_description" text,
  "terms_and_conditions" text,
  "cancellation_policy" text,
  "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE RESTRICT,
  "updated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone,
  CONSTRAINT "events_date_range_check" CHECK ("end_date_time" > "start_date_time")
);

ALTER TABLE "events"
  ADD COLUMN IF NOT EXISTS "event_series_id" uuid REFERENCES "event_series"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "short_description" text,
  ADD COLUMN IF NOT EXISTS "description" text,
  ADD COLUMN IF NOT EXISTS "start_date_time" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "end_date_time" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "timezone" text,
  ADD COLUMN IF NOT EXISTS "banner_asset_id" uuid REFERENCES "assets"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "thumbnail_asset_id" uuid REFERENCES "assets"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "max_capacity" integer,
  ADD COLUMN IF NOT EXISTS "published_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "is_featured" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "meta_title" text,
  ADD COLUMN IF NOT EXISTS "meta_description" text,
  ADD COLUMN IF NOT EXISTS "terms_and_conditions" text,
  ADD COLUMN IF NOT EXISTS "cancellation_policy" text,
  ADD COLUMN IF NOT EXISTS "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS "updated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;

UPDATE "events"
SET
  "start_date_time" = COALESCE("start_date_time", "start_at"),
  "end_date_time" = COALESCE("end_date_time", "end_at"),
  "timezone" = COALESCE("timezone", 'Asia/Kolkata'),
  "description" = COALESCE("description", "full_description"),
  "banner_asset_id" = COALESCE("banner_asset_id", "cover_asset_id"),
  "event_series_id" = COALESCE("event_series_id", "series_id"),
  "created_by_user_id" = COALESCE("created_by_user_id", "created_by"),
  "is_featured" = COALESCE("is_featured", false)
WHERE
  "start_date_time" IS NULL
  OR "end_date_time" IS NULL
  OR "timezone" IS NULL
  OR "description" IS NULL
  OR "event_series_id" IS NULL
  OR "created_by_user_id" IS NULL
  OR "is_featured" IS NULL;

ALTER TABLE "events"
  ALTER COLUMN "start_date_time" SET NOT NULL,
  ALTER COLUMN "end_date_time" SET NOT NULL,
  ALTER COLUMN "timezone" SET NOT NULL;

CREATE TABLE IF NOT EXISTS "event_tags" (
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE CASCADE,
  "tag_id" uuid NOT NULL REFERENCES "tags"("id") ON DELETE CASCADE,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("tenant_id", "event_id", "tag_id")
);

ALTER TABLE "event_tags"
  ADD COLUMN IF NOT EXISTS "tenant_id" uuid REFERENCES "tenants"("id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "categories_tenant_id_idx" ON "categories" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "categories_created_at_idx" ON "categories" USING btree ("created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "categories_slug_unique" ON "categories" USING btree ("tenant_id", "slug") WHERE "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "tags_tenant_id_idx" ON "tags" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "tags_created_at_idx" ON "tags" USING btree ("created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "tags_slug_unique" ON "tags" USING btree ("tenant_id", "slug") WHERE "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "event_series_tenant_id_idx" ON "event_series" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "event_series_slug_idx" ON "event_series" USING btree ("slug");
CREATE INDEX IF NOT EXISTS "event_series_start_date_time_idx" ON "event_series" USING btree ("start_date_time");
CREATE INDEX IF NOT EXISTS "event_series_created_at_idx" ON "event_series" USING btree ("created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "event_series_tenant_slug_unique" ON "event_series" USING btree ("tenant_id", "slug") WHERE "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "events_tenant_id_idx" ON "events" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "events_slug_idx" ON "events" USING btree ("slug");
CREATE INDEX IF NOT EXISTS "events_status_idx" ON "events" USING btree ("status");
CREATE INDEX IF NOT EXISTS "events_visibility_idx" ON "events" USING btree ("visibility");
CREATE INDEX IF NOT EXISTS "events_start_date_time_idx" ON "events" USING btree ("start_date_time");
CREATE INDEX IF NOT EXISTS "events_category_id_idx" ON "events" USING btree ("category_id");
CREATE INDEX IF NOT EXISTS "events_venue_id_idx" ON "events" USING btree ("venue_id");
CREATE INDEX IF NOT EXISTS "events_event_series_id_idx" ON "events" USING btree ("event_series_id");
CREATE INDEX IF NOT EXISTS "events_published_at_idx" ON "events" USING btree ("published_at");
CREATE INDEX IF NOT EXISTS "events_is_featured_idx" ON "events" USING btree ("is_featured");
CREATE INDEX IF NOT EXISTS "events_created_at_idx" ON "events" USING btree ("created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "events_tenant_slug_unique" ON "events" USING btree ("tenant_id", "slug") WHERE "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "event_tags_tenant_id_idx" ON "event_tags" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "event_tags_event_id_idx" ON "event_tags" USING btree ("event_id");
CREATE INDEX IF NOT EXISTS "event_tags_tag_id_idx" ON "event_tags" USING btree ("tag_id");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0005_event_system', 1770000000000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0005_event_system');

-- ============================================================
-- Migration: 0006_event_series_legacy_year_compat
-- ============================================================
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'event_series'
      AND column_name = 'year'
  ) THEN
    ALTER TABLE "event_series"
      ALTER COLUMN "year" DROP NOT NULL;
  END IF;
END $$;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0006_event_series_legacy_year_compat', 1770000600000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0006_event_series_legacy_year_compat');

-- ============================================================
-- Migration: 0007_events_legacy_start_at_compat
-- ============================================================
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'events'
      AND column_name = 'start_at'
  ) THEN
    ALTER TABLE "events"
      ALTER COLUMN "start_at" DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'events'
      AND column_name = 'end_at'
  ) THEN
    ALTER TABLE "events"
      ALTER COLUMN "end_at" DROP NOT NULL;
  END IF;
END $$;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0007_events_legacy_start_at_compat', 1770001200000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0007_events_legacy_start_at_compat');

-- ============================================================
-- Migration: 0008_ticket_types
-- ============================================================
DO $$
BEGIN
  CREATE TYPE "ticket_status" AS ENUM ('draft', 'active', 'paused', 'sold_out', 'archived');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "ticket_visibility" AS ENUM ('public', 'hidden', 'invite_only');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "ticket_tax_behavior" AS ENUM ('inclusive', 'exclusive');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "ticket_types" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "slug" text NOT NULL,
  "description" text,
  "price" numeric(14, 2) NOT NULL DEFAULT '0',
  "currency" text NOT NULL DEFAULT 'INR',
  "tax_behavior" "ticket_tax_behavior" NOT NULL DEFAULT 'exclusive',
  "total_quantity" integer NOT NULL DEFAULT 0,
  "sold_quantity" integer NOT NULL DEFAULT 0,
  "reserved_quantity" integer NOT NULL DEFAULT 0,
  "min_per_order" integer NOT NULL DEFAULT 1,
  "max_per_order" integer NOT NULL DEFAULT 10,
  "sale_start_date" timestamp with time zone,
  "sale_end_date" timestamp with time zone,
  "visibility" "ticket_visibility" NOT NULL DEFAULT 'public',
  "status" "ticket_status" NOT NULL DEFAULT 'draft',
  "is_transferable" boolean NOT NULL DEFAULT false,
  "is_refundable" boolean NOT NULL DEFAULT false,
  "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE RESTRICT,
  "updated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone,
  CONSTRAINT "ticket_types_price_non_negative" CHECK ("price" >= 0),
  CONSTRAINT "ticket_types_inventory_non_negative" CHECK (
    "total_quantity" >= 0
    AND "sold_quantity" >= 0
    AND "reserved_quantity" >= 0
  ),
  CONSTRAINT "ticket_types_inventory_balance" CHECK (
    "sold_quantity" <= "total_quantity"
    AND "reserved_quantity" <= "total_quantity"
    AND ("sold_quantity" + "reserved_quantity") <= "total_quantity"
  ),
  CONSTRAINT "ticket_types_purchase_limits" CHECK ("min_per_order" <= "max_per_order"),
  CONSTRAINT "ticket_types_sale_window" CHECK (
    "sale_start_date" IS NULL OR "sale_end_date" IS NULL OR "sale_end_date" > "sale_start_date"
  )
);

CREATE INDEX IF NOT EXISTS "ticket_types_tenant_id_idx" ON "ticket_types" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "ticket_types_event_id_idx" ON "ticket_types" USING btree ("event_id");
CREATE INDEX IF NOT EXISTS "ticket_types_slug_idx" ON "ticket_types" USING btree ("slug");
CREATE INDEX IF NOT EXISTS "ticket_types_status_idx" ON "ticket_types" USING btree ("status");
CREATE INDEX IF NOT EXISTS "ticket_types_visibility_idx" ON "ticket_types" USING btree ("visibility");
CREATE INDEX IF NOT EXISTS "ticket_types_sale_start_date_idx" ON "ticket_types" USING btree ("sale_start_date");
CREATE INDEX IF NOT EXISTS "ticket_types_sale_end_date_idx" ON "ticket_types" USING btree ("sale_end_date");
CREATE INDEX IF NOT EXISTS "ticket_types_price_idx" ON "ticket_types" USING btree ("price");
CREATE INDEX IF NOT EXISTS "ticket_types_created_at_idx" ON "ticket_types" USING btree ("created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "ticket_types_tenant_slug_unique" ON "ticket_types" USING btree ("tenant_id", "slug") WHERE "deleted_at" IS NULL;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0008_ticket_types', 1770001800000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0008_ticket_types');

-- ============================================================
-- Migration: 0009_attendees
-- ============================================================
DO $$
BEGIN
  CREATE TYPE "attendee_status" AS ENUM ('pending', 'confirmed', 'cancelled', 'checked_in', 'no_show');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "attendees" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE RESTRICT,
  "ticket_type_id" uuid NOT NULL REFERENCES "ticket_types"("id") ON DELETE RESTRICT,
  "booking_order_id" uuid,
  "full_name" text NOT NULL,
  "email" text NOT NULL,
  "phone" text NOT NULL,
  "gender" text,
  "date_of_birth" date,
  "city" text,
  "state" text,
  "country" text,
  "emergency_contact_name" text,
  "emergency_contact_phone" text,
  "notes" text,
  "checked_in_at" timestamp with time zone,
  "checked_in_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "status" "attendee_status" NOT NULL DEFAULT 'pending',
  "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE RESTRICT,
  "updated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone,
  CONSTRAINT "attendees_checked_in_requires_status" CHECK (
    ("checked_in_at" IS NULL AND "checked_in_by_user_id" IS NULL)
    OR "status" = 'checked_in'
  ),
  CONSTRAINT "attendees_checked_in_fields_required" CHECK (
    "status" <> 'checked_in'
    OR ("checked_in_at" IS NOT NULL AND "checked_in_by_user_id" IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS "attendees_tenant_id_idx" ON "attendees" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "attendees_event_id_idx" ON "attendees" USING btree ("event_id");
CREATE INDEX IF NOT EXISTS "attendees_ticket_type_id_idx" ON "attendees" USING btree ("ticket_type_id");
CREATE INDEX IF NOT EXISTS "attendees_status_idx" ON "attendees" USING btree ("status");
CREATE INDEX IF NOT EXISTS "attendees_checked_in_at_idx" ON "attendees" USING btree ("checked_in_at");
CREATE INDEX IF NOT EXISTS "attendees_email_idx" ON "attendees" USING btree ("email");
CREATE INDEX IF NOT EXISTS "attendees_phone_idx" ON "attendees" USING btree ("phone");
CREATE INDEX IF NOT EXISTS "attendees_created_at_idx" ON "attendees" USING btree ("created_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0009_attendees', 1770002400000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0009_attendees');

-- ============================================================
-- Migration: 0010_slug_simplification
-- ============================================================
DROP INDEX IF EXISTS "tenants_slug_unique";
CREATE UNIQUE INDEX "tenants_slug_unique" ON "tenants" USING btree ("slug");

DROP INDEX IF EXISTS "venues_tenant_slug_unique";
DROP INDEX IF EXISTS "venues_slug_unique";
CREATE UNIQUE INDEX "venues_slug_unique" ON "venues" USING btree ("slug");

DROP INDEX IF EXISTS "events_tenant_slug_unique";
DROP INDEX IF EXISTS "events_slug_unique";
CREATE UNIQUE INDEX "events_slug_unique" ON "events" USING btree ("slug");

DROP INDEX IF EXISTS "ticket_types_tenant_slug_unique";
DROP INDEX IF EXISTS "ticket_types_slug_unique";
CREATE UNIQUE INDEX "ticket_types_slug_unique" ON "ticket_types" USING btree ("slug");

DROP INDEX IF EXISTS "categories_slug_unique";
CREATE UNIQUE INDEX "categories_slug_unique" ON "categories" USING btree ("slug");

DROP INDEX IF EXISTS "tags_slug_unique";
CREATE UNIQUE INDEX "tags_slug_unique" ON "tags" USING btree ("slug");

DROP INDEX IF EXISTS "event_series_tenant_slug_unique";
DROP INDEX IF EXISTS "event_series_slug_unique";
CREATE UNIQUE INDEX "event_series_slug_unique" ON "event_series" USING btree ("slug");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0010_slug_simplification', 1779792600000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0010_slug_simplification');

-- ============================================================
-- Migration: 0011_booking_orders
-- ============================================================
CREATE TYPE "public"."booking_order_status" AS ENUM('draft', 'pending', 'confirmed', 'cancelled', 'expired', 'refunded', 'partially_refunded');
CREATE TYPE "public"."booking_order_source" AS ENUM('web', 'admin', 'mobile', 'walk_in', 'kiosk', 'partner');

CREATE TABLE "booking_order_counters" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "event_id" uuid NOT NULL,
  "year" integer NOT NULL,
  "prefix" text NOT NULL,
  "next_sequence" integer DEFAULT 1 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "booking_orders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "event_id" uuid NOT NULL,
  "purchaser_user_id" uuid NOT NULL,
  "order_number" text NOT NULL,
  "status" "booking_order_status" DEFAULT 'pending' NOT NULL,
  "currency" text NOT NULL,
  "subtotal_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
  "tax_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
  "discount_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
  "total_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
  "source" "booking_order_source" DEFAULT 'web' NOT NULL,
  "notes" text,
  "expires_at" timestamp with time zone,
  "confirmed_at" timestamp with time zone,
  "cancelled_at" timestamp with time zone,
  "cancellation_reason" text,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_by_user_id" uuid,
  "updated_by_user_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone
);

CREATE TABLE "booking_order_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "booking_order_id" uuid NOT NULL,
  "ticket_type_id" uuid NOT NULL,
  "quantity" integer NOT NULL,
  "unit_price" numeric(14, 2) NOT NULL,
  "subtotal_amount" numeric(14, 2) NOT NULL,
  "tax_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
  "total_amount" numeric(14, 2) NOT NULL,
  "currency" text NOT NULL,
  "ticket_name_snapshot" text NOT NULL,
  "ticket_slug_snapshot" text NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "booking_order_item_attendees" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "booking_order_id" uuid NOT NULL,
  "booking_order_item_id" uuid NOT NULL,
  "attendee_id" uuid NOT NULL,
  "assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
  "assigned_by_user_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone
);

ALTER TABLE "booking_order_counters"
  ADD CONSTRAINT "booking_order_counters_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "booking_order_counters"
  ADD CONSTRAINT "booking_order_counters_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "booking_orders"
  ADD CONSTRAINT "booking_orders_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "booking_orders"
  ADD CONSTRAINT "booking_orders_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "booking_orders"
  ADD CONSTRAINT "booking_orders_purchaser_user_id_users_id_fk" FOREIGN KEY ("purchaser_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "booking_orders"
  ADD CONSTRAINT "booking_orders_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "booking_orders"
  ADD CONSTRAINT "booking_orders_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;

ALTER TABLE "booking_order_items"
  ADD CONSTRAINT "booking_order_items_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "booking_order_items"
  ADD CONSTRAINT "booking_order_items_booking_order_id_booking_orders_id_fk" FOREIGN KEY ("booking_order_id") REFERENCES "public"."booking_orders"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "booking_order_items"
  ADD CONSTRAINT "booking_order_items_ticket_type_id_ticket_types_id_fk" FOREIGN KEY ("ticket_type_id") REFERENCES "public"."ticket_types"("id") ON DELETE restrict ON UPDATE no action;

ALTER TABLE "booking_order_item_attendees"
  ADD CONSTRAINT "booking_order_item_attendees_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "booking_order_item_attendees"
  ADD CONSTRAINT "booking_order_item_attendees_booking_order_id_booking_orders_id_fk" FOREIGN KEY ("booking_order_id") REFERENCES "public"."booking_orders"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "booking_order_item_attendees"
  ADD CONSTRAINT "booking_order_item_attendees_booking_order_item_id_booking_order_items_id_fk" FOREIGN KEY ("booking_order_item_id") REFERENCES "public"."booking_order_items"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "booking_order_item_attendees"
  ADD CONSTRAINT "booking_order_item_attendees_attendee_id_attendees_id_fk" FOREIGN KEY ("attendee_id") REFERENCES "public"."attendees"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "booking_order_item_attendees"
  ADD CONSTRAINT "booking_order_item_attendees_assigned_by_user_id_users_id_fk" FOREIGN KEY ("assigned_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;

CREATE INDEX "booking_order_counters_tenant_id_idx" ON "booking_order_counters" USING btree ("tenant_id");
CREATE INDEX "booking_order_counters_event_id_idx" ON "booking_order_counters" USING btree ("event_id");
CREATE INDEX "booking_order_counters_year_idx" ON "booking_order_counters" USING btree ("year");
CREATE UNIQUE INDEX "booking_order_counters_tenant_event_year_unique" ON "booking_order_counters" USING btree ("tenant_id", "event_id", "year");

CREATE INDEX "booking_orders_tenant_id_idx" ON "booking_orders" USING btree ("tenant_id");
CREATE INDEX "booking_orders_event_id_idx" ON "booking_orders" USING btree ("event_id");
CREATE INDEX "booking_orders_purchaser_user_id_idx" ON "booking_orders" USING btree ("purchaser_user_id");
CREATE INDEX "booking_orders_order_number_idx" ON "booking_orders" USING btree ("order_number");
CREATE INDEX "booking_orders_status_idx" ON "booking_orders" USING btree ("status");
CREATE INDEX "booking_orders_source_idx" ON "booking_orders" USING btree ("source");
CREATE INDEX "booking_orders_created_at_idx" ON "booking_orders" USING btree ("created_at");
CREATE UNIQUE INDEX "booking_orders_tenant_order_number_unique" ON "booking_orders" USING btree ("tenant_id", "order_number");

CREATE INDEX "booking_order_items_tenant_id_idx" ON "booking_order_items" USING btree ("tenant_id");
CREATE INDEX "booking_order_items_booking_order_id_idx" ON "booking_order_items" USING btree ("booking_order_id");
CREATE INDEX "booking_order_items_ticket_type_id_idx" ON "booking_order_items" USING btree ("ticket_type_id");
CREATE UNIQUE INDEX "booking_order_items_order_ticket_unique" ON "booking_order_items" USING btree ("booking_order_id", "ticket_type_id");
CREATE INDEX "booking_order_items_created_at_idx" ON "booking_order_items" USING btree ("created_at");

CREATE INDEX "booking_order_item_attendees_tenant_id_idx" ON "booking_order_item_attendees" USING btree ("tenant_id");
CREATE INDEX "booking_order_item_attendees_booking_order_id_idx" ON "booking_order_item_attendees" USING btree ("booking_order_id");
CREATE INDEX "booking_order_item_attendees_booking_order_item_id_idx" ON "booking_order_item_attendees" USING btree ("booking_order_item_id");
CREATE INDEX "booking_order_item_attendees_attendee_id_idx" ON "booking_order_item_attendees" USING btree ("attendee_id");
CREATE UNIQUE INDEX "booking_order_item_attendees_active_attendee_unique" ON "booking_order_item_attendees" USING btree ("tenant_id", "attendee_id") WHERE deleted_at is null;
CREATE UNIQUE INDEX "booking_order_item_attendees_active_item_attendee_unique" ON "booking_order_item_attendees" USING btree ("booking_order_item_id", "attendee_id") WHERE deleted_at is null;
CREATE INDEX "booking_order_item_attendees_created_at_idx" ON "booking_order_item_attendees" USING btree ("created_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0011_booking_orders', 1780171200000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0011_booking_orders');

-- ============================================================
-- Migration: 0012_ticket_quantity_constraints
-- ============================================================
-- Add check constraints to prevent sold/reserved underflow and overflow
ALTER TABLE ticket_types
  ADD CONSTRAINT ticket_types_sold_quantity_non_negative CHECK (sold_quantity >= 0),
  ADD CONSTRAINT ticket_types_reserved_quantity_non_negative CHECK (reserved_quantity >= 0),
  ADD CONSTRAINT ticket_types_sold_not_exceed_total CHECK (sold_quantity <= total_quantity),
  ADD CONSTRAINT ticket_types_reserved_not_exceed_total CHECK (reserved_quantity <= total_quantity);

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0012_ticket_quantity_constraints', 1780171800000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0012_ticket_quantity_constraints');

-- ============================================================
-- Migration: 0013_issued_tickets
-- ============================================================
DO $$ BEGIN
  CREATE TYPE "issued_ticket_status" AS ENUM ('issued', 'checked_in', 'cancelled', 'transferred', 'refunded', 'invalidated');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "issued_ticket_counters" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE cascade,
  "ticket_type_id" uuid NOT NULL REFERENCES "ticket_types"("id") ON DELETE cascade,
  "year" integer NOT NULL,
  "prefix" text NOT NULL,
  "next_sequence" integer NOT NULL DEFAULT 1,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "issued_ticket_counters_tenant_id_idx" ON "issued_ticket_counters" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "issued_ticket_counters_event_id_idx" ON "issued_ticket_counters" USING btree ("event_id");
CREATE INDEX IF NOT EXISTS "issued_ticket_counters_ticket_type_id_idx" ON "issued_ticket_counters" USING btree ("ticket_type_id");
CREATE INDEX IF NOT EXISTS "issued_ticket_counters_year_idx" ON "issued_ticket_counters" USING btree ("year");
CREATE UNIQUE INDEX IF NOT EXISTS "issued_ticket_counters_tenant_event_year_prefix_unique" ON "issued_ticket_counters" USING btree ("tenant_id", "event_id", "year", "prefix");

CREATE TABLE IF NOT EXISTS "issued_tickets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE restrict,
  "ticket_type_id" uuid NOT NULL REFERENCES "ticket_types"("id") ON DELETE restrict,
  "attendee_id" uuid REFERENCES "attendees"("id") ON DELETE set null,
  "booking_order_id" uuid NOT NULL REFERENCES "booking_orders"("id") ON DELETE restrict,
  "booking_order_item_id" uuid NOT NULL REFERENCES "booking_order_items"("id") ON DELETE restrict,
  "ticket_number" text NOT NULL,
  "qr_code_token" text NOT NULL,
  "status" "issued_ticket_status" DEFAULT 'issued' NOT NULL,
  "issued_at" timestamp with time zone DEFAULT now() NOT NULL,
  "checked_in_at" timestamp with time zone,
  "transferred_at" timestamp with time zone,
  "cancelled_at" timestamp with time zone,
  "invalidated_at" timestamp with time zone,
  "ticket_type_name_snapshot" text NOT NULL,
  "ticket_type_slug_snapshot" text NOT NULL,
  "unit_price_snapshot" numeric(14,2) NOT NULL,
  "currency_snapshot" text NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "deleted_at" timestamp with time zone
);

CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_id_idx" ON "issued_tickets" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "issued_tickets_event_id_idx" ON "issued_tickets" USING btree ("event_id");
CREATE INDEX IF NOT EXISTS "issued_tickets_ticket_type_id_idx" ON "issued_tickets" USING btree ("ticket_type_id");
CREATE INDEX IF NOT EXISTS "issued_tickets_attendee_id_idx" ON "issued_tickets" USING btree ("attendee_id");
CREATE INDEX IF NOT EXISTS "issued_tickets_booking_order_id_idx" ON "issued_tickets" USING btree ("booking_order_id");
CREATE INDEX IF NOT EXISTS "issued_tickets_booking_order_item_id_idx" ON "issued_tickets" USING btree ("booking_order_item_id");
CREATE UNIQUE INDEX IF NOT EXISTS "issued_tickets_tenant_ticket_number_unique" ON "issued_tickets" USING btree ("tenant_id", "ticket_number");
CREATE UNIQUE INDEX IF NOT EXISTS "issued_tickets_qr_code_token_unique" ON "issued_tickets" USING btree ("qr_code_token");
CREATE UNIQUE INDEX IF NOT EXISTS "issued_tickets_tenant_attendee_unique" ON "issued_tickets" USING btree ("tenant_id", "attendee_id") WHERE ("attendee_id" IS NOT NULL AND "deleted_at" IS NULL);
CREATE INDEX IF NOT EXISTS "issued_tickets_status_idx" ON "issued_tickets" USING btree ("status");
CREATE INDEX IF NOT EXISTS "issued_tickets_issued_at_idx" ON "issued_tickets" USING btree ("issued_at");
CREATE INDEX IF NOT EXISTS "issued_tickets_checked_in_at_idx" ON "issued_tickets" USING btree ("checked_in_at");
CREATE INDEX IF NOT EXISTS "issued_tickets_created_at_idx" ON "issued_tickets" USING btree ("created_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0013_issued_tickets', 1780172400000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0013_issued_tickets');

-- ============================================================
-- Migration: 0014_issued_ticket_operational_hardening
-- ============================================================
ALTER TABLE "issued_tickets"
  ADD COLUMN IF NOT EXISTS "checked_in_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "transferred_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "last_validated_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "last_validated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "validation_count" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "refunded_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "refunded_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL;

DROP INDEX IF EXISTS "issued_tickets_tenant_attendee_unique";

CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_attendee_active_idx" ON "issued_tickets" USING btree ("tenant_id", "attendee_id") WHERE ("attendee_id" IS NOT NULL AND "deleted_at" IS NULL);
CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_booking_order_id_idx" ON "issued_tickets" USING btree ("tenant_id", "booking_order_id") WHERE ("deleted_at" IS NULL);
CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_booking_order_item_id_idx" ON "issued_tickets" USING btree ("tenant_id", "booking_order_item_id") WHERE ("deleted_at" IS NULL);
CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_issued_at_idx" ON "issued_tickets" USING btree ("tenant_id", "issued_at") WHERE ("deleted_at" IS NULL);
CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_status_idx" ON "issued_tickets" USING btree ("tenant_id", "status") WHERE ("deleted_at" IS NULL);

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0014_issued_ticket_operational_hardening', 1780173000000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0014_issued_ticket_operational_hardening');

-- ============================================================
-- Migration: 0015_issued_ticket_validation_hardening
-- ============================================================
DO $$ BEGIN
  CREATE TYPE "issued_ticket_event_type" AS ENUM ('ticket_validated', 'ticket_checked_in', 'ticket_invalidated', 'ticket_refunded', 'ticket_cancelled', 'ticket_transferred', 'ticket_validation_rejected');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "issued_ticket_validation_outcome" AS ENUM ('valid', 'already_checked_in', 'cancelled', 'invalidated', 'refunded', 'deleted', 'tenant_mismatch', 'stale_ticket', 'invalid_qr', 'unauthorized_scanner');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "issued_tickets"
  ADD COLUMN IF NOT EXISTS "successful_validation_count" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "failed_validation_count" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "last_validation_attempt_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "last_successful_validation_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "last_validation_failure_reason" text,
  ADD COLUMN IF NOT EXISTS "last_validation_source" text,
  ADD COLUMN IF NOT EXISTS "last_scanner_device_id" text,
  ADD COLUMN IF NOT EXISTS "last_scanner_gate" text,
  ADD COLUMN IF NOT EXISTS "last_scanner_operator_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS "issued_ticket_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "issued_ticket_id" uuid REFERENCES "issued_tickets"("id") ON DELETE cascade,
  "event_type" "issued_ticket_event_type" NOT NULL,
  "outcome" "issued_ticket_validation_outcome" NOT NULL,
  "actor_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "scanner_device_id" text,
  "scanner_gate" text,
  "scanner_operator_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "source" text,
  "details" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_validation_attempt_idx" ON "issued_tickets" USING btree ("tenant_id", "last_validation_attempt_at") WHERE ("deleted_at" IS NULL);
CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_successful_validation_idx" ON "issued_tickets" USING btree ("tenant_id", "last_successful_validation_at") WHERE ("deleted_at" IS NULL);
CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_scanner_device_idx" ON "issued_tickets" USING btree ("tenant_id", "last_scanner_device_id") WHERE ("deleted_at" IS NULL);

CREATE INDEX IF NOT EXISTS "issued_ticket_events_tenant_id_idx" ON "issued_ticket_events" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "issued_ticket_events_issued_ticket_id_idx" ON "issued_ticket_events" USING btree ("issued_ticket_id");
CREATE INDEX IF NOT EXISTS "issued_ticket_events_event_type_idx" ON "issued_ticket_events" USING btree ("event_type");
CREATE INDEX IF NOT EXISTS "issued_ticket_events_created_at_idx" ON "issued_ticket_events" USING btree ("created_at");
CREATE INDEX IF NOT EXISTS "issued_ticket_events_tenant_created_at_idx" ON "issued_ticket_events" USING btree ("tenant_id", "created_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0015_issued_ticket_validation_hardening', 1780173600000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0015_issued_ticket_validation_hardening');

-- ============================================================
-- Migration: 0016_event_discovery_filters
-- ============================================================
CREATE INDEX IF NOT EXISTS "categories_tenant_id_slug_idx" ON "categories" USING btree ("tenant_id", "slug");
CREATE INDEX IF NOT EXISTS "tags_tenant_id_slug_idx" ON "tags" USING btree ("tenant_id", "slug");
CREATE INDEX IF NOT EXISTS "event_series_tenant_id_slug_idx" ON "event_series" USING btree ("tenant_id", "slug");
CREATE INDEX IF NOT EXISTS "events_tenant_id_category_id_idx" ON "events" USING btree ("tenant_id", "category_id");
CREATE INDEX IF NOT EXISTS "events_tenant_id_start_date_time_idx" ON "events" USING btree ("tenant_id", "start_date_time");
CREATE INDEX IF NOT EXISTS "event_tags_tenant_id_tag_id_event_id_idx" ON "event_tags" USING btree ("tenant_id", "tag_id", "event_id");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0016_event_discovery_filters', 1780174200000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0016_event_discovery_filters');

-- ============================================================
-- Migration: 0017_inventory_reservations
-- ============================================================
ALTER TYPE "booking_order_status" ADD VALUE IF NOT EXISTS 'paid';
ALTER TYPE "booking_order_status" ADD VALUE IF NOT EXISTS 'completed';

DO $$ BEGIN
  CREATE TYPE "inventory_reservation_status" AS ENUM ('active', 'converted', 'expired', 'released', 'cancelled');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "inventory_event_type" AS ENUM ('reservation_created', 'reservation_expired', 'reservation_released', 'reservation_converted', 'booking_confirmed', 'inventory_adjusted', 'refund_restored', 'admin_override');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "inventory_reservations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE cascade,
  "ticket_type_id" uuid NOT NULL REFERENCES "ticket_types"("id") ON DELETE cascade,
  "booking_order_id" uuid REFERENCES "booking_orders"("id") ON DELETE set null,
  "reservation_token" text NOT NULL,
  "quantity" integer NOT NULL,
  "status" "inventory_reservation_status" NOT NULL DEFAULT 'active',
  "expires_at" timestamp with time zone NOT NULL,
  "converted_at" timestamp with time zone,
  "released_at" timestamp with time zone,
  "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE set null,
  "updated_by_user_id" uuid REFERENCES "users"("id") ON DELETE set null,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  "deleted_at" timestamp with time zone
);

CREATE TABLE IF NOT EXISTS "inventory_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE cascade,
  "ticket_type_id" uuid NOT NULL REFERENCES "ticket_types"("id") ON DELETE cascade,
  "reservation_id" uuid REFERENCES "inventory_reservations"("id") ON DELETE set null,
  "booking_order_id" uuid REFERENCES "booking_orders"("id") ON DELETE set null,
  "event_type" "inventory_event_type" NOT NULL,
  "actor_user_id" uuid REFERENCES "users"("id") ON DELETE set null,
  "source" text,
  "correlation_id" text,
  "previous_values" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "new_values" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "inventory_reservations_tenant_id_idx" ON "inventory_reservations" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "inventory_reservations_event_id_idx" ON "inventory_reservations" USING btree ("event_id");
CREATE INDEX IF NOT EXISTS "inventory_reservations_ticket_type_id_idx" ON "inventory_reservations" USING btree ("ticket_type_id");
CREATE INDEX IF NOT EXISTS "inventory_reservations_booking_order_id_idx" ON "inventory_reservations" USING btree ("booking_order_id");
CREATE INDEX IF NOT EXISTS "inventory_reservations_status_idx" ON "inventory_reservations" USING btree ("status");
CREATE INDEX IF NOT EXISTS "inventory_reservations_expires_at_idx" ON "inventory_reservations" USING btree ("expires_at");
CREATE INDEX IF NOT EXISTS "inventory_reservations_tenant_status_expires_idx" ON "inventory_reservations" USING btree ("tenant_id", "ticket_type_id", "status", "expires_at") WHERE "deleted_at" IS NULL AND "status" = 'active';
CREATE UNIQUE INDEX IF NOT EXISTS "inventory_reservations_tenant_token_unique" ON "inventory_reservations" USING btree ("tenant_id", "reservation_token");
CREATE UNIQUE INDEX IF NOT EXISTS "inventory_reservations_tenant_booking_order_ticket_unique" ON "inventory_reservations" USING btree ("tenant_id", "booking_order_id", "ticket_type_id") WHERE "deleted_at" IS NULL AND "booking_order_id" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "inventory_events_tenant_id_idx" ON "inventory_events" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "inventory_events_event_id_idx" ON "inventory_events" USING btree ("event_id");
CREATE INDEX IF NOT EXISTS "inventory_events_ticket_type_id_idx" ON "inventory_events" USING btree ("ticket_type_id");
CREATE INDEX IF NOT EXISTS "inventory_events_reservation_id_idx" ON "inventory_events" USING btree ("reservation_id");
CREATE INDEX IF NOT EXISTS "inventory_events_booking_order_id_idx" ON "inventory_events" USING btree ("booking_order_id");
CREATE INDEX IF NOT EXISTS "inventory_events_event_type_idx" ON "inventory_events" USING btree ("event_type");
CREATE INDEX IF NOT EXISTS "inventory_events_created_at_idx" ON "inventory_events" USING btree ("created_at");
CREATE INDEX IF NOT EXISTS "inventory_events_tenant_created_at_idx" ON "inventory_events" USING btree ("tenant_id", "created_at");

CREATE INDEX IF NOT EXISTS "booking_orders_tenant_status_idx" ON "booking_orders" USING btree ("tenant_id", "status") WHERE "deleted_at" IS NULL;
CREATE INDEX IF NOT EXISTS "booking_order_items_tenant_ticket_type_idx" ON "booking_order_items" USING btree ("tenant_id", "ticket_type_id");
CREATE INDEX IF NOT EXISTS "ticket_types_tenant_event_status_idx" ON "ticket_types" USING btree ("tenant_id", "event_id", "status") WHERE "deleted_at" IS NULL;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0017_inventory_reservations', 1780174800000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0017_inventory_reservations');

-- ============================================================
-- Migration: 0018_signup_verification_sessions_audit_logs
-- ============================================================
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone_number" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone_verified_at" timestamp with time zone;

DO $$ BEGIN
  CREATE TYPE "verification_provider" AS ENUM ('twilio_verify');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "signup_verification_status" AS ENUM ('pending', 'verified', 'expired', 'cancelled');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "audit_actor_type" AS ENUM ('anonymous', 'user', 'system');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "audit_event_type" AS ENUM ('signup_started', 'otp_sent', 'otp_resend', 'otp_verified', 'otp_failed', 'signup_completed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "signup_verification_sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "phone_number" text NOT NULL,
  "email" text NOT NULL,
  "username" text NOT NULL,
  "full_name" text NOT NULL,
  "password_hash" text NOT NULL,
  "verification_provider" "verification_provider" NOT NULL DEFAULT 'twilio_verify',
  "verification_sid" text,
  "status" "signup_verification_status" NOT NULL DEFAULT 'pending',
  "attempt_count" integer NOT NULL DEFAULT 0,
  "verified_at" timestamp with time zone,
  "expires_at" timestamp with time zone NOT NULL,
  "ip_address" text,
  "user_agent" text,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "event_type" "audit_event_type" NOT NULL,
  "actor_type" "audit_actor_type" NOT NULL DEFAULT 'anonymous',
  "actor_user_id" uuid REFERENCES "users"("id") ON DELETE set null,
  "entity_type" text,
  "entity_id" text,
  "phone_number" text,
  "email" text,
  "username" text,
  "correlation_id" text NOT NULL,
  "ip_address" text,
  "user_agent" text,
  "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "users_phone_number_unique" ON "users" USING btree ("phone_number");

CREATE INDEX IF NOT EXISTS "signup_verification_sessions_phone_number_idx" ON "signup_verification_sessions" USING btree ("phone_number");
CREATE INDEX IF NOT EXISTS "signup_verification_sessions_email_idx" ON "signup_verification_sessions" USING btree ("email");
CREATE INDEX IF NOT EXISTS "signup_verification_sessions_status_idx" ON "signup_verification_sessions" USING btree ("status");
CREATE INDEX IF NOT EXISTS "signup_verification_sessions_expires_at_idx" ON "signup_verification_sessions" USING btree ("expires_at");
CREATE INDEX IF NOT EXISTS "signup_verification_sessions_username_idx" ON "signup_verification_sessions" USING btree ("username");

CREATE INDEX IF NOT EXISTS "audit_logs_event_type_idx" ON "audit_logs" USING btree ("event_type");
CREATE INDEX IF NOT EXISTS "audit_logs_actor_user_id_idx" ON "audit_logs" USING btree ("actor_user_id");
CREATE INDEX IF NOT EXISTS "audit_logs_phone_number_idx" ON "audit_logs" USING btree ("phone_number");
CREATE INDEX IF NOT EXISTS "audit_logs_ip_address_idx" ON "audit_logs" USING btree ("ip_address");
CREATE INDEX IF NOT EXISTS "audit_logs_correlation_id_idx" ON "audit_logs" USING btree ("correlation_id");
CREATE INDEX IF NOT EXISTS "audit_logs_created_at_idx" ON "audit_logs" USING btree ("created_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0018_signup_verification_sessions_audit_logs', 1780272000000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0018_signup_verification_sessions_audit_logs');

-- ============================================================
-- Migration: 0019_add_email_marketing
-- ============================================================
DO $$ BEGIN
 CREATE TYPE "public"."email_campaign_recipient_status" AS ENUM('pending', 'sent', 'delivered', 'opened', 'clicked', 'bounced', 'failed');
EXCEPTION
 WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
 CREATE TYPE "public"."email_campaign_status" AS ENUM('draft', 'scheduled', 'sending', 'sent', 'cancelled', 'failed');
EXCEPTION
 WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
 CREATE TYPE "public"."email_event_type" AS ENUM('sent', 'delivered', 'opened', 'clicked', 'unsubscribe', 'bounce', 'complaint');
EXCEPTION
 WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
 CREATE TYPE "public"."email_outbox_operation" AS ENUM('campaign_send', 'single_send');
EXCEPTION
 WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
 CREATE TYPE "public"."email_outbox_status" AS ENUM('pending', 'processing', 'completed', 'failed');
EXCEPTION
 WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
 CREATE TYPE "public"."email_subscriber_status" AS ENUM('subscribed', 'unsubscribed', 'suppressed', 'bounced');
EXCEPTION
 WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
 CREATE TYPE "public"."email_suppression_reason" AS ENUM('unsubscribe', 'bounce', 'complaint', 'manual');
EXCEPTION
 WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE "email_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"subject" text NOT NULL,
	"html_content" text NOT NULL,
	"text_content" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "email_campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"template_id" uuid,
	"segment_id" uuid,
	"name" text NOT NULL,
	"subject" text NOT NULL,
	"status" "email_campaign_status" DEFAULT 'draft' NOT NULL,
	"scheduled_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"created_by_user_id" uuid NOT NULL,
	"audience_filters_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "email_segments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"filters_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "email_subscribers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid,
	"email" text NOT NULL,
	"first_name" text,
	"last_name" text,
	"status" "email_subscriber_status" DEFAULT 'subscribed' NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"subscribed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"unsubscribed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "email_campaign_recipients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"campaign_id" uuid NOT NULL,
	"subscriber_id" uuid NOT NULL,
	"status" "email_campaign_recipient_status" DEFAULT 'pending' NOT NULL,
	"provider_message_id" text,
	"provider_batch_id" text,
	"delivered_at" timestamp with time zone,
	"opened_at" timestamp with time zone,
	"clicked_at" timestamp with time zone,
	"bounced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "email_outbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"campaign_id" uuid,
	"recipient_id" uuid,
	"operation" "email_outbox_operation" DEFAULT 'campaign_send' NOT NULL,
	"provider" text DEFAULT 'brevo' NOT NULL,
	"status" "email_outbox_status" DEFAULT 'pending' NOT NULL,
	"payload_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"dedupe_key" text NOT NULL,
	"correlation_id" text NOT NULL,
	"request_id" text,
	"retry_count" integer DEFAULT 0 NOT NULL,
	"max_retries" integer DEFAULT 5 NOT NULL,
	"available_at" timestamp with time zone DEFAULT now() NOT NULL,
	"locked_at" timestamp with time zone,
	"processed_at" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "email_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"campaign_id" uuid,
	"recipient_id" uuid,
	"provider_event_id" text NOT NULL,
	"event_type" "email_event_type" NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "email_suppressions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"subscriber_id" uuid,
	"campaign_id" uuid,
	"email" text NOT NULL,
	"reason" "email_suppression_reason" NOT NULL,
	"source" text DEFAULT 'system' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "email_templates" ADD CONSTRAINT "email_templates_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "email_campaigns" ADD CONSTRAINT "email_campaigns_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "email_campaigns" ADD CONSTRAINT "email_campaigns_template_id_email_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."email_templates"("id") ON DELETE set null ON UPDATE no action;

ALTER TABLE "email_campaigns" ADD CONSTRAINT "email_campaigns_segment_id_email_segments_id_fk" FOREIGN KEY ("segment_id") REFERENCES "public"."email_segments"("id") ON DELETE set null ON UPDATE no action;

ALTER TABLE "email_campaigns" ADD CONSTRAINT "email_campaigns_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;

ALTER TABLE "email_segments" ADD CONSTRAINT "email_segments_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "email_subscribers" ADD CONSTRAINT "email_subscribers_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "email_subscribers" ADD CONSTRAINT "email_subscribers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;

ALTER TABLE "email_campaign_recipients" ADD CONSTRAINT "email_campaign_recipients_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "email_campaign_recipients" ADD CONSTRAINT "email_campaign_recipients_campaign_id_email_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."email_campaigns"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "email_campaign_recipients" ADD CONSTRAINT "email_campaign_recipients_subscriber_id_email_subscribers_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."email_subscribers"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "email_outbox" ADD CONSTRAINT "email_outbox_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "email_outbox" ADD CONSTRAINT "email_outbox_campaign_id_email_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."email_campaigns"("id") ON DELETE set null ON UPDATE no action;

ALTER TABLE "email_outbox" ADD CONSTRAINT "email_outbox_recipient_id_email_campaign_recipients_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."email_campaign_recipients"("id") ON DELETE set null ON UPDATE no action;

ALTER TABLE "email_events" ADD CONSTRAINT "email_events_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "email_events" ADD CONSTRAINT "email_events_campaign_id_email_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."email_campaigns"("id") ON DELETE set null ON UPDATE no action;

ALTER TABLE "email_events" ADD CONSTRAINT "email_events_recipient_id_email_campaign_recipients_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."email_campaign_recipients"("id") ON DELETE set null ON UPDATE no action;

ALTER TABLE "email_suppressions" ADD CONSTRAINT "email_suppressions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "email_suppressions" ADD CONSTRAINT "email_suppressions_subscriber_id_email_subscribers_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."email_subscribers"("id") ON DELETE set null ON UPDATE no action;

ALTER TABLE "email_suppressions" ADD CONSTRAINT "email_suppressions_campaign_id_email_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."email_campaigns"("id") ON DELETE set null ON UPDATE no action;

CREATE INDEX "email_templates_tenant_id_idx" ON "email_templates" USING btree ("tenant_id");

CREATE INDEX "email_templates_tenant_id_is_active_idx" ON "email_templates" USING btree ("tenant_id","is_active");

CREATE INDEX "email_templates_created_at_idx" ON "email_templates" USING btree ("created_at");

CREATE UNIQUE INDEX "email_templates_tenant_id_name_unique" ON "email_templates" USING btree ("tenant_id","name");

CREATE INDEX "email_campaigns_tenant_id_idx" ON "email_campaigns" USING btree ("tenant_id");

CREATE INDEX "email_campaigns_tenant_id_status_idx" ON "email_campaigns" USING btree ("tenant_id","status");

CREATE INDEX "email_campaigns_scheduled_at_idx" ON "email_campaigns" USING btree ("scheduled_at");

CREATE INDEX "email_campaigns_created_at_idx" ON "email_campaigns" USING btree ("created_at");

CREATE INDEX "email_campaigns_template_id_idx" ON "email_campaigns" USING btree ("template_id");

CREATE INDEX "email_campaigns_segment_id_idx" ON "email_campaigns" USING btree ("segment_id");

CREATE UNIQUE INDEX "email_campaigns_tenant_id_name_unique" ON "email_campaigns" USING btree ("tenant_id","name");

CREATE INDEX "email_segments_tenant_id_idx" ON "email_segments" USING btree ("tenant_id");

CREATE INDEX "email_segments_created_at_idx" ON "email_segments" USING btree ("created_at");

CREATE UNIQUE INDEX "email_segments_tenant_id_name_unique" ON "email_segments" USING btree ("tenant_id","name");

CREATE INDEX "email_subscribers_tenant_id_idx" ON "email_subscribers" USING btree ("tenant_id");

CREATE INDEX "email_subscribers_tenant_id_status_idx" ON "email_subscribers" USING btree ("tenant_id","status");

CREATE INDEX "email_subscribers_tenant_id_user_id_idx" ON "email_subscribers" USING btree ("tenant_id","user_id");

CREATE INDEX "email_subscribers_created_at_idx" ON "email_subscribers" USING btree ("created_at");

CREATE UNIQUE INDEX "email_subscribers_tenant_id_email_unique" ON "email_subscribers" USING btree ("tenant_id","email");

CREATE INDEX "email_campaign_recipients_tenant_id_idx" ON "email_campaign_recipients" USING btree ("tenant_id");

CREATE INDEX "email_campaign_recipients_campaign_id_idx" ON "email_campaign_recipients" USING btree ("campaign_id");

CREATE INDEX "email_campaign_recipients_campaign_id_status_idx" ON "email_campaign_recipients" USING btree ("campaign_id","status");

CREATE INDEX "email_campaign_recipients_subscriber_id_idx" ON "email_campaign_recipients" USING btree ("subscriber_id");

CREATE INDEX "email_campaign_recipients_created_at_idx" ON "email_campaign_recipients" USING btree ("created_at");

CREATE UNIQUE INDEX "email_campaign_recipients_campaign_id_subscriber_id_unique" ON "email_campaign_recipients" USING btree ("campaign_id","subscriber_id");

CREATE INDEX "email_outbox_tenant_id_idx" ON "email_outbox" USING btree ("tenant_id");

CREATE INDEX "email_outbox_tenant_id_status_idx" ON "email_outbox" USING btree ("tenant_id","status");

CREATE INDEX "email_outbox_status_available_at_idx" ON "email_outbox" USING btree ("status","available_at");

CREATE INDEX "email_outbox_campaign_id_idx" ON "email_outbox" USING btree ("campaign_id");

CREATE INDEX "email_outbox_recipient_id_idx" ON "email_outbox" USING btree ("recipient_id");

CREATE INDEX "email_outbox_created_at_idx" ON "email_outbox" USING btree ("created_at");

CREATE UNIQUE INDEX "email_outbox_dedupe_key_unique" ON "email_outbox" USING btree ("dedupe_key");

CREATE INDEX "email_events_tenant_id_idx" ON "email_events" USING btree ("tenant_id");

CREATE INDEX "email_events_campaign_id_idx" ON "email_events" USING btree ("campaign_id");

CREATE INDEX "email_events_recipient_id_idx" ON "email_events" USING btree ("recipient_id");

CREATE INDEX "email_events_event_type_idx" ON "email_events" USING btree ("event_type");

CREATE INDEX "email_events_created_at_idx" ON "email_events" USING btree ("created_at");

CREATE UNIQUE INDEX "email_events_provider_event_id_unique" ON "email_events" USING btree ("provider_event_id");

CREATE INDEX "email_suppressions_tenant_id_idx" ON "email_suppressions" USING btree ("tenant_id");

CREATE INDEX "email_suppressions_tenant_id_reason_idx" ON "email_suppressions" USING btree ("tenant_id","reason");

CREATE UNIQUE INDEX "email_suppressions_tenant_id_email_unique" ON "email_suppressions" USING btree ("tenant_id","email");

CREATE INDEX "email_suppressions_created_at_idx" ON "email_suppressions" USING btree ("created_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0019_add_email_marketing', 1780394525307
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0019_add_email_marketing');

-- ============================================================
-- Migration: 0019_swift_king_cobra
-- ============================================================
CREATE TYPE "public"."otp_purpose" AS ENUM('signup', 'login', 'password_reset', 'phone_change', 'email_change');
CREATE TABLE "email_verification_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "otp_verifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"phone_number" text NOT NULL,
	"otp_hash" text NOT NULL,
	"purpose" "otp_purpose" NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "marketing_subscribers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"email" text NOT NULL,
	"first_name" text,
	"last_name" text,
	"subscribed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"unsubscribed_at" timestamp with time zone,
	"source" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "verification_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid,
	"tenant_id" uuid,
	"event_type" text NOT NULL,
	"source" text NOT NULL,
	"email" text,
	"phone_number" text,
	"ip_address" text,
	"user_agent" text,
	"provider" text,
	"provider_message_id" text,
	"provider_status" text,
	"provider_response" text,
	"correlation_id" text,
	"request_id" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "verification_request_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_type" text NOT NULL,
	"actor_user_id" uuid,
	"phone_number" text,
	"email" text,
	"response_reference" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "marketing_campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"subject" text NOT NULL,
	"template_type" text NOT NULL,
	"status" text NOT NULL,
	"scheduled_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "marketing_campaign_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"subscriber_id" uuid NOT NULL,
	"email" text NOT NULL,
	"provider_message_id" text,
	"delivery_status" text NOT NULL,
	"delivered_at" timestamp with time zone,
	"opened_at" timestamp with time zone,
	"clicked_at" timestamp with time zone,
	"bounced_at" timestamp with time zone,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "email_suppressions" ALTER COLUMN "tenant_id" DROP NOT NULL;
ALTER TABLE "email_suppressions" ALTER COLUMN "reason" SET DATA TYPE text;
ALTER TABLE "users" ADD COLUMN "email_verified_at" timestamp with time zone;
ALTER TABLE "users" ADD COLUMN "marketing_opt_in" boolean;
ALTER TABLE "email_suppressions" ADD COLUMN "provider" text;
ALTER TABLE "email_verification_tokens" ADD CONSTRAINT "email_verification_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "otp_verifications" ADD CONSTRAINT "otp_verifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "marketing_subscribers" ADD CONSTRAINT "marketing_subscribers_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "verification_events" ADD CONSTRAINT "verification_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "verification_events" ADD CONSTRAINT "verification_events_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "verification_request_logs" ADD CONSTRAINT "verification_request_logs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "marketing_campaigns" ADD CONSTRAINT "marketing_campaigns_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "marketing_campaign_deliveries" ADD CONSTRAINT "marketing_campaign_deliveries_campaign_id_marketing_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."marketing_campaigns"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "marketing_campaign_deliveries" ADD CONSTRAINT "marketing_campaign_deliveries_subscriber_id_marketing_subscribers_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."marketing_subscribers"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "email_verification_tokens_user_id_idx" ON "email_verification_tokens" USING btree ("user_id");
CREATE INDEX "email_verification_tokens_token_hash_idx" ON "email_verification_tokens" USING btree ("token_hash");
CREATE INDEX "email_verification_tokens_expires_at_idx" ON "email_verification_tokens" USING btree ("expires_at");
CREATE INDEX "otp_verifications_user_id_idx" ON "otp_verifications" USING btree ("user_id");
CREATE INDEX "otp_verifications_phone_number_idx" ON "otp_verifications" USING btree ("phone_number");
CREATE INDEX "otp_verifications_expires_at_idx" ON "otp_verifications" USING btree ("expires_at");
CREATE UNIQUE INDEX "marketing_subscribers_email_unique_idx" ON "marketing_subscribers" USING btree ("email");
CREATE INDEX "marketing_subscribers_tenant_id_idx" ON "marketing_subscribers" USING btree ("tenant_id");
CREATE INDEX "verification_events_actor_user_id_idx" ON "verification_events" USING btree ("actor_user_id");
CREATE INDEX "verification_events_tenant_id_idx" ON "verification_events" USING btree ("tenant_id");
CREATE INDEX "verification_events_created_at_idx" ON "verification_events" USING btree ("created_at");
CREATE INDEX "verification_events_email_idx" ON "verification_events" USING btree ("email");
CREATE INDEX "verification_events_phone_idx" ON "verification_events" USING btree ("phone_number");
CREATE UNIQUE INDEX "verification_request_logs_idempotency_key_unique_idx" ON "verification_request_logs" USING btree ("idempotency_key");
CREATE INDEX "verification_request_logs_created_at_idx" ON "verification_request_logs" USING btree ("created_at");
CREATE INDEX "marketing_campaigns_tenant_id_idx" ON "marketing_campaigns" USING btree ("tenant_id");
CREATE INDEX "marketing_campaigns_created_at_idx" ON "marketing_campaigns" USING btree ("created_at");
CREATE INDEX "marketing_campaign_deliveries_campaign_id_idx" ON "marketing_campaign_deliveries" USING btree ("campaign_id");
CREATE INDEX "marketing_campaign_deliveries_subscriber_id_idx" ON "marketing_campaign_deliveries" USING btree ("subscriber_id");
CREATE INDEX "marketing_campaign_deliveries_status_idx" ON "marketing_campaign_deliveries" USING btree ("delivery_status");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0019_swift_king_cobra', 1780471428461
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0019_swift_king_cobra');

-- ============================================================
-- Migration: 0020_narrow_supernaut
-- ============================================================
ALTER TABLE "signup_verification_sessions" ADD COLUMN "marketing_opt_in" boolean DEFAULT false;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0020_narrow_supernaut', 1780471799528
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0020_narrow_supernaut');

-- ============================================================
-- Migration: 0021_loose_the_leader
-- ============================================================
CREATE TABLE "organizer_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"reviewer_user_id" uuid NOT NULL,
	"rating" integer NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "organizer_social_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"url" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "organizers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"logo_asset_id" uuid,
	"banner_asset_id" uuid,
	"created_by_user_id" uuid,
	"updated_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "group_plan_activity" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_plan_id" uuid NOT NULL,
	"user_id" uuid,
	"activity_type" text NOT NULL,
	"details" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "group_plan_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_plan_id" uuid NOT NULL,
	"invited_by_user_id" uuid NOT NULL,
	"invitee_user_id" uuid NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "group_plan_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_plan_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "group_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"event_id" uuid,
	"owner_user_id" uuid NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL,
	"created_by_user_id" uuid,
	"updated_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "group_chat_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" uuid NOT NULL,
	"file_url" text NOT NULL,
	"file_type" text,
	"file_name" text,
	"file_size" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "group_chat_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "group_chat_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_id" uuid NOT NULL,
	"sender_user_id" uuid NOT NULL,
	"message" text NOT NULL,
	"reply_to_message_id" uuid,
	"is_edited" boolean DEFAULT false NOT NULL,
	"created_by_user_id" uuid,
	"updated_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "group_chat_reactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"reaction" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "group_chat_rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"group_plan_id" uuid,
	"name" text NOT NULL,
	"description" text,
	"created_by_user_id" uuid,
	"updated_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "event_poll_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"poll_id" uuid NOT NULL,
	"option_text" text NOT NULL,
	"event_id" uuid,
	"date_option" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "event_poll_votes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"poll_id" uuid NOT NULL,
	"option_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "event_polls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"group_plan_id" uuid NOT NULL,
	"question" text NOT NULL,
	"is_anonymous" boolean DEFAULT false NOT NULL,
	"is_public" boolean DEFAULT true NOT NULL,
	"allow_multiple_choices" boolean DEFAULT false NOT NULL,
	"is_closed" boolean DEFAULT false NOT NULL,
	"created_by_user_id" uuid,
	"updated_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "wishlists" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "artist_follows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"artist_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "organizer_follows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"organizer_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "user_follows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"follower_user_id" uuid NOT NULL,
	"following_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "stories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"owner_type" text NOT NULL,
	"owner_id" uuid NOT NULL,
	"media_url" text NOT NULL,
	"media_type" text DEFAULT 'image' NOT NULL,
	"caption" text,
	"expires_at" timestamp with time zone NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "story_reactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"story_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"reaction_type" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "story_replies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"story_id" uuid NOT NULL,
	"sender_user_id" uuid NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "story_views" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"story_id" uuid NOT NULL,
	"viewer_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "notification_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"email_enabled" boolean DEFAULT true NOT NULL,
	"sms_enabled" boolean DEFAULT true NOT NULL,
	"in_app_enabled" boolean DEFAULT true NOT NULL,
	"preferences" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"type" text NOT NULL,
	"read_at" timestamp with time zone,
	"entity_type" text,
	"entity_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

ALTER TABLE "organizer_reviews" ADD CONSTRAINT "organizer_reviews_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizer_reviews" ADD CONSTRAINT "organizer_reviews_reviewer_user_id_users_id_fk" FOREIGN KEY ("reviewer_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizer_social_links" ADD CONSTRAINT "organizer_social_links_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizers" ADD CONSTRAINT "organizers_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizers" ADD CONSTRAINT "organizers_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "organizers" ADD CONSTRAINT "organizers_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "group_plan_activity" ADD CONSTRAINT "group_plan_activity_group_plan_id_group_plans_id_fk" FOREIGN KEY ("group_plan_id") REFERENCES "public"."group_plans"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_plan_activity" ADD CONSTRAINT "group_plan_activity_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "group_plan_invites" ADD CONSTRAINT "group_plan_invites_group_plan_id_group_plans_id_fk" FOREIGN KEY ("group_plan_id") REFERENCES "public"."group_plans"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_plan_invites" ADD CONSTRAINT "group_plan_invites_invited_by_user_id_users_id_fk" FOREIGN KEY ("invited_by_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_plan_invites" ADD CONSTRAINT "group_plan_invites_invitee_user_id_users_id_fk" FOREIGN KEY ("invitee_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_plan_members" ADD CONSTRAINT "group_plan_members_group_plan_id_group_plans_id_fk" FOREIGN KEY ("group_plan_id") REFERENCES "public"."group_plans"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_plan_members" ADD CONSTRAINT "group_plan_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_plans" ADD CONSTRAINT "group_plans_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_plans" ADD CONSTRAINT "group_plans_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "group_plans" ADD CONSTRAINT "group_plans_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "group_plans" ADD CONSTRAINT "group_plans_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "group_plans" ADD CONSTRAINT "group_plans_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "group_chat_attachments" ADD CONSTRAINT "group_chat_attachments_message_id_group_chat_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."group_chat_messages"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_chat_members" ADD CONSTRAINT "group_chat_members_room_id_group_chat_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."group_chat_rooms"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_chat_members" ADD CONSTRAINT "group_chat_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_chat_messages" ADD CONSTRAINT "group_chat_messages_room_id_group_chat_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."group_chat_rooms"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_chat_messages" ADD CONSTRAINT "group_chat_messages_sender_user_id_users_id_fk" FOREIGN KEY ("sender_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_chat_messages" ADD CONSTRAINT "group_chat_messages_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "group_chat_messages" ADD CONSTRAINT "group_chat_messages_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "group_chat_reactions" ADD CONSTRAINT "group_chat_reactions_message_id_group_chat_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."group_chat_messages"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_chat_reactions" ADD CONSTRAINT "group_chat_reactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_chat_rooms" ADD CONSTRAINT "group_chat_rooms_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_chat_rooms" ADD CONSTRAINT "group_chat_rooms_group_plan_id_group_plans_id_fk" FOREIGN KEY ("group_plan_id") REFERENCES "public"."group_plans"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_chat_rooms" ADD CONSTRAINT "group_chat_rooms_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "group_chat_rooms" ADD CONSTRAINT "group_chat_rooms_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "event_poll_options" ADD CONSTRAINT "event_poll_options_poll_id_event_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."event_polls"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "event_poll_options" ADD CONSTRAINT "event_poll_options_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "event_poll_votes" ADD CONSTRAINT "event_poll_votes_poll_id_event_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."event_polls"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "event_poll_votes" ADD CONSTRAINT "event_poll_votes_option_id_event_poll_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."event_poll_options"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "event_poll_votes" ADD CONSTRAINT "event_poll_votes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "event_polls" ADD CONSTRAINT "event_polls_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "event_polls" ADD CONSTRAINT "event_polls_group_plan_id_group_plans_id_fk" FOREIGN KEY ("group_plan_id") REFERENCES "public"."group_plans"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "event_polls" ADD CONSTRAINT "event_polls_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "event_polls" ADD CONSTRAINT "event_polls_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "wishlists" ADD CONSTRAINT "wishlists_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "wishlists" ADD CONSTRAINT "wishlists_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "wishlists" ADD CONSTRAINT "wishlists_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "artist_follows" ADD CONSTRAINT "artist_follows_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "artist_follows" ADD CONSTRAINT "artist_follows_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "artist_follows" ADD CONSTRAINT "artist_follows_artist_id_users_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizer_follows" ADD CONSTRAINT "organizer_follows_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizer_follows" ADD CONSTRAINT "organizer_follows_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizer_follows" ADD CONSTRAINT "organizer_follows_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_follows" ADD CONSTRAINT "user_follows_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_follows" ADD CONSTRAINT "user_follows_follower_user_id_users_id_fk" FOREIGN KEY ("follower_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_follows" ADD CONSTRAINT "user_follows_following_user_id_users_id_fk" FOREIGN KEY ("following_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "stories" ADD CONSTRAINT "stories_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "stories" ADD CONSTRAINT "stories_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "story_reactions" ADD CONSTRAINT "story_reactions_story_id_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "story_reactions" ADD CONSTRAINT "story_reactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "story_replies" ADD CONSTRAINT "story_replies_story_id_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "story_replies" ADD CONSTRAINT "story_replies_sender_user_id_users_id_fk" FOREIGN KEY ("sender_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "story_views" ADD CONSTRAINT "story_views_story_id_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "story_views" ADD CONSTRAINT "story_views_viewer_user_id_users_id_fk" FOREIGN KEY ("viewer_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "organizer_reviews_organizer_id_idx" ON "organizer_reviews" USING btree ("organizer_id");
CREATE INDEX "organizer_reviews_reviewer_user_id_idx" ON "organizer_reviews" USING btree ("reviewer_user_id");
CREATE INDEX "organizer_social_links_organizer_id_idx" ON "organizer_social_links" USING btree ("organizer_id");
CREATE INDEX "organizers_tenant_id_idx" ON "organizers" USING btree ("tenant_id");
CREATE UNIQUE INDEX "organizers_slug_unique" ON "organizers" USING btree ("slug");
CREATE INDEX "organizers_created_at_idx" ON "organizers" USING btree ("created_at");
CREATE INDEX "group_plan_activity_group_plan_id_idx" ON "group_plan_activity" USING btree ("group_plan_id");
CREATE INDEX "group_plan_invites_group_plan_id_idx" ON "group_plan_invites" USING btree ("group_plan_id");
CREATE INDEX "group_plan_invites_invitee_user_id_idx" ON "group_plan_invites" USING btree ("invitee_user_id");
CREATE INDEX "group_plan_members_group_plan_id_idx" ON "group_plan_members" USING btree ("group_plan_id");
CREATE INDEX "group_plan_members_user_id_idx" ON "group_plan_members" USING btree ("user_id");
CREATE UNIQUE INDEX "group_plan_members_plan_user_unique" ON "group_plan_members" USING btree ("group_plan_id","user_id") WHERE deleted_at is null;
CREATE INDEX "group_plans_tenant_id_idx" ON "group_plans" USING btree ("tenant_id");
CREATE INDEX "group_plans_event_id_idx" ON "group_plans" USING btree ("event_id");
CREATE INDEX "group_plans_owner_user_id_idx" ON "group_plans" USING btree ("owner_user_id");
CREATE INDEX "group_plans_created_at_idx" ON "group_plans" USING btree ("created_at");
CREATE INDEX "group_chat_attachments_message_id_idx" ON "group_chat_attachments" USING btree ("message_id");
CREATE INDEX "group_chat_members_room_id_idx" ON "group_chat_members" USING btree ("room_id");
CREATE INDEX "group_chat_members_user_id_idx" ON "group_chat_members" USING btree ("user_id");
CREATE INDEX "group_chat_messages_room_id_idx" ON "group_chat_messages" USING btree ("room_id");
CREATE INDEX "group_chat_messages_sender_user_id_idx" ON "group_chat_messages" USING btree ("sender_user_id");
CREATE INDEX "group_chat_messages_created_at_idx" ON "group_chat_messages" USING btree ("created_at");
CREATE INDEX "group_chat_reactions_message_id_idx" ON "group_chat_reactions" USING btree ("message_id");
CREATE UNIQUE INDEX "group_chat_reactions_msg_usr_react_unique" ON "group_chat_reactions" USING btree ("message_id","user_id","reaction");
CREATE INDEX "group_chat_rooms_tenant_id_idx" ON "group_chat_rooms" USING btree ("tenant_id");
CREATE INDEX "group_chat_rooms_group_plan_id_idx" ON "group_chat_rooms" USING btree ("group_plan_id");
CREATE INDEX "event_poll_options_poll_id_idx" ON "event_poll_options" USING btree ("poll_id");
CREATE INDEX "event_poll_options_event_id_idx" ON "event_poll_options" USING btree ("event_id");
CREATE INDEX "event_poll_votes_poll_id_idx" ON "event_poll_votes" USING btree ("poll_id");
CREATE INDEX "event_poll_votes_option_id_idx" ON "event_poll_votes" USING btree ("option_id");
CREATE INDEX "event_poll_votes_user_id_idx" ON "event_poll_votes" USING btree ("user_id");
CREATE UNIQUE INDEX "event_poll_votes_poll_usr_opt_unique" ON "event_poll_votes" USING btree ("poll_id","user_id","option_id");
CREATE INDEX "event_polls_tenant_id_idx" ON "event_polls" USING btree ("tenant_id");
CREATE INDEX "event_polls_group_plan_id_idx" ON "event_polls" USING btree ("group_plan_id");
CREATE INDEX "wishlists_tenant_id_idx" ON "wishlists" USING btree ("tenant_id");
CREATE INDEX "wishlists_user_id_idx" ON "wishlists" USING btree ("user_id");
CREATE INDEX "wishlists_event_id_idx" ON "wishlists" USING btree ("event_id");
CREATE UNIQUE INDEX "wishlists_tenant_user_event_unique" ON "wishlists" USING btree ("tenant_id","user_id","event_id");
CREATE INDEX "artist_follows_tenant_id_idx" ON "artist_follows" USING btree ("tenant_id");
CREATE INDEX "artist_follows_user_id_idx" ON "artist_follows" USING btree ("user_id");
CREATE INDEX "artist_follows_artist_id_idx" ON "artist_follows" USING btree ("artist_id");
CREATE UNIQUE INDEX "artist_follows_tenant_user_artist_unique" ON "artist_follows" USING btree ("tenant_id","user_id","artist_id");
CREATE INDEX "organizer_follows_tenant_id_idx" ON "organizer_follows" USING btree ("tenant_id");
CREATE INDEX "organizer_follows_user_id_idx" ON "organizer_follows" USING btree ("user_id");
CREATE INDEX "organizer_follows_organizer_id_idx" ON "organizer_follows" USING btree ("organizer_id");
CREATE UNIQUE INDEX "organizer_follows_tenant_user_org_unique" ON "organizer_follows" USING btree ("tenant_id","user_id","organizer_id");
CREATE INDEX "user_follows_tenant_id_idx" ON "user_follows" USING btree ("tenant_id");
CREATE INDEX "user_follows_follower_id_idx" ON "user_follows" USING btree ("follower_user_id");
CREATE INDEX "user_follows_following_id_idx" ON "user_follows" USING btree ("following_user_id");
CREATE UNIQUE INDEX "user_follows_tenant_follower_following_unique" ON "user_follows" USING btree ("tenant_id","follower_user_id","following_user_id");
CREATE INDEX "stories_tenant_id_idx" ON "stories" USING btree ("tenant_id");
CREATE INDEX "stories_owner_type_id_idx" ON "stories" USING btree ("owner_type","owner_id");
CREATE INDEX "stories_expires_at_idx" ON "stories" USING btree ("expires_at");
CREATE INDEX "stories_created_at_idx" ON "stories" USING btree ("created_at");
CREATE INDEX "story_reactions_story_id_idx" ON "story_reactions" USING btree ("story_id");
CREATE INDEX "story_reactions_user_id_idx" ON "story_reactions" USING btree ("user_id");
CREATE INDEX "story_replies_story_id_idx" ON "story_replies" USING btree ("story_id");
CREATE INDEX "story_replies_sender_user_id_idx" ON "story_replies" USING btree ("sender_user_id");
CREATE INDEX "story_views_story_id_idx" ON "story_views" USING btree ("story_id");
CREATE INDEX "story_views_viewer_user_id_idx" ON "story_views" USING btree ("viewer_user_id");
CREATE INDEX "notification_preferences_tenant_id_idx" ON "notification_preferences" USING btree ("tenant_id");
CREATE INDEX "notification_preferences_user_id_idx" ON "notification_preferences" USING btree ("user_id");
CREATE UNIQUE INDEX "notification_preferences_tenant_user_unique" ON "notification_preferences" USING btree ("tenant_id","user_id");
CREATE INDEX "notifications_tenant_id_idx" ON "notifications" USING btree ("tenant_id");
CREATE INDEX "notifications_user_id_idx" ON "notifications" USING btree ("user_id");
CREATE INDEX "notifications_read_at_idx" ON "notifications" USING btree ("read_at");
CREATE INDEX "notifications_created_at_idx" ON "notifications" USING btree ("created_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0021_loose_the_leader', 1780912813145
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0021_loose_the_leader');

-- ============================================================
-- Migration: 0022_special_marvex
-- ============================================================
ALTER TABLE "events" ADD COLUMN "organizer_id" uuid;
ALTER TABLE "events" ADD CONSTRAINT "events_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE set null ON UPDATE no action;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0022_special_marvex', 1780912942587
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0022_special_marvex');

-- ============================================================
-- Migration: 0023_handy_proteus
-- ============================================================
CREATE TABLE "group_booking_activity" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_booking_id" uuid NOT NULL,
	"actor_user_id" uuid,
	"type" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "group_booking_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_booking_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"invite_status" text DEFAULT 'invited' NOT NULL,
	"contribution_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"paid_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"joined_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL
);

CREATE TABLE "group_bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"booking_order_id" uuid NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"total_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"collected_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL
);

ALTER TABLE "group_booking_activity" ADD CONSTRAINT "group_booking_activity_group_booking_id_group_bookings_id_fk" FOREIGN KEY ("group_booking_id") REFERENCES "public"."group_bookings"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_booking_activity" ADD CONSTRAINT "group_booking_activity_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "group_booking_members" ADD CONSTRAINT "group_booking_members_group_booking_id_group_bookings_id_fk" FOREIGN KEY ("group_booking_id") REFERENCES "public"."group_bookings"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_booking_members" ADD CONSTRAINT "group_booking_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "group_bookings" ADD CONSTRAINT "group_bookings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_bookings" ADD CONSTRAINT "group_bookings_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "group_bookings" ADD CONSTRAINT "group_bookings_booking_order_id_booking_orders_id_fk" FOREIGN KEY ("booking_order_id") REFERENCES "public"."booking_orders"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "group_bookings" ADD CONSTRAINT "group_bookings_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
CREATE INDEX "group_booking_activity_group_booking_id_idx" ON "group_booking_activity" USING btree ("group_booking_id");
CREATE INDEX "group_booking_members_group_booking_id_idx" ON "group_booking_members" USING btree ("group_booking_id");
CREATE INDEX "group_booking_members_user_id_idx" ON "group_booking_members" USING btree ("user_id");
CREATE INDEX "group_booking_members_role_idx" ON "group_booking_members" USING btree ("role");
CREATE INDEX "group_booking_members_invite_status_idx" ON "group_booking_members" USING btree ("invite_status");
CREATE INDEX "group_bookings_tenant_id_idx" ON "group_bookings" USING btree ("tenant_id");
CREATE INDEX "group_bookings_event_id_idx" ON "group_bookings" USING btree ("event_id");
CREATE INDEX "group_bookings_booking_order_id_idx" ON "group_bookings" USING btree ("booking_order_id");
CREATE INDEX "group_bookings_created_by_user_id_idx" ON "group_bookings" USING btree ("created_by_user_id");
CREATE INDEX "group_bookings_status_idx" ON "group_bookings" USING btree ("status");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0023_handy_proteus', 1780914778973
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0023_handy_proteus');

-- ============================================================
-- Migration: 0024_cute_micromax
-- ============================================================
CREATE TYPE "public"."artist_verification_status" AS ENUM('pending', 'verified', 'rejected');
CREATE TABLE "artist_alerts" (
	"user_id" uuid NOT NULL,
	"artist_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"radius_km" integer DEFAULT 50 NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "artist_alerts_user_id_artist_id_pk" PRIMARY KEY("user_id","artist_id")
);

CREATE TABLE "artist_followers" (
	"artist_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "artist_followers_artist_id_user_id_pk" PRIMARY KEY("artist_id","user_id")
);

CREATE TABLE "artist_genre_lookup" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL
);

CREATE TABLE "artist_genres" (
	"artist_id" uuid NOT NULL,
	"genre_id" integer NOT NULL,
	"tenant_id" uuid NOT NULL,
	CONSTRAINT "artist_genres_artist_id_genre_id_pk" PRIMARY KEY("artist_id","genre_id")
);

CREATE TABLE "artist_stories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"artist_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"media_url" varchar(512) NOT NULL,
	"caption" text,
	"expires_at" timestamp with time zone NOT NULL,
	"type" varchar(20) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "artist_verifications" (
	"artist_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"status" "artist_verification_status" DEFAULT 'pending' NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	"reviewer_id" uuid,
	CONSTRAINT "artist_verifications_artist_id_pk" PRIMARY KEY("artist_id")
);

CREATE TABLE "artists" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"slug" varchar(255) NOT NULL,
	"stage_name" varchar(255) NOT NULL,
	"real_name" varchar(255),
	"bio" text,
	"short_bio" text,
	"profile_image_url" varchar(512),
	"cover_image_url" varchar(512),
	"city" varchar(255),
	"state" varchar(255),
	"country" varchar(255),
	"genres" jsonb,
	"languages" jsonb,
	"instagram_url" varchar(512),
	"youtube_url" varchar(512),
	"spotify_url" varchar(512),
	"website_url" varchar(512),
	"booking_email" varchar(255),
	"management_contact" varchar(255),
	"verified" boolean DEFAULT false NOT NULL,
	"featured" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "event_artists" (
	"event_id" uuid NOT NULL,
	"artist_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"headline" boolean DEFAULT false NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"performance_type" varchar(100),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_artists_event_id_artist_id_pk" PRIMARY KEY("event_id","artist_id")
);

ALTER TABLE "artist_alerts" ADD CONSTRAINT "artist_alerts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artist_alerts" ADD CONSTRAINT "artist_alerts_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artist_alerts" ADD CONSTRAINT "artist_alerts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artist_followers" ADD CONSTRAINT "artist_followers_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artist_followers" ADD CONSTRAINT "artist_followers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artist_followers" ADD CONSTRAINT "artist_followers_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artist_genres" ADD CONSTRAINT "artist_genres_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artist_genres" ADD CONSTRAINT "artist_genres_genre_id_artist_genre_lookup_id_fk" FOREIGN KEY ("genre_id") REFERENCES "public"."artist_genre_lookup"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artist_genres" ADD CONSTRAINT "artist_genres_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artist_stories" ADD CONSTRAINT "artist_stories_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artist_stories" ADD CONSTRAINT "artist_stories_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artist_verifications" ADD CONSTRAINT "artist_verifications_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artist_verifications" ADD CONSTRAINT "artist_verifications_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artist_verifications" ADD CONSTRAINT "artist_verifications_reviewer_id_users_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "artists" ADD CONSTRAINT "artists_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "event_artists" ADD CONSTRAINT "event_artists_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "event_artists" ADD CONSTRAINT "event_artists_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "event_artists" ADD CONSTRAINT "event_artists_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;
CREATE INDEX "artist_alerts_tenant_idx" ON "artist_alerts" USING btree ("tenant_id");
CREATE INDEX "artist_followers_tenant_idx" ON "artist_followers" USING btree ("tenant_id");
CREATE INDEX "artist_genres_tenant_idx" ON "artist_genres" USING btree ("tenant_id");
CREATE INDEX "artist_stories_tenant_idx" ON "artist_stories" USING btree ("tenant_id");
CREATE INDEX "artist_stories_expiry_idx" ON "artist_stories" USING btree ("expires_at");
CREATE INDEX "artist_verifications_tenant_idx" ON "artist_verifications" USING btree ("tenant_id");
CREATE UNIQUE INDEX "artists_slug_unique_idx" ON "artists" USING btree ("tenant_id","slug");
CREATE INDEX "artists_tenant_idx" ON "artists" USING btree ("tenant_id");
CREATE INDEX "event_artists_tenant_idx" ON "event_artists" USING btree ("tenant_id");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0024_cute_micromax', 1780992741451
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0024_cute_micromax');

-- ============================================================
-- Migration: 0025_early_nightcrawler
-- ============================================================
CREATE TABLE "artist_story_reactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"story_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"reaction_type" varchar(50) NOT NULL,
	"tenant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "artist_story_views" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"story_id" uuid NOT NULL,
	"viewer_user_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "artist_story_reactions" ADD CONSTRAINT "artist_story_reactions_story_id_artist_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."artist_stories"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "artist_story_reactions" ADD CONSTRAINT "artist_story_reactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "artist_story_reactions" ADD CONSTRAINT "artist_story_reactions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "artist_story_views" ADD CONSTRAINT "artist_story_views_story_id_artist_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."artist_stories"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "artist_story_views" ADD CONSTRAINT "artist_story_views_viewer_user_id_users_id_fk" FOREIGN KEY ("viewer_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "artist_story_views" ADD CONSTRAINT "artist_story_views_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "artist_story_reactions_story_idx" ON "artist_story_reactions" USING btree ("story_id");
CREATE INDEX "artist_story_reactions_user_idx" ON "artist_story_reactions" USING btree ("user_id");
CREATE INDEX "artist_story_reactions_tenant_idx" ON "artist_story_reactions" USING btree ("tenant_id");
CREATE INDEX "artist_story_views_story_idx" ON "artist_story_views" USING btree ("story_id");
CREATE INDEX "artist_story_views_viewer_idx" ON "artist_story_views" USING btree ("viewer_user_id");
CREATE INDEX "artist_story_views_tenant_idx" ON "artist_story_views" USING btree ("tenant_id");
CREATE INDEX "artist_alerts_artist_idx" ON "artist_alerts" USING btree ("artist_id");
CREATE INDEX "artist_followers_user_idx" ON "artist_followers" USING btree ("user_id");
CREATE INDEX "artist_stories_artist_idx" ON "artist_stories" USING btree ("artist_id");
CREATE INDEX "artists_deleted_at_idx" ON "artists" USING btree ("deleted_at");
CREATE INDEX "event_artists_artist_idx" ON "event_artists" USING btree ("artist_id");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0025_early_nightcrawler', 1780993809844
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0025_early_nightcrawler');

-- ============================================================
-- Migration: 0026_military_whistler
-- ============================================================
CREATE TYPE "public"."profile_visibility" AS ENUM('public', 'followers_only', 'private');
CREATE TABLE "buddy_preferences" (
	"profile_id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"bio" text,
	"age_range_min" integer DEFAULT 18 NOT NULL,
	"age_range_max" integer DEFAULT 99 NOT NULL,
	"gender_preference" varchar(50) DEFAULT 'any' NOT NULL,
	"preferred_categories" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"preferred_cities" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "profile_achievements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"achievement_type" varchar(100) NOT NULL,
	"current_value" integer DEFAULT 0 NOT NULL,
	"target_value" integer NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "profile_activity" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"activity_type" varchar(100) NOT NULL,
	"target_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "profile_badges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"badge_type" varchar(100) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "profile_followers" (
	"follower_profile_id" uuid NOT NULL,
	"following_profile_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profile_followers_follower_profile_id_following_profile_id_pk" PRIMARY KEY("follower_profile_id","following_profile_id")
);

CREATE TABLE "profile_interests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"interest" varchar(100) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "profile_preferences" (
	"profile_id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"preferred_cities" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"preferred_categories" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"preferred_artists" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"preferred_price_range_min" numeric(14, 2),
	"preferred_price_range_max" numeric(14, 2),
	"preferred_event_types" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"preferred_languages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"discovery_radius_km" integer DEFAULT 50 NOT NULL,
	"notification_preferences" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "profile_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"target_type" varchar(50) NOT NULL,
	"target_id" uuid NOT NULL,
	"rating" integer NOT NULL,
	"review_text" text,
	"moderated" boolean DEFAULT false NOT NULL,
	"moderation_reason" text,
	"version" integer DEFAULT 0 NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "profile_saved_events" (
	"profile_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profile_saved_events_profile_id_event_id_pk" PRIMARY KEY("profile_id","event_id")
);

CREATE TABLE "profile_social_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"platform" varchar(50) NOT NULL,
	"url" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "profile_verification_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"verification_type" varchar(100) NOT NULL,
	"status" varchar(50) DEFAULT 'pending' NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	"reviewer_id" uuid
);

CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"username" varchar(255) NOT NULL,
	"display_name" varchar(255) NOT NULL,
	"avatar_url" text,
	"cover_url" text,
	"bio" text,
	"city" varchar(255),
	"state" varchar(255),
	"country" varchar(255),
	"gender" varchar(50),
	"date_of_birth" timestamp with time zone,
	"phone_visibility" boolean DEFAULT false NOT NULL,
	"email_visibility" boolean DEFAULT false NOT NULL,
	"profile_visibility" "profile_visibility" DEFAULT 'public' NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_user_id_unique" UNIQUE("user_id")
);

CREATE TABLE "trusted_contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"phone" varchar(100) NOT NULL,
	"relationship" varchar(100) NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "buddy_preferences" ADD CONSTRAINT "buddy_preferences_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "buddy_preferences" ADD CONSTRAINT "buddy_preferences_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_achievements" ADD CONSTRAINT "profile_achievements_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_achievements" ADD CONSTRAINT "profile_achievements_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_activity" ADD CONSTRAINT "profile_activity_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_activity" ADD CONSTRAINT "profile_activity_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_badges" ADD CONSTRAINT "profile_badges_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_badges" ADD CONSTRAINT "profile_badges_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_followers" ADD CONSTRAINT "profile_followers_follower_profile_id_profiles_id_fk" FOREIGN KEY ("follower_profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_followers" ADD CONSTRAINT "profile_followers_following_profile_id_profiles_id_fk" FOREIGN KEY ("following_profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_followers" ADD CONSTRAINT "profile_followers_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_interests" ADD CONSTRAINT "profile_interests_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_interests" ADD CONSTRAINT "profile_interests_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_preferences" ADD CONSTRAINT "profile_preferences_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_preferences" ADD CONSTRAINT "profile_preferences_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_reviews" ADD CONSTRAINT "profile_reviews_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_reviews" ADD CONSTRAINT "profile_reviews_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_saved_events" ADD CONSTRAINT "profile_saved_events_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_saved_events" ADD CONSTRAINT "profile_saved_events_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_saved_events" ADD CONSTRAINT "profile_saved_events_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_social_links" ADD CONSTRAINT "profile_social_links_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_social_links" ADD CONSTRAINT "profile_social_links_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_verification_requests" ADD CONSTRAINT "profile_verification_requests_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_verification_requests" ADD CONSTRAINT "profile_verification_requests_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profile_verification_requests" ADD CONSTRAINT "profile_verification_requests_reviewer_id_users_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "trusted_contacts" ADD CONSTRAINT "trusted_contacts_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "trusted_contacts" ADD CONSTRAINT "trusted_contacts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
CREATE UNIQUE INDEX "profile_achievements_unique_idx" ON "profile_achievements" USING btree ("profile_id","achievement_type");
CREATE INDEX "profile_achievements_tenant_idx" ON "profile_achievements" USING btree ("tenant_id");
CREATE INDEX "profile_activity_profile_idx" ON "profile_activity" USING btree ("profile_id");
CREATE INDEX "profile_activity_tenant_idx" ON "profile_activity" USING btree ("tenant_id");
CREATE INDEX "profile_activity_created_at_idx" ON "profile_activity" USING btree ("created_at");
CREATE UNIQUE INDEX "profile_badges_unique_idx" ON "profile_badges" USING btree ("profile_id","badge_type");
CREATE INDEX "profile_badges_tenant_idx" ON "profile_badges" USING btree ("tenant_id");
CREATE INDEX "profile_followers_tenant_idx" ON "profile_followers" USING btree ("tenant_id");
CREATE UNIQUE INDEX "profile_interests_unique_idx" ON "profile_interests" USING btree ("profile_id","interest");
CREATE INDEX "profile_interests_tenant_idx" ON "profile_interests" USING btree ("tenant_id");
CREATE UNIQUE INDEX "profile_reviews_unique_idx" ON "profile_reviews" USING btree ("profile_id","target_type","target_id");
CREATE INDEX "profile_reviews_tenant_idx" ON "profile_reviews" USING btree ("tenant_id");
CREATE INDEX "profile_saved_events_tenant_idx" ON "profile_saved_events" USING btree ("tenant_id");
CREATE INDEX "profile_social_links_profile_idx" ON "profile_social_links" USING btree ("profile_id");
CREATE INDEX "profile_social_links_tenant_idx" ON "profile_social_links" USING btree ("tenant_id");
CREATE INDEX "profile_verification_requests_profile_idx" ON "profile_verification_requests" USING btree ("profile_id");
CREATE INDEX "profile_verification_requests_tenant_idx" ON "profile_verification_requests" USING btree ("tenant_id");
CREATE UNIQUE INDEX "profiles_username_tenant_unique_idx" ON "profiles" USING btree ("tenant_id","username");
CREATE INDEX "profiles_tenant_idx" ON "profiles" USING btree ("tenant_id");
CREATE INDEX "profiles_deleted_at_idx" ON "profiles" USING btree ("deleted_at");
CREATE INDEX "profiles_city_idx" ON "profiles" USING btree ("city");
CREATE INDEX "trusted_contacts_profile_idx" ON "trusted_contacts" USING btree ("profile_id");
CREATE INDEX "trusted_contacts_tenant_idx" ON "trusted_contacts" USING btree ("tenant_id");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0026_military_whistler', 1780994874232
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0026_military_whistler');

-- ============================================================
-- Migration: 0027_tan_captain_stacy
-- ============================================================
CREATE TABLE "organizer_likes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"organizer_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "organizer_safety_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"organizer_id" uuid NOT NULL,
	"emergency_helpline_number" text,
	"emergency_whatsapp_number" text,
	"medical_help_desk_info" text,
	"lost_and_found_desk_info" text,
	"women_safety_desk_info" text,
	"security_desk_info" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "organizer_verifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"organizer_id" uuid NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"reviewer_user_id" uuid,
	"reason" text,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "sos_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid,
	"event_id" uuid,
	"organizer_id" uuid,
	"location_name" text,
	"latitude" text,
	"longitude" text,
	"issue_category" text NOT NULL,
	"severity" text NOT NULL,
	"details" text,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

ALTER TABLE "events" ADD COLUMN "emergency_contact" text;
ALTER TABLE "events" ADD COLUMN "medical_desk" text;
ALTER TABLE "events" ADD COLUMN "security_desk" text;
ALTER TABLE "events" ADD COLUMN "women_safety_desk" text;
ALTER TABLE "events" ADD COLUMN "lost_and_found_desk" text;
ALTER TABLE "organizer_reviews" ADD COLUMN "title" text;
ALTER TABLE "organizer_reviews" ADD COLUMN "review_text" text;
ALTER TABLE "organizer_reviews" ADD COLUMN "visit_event_id" uuid;
ALTER TABLE "organizers" ADD COLUMN "display_name" text;
ALTER TABLE "organizers" ADD COLUMN "username" text;
ALTER TABLE "organizers" ADD COLUMN "logo" text;
ALTER TABLE "organizers" ADD COLUMN "cover_image" text;
ALTER TABLE "organizers" ADD COLUMN "bio" text;
ALTER TABLE "organizers" ADD COLUMN "website" text;
ALTER TABLE "organizers" ADD COLUMN "instagram" text;
ALTER TABLE "organizers" ADD COLUMN "facebook" text;
ALTER TABLE "organizers" ADD COLUMN "twitter_x" text;
ALTER TABLE "organizers" ADD COLUMN "youtube" text;
ALTER TABLE "organizers" ADD COLUMN "verification_status" text DEFAULT 'pending' NOT NULL;
ALTER TABLE "organizers" ADD COLUMN "support_email" text;
ALTER TABLE "organizers" ADD COLUMN "support_phone" text;
ALTER TABLE "organizers" ADD COLUMN "emergency_helpline_number" text;
ALTER TABLE "organizers" ADD COLUMN "emergency_whatsapp_number" text;
ALTER TABLE "organizers" ADD COLUMN "city" text;
ALTER TABLE "organizers" ADD COLUMN "state" text;
ALTER TABLE "organizers" ADD COLUMN "country" text;
ALTER TABLE "organizers" ADD COLUMN "version" integer DEFAULT 0 NOT NULL;
ALTER TABLE "organizer_likes" ADD CONSTRAINT "organizer_likes_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizer_likes" ADD CONSTRAINT "organizer_likes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizer_likes" ADD CONSTRAINT "organizer_likes_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizer_safety_profiles" ADD CONSTRAINT "organizer_safety_profiles_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizer_safety_profiles" ADD CONSTRAINT "organizer_safety_profiles_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizer_verifications" ADD CONSTRAINT "organizer_verifications_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizer_verifications" ADD CONSTRAINT "organizer_verifications_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "organizer_verifications" ADD CONSTRAINT "organizer_verifications_reviewer_user_id_users_id_fk" FOREIGN KEY ("reviewer_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "sos_alerts" ADD CONSTRAINT "sos_alerts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "sos_alerts" ADD CONSTRAINT "sos_alerts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "sos_alerts" ADD CONSTRAINT "sos_alerts_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "sos_alerts" ADD CONSTRAINT "sos_alerts_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "organizer_likes_tenant_id_idx" ON "organizer_likes" USING btree ("tenant_id");
CREATE INDEX "organizer_likes_user_id_idx" ON "organizer_likes" USING btree ("user_id");
CREATE INDEX "organizer_likes_organizer_id_idx" ON "organizer_likes" USING btree ("organizer_id");
CREATE UNIQUE INDEX "organizer_likes_tenant_user_org_unique" ON "organizer_likes" USING btree ("tenant_id","user_id","organizer_id");
CREATE INDEX "organizer_safety_profiles_tenant_id_idx" ON "organizer_safety_profiles" USING btree ("tenant_id");
CREATE INDEX "organizer_safety_profiles_organizer_id_idx" ON "organizer_safety_profiles" USING btree ("organizer_id");
CREATE INDEX "organizer_verifications_tenant_id_idx" ON "organizer_verifications" USING btree ("tenant_id");
CREATE INDEX "organizer_verifications_organizer_id_idx" ON "organizer_verifications" USING btree ("organizer_id");
CREATE INDEX "sos_alerts_tenant_id_idx" ON "sos_alerts" USING btree ("tenant_id");
CREATE INDEX "sos_alerts_event_id_idx" ON "sos_alerts" USING btree ("event_id");
CREATE INDEX "sos_alerts_organizer_id_idx" ON "sos_alerts" USING btree ("organizer_id");
ALTER TABLE "organizer_reviews" ADD CONSTRAINT "organizer_reviews_visit_event_id_events_id_fk" FOREIGN KEY ("visit_event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0027_tan_captain_stacy', 1781075950226
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0027_tan_captain_stacy');

-- ============================================================
-- Migration: 0028_fixed_cassandra_nova
-- ============================================================
CREATE TYPE "public"."moderation_status" AS ENUM('pending', 'approved', 'rejected');
CREATE TYPE "public"."processing_status" AS ENUM('uploading', 'processing', 'ready', 'failed', 'deleted');
CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"uploader_user_id" uuid,
	"storage_provider" text NOT NULL,
	"bucket" text NOT NULL,
	"storage_key" text NOT NULL,
	"original_file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"file_size" integer NOT NULL,
	"width" integer,
	"height" integer,
	"checksum" text,
	"blur_hash" text,
	"dominant_color" text,
	"moderation_status" "moderation_status" DEFAULT 'pending' NOT NULL,
	"processing_status" "processing_status" DEFAULT 'uploading' NOT NULL,
	"metadata" jsonb,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "media_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"media_asset_id" uuid NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"role" text NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploader_user_id_users_id_fk" FOREIGN KEY ("uploader_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "media_links" ADD CONSTRAINT "media_links_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "media_links" ADD CONSTRAINT "media_links_media_asset_id_media_assets_id_fk" FOREIGN KEY ("media_asset_id") REFERENCES "public"."media_assets"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "media_assets_tenant_id_idx" ON "media_assets" USING btree ("tenant_id");
CREATE INDEX "media_assets_uploader_user_id_idx" ON "media_assets" USING btree ("uploader_user_id");
CREATE INDEX "media_assets_deleted_at_idx" ON "media_assets" USING btree ("deleted_at");
CREATE INDEX "media_assets_checksum_idx" ON "media_assets" USING btree ("checksum");
CREATE INDEX "media_links_tenant_id_idx" ON "media_links" USING btree ("tenant_id");
CREATE INDEX "media_links_media_asset_id_idx" ON "media_links" USING btree ("media_asset_id");
CREATE INDEX "media_links_entity_idx" ON "media_links" USING btree ("entity_type","entity_id");
CREATE INDEX "media_links_role_idx" ON "media_links" USING btree ("role");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0028_fixed_cassandra_nova', 1781081587340
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0028_fixed_cassandra_nova');

-- ============================================================
-- Migration: 0029_milky_songbird
-- ============================================================
CREATE TYPE "public"."virus_scan_status" AS ENUM('pending', 'clean', 'infected');
ALTER TYPE "public"."moderation_status" ADD VALUE 'flagged';
ALTER TYPE "public"."moderation_status" ADD VALUE 'under_review';
CREATE TABLE "tenant_storage_quotas" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"max_storage_bytes" bigint DEFAULT 10737418240 NOT NULL,
	"current_storage_bytes" bigint DEFAULT 0 NOT NULL,
	"image_count" integer DEFAULT 0 NOT NULL,
	"video_count" integer DEFAULT 0 NOT NULL,
	"document_count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "user_storage_quotas" (
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"max_storage_bytes" bigint DEFAULT 1073741824 NOT NULL,
	"current_storage_bytes" bigint DEFAULT 0 NOT NULL,
	"image_count" integer DEFAULT 0 NOT NULL,
	"video_count" integer DEFAULT 0 NOT NULL,
	"document_count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_storage_quotas_tenant_id_user_id_pk" PRIMARY KEY("tenant_id","user_id")
);

ALTER TABLE "stories" ADD COLUMN "viewer_count" integer DEFAULT 0 NOT NULL;
ALTER TABLE "stories" ADD COLUMN "cover_metadata" jsonb;
ALTER TABLE "media_assets" ADD COLUMN "moderated_by" uuid;
ALTER TABLE "media_assets" ADD COLUMN "moderated_at" timestamp with time zone;
ALTER TABLE "media_assets" ADD COLUMN "moderation_reason" text;
ALTER TABLE "media_assets" ADD COLUMN "moderation_history" jsonb DEFAULT '[]'::jsonb;
ALTER TABLE "media_assets" ADD COLUMN "scan_status" "virus_scan_status" DEFAULT 'pending' NOT NULL;
ALTER TABLE "media_assets" ADD COLUMN "scan_completed_at" timestamp with time zone;
ALTER TABLE "media_assets" ADD COLUMN "original_uploader_id" uuid;
ALTER TABLE "media_assets" ADD COLUMN "current_owner_id" uuid;
ALTER TABLE "tenant_storage_quotas" ADD CONSTRAINT "tenant_storage_quotas_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_storage_quotas" ADD CONSTRAINT "user_storage_quotas_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_storage_quotas" ADD CONSTRAINT "user_storage_quotas_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_moderated_by_users_id_fk" FOREIGN KEY ("moderated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_original_uploader_id_users_id_fk" FOREIGN KEY ("original_uploader_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_current_owner_id_users_id_fk" FOREIGN KEY ("current_owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0029_milky_songbird', 1781084722591
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0029_milky_songbird');

-- ============================================================
-- Migration: 0030_chunky_silver_sable
-- ============================================================
CREATE TYPE "public"."payment_order_status" AS ENUM('pending', 'authorized', 'captured', 'failed', 'cancelled', 'refunded');
CREATE TABLE "payment_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"booking_order_id" uuid NOT NULL,
	"razorpay_order_id" text NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"currency" text NOT NULL,
	"status" "payment_order_status" DEFAULT 'pending' NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "payment_refunds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"payment_transaction_id" uuid NOT NULL,
	"razorpay_refund_id" text NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"status" text NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "payment_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"payment_order_id" uuid NOT NULL,
	"razorpay_payment_id" text NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"currency" text NOT NULL,
	"status" text NOT NULL,
	"gateway_response" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_booking_order_id_booking_orders_id_fk" FOREIGN KEY ("booking_order_id") REFERENCES "public"."booking_orders"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "payment_refunds" ADD CONSTRAINT "payment_refunds_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "payment_refunds" ADD CONSTRAINT "payment_refunds_payment_transaction_id_payment_transactions_id_fk" FOREIGN KEY ("payment_transaction_id") REFERENCES "public"."payment_transactions"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_payment_order_id_payment_orders_id_fk" FOREIGN KEY ("payment_order_id") REFERENCES "public"."payment_orders"("id") ON DELETE restrict ON UPDATE no action;
CREATE INDEX "payment_orders_tenant_id_idx" ON "payment_orders" USING btree ("tenant_id");
CREATE INDEX "payment_orders_booking_order_id_idx" ON "payment_orders" USING btree ("booking_order_id");
CREATE INDEX "payment_orders_razorpay_order_id_idx" ON "payment_orders" USING btree ("razorpay_order_id");
CREATE INDEX "payment_orders_status_idx" ON "payment_orders" USING btree ("status");
CREATE INDEX "payment_orders_created_at_idx" ON "payment_orders" USING btree ("created_at");
CREATE INDEX "payment_refunds_tenant_id_idx" ON "payment_refunds" USING btree ("tenant_id");
CREATE INDEX "payment_refunds_payment_transaction_id_idx" ON "payment_refunds" USING btree ("payment_transaction_id");
CREATE INDEX "payment_refunds_razorpay_refund_id_idx" ON "payment_refunds" USING btree ("razorpay_refund_id");
CREATE INDEX "payment_refunds_created_at_idx" ON "payment_refunds" USING btree ("created_at");
CREATE INDEX "payment_transactions_tenant_id_idx" ON "payment_transactions" USING btree ("tenant_id");
CREATE INDEX "payment_transactions_payment_order_id_idx" ON "payment_transactions" USING btree ("payment_order_id");
CREATE INDEX "payment_transactions_razorpay_payment_id_idx" ON "payment_transactions" USING btree ("razorpay_payment_id");
CREATE INDEX "payment_transactions_created_at_idx" ON "payment_transactions" USING btree ("created_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0030_chunky_silver_sable', 1781605844732
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0030_chunky_silver_sable');

-- ============================================================
-- Migration: 0031_whole_the_leader
-- ============================================================
ALTER TYPE "public"."payment_order_status" ADD VALUE 'created' BEFORE 'pending';
ALTER TYPE "public"."payment_order_status" ADD VALUE 'partially_refunded' BEFORE 'refunded';
CREATE TABLE "payment_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid,
	"tenant_id" uuid NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"action" text NOT NULL,
	"before_state" jsonb,
	"after_state" jsonb,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "payment_risk_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid,
	"score" integer NOT NULL,
	"reason" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "payment_webhook_events" (
	"razorpay_event_id" text PRIMARY KEY NOT NULL,
	"event_type" text NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	"status" text NOT NULL
);

CREATE TABLE "reconciliation_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"payment_transaction_id" uuid,
	"razorpay_payment_id" text,
	"status" text DEFAULT 'open' NOT NULL,
	"discrepancy_type" text NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "payment_audit_logs" ADD CONSTRAINT "payment_audit_logs_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "payment_audit_logs" ADD CONSTRAINT "payment_audit_logs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "payment_risk_events" ADD CONSTRAINT "payment_risk_events_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "payment_risk_events" ADD CONSTRAINT "payment_risk_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "reconciliation_reports" ADD CONSTRAINT "reconciliation_reports_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "reconciliation_reports" ADD CONSTRAINT "reconciliation_reports_payment_transaction_id_payment_transactions_id_fk" FOREIGN KEY ("payment_transaction_id") REFERENCES "public"."payment_transactions"("id") ON DELETE set null ON UPDATE no action;
CREATE INDEX "payment_audit_logs_tenant_id_idx" ON "payment_audit_logs" USING btree ("tenant_id");
CREATE INDEX "payment_audit_logs_actor_id_idx" ON "payment_audit_logs" USING btree ("actor_id");
CREATE INDEX "payment_audit_logs_entity_idx" ON "payment_audit_logs" USING btree ("entity_type","entity_id");
CREATE INDEX "payment_audit_logs_action_idx" ON "payment_audit_logs" USING btree ("action");
CREATE INDEX "payment_audit_logs_created_at_idx" ON "payment_audit_logs" USING btree ("created_at");
CREATE INDEX "payment_risk_events_tenant_id_idx" ON "payment_risk_events" USING btree ("tenant_id");
CREATE INDEX "payment_risk_events_user_id_idx" ON "payment_risk_events" USING btree ("user_id");
CREATE INDEX "payment_risk_events_created_at_idx" ON "payment_risk_events" USING btree ("created_at");
CREATE INDEX "payment_webhook_events_event_type_idx" ON "payment_webhook_events" USING btree ("event_type");
CREATE INDEX "payment_webhook_events_status_idx" ON "payment_webhook_events" USING btree ("status");
CREATE INDEX "payment_webhook_events_received_at_idx" ON "payment_webhook_events" USING btree ("received_at");
CREATE INDEX "reconciliation_reports_tenant_id_idx" ON "reconciliation_reports" USING btree ("tenant_id");
CREATE INDEX "reconciliation_reports_transaction_id_idx" ON "reconciliation_reports" USING btree ("payment_transaction_id");
CREATE INDEX "reconciliation_reports_razorpay_payment_idx" ON "reconciliation_reports" USING btree ("razorpay_payment_id");
CREATE INDEX "reconciliation_reports_discrepancy_type_idx" ON "reconciliation_reports" USING btree ("discrepancy_type");
CREATE INDEX "reconciliation_reports_created_at_idx" ON "reconciliation_reports" USING btree ("created_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0031_whole_the_leader', 1781607424874
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0031_whole_the_leader');

-- ============================================================
-- Migration: 0032_overconfident_ego
-- ============================================================
CREATE TYPE "public"."ledger_account_type" AS ENUM('PLATFORM_ESCROW', 'PLATFORM_REVENUE', 'ORGANIZER_BALANCE', 'CUSTOMER_REFUNDS', 'TAX_PAYABLE', 'PAYMENT_GATEWAY_CLEARING');
CREATE TYPE "public"."ledger_entry_direction" AS ENUM('debit', 'credit');
CREATE TYPE "public"."withdrawal_status" AS ENUM('pending', 'approved', 'processing', 'completed', 'failed', 'rejected');
CREATE TABLE "ledger_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"type" "ledger_account_type" NOT NULL,
	"name" text NOT NULL,
	"currency" text DEFAULT 'INR' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "ledger_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"ledger_transaction_id" uuid NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"direction" "ledger_entry_direction" NOT NULL,
	"reference_type" text NOT NULL,
	"reference_id" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "ledger_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"transaction_type" text NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"currency" text DEFAULT 'INR' NOT NULL,
	"reference_type" text NOT NULL,
	"reference_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "organizer_wallet_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"organizer_id" uuid NOT NULL,
	"wallet_id" uuid NOT NULL,
	"type" text NOT NULL,
	"status" text NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"currency" text DEFAULT 'INR' NOT NULL,
	"reference_type" text NOT NULL,
	"reference_id" text NOT NULL,
	"description" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "organizer_wallets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"organizer_id" uuid NOT NULL,
	"available_balance" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"pending_balance" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"withdrawn_balance" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "settlement_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"status" text NOT NULL,
	"discrepancies" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "withdrawal_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"organizer_id" uuid NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"status" "withdrawal_status" DEFAULT 'pending' NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	"processed_by" uuid
);

ALTER TABLE "ledger_accounts" ADD CONSTRAINT "ledger_accounts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_account_id_ledger_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."ledger_accounts"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_ledger_transaction_id_ledger_transactions_id_fk" FOREIGN KEY ("ledger_transaction_id") REFERENCES "public"."ledger_transactions"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "ledger_transactions" ADD CONSTRAINT "ledger_transactions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "organizer_wallet_transactions" ADD CONSTRAINT "organizer_wallet_transactions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "organizer_wallet_transactions" ADD CONSTRAINT "organizer_wallet_transactions_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "organizer_wallet_transactions" ADD CONSTRAINT "organizer_wallet_transactions_wallet_id_organizer_wallets_id_fk" FOREIGN KEY ("wallet_id") REFERENCES "public"."organizer_wallets"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "organizer_wallets" ADD CONSTRAINT "organizer_wallets_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "organizer_wallets" ADD CONSTRAINT "organizer_wallets_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "settlement_runs" ADD CONSTRAINT "settlement_runs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "withdrawal_requests" ADD CONSTRAINT "withdrawal_requests_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "withdrawal_requests" ADD CONSTRAINT "withdrawal_requests_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "withdrawal_requests" ADD CONSTRAINT "withdrawal_requests_processed_by_users_id_fk" FOREIGN KEY ("processed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
CREATE INDEX "ledger_accounts_tenant_id_idx" ON "ledger_accounts" USING btree ("tenant_id");
CREATE INDEX "ledger_accounts_type_idx" ON "ledger_accounts" USING btree ("type");
CREATE INDEX "ledger_accounts_status_idx" ON "ledger_accounts" USING btree ("status");
CREATE INDEX "ledger_entries_tenant_id_idx" ON "ledger_entries" USING btree ("tenant_id");
CREATE INDEX "ledger_entries_account_id_idx" ON "ledger_entries" USING btree ("account_id");
CREATE INDEX "ledger_entries_ledger_transaction_id_idx" ON "ledger_entries" USING btree ("ledger_transaction_id");
CREATE INDEX "ledger_entries_reference_idx" ON "ledger_entries" USING btree ("reference_type","reference_id");
CREATE INDEX "ledger_entries_created_at_idx" ON "ledger_entries" USING btree ("created_at");
CREATE INDEX "ledger_transactions_tenant_id_idx" ON "ledger_transactions" USING btree ("tenant_id");
CREATE INDEX "ledger_transactions_reference_idx" ON "ledger_transactions" USING btree ("reference_type","reference_id");
CREATE INDEX "ledger_transactions_created_at_idx" ON "ledger_transactions" USING btree ("created_at");
CREATE INDEX "organizer_wallet_transactions_tenant_id_idx" ON "organizer_wallet_transactions" USING btree ("tenant_id");
CREATE INDEX "organizer_wallet_transactions_organizer_id_idx" ON "organizer_wallet_transactions" USING btree ("organizer_id");
CREATE INDEX "organizer_wallet_transactions_wallet_id_idx" ON "organizer_wallet_transactions" USING btree ("wallet_id");
CREATE INDEX "organizer_wallet_transactions_reference_idx" ON "organizer_wallet_transactions" USING btree ("reference_type","reference_id");
CREATE INDEX "organizer_wallet_transactions_created_at_idx" ON "organizer_wallet_transactions" USING btree ("created_at");
CREATE INDEX "organizer_wallets_tenant_id_idx" ON "organizer_wallets" USING btree ("tenant_id");
CREATE INDEX "organizer_wallets_organizer_id_idx" ON "organizer_wallets" USING btree ("organizer_id");
CREATE INDEX "settlement_runs_tenant_id_idx" ON "settlement_runs" USING btree ("tenant_id");
CREATE INDEX "settlement_runs_created_at_idx" ON "settlement_runs" USING btree ("created_at");
CREATE INDEX "withdrawal_requests_tenant_id_idx" ON "withdrawal_requests" USING btree ("tenant_id");
CREATE INDEX "withdrawal_requests_organizer_id_idx" ON "withdrawal_requests" USING btree ("organizer_id");
CREATE INDEX "withdrawal_requests_status_idx" ON "withdrawal_requests" USING btree ("status");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0032_overconfident_ego', 1781631185903
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0032_overconfident_ego');

-- ============================================================
-- Migration: 0033_closed_rattler
-- ============================================================
CREATE TABLE "email_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid,
	"recipient_email" text NOT NULL,
	"subject" text NOT NULL,
	"html_content" text NOT NULL,
	"text_content" text,
	"category" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"provider_message_id" text,
	"retry_count" integer DEFAULT 0 NOT NULL,
	"max_retries" integer DEFAULT 5 NOT NULL,
	"last_error" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "email_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid,
	"email" text NOT NULL,
	"marketing" boolean DEFAULT true NOT NULL,
	"campaign" boolean DEFAULT true NOT NULL,
	"notification" boolean DEFAULT true NOT NULL,
	"unsubscribe_token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "email_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"user_id" uuid,
	"action" text NOT NULL,
	"email" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "email_bounces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"email" text NOT NULL,
	"bounce_type" text NOT NULL,
	"bounce_sub_type" text,
	"description" text,
	"provider_message_id" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "email_complaints" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"email" text NOT NULL,
	"complaint_type" text,
	"user_agent" text,
	"provider_message_id" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "email_campaigns" ADD COLUMN "started_at" timestamp with time zone;
ALTER TABLE "email_campaigns" ADD COLUMN "completed_at" timestamp with time zone;
ALTER TABLE "email_campaigns" ADD COLUMN "cancelled_at" timestamp with time zone;
ALTER TABLE "email_suppressions" ADD COLUMN "scope" text DEFAULT 'individual' NOT NULL;
ALTER TABLE "email_deliveries" ADD CONSTRAINT "email_deliveries_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "email_deliveries" ADD CONSTRAINT "email_deliveries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "email_preferences" ADD CONSTRAINT "email_preferences_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "email_preferences" ADD CONSTRAINT "email_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "email_audit_logs" ADD CONSTRAINT "email_audit_logs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "email_audit_logs" ADD CONSTRAINT "email_audit_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "email_bounces" ADD CONSTRAINT "email_bounces_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "email_complaints" ADD CONSTRAINT "email_complaints_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
CREATE INDEX "email_deliveries_tenant_id_idx" ON "email_deliveries" USING btree ("tenant_id");
CREATE INDEX "email_deliveries_user_id_idx" ON "email_deliveries" USING btree ("user_id");
CREATE INDEX "email_deliveries_recipient_email_idx" ON "email_deliveries" USING btree ("recipient_email");
CREATE INDEX "email_deliveries_created_at_idx" ON "email_deliveries" USING btree ("created_at");
CREATE INDEX "email_deliveries_provider_message_id_idx" ON "email_deliveries" USING btree ("provider_message_id");
CREATE INDEX "email_deliveries_status_idx" ON "email_deliveries" USING btree ("status");
CREATE INDEX "email_preferences_tenant_id_idx" ON "email_preferences" USING btree ("tenant_id");
CREATE INDEX "email_preferences_user_id_idx" ON "email_preferences" USING btree ("user_id");
CREATE INDEX "email_preferences_email_idx" ON "email_preferences" USING btree ("email");
CREATE UNIQUE INDEX "email_preferences_unsubscribe_token_idx" ON "email_preferences" USING btree ("unsubscribe_token");
CREATE UNIQUE INDEX "email_preferences_tenant_email_unique" ON "email_preferences" USING btree ("tenant_id","email");
CREATE INDEX "email_preferences_created_at_idx" ON "email_preferences" USING btree ("created_at");
CREATE INDEX "email_audit_logs_tenant_id_idx" ON "email_audit_logs" USING btree ("tenant_id");
CREATE INDEX "email_audit_logs_user_id_idx" ON "email_audit_logs" USING btree ("user_id");
CREATE INDEX "email_audit_logs_email_idx" ON "email_audit_logs" USING btree ("email");
CREATE INDEX "email_audit_logs_created_at_idx" ON "email_audit_logs" USING btree ("created_at");
CREATE INDEX "email_bounces_tenant_id_idx" ON "email_bounces" USING btree ("tenant_id");
CREATE INDEX "email_bounces_email_idx" ON "email_bounces" USING btree ("email");
CREATE INDEX "email_bounces_created_at_idx" ON "email_bounces" USING btree ("created_at");
CREATE INDEX "email_complaints_tenant_id_idx" ON "email_complaints" USING btree ("tenant_id");
CREATE INDEX "email_complaints_email_idx" ON "email_complaints" USING btree ("email");
CREATE INDEX "email_complaints_created_at_idx" ON "email_complaints" USING btree ("created_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0033_closed_rattler', 1781683966750
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0033_closed_rattler');

-- ============================================================
-- Migration: 0034_smiling_marvex
-- ============================================================
CREATE TABLE "storage_objects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"owner_id" uuid,
	"module" text NOT NULL,
	"bucket" text NOT NULL,
	"object_key" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"file_size" integer NOT NULL,
	"checksum" text,
	"etag" text,
	"uploaded_by" uuid,
	"visibility" text DEFAULT 'private' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

ALTER TABLE "storage_objects" ADD CONSTRAINT "storage_objects_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "storage_objects" ADD CONSTRAINT "storage_objects_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
CREATE INDEX "storage_objects_tenant_id_idx" ON "storage_objects" USING btree ("tenant_id");
CREATE INDEX "storage_objects_owner_id_idx" ON "storage_objects" USING btree ("owner_id");
CREATE INDEX "storage_objects_module_idx" ON "storage_objects" USING btree ("module");
CREATE UNIQUE INDEX "storage_objects_object_key_unique_idx" ON "storage_objects" USING btree ("object_key");
CREATE INDEX "storage_objects_uploaded_by_idx" ON "storage_objects" USING btree ("uploaded_by");
CREATE INDEX "storage_objects_created_at_idx" ON "storage_objects" USING btree ("created_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0034_smiling_marvex', 1781689050524
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0034_smiling_marvex');

-- ============================================================
-- Migration: 0035_redundant_sharon_carter
-- ============================================================
DROP INDEX "storage_objects_object_key_unique_idx";
CREATE UNIQUE INDEX "storage_objects_object_key_version_unique_idx" ON "storage_objects" USING btree ("object_key","version");
CREATE INDEX "storage_objects_object_key_idx" ON "storage_objects" USING btree ("object_key");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0035_redundant_sharon_carter', 1781689466920
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0035_redundant_sharon_carter');

-- ============================================================
-- Migration: 0036_outgoing_mentor
-- ============================================================
CREATE TABLE "storage_variants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"storage_object_id" uuid NOT NULL,
	"variant" text NOT NULL,
	"width" integer,
	"height" integer,
	"mime_type" text NOT NULL,
	"file_size" integer NOT NULL,
	"object_key" text NOT NULL,
	"checksum" text,
	"etag" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "storage_integrity_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"anomalies_found" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"repaired_records" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"unrecoverable_assets" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"execution_duration_ms" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "storage_objects" ADD COLUMN "active_version" boolean DEFAULT true NOT NULL;
ALTER TABLE "storage_objects" ADD COLUMN "processing_status" text DEFAULT 'pending' NOT NULL;
ALTER TABLE "storage_objects" ADD COLUMN "variant_count" integer DEFAULT 0 NOT NULL;
ALTER TABLE "storage_objects" ADD COLUMN "scan_status" text;
ALTER TABLE "storage_objects" ADD COLUMN "scan_provider" text;
ALTER TABLE "storage_objects" ADD COLUMN "scan_completed_at" timestamp with time zone;
ALTER TABLE "storage_objects" ADD COLUMN "scan_result" text;
ALTER TABLE "storage_objects" ADD COLUMN "lifecycle_state" text DEFAULT 'active' NOT NULL;
ALTER TABLE "storage_objects" ADD COLUMN "original_id" uuid;
ALTER TABLE "storage_variants" ADD CONSTRAINT "storage_variants_storage_object_id_storage_objects_id_fk" FOREIGN KEY ("storage_object_id") REFERENCES "public"."storage_objects"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "storage_variants_storage_object_id_idx" ON "storage_variants" USING btree ("storage_object_id");
CREATE INDEX "storage_variants_object_key_idx" ON "storage_variants" USING btree ("object_key");
ALTER TABLE "storage_objects" ADD CONSTRAINT "storage_objects_original_id_storage_objects_id_fk" FOREIGN KEY ("original_id") REFERENCES "public"."storage_objects"("id") ON DELETE set null ON UPDATE no action;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0036_outgoing_mentor', 1781690457508
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0036_outgoing_mentor');

-- ============================================================
-- Migration: 0037_huge_daimon_hellstrom
-- ============================================================
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'PLATFORM_CASH';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'CUSTOMER_CASH';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'CUSTOMER_LIABILITY';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'ESCROW';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'ORGANIZER_PENDING';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'ORGANIZER_AVAILABLE';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'ORGANIZER_PAYABLE';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'PLATFORM_FEE_REVENUE';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'GATEWAY_FEE_EXPENSE';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'REFUND_LIABILITY';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'CHARGEBACK_RESERVE';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'RESERVE';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'SETTLEMENT_CLEARING';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'WITHDRAWAL_CLEARING';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'SYSTEM_ADJUSTMENT';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'FRAUD_RESERVE';
ALTER TYPE "public"."ledger_account_type" ADD VALUE 'SUSPENSE_ACCOUNT';
CREATE TABLE "ledger_account_balances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"balance" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"debit_balance" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"credit_balance" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "ledger_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"ip_address" text,
	"request_id" text,
	"source" text,
	"reference" text,
	"before_state" jsonb,
	"after_state" jsonb,
	"transaction_hash" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "ledger_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "ledger_idempotency_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"idempotency_key" text NOT NULL,
	"payment_id" text,
	"razorpay_payment_id" text,
	"booking_id" text,
	"order_id" text,
	"withdrawal_id" text,
	"refund_id" text,
	"response_payload" jsonb,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "ledger_locks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"lock_key" text NOT NULL,
	"locked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);

CREATE TABLE "ledger_reconciliation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"run_type" text NOT NULL,
	"status" text NOT NULL,
	"summary" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"discrepancies" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "ledger_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"last_transaction_id" uuid NOT NULL,
	"balance" numeric(14, 2) NOT NULL,
	"debit_balance" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"credit_balance" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "ledger_accounts" ADD COLUMN "precision" integer DEFAULT 2 NOT NULL;
ALTER TABLE "ledger_accounts" ADD COLUMN "minor_unit" integer DEFAULT 100 NOT NULL;
ALTER TABLE "ledger_transactions" ADD COLUMN "previous_hash" text;
ALTER TABLE "ledger_transactions" ADD COLUMN "current_hash" text;
ALTER TABLE "ledger_account_balances" ADD CONSTRAINT "ledger_account_balances_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ledger_account_balances" ADD CONSTRAINT "ledger_account_balances_account_id_ledger_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."ledger_accounts"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ledger_audit_logs" ADD CONSTRAINT "ledger_audit_logs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ledger_audit_logs" ADD CONSTRAINT "ledger_audit_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ledger_events" ADD CONSTRAINT "ledger_events_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ledger_idempotency_keys" ADD CONSTRAINT "ledger_idempotency_keys_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ledger_locks" ADD CONSTRAINT "ledger_locks_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ledger_reconciliation" ADD CONSTRAINT "ledger_reconciliation_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ledger_snapshots" ADD CONSTRAINT "ledger_snapshots_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ledger_snapshots" ADD CONSTRAINT "ledger_snapshots_account_id_ledger_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."ledger_accounts"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ledger_snapshots" ADD CONSTRAINT "ledger_snapshots_last_transaction_id_ledger_transactions_id_fk" FOREIGN KEY ("last_transaction_id") REFERENCES "public"."ledger_transactions"("id") ON DELETE restrict ON UPDATE no action;
CREATE INDEX "ledger_account_balances_tenant_id_idx" ON "ledger_account_balances" USING btree ("tenant_id");
CREATE INDEX "ledger_account_balances_account_id_idx" ON "ledger_account_balances" USING btree ("account_id");
CREATE INDEX "ledger_account_balances_updated_at_idx" ON "ledger_account_balances" USING btree ("updated_at");
CREATE INDEX "ledger_audit_logs_tenant_id_idx" ON "ledger_audit_logs" USING btree ("tenant_id");
CREATE INDEX "ledger_audit_logs_user_id_idx" ON "ledger_audit_logs" USING btree ("user_id");
CREATE INDEX "ledger_audit_logs_entity_idx" ON "ledger_audit_logs" USING btree ("entity_type","entity_id");
CREATE INDEX "ledger_audit_logs_created_at_idx" ON "ledger_audit_logs" USING btree ("created_at");
CREATE INDEX "ledger_events_tenant_id_idx" ON "ledger_events" USING btree ("tenant_id");
CREATE INDEX "ledger_events_status_idx" ON "ledger_events" USING btree ("status");
CREATE INDEX "ledger_events_created_at_idx" ON "ledger_events" USING btree ("created_at");
CREATE INDEX "ledger_idempotency_keys_tenant_id_idx" ON "ledger_idempotency_keys" USING btree ("tenant_id");
CREATE INDEX "ledger_idempotency_keys_idempotency_key_idx" ON "ledger_idempotency_keys" USING btree ("idempotency_key");
CREATE INDEX "ledger_idempotency_keys_payment_idx" ON "ledger_idempotency_keys" USING btree ("payment_id");
CREATE INDEX "ledger_idempotency_keys_razorpay_payment_idx" ON "ledger_idempotency_keys" USING btree ("razorpay_payment_id");
CREATE INDEX "ledger_idempotency_keys_booking_idx" ON "ledger_idempotency_keys" USING btree ("booking_id");
CREATE INDEX "ledger_idempotency_keys_order_idx" ON "ledger_idempotency_keys" USING btree ("order_id");
CREATE INDEX "ledger_idempotency_keys_withdrawal_idx" ON "ledger_idempotency_keys" USING btree ("withdrawal_id");
CREATE INDEX "ledger_idempotency_keys_refund_idx" ON "ledger_idempotency_keys" USING btree ("refund_id");
CREATE INDEX "ledger_locks_tenant_id_idx" ON "ledger_locks" USING btree ("tenant_id");
CREATE INDEX "ledger_locks_lock_key_idx" ON "ledger_locks" USING btree ("lock_key");
CREATE INDEX "ledger_reconciliation_tenant_id_idx" ON "ledger_reconciliation" USING btree ("tenant_id");
CREATE INDEX "ledger_reconciliation_created_at_idx" ON "ledger_reconciliation" USING btree ("created_at");
CREATE INDEX "ledger_snapshots_tenant_id_idx" ON "ledger_snapshots" USING btree ("tenant_id");
CREATE INDEX "ledger_snapshots_account_id_idx" ON "ledger_snapshots" USING btree ("account_id");
CREATE INDEX "ledger_snapshots_created_at_idx" ON "ledger_snapshots" USING btree ("created_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0037_huge_daimon_hellstrom', 1781851444861
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0037_huge_daimon_hellstrom');

-- ============================================================
-- Migration: 0038_financial_duplicate_safeguards
-- ============================================================
CREATE UNIQUE INDEX IF NOT EXISTS "ledger_accounts_tenant_type_name_unique"
  ON "ledger_accounts" USING btree ("tenant_id", "type", "name");

CREATE UNIQUE INDEX IF NOT EXISTS "ledger_account_balances_tenant_account_unique"
  ON "ledger_account_balances" USING btree ("tenant_id", "account_id");

CREATE UNIQUE INDEX IF NOT EXISTS "ledger_locks_tenant_lock_key_unique"
  ON "ledger_locks" USING btree ("tenant_id", "lock_key");

CREATE UNIQUE INDEX IF NOT EXISTS "ledger_idempotency_keys_tenant_key_unique"
  ON "ledger_idempotency_keys" USING btree ("tenant_id", "idempotency_key");

CREATE UNIQUE INDEX IF NOT EXISTS "payment_orders_tenant_booking_unique"
  ON "payment_orders" USING btree ("tenant_id", "booking_order_id");

CREATE UNIQUE INDEX IF NOT EXISTS "payment_orders_tenant_razorpay_order_unique"
  ON "payment_orders" USING btree ("tenant_id", "razorpay_order_id");

CREATE UNIQUE INDEX IF NOT EXISTS "payment_transactions_tenant_razorpay_payment_unique"
  ON "payment_transactions" USING btree ("tenant_id", "razorpay_payment_id");

CREATE UNIQUE INDEX IF NOT EXISTS "payment_refunds_tenant_razorpay_refund_unique"
  ON "payment_refunds" USING btree ("tenant_id", "razorpay_refund_id");

ALTER TYPE "payment_order_status" ADD VALUE IF NOT EXISTS 'partially_captured';

ALTER TYPE "payment_order_status" ADD VALUE IF NOT EXISTS 'expired';

ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "captured_amount" numeric(14, 2) NOT NULL DEFAULT '0.00';

ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "receipt_status" text NOT NULL DEFAULT 'pending';

ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "invoice_status" text NOT NULL DEFAULT 'not_generated';

ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "retry_count" integer NOT NULL DEFAULT 0;

ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "provider_state" jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE "payment_refunds" ADD COLUMN IF NOT EXISTS "approval_status" text NOT NULL DEFAULT 'pending';

ALTER TABLE "payment_refunds" ADD COLUMN IF NOT EXISTS "rejection_reason" text;

ALTER TABLE "payment_refunds" ADD COLUMN IF NOT EXISTS "retry_count" integer NOT NULL DEFAULT 0;

ALTER TABLE "payment_refunds" ADD COLUMN IF NOT EXISTS "provider_state" jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS "payment_lifecycle_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
  "payment_order_id" uuid REFERENCES "payment_orders"("id") ON DELETE cascade,
  "payment_transaction_id" uuid REFERENCES "payment_transactions"("id") ON DELETE cascade,
  "payment_refund_id" uuid REFERENCES "payment_refunds"("id") ON DELETE cascade,
  "entity_type" text NOT NULL,
  "entity_id" text NOT NULL,
  "event_type" text NOT NULL,
  "from_status" text,
  "to_status" text,
  "actor_id" uuid REFERENCES "users"("id") ON DELETE set null,
  "request_id" text,
  "correlation_id" text,
  "provider_event_id" text,
  "idempotency_key" text,
  "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_tenant_id_idx" ON "payment_lifecycle_events" USING btree ("tenant_id");

CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_entity_idx" ON "payment_lifecycle_events" USING btree ("entity_type", "entity_id");

CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_payment_order_id_idx" ON "payment_lifecycle_events" USING btree ("payment_order_id");

CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_payment_refund_id_idx" ON "payment_lifecycle_events" USING btree ("payment_refund_id");

CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_event_type_idx" ON "payment_lifecycle_events" USING btree ("event_type");

CREATE UNIQUE INDEX IF NOT EXISTS "payment_lifecycle_events_tenant_idempotency_unique" ON "payment_lifecycle_events" USING btree ("tenant_id", "idempotency_key");

CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_created_at_idx" ON "payment_lifecycle_events" USING btree ("created_at");

CREATE TABLE IF NOT EXISTS "refund_reason_catalog" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
  "code" text NOT NULL,
  "label" text NOT NULL,
  "category" text NOT NULL DEFAULT 'customer_request',
  "is_active" integer NOT NULL DEFAULT 1,
  "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "refund_reason_catalog_tenant_code_unique" ON "refund_reason_catalog" USING btree ("tenant_id", "code");

CREATE INDEX IF NOT EXISTS "refund_reason_catalog_tenant_id_idx" ON "refund_reason_catalog" USING btree ("tenant_id");

CREATE TABLE IF NOT EXISTS "financial_operations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
  "operation_type" text NOT NULL,
  "status" text NOT NULL DEFAULT 'pending',
  "amount" numeric(14, 2) NOT NULL DEFAULT '0.00',
  "currency" text NOT NULL DEFAULT 'INR',
  "reference_type" text NOT NULL,
  "reference_id" text NOT NULL,
  "idempotency_key" text NOT NULL,
  "actor_id" uuid REFERENCES "users"("id") ON DELETE set null,
  "approved_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "ledger_transaction_id" uuid REFERENCES "ledger_transactions"("id") ON DELETE set null,
  "risk_score" integer,
  "request_id" text,
  "correlation_id" text,
  "trace_id" text,
  "ip_address" text,
  "device_info" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "financial_operations_tenant_id_idx" ON "financial_operations" USING btree ("tenant_id");

CREATE INDEX IF NOT EXISTS "financial_operations_operation_type_idx" ON "financial_operations" USING btree ("operation_type");

CREATE INDEX IF NOT EXISTS "financial_operations_status_idx" ON "financial_operations" USING btree ("status");

CREATE INDEX IF NOT EXISTS "financial_operations_reference_idx" ON "financial_operations" USING btree ("reference_type", "reference_id");

CREATE UNIQUE INDEX IF NOT EXISTS "financial_operations_tenant_idempotency_unique" ON "financial_operations" USING btree ("tenant_id", "idempotency_key");

CREATE INDEX IF NOT EXISTS "financial_operations_created_at_idx" ON "financial_operations" USING btree ("created_at");

CREATE TABLE IF NOT EXISTS "financial_operation_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
  "operation_id" uuid REFERENCES "financial_operations"("id") ON DELETE cascade,
  "event_type" text NOT NULL,
  "from_status" text,
  "to_status" text,
  "actor_id" uuid REFERENCES "users"("id") ON DELETE set null,
  "request_id" text,
  "correlation_id" text,
  "trace_id" text,
  "previous_hash" text,
  "current_hash" text,
  "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "financial_operation_events_tenant_id_idx" ON "financial_operation_events" USING btree ("tenant_id");

CREATE INDEX IF NOT EXISTS "financial_operation_events_operation_id_idx" ON "financial_operation_events" USING btree ("operation_id");

CREATE INDEX IF NOT EXISTS "financial_operation_events_event_type_idx" ON "financial_operation_events" USING btree ("event_type");

CREATE INDEX IF NOT EXISTS "financial_operation_events_created_at_idx" ON "financial_operation_events" USING btree ("created_at");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0038_financial_duplicate_safeguards', 1781854800000
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0038_financial_duplicate_safeguards');

-- ============================================================
-- Migration: 0039_naive_mandarin
-- ============================================================
CREATE TABLE IF NOT EXISTS "payment_disputes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
	"payment_transaction_id" uuid NOT NULL REFERENCES "payment_transactions"("id") ON DELETE restrict,
	"razorpay_dispute_id" text,
	"amount" numeric(14, 2) NOT NULL,
	"currency" text DEFAULT 'INR' NOT NULL,
	"status" text DEFAULT 'received' NOT NULL,
	"reason" text,
	"evidence_deadline" timestamp with time zone,
	"evidence_submission" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"gateway_response" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "payment_dispute_evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
	"dispute_id" uuid NOT NULL REFERENCES "payment_disputes"("id") ON DELETE cascade,
	"document_url" text NOT NULL,
	"document_type" text NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "promotions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
	"code" text NOT NULL,
	"type" text NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"currency" text DEFAULT 'INR' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "settlement_runs" ADD COLUMN IF NOT EXISTS "approved_by" uuid REFERENCES "users"("id") ON DELETE set null;
ALTER TABLE "settlement_runs" ADD COLUMN IF NOT EXISTS "approved_at" timestamp with time zone;
ALTER TABLE "settlement_runs" ADD COLUMN IF NOT EXISTS "processed_at" timestamp with time zone;
ALTER TABLE "settlement_runs" ADD COLUMN IF NOT EXISTS "retry_count" integer DEFAULT 0 NOT NULL;
ALTER TABLE "settlement_runs" ADD COLUMN IF NOT EXISTS "notes" text;
ALTER TABLE "withdrawal_requests" ADD COLUMN IF NOT EXISTS "gateway_payout_id" text;
ALTER TABLE "withdrawal_requests" ADD COLUMN IF NOT EXISTS "gateway_status" text;
ALTER TABLE "withdrawal_requests" ADD COLUMN IF NOT EXISTS "retry_count" integer DEFAULT 0 NOT NULL;
ALTER TABLE "withdrawal_requests" ADD COLUMN IF NOT EXISTS "error_message" text;
ALTER TABLE "withdrawal_requests" ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL;
ALTER TABLE "withdrawal_requests" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
CREATE INDEX IF NOT EXISTS "payment_disputes_tenant_id_idx" ON "payment_disputes" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "payment_disputes_transaction_id_idx" ON "payment_disputes" USING btree ("payment_transaction_id");
CREATE INDEX IF NOT EXISTS "payment_disputes_razorpay_dispute_id_idx" ON "payment_disputes" USING btree ("razorpay_dispute_id");
CREATE INDEX IF NOT EXISTS "payment_disputes_status_idx" ON "payment_disputes" USING btree ("status");
CREATE INDEX IF NOT EXISTS "payment_disputes_created_at_idx" ON "payment_disputes" USING btree ("created_at");
CREATE INDEX IF NOT EXISTS "payment_dispute_evidence_tenant_id_idx" ON "payment_dispute_evidence" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "payment_dispute_evidence_dispute_id_idx" ON "payment_dispute_evidence" USING btree ("dispute_id");
CREATE INDEX IF NOT EXISTS "promotions_tenant_id_idx" ON "promotions" USING btree ("tenant_id");
CREATE INDEX IF NOT EXISTS "promotions_code_idx" ON "promotions" USING btree ("code");
CREATE UNIQUE INDEX IF NOT EXISTS "promotions_tenant_code_unique" ON "promotions" USING btree ("tenant_id","code");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0039_naive_mandarin', 1781947488816
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0039_naive_mandarin');

-- ============================================================
-- Migration: 0040_eminent_chronomancer
-- ============================================================
ALTER TYPE "public"."inventory_event_type" ADD VALUE 'reservation_locked';
ALTER TYPE "public"."inventory_event_type" ADD VALUE 'reservation_extended';
ALTER TYPE "public"."inventory_event_type" ADD VALUE 'reservation_cancelled';
ALTER TYPE "public"."inventory_event_type" ADD VALUE 'reservation_recovered';
ALTER TYPE "public"."inventory_event_type" ADD VALUE 'payment_linked';
ALTER TYPE "public"."inventory_event_type" ADD VALUE 'inventory_released';
ALTER TYPE "public"."inventory_event_type" ADD VALUE 'refund_triggered';
ALTER TYPE "public"."inventory_event_type" ADD VALUE 'inventory_reconciled';
ALTER TYPE "public"."inventory_reservation_status" ADD VALUE 'created';
ALTER TYPE "public"."inventory_reservation_status" ADD VALUE 'locking_inventory';
ALTER TYPE "public"."inventory_reservation_status" ADD VALUE 'reserved';
ALTER TYPE "public"."inventory_reservation_status" ADD VALUE 'payment_pending';
ALTER TYPE "public"."inventory_reservation_status" ADD VALUE 'payment_started';
ALTER TYPE "public"."inventory_reservation_status" ADD VALUE 'payment_processing';
ALTER TYPE "public"."inventory_reservation_status" ADD VALUE 'payment_verified';
ALTER TYPE "public"."inventory_reservation_status" ADD VALUE 'converting';
ALTER TYPE "public"."inventory_reservation_status" ADD VALUE 'booked';
ALTER TYPE "public"."inventory_reservation_status" ADD VALUE 'failed';
ALTER TYPE "public"."inventory_reservation_status" ADD VALUE 'force_released';
ALTER TYPE "public"."inventory_reservation_status" ADD VALUE 'refund_pending';
ALTER TYPE "public"."inventory_reservation_status" ADD VALUE 'refunded';
ALTER TABLE "inventory_reservations" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;
ALTER TABLE "inventory_reservations" ADD COLUMN "extension_count" integer DEFAULT 0 NOT NULL;
ALTER TABLE "inventory_reservations" ADD COLUMN "max_extensions" integer DEFAULT 3 NOT NULL;
ALTER TABLE "ticket_types" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0040_eminent_chronomancer', 1782050465527
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0040_eminent_chronomancer');

-- ============================================================
-- Migration: 0041_consumer_profile_fields
-- ============================================================
ALTER TABLE "users" ADD COLUMN "city" text;
ALTER TABLE "users" ADD COLUMN "gender" text;
ALTER TABLE "users" ADD COLUMN "date_of_birth" text;
ALTER TABLE "users" ADD COLUMN "interests" jsonb;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0041_consumer_profile_fields', 1782244244844
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0041_consumer_profile_fields');

-- ============================================================
-- Migration: 0042_consumer_trusted_contacts
-- ============================================================
ALTER TABLE "users" ADD COLUMN "trusted_contacts" jsonb;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0042_consumer_trusted_contacts', 1782245834701
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0042_consumer_trusted_contacts');

-- ============================================================
-- Migration: 0043_vibes_matchmaking
-- ============================================================
CREATE TYPE "public"."vibe_attendance" AS ENUM('going', 'not_going');
CREATE TYPE "public"."vibe_match_status" AS ENUM('active', 'unmatched');
CREATE TYPE "public"."vibe_mode" AS ENUM('solo', 'partner', 'group');
CREATE TYPE "public"."vibe_room_type" AS ENUM('partner', 'group');
CREATE TYPE "public"."vibe_swipe_decision" AS ENUM('accept', 'reject');
CREATE TABLE "vibe_chat_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_type" "vibe_room_type" NOT NULL,
	"room_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"sender_user_id" uuid NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "vibe_group_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"left_at" timestamp with time zone
);

CREATE TABLE "vibe_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"name" text NOT NULL,
	"chat_activates_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "vibe_matches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"user_a_id" uuid NOT NULL,
	"user_b_id" uuid NOT NULL,
	"status" "vibe_match_status" DEFAULT 'active' NOT NULL,
	"chat_activates_at" timestamp with time zone NOT NULL,
	"matched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "vibe_participations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"mode" "vibe_mode" DEFAULT 'solo' NOT NULL,
	"attendance" "vibe_attendance",
	"group_id" uuid,
	"partner_changes_used" integer DEFAULT 0 NOT NULL,
	"group_changes_used" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "vibe_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"tags" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"onboarded_at" timestamp with time zone,
	"consented_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE "vibe_swipes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"swiper_user_id" uuid NOT NULL,
	"target_user_id" uuid NOT NULL,
	"decision" "vibe_swipe_decision" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "vibe_chat_messages" ADD CONSTRAINT "vibe_chat_messages_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_chat_messages" ADD CONSTRAINT "vibe_chat_messages_sender_user_id_users_id_fk" FOREIGN KEY ("sender_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_group_members" ADD CONSTRAINT "vibe_group_members_group_id_vibe_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."vibe_groups"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_group_members" ADD CONSTRAINT "vibe_group_members_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_group_members" ADD CONSTRAINT "vibe_group_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_groups" ADD CONSTRAINT "vibe_groups_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_matches" ADD CONSTRAINT "vibe_matches_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_matches" ADD CONSTRAINT "vibe_matches_user_a_id_users_id_fk" FOREIGN KEY ("user_a_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_matches" ADD CONSTRAINT "vibe_matches_user_b_id_users_id_fk" FOREIGN KEY ("user_b_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_participations" ADD CONSTRAINT "vibe_participations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_participations" ADD CONSTRAINT "vibe_participations_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_profiles" ADD CONSTRAINT "vibe_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_swipes" ADD CONSTRAINT "vibe_swipes_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_swipes" ADD CONSTRAINT "vibe_swipes_swiper_user_id_users_id_fk" FOREIGN KEY ("swiper_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "vibe_swipes" ADD CONSTRAINT "vibe_swipes_target_user_id_users_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "vibe_chat_messages_room_idx" ON "vibe_chat_messages" USING btree ("room_type","room_id","created_at");
CREATE UNIQUE INDEX "vibe_group_members_group_user_unique" ON "vibe_group_members" USING btree ("group_id","user_id");
CREATE INDEX "vibe_group_members_event_user_idx" ON "vibe_group_members" USING btree ("event_id","user_id");
CREATE INDEX "vibe_groups_event_idx" ON "vibe_groups" USING btree ("event_id");
CREATE UNIQUE INDEX "vibe_matches_event_pair_unique" ON "vibe_matches" USING btree ("event_id","user_a_id","user_b_id");
CREATE INDEX "vibe_matches_user_a_idx" ON "vibe_matches" USING btree ("user_a_id");
CREATE INDEX "vibe_matches_user_b_idx" ON "vibe_matches" USING btree ("user_b_id");
CREATE UNIQUE INDEX "vibe_participations_user_event_unique" ON "vibe_participations" USING btree ("user_id","event_id");
CREATE INDEX "vibe_participations_event_mode_idx" ON "vibe_participations" USING btree ("event_id","mode");
CREATE UNIQUE INDEX "vibe_profiles_user_id_unique" ON "vibe_profiles" USING btree ("user_id");
CREATE UNIQUE INDEX "vibe_swipes_event_swiper_target_unique" ON "vibe_swipes" USING btree ("event_id","swiper_user_id","target_user_id");
CREATE INDEX "vibe_swipes_event_target_idx" ON "vibe_swipes" USING btree ("event_id","target_user_id");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0043_vibes_matchmaking', 1782378998250
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0043_vibes_matchmaking');

-- ============================================================
-- Migration: 0044_user_avatar_url
-- ============================================================
ALTER TABLE "users" ADD COLUMN "avatar_url" text;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0044_user_avatar_url', 1782381993731
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0044_user_avatar_url');

-- ============================================================
-- Migration: 0045_inventory_oversell_invariant
-- ============================================================
-- True oversell invariant: sold + reserved must never exceed total capacity.
-- 0012 added `sold <= total` and `reserved <= total` separately, which still
-- permits up to 2x capacity. This adds the combined constraint that actually
-- prevents overselling at the database level (the last line of defence).
--
-- Added NOT VALID so the migration does not fail on any legacy rows that already
-- drifted (historical cache-sync bug). It is enforced for every INSERT/UPDATE
-- immediately; the scheduled inventory reconciler repairs historical rows, after
-- which the constraint can be VALIDATEd online with:
--   ALTER TABLE ticket_types VALIDATE CONSTRAINT ticket_types_sold_plus_reserved_not_exceed_total;
ALTER TABLE ticket_types
  ADD CONSTRAINT ticket_types_sold_plus_reserved_not_exceed_total
  CHECK (sold_quantity + reserved_quantity <= total_quantity) NOT VALID;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0045_inventory_oversell_invariant', 1782381993732
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0045_inventory_oversell_invariant');

-- ============================================================
-- Migration: 0046_ledger_immutability
-- ============================================================
-- Enforce ledger immutability at the database level. The double-entry ledger was
-- append-only by convention only: nothing stopped an UPDATE/DELETE, and
-- ledger_entries cascaded on deletion of their transaction. This migration makes
-- the guarantees real.

-- 1. Reject UPDATE/DELETE on the append-only ledger tables via a trigger. This
--    also neutralises the ON DELETE CASCADE from ledger_entries -> ledger_transactions:
--    the parent transaction can never be deleted, so the cascade can never fire.
CREATE OR REPLACE FUNCTION revelis_reject_ledger_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Ledger table %.% is append-only; % is not permitted',
    TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS ledger_entries_immutable ON ledger_entries;
CREATE TRIGGER ledger_entries_immutable
  BEFORE UPDATE OR DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION revelis_reject_ledger_mutation();

DROP TRIGGER IF EXISTS ledger_transactions_immutable ON ledger_transactions;
CREATE TRIGGER ledger_transactions_immutable
  BEFORE UPDATE OR DELETE ON ledger_transactions
  FOR EACH ROW EXECUTE FUNCTION revelis_reject_ledger_mutation();

DROP TRIGGER IF EXISTS ledger_audit_logs_immutable ON ledger_audit_logs;
CREATE TRIGGER ledger_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON ledger_audit_logs
  FOR EACH ROW EXECUTE FUNCTION revelis_reject_ledger_mutation();

-- 2. Ledger entry amounts must be strictly positive (direction carries the sign).
--    NOT VALID so the migration cannot fail on any legacy row; new writes enforced.
ALTER TABLE ledger_entries
  ADD CONSTRAINT ledger_entries_amount_positive CHECK (amount > 0) NOT VALID;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0046_ledger_immutability', 1782381993733
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0046_ledger_immutability');

-- ============================================================
-- Migration: 0047_petite_luminals
-- ============================================================
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "started_at" timestamp with time zone;

ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "completed_at" timestamp with time zone;

ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "cancelled_at" timestamp with time zone;

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0047_petite_luminals', 1783497293197
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0047_petite_luminals');

-- ============================================================
-- Migration: 0048_full_schema_from_scratch
-- ============================================================
DROP INDEX "user_wallet_recharges_razorpay_order_id_idx";
ALTER TABLE "platform_settings" ADD COLUMN "gst_bps" integer DEFAULT 1800 NOT NULL;
ALTER TABLE "ticket_types" ADD COLUMN "entry_count" integer DEFAULT 1 NOT NULL;
ALTER TABLE "venues" ADD COLUMN "maps_url" text;
ALTER TABLE "stories" ADD COLUMN "event_id" uuid;
ALTER TABLE "stories" ADD COLUMN "overlay_elements" jsonb;
ALTER TABLE "vibe_profiles" ADD COLUMN "instagram" text;
ALTER TABLE "vibe_profiles" ADD COLUMN "snapchat" text;
ALTER TABLE "stories" ADD CONSTRAINT "stories_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "stories_event_id_idx" ON "stories" USING btree ("event_id");
CREATE UNIQUE INDEX "user_wallet_recharges_razorpay_order_id_key" ON "user_wallet_recharges" USING btree ("razorpay_order_id");

INSERT INTO "__drizzle_migrations" (hash, created_at)
  SELECT '0048_full_schema_from_scratch', 1786004185033
  WHERE NOT EXISTS (SELECT 1 FROM "__drizzle_migrations" WHERE hash = '0048_full_schema_from_scratch');

-- ============================================================
-- Post-migration: ensure API user has full DML access
-- ============================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pscale_api_sagwlu2ob5h8;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO pscale_api_sagwlu2ob5h8;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO pscale_api_sagwlu2ob5h8;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO pscale_api_sagwlu2ob5h8;

-- Verify
SELECT 'Tables created: ' || count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE';