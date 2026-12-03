ALTER TABLE "venues" ADD COLUMN "sports" "group_sport"[] DEFAULT '{"padel"}' NOT NULL;--> statement-breakpoint
-- A Venue starts with the sports its Courts have, padel when it has none. From here on an Operator sets Venue sports (ADR-0122).
UPDATE "venues" SET "sports" = CASE
    WHEN EXISTS (
      SELECT 1 FROM "courts"
      WHERE "courts"."venue_id" = "venues"."id" AND "courts"."sport" = 'padel'
    ) THEN '{padel,football}'::"group_sport"[]
    ELSE '{football}'::"group_sport"[]
  END
WHERE EXISTS (
  SELECT 1 FROM "courts"
  WHERE "courts"."venue_id" = "venues"."id" AND "courts"."sport" = 'football'
);--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_sports_check" CHECK ("venues"."sports" in ('{padel}', '{football}', '{padel,football}'));