import { describe, expect, it } from "vitest";

import {
  notificationEmailDestination,
  renderNotificationEmail,
  type NotificationEmailInput,
} from "./render";

const ORIGIN = "https://temba.example";
const GROUP = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Night Crew",
};
const GAME = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Thursday Padel",
  format: "friendly_game",
  windowStart: new Date("2026-10-08T17:00:00.000Z"),
};
const OMAR = { id: "u-omar", name: "Omar Aziz", image: null };
const SARA = { id: "u-sara", name: "Sara Khalil", image: null };

function item(
  overrides: Partial<NotificationEmailInput> &
    Pick<NotificationEmailInput, "type">,
): NotificationEmailInput {
  return {
    audience: "admin",
    viaWaitlist: false,
    gameCount: null,
    actor: OMAR,
    partner: null,
    team: null,
    group: null,
    challenge: null,
    game: null,
    levelSet: null,
    tier: null,
    ovrMove: null,
    levelCheckMove: null,
    placeAward: null,
    dispute: null,
    levelDispute: null,
    ...overrides,
  };
}

function render(input: NotificationEmailInput, locale: "en" | "ar" = "en") {
  const email = renderNotificationEmail(input, locale, ORIGIN);
  if (!email) {
    throw new Error("Expected an email");
  }
  return email;
}

describe("renderNotificationEmail", () => {
  it("emails a Group join with the names in bold and a button to the Group", () => {
    const email = render(item({ type: "group_member_joined", group: GROUP }));

    expect(email.subject).toBe("Omar Aziz joined Night Crew");
    expect(email.html).toContain(
      "<strong>Omar Aziz</strong> joined <strong>Night Crew</strong>",
    );
    expect(email.html).toContain(
      `href="${ORIGIN}/dashboard/groups/${GROUP.id}"`,
    );
    expect(email.html).toContain(">Open the Group<");
    expect(email.html).toContain(`href="${ORIGIN}/dashboard/you/settings"`);
    expect(email.html).toContain("Manage Email notifications in Settings");
    expect(email.html).toContain('lang="en" dir="ltr"');
    expect(email.text).toContain("Omar Aziz joined Night Crew");
    expect(email.text).toContain(
      `Open the Group: ${ORIGIN}/dashboard/groups/${GROUP.id}`,
    );
    expect(email.text).toContain(`${ORIGIN}/dashboard/you/settings`);
  });

  it("names the Group on a Group Game and links the Game", () => {
    const email = render(
      item({ type: "game_player_joined", game: GAME, group: GROUP }),
    );

    expect(email.subject).toBe("Omar Aziz joined Thursday Padel");
    expect(email.html).toContain("In Night Crew");
    expect(email.html).toContain(`href="${ORIGIN}/dashboard/games/${GAME.id}"`);
    expect(email.html).toContain(">Open the Game<");
    expect(email.text).toContain("In Night Crew");
  });

  it("leaves the Group line off a Game without a Group", () => {
    const email = render(item({ type: "game_player_joined", game: GAME }));
    expect(email.html).not.toContain("In ");
    expect(email.text).not.toContain("In ");
  });

  it("reads the Waitlist join and the leave with a partner as the app does", () => {
    const waitlisted = render(
      item({ type: "game_player_joined", game: GAME, viaWaitlist: true }),
    );
    expect(waitlisted.subject).toBe(
      "Omar Aziz came off the Waitlist into Thursday Padel",
    );

    const left = render(
      item({ type: "game_player_left", game: GAME, partner: SARA }),
    );
    expect(left.subject).toBe(
      "Omar Aziz left Thursday Padel. Sara Khalil was removed with them",
    );
    expect(left.html).toContain("<strong>Sara Khalil</strong> was removed");
  });

  it("carries the subline where the type has one", () => {
    const admin = render(item({ type: "game_finished", game: GAME }));
    expect(admin.subject).toBe("Thursday Padel has finished");
    expect(admin.html).toContain("Every Match is in.");
    expect(admin.text).toContain("Every Match is in.");

    const player = render(
      item({ type: "game_finished", audience: "player", game: GAME }),
    );
    expect(player.html).toContain("See your results.");

    const seated = render(
      item({
        type: "game_seated_by_organizer",
        audience: "player",
        game: GAME,
      }),
    );
    expect(seated.subject).toBe("Omar Aziz added you to Thursday Padel");
    expect(seated.html).not.toContain('<p style="margin:0 0 8px;"></p>');
  });

  it("sends a move to the Waitlist to the Game page", () => {
    const email = render(
      item({ type: "game_moved_to_waitlist", audience: "player", game: GAME }),
    );
    expect(email.subject).toBe(
      "Omar Aziz lowered the players on Thursday Padel. You're on the Waitlist and get your spot back when one opens",
    );
    expect(email.html).toContain(`href="${ORIGIN}/dashboard/games/${GAME.id}"`);
  });

  it("sends the Organizer to rate the game when ratings open", () => {
    const email = render(
      item({ type: "performance_ratings_open", actor: null, game: GAME }),
    );
    expect(email.subject).toBe("Rate the players of Thursday Padel");
    expect(email.html).toContain(
      `href="${ORIGIN}/dashboard/games/${GAME.id}/rate"`,
    );
  });

  it("sends an admin to the payments list when a player says they paid", () => {
    const email = render(
      item({ type: "game_payment_claimed", audience: "admin", game: GAME }),
    );
    expect(email.html).toContain(
      `href="${ORIGIN}/dashboard/games/${GAME.id}/payments"`,
    );
  });

  it("sends a player to the Game once ratings close", () => {
    const email = render(
      item({
        type: "performance_ratings_closed",
        audience: "player",
        actor: null,
        game: GAME,
        tier: {
          bandAfter: "kanaad",
          pointsBefore: 1201,
          pointsAfter: 1219,
          delta: 18,
          reason: null,
          note: null,
        },
      }),
    );
    expect(email.subject).toBe("Ratings are in for Thursday Padel");
    expect(email.html).toContain(`href="${ORIGIN}/dashboard/games/${GAME.id}"`);
  });

  it("sends a player to the Game once ratings close on a Game with no Group", () => {
    const email = render(
      item({
        type: "performance_ratings_closed",
        audience: "player",
        actor: null,
        game: GAME,
        ovrMove: { before: 74.2, after: 75 },
      }),
    );
    expect(email.subject).toBe("Ratings are in for Thursday Padel");
    expect(email.text).toContain("OVR +0.8, now 75.");
    expect(email.text).not.toContain("rated");
    expect(email.html).toContain(`href="${ORIGIN}/dashboard/games/${GAME.id}"`);
  });

  it("tells a player what a King of the court place moved, and opens the Game", () => {
    const email = render(
      item({
        type: "king_place_awarded",
        audience: "player",
        actor: null,
        game: GAME,
        placeAward: { finalPlace: 1, levelBefore: "3.40", levelAfter: "3.55" },
      }),
    );
    expect(email.subject).toBe(
      "Finishing 1st in Thursday Padel moved your Level",
    );
    expect(email.text).toContain("Level 3.40 to 3.55.");
    expect(email.html).toContain(`href="${ORIGIN}/dashboard/games/${GAME.id}"`);
  });

  it("sends changed teams to the Game page", () => {
    const email = render(
      item({ type: "game_team_changed", audience: "player", game: GAME }),
    );
    expect(email.subject).toBe(
      "Omar Aziz changed the teams on Thursday Padel. See where you play now",
    );
    expect(email.html).toContain(`href="${ORIGIN}/dashboard/games/${GAME.id}"`);
  });

  it("sends a changed side to the Game page", () => {
    const email = render(
      item({ type: "game_side_changed", audience: "player", game: GAME }),
    );
    expect(email.html).toContain(`href="${ORIGIN}/dashboard/games/${GAME.id}"`);
  });

  it("emails an adjusted Level without the setter, with a button to Rating history", () => {
    const email = render(
      item({
        type: "level_set",
        audience: "player",
        group: GROUP,
        levelSet: { level: "3.5", levelBand: "B2", sport: "padel" },
      }),
    );
    expect(email.subject).toMatch(
      /^Your Level was adjusted to .*3\.5 based on your performance$/,
    );
    expect(email.subject).not.toContain("Omar");
    expect(email.html).toContain(
      `href="${ORIGIN}/dashboard/you/ratings/history?sport=padel"`,
    );
    expect(email.text).toContain("You can dispute it.");
  });

  it("emails an adjusted football Level as OVR, with no band", () => {
    const email = render(
      item({
        type: "level_set",
        audience: "player",
        group: GROUP,
        levelSet: { level: "72", levelBand: "C1", sport: "football" },
      }),
    );
    expect(email.subject).toBe(
      "Your Level was adjusted to OVR 72 based on your performance",
    );
    expect(email.text).not.toContain("C+");
  });

  it("sends a raised Level dispute to Operator disputes", () => {
    const email = render(
      item({
        type: "level_dispute_raised",
        audience: "admin",
        levelSet: { level: "3.5", levelBand: "B2", sport: "padel" },
        levelDispute: { status: "open", note: "Too high" },
      }),
    );
    expect(email.subject).toMatch(/^Omar Aziz disputed their Level adjustment/);
    expect(email.html).toContain(
      `href="${ORIGIN}/dashboard/operator/disputes"`,
    );
  });

  it("sends the linked history to the Games hub History tab", () => {
    const email = render(
      item({
        type: "history_linked",
        audience: "player",
        actor: null,
        gameCount: 3,
      }),
    );
    expect(email.subject).toBe("We linked 3 Games played under your number");
    expect(email.html).toContain(
      `href="${ORIGIN}/dashboard/games?tab=history"`,
    );
    expect(email.html).toContain(">See your Games<");
  });

  it("sends a Team invite to My team in Maidan", () => {
    const email = render(
      item({
        type: "team_invite_received",
        audience: "player",
        team: { id: "t-gooz", name: "Gooz FC" },
      }),
    );
    expect(email.subject).toBe("Omar Aziz invited you to Gooz FC");
    expect(email.html).toContain(`href="${ORIGIN}/dashboard/maidan/team"`);
    expect(email.html).toContain(">Open your Teams<");
    expect(email.text).toContain("Accept or decline it in Maidan.");
  });

  it("sends an expired Challenge to Versus, Mine", () => {
    const expired = item({
      type: "challenge_expired",
      audience: "player",
      actor: null,
      team: { id: "t-gooz", name: "Gooz FC", sport: "football" },
      challenge: { id: "c-1", posted: false },
    });
    const email = render(expired);
    expect(email.subject).toBe("The challenge from Gooz FC expired");
    expect(email.html).toContain(
      `href="${ORIGIN}/dashboard/maidan/play/versus?tab=mine"`,
    );
    expect(email.html).toContain(">Open Maidan<");
    expect(email.text).toContain(
      "No proposal came in. Ask Temba for another in Maidan.",
    );
    expect(
      render({ ...expired, challenge: { id: "c-1", posted: true } }).text,
    ).toContain("No team accepted. Ask for another in Maidan.");
  });

  it("sends a Proposal received, declined or expired to the Challenge", () => {
    const email = render(
      item({
        type: "challenge_proposal_received",
        audience: "player",
        team: { id: "t-riffa", name: "Riffa Rackets", sport: "padel" },
        challenge: { id: "c-1", posted: false },
      }),
    );
    expect(email.subject).toBe(
      "Riffa Rackets proposed a time for your challenge",
    );
    expect(email.html).toContain(
      `href="${ORIGIN}/dashboard/maidan/challenges/c-1"`,
    );
    expect(email.html).toContain(">Open Maidan<");
    for (const type of [
      "challenge_proposal_declined",
      "challenge_proposal_expired",
      "challenge_proposal_passed_over",
      "challenge_rematch_nudge",
    ] as const) {
      expect(
        notificationEmailDestination({
          type,
          group: null,
          game: null,
          challenge: { id: "c-1" },
        }),
      ).toEqual({
        kind: "challenges",
        path: "/dashboard/maidan/challenges/c-1",
      });
    }
    for (const type of [
      "challenge_proposal_confirmed",
      "challenge_squad_due",
      "challenge_squad_named",
      "football_draft_shared",
      "football_draft_changed",
      "football_draft_approved",
      "football_draft_change_asked",
      "football_pick_done",
    ] as const) {
      expect(
        notificationEmailDestination({
          type,
          group: null,
          game: GAME,
          challenge: { id: "c-1" },
        }),
      ).toEqual({ kind: "game", path: `/dashboard/games/${GAME.id}` });
    }
  });

  it("sends an Operator what a Team did with its Challenge request, to the queue", () => {
    const email = render(
      item({
        type: "challenge_request_received",
        audience: "admin",
        team: { id: "t-gooz", name: "Gooz FC", sport: "football" },
      }),
    );
    expect(email.subject).toBe("Gooz FC asked for a challenge");
    expect(email.html).toContain(
      "<strong>Gooz FC</strong> asked for a challenge",
    );
    expect(email.text).toContain("Agree, suggest another time, or decline.");
    expect(email.html).toContain(
      `href="${ORIGIN}/dashboard/operator/requests"`,
    );
    expect(email.html).toContain(">Open the requests<");
    for (const type of [
      "challenge_request_received",
      "challenge_request_suggestion_accepted",
      "challenge_request_withdrawn",
    ] as const) {
      expect(
        notificationEmailDestination({ type, group: null, game: null }),
      ).toEqual({ kind: "requestQueue", path: "/dashboard/operator/requests" });
    }
  });

  it("sends a Team what Temba did with its Challenge request, to its requests", () => {
    const email = render(
      item({
        type: "challenge_request_suggested",
        audience: "player",
        actor: null,
        team: { id: "t-gooz", name: "Gooz FC", sport: "football" },
      }),
    );
    expect(email.subject).toBe("Temba suggested a new time");
    expect(email.text).toContain("Accept it or decline.");
    expect(email.html).toContain(`href="${ORIGIN}/dashboard/maidan/requests"`);
    expect(email.html).toContain(">Open your requests<");
    for (const type of [
      "challenge_request_agreed",
      "challenge_request_suggested",
      "challenge_request_declined",
      "challenge_request_expired",
    ] as const) {
      expect(
        notificationEmailDestination({ type, group: null, game: null }),
      ).toEqual({ kind: "requests", path: "/dashboard/maidan/requests" });
    }
  });

  it("sends a posted Challenge request to its Challenge, or to the requests without one", () => {
    const posted = item({
      type: "challenge_request_posted",
      audience: "player",
      actor: null,
      team: { id: "t-gooz", name: "Gooz FC", sport: "football" },
      challenge: { id: "c-1", posted: true },
    });
    const email = render(posted);
    expect(email.subject).toBe("Your challenge is posted");
    expect(email.text).toContain("Teams can accept it now.");
    expect(email.html).toContain(
      `href="${ORIGIN}/dashboard/maidan/challenges/c-1"`,
    );
    expect(email.html).toContain(">Open Maidan<");
    expect(
      notificationEmailDestination({ ...posted, challenge: null }),
    ).toEqual({ kind: "requests", path: "/dashboard/maidan/requests" });
  });

  it("reads a Challenge request email in Arabic", () => {
    const email = render(
      item({
        type: "challenge_request_agreed",
        audience: "player",
        actor: null,
        team: { id: "t-gooz", name: "Gooz FC", sport: "football" },
      }),
      "ar",
    );
    expect(email.subject).toBe("تمبا يحجز الملعب لتحديك");
    expect(email.html).toContain(">افتح طلباتك<");
    expect(email.html).toContain('dir="rtl"');
  });

  it("sends the Pick room's Notifications to the Pick room", () => {
    for (const type of [
      "football_pick_room_opened",
      "football_pick_reminder",
    ] as const) {
      expect(
        notificationEmailDestination({ type, group: null, game: GAME }),
      ).toEqual({ kind: "game", path: `/dashboard/games/${GAME.id}/pick` });
    }
  });

  it("sends a raised Match dispute to the Operator Disputes page and a decided one to the Game", () => {
    const raised = render(
      item({
        type: "match_dispute_raised",
        game: GAME,
        dispute: { status: "open", note: "It finished 4–3" },
      }),
    );
    expect(raised.html).toContain(
      `href="${ORIGIN}/dashboard/operator/disputes"`,
    );
    expect(raised.text).toContain("It finished 4–3");
    expect(
      notificationEmailDestination({
        type: "match_dispute_decided",
        group: null,
        game: GAME,
      }),
    ).toEqual({ kind: "game", path: `/dashboard/games/${GAME.id}` });
  });

  it("sends a confirmed Level to the Ratings page on its sport", () => {
    const email = render(
      item({
        type: "level_confirmed",
        audience: "player",
        actor: null,
        game: { ...GAME, sport: "football" },
      }),
    );
    expect(email.subject).toBe("Your Football Level is confirmed");
    expect(email.html).toContain(
      `href="${ORIGIN}/dashboard/you/ratings?sport=football"`,
    );
    expect(email.html).toContain("Open your ratings");
  });

  it("sends a recalculated Level to the padel Ratings page", () => {
    const email = render(
      item({
        type: "level_recalculated",
        audience: "player",
        actor: null,
        group: null,
        game: null,
      }),
    );
    expect(email.subject).toBe(
      "Your padel level was recalculated under the new level rules",
    );
    expect(email.html).toContain(
      `href="${ORIGIN}/dashboard/you/ratings?sport=padel"`,
    );
  });

  it("renders Arabic right-to-left from the Arabic catalog", () => {
    const email = render(
      item({ type: "group_member_joined", group: GROUP }),
      "ar",
    );
    expect(email.html).toContain('lang="ar" dir="rtl"');
    expect(email.html).toContain("افتح المجموعة");
    expect(email.html).toContain("text-align:right");
    expect(email.subject).toContain("انضم");
  });

  it("escapes names in the HTML and leaves the subject plain", () => {
    const email = render(
      item({
        type: "group_member_joined",
        actor: { ...OMAR, name: "<b>Omar</b> & co" },
        group: GROUP,
      }),
    );
    expect(email.subject).toBe("<b>Omar</b> & co joined Night Crew");
    expect(email.html).toContain("&lt;b&gt;Omar&lt;/b&gt; &amp; co");
    expect(email.html).not.toContain("<b>Omar</b>");
  });

  it("renders nothing the Web App would not show", () => {
    expect(
      renderNotificationEmail(
        item({ type: "group_member_joined" }),
        "en",
        ORIGIN,
      ),
    ).toBeNull();
    expect(
      renderNotificationEmail(
        item({ type: "game_finished", audience: "player" }),
        "en",
        ORIGIN,
      ),
    ).toBeNull();
    expect(
      renderNotificationEmail(
        {
          ...item({ type: "group_member_joined", group: GROUP }),
          type: "unknown" as never,
        },
        "en",
        ORIGIN,
      ),
    ).toBeNull();
    expect(
      notificationEmailDestination({
        type: "game_player_left",
        group: GROUP,
        game: null,
      }),
    ).toBeNull();
  });
});
