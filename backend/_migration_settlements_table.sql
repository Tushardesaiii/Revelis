-- Migration: create the settlements table (idempotent, safe to run on existing DBs).
--
-- The settlements module was added after the initial full_migration.sql was
-- written, so existing production databases need this run manually once.
-- The create:settlements npm script runs the same DDL via TypeScript; this file
-- is the raw SQL equivalent for direct psql / Railway console execution.
--
-- Run:
--   psql $DATABASE_URL -f backend/_migration_settlements_table.sql
-- or paste into the Railway Postgres console.

CREATE TABLE IF NOT EXISTS "settlements" (
  "id"             uuid        PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id"      uuid        NOT NULL REFERENCES "tenants"("id") ON DELETE RESTRICT,
  "event_id"       uuid        NOT NULL REFERENCES "events"("id")  ON DELETE CASCADE,
  "type"           text        NOT NULL,                          -- 'advance' | 'final'
  "gross_sales"    bigint      NOT NULL DEFAULT 0,                -- paise
  "platform_fee"   bigint      NOT NULL DEFAULT 0,                -- paise
  "refunds"        bigint      NOT NULL DEFAULT 0,                -- paise
  "net_payable"    bigint      NOT NULL DEFAULT 0,                -- paise
  "cheque_no"      text,
  "scheduled_date" text,                                          -- 'YYYY-MM-DD'
  "status"         text        NOT NULL DEFAULT 'pending',        -- pending | cheque-issued | cleared | on-hold
  "notes"          text,
  "created_at"     timestamptz NOT NULL DEFAULT now(),
  "updated_at"     timestamptz NOT NULL DEFAULT now(),
  "deleted_at"     timestamptz
);

CREATE INDEX IF NOT EXISTS "settlements_tenant_id_idx" ON "settlements" ("tenant_id");
CREATE INDEX IF NOT EXISTS "settlements_event_id_idx"  ON "settlements" ("event_id");
CREATE INDEX IF NOT EXISTS "settlements_status_idx"    ON "settlements" ("status");