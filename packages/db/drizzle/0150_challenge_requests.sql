CREATE TYPE "public"."challenge_request_status" AS ENUM('requested', 'suggested', 'booking', 'posted', 'declined', 'withdrawn', 'expired');--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'challenge_request_received';--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'challenge_request_suggestion_accepted';--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'challenge_request_withdrawn';--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'challenge_request_agreed';--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'challenge_request_suggested';--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'challenge_request_posted';--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'challenge_request_declined';--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'challenge_request_expired';--> statement-breakpoint
CREATE TABLE "challenge_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"team_id" uuid NOT NULL,
	"sport" "group_sport" NOT NULL,
	"status" "challenge_request_status" DEFAULT 'requested' NOT NULL,
	"requested_by" uuid NOT NULL,
	"side_size" integer,
	"level_min_tenths" integer,
	"level_max_tenths" integer,
	"venue_id" uuid NOT NULL,
	"starts_at" timestamp NOT NULL,
	"duration_minutes" integer NOT NULL,
	"note" varchar(140),
	"nudge_team_id" uuid,
	"suggested_venue_id" uuid,
	"suggested_starts_at" timestamp,
	"suggested_at" timestamp,
	"suggestion_accepted_at" timestamp,
	"handled_by" uuid,
	"agreed_at" timestamp,
	"posted_at" timestamp,
	"declined_at" timestamp,
	"withdrawn_at" timestamp,
	"expired_at" timestamp,
	"decline_reason" varchar(280),
	"challenge_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "challenge_requests_side_size_check" CHECK ("challenge_requests"."side_size" is null or "challenge_requests"."side_size" in (5, 6, 7)),
	CONSTRAINT "challenge_requests_suggestion_check" CHECK (("challenge_requests"."suggested_starts_at" is null) = ("challenge_requests"."suggested_venue_id" is null))
);
--> statement-breakpoint
DROP INDEX "challenges_team_open_uq";--> statement-breakpoint
ALTER TABLE "challenges" ADD COLUMN "venue_id" uuid;--> statement-breakpoint
ALTER TABLE "challenges" ADD COLUMN "court_id" uuid;--> statement-breakpoint
ALTER TABLE "challenges" ADD COLUMN "starts_at" timestamp;--> statement-breakpoint
ALTER TABLE "challenges" ADD COLUMN "price_per_player_fils" integer;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "challenge_request_id" uuid;--> statement-breakpoint
ALTER TABLE "challenge_requests" ADD CONSTRAINT "challenge_requests_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenge_requests" ADD CONSTRAINT "challenge_requests_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenge_requests" ADD CONSTRAINT "challenge_requests_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenge_requests" ADD CONSTRAINT "challenge_requests_nudge_team_id_teams_id_fk" FOREIGN KEY ("nudge_team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenge_requests" ADD CONSTRAINT "challenge_requests_suggested_venue_id_venues_id_fk" FOREIGN KEY ("suggested_venue_id") REFERENCES "public"."venues"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenge_requests" ADD CONSTRAINT "challenge_requests_handled_by_user_id_fk" FOREIGN KEY ("handled_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenge_requests" ADD CONSTRAINT "challenge_requests_challenge_id_challenges_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenges"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "challenge_requests_team_id_idx" ON "challenge_requests" USING btree ("team_id");--> statement-breakpoint
CREATE INDEX "challenge_requests_queue_idx" ON "challenge_requests" USING btree ("status","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "challenge_requests_challenge_uq" ON "challenge_requests" USING btree ("challenge_id");--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_court_id_courts_id_fk" FOREIGN KEY ("court_id") REFERENCES "public"."courts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_challenge_request_id_challenge_requests_id_fk" FOREIGN KEY ("challenge_request_id") REFERENCES "public"."challenge_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notifications_challenge_request_id_idx" ON "notifications" USING btree ("challenge_request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "challenges_team_open_uq" ON "challenges" USING btree ("team_id") WHERE "challenges"."status" = 'open' and "challenges"."starts_at" is null;--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_posted_terms_check" CHECK (("challenges"."starts_at" is null) = ("challenges"."venue_id" is null));