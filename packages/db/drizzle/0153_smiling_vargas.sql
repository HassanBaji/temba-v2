CREATE TYPE "public"."activity_event_type" AS ENUM('signup', 'game_created', 'game_cancelled', 'game_joined', 'game_left', 'score_added', 'score_edited', 'rating_changed', 'group_created', 'group_deleted', 'group_joined', 'group_left', 'team_created', 'team_dissolved', 'tournament_updated');--> statement-breakpoint
CREATE TYPE "public"."admin_action" AS ENUM('player_suspended', 'player_restored', 'group_verified', 'group_unverified', 'score_corrected', 'game_closed_without_score', 'game_close_undone', 'rating_set', 'phone_revealed');--> statement-breakpoint
CREATE TYPE "public"."admin_actor_role" AS ENUM('system', 'support', 'operator');--> statement-breakpoint
CREATE TYPE "public"."admin_target" AS ENUM('player', 'group', 'game');--> statement-breakpoint
CREATE TYPE "public"."match_score_entry_source" AS ENUM('player', 'admin', 'before_tracking');--> statement-breakpoint
CREATE TABLE "activity_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "activity_event_type" NOT NULL,
	"sport" "group_sport",
	"user_id" uuid,
	"game_id" uuid,
	"match_id" uuid,
	"group_id" uuid,
	"team_id" uuid,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tracking_starts" (
	"key" varchar(32) PRIMARY KEY NOT NULL,
	"started_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid NOT NULL,
	"actor_role" "admin_actor_role" NOT NULL,
	"action" "admin_action" NOT NULL,
	"target_type" "admin_target" NOT NULL,
	"target_id" uuid NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"reason" varchar(500),
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "admin_audit_log_reason_check" CHECK ("admin_audit_log"."reason" is not null or "admin_audit_log"."action" = 'phone_revealed' or "admin_audit_log"."actor_role" = 'operator')
);
--> statement-breakpoint
CREATE TABLE "match_score_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"match_id" uuid NOT NULL,
	"sets" jsonb NOT NULL,
	"entered_by_user_id" uuid,
	"source" "match_score_entry_source" NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_active_days" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"first_seen_at" timestamp NOT NULL,
	"last_seen_at" timestamp NOT NULL,
	CONSTRAINT "user_active_days_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "suspended_at" timestamp;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "played_without_score_at" timestamp;--> statement-breakpoint
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_audit_log" ADD CONSTRAINT "admin_audit_log_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_score_entries" ADD CONSTRAINT "match_score_entries_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_score_entries" ADD CONSTRAINT "match_score_entries_entered_by_user_id_user_id_fk" FOREIGN KEY ("entered_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_active_days" ADD CONSTRAINT "user_active_days_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_events_created_at_id_idx" ON "activity_events" USING btree ("created_at","id");--> statement-breakpoint
CREATE INDEX "activity_events_user_id_created_at_idx" ON "activity_events" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "activity_events_group_id_created_at_idx" ON "activity_events" USING btree ("group_id","created_at");--> statement-breakpoint
CREATE INDEX "activity_events_type_created_at_idx" ON "activity_events" USING btree ("type","created_at");--> statement-breakpoint
CREATE INDEX "admin_audit_log_created_at_id_idx" ON "admin_audit_log" USING btree ("created_at","id");--> statement-breakpoint
CREATE INDEX "admin_audit_log_target_idx" ON "admin_audit_log" USING btree ("target_type","target_id","created_at");--> statement-breakpoint
CREATE INDEX "admin_audit_log_actor_user_id_idx" ON "admin_audit_log" USING btree ("actor_user_id");--> statement-breakpoint
CREATE INDEX "match_score_entries_match_id_created_at_idx" ON "match_score_entries" USING btree ("match_id","created_at");--> statement-breakpoint
CREATE INDEX "user_active_days_day_idx" ON "user_active_days" USING btree ("day");--> statement-breakpoint
CREATE INDEX "user_created_at_idx" ON "user" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "games_window_start_idx" ON "games" USING btree ("window_start");--> statement-breakpoint
CREATE INDEX "games_created_at_idx" ON "games" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "games_cancelled_at_idx" ON "games" USING btree ("cancelled_at") WHERE "games"."cancelled_at" is not null;--> statement-breakpoint
CREATE INDEX "group_join_requests_pending_created_at_idx" ON "group_join_requests" USING btree ("created_at") WHERE "group_join_requests"."status" = 'pending';