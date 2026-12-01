ALTER TABLE "rating_events" ADD COLUMN "ceiling_part" double precision;--> statement-breakpoint
ALTER TABLE "ratings" ADD COLUMN "ceiling_band" "rating_level_band";