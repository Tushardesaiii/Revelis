DROP INDEX "user_wallet_recharges_razorpay_order_id_idx";--> statement-breakpoint
ALTER TABLE "platform_settings" ADD COLUMN "gst_bps" integer DEFAULT 1800 NOT NULL;--> statement-breakpoint
ALTER TABLE "ticket_types" ADD COLUMN "entry_count" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "maps_url" text;--> statement-breakpoint
ALTER TABLE "stories" ADD COLUMN "event_id" uuid;--> statement-breakpoint
ALTER TABLE "stories" ADD COLUMN "overlay_elements" jsonb;--> statement-breakpoint
ALTER TABLE "vibe_profiles" ADD COLUMN "instagram" text;--> statement-breakpoint
ALTER TABLE "vibe_profiles" ADD COLUMN "snapchat" text;--> statement-breakpoint
ALTER TABLE "stories" ADD CONSTRAINT "stories_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stories_event_id_idx" ON "stories" USING btree ("event_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_wallet_recharges_razorpay_order_id_key" ON "user_wallet_recharges" USING btree ("razorpay_order_id");