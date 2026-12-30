ALTER TYPE "public"."notification_type" ADD VALUE 'score_added';--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'match_not_played';--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "match_id" uuid;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notifications_match_id_idx" ON "notifications" USING btree ("match_id");