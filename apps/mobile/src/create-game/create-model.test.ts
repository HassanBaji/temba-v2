import { createCreateGameFixtures } from "@repo/domain/create-game-fixtures";
import { bahrainDate } from "@repo/domain/bahrain-date.test-support";
import {
  createSizeBounds,
  createSizeValue,
} from "@repo/domain/create-game-flow";
import { validateTournamentStepThree } from "@repo/domain/create-game-submit";
import { levelRangeInvertedMessage } from "@repo/domain/level-range";
import { messagesFor } from "@repo/i18n/messages";
import { describe, expect, it } from "vitest";

import {
  advance,
  continueBlocked,
  createJoinSettings,
  createReducer,
  createWindowStart,
  howPeopleJoin,
  initialCreateState,
  serverFailure,
  submitRequest,
  type CreateState,
} from "./create-model";

const NOW = bahrainDate(2026, 9, 4, 12, 0, 0);
const fixtures = createCreateGameFixtures(NOW);
const context = { now: NOW, venuesPending: false, emptyCatalog: false };

function stateAt(
  step: CreateState["step"],
  type: CreateState["type"],
  draft: CreateState["draft"],
): CreateState {
  return {
    sport: "padel",
    type,
    step,
    draft: { ...draft, day: "2026-10-09" },
    mvpMode: "vote",
    seriesId: null,
    locale: "en",
  };
}

describe("createReducer", () => {
  it("starts on the type step without a type", () => {
    const state = initialCreateState(NOW, "en", "group-friends");
    expect(state.step).toBe(1);
    expect(state.draft.groupId).toBe("group-friends");
  });

  it("goes straight to step 2 when a type card is tapped", () => {
    for (const type of ["friendly_game", "friendly_tournament"] as const) {
      const picked = createReducer(initialCreateState(NOW, "en"), {
        kind: "selectType",
        type,
      });
      expect(picked.type).toBe(type);
      expect(picked.step).toBe(2);
    }
  });

  it("keeps the draft when the same type is tapped again from step 1", () => {
    const state = stateAt(
      1,
      "friendly_tournament",
      fixtures.drafts.tournamentGroupsOnly,
    );
    const again = createReducer(state, {
      kind: "selectType",
      type: "friendly_tournament",
    });
    expect(again.step).toBe(2);
    expect(again.draft).toEqual(state.draft);
  });

  it("resets the other branch when the type changes", () => {
    const social = createReducer(initialCreateState(NOW, "en"), {
      kind: "selectType",
      type: "friendly_tournament",
    });
    const named = createReducer(social, {
      kind: "toggleNamedCourt",
      courtId: "c1",
      venueCourtCount: 4,
    });
    expect(named.draft.courtIds).toEqual(["c1"]);
    const game = createReducer(named, {
      kind: "selectType",
      type: "friendly_game",
    });
    expect(game.draft.courtIds).toEqual([]);
    const picked = createReducer(game, { kind: "setCourt", courtId: "c2" });
    const back = createReducer(picked, {
      kind: "selectType",
      type: "friendly_tournament",
    });
    expect(back.draft.courtId).toBe("none");
  });

  it("clears the Venue and Courts when the Group changes", () => {
    const state = stateAt(2, "friendly_game", fixtures.drafts.tournamentWhere);
    const next = createReducer(state, { kind: "setGroup", groupId: "other" });
    expect(next.draft.venueId).toBe("");
    expect(next.draft.courtIds).toEqual([]);
  });

  it("keeps the picked duration when the start moves in a Friendly game", () => {
    const state = stateAt(3, "friendly_game", fixtures.drafts.gameWhenFilled);
    const next = createReducer(state, { kind: "setStart", slot: "19:00" });
    expect(next.draft.startTime).toBe("19:00");
    expect(next.draft.finishTime).toBe("20:30");
  });

  it("clamps the groups count and qualifiers when the Game team count changes", () => {
    const state = stateAt(
      3,
      "friendly_tournament",
      fixtures.drafts.tournamentGroupsThenKnockout,
    );
    const next = createReducer(state, {
      kind: "setSize",
      size: 4,
      venueCourtCount: 4,
    });
    expect(next.draft.teamCount).toBe(4);
    expect(next.draft.poolCount).toBeLessThanOrEqual(2);
    expect(next.draft.qualifiersPerPool).toBeLessThanOrEqual(2);
    expect(validateTournamentStepThree(next.draft, "en")).toBeNull();
  });

  it("keeps the Level range ordered and marks it preferred", () => {
    const state = stateAt(4, "friendly_game", fixtures.drafts.gameWhenFilled);
    const lowered = createReducer(
      createReducer(state, { kind: "setLevelBound", bound: "max", value: "C" }),
      { kind: "setLevelBound", bound: "min", value: "B" },
    );
    expect(lowered.draft.levelMin).toBe("B");
    expect(lowered.draft.levelMax).toBe("B");
    expect(lowered.draft.preferLevelRange).toBe(true);
    const open = createReducer(lowered, { kind: "openLevelRange" });
    expect(open.draft.levelMin).toBe("none");
    expect(open.draft.preferLevelRange).toBe(false);
  });

  it("stops following the day once the name is edited", () => {
    const state = stateAt(
      3,
      "friendly_tournament",
      fixtures.drafts.tournamentGroupsOnly,
    );
    const next = createReducer(state, {
      kind: "setDay",
      day: "2026-10-10",
      now: NOW,
    });
    expect(next.draft.name).toBe("Friday cup");
  });

  it("sets Alone only and back through How people join", () => {
    const state = stateAt(
      4,
      "friendly_tournament",
      fixtures.drafts.tournamentGroupsOnly,
    );
    const alone = createReducer(state, {
      kind: "setHowPeopleJoin",
      mode: "alone",
    });
    expect(alone.draft).toMatchObject({
      allowSoloRegister: true,
      organizerMakesTeams: true,
    });
    expect(howPeopleJoin(alone.draft)).toBe("alone");

    const pair = createReducer(alone, {
      kind: "setHowPeopleJoin",
      mode: "pair",
    });
    expect(pair.draft).toMatchObject({
      allowSoloRegister: false,
      organizerMakesTeams: false,
    });
    expect(howPeopleJoin(pair.draft)).toBe("pair");

    const solo = createReducer(pair, {
      kind: "setHowPeopleJoin",
      mode: "solo",
    });
    expect(howPeopleJoin(solo.draft)).toBe("solo");
  });

  it("drops Alone only when the shape becomes an Americano", () => {
    const state = stateAt(
      3,
      "friendly_tournament",
      fixtures.drafts.tournamentGroupsOnly,
    );
    const alone = createReducer(state, {
      kind: "setHowPeopleJoin",
      mode: "alone",
    });
    const americano = createReducer(alone, {
      kind: "setShape",
      shape: "americano",
      venueCourtCount: 4,
    });
    expect(americano.draft.organizerMakesTeams).toBe(false);
    const rounds = createReducer(alone, {
      kind: "setShape",
      shape: "rounds",
      venueCourtCount: 4,
    });
    expect(rounds.draft.organizerMakesTeams).toBe(true);
  });
});

describe("a Social's size", () => {
  const social = (draft = fixtures.drafts.tournamentGroupsOnly) =>
    stateAt(3, "friendly_tournament", { ...draft, courtIds: [] });
  const sizeOf = (state: CreateState) =>
    createSizeValue(state.draft.tournamentShape, state.draft.teamCount);

  it.each([
    ["groups_only", "teams", 4, 32],
    ["rounds", "teams", 4, 32],
    ["knockout_only", "teams", 4, 32],
    ["groups_then_knockout", "teams", 4, 32],
    ["king_of_the_court", "teams", 4, 12],
    ["americano", "players", 8, 24],
  ] as const)("keeps %s between its bounds, in %s", (shape, unit, min, max) => {
    const shaped = createReducer(social(), {
      kind: "setShape",
      shape,
      venueCourtCount: 0,
    });
    expect(createSizeBounds(shape)).toMatchObject({ unit, min, max });
    const low = createReducer(shaped, {
      kind: "setSize",
      size: 1,
      venueCourtCount: 0,
    });
    expect(sizeOf(low)).toBe(min);
    const high = createReducer(shaped, {
      kind: "setSize",
      size: 99,
      venueCourtCount: 0,
    });
    expect(sizeOf(high)).toBe(max);
    expect(validateTournamentStepThree(low.draft, "en")).toBeNull();
    expect(validateTournamentStepThree(high.draft, "en")).toBeNull();
  });

  it("counts an Americano in players, four at a time", () => {
    const americano = createReducer(social(), {
      kind: "setShape",
      shape: "americano",
      venueCourtCount: 0,
    });
    const sized = createReducer(americano, {
      kind: "setSize",
      size: 16,
      venueCourtCount: 0,
    });
    expect(sized.draft.teamCount).toBe(8);
    expect(sizeOf(sized)).toBe(16);
  });

  it("re-clamps the size to the new format's bounds when the format changes", () => {
    const big = createReducer(social(), {
      kind: "setSize",
      size: 32,
      venueCourtCount: 0,
    });
    const king = createReducer(big, {
      kind: "setShape",
      shape: "king_of_the_court",
      venueCourtCount: 0,
    });
    expect(king.draft.teamCount).toBe(12);
    const americano = createReducer(big, {
      kind: "setShape",
      shape: "americano",
      venueCourtCount: 0,
    });
    expect(sizeOf(americano)).toBe(24);
  });

  it("keeps the Groups and qualifiers valid when the format changes the size", () => {
    const groups = createReducer(
      createReducer(social(fixtures.drafts.tournamentGroupsThenKnockout), {
        kind: "setSize",
        size: 32,
        venueCourtCount: 0,
      }),
      { kind: "setPoolCount", poolCount: 8 },
    );
    const king = createReducer(groups, {
      kind: "setShape",
      shape: "king_of_the_court",
      venueCourtCount: 0,
    });
    const back = createReducer(king, {
      kind: "setShape",
      shape: "groups_then_knockout",
      venueCourtCount: 0,
    });
    expect(back.draft.teamCount).toBe(12);
    expect(validateTournamentStepThree(back.draft, "en")).toBeNull();
  });
});

describe("naming a Social's Courts", () => {
  const VENUE_COURTS = 8;
  const twelveTeams = createReducer(
    stateAt(3, "friendly_tournament", {
      ...fixtures.drafts.tournamentGroupsOnly,
      courtIds: [],
    }),
    { kind: "setSize", size: 12, venueCourtCount: VENUE_COURTS },
  );
  const name = (state: CreateState, courtId: string, venueCourtCount: number) =>
    createReducer(state, {
      kind: "toggleNamedCourt",
      courtId,
      venueCourtCount,
    });
  const nameAll = (state: CreateState, venueCourtCount = VENUE_COURTS) =>
    Array.from({ length: 8 }, (_, index) => `c${index + 1}`).reduce(
      (current, courtId) => name(current, courtId, venueCourtCount),
      state,
    );

  it("names and un-names a Court", () => {
    const named = name(twelveTeams, "c1", VENUE_COURTS);
    expect(named.draft.courtIds).toEqual(["c1"]);
    expect(name(named, "c1", VENUE_COURTS).draft.courtIds).toEqual([]);
  });

  it("never names more Courts than the Court count", () => {
    expect(nameAll(twelveTeams).draft.courtIds).toEqual([
      "c1",
      "c2",
      "c3",
      "c4",
      "c5",
      "c6",
    ]);
  });

  it("caps the naming at the Courts a small Venue has", () => {
    expect(nameAll(twelveTeams, 3).draft.courtIds).toEqual(["c1", "c2", "c3"]);
  });

  it("drops the Courts named past the count when the size drops", () => {
    const smaller = createReducer(nameAll(twelveTeams), {
      kind: "setSize",
      size: 8,
      venueCourtCount: VENUE_COURTS,
    });
    expect(smaller.draft.courtIds).toEqual(["c1", "c2", "c3", "c4"]);
  });

  it("drops them when a new format needs fewer Courts", () => {
    const big = createReducer(twelveTeams, {
      kind: "setSize",
      size: 16,
      venueCourtCount: VENUE_COURTS,
    });
    const king = createReducer(nameAll(big), {
      kind: "setShape",
      shape: "king_of_the_court",
      venueCourtCount: VENUE_COURTS,
    });
    expect(king.draft.teamCount).toBe(12);
    expect(king.draft.courtIds).toHaveLength(6);
  });

  it("keeps every named Court when the size grows", () => {
    const named = name(
      name(twelveTeams, "c1", VENUE_COURTS),
      "c2",
      VENUE_COURTS,
    );
    const bigger = createReducer(named, {
      kind: "setSize",
      size: 16,
      venueCourtCount: VENUE_COURTS,
    });
    expect(bigger.draft.courtIds).toEqual(["c1", "c2"]);
  });

  it("forgets the named Courts when the Venue changes", () => {
    const named = name(twelveTeams, "c1", VENUE_COURTS);
    expect(
      createReducer(named, { kind: "setVenue", venueId: "venue-riffa" }).draft
        .courtIds,
    ).toEqual([]);
  });

  it("sends the named Courts, and none when none is named", () => {
    const named = submitRequest(
      { ...name(twelveTeams, "c1", VENUE_COURTS), step: 4 },
      NOW,
      true,
    );
    expect(
      named.ok &&
        named.request.kind === "friendly_tournament" &&
        named.request.input.courtIds,
    ).toEqual(["c1"]);
    const unnamed = submitRequest({ ...twelveTeams, step: 4 }, NOW, true);
    expect(unnamed.ok).toBe(true);
    expect(unnamed.ok && "courtIds" in unnamed.request.input).toBe(false);
  });
});

describe("advance", () => {
  it("stays on step 1 until a type card is tapped", () => {
    expect(advance(initialCreateState(NOW, "en"), context)).toEqual({
      moved: false,
      errors: {},
    });
  });

  it("asks for a Group, then a Venue", () => {
    const state = stateAt(2, "friendly_game", fixtures.drafts.emptyGame);
    expect(advance(state, context)).toEqual({
      moved: false,
      errors: { groupId: "Pick a Group" },
    });
    const withGroup = createReducer(state, { kind: "setGroup", groupId: "g" });
    expect(advance(withGroup, context)).toEqual({
      moved: false,
      errors: { venueId: "Pick a Venue" },
    });
  });

  it("shows the refused Group message over the generic one", () => {
    const state = stateAt(2, "friendly_game", fixtures.drafts.emptyGame);
    expect(
      advance(state, {
        ...context,
        groupFieldError: "You cannot create a Game in that Group.",
      }),
    ).toEqual({
      moved: false,
      errors: { groupId: "You cannot create a Game in that Group." },
    });
  });

  it("holds on Where while Venues load or the catalog is empty", () => {
    const state = stateAt(2, "friendly_game", fixtures.drafts.gameWhereFilled);
    expect(advance(state, { ...context, venuesPending: true })).toEqual({
      moved: false,
      errors: {},
    });
    expect(advance(state, { ...context, emptyCatalog: true })).toEqual({
      moved: false,
      errors: {},
    });
  });

  it("asks a Social for its Group, its Venue, then its day, start and finish on step 2", () => {
    const filled = stateAt(
      2,
      "friendly_tournament",
      fixtures.drafts.tournamentGroupsOnly,
    );
    const moved = advance(filled, context);
    expect(moved.moved && moved.state.step).toBe(3);

    const blocked = (draft: Partial<CreateState["draft"]>) =>
      advance({ ...filled, draft: { ...filled.draft, ...draft } }, context);
    expect(blocked({ groupId: "" })).toEqual({
      moved: false,
      errors: { groupId: "Pick a Group" },
    });
    expect(blocked({ venueId: "" })).toEqual({
      moved: false,
      errors: { venueId: "Pick a Venue" },
    });
    expect(blocked({ startTime: "" })).toEqual({
      moved: false,
      errors: { windowStart: "Pick a start time" },
    });
  });

  it("refuses a Social's step 2 without a finish", () => {
    const state = stateAt(2, "friendly_tournament", {
      ...fixtures.drafts.tournamentGroupsOnly,
      finishTime: "",
    });
    expect(advance(state, context)).toEqual({
      moved: false,
      errors: { windowEnd: "Pick a finish time" },
    });
  });

  it("does not ask a Friendly game for its times on step 2", () => {
    const state = stateAt(2, "friendly_game", fixtures.drafts.gameWhereFilled);
    const moved = advance(state, context);
    expect(moved.moved && moved.state.step).toBe(3);
  });

  it("names no Court and still moves on from a Social's step 3", () => {
    const state = stateAt(3, "friendly_tournament", {
      ...fixtures.drafts.tournamentGroupsOnly,
      courtIds: [],
    });
    const moved = advance(state, context);
    expect(moved.moved && moved.state.step).toBe(4);
  });

  it("passes a Social's step 3 with the Game length not set, and does not send it", () => {
    const state = stateAt(3, "friendly_tournament", {
      ...fixtures.drafts.tournamentGroupsOnly,
      matchMinutes: "",
    });
    const moved = advance(state, context);
    expect(moved.moved && moved.state.step).toBe(4);
    const result = submitRequest({ ...state, step: 4 }, NOW, true);
    expect(result.ok).toBe(true);
    expect(result.ok && "matchMinutes" in result.request.input).toBe(false);
    expect(result.ok && "roundCount" in result.request.input).toBe(false);
  });

  it("sends a Game length that is set and refuses one that is not a length", () => {
    const state = stateAt(3, "friendly_tournament", {
      ...fixtures.drafts.tournamentGroupsOnly,
      matchMinutes: "45",
    });
    const result = submitRequest({ ...state, step: 4 }, NOW, true);
    expect(
      result.ok &&
        result.request.kind === "friendly_tournament" &&
        result.request.input.matchMinutes,
    ).toBe(45);
    const typed = createReducer(state, {
      kind: "setMatchMinutes",
      minutes: "7",
    });
    const refused = advance(typed, context);
    expect(refused.moved).toBe(false);
    expect(!refused.moved && Object.keys(refused.errors)).toEqual([
      "matchMinutes",
    ]);
  });

  it("validates the tournament groups count on the format step", () => {
    const state = stateAt(
      3,
      "friendly_tournament",
      fixtures.drafts.teamCountDoesNotFit,
    );
    expect(advance(state, context)).toEqual({
      moved: false,
      errors: { poolCount: "Pick a groups count" },
    });
  });

  it("asks for a start time on the When step", () => {
    const state = stateAt(3, "friendly_game", fixtures.drafts.gameWhereFilled);
    const result = advance(state, context);
    expect(result.moved).toBe(false);
  });

  it("reads Arabic", () => {
    const state = {
      ...stateAt(2, "friendly_game", fixtures.drafts.emptyGame),
      locale: "ar" as const,
    };
    expect(advance(state, context)).toEqual({
      moved: false,
      errors: { groupId: messagesFor("ar").createGame.validation.pickGroup },
    });
  });
});

describe("continueBlocked", () => {
  it("blocks step 2 until a Group is picked, in both branches", () => {
    for (const type of ["friendly_game", "friendly_tournament"] as const) {
      expect(continueBlocked(stateAt(2, type, fixtures.drafts.emptyGame))).toBe(
        true,
      );
      expect(
        continueBlocked(stateAt(2, type, fixtures.drafts.gameWhereFilled)),
      ).toBe(false);
    }
  });

  it("leaves step 2 open without a Venue so advance can name the field", () => {
    const draft = { ...fixtures.drafts.gameWhereFilled, venueId: "" };
    expect(continueBlocked(stateAt(2, "friendly_game", draft))).toBe(false);
  });

  it("never blocks steps 3 and 4, in both branches", () => {
    for (const type of ["friendly_game", "friendly_tournament"] as const) {
      for (const step of [3, 4] as const) {
        expect(
          continueBlocked(stateAt(step, type, fixtures.drafts.emptyGame)),
        ).toBe(false);
      }
    }
  });
});

describe("submitRequest", () => {
  it("builds a Friendly game request", () => {
    const result = submitRequest(
      stateAt(4, "friendly_game", fixtures.drafts.gameReview),
      NOW,
      true,
    );
    expect(result.ok && result.request.kind).toBe("friendly_game");
    if (result.ok && result.request.kind === "friendly_game") {
      expect("rated" in result.request.input).toBe(false);
    }
  });

  it.each(["friendly_game", "friendly_tournament"] as const)(
    "sends rated false once Unrated is picked for a %s",
    (type) => {
      const draft =
        type === "friendly_game"
          ? fixtures.drafts.gameReview
          : fixtures.drafts.tournamentGroupsOnly;
      const unrated = createReducer(stateAt(4, type, draft), {
        kind: "setRated",
        rated: false,
      });
      expect(unrated.draft.rated).toBe(false);
      const result = submitRequest(unrated, NOW, false);
      expect(result.ok).toBe(true);
      if (result.ok && result.request.kind !== "football_game") {
        expect(result.request.input.rated).toBe(false);
      }
    },
  );

  it.each(["friendly_game", "friendly_tournament"] as const)(
    "sends a picked Gender tag with a %s and nothing once it is cleared",
    (type) => {
      const draft =
        type === "friendly_game"
          ? fixtures.drafts.gameReview
          : fixtures.drafts.tournamentGroupsOnly;
      const tagged = createReducer(stateAt(4, type, draft), {
        kind: "setGenderTag",
        genderTag: "women",
      });
      expect(tagged.draft.genderTag).toBe("women");
      const sent = submitRequest(tagged, NOW, false);
      expect(sent.ok && sent.request.input.genderTag).toBe("women");

      const cleared = createReducer(tagged, {
        kind: "setGenderTag",
        genderTag: null,
      });
      const unsent = submitRequest(cleared, NOW, false);
      expect(unsent.ok && "genderTag" in unsent.request.input).toBe(false);
    },
  );

  it.each(["friendly_game", "friendly_tournament"] as const)(
    "sends the join settings of a %s only once they are switched on",
    (type) => {
      const draft =
        type === "friendly_game"
          ? fixtures.drafts.gameReview
          : fixtures.drafts.tournamentGroupsOnly;
      const untouched = stateAt(4, type, draft);
      expect(untouched.draft.requiresApproval).toBe(false);
      expect(untouched.draft.isHidden).toBe(false);
      const unsent = submitRequest(untouched, NOW, false);
      expect(unsent.ok && "requiresApproval" in unsent.request.input).toBe(
        false,
      );
      expect(unsent.ok && "isHidden" in unsent.request.input).toBe(false);

      const switched = createReducer(
        createReducer(untouched, {
          kind: "setRequiresApproval",
          requiresApproval: true,
        }),
        { kind: "setHidden", isHidden: true },
      );
      const sent = submitRequest(switched, NOW, false);
      expect(sent.ok && sent.request.input.requiresApproval).toBe(true);
      expect(sent.ok && sent.request.input.isHidden).toBe(true);

      const off = createReducer(switched, {
        kind: "setRequiresApproval",
        requiresApproval: false,
      });
      const hiddenOnly = submitRequest(off, NOW, false);
      expect(
        hiddenOnly.ok && "requiresApproval" in hiddenOnly.request.input,
      ).toBe(false);
      expect(hiddenOnly.ok && hiddenOnly.request.input.isHidden).toBe(true);
    },
  );

  it("sends the join settings with a football Game", () => {
    const state = createReducer(
      createReducer(
        {
          ...stateAt(4, "friendly_game", fixtures.drafts.gameReview),
          sport: "football",
        },
        { kind: "setRequiresApproval", requiresApproval: true },
      ),
      { kind: "setHidden", isHidden: true },
    );
    const sent = submitRequest(state, NOW, false);
    expect(sent.ok && sent.request.kind).toBe("football_game");
    expect(sent.ok && sent.request.input.requiresApproval).toBe(true);
    expect(sent.ok && sent.request.input.isHidden).toBe(true);
  });

  it("offers Hidden only on a Group's Game", () => {
    const draft = {
      ...fixtures.drafts.gameReview,
      requiresApproval: true,
      isHidden: true,
    };
    expect(createJoinSettings(draft)).toEqual({
      hiddenOffered: true,
      requiresApproval: true,
      isHidden: true,
    });
    expect(
      createJoinSettings({ ...draft, groupId: "", isPublic: true }),
    ).toEqual({
      hiddenOffered: false,
      requiresApproval: true,
      isHidden: false,
    });
  });

  it("never sends Hidden with a Public Game", () => {
    const hidden = createReducer(
      createReducer(stateAt(4, "friendly_game", fixtures.drafts.gameReview), {
        kind: "setRequiresApproval",
        requiresApproval: true,
      }),
      { kind: "setHidden", isHidden: true },
    );
    const publicGame = {
      ...hidden,
      draft: { ...hidden.draft, groupId: "", isPublic: true },
    };
    const sent = submitRequest(publicGame, NOW, false);
    expect(sent.ok && sent.request.input.requiresApproval).toBe(true);
    expect(sent.ok && "isHidden" in sent.request.input).toBe(false);
  });

  it("sends Track payments only once the Game has a price", () => {
    const priced = createReducer(
      createReducer(stateAt(4, "friendly_game", fixtures.drafts.gameReview), {
        kind: "setPrice",
        price: "2",
      }),
      { kind: "setTrackPayments", trackPayments: true },
    );
    expect(priced.draft.trackPayments).toBe(true);
    const sent = submitRequest(priced, NOW, false);
    expect(
      sent.ok &&
        sent.request.kind === "friendly_game" &&
        sent.request.input.trackPayments,
    ).toBe(true);

    const free = createReducer(priced, { kind: "setPrice", price: "" });
    const unsent = submitRequest(free, NOW, false);
    expect(unsent.ok && "trackPayments" in unsent.request.input).toBe(false);
  });

  it.each([
    "tournamentGroupsOnly",
    "tournamentKnockoutOnly",
    "tournamentGroupsThenKnockout",
  ] as const)("builds a tournament request for %s", (key) => {
    const result = submitRequest(
      stateAt(4, "friendly_tournament", fixtures.drafts[key]),
      NOW,
      true,
    );
    expect(result.ok && result.request.kind).toBe("friendly_tournament");
  });

  it("uses the web messages for an inverted Level range and a bad price", () => {
    const level = submitRequest(
      stateAt(4, "friendly_game", fixtures.drafts.invertedLevelRange),
      NOW,
      true,
    );
    expect(level).toMatchObject({
      ok: false,
      errors: { levelMinTenths: levelRangeInvertedMessage("en") },
    });
    const price = submitRequest(
      stateAt(4, "friendly_game", fixtures.drafts.badPrice),
      NOW,
      true,
    );
    expect(price).toMatchObject({
      ok: false,
      step: 4,
      errors: { pricePerPlayerFils: "Enter a valid amount" },
    });
  });

  it("sends the user back to Where when the Group is missing", () => {
    const result = submitRequest(
      stateAt(4, "friendly_game", fixtures.drafts.emptyGame),
      NOW,
      true,
    );
    expect(result).toMatchObject({ ok: false, step: 2 });
  });

  it("asks players to vote for the MVP unless the Organizer picks otherwise", () => {
    const state = initialCreateState(NOW, "en");
    expect(state.mvpMode).toBe("vote");
    const voted = submitRequest(
      stateAt(4, "friendly_game", fixtures.drafts.gameReview),
      NOW,
      true,
    );
    expect(voted.ok && voted.request.input).toMatchObject({ mvpMode: "vote" });
    const picked = createReducer(
      stateAt(4, "friendly_game", fixtures.drafts.gameReview),
      { kind: "setMvpMode", mode: "organizer" },
    );
    const result = submitRequest(picked, NOW, true);
    expect(result.ok && result.request.input).toMatchObject({
      mvpMode: "organizer",
    });
  });

  it("keeps the MVP choice when the type changes and never sends it with a tournament", () => {
    const none = createReducer(
      stateAt(4, "friendly_game", fixtures.drafts.gameReview),
      { kind: "setMvpMode", mode: "none" },
    );
    const tournament = createReducer(none, {
      kind: "selectType",
      type: "friendly_tournament",
    });
    expect(tournament.mvpMode).toBe("none");
    const result = submitRequest(
      {
        ...stateAt(
          4,
          "friendly_tournament",
          fixtures.drafts.tournamentGroupsOnly,
        ),
        mvpMode: tournament.mvpMode,
      },
      NOW,
      true,
    );
    expect(result.ok && result.request.kind).toBe("friendly_tournament");
    expect(result.ok && "mvpMode" in result.request.input).toBe(false);
  });

  it("never requests a public tournament for a Group that is not Verified", () => {
    const draft = { ...fixtures.drafts.tournamentGroupsOnly, isPublic: true };
    const result = submitRequest(
      stateAt(4, "friendly_tournament", draft),
      NOW,
      false,
    );
    expect(result.ok && result.request.input.isPublic).toBe(false);
  });
});

describe("Series pick", () => {
  const SERIES_ID = "6a1b0c9e-1d2f-4c3b-8a7d-5e6f7a8b9c0d";

  it("starts with no Series and picks one", () => {
    expect(initialCreateState(NOW, "en").seriesId).toBeNull();
    const picked = createReducer(
      stateAt(4, "friendly_game", fixtures.drafts.gameReview),
      { kind: "setSeries", seriesId: SERIES_ID },
    );
    expect(picked.seriesId).toBe(SERIES_ID);
    expect("seriesId" in picked.draft).toBe(false);
    const cleared = createReducer(picked, {
      kind: "setSeries",
      seriesId: null,
    });
    expect(cleared.seriesId).toBeNull();
  });

  it("clears the pick when the Group changes, padel or football", () => {
    const picked = createReducer(
      stateAt(4, "friendly_game", fixtures.drafts.gameReview),
      { kind: "setSeries", seriesId: SERIES_ID },
    );
    expect(
      createReducer(picked, { kind: "setGroup", groupId: "other" }).seriesId,
    ).toBeNull();
    expect(
      createReducer(picked, {
        kind: "setGroup",
        groupId: "group-football",
        sport: "football",
      }).seriesId,
    ).toBeNull();
  });

  it("clears the pick when Public is chosen", () => {
    const picked = createReducer(
      stateAt(4, "friendly_game", fixtures.drafts.gameReview),
      { kind: "setSeries", seriesId: SERIES_ID },
    );
    expect(createReducer(picked, { kind: "choosePublic" }).seriesId).toBeNull();
  });

  it.each([
    ["friendly_game", "padel", "gameReview"],
    ["football_game", "football", "gameReview"],
    ["friendly_tournament", "padel", "tournamentGroupsOnly"],
  ] as const)("sends the picked Series with a %s", (kind, sport, key) => {
    const type = kind === "friendly_tournament" ? kind : "friendly_game";
    const state: CreateState = {
      ...stateAt(4, type, fixtures.drafts[key]),
      sport,
      seriesId: SERIES_ID,
    };
    const result = submitRequest(state, NOW, true);
    expect(result.ok && result.request.kind).toBe(kind);
    expect(result.ok && result.request.input).toMatchObject({
      seriesId: SERIES_ID,
    });
    const none = submitRequest({ ...state, seriesId: null }, NOW, true);
    expect(none.ok && "seriesId" in none.request.input).toBe(false);
  });

  it("numbers the Edition from the day and start time once both are valid", () => {
    const state = stateAt(4, "friendly_game", fixtures.drafts.gameReview);
    const result = submitRequest(state, NOW, true);
    expect(createWindowStart(state, NOW)).toEqual(
      result.ok ? result.request.input.windowStart : undefined,
    );
    expect(
      createWindowStart(
        { ...state, draft: { ...state.draft, startTime: "" } },
        NOW,
      ),
    ).toBeNull();
  });
});

describe("serverFailure", () => {
  it("returns the server's message when there are no field errors", () => {
    expect(
      serverFailure({ message: "Venue is archived" }, 4, "friendly_game"),
    ).toEqual({
      fieldErrors: {},
      globalMessage: "Venue is archived",
      step: 4,
    });
  });

  const refusal = (field: string) => ({
    message: "Invalid",
    data: { zodError: { fieldErrors: { [field]: ["Refused"] } } },
  });

  it("jumps to the step of the first field the server refused", () => {
    const failure = serverFailure(refusal("windowStart"), 4, "friendly_game");
    expect(failure.step).toBe(3);
    expect(failure.fieldErrors).toEqual({ windowStart: "Refused" });
  });

  it("sends a Social's refused times to step 2 and its size and Courts to step 3", () => {
    const stepFor = (field: string) =>
      serverFailure(refusal(field), 4, "friendly_tournament").step;
    expect(stepFor("windowStart")).toBe(2);
    expect(stepFor("windowEnd")).toBe(2);
    expect(stepFor("teamCount")).toBe(3);
    expect(stepFor("courtIds")).toBe(3);
    expect(stepFor("matchMinutes")).toBe(3);
    expect(stepFor("name")).toBe(4);
  });
});

describe("football create flow", () => {
  function footballState(overrides: Partial<CreateState> = {}): CreateState {
    return {
      ...stateAt(4, "friendly_game", fixtures.drafts.gameReview),
      sport: "football",
      ...overrides,
    };
  }

  it("skips the Type step when a football Group is picked", () => {
    const picked = createReducer(initialCreateState(NOW, "en"), {
      kind: "setGroup",
      groupId: "group-football",
      sport: "football",
    });
    expect(picked.sport).toBe("football");
    expect(picked.type).toBe("friendly_game");
    expect(picked.step).toBe(2);
  });

  it("turns a chosen tournament into a Friendly game on a football Group", () => {
    const tournament = createReducer(initialCreateState(NOW, "en"), {
      kind: "selectType",
      type: "friendly_tournament",
    });
    const picked = createReducer(tournament, {
      kind: "setGroup",
      groupId: "group-football",
      sport: "football",
    });
    expect(picked.type).toBe("friendly_game");
    expect(picked.draft.courtIds).toEqual([]);
  });

  it("keeps the padel flow when a padel Group is picked", () => {
    const picked = createReducer(initialCreateState(NOW, "en"), {
      kind: "setGroup",
      groupId: "group-padel",
      sport: "padel",
    });
    expect(picked.sport).toBe("padel");
    expect(picked.type).toBeNull();
    expect(picked.step).toBe(1);
    const unknown = createReducer(initialCreateState(NOW, "en"), {
      kind: "setGroup",
      groupId: "group-padel",
    });
    expect(unknown.sport).toBe("padel");
  });

  it("returns to padel when the Group changes back", () => {
    const football = createReducer(initialCreateState(NOW, "en"), {
      kind: "setGroup",
      groupId: "group-football",
      sport: "football",
    });
    const padel = createReducer(football, {
      kind: "setGroup",
      groupId: "group-padel",
      sport: "padel",
    });
    expect(padel.sport).toBe("padel");
    expect(padel.type).toBe("friendly_game");
  });

  it("moves the cap with the side size and clamps the stepper", () => {
    const seven = createReducer(footballState(), {
      kind: "setSideSize",
      sideSize: 7,
    });
    expect(seven.draft.sideSize).toBe(7);
    expect(seven.draft.playersAllowed).toBe(14);
    const below = createReducer(seven, {
      kind: "setPlayersAllowed",
      playersAllowed: 3,
    });
    expect(below.draft.playersAllowed).toBe(14);
    const above = createReducer(seven, {
      kind: "setPlayersAllowed",
      playersAllowed: 99,
    });
    expect(above.draft.playersAllowed).toBe(40);
  });

  it("submits the side size and cap, never a Level range or sport", () => {
    const sized = createReducer(footballState(), {
      kind: "setPlayersAllowed",
      playersAllowed: 12,
    });
    const result = submitRequest(sized, NOW, false);
    expect(result.ok && result.request.kind).toBe("football_game");
    if (result.ok && result.request.kind === "football_game") {
      expect(result.request.input.sideSize).toBe(5);
      expect(result.request.input.playersAllowed).toBe(12);
      expect("sport" in result.request.input).toBe(false);
      expect("levelMinTenths" in result.request.input).toBe(false);
      expect("rated" in result.request.input).toBe(false);
      expect(result.request.input.mvpMode).toBe("vote");
    }
  });

  it("sends the MVP choice on a football Group's Friendly game", () => {
    const none = createReducer(footballState(), {
      kind: "setMvpMode",
      mode: "none",
    });
    const result = submitRequest(none, NOW, false);
    expect(result.ok && result.request.input).toMatchObject({
      mvpMode: "none",
    });
  });

  it("points a cap error back at step 4", () => {
    const state = footballState({
      draft: { ...footballState().draft, playersAllowed: 3 },
    });
    const result = submitRequest(state, NOW, false);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.step).toBe(4);
      expect(result.errors.playersAllowed).toMatch(/between 10 and 40/);
    }
  });

  it("leaves the padel request unchanged", () => {
    const result = submitRequest(
      stateAt(4, "friendly_game", fixtures.drafts.gameReview),
      NOW,
      true,
    );
    expect(result.ok && result.request.kind).toBe("friendly_game");
  });
});

describe("Public game create flow", () => {
  it("drops the Group, returns to padel and opens Where without one", () => {
    const football = createReducer(
      stateAt(2, "friendly_game", fixtures.drafts.gameReview),
      { kind: "setGroup", groupId: "group-football", sport: "football" },
    );
    const chosen = createReducer(football, { kind: "choosePublic" });
    expect(chosen.sport).toBe("padel");
    expect(chosen.draft.groupId).toBe("");
    expect(chosen.draft.venueId).toBe("");
    expect(chosen.draft.isPublic).toBe(true);
    expect(continueBlocked(chosen)).toBe(false);

    const noVenue = advance(chosen, context);
    expect(noVenue.moved).toBe(false);
    if (!noVenue.moved) {
      expect(Object.keys(noVenue.errors)).toEqual(["venueId"]);
    }
    const placed = createReducer(chosen, {
      kind: "setVenue",
      venueId: "venue-partner",
    });
    expect(advance(placed, context).moved).toBe(true);
  });

  it("submits a public Friendly game with no Group, and a Group undoes it", () => {
    const chosen = createReducer(
      stateAt(4, "friendly_game", fixtures.drafts.gameReview),
      { kind: "choosePublic" },
    );
    const placed = createReducer(chosen, {
      kind: "setVenue",
      venueId: "venue-partner",
    });
    const open = submitRequest(
      createReducer(placed, { kind: "openLevelRange" }),
      NOW,
      false,
    );
    expect(open.ok).toBe(false);
    if (!open.ok) {
      expect(open.step).toBe(4);
      expect(Object.keys(open.errors)).toEqual(["levelMinTenths"]);
    }
    const ranged = (
      [
        { kind: "setLevelBound", bound: "min", value: "C" },
        { kind: "setLevelBound", bound: "max", value: "B" },
      ] as const
    ).reduce(createReducer, placed);
    const result = submitRequest(ranged, NOW, false);
    expect(result.ok && result.request.kind).toBe("friendly_game");
    if (result.ok && result.request.kind === "friendly_game") {
      expect(result.request.input.isPublic).toBe(true);
      expect("groupId" in result.request.input).toBe(false);
      expect(result.request.input.venueId).toBe("venue-partner");
    }

    const grouped = createReducer(placed, {
      kind: "setGroup",
      groupId: "group-friends",
      sport: "padel",
    });
    expect(grouped.draft.isPublic).toBe(false);
  });

  it("goes back to a Group's Game from the Who it is for choice", () => {
    const chosen = createReducer(
      stateAt(2, "friendly_game", fixtures.drafts.gameReview),
      { kind: "choosePublic" },
    );
    const back = createReducer(chosen, { kind: "chooseGroupGame" });
    expect(back.draft.isPublic).toBe(false);
    expect(back.draft.groupId).toBe("");
    expect(continueBlocked(back)).toBe(true);

    const grouped = stateAt(2, "friendly_game", fixtures.drafts.gameReview);
    expect(createReducer(grouped, { kind: "chooseGroupGame" })).toBe(grouped);
  });
});

describe("a Group's Game shown in Public", () => {
  const grouped = stateAt(4, "friendly_game", fixtures.drafts.gameReview);

  it("switches on with the Group kept, asks new players first and is never hidden", () => {
    const hidden = createReducer(grouped, {
      kind: "setHidden",
      isHidden: true,
    });
    const shown = createReducer(hidden, { kind: "showInPublic", shown: true });
    expect(shown.draft.groupId).toBe(grouped.draft.groupId);
    expect(shown.draft.isPublic).toBe(true);
    expect(shown.draft.isHidden).toBe(false);
    expect(shown.draft.newPlayersAsk).toBe(true);
    expect(createJoinSettings(shown.draft).hiddenOffered).toBe(false);

    const result = submitRequest(shown, NOW, true);
    expect(result.ok && result.request.input.isPublic).toBe(true);
    expect(result.ok && "newPlayersAsk" in result.request.input).toBe(false);
    expect(result.ok && "isHidden" in result.request.input).toBe(false);
  });

  it("sends Join straight away once picked", () => {
    const open = (
      [
        { kind: "showInPublic", shown: true },
        { kind: "setNewPlayersAsk", asks: false },
      ] as const
    ).reduce(createReducer, grouped);
    const result = submitRequest(open, NOW, true);
    expect(result.ok && result.request.input.newPlayersAsk).toBe(false);
  });

  it("stays with the Group when its Group is not Verified", () => {
    const shown = createReducer(grouped, { kind: "showInPublic", shown: true });
    const result = submitRequest(shown, NOW, false);
    expect(result.ok && result.request.input.isPublic).toBe(false);
  });

  it("goes back to the Group only when another Group is picked", () => {
    const shown = (
      [
        { kind: "showInPublic", shown: true },
        { kind: "setNewPlayersAsk", asks: false },
      ] as const
    ).reduce(createReducer, grouped);
    const other = createReducer(shown, {
      kind: "setGroup",
      groupId: "group-other",
      sport: "padel",
    });
    expect(other.draft.isPublic).toBe(false);
    expect(other.draft.newPlayersAsk).toBe(true);
  });
});

describe("football Public game create flow", () => {
  it("picks football, drops the Venue and submits a public football Game with its OVR range", () => {
    const chosen = createReducer(
      stateAt(2, "friendly_game", fixtures.drafts.gameReview),
      { kind: "choosePublic" },
    );
    const placed = createReducer(chosen, {
      kind: "setVenue",
      venueId: "venue-partner",
    });
    const football = createReducer(placed, {
      kind: "setPublicSport",
      sport: "football",
    });
    expect(football.sport).toBe("football");
    expect(football.draft.publicSport).toBe("football");
    expect(football.draft.venueId).toBe("");

    const ready = [
      { kind: "setVenue", venueId: "venue-pitch" },
      { kind: "setLevelBound", bound: "min", value: "C+" },
      { kind: "setLevelBound", bound: "max", value: "B" },
      { kind: "setStep", step: 4 },
    ] as const;
    const state = ready.reduce(createReducer, football);
    const result = submitRequest(state, NOW, false);
    expect(result.ok && result.request.kind).toBe("football_game");
    if (result.ok && result.request.kind === "football_game") {
      expect(result.request.input).toMatchObject({
        isPublic: true,
        sport: "football",
        venueId: "venue-pitch",
        levelMinTenths: 35,
      });
      expect("groupId" in result.request.input).toBe(false);
      expect("rated" in result.request.input).toBe(false);
    }

    const padel = createReducer(state, {
      kind: "setPublicSport",
      sport: "padel",
    });
    expect(padel.sport).toBe("padel");
    expect(createReducer(padel, { kind: "choosePublic" }).sport).toBe("padel");
  });
});
