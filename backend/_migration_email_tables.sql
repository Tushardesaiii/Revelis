-- Create email marketing enums (idempotent)
DO $$ BEGIN
  CREATE TYPE "public"."email_outbox_operation" AS ENUM('campaign_send', 'single_send');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "public"."email_outbox_status" AS ENUM('pending', 'processing', 'completed', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "public"."email_campaign_status" AS ENUM('draft', 'scheduled', 'sending', 'sent', 'cancelled', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "public"."email_campaign_recipient_status" AS ENUM('pending', 'sent', 'delivered', 'opened', 'clicked', 'bounced', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "public"."email_subscriber_status" AS ENUM('subscribed', 'unsubscribed', 'suppressed', 'bounced');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "public"."email_suppression_reason" AS ENUM('unsubscribe', 'bounce', 'complaint', 'manual');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "public"."email_event_type" AS ENUM('sent', 'delivered', 'opened', 'clicked', 'unsubscribe', 'bounce', 'complaint');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- email_templates
CREATE TABLE IF NOT EXISTS "email_templates" (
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
);
CREATE INDEX IF NOT EXISTS "email_templates_tenant_id_idx" ON "email_templates" ("tenant_id");
CREATE INDEX IF NOT EXISTS "email_templates_tenant_id_is_active_idx" ON "email_templates" ("tenant_id","is_active");
CREATE INDEX IF NOT EXISTS "email_templates_created_at_idx" ON "email_templates" ("created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "email_templates_tenant_id_name_unique" ON "email_templates" ("tenant_id","name");

-- email_segments
CREATE TABLE IF NOT EXISTS "email_segments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "description" text,
  "filters_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "email_segments_tenant_id_idx" ON "email_segments" ("tenant_id");
CREATE INDEX IF NOT EXISTS "email_segments_created_at_idx" ON "email_segments" ("created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "email_segments_tenant_id_name_unique" ON "email_segments" ("tenant_id","name");

-- email_campaigns
CREATE TABLE IF NOT EXISTS "email_campaigns" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "template_id" uuid REFERENCES "email_templates"("id") ON DELETE SET NULL,
  "segment_id" uuid REFERENCES "email_segments"("id") ON DELETE SET NULL,
  "name" text NOT NULL,
  "subject" text NOT NULL,
  "status" "email_campaign_status" DEFAULT 'draft' NOT NULL,
  "scheduled_at" timestamptz,
  "sent_at" timestamptz,
  "started_at" timestamptz,
  "completed_at" timestamptz,
  "cancelled_at" timestamptz,
  "created_by_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
  "audience_filters_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  "deleted_at" timestamptz
);
CREATE INDEX IF NOT EXISTS "email_campaigns_tenant_id_idx" ON "email_campaigns" ("tenant_id");
CREATE INDEX IF NOT EXISTS "email_campaigns_tenant_id_status_idx" ON "email_campaigns" ("tenant_id","status");
CREATE INDEX IF NOT EXISTS "email_campaigns_scheduled_at_idx" ON "email_campaigns" ("scheduled_at");
CREATE INDEX IF NOT EXISTS "email_campaigns_created_at_idx" ON "email_campaigns" ("created_at");
CREATE INDEX IF NOT EXISTS "email_campaigns_template_id_idx" ON "email_campaigns" ("template_id");
CREATE INDEX IF NOT EXISTS "email_campaigns_segment_id_idx" ON "email_campaigns" ("segment_id");
CREATE UNIQUE INDEX IF NOT EXISTS "email_campaigns_tenant_id_name_unique" ON "email_campaigns" ("tenant_id","name");

-- email_subscribers
CREATE TABLE IF NOT EXISTS "email_subscribers" (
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
);
CREATE INDEX IF NOT EXISTS "email_subscribers_tenant_id_idx" ON "email_subscribers" ("tenant_id");
CREATE INDEX IF NOT EXISTS "email_subscribers_tenant_id_status_idx" ON "email_subscribers" ("tenant_id","status");
CREATE INDEX IF NOT EXISTS "email_subscribers_tenant_id_user_id_idx" ON "email_subscribers" ("tenant_id","user_id");
CREATE INDEX IF NOT EXISTS "email_subscribers_created_at_idx" ON "email_subscribers" ("created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "email_subscribers_tenant_id_email_unique" ON "email_subscribers" ("tenant_id","email");

-- email_campaign_recipients
CREATE TABLE IF NOT EXISTS "email_campaign_recipients" (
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
);
CREATE INDEX IF NOT EXISTS "email_campaign_recipients_tenant_id_idx" ON "email_campaign_recipients" ("tenant_id");
CREATE INDEX IF NOT EXISTS "email_campaign_recipients_campaign_id_idx" ON "email_campaign_recipients" ("campaign_id");
CREATE INDEX IF NOT EXISTS "email_campaign_recipients_campaign_id_status_idx" ON "email_campaign_recipients" ("campaign_id","status");
CREATE INDEX IF NOT EXISTS "email_campaign_recipients_subscriber_id_idx" ON "email_campaign_recipients" ("subscriber_id");
CREATE INDEX IF NOT EXISTS "email_campaign_recipients_created_at_idx" ON "email_campaign_recipients" ("created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "email_campaign_recipients_campaign_id_subscriber_id_unique" ON "email_campaign_recipients" ("campaign_id","subscriber_id");

-- email_suppressions
CREATE TABLE IF NOT EXISTS "email_suppressions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid REFERENCES "tenants"("id") ON DELETE CASCADE,
  "subscriber_id" uuid REFERENCES "email_subscribers"("id") ON DELETE SET NULL,
  "campaign_id" uuid REFERENCES "email_campaigns"("id") ON DELETE SET NULL,
  "email" text NOT NULL,
  "reason" text NOT NULL,
  "scope" text,
  "source" text DEFAULT 'system' NOT NULL,
  "provider" text,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "email_suppressions_tenant_id_idx" ON "email_suppressions" ("tenant_id");
CREATE INDEX IF NOT EXISTS "email_suppressions_tenant_id_reason_idx" ON "email_suppressions" ("tenant_id","reason");
CREATE UNIQUE INDEX IF NOT EXISTS "email_suppressions_tenant_id_email_unique" ON "email_suppressions" ("tenant_id","email");
CREATE INDEX IF NOT EXISTS "email_suppressions_created_at_idx" ON "email_suppressions" ("created_at");

-- email_outbox
CREATE TABLE IF NOT EXISTS "email_outbox" (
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
);
CREATE INDEX IF NOT EXISTS "email_outbox_tenant_id_idx" ON "email_outbox" ("tenant_id");
CREATE INDEX IF NOT EXISTS "email_outbox_tenant_id_status_idx" ON "email_outbox" ("tenant_id","status");
CREATE INDEX IF NOT EXISTS "email_outbox_status_available_at_idx" ON "email_outbox" ("status","available_at");
CREATE INDEX IF NOT EXISTS "email_outbox_campaign_id_idx" ON "email_outbox" ("campaign_id");
CREATE INDEX IF NOT EXISTS "email_outbox_recipient_id_idx" ON "email_outbox" ("recipient_id");
CREATE INDEX IF NOT EXISTS "email_outbox_created_at_idx" ON "email_outbox" ("created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "email_outbox_dedupe_key_unique" ON "email_outbox" ("dedupe_key");

-- email_events
CREATE TABLE IF NOT EXISTS "email_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "campaign_id" uuid REFERENCES "email_campaigns"("id") ON DELETE SET NULL,
  "recipient_id" uuid REFERENCES "email_campaign_recipients"("id") ON DELETE SET NULL,
  "provider_event_id" text NOT NULL,
  "event_type" "email_event_type" NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "email_events_tenant_id_idx" ON "email_events" ("tenant_id");
CREATE INDEX IF NOT EXISTS "email_events_campaign_id_idx" ON "email_events" ("campaign_id");
CREATE INDEX IF NOT EXISTS "email_events_recipient_id_idx" ON "email_events" ("recipient_id");
CREATE INDEX IF NOT EXISTS "email_events_event_type_idx" ON "email_events" ("event_type");
CREATE INDEX IF NOT EXISTS "email_events_created_at_idx" ON "email_events" ("created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "email_events_provider_event_id_unique" ON "email_events" ("provider_event_id");