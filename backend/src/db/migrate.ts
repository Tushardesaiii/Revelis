import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { sql } from './client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Custom migration runner that avoids Drizzle's built-in `migrate()` which
 * tries to CREATE SCHEMA — a DDL operation that PlanetScale's API user does
 * not have permission to perform (even for the already-existing public schema).
 *
 * This runner:
 *  1. Creates the __drizzle_migrations tracking table in the public schema
 *     using CREATE TABLE IF NOT EXISTS (which the API user CAN do).
 *  2. Reads the journal to get the ordered list of migrations.
 *  3. Applies each SQL file that has not yet been recorded in the table.
 *  4. Records each applied migration atomically.
 */
async function runDrizzleMigrations(migrationsFolder: string) {
  // Ensure the migrations tracking table exists in the public schema.
  // We deliberately avoid CREATE SCHEMA here.
  await sql`
    CREATE TABLE IF NOT EXISTS "public"."__drizzle_migrations" (
      id SERIAL PRIMARY KEY,
      hash TEXT NOT NULL,
      created_at BIGINT
    )
  `;

  // Read the journal to get the ordered migration list
  const journalPath = path.join(migrationsFolder, 'meta', '_journal.json');
  const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8')) as {
    entries: Array<{ idx: number; tag: string; when: number }>;
  };

  // Get already-applied migrations
  const applied = await sql<{ hash: string }[]>`
    SELECT hash FROM "public"."__drizzle_migrations"
  `;
  const appliedSet = new Set(applied.map((r) => r.hash));

  let appliedCount = 0;
  for (const entry of journal.entries) {
    const sqlFile = path.join(migrationsFolder, `${entry.tag}.sql`);

    if (!fs.existsSync(sqlFile)) {
      console.warn(`Migration file not found, skipping: ${entry.tag}.sql`);
      continue;
    }

    if (appliedSet.has(entry.tag)) {
      // Already applied
      continue;
    }

    const sqlContent = fs.readFileSync(sqlFile, 'utf8');

    // Split on Drizzle's breakpoint marker and run each statement
    const statements = sqlContent
      .split('--> statement-breakpoint')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    console.log(`Applying migration: ${entry.tag}`);
    let statementIndex = 0;
    for (const statement of statements) {
      statementIndex++;
      try {
        await sql.unsafe(statement);
      } catch (stmtErr: unknown) {
        // Tolerate "already exists" / "does not exist" errors that arise when
        // the inline runMigration() blocks above have already applied the same
        // DDL idempotently (e.g. ADD COLUMN without IF NOT EXISTS in 0048).
        // We log and continue so the migration is still recorded as applied.
        const msg = stmtErr instanceof Error ? stmtErr.message : String(stmtErr);
        const isHarmless =
          /already exists/i.test(msg) ||
          /does not exist/i.test(msg) ||
          /duplicate column/i.test(msg);
        if (isHarmless) {
          console.warn(`  ⚠ Statement ${statementIndex} skipped (already applied): ${msg.split('\n')[0]}`);
        } else {
          // Re-throw genuine errors so the migration is NOT recorded and will
          // be retried on the next deploy.
          throw stmtErr;
        }
      }
    }

    // Record the migration
    await sql`
      INSERT INTO "public"."__drizzle_migrations" (hash, created_at)
      VALUES (${entry.tag}, ${entry.when})
    `;

    appliedCount++;
    console.log(`  ✓ Applied: ${entry.tag}`);
  }

  if (appliedCount === 0) {
    console.log('No new migrations to apply.');
  } else {
    console.log(`Applied ${appliedCount} migration(s).`);
  }
}

async function runMigration() {
  try {
    await sql`ALTER TYPE "public"."audit_event_type" ADD VALUE IF NOT EXISTS 'campaign_created'`;
    await sql`ALTER TYPE "public"."audit_event_type" ADD VALUE IF NOT EXISTS 'campaign_scheduled'`;
    await sql`ALTER TYPE "public"."audit_event_type" ADD VALUE IF NOT EXISTS 'campaign_cancelled'`;
    await sql`ALTER TYPE "public"."audit_event_type" ADD VALUE IF NOT EXISTS 'campaign_sent'`;
    await sql`ALTER TYPE "public"."audit_event_type" ADD VALUE IF NOT EXISTS 'storage_upload'`;
    await sql`ALTER TYPE "public"."audit_event_type" ADD VALUE IF NOT EXISTS 'storage_delete'`;
    await sql`ALTER TYPE "public"."audit_event_type" ADD VALUE IF NOT EXISTS 'storage_download'`;
    await sql`ALTER TYPE "public"."audit_event_type" ADD VALUE IF NOT EXISTS 'storage_copy'`;
    await sql`ALTER TYPE "public"."audit_event_type" ADD VALUE IF NOT EXISTS 'storage_move'`;
    await sql`ALTER TYPE "public"."audit_event_type" ADD VALUE IF NOT EXISTS 'storage_restore'`;
    await sql`ALTER TYPE "public"."audit_event_type" ADD VALUE IF NOT EXISTS 'storage_variant_generation'`;
    console.log('Successfully checked and updated audit_event_type enums.');
  } catch (error) {
    console.log('Skipping audit_event_type enum updates (they might already exist):', error);
  }

  try {
    // Organizer-authored FAQ for events (array of {question, answer}). Additive,
    // nullable — safe to run repeatedly.
    await sql`ALTER TABLE "public"."events" ADD COLUMN IF NOT EXISTS "faq" jsonb`;
    console.log('Successfully ensured events.faq column exists.');
  } catch (error) {
    console.log('Skipping events.faq column add (it might already exist):', error);
  }
  try {
    // Platform verification gate for artists. Adding the column defaults EXISTING
    // rows to 'verified' so live directory data / lineups aren't disrupted, then we
    // flip the column default to 'pending' so NEW artists require superadmin review.
    // Both statements are idempotent (ADD COLUMN IF NOT EXISTS + SET DEFAULT).
    await sql`ALTER TABLE "public"."artists" ADD COLUMN IF NOT EXISTS "verification_status" "artist_verification_status" NOT NULL DEFAULT 'verified'`;
    await sql`ALTER TABLE "public"."artists" ALTER COLUMN "verification_status" SET DEFAULT 'pending'`;
    console.log('Successfully ensured artists.verification_status column exists.');
  } catch (error) {
    console.log('Skipping artists.verification_status column add (it might already exist):', error);
  }
  try {
    // Provenance columns for the artist directory. `created_by_user_id` tracks who
    // contributed the artist; `source` distinguishes platform-created ('platform')
    // from organizer-contributed ('organizer') artists. Both are required by the
    // directoryService INSERT query — without them every POST /artists/directory
    // fails with PostgreSQL error 42703 (undefined column).
    await sql`ALTER TABLE "public"."artists" ADD COLUMN IF NOT EXISTS "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL`;
    await sql`ALTER TABLE "public"."artists" ADD COLUMN IF NOT EXISTS "source" varchar(20) NOT NULL DEFAULT 'platform'`;
    await sql`CREATE INDEX IF NOT EXISTS "artists_created_by_user_id_idx" ON "artists" USING btree ("created_by_user_id")`;
    console.log('Successfully ensured artists.created_by_user_id and artists.source columns exist.');
  } catch (error) {
    console.log('Skipping artists.created_by_user_id / source column add (they might already exist):', error);
  }
  try {
    // Multiple selectable dates per event. `event_dates` holds the concrete,
    // bookable occurrences; bookings + issued tickets carry the chosen one.
    // All statements are idempotent (IF NOT EXISTS / guarded backfill).
    await sql`CREATE TABLE IF NOT EXISTS "event_dates" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id"),
      "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE CASCADE,
      "start_date_time" timestamptz NOT NULL,
      "end_date_time" timestamptz NOT NULL,
      "display_order" integer NOT NULL DEFAULT 0,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "event_dates_event_id_idx" ON "event_dates" ("event_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "event_dates_tenant_id_idx" ON "event_dates" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "event_dates_event_order_idx" ON "event_dates" ("event_id","display_order")`;
    console.log('Successfully ensured event_dates table + indexes exist.');
  } catch (error) {
    console.log('Skipping event_dates table creation (it might already exist):', error);
  }
  try {
    // Backfill: one occurrence per existing event from its current range, so
    // nothing loses its date. Guarded by NOT EXISTS so it is safe to re-run.
    await sql`INSERT INTO "event_dates" ("tenant_id","event_id","start_date_time","end_date_time","display_order")
      SELECT e."tenant_id", e."id", e."start_date_time", e."end_date_time", 0
      FROM "events" e
      WHERE NOT EXISTS (SELECT 1 FROM "event_dates" d WHERE d."event_id" = e."id")`;
    console.log('Successfully backfilled event_dates rows for existing events.');
  } catch (error) {
    // Non-fatal: backfill may fail if events table columns differ on this DB.
    // The ALTER TABLE statements below must still run regardless.
    console.log('Skipping event_dates backfill (non-fatal):', error);
  }
  try {
    // These two ALTER TABLE statements are the critical ones — without them the
    // Drizzle schema includes event_date_id but the live table does not, causing
    // every INSERT into booking_orders / issued_tickets to fail with a column
    // mismatch error. They are in their own try/catch so a backfill failure
    // above cannot prevent them from running.
    await sql`ALTER TABLE "booking_orders" ADD COLUMN IF NOT EXISTS "event_date_id" uuid REFERENCES "event_dates"("id")`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "event_date_id" uuid REFERENCES "event_dates"("id")`;
    console.log('Successfully ensured booking_orders.event_date_id and issued_tickets.event_date_id columns exist.');
  } catch (error) {
    console.log('Skipping event_date_id column adds (they might already exist):', error);
  }
  try {
    // Global superadmin config (single row). Holds the platform-wide convenience
    // fee applied to every booking. Idempotent: create-if-missing + seed one row.
    // IMPORTANT: do NOT add a FK to users here — the PlanetScale API role can
    // CREATE TABLE but cannot REFERENCES users, and that used to silently skip
    // this whole block (leaving checkout without fee/GST settings).
    await sql`CREATE TABLE IF NOT EXISTS "platform_settings" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "singleton" boolean NOT NULL DEFAULT true,
      "convenience_fee_bps" integer NOT NULL DEFAULT 900,
      "gst_bps" integer NOT NULL DEFAULT 1800,
      "updated_by_user_id" uuid,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "gst_bps" integer NOT NULL DEFAULT 1800`;
    await sql`ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "updated_by_user_id" uuid`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "platform_settings_singleton_unique" ON "platform_settings" ("singleton")`;
    await sql`INSERT INTO "platform_settings" ("singleton","convenience_fee_bps","gst_bps")
      SELECT true, 900, 1800 WHERE NOT EXISTS (SELECT 1 FROM "platform_settings")`;
    console.log('Successfully ensured platform_settings table + default row exist.');
  } catch (error) {
    console.log('Skipping platform_settings setup (it might already exist):', error);
  }
  try {
    // Consumer likes on events (cross-tenant). The public like count is derived
    // from these rows; a user can like an event at most once. Idempotent.
    await sql`CREATE TABLE IF NOT EXISTS "event_likes" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE CASCADE,
      "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "created_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "event_likes_event_user_unique" ON "event_likes" ("event_id","user_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "event_likes_event_id_idx" ON "event_likes" ("event_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "event_likes_user_id_idx" ON "event_likes" ("user_id")`;
    console.log('Successfully ensured event_likes table exists.');
  } catch (error) {
    console.log('Skipping event_likes setup (it might already exist):', error);
  }
  try {
    // Optional social handles on a user's vibe profile (Instagram / Snapchat),
    // linked during vibe onboarding and shown to matches/squad-mates. Additive,
    // nullable — safe to run repeatedly.
    await sql`ALTER TABLE "vibe_profiles" ADD COLUMN IF NOT EXISTS "instagram" text`;
    await sql`ALTER TABLE "vibe_profiles" ADD COLUMN IF NOT EXISTS "snapchat" text`;
    console.log('Successfully ensured vibe_profiles social handle columns exist.');
  } catch (error) {
    console.log('Skipping vibe_profiles social columns add (they might already exist):', error);
  }
  try {
    // Exact Google Maps link an organizer pasted, for precise "Get Directions".
    // The public events query selects venues.maps_url, so a deploy WITHOUT this
    // column 500s the whole events feed (and the app then shows "no passes").
    // Additive + idempotent.
    await sql`ALTER TABLE "venues" ADD COLUMN IF NOT EXISTS "maps_url" text`;
    console.log('Successfully ensured venues.maps_url column exists.');
  } catch (error) {
    console.log('Skipping venues.maps_url add (it might already exist):', error);
  }
  try {
    // How many people one ticket admits (Couple = 2, etc.). Additive, defaults to 1.
    await sql`ALTER TABLE "ticket_types" ADD COLUMN IF NOT EXISTS "entry_count" integer NOT NULL DEFAULT 1`;
    console.log('Successfully ensured ticket_types.entry_count column exists.');
  } catch (error) {
    console.log('Skipping ticket_types.entry_count add (it might already exist):', error);
  }
  try {
    // The event an attendee submitted a story FOR. Without it a pending story
    // records no destination, so the organizer's inbox can't tell which event it
    // belongs to. Nullable: organizer-posted stories already carry the event in
    // owner_id, and pre-existing submissions have no known target.
    // `overlay_elements` stores the editor's text/sticker/drawing layers for
    // VIDEO stories, which can't be flattened into the media on-device.
    await sql`ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "event_id" uuid REFERENCES "events"("id") ON DELETE CASCADE`;
    await sql`ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "overlay_elements" jsonb`;
    await sql`CREATE INDEX IF NOT EXISTS "stories_event_id_idx" ON "stories" ("event_id")`;
    // Backfill: a live story's owner_id already IS its event.
    await sql`UPDATE "stories" SET "event_id" = "owner_id"
      WHERE "event_id" IS NULL AND "owner_type" = 'event'
        AND EXISTS (SELECT 1 FROM "events" e WHERE e."id" = "stories"."owner_id")`;
    console.log('Successfully ensured stories.event_id + overlay_elements columns exist.');
  } catch (error) {
    console.log('Skipping stories.event_id add (it might already exist):', error);
  }

  try {
    // Revelis Coins (user wallet) tables. These were never added to full_migration.sql
    // or any drizzle migration file — they exist only if created manually or via a
    // separate script. Without them every wallet recharge / coin debit crashes with
    // "relation user_wallets does not exist". All statements are idempotent.
    await sql`CREATE TABLE IF NOT EXISTS "user_wallets" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE restrict,
      "balance" numeric(14, 2) NOT NULL DEFAULT '0.00',
      "reward_points" integer NOT NULL DEFAULT 0,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "user_wallets_user_id_unique" ON "user_wallets" ("user_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "user_wallets_user_id_idx" ON "user_wallets" ("user_id")`;
    await sql`CREATE TABLE IF NOT EXISTS "user_wallet_transactions" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE restrict,
      "wallet_id" uuid NOT NULL REFERENCES "user_wallets"("id") ON DELETE restrict,
      "type" text NOT NULL,
      "amount" numeric(14, 2) NOT NULL,
      "description" text NOT NULL,
      "reference_type" text NOT NULL,
      "reference_id" text NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "user_wallet_transactions_user_id_idx" ON "user_wallet_transactions" ("user_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "user_wallet_transactions_wallet_id_idx" ON "user_wallet_transactions" ("wallet_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "user_wallet_transactions_reference_idx" ON "user_wallet_transactions" ("reference_type","reference_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "user_wallet_transactions_created_at_idx" ON "user_wallet_transactions" ("created_at")`;
    await sql`CREATE TABLE IF NOT EXISTS "user_wallet_recharges" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE restrict,
      "razorpay_order_id" text NOT NULL,
      "razorpay_payment_id" text,
      "amount" numeric(14, 2) NOT NULL,
      "status" text NOT NULL DEFAULT 'pending',
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "user_wallet_recharges_user_id_idx" ON "user_wallet_recharges" ("user_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "user_wallet_recharges_status_idx" ON "user_wallet_recharges" ("status")`;
    await sql`CREATE INDEX IF NOT EXISTS "user_wallet_recharges_created_at_idx" ON "user_wallet_recharges" ("created_at")`;
    console.log('Successfully ensured user_wallets, user_wallet_transactions, user_wallet_recharges tables exist.');
  } catch (error) {
    console.log('Skipping user wallet table creation (they might already exist):', error);
  }

  try {
    // Revelis Coins wallet invariants. The application already enforces all of
    // these under row locks; these are the backstop for anything that ever
    // writes the tables without going through consumer/service.ts.
    //
    // 1. One recharge row per Razorpay order. The verify path is idempotent on
    //    `status`, which only holds if a single row represents an order — two
    //    rows for one order could be locked independently and both credited.
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "user_wallet_recharges_razorpay_order_id_key"
      ON "user_wallet_recharges" ("razorpay_order_id")`;
    // 2. A coin balance can never go negative. Debits re-check the balance under
    //    a FOR UPDATE lock, so this should be unreachable — which is exactly why
    //    it's worth asserting: if it ever fires, a debit path skipped its lock.
    await sql`ALTER TABLE "user_wallets" DROP CONSTRAINT IF EXISTS "user_wallets_balance_non_negative"`;
    await sql`ALTER TABLE "user_wallets" ADD CONSTRAINT "user_wallets_balance_non_negative" CHECK ("balance" >= 0)`;
    // 3. Ledger rows only ever describe a credit or a debit; `type` was free text.
    await sql`ALTER TABLE "user_wallet_transactions" DROP CONSTRAINT IF EXISTS "user_wallet_transactions_type_valid"`;
    await sql`ALTER TABLE "user_wallet_transactions" ADD CONSTRAINT "user_wallet_transactions_type_valid" CHECK ("type" IN ('credit','debit'))`;
    console.log('Successfully ensured user wallet (Revelis Coins) constraints exist.');
  } catch (error) {
    // Non-fatal on purpose, matching the blocks above: a constraint that can't be
    // applied because live data already violates it must be investigated, not
    // allowed to wedge a deploy. The row-level locking in the service is the
    // real guarantee; these are defence in depth.
    console.log('Skipping user wallet constraints (data may violate them — investigate):', error);
  }

  try {
    // email_outbox and related email-marketing tables were introduced in migration
    // 0019_add_email_marketing.sql. On databases that were bootstrapped from the
    // older src/db/migrations/ folder (which only goes up to 0018), those tables
    // were never created, causing the email worker to crash with
    // "relation email_outbox does not exist".
    // These CREATE TABLE IF NOT EXISTS statements are fully idempotent and safe to
    // run on databases that already have the tables.
    await sql`
      DO $$ BEGIN
        CREATE TYPE "public"."email_outbox_operation" AS ENUM('campaign_send', 'single_send');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `;
    await sql`
      DO $$ BEGIN
        CREATE TYPE "public"."email_outbox_status" AS ENUM('pending', 'processing', 'completed', 'failed');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `;
    await sql`
      DO $$ BEGIN
        CREATE TYPE "public"."email_campaign_status" AS ENUM('draft', 'scheduled', 'sending', 'sent', 'cancelled', 'failed');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `;
    await sql`
      DO $$ BEGIN
        CREATE TYPE "public"."email_campaign_recipient_status" AS ENUM('pending', 'sent', 'delivered', 'opened', 'clicked', 'bounced', 'failed');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `;
    await sql`
      DO $$ BEGIN
        CREATE TYPE "public"."email_subscriber_status" AS ENUM('subscribed', 'unsubscribed', 'suppressed', 'bounced');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `;
    await sql`
      DO $$ BEGIN
        CREATE TYPE "public"."email_suppression_reason" AS ENUM('unsubscribe', 'bounce', 'complaint', 'manual');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `;
    await sql`
      DO $$ BEGIN
        CREATE TYPE "public"."email_event_type" AS ENUM('sent', 'delivered', 'opened', 'clicked', 'unsubscribe', 'bounce', 'complaint');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `;
    await sql`CREATE TABLE IF NOT EXISTS "email_templates" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
      "name" text NOT NULL,
      "subject" text NOT NULL,
      "html_content" text NOT NULL,
      "text_content" text,
      "is_active" boolean DEFAULT true NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now(),
      "deleted_at" timestamptz
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "email_templates_tenant_id_name_unique" ON "email_templates" ("tenant_id","name")`;
    await sql`CREATE INDEX IF NOT EXISTS "email_templates_tenant_id_idx" ON "email_templates" ("tenant_id")`;
    await sql`CREATE TABLE IF NOT EXISTS "email_segments" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
      "name" text NOT NULL,
      "description" text,
      "filters_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "email_segments_tenant_id_name_unique" ON "email_segments" ("tenant_id","name")`;
    await sql`CREATE TABLE IF NOT EXISTS "email_campaigns" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
      "template_id" uuid REFERENCES "email_templates"("id") ON DELETE SET NULL,
      "segment_id" uuid REFERENCES "email_segments"("id") ON DELETE SET NULL,
      "name" text NOT NULL,
      "subject" text NOT NULL,
      "status" "email_campaign_status" DEFAULT 'draft' NOT NULL,
      "scheduled_at" timestamptz,
      "sent_at" timestamptz,
      "created_by_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
      "audience_filters_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now(),
      "deleted_at" timestamptz
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "email_campaigns_tenant_id_name_unique" ON "email_campaigns" ("tenant_id","name")`;
    await sql`CREATE INDEX IF NOT EXISTS "email_campaigns_tenant_id_idx" ON "email_campaigns" ("tenant_id")`;
    await sql`CREATE TABLE IF NOT EXISTS "email_subscribers" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
      "user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
      "email" text NOT NULL,
      "first_name" text,
      "last_name" text,
      "status" "email_subscriber_status" DEFAULT 'subscribed' NOT NULL,
      "source" text DEFAULT 'manual' NOT NULL,
      "subscribed_at" timestamptz DEFAULT now() NOT NULL,
      "unsubscribed_at" timestamptz,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "email_subscribers_tenant_id_email_unique" ON "email_subscribers" ("tenant_id","email")`;
    await sql`CREATE INDEX IF NOT EXISTS "email_subscribers_tenant_id_idx" ON "email_subscribers" ("tenant_id")`;
    await sql`CREATE TABLE IF NOT EXISTS "email_campaign_recipients" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
      "campaign_id" uuid NOT NULL REFERENCES "email_campaigns"("id") ON DELETE CASCADE,
      "subscriber_id" uuid NOT NULL REFERENCES "email_subscribers"("id") ON DELETE CASCADE,
      "status" "email_campaign_recipient_status" DEFAULT 'pending' NOT NULL,
      "provider_message_id" text,
      "provider_batch_id" text,
      "delivered_at" timestamptz,
      "opened_at" timestamptz,
      "clicked_at" timestamptz,
      "bounced_at" timestamptz,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "email_campaign_recipients_campaign_id_subscriber_id_unique" ON "email_campaign_recipients" ("campaign_id","subscriber_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "email_campaign_recipients_campaign_id_idx" ON "email_campaign_recipients" ("campaign_id")`;
    await sql`CREATE TABLE IF NOT EXISTS "email_suppressions" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid REFERENCES "tenants"("id") ON DELETE CASCADE,
      "subscriber_id" uuid REFERENCES "email_subscribers"("id") ON DELETE SET NULL,
      "campaign_id" uuid REFERENCES "email_campaigns"("id") ON DELETE SET NULL,
      "email" text NOT NULL,
      "reason" text NOT NULL,
      "source" text DEFAULT 'system' NOT NULL,
      "provider" text,
      "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "email_suppressions_tenant_id_email_unique" ON "email_suppressions" ("tenant_id","email")`;
    await sql`CREATE INDEX IF NOT EXISTS "email_suppressions_tenant_id_idx" ON "email_suppressions" ("tenant_id")`;
    await sql`CREATE TABLE IF NOT EXISTS "email_outbox" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
      "campaign_id" uuid REFERENCES "email_campaigns"("id") ON DELETE SET NULL,
      "recipient_id" uuid REFERENCES "email_campaign_recipients"("id") ON DELETE SET NULL,
      "operation" "email_outbox_operation" DEFAULT 'campaign_send' NOT NULL,
      "provider" text DEFAULT 'brevo' NOT NULL,
      "status" "email_outbox_status" DEFAULT 'pending' NOT NULL,
      "payload_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
      "dedupe_key" text NOT NULL,
      "correlation_id" text NOT NULL,
      "request_id" text,
      "retry_count" integer DEFAULT 0 NOT NULL,
      "max_retries" integer DEFAULT 5 NOT NULL,
      "available_at" timestamptz DEFAULT now() NOT NULL,
      "locked_at" timestamptz,
      "processed_at" timestamptz,
      "last_error" text,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "email_outbox_dedupe_key_unique" ON "email_outbox" ("dedupe_key")`;
    await sql`CREATE INDEX IF NOT EXISTS "email_outbox_status_available_at_idx" ON "email_outbox" ("status","available_at")`;
    await sql`CREATE INDEX IF NOT EXISTS "email_outbox_tenant_id_idx" ON "email_outbox" ("tenant_id")`;
    await sql`CREATE TABLE IF NOT EXISTS "email_events" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
      "campaign_id" uuid REFERENCES "email_campaigns"("id") ON DELETE SET NULL,
      "recipient_id" uuid REFERENCES "email_campaign_recipients"("id") ON DELETE SET NULL,
      "provider_event_id" text NOT NULL,
      "event_type" "email_event_type" NOT NULL,
      "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "email_events_provider_event_id_unique" ON "email_events" ("provider_event_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "email_events_tenant_id_idx" ON "email_events" ("tenant_id")`;
    console.log('Successfully ensured email marketing tables (email_outbox, email_campaigns, etc.) exist.');
  } catch (error) {
    console.log('Skipping email marketing table setup (they might already exist or a dependency is missing):', error);
  }

  try {
    // Wheelchair / accessibility zones and attendee requests (accessibility module).
    // These tables were added after the initial full_migration.sql was written and
    // only existed as a separate `npm run create:accessibility` script — so existing
    // production databases never had them, causing every GET /accessibility/* to
    // 500 with "relation does not exist". All statements are idempotent.
    await sql`CREATE TABLE IF NOT EXISTS "accessibility_zones" (
      "id"          uuid        PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id"   uuid        NOT NULL REFERENCES "tenants"("id") ON DELETE RESTRICT,
      "event_id"    uuid        NOT NULL REFERENCES "events"("id")  ON DELETE CASCADE,
      "name"        text        NOT NULL,
      "gate"        text,
      "total"       integer     NOT NULL DEFAULT 0,
      "used"        integer     NOT NULL DEFAULT 0,
      "created_at"  timestamptz NOT NULL DEFAULT now(),
      "updated_at"  timestamptz NOT NULL DEFAULT now(),
      "deleted_at"  timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "accessibility_zones_tenant_id_idx" ON "accessibility_zones" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "accessibility_zones_event_id_idx"  ON "accessibility_zones" ("event_id")`;
    await sql`CREATE TABLE IF NOT EXISTS "accessibility_requests" (
      "id"                  uuid        PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id"           uuid        NOT NULL REFERENCES "tenants"("id") ON DELETE RESTRICT,
      "event_id"            uuid        NOT NULL REFERENCES "events"("id")  ON DELETE CASCADE,
      "attendee_name"       text        NOT NULL,
      "contact"             text,
      "need"                text        NOT NULL,
      "gate"                text,
      "status"              text        NOT NULL DEFAULT 'pending',
      "notes"               text,
      "created_by_user_id"  uuid        REFERENCES "users"("id") ON DELETE SET NULL,
      "created_at"          timestamptz NOT NULL DEFAULT now(),
      "updated_at"          timestamptz NOT NULL DEFAULT now(),
      "deleted_at"          timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "accessibility_requests_tenant_id_idx" ON "accessibility_requests" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "accessibility_requests_event_id_idx"  ON "accessibility_requests" ("event_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "accessibility_requests_status_idx"    ON "accessibility_requests" ("status")`;
    console.log('Successfully ensured accessibility_zones and accessibility_requests tables exist.');
  } catch (error) {
    console.log('Skipping accessibility tables setup (they might already exist):', error);
  }

  try {
    // Critical payment_orders columns added in migration 0038+. Without these the
    // Drizzle schema sends them in every INSERT/UPDATE but the live table doesn't
    // have them, causing column mismatch errors on every payment attempt.
    // All statements use ADD COLUMN IF NOT EXISTS so they are safe to re-run.
    await sql`ALTER TYPE "public"."payment_order_status" ADD VALUE IF NOT EXISTS 'created'`;
    await sql`ALTER TYPE "public"."payment_order_status" ADD VALUE IF NOT EXISTS 'partially_captured'`;
    await sql`ALTER TYPE "public"."payment_order_status" ADD VALUE IF NOT EXISTS 'expired'`;
    await sql`ALTER TYPE "public"."payment_order_status" ADD VALUE IF NOT EXISTS 'partially_refunded'`;
    await sql`ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "captured_amount" numeric(14, 2) NOT NULL DEFAULT '0.00'`;
    await sql`ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "receipt_status" text NOT NULL DEFAULT 'pending'`;
    await sql`ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "invoice_status" text NOT NULL DEFAULT 'not_generated'`;
    await sql`ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "retry_count" integer NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "provider_state" jsonb NOT NULL DEFAULT '{}'::jsonb`;
    await sql`ALTER TABLE "payment_refunds" ADD COLUMN IF NOT EXISTS "approval_status" text NOT NULL DEFAULT 'pending'`;
    await sql`ALTER TABLE "payment_refunds" ADD COLUMN IF NOT EXISTS "rejection_reason" text`;
    await sql`ALTER TABLE "payment_refunds" ADD COLUMN IF NOT EXISTS "retry_count" integer NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE "payment_refunds" ADD COLUMN IF NOT EXISTS "provider_state" jsonb NOT NULL DEFAULT '{}'::jsonb`;
    // Unique indexes for payment deduplication (idempotent).
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "payment_orders_tenant_booking_unique" ON "payment_orders" ("tenant_id","booking_order_id")`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "payment_orders_tenant_razorpay_order_unique" ON "payment_orders" ("tenant_id","razorpay_order_id")`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "payment_transactions_tenant_razorpay_payment_unique" ON "payment_transactions" ("tenant_id","razorpay_payment_id")`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "payment_refunds_tenant_razorpay_refund_unique" ON "payment_refunds" ("tenant_id","razorpay_refund_id")`;
    console.log('Successfully ensured payment_orders/payment_refunds columns and indexes exist.');
  } catch (error) {
    console.log('Skipping payment columns/indexes (they might already exist):', error);
  }

  try {
    // payment_lifecycle_events table — tracks every status transition for audit.
    // Added in migration 0038; without it the payment service crashes on any
    // status change that tries to INSERT a lifecycle event.
    await sql`CREATE TABLE IF NOT EXISTS "payment_lifecycle_events" (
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
      "created_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_tenant_id_idx" ON "payment_lifecycle_events" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_entity_idx" ON "payment_lifecycle_events" ("entity_type","entity_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_payment_order_id_idx" ON "payment_lifecycle_events" ("payment_order_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_payment_refund_id_idx" ON "payment_lifecycle_events" ("payment_refund_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_event_type_idx" ON "payment_lifecycle_events" ("event_type")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_created_at_idx" ON "payment_lifecycle_events" ("created_at")`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "payment_lifecycle_events_tenant_idempotency_unique" ON "payment_lifecycle_events" ("tenant_id","idempotency_key")`;
    console.log('Successfully ensured payment_lifecycle_events table exists.');
  } catch (error) {
    console.log('Skipping payment_lifecycle_events setup (it might already exist):', error);
  }

  try {
    // ledger_account_type enum — extended with enterprise account types in migration
    // 0035+. Without these values any INSERT into ledger_accounts with a new type
    // fails with "invalid input value for enum". All use IF NOT EXISTS.
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'PLATFORM_CASH'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'CUSTOMER_CASH'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'CUSTOMER_LIABILITY'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'ESCROW'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'ORGANIZER_PENDING'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'ORGANIZER_AVAILABLE'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'ORGANIZER_PAYABLE'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'PLATFORM_FEE_REVENUE'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'GATEWAY_FEE_EXPENSE'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'REFUND_LIABILITY'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'CHARGEBACK_RESERVE'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'RESERVE'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'SETTLEMENT_CLEARING'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'WITHDRAWAL_CLEARING'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'SYSTEM_ADJUSTMENT'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'FRAUD_RESERVE'`;
    await sql`ALTER TYPE "public"."ledger_account_type" ADD VALUE IF NOT EXISTS 'SUSPENSE_ACCOUNT'`;
    console.log('Successfully ensured ledger_account_type enum values exist.');
  } catch (error) {
    console.log('Skipping ledger_account_type enum updates (they might already exist):', error);
  }

  try {
    // issued_tickets operational hardening columns (migrations 0014 + 0015).
    // Without these, any query that SELECTs or INSERTs these columns (check-in,
    // validation, refund flows) will fail with "column does not exist".
    // All use ADD COLUMN IF NOT EXISTS so they are fully idempotent.
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "checked_in_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "transferred_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_validated_at" timestamp with time zone`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_validated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "validation_count" integer NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "refunded_at" timestamp with time zone`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "refunded_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "successful_validation_count" integer NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "failed_validation_count" integer NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_validation_attempt_at" timestamp with time zone`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_successful_validation_at" timestamp with time zone`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_validation_failure_reason" text`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_validation_source" text`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_scanner_device_id" text`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_scanner_gate" text`;
    await sql`ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_scanner_operator_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL`;
    // Indexes for validation queries
    await sql`CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_validation_attempt_idx" ON "issued_tickets" ("tenant_id","last_validation_attempt_at") WHERE ("deleted_at" IS NULL)`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_successful_validation_idx" ON "issued_tickets" ("tenant_id","last_successful_validation_at") WHERE ("deleted_at" IS NULL)`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_scanner_device_idx" ON "issued_tickets" ("tenant_id","last_scanner_device_id") WHERE ("deleted_at" IS NULL)`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_booking_order_id_idx" ON "issued_tickets" ("tenant_id","booking_order_id") WHERE ("deleted_at" IS NULL)`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_booking_order_item_id_idx" ON "issued_tickets" ("tenant_id","booking_order_item_id") WHERE ("deleted_at" IS NULL)`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_issued_at_idx" ON "issued_tickets" ("tenant_id","issued_at") WHERE ("deleted_at" IS NULL)`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_status_idx" ON "issued_tickets" ("tenant_id","status") WHERE ("deleted_at" IS NULL)`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_tickets_tenant_attendee_active_idx" ON "issued_tickets" ("tenant_id","attendee_id") WHERE ("attendee_id" IS NOT NULL AND "deleted_at" IS NULL)`;
    console.log('Successfully ensured issued_tickets validation/refund columns and indexes exist.');
  } catch (error) {
    console.log('Skipping issued_tickets validation columns (they might already exist):', error);
  }

  try {
    // issued_ticket_events table — audit log for every scan/check-in/refund event.
    // Added in migration 0015; without it the validation service crashes on any
    // scan attempt that tries to INSERT an event row.
    await sql`
      DO $$ BEGIN
        CREATE TYPE "issued_ticket_event_type" AS ENUM ('ticket_validated','ticket_checked_in','ticket_invalidated','ticket_refunded','ticket_cancelled','ticket_transferred','ticket_validation_rejected');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `;
    await sql`
      DO $$ BEGIN
        CREATE TYPE "issued_ticket_validation_outcome" AS ENUM ('valid','already_checked_in','cancelled','invalidated','refunded','deleted','tenant_mismatch','stale_ticket','invalid_qr','unauthorized_scanner');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `;
    await sql`CREATE TABLE IF NOT EXISTS "issued_ticket_events" (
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
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_ticket_events_tenant_id_idx" ON "issued_ticket_events" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_ticket_events_issued_ticket_id_idx" ON "issued_ticket_events" ("issued_ticket_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_ticket_events_event_type_idx" ON "issued_ticket_events" ("event_type")`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_ticket_events_created_at_idx" ON "issued_ticket_events" ("created_at")`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_ticket_events_tenant_created_at_idx" ON "issued_ticket_events" ("tenant_id","created_at")`;
    console.log('Successfully ensured issued_ticket_events table exists.');
  } catch (error) {
    console.log('Skipping issued_ticket_events setup (it might already exist):', error);
  }

  try {
    // issued_ticket_counters — sequential ticket number generator per event/type/year.
    // booking_order_counters — sequential order number generator per event/year.
    // booking_order_item_attendees — maps attendees to specific order line items.
    // All are idempotent (CREATE TABLE IF NOT EXISTS).
    await sql`CREATE TABLE IF NOT EXISTS "issued_ticket_counters" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
      "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE restrict,
      "ticket_type_id" uuid NOT NULL REFERENCES "ticket_types"("id") ON DELETE restrict,
      "year" integer NOT NULL,
      "prefix" text NOT NULL,
      "next_sequence" integer NOT NULL DEFAULT 1,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_ticket_counters_tenant_id_idx" ON "issued_ticket_counters" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_ticket_counters_event_id_idx" ON "issued_ticket_counters" ("event_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_ticket_counters_ticket_type_id_idx" ON "issued_ticket_counters" ("ticket_type_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "issued_ticket_counters_year_idx" ON "issued_ticket_counters" ("year")`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "issued_ticket_counters_tenant_event_year_prefix_unique" ON "issued_ticket_counters" ("tenant_id","event_id","year","prefix")`;
    await sql`CREATE TABLE IF NOT EXISTS "booking_order_counters" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
      "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE cascade,
      "year" integer NOT NULL,
      "prefix" text NOT NULL,
      "next_sequence" integer NOT NULL DEFAULT 1,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "booking_order_counters_tenant_id_idx" ON "booking_order_counters" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "booking_order_counters_event_id_idx" ON "booking_order_counters" ("event_id")`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "booking_order_counters_tenant_event_year_prefix_unique" ON "booking_order_counters" ("tenant_id","event_id","year","prefix")`;
    await sql`CREATE TABLE IF NOT EXISTS "booking_order_item_attendees" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
      "booking_order_id" uuid NOT NULL REFERENCES "booking_orders"("id") ON DELETE cascade,
      "booking_order_item_id" uuid NOT NULL REFERENCES "booking_order_items"("id") ON DELETE cascade,
      "attendee_id" uuid NOT NULL REFERENCES "attendees"("id") ON DELETE cascade,
      "assigned_at" timestamptz NOT NULL DEFAULT now(),
      "assigned_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now(),
      "deleted_at" timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "booking_order_item_attendees_tenant_id_idx" ON "booking_order_item_attendees" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "booking_order_item_attendees_booking_order_id_idx" ON "booking_order_item_attendees" ("booking_order_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "booking_order_item_attendees_attendee_id_idx" ON "booking_order_item_attendees" ("attendee_id")`;
    console.log('Successfully ensured issued_ticket_counters, booking_order_counters, booking_order_item_attendees tables exist.');
  } catch (error) {
    console.log('Skipping counter/attendee tables setup (they might already exist):', error);
  }

  try {
    // inventory_reservations and inventory_events — hold-then-confirm inventory model.
    // Added in migration 0017; without them the booking flow crashes when it tries
    // to create a reservation before confirming a payment.
    await sql`
      DO $$ BEGIN
        CREATE TYPE "inventory_reservation_status" AS ENUM ('active','converted','expired','released','cancelled');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `;
    await sql`
      DO $$ BEGIN
        CREATE TYPE "inventory_event_type" AS ENUM ('reservation_created','reservation_expired','reservation_released','reservation_converted','booking_confirmed','inventory_adjusted','refund_restored','admin_override');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$
    `;
    await sql`CREATE TABLE IF NOT EXISTS "inventory_reservations" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
      "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE restrict,
      "ticket_type_id" uuid NOT NULL REFERENCES "ticket_types"("id") ON DELETE restrict,
      "booking_order_id" uuid REFERENCES "booking_orders"("id") ON DELETE cascade,
      "quantity" integer NOT NULL,
      "status" "inventory_reservation_status" NOT NULL DEFAULT 'active',
      "expires_at" timestamptz NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "inventory_reservations_tenant_id_idx" ON "inventory_reservations" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "inventory_reservations_event_id_idx" ON "inventory_reservations" ("event_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "inventory_reservations_ticket_type_id_idx" ON "inventory_reservations" ("ticket_type_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "inventory_reservations_booking_order_id_idx" ON "inventory_reservations" ("booking_order_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "inventory_reservations_status_idx" ON "inventory_reservations" ("status")`;
    await sql`CREATE INDEX IF NOT EXISTS "inventory_reservations_expires_at_idx" ON "inventory_reservations" ("expires_at")`;
    await sql`CREATE TABLE IF NOT EXISTS "inventory_events" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
      "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE restrict,
      "ticket_type_id" uuid NOT NULL REFERENCES "ticket_types"("id") ON DELETE restrict,
      "reservation_id" uuid REFERENCES "inventory_reservations"("id") ON DELETE set null,
      "booking_order_id" uuid REFERENCES "booking_orders"("id") ON DELETE set null,
      "event_type" "inventory_event_type" NOT NULL,
      "quantity_delta" integer NOT NULL,
      "actor_id" uuid REFERENCES "users"("id") ON DELETE set null,
      "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
      "created_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "inventory_events_tenant_id_idx" ON "inventory_events" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "inventory_events_event_id_idx" ON "inventory_events" ("event_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "inventory_events_ticket_type_id_idx" ON "inventory_events" ("ticket_type_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "inventory_events_event_type_idx" ON "inventory_events" ("event_type")`;
    await sql`CREATE INDEX IF NOT EXISTS "inventory_events_created_at_idx" ON "inventory_events" ("created_at")`;
    console.log('Successfully ensured inventory_reservations and inventory_events tables exist.');
  } catch (error) {
    console.log('Skipping inventory tables setup (they might already exist):', error);
  }

  try {
    // Payment audit/risk/webhook tables — added in migration 0038+.
    // Without these the payment service crashes when it tries to log audit events,
    // record risk scores, or deduplicate incoming Razorpay webhooks.
    await sql`CREATE TABLE IF NOT EXISTS "payment_audit_logs" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "actor_id" uuid REFERENCES "users"("id") ON DELETE restrict,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
      "entity_type" text NOT NULL,
      "entity_id" text NOT NULL,
      "action" text NOT NULL,
      "before_state" jsonb,
      "after_state" jsonb,
      "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
      "created_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_audit_logs_tenant_id_idx" ON "payment_audit_logs" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_audit_logs_actor_id_idx" ON "payment_audit_logs" ("actor_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_audit_logs_entity_idx" ON "payment_audit_logs" ("entity_type","entity_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_audit_logs_action_idx" ON "payment_audit_logs" ("action")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_audit_logs_created_at_idx" ON "payment_audit_logs" ("created_at")`;
    await sql`CREATE TABLE IF NOT EXISTS "payment_risk_events" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
      "user_id" uuid REFERENCES "users"("id") ON DELETE restrict,
      "score" integer NOT NULL,
      "reason" text NOT NULL,
      "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
      "created_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_risk_events_tenant_id_idx" ON "payment_risk_events" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_risk_events_user_id_idx" ON "payment_risk_events" ("user_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_risk_events_created_at_idx" ON "payment_risk_events" ("created_at")`;
    await sql`CREATE TABLE IF NOT EXISTS "payment_webhook_events" (
      "razorpay_event_id" text PRIMARY KEY NOT NULL,
      "event_type" text NOT NULL,
      "received_at" timestamptz NOT NULL DEFAULT now(),
      "processed_at" timestamptz,
      "status" text NOT NULL
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_webhook_events_event_type_idx" ON "payment_webhook_events" ("event_type")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_webhook_events_status_idx" ON "payment_webhook_events" ("status")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_webhook_events_received_at_idx" ON "payment_webhook_events" ("received_at")`;
    await sql`CREATE TABLE IF NOT EXISTS "reconciliation_reports" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
      "payment_transaction_id" uuid REFERENCES "payment_transactions"("id") ON DELETE set null,
      "razorpay_payment_id" text,
      "status" text NOT NULL DEFAULT 'open',
      "discrepancy_type" text NOT NULL,
      "details" jsonb NOT NULL DEFAULT '{}'::jsonb,
      "created_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "reconciliation_reports_tenant_id_idx" ON "reconciliation_reports" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "reconciliation_reports_transaction_id_idx" ON "reconciliation_reports" ("payment_transaction_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "reconciliation_reports_razorpay_payment_idx" ON "reconciliation_reports" ("razorpay_payment_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "reconciliation_reports_discrepancy_type_idx" ON "reconciliation_reports" ("discrepancy_type")`;
    await sql`CREATE INDEX IF NOT EXISTS "reconciliation_reports_created_at_idx" ON "reconciliation_reports" ("created_at")`;
    console.log('Successfully ensured payment_audit_logs, payment_risk_events, payment_webhook_events, reconciliation_reports tables exist.');
  } catch (error) {
    console.log('Skipping payment audit/risk/webhook/reconciliation tables (they might already exist):', error);
  }

  try {
    // refund_reason_catalog, payment_disputes, payment_dispute_evidence, promotions.
    // Added in later migrations; without them the refund/dispute/promotions flows crash.
    await sql`CREATE TABLE IF NOT EXISTS "refund_reason_catalog" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
      "code" text NOT NULL,
      "label" text NOT NULL,
      "category" text NOT NULL DEFAULT 'customer_request',
      "is_active" integer NOT NULL DEFAULT 1,
      "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
      "created_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "refund_reason_catalog_tenant_code_unique" ON "refund_reason_catalog" ("tenant_id","code")`;
    await sql`CREATE INDEX IF NOT EXISTS "refund_reason_catalog_tenant_id_idx" ON "refund_reason_catalog" ("tenant_id")`;
    await sql`CREATE TABLE IF NOT EXISTS "payment_disputes" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
      "payment_transaction_id" uuid NOT NULL REFERENCES "payment_transactions"("id") ON DELETE restrict,
      "razorpay_dispute_id" text,
      "amount" numeric(14,2) NOT NULL,
      "currency" text NOT NULL DEFAULT 'INR',
      "status" text NOT NULL DEFAULT 'received',
      "reason" text,
      "evidence_deadline" timestamptz,
      "evidence_submission" jsonb NOT NULL DEFAULT '{}'::jsonb,
      "gateway_response" jsonb NOT NULL DEFAULT '{}'::jsonb,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_disputes_tenant_id_idx" ON "payment_disputes" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_disputes_transaction_id_idx" ON "payment_disputes" ("payment_transaction_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_disputes_razorpay_dispute_id_idx" ON "payment_disputes" ("razorpay_dispute_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_disputes_status_idx" ON "payment_disputes" ("status")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_disputes_created_at_idx" ON "payment_disputes" ("created_at")`;
    await sql`CREATE TABLE IF NOT EXISTS "payment_dispute_evidence" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
      "dispute_id" uuid NOT NULL REFERENCES "payment_disputes"("id") ON DELETE cascade,
      "document_url" text NOT NULL,
      "document_type" text NOT NULL,
      "submitted_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_dispute_evidence_tenant_id_idx" ON "payment_dispute_evidence" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_dispute_evidence_dispute_id_idx" ON "payment_dispute_evidence" ("dispute_id")`;
    await sql`CREATE TABLE IF NOT EXISTS "promotions" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
      "code" text NOT NULL,
      "type" text NOT NULL,
      "amount" numeric(14,2) NOT NULL,
      "currency" text NOT NULL DEFAULT 'INR',
      "status" text NOT NULL DEFAULT 'active',
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "promotions_tenant_id_idx" ON "promotions" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "promotions_code_idx" ON "promotions" ("code")`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "promotions_tenant_code_unique" ON "promotions" ("tenant_id","code")`;
    console.log('Successfully ensured refund_reason_catalog, payment_disputes, payment_dispute_evidence, promotions tables exist.');
  } catch (error) {
    console.log('Skipping refund/dispute/promotions tables (they might already exist):', error);
  }

  try {
    // Manual cheque-based organizer payouts (settlements module). This table was
    // added after the initial full_migration.sql was written and only existed as a
    // separate `npm run create:settlements` script — so existing production databases
    // never had it, causing every GET /settlements and GET /platform/settlements to
    // 500 with "relation settlements does not exist". All statements are idempotent.
    await sql`CREATE TABLE IF NOT EXISTS "settlements" (
      "id"             uuid        PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "tenant_id"      uuid        NOT NULL REFERENCES "tenants"("id") ON DELETE RESTRICT,
      "event_id"       uuid        NOT NULL REFERENCES "events"("id")  ON DELETE CASCADE,
      "type"           text        NOT NULL,
      "gross_sales"    bigint      NOT NULL DEFAULT 0,
      "platform_fee"   bigint      NOT NULL DEFAULT 0,
      "refunds"        bigint      NOT NULL DEFAULT 0,
      "net_payable"    bigint      NOT NULL DEFAULT 0,
      "cheque_no"      text,
      "scheduled_date" text,
      "status"         text        NOT NULL DEFAULT 'pending',
      "notes"          text,
      "created_at"     timestamptz NOT NULL DEFAULT now(),
      "updated_at"     timestamptz NOT NULL DEFAULT now(),
      "deleted_at"     timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS "settlements_tenant_id_idx" ON "settlements" ("tenant_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "settlements_event_id_idx"  ON "settlements" ("event_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "settlements_status_idx"    ON "settlements" ("status")`;
    console.log('Successfully ensured settlements table exists.');
  } catch (error) {
    console.log('Skipping settlements table setup (it might already exist):', error);
  }

  // Resolve the drizzle migrations folder relative to the project root
  // (migrate.ts lives at src/db/migrate.ts, so ../../drizzle from __dirname)
  const migrationsFolder = path.resolve(__dirname, '../../drizzle');
  await runDrizzleMigrations(migrationsFolder);
  await sql.end();
}

runMigration()
  .then(() => {
    console.log('Migrations completed successfully.');
  })
  .catch(async (error) => {
    console.error('Migration failed:', error);
    await sql.end();
    process.exit(1);
  });
