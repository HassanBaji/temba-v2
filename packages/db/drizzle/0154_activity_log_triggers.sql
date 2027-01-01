-- The activity log (ADR-0131): triggers that write it, and one backfill from
-- the rows that survive. Every time is stored in UTC, as every other one is.
CREATE FUNCTION record_activity(
	p_type activity_event_type,
	p_sport text,
	p_user_id uuid,
	p_game_id uuid,
	p_match_id uuid,
	p_group_id uuid,
	p_team_id uuid,
	p_data jsonb,
	p_at timestamp
) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
	-- A player merge moves rows between two records of one person.
	IF current_setting('temba.skip_activity', true) = 'on' THEN
		RETURN;
	END IF;
	-- Gone already when the row goes with its player.
	IF p_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "user" WHERE id = p_user_id) THEN
		RETURN;
	END IF;
	INSERT INTO activity_events (type, sport, user_id, game_id, match_id, group_id, team_id, data, created_at)
	VALUES (p_type, p_sport::group_sport, p_user_id, p_game_id, p_match_id, p_group_id, p_team_id, p_data, p_at);
END $$;--> statement-breakpoint
CREATE FUNCTION activity_on_user() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	PERFORM record_activity('signup', NULL, NEW.id, NULL, NULL, NULL, NULL, '{}'::jsonb,
		CASE WHEN TG_OP = 'INSERT' THEN NEW.created_at ELSE coalesce(NEW.claimed_at, now() AT TIME ZONE 'utc') END);
	RETURN NULL;
END $$;--> statement-breakpoint
CREATE FUNCTION activity_on_game() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP = 'INSERT' THEN
		PERFORM record_activity('game_created', NEW.sport::text, NEW.created_by, NEW.id, NULL, NEW.group_id, NULL,
			jsonb_build_object('format', NEW.format), NEW.created_at);
		RETURN NULL;
	END IF;
	IF OLD.cancelled_at IS NULL AND NEW.cancelled_at IS NOT NULL THEN
		PERFORM record_activity('game_cancelled', NEW.sport::text, NULL, NEW.id, NULL, NEW.group_id, NULL,
			jsonb_build_object('format', NEW.format), NEW.cancelled_at);
	END IF;
	IF NEW.format <> 'friendly_game' THEN
		IF OLD.draw_posted_at IS NULL AND NEW.draw_posted_at IS NOT NULL THEN
			PERFORM record_activity('tournament_updated', NEW.sport::text, NULL, NEW.id, NULL, NEW.group_id, NULL,
				jsonb_build_object('update', 'draw_posted'), NEW.draw_posted_at);
		END IF;
		IF OLD.final_order_posted_at IS NULL AND NEW.final_order_posted_at IS NOT NULL THEN
			PERFORM record_activity('tournament_updated', NEW.sport::text, NULL, NEW.id, NULL, NEW.group_id, NULL,
				jsonb_build_object('update', 'final_order_posted'), NEW.final_order_posted_at);
		END IF;
		IF OLD.registration_closed_at IS NULL AND NEW.registration_closed_at IS NOT NULL THEN
			PERFORM record_activity('tournament_updated', NEW.sport::text, NULL, NEW.id, NULL, NEW.group_id, NULL,
				jsonb_build_object('update', 'registration_closed'), NEW.registration_closed_at);
		END IF;
	END IF;
	RETURN NULL;
END $$;--> statement-breakpoint
CREATE FUNCTION activity_on_game_player() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
	player game_players%ROWTYPE;
	game games%ROWTYPE;
BEGIN
	IF TG_OP = 'INSERT' THEN player := NEW; ELSE player := OLD; END IF;
	SELECT * INTO game FROM games WHERE id = player.game_id;
	IF FOUND AND player.user_id IS NOT NULL THEN
		IF TG_OP = 'INSERT' THEN
			PERFORM record_activity('game_joined', game.sport::text, player.user_id, game.id, NULL, game.group_id, NULL,
				'{}'::jsonb, player.created_at);
		ELSE
			PERFORM record_activity('game_left', game.sport::text, player.user_id, game.id, NULL, game.group_id, NULL,
				'{}'::jsonb, now() AT TIME ZONE 'utc');
		END IF;
	END IF;
	RETURN NULL;
END $$;--> statement-breakpoint
CREATE FUNCTION activity_on_score_entry() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
	game games%ROWTYPE;
	previous jsonb;
	added boolean;
BEGIN
	SELECT games.* INTO game FROM games JOIN matches ON matches.game_id = games.id WHERE matches.id = NEW.match_id;
	SELECT sets INTO previous FROM match_score_entries
		WHERE match_id = NEW.match_id AND id <> NEW.id AND created_at <= NEW.created_at
		ORDER BY created_at DESC, id DESC LIMIT 1;
	-- A Set added to the ones before it is the same score being entered.
	added := previous IS NULL OR previous = '[]'::jsonb OR previous = (
		SELECT jsonb_agg(element ORDER BY position)
		FROM jsonb_array_elements(NEW.sets) WITH ORDINALITY AS entered (element, position)
		WHERE position <= jsonb_array_length(previous)
	);
	PERFORM record_activity(
		CASE WHEN added IS TRUE THEN 'score_added' ELSE 'score_edited' END::activity_event_type,
		game.sport::text, NEW.entered_by_user_id, game.id, NEW.match_id, game.group_id, NULL,
		CASE WHEN added IS TRUE THEN jsonb_build_object('after', NEW.sets)
			ELSE jsonb_build_object('before', previous, 'after', NEW.sets) END,
		NEW.created_at);
	RETURN NULL;
END $$;--> statement-breakpoint
CREATE FUNCTION activity_on_rating_event() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
	event rating_events%ROWTYPE;
	game games%ROWTYPE;
BEGIN
	IF TG_OP = 'INSERT' THEN event := NEW; ELSE event := OLD; END IF;
	SELECT games.* INTO game FROM games JOIN matches ON matches.game_id = games.id WHERE matches.id = event.match_id;
	IF TG_OP = 'INSERT' THEN
		PERFORM record_activity('rating_changed', event.sport::text, event.user_id, game.id, event.match_id, game.group_id, NULL,
			jsonb_build_object('source', 'match', 'muBefore', event.mu_before, 'muAfter', event.mu_after), event.created_at);
	ELSE
		PERFORM record_activity('rating_changed', event.sport::text, event.user_id, game.id, event.match_id, game.group_id, NULL,
			jsonb_build_object('source', 'taken_back', 'muBefore', event.mu_after, 'muAfter', event.mu_before),
			now() AT TIME ZONE 'utc');
	END IF;
	RETURN NULL;
END $$;--> statement-breakpoint
CREATE FUNCTION activity_on_level_override() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	PERFORM record_activity('rating_changed', NEW.sport::text, NEW.user_id, NULL, NULL, NEW.group_id, NULL,
		jsonb_build_object('source', 'set_by_hand', 'muBefore', CASE WHEN NEW.had_rating THEN NEW.mu_before END, 'muAfter', NEW.mu_after),
		NEW.created_at);
	RETURN NULL;
END $$;--> statement-breakpoint
CREATE FUNCTION activity_on_place_award() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
	game games%ROWTYPE;
BEGIN
	SELECT * INTO game FROM games WHERE id = NEW.game_id;
	PERFORM record_activity('rating_changed', NEW.sport::text, NEW.user_id, NEW.game_id, NULL, game.group_id, NULL,
		jsonb_build_object('source', 'place_award', 'muBefore', NEW.mu_before, 'muAfter', NEW.mu_after), NEW.created_at);
	RETURN NULL;
END $$;--> statement-breakpoint
CREATE FUNCTION activity_on_level_check() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
	result level_check_results%ROWTYPE;
	game games%ROWTYPE;
BEGIN
	IF TG_OP = 'INSERT' THEN result := NEW; ELSE result := OLD; END IF;
	IF result.mu_before = result.mu_after THEN
		RETURN NULL;
	END IF;
	SELECT games.* INTO game FROM games JOIN matches ON matches.game_id = games.id WHERE matches.id = result.match_id;
	IF TG_OP = 'INSERT' THEN
		PERFORM record_activity('rating_changed', result.sport::text, result.user_id, game.id, result.match_id, game.group_id, NULL,
			jsonb_build_object('source', 'level_check', 'muBefore', result.mu_before, 'muAfter', result.mu_after), result.created_at);
	ELSE
		PERFORM record_activity('rating_changed', result.sport::text, result.user_id, game.id, result.match_id, game.group_id, NULL,
			jsonb_build_object('source', 'taken_back', 'muBefore', result.mu_after, 'muAfter', result.mu_before),
			now() AT TIME ZONE 'utc');
	END IF;
	RETURN NULL;
END $$;--> statement-breakpoint
CREATE FUNCTION activity_on_group() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP = 'INSERT' THEN
		PERFORM record_activity('group_created', coalesce(NEW.sport::text, 'padel'), NEW.created_by, NULL, NULL, NEW.id, NULL,
			jsonb_build_object('name', NEW.name), NEW.created_at);
	ELSIF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
		PERFORM record_activity('group_deleted', coalesce(NEW.sport::text, 'padel'), NEW.deleted_by, NULL, NULL, NEW.id, NULL,
			jsonb_build_object('name', NEW.name), NEW.deleted_at);
	END IF;
	RETURN NULL;
END $$;--> statement-breakpoint
CREATE FUNCTION activity_on_group_member() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
	member group_members%ROWTYPE;
	parent groups%ROWTYPE;
BEGIN
	IF TG_OP = 'INSERT' THEN member := NEW; ELSE member := OLD; END IF;
	SELECT * INTO parent FROM groups WHERE id = member.group_id;
	IF FOUND THEN
		IF TG_OP = 'INSERT' THEN
			PERFORM record_activity('group_joined', coalesce(parent.sport::text, 'padel'), member.user_id, NULL, NULL, parent.id, NULL,
				jsonb_build_object('name', parent.name), member.created_at);
		ELSE
			PERFORM record_activity('group_left', coalesce(parent.sport::text, 'padel'), member.user_id, NULL, NULL, parent.id, NULL,
				jsonb_build_object('name', parent.name), now() AT TIME ZONE 'utc');
		END IF;
	END IF;
	RETURN NULL;
END $$;--> statement-breakpoint
CREATE FUNCTION activity_on_team() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP = 'INSERT' THEN
		PERFORM record_activity('team_created', NEW.sport::text, NEW.created_by, NULL, NULL, NEW.group_id, NEW.id,
			jsonb_build_object('name', NEW.name), NEW.created_at);
	ELSE
		PERFORM record_activity('team_dissolved', OLD.sport::text, OLD.created_by, NULL, NULL, OLD.group_id, OLD.id,
			jsonb_build_object('name', OLD.name), now() AT TIME ZONE 'utc');
	END IF;
	RETURN NULL;
END $$;--> statement-breakpoint
INSERT INTO activity_events (type, user_id, created_at)
SELECT 'signup', id, coalesce(claimed_at, created_at) FROM "user"
WHERE guest_at IS NULL AND (added_at IS NULL OR claimed_at IS NOT NULL);--> statement-breakpoint
INSERT INTO activity_events (type, sport, user_id, game_id, group_id, data, created_at)
SELECT 'game_created', sport::text::group_sport, created_by, id, group_id, jsonb_build_object('format', format), created_at FROM games;--> statement-breakpoint
INSERT INTO activity_events (type, sport, game_id, group_id, data, created_at)
SELECT 'game_cancelled', sport::text::group_sport, id, group_id, jsonb_build_object('format', format), cancelled_at
FROM games WHERE cancelled_at IS NOT NULL;--> statement-breakpoint
INSERT INTO activity_events (type, sport, game_id, group_id, data, created_at)
SELECT 'tournament_updated', sport::text::group_sport, games.id, group_id, jsonb_build_object('update', step.name), step.at
FROM games CROSS JOIN LATERAL (VALUES
	('draw_posted', draw_posted_at),
	('final_order_posted', final_order_posted_at),
	('registration_closed', registration_closed_at)
) AS step (name, at)
WHERE format <> 'friendly_game' AND step.at IS NOT NULL;--> statement-breakpoint
INSERT INTO activity_events (type, sport, user_id, game_id, group_id, created_at)
SELECT 'game_joined', games.sport::text::group_sport, game_players.user_id, games.id, games.group_id, game_players.created_at
FROM game_players JOIN games ON games.id = game_players.game_id WHERE game_players.user_id IS NOT NULL;--> statement-breakpoint
INSERT INTO activity_events (type, sport, user_id, game_id, match_id, group_id, data, created_at)
SELECT 'rating_changed', rating_events.sport, rating_events.user_id, games.id, matches.id, games.group_id,
	jsonb_build_object('source', 'match', 'muBefore', mu_before, 'muAfter', mu_after), rating_events.created_at
FROM rating_events JOIN matches ON matches.id = rating_events.match_id JOIN games ON games.id = matches.game_id;--> statement-breakpoint
INSERT INTO activity_events (type, sport, user_id, group_id, data, created_at)
SELECT 'rating_changed', sport, user_id, group_id,
	jsonb_build_object('source', 'set_by_hand', 'muBefore', CASE WHEN had_rating THEN mu_before END, 'muAfter', mu_after), created_at
FROM level_overrides;--> statement-breakpoint
INSERT INTO activity_events (type, sport, user_id, game_id, group_id, data, created_at)
SELECT 'rating_changed', king_place_awards.sport, user_id, games.id, games.group_id,
	jsonb_build_object('source', 'place_award', 'muBefore', mu_before, 'muAfter', mu_after), king_place_awards.created_at
FROM king_place_awards JOIN games ON games.id = king_place_awards.game_id;--> statement-breakpoint
INSERT INTO activity_events (type, sport, user_id, game_id, match_id, group_id, data, created_at)
SELECT 'rating_changed', level_check_results.sport, user_id, games.id, matches.id, games.group_id,
	jsonb_build_object('source', 'level_check', 'muBefore', mu_before, 'muAfter', mu_after), level_check_results.created_at
FROM level_check_results JOIN matches ON matches.id = level_check_results.match_id JOIN games ON games.id = matches.game_id
WHERE mu_before <> mu_after;--> statement-breakpoint
INSERT INTO activity_events (type, sport, user_id, group_id, data, created_at)
SELECT 'group_created', coalesce(sport, 'padel'), created_by, id, jsonb_build_object('name', name), created_at FROM groups;--> statement-breakpoint
INSERT INTO activity_events (type, sport, user_id, group_id, data, created_at)
SELECT 'group_deleted', coalesce(sport, 'padel'), deleted_by, id, jsonb_build_object('name', name), deleted_at
FROM groups WHERE deleted_at IS NOT NULL;--> statement-breakpoint
INSERT INTO activity_events (type, sport, user_id, group_id, data, created_at)
SELECT 'group_joined', coalesce(groups.sport, 'padel'), user_id, groups.id, jsonb_build_object('name', groups.name), group_members.created_at
FROM group_members JOIN groups ON groups.id = group_members.group_id;--> statement-breakpoint
INSERT INTO activity_events (type, sport, user_id, group_id, team_id, data, created_at)
SELECT 'team_created', sport, created_by, group_id, id, jsonb_build_object('name', name), created_at FROM teams;--> statement-breakpoint
CREATE TRIGGER activity_on_score_entry AFTER INSERT ON match_score_entries FOR EACH ROW EXECUTE FUNCTION activity_on_score_entry();--> statement-breakpoint
-- The first line of a Match's score history is the score it holds today.
INSERT INTO match_score_entries (match_id, sets, source, created_at)
SELECT matches.id, jsonb_agg(jsonb_build_array(slot_1_games_won, slot_2_games_won) ORDER BY set_number), 'before_tracking',
	coalesce(matches.completed_at, max(match_sets.updated_at))
FROM matches JOIN match_sets ON match_sets.match_id = matches.id
WHERE slot_1_games_won IS NOT NULL AND slot_2_games_won IS NOT NULL
GROUP BY matches.id;--> statement-breakpoint
CREATE TRIGGER activity_on_user_insert AFTER INSERT ON "user" FOR EACH ROW
WHEN (NEW.clerk_id IS NOT NULL) EXECUTE FUNCTION activity_on_user();--> statement-breakpoint
CREATE TRIGGER activity_on_user_claim AFTER UPDATE OF clerk_id ON "user" FOR EACH ROW
WHEN (OLD.clerk_id IS NULL AND NEW.clerk_id IS NOT NULL) EXECUTE FUNCTION activity_on_user();--> statement-breakpoint
CREATE TRIGGER activity_on_game AFTER INSERT OR UPDATE OF cancelled_at, draw_posted_at, final_order_posted_at, registration_closed_at ON games
FOR EACH ROW EXECUTE FUNCTION activity_on_game();--> statement-breakpoint
CREATE TRIGGER activity_on_game_player AFTER INSERT OR DELETE ON game_players FOR EACH ROW EXECUTE FUNCTION activity_on_game_player();--> statement-breakpoint
CREATE TRIGGER activity_on_rating_event AFTER INSERT OR DELETE ON rating_events FOR EACH ROW EXECUTE FUNCTION activity_on_rating_event();--> statement-breakpoint
CREATE TRIGGER activity_on_level_override AFTER INSERT ON level_overrides FOR EACH ROW EXECUTE FUNCTION activity_on_level_override();--> statement-breakpoint
CREATE TRIGGER activity_on_place_award AFTER INSERT ON king_place_awards FOR EACH ROW EXECUTE FUNCTION activity_on_place_award();--> statement-breakpoint
CREATE TRIGGER activity_on_level_check AFTER INSERT OR DELETE ON level_check_results FOR EACH ROW EXECUTE FUNCTION activity_on_level_check();--> statement-breakpoint
CREATE TRIGGER activity_on_group AFTER INSERT OR UPDATE OF deleted_at ON groups FOR EACH ROW EXECUTE FUNCTION activity_on_group();--> statement-breakpoint
CREATE TRIGGER activity_on_group_member AFTER INSERT OR DELETE ON group_members FOR EACH ROW EXECUTE FUNCTION activity_on_group_member();--> statement-breakpoint
CREATE TRIGGER activity_on_team AFTER INSERT OR DELETE ON teams FOR EACH ROW EXECUTE FUNCTION activity_on_team();--> statement-breakpoint
CREATE FUNCTION refuse_admin_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	RAISE EXCEPTION 'The admin audit log is append-only';
END $$;--> statement-breakpoint
CREATE TRIGGER admin_audit_log_append_only BEFORE UPDATE OR DELETE ON admin_audit_log FOR EACH ROW EXECUTE FUNCTION refuse_admin_audit_change();--> statement-breakpoint
INSERT INTO tracking_starts (key, started_at)
SELECT key, now() AT TIME ZONE 'utc' FROM (VALUES ('app_opens'), ('activity_log'), ('score_history')) AS starts (key);
