CREATE TYPE "public"."game_join_request_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'game_join_requested' BEFORE 'team_invite_received';--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'game_join_approved' BEFORE 'team_invite_received';--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'game_join_declined' BEFORE 'team_invite_received';--> statement-breakpoint
CREATE TABLE "game_join_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"status" "game_join_request_status" DEFAULT 'pending' NOT NULL,
	"decided_by" uuid,
	"held_seat" jsonb,
	"preferred_side" varchar(8),
	"partner_user_id" uuid,
	"invite_link_id" uuid,
	"join_group" boolean,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "game_join_requests_game_id_user_id_unique" UNIQUE("game_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "requires_approval" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "is_hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "game_join_requests" ADD CONSTRAINT "game_join_requests_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_join_requests" ADD CONSTRAINT "game_join_requests_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_join_requests" ADD CONSTRAINT "game_join_requests_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_join_requests" ADD CONSTRAINT "game_join_requests_partner_user_id_user_id_fk" FOREIGN KEY ("partner_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_join_requests" ADD CONSTRAINT "game_join_requests_invite_link_id_game_invite_links_id_fk" FOREIGN KEY ("invite_link_id") REFERENCES "public"."game_invite_links"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_join_requests_user_id_idx" ON "game_join_requests" USING btree ("user_id");