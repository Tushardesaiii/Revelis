-- Add missing columns to the artists table that were added to the Drizzle schema
-- but never had a migration generated for them.
-- These columns are required by the directoryService.ts INSERT query.

-- Add created_by_user_id (who contributed this artist)
ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint

-- Add source ('platform' | 'organizer') to track where the artist came from
ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "source" varchar(20) NOT NULL DEFAULT 'platform';--> statement-breakpoint

-- Add verification_status enum column (enum type already exists from migration 0024)
ALTER TABLE "artists" ADD COLUMN IF NOT EXISTS "verification_status" "artist_verification_status" NOT NULL DEFAULT 'pending';--> statement-breakpoint

-- Backfill: artists that were already verified=true should have verification_status='verified'
UPDATE "artists" SET "verification_status" = 'verified' WHERE "verified" = true AND "verification_status" = 'pending';--> statement-breakpoint

-- Index for the new created_by_user_id column
CREATE INDEX IF NOT EXISTS "artists_created_by_user_id_idx" ON "artists" USING btree ("created_by_user_id");