ALTER TYPE "public"."group_join_request_source" ADD VALUE 'public_game';--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "new_players_ask" boolean DEFAULT true NOT NULL;