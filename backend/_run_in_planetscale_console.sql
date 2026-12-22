-- ============================================================
-- CRITICAL: Run this in the PlanetScale console (or any
-- superuser/admin connection) to fix the booking 500 error.
--
-- The API user (pscale_api_sagwlu2ob5h8) only has DML rights
-- and cannot run ALTER TABLE / CREATE TABLE. These DDL
-- statements must be executed by an admin user.
--
-- After running this, the booking flow will work.
-- ============================================================

-- 1. booking_orders.event_date_id (CRITICAL — causes booking INSERT 500)
ALTER TABLE "booking_orders"
  ADD COLUMN IF NOT EXISTS "event_date_id" uuid
  REFERENCES "event_dates"("id") ON DELETE SET NULL;

-- 2. issued_tickets.event_date_id (needed for ticket display)
ALTER TABLE "issued_tickets"
  ADD COLUMN IF NOT EXISTS "event_date_id" uuid
  REFERENCES "event_dates"("id") ON DELETE SET NULL;

-- 3. issued_tickets validation/check-in columns (needed for scanner)
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "checked_in_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "transferred_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_validated_at" timestamp with time zone;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_validated_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "validation_count" integer NOT NULL DEFAULT 0;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "refunded_at" timestamp with time zone;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "refunded_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "successful_validation_count" integer NOT NULL DEFAULT 0;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "failed_validation_count" integer NOT NULL DEFAULT 0;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_validation_attempt_at" timestamp with time zone;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_successful_validation_at" timestamp with time zone;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_validation_failure_reason" text;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_validation_source" text;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_scanner_device_id" text;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_scanner_gate" text;
ALTER TABLE "issued_tickets" ADD COLUMN IF NOT EXISTS "last_scanner_operator_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL;

-- 4. payment_orders new columns (needed for payment capture)
ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "captured_amount" numeric(14, 2) NOT NULL DEFAULT '0.00';
ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "receipt_status" text NOT NULL DEFAULT 'pending';
ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "invoice_status" text NOT NULL DEFAULT 'not_generated';
ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "retry_count" integer NOT NULL DEFAULT 0;
ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "provider_state" jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 5. payment_refunds new columns (needed for refund flow)
ALTER TABLE "payment_refunds" ADD COLUMN IF NOT EXISTS "approval_status" text NOT NULL DEFAULT 'pending';
ALTER TABLE "payment_refunds" ADD COLUMN IF NOT EXISTS "rejection_reason" text;
ALTER TABLE "payment_refunds" ADD COLUMN IF NOT EXISTS "retry_count" integer NOT NULL DEFAULT 0;
ALTER TABLE "payment_refunds" ADD COLUMN IF NOT EXISTS "provider_state" jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 6. payment_order_status enum new values
DO $$ BEGIN
  ALTER TYPE "public"."payment_order_status" ADD VALUE IF NOT EXISTS 'created';
EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN
  ALTER TYPE "public"."payment_order_status" ADD VALUE IF NOT EXISTS 'partially_captured';
EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN
  ALTER TYPE "public"."payment_order_status" ADD VALUE IF NOT EXISTS 'expired';
EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN
  ALTER TYPE "public"."payment_order_status" ADD VALUE IF NOT EXISTS 'partially_refunded';
EXCEPTION WHEN others THEN NULL; END $$;

-- 7. payment_lifecycle_events table (needed for payment audit trail)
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
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_tenant_id_idx" ON "payment_lifecycle_events" ("tenant_id");
CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_entity_idx" ON "payment_lifecycle_events" ("entity_type","entity_id");
CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_payment_order_id_idx" ON "payment_lifecycle_events" ("payment_order_id");
CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_event_type_idx" ON "payment_lifecycle_events" ("event_type");
CREATE UNIQUE INDEX IF NOT EXISTS "payment_lifecycle_events_tenant_idempotency_unique" ON "payment_lifecycle_events" ("tenant_id","idempotency_key");
CREATE INDEX IF NOT EXISTS "payment_lifecycle_events_created_at_idx" ON "payment_lifecycle_events" ("created_at");

-- 8. Unique indexes on payment tables (prevent duplicate orders/transactions)
CREATE UNIQUE INDEX IF NOT EXISTS "payment_orders_tenant_booking_unique" ON "payment_orders" ("tenant_id","booking_order_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payment_orders_tenant_razorpay_order_unique" ON "payment_orders" ("tenant_id","razorpay_order_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payment_transactions_tenant_razorpay_payment_unique" ON "payment_transactions" ("tenant_id","razorpay_payment_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payment_refunds_tenant_razorpay_refund_unique" ON "payment_refunds" ("tenant_id","razorpay_refund_id");

-- 9. issued_ticket_events table (needed for scanner audit log)
DO $$ BEGIN
  CREATE TYPE "issued_ticket_event_type" AS ENUM (
    'ticket_validated','ticket_checked_in','ticket_invalidated','ticket_refunded',
    'ticket_cancelled','ticket_transferred','ticket_validation_rejected'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "issued_ticket_validation_outcome" AS ENUM (
    'valid','already_checked_in','cancelled','invalidated','refunded','deleted',
    'tenant_mismatch','stale_ticket','invalid_qr','unauthorized_scanner'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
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
CREATE INDEX IF NOT EXISTS "issued_ticket_events_tenant_id_idx" ON "issued_ticket_events" ("tenant_id");
CREATE INDEX IF NOT EXISTS "issued_ticket_events_issued_ticket_id_idx" ON "issued_ticket_events" ("issued_ticket_id");
CREATE INDEX IF NOT EXISTS "issued_ticket_events_event_type_idx" ON "issued_ticket_events" ("event_type");
CREATE INDEX IF NOT EXISTS "issued_ticket_events_created_at_idx" ON "issued_ticket_events" ("created_at");

-- 10. issued_ticket_counters (needed for ticket number generation)
CREATE TABLE IF NOT EXISTS "issued_ticket_counters" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE restrict,
  "event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE restrict,
  "ticket_type_id" uuid NOT NULL REFERENCES "ticket_types"("id") ON DELETE restrict,
  "year" integer NOT NULL,
  "prefix" text NOT NULL,
  "next_sequence" integer NOT NULL DEFAULT 1,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "issued_ticket_counters_tenant_event_year_prefix_unique"
  ON "issued_ticket_counters" ("tenant_id","event_id","year","prefix");

-- 11. user_wallets tables (needed for Revelis Coins)
CREATE TABLE IF NOT EXISTS "user_wallets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE restrict,
  "balance" numeric(14, 2) NOT NULL DEFAULT '0.00',
  "reward_points" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "user_wallets_user_id_unique" ON "user_wallets" ("user_id");

CREATE TABLE IF NOT EXISTS "user_wallet_transactions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE restrict,
  "wallet_id" uuid NOT NULL REFERENCES "user_wallets"("id") ON DELETE restrict,
  "type" text NOT NULL,
  "amount" numeric(14, 2) NOT NULL,
  "description" text NOT NULL,
  "reference_type" text NOT NULL,
  "reference_id" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "user_wallet_recharges" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE restrict,
  "razorpay_order_id" text NOT NULL,
  "razorpay_payment_id" text,
  "amount" numeric(14, 2) NOT NULL,
  "status" text NOT NULL DEFAULT 'pending',
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "user_wallet_recharges_razorpay_order_id_key"
  ON "user_wallet_recharges" ("razorpay_order_id");

-- 11b. platform_settings (needed for convenience fee + GST on every checkout)
-- NOTE: updated_by_user_id is uuid WITHOUT FK — API role cannot REFERENCES users.
CREATE TABLE IF NOT EXISTS "platform_settings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "singleton" boolean NOT NULL DEFAULT true,
  "convenience_fee_bps" integer NOT NULL DEFAULT 900,
  "gst_bps" integer NOT NULL DEFAULT 1800,
  "updated_by_user_id" uuid,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "gst_bps" integer NOT NULL DEFAULT 1800;
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "updated_by_user_id" uuid;
CREATE UNIQUE INDEX IF NOT EXISTS "platform_settings_singleton_unique" ON "platform_settings" ("singleton");
INSERT INTO "platform_settings" ("singleton","convenience_fee_bps","gst_bps")
  SELECT true, 900, 1800 WHERE NOT EXISTS (SELECT 1 FROM "platform_settings");

-- 12. Grant DML to the API user on all new tables
GRANT SELECT, INSERT, UPDATE, DELETE ON "booking_orders" TO pscale_api_sagwlu2ob5h8;
GRANT SELECT, INSERT, UPDATE, DELETE ON "issued_tickets" TO pscale_api_sagwlu2ob5h8;
GRANT SELECT, INSERT, UPDATE, DELETE ON "payment_orders" TO pscale_api_sagwlu2ob5h8;
GRANT SELECT, INSERT, UPDATE, DELETE ON "payment_transactions" TO pscale_api_sagwlu2ob5h8;
GRANT SELECT, INSERT, UPDATE, DELETE ON "payment_refunds" TO pscale_api_sagwlu2ob5h8;
GRANT SELECT, INSERT, UPDATE, DELETE ON "payment_lifecycle_events" TO pscale_api_sagwlu2ob5h8;
GRANT SELECT, INSERT, UPDATE, DELETE ON "payment_webhook_events" TO pscale_api_sagwlu2ob5h8;
GRANT SELECT, INSERT, UPDATE, DELETE ON "payment_audit_logs" TO pscale_api_sagwlu2ob5h8;
GRANT SELECT, INSERT, UPDATE, DELETE ON "issued_ticket_events" TO pscale_api_sagwlu2ob5h8;
GRANT SELECT, INSERT, UPDATE, DELETE ON "issued_ticket_counters" TO pscale_api_sagwlu2ob5h8;
GRANT SELECT, INSERT, UPDATE, DELETE ON "user_wallets" TO pscale_api_sagwlu2ob5h8;
GRANT SELECT, INSERT, UPDATE, DELETE ON "user_wallet_transactions" TO pscale_api_sagwlu2ob5h8;
GRANT SELECT, INSERT, UPDATE, DELETE ON "user_wallet_recharges" TO pscale_api_sagwlu2ob5h8;
GRANT SELECT, INSERT, UPDATE, DELETE ON "platform_settings" TO pscale_api_sagwlu2ob5h8;