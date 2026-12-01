import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { friendlyTournamentDefaultName } from "./create-game-flow";
import {
  clearCreateGameDrafts,
  createGameDraftStorageKey,
  initialCreateGameDraft,
  isCreateGameDraftDirty,
  parseCreateGameDraft,
  readCreateGameDraft,
  serializeCreateGameDraft,
  writeCreateGameDraft,
  type CreateGameDraft,
} from "./create-game-draft";

const now = new Date(2026, 8, 29, 10, 0);

function filledDraft(): CreateGameDraft {
  return {
    ...initialCreateGameDraft(now, "en"),
    groupId: "group-1",
    venueId: "venue-1",
    courtId: "court-2",
    courtIds: ["court-1", "court-2"],
    day: "2026-10-31",
    startTime: "18:30",
    finishTime: "20:00",
    pricePerPlayer: "12.50",
    levelMin: "C3",
    levelMax: "B+",
    preferLevelRange: true,
    teamCount: 12,
    poolCount: 3,
    matchMinutes: "30",
    name: "Halloween cup",
    nameTouched: true,
    isPublic: true,
    allowSoloRegister: false,
  };
}

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
}

const throwingStorage = {
  getItem: () => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
  removeItem: () => {
    throw new Error("SecurityError");
  },
};

describe("create game draft", () => {
  it("starts from the earliest create day with a matching default tournament name", () => {
    const initial = initialCreateGameDraft(now, "en");
    assert.equal(initial.day, "2026-09-29");
    assert.equal(
      initial.name,
      friendlyTournamentDefaultName("2026-09-29", "en"),
    );
    assert.equal(initial.courtId, "none");
  });

  it("starts a Social with no Game length and no Round count", () => {
    const initial = initialCreateGameDraft(now, "en");
    assert.equal(initial.matchMinutes, "");
    assert.equal("roundCount" in initial, false);
    assert.equal(
      parseCreateGameDraft(serializeCreateGameDraft(initial))?.matchMinutes,
      "",
    );
  });

  it("names the default tournament in Arabic", () => {
    const initial = initialCreateGameDraft(now, "ar");
    assert.equal(
      initial.name,
      friendlyTournamentDefaultName("2026-09-29", "ar"),
    );
    assert.ok(initial.name.startsWith("سوشيال، "));
  });

  it("round-trips every field", () => {
    const draft = filledDraft();
    assert.deepEqual(
      parseCreateGameDraft(serializeCreateGameDraft(draft)),
      draft,
    );
  });

  it("starts rated, round-trips Unrated and reads an older draft as rated", () => {
    assert.equal(initialCreateGameDraft(now, "en").rated, true);
    const draft = { ...filledDraft(), rated: false };
    assert.deepEqual(
      parseCreateGameDraft(serializeCreateGameDraft(draft)),
      draft,
    );
    const stored = JSON.parse(serializeCreateGameDraft(draft)) as Record<
      string,
      unknown
    >;
    delete stored.rated;
    assert.equal(parseCreateGameDraft(JSON.stringify(stored))?.rated, true);
    assert.equal(
      parseCreateGameDraft(JSON.stringify({ ...stored, rated: "no" })),
      null,
    );
  });

  it("starts untagged, round-trips a Gender tag and reads an older draft as untagged", () => {
    assert.equal(initialCreateGameDraft(now, "en").genderTag, null);
    const draft = { ...filledDraft(), genderTag: "women" as const };
    assert.deepEqual(
      parseCreateGameDraft(serializeCreateGameDraft(draft)),
      draft,
    );
    const stored = JSON.parse(serializeCreateGameDraft(draft)) as Record<
      string,
      unknown
    >;
    delete stored.genderTag;
    assert.equal(parseCreateGameDraft(JSON.stringify(stored))?.genderTag, null);
    assert.equal(
      parseCreateGameDraft(JSON.stringify({ ...stored, genderTag: "anyone" })),
      null,
    );
  });

  it("starts with both join settings off, round-trips them and reads an older draft as off", () => {
    const initial = initialCreateGameDraft(now, "en");
    assert.equal(initial.requiresApproval, false);
    assert.equal(initial.isHidden, false);
    const draft = { ...filledDraft(), requiresApproval: true, isHidden: true };
    assert.deepEqual(
      parseCreateGameDraft(serializeCreateGameDraft(draft)),
      draft,
    );
    const stored = JSON.parse(serializeCreateGameDraft(draft)) as Record<
      string,
      unknown
    >;
    delete stored.requiresApproval;
    delete stored.isHidden;
    const older = parseCreateGameDraft(JSON.stringify(stored));
    assert.equal(older?.requiresApproval, false);
    assert.equal(older?.isHidden, false);
    assert.equal(
      parseCreateGameDraft(JSON.stringify({ ...stored, isHidden: "yes" })),
      null,
    );
  });

  it("round-trips a Public Game's sport and reads an older draft as padel", () => {
    assert.equal(initialCreateGameDraft(now, "en").publicSport, "padel");
    const draft = {
      ...filledDraft(),
      isPublic: true,
      publicSport: "football" as const,
    };
    assert.deepEqual(
      parseCreateGameDraft(serializeCreateGameDraft(draft)),
      draft,
    );
    const stored = JSON.parse(serializeCreateGameDraft(draft)) as Record<
      string,
      unknown
    >;
    assert.equal(
      parseCreateGameDraft(JSON.stringify({ ...stored, publicSport: "golf" })),
      null,
    );
    delete stored.publicSport;
    assert.equal(
      parseCreateGameDraft(JSON.stringify(stored))?.publicSport,
      "padel",
    );
  });

  it("starts at 5-a-side with ten players and reads an older draft the same way", () => {
    const initial = initialCreateGameDraft(now, "en");
    assert.equal(initial.sideSize, 5);
    assert.equal(initial.playersAllowed, 10);
    const stored = JSON.parse(
      serializeCreateGameDraft(filledDraft()),
    ) as Record<string, unknown>;
    delete stored.sideSize;
    delete stored.playersAllowed;
    const parsed = parseCreateGameDraft(JSON.stringify(stored));
    assert.equal(parsed?.sideSize, 5);
    assert.equal(parsed?.playersAllowed, 10);
  });

  it("round-trips a football side size and cap and refuses a bad one", () => {
    const draft = { ...filledDraft(), sideSize: 7, playersAllowed: 16 };
    assert.deepEqual(
      parseCreateGameDraft(serializeCreateGameDraft(draft)),
      draft,
    );
    const stored = JSON.parse(serializeCreateGameDraft(draft)) as Record<
      string,
      unknown
    >;
    assert.equal(
      parseCreateGameDraft(JSON.stringify({ ...stored, sideSize: 4 })),
      null,
    );
    assert.equal(
      parseCreateGameDraft(JSON.stringify({ ...stored, playersAllowed: 0 })),
      null,
    );
  });

  it("round-trips the Tournament shape and reads an older draft as Groups only", () => {
    const draft = {
      ...filledDraft(),
      tournamentShape: "knockout_only" as const,
    };
    assert.deepEqual(
      parseCreateGameDraft(serializeCreateGameDraft(draft)),
      draft,
    );
    assert.equal(
      initialCreateGameDraft(now, "en").tournamentShape,
      "groups_only",
    );
    const stored = JSON.parse(
      serializeCreateGameDraft(filledDraft()),
    ) as Record<string, unknown>;
    delete stored.tournamentShape;
    assert.equal(
      parseCreateGameDraft(JSON.stringify(stored))?.tournamentShape,
      "groups_only",
    );
    assert.equal(
      parseCreateGameDraft(
        JSON.stringify({ ...stored, tournamentShape: "bracket" }),
      ),
      null,
    );
  });

  it("round-trips Through from each group and reads an older draft as 2", () => {
    const draft = {
      ...filledDraft(),
      tournamentShape: "groups_then_knockout" as const,
      qualifiersPerPool: 3,
    };
    assert.deepEqual(
      parseCreateGameDraft(serializeCreateGameDraft(draft)),
      draft,
    );
    assert.equal(initialCreateGameDraft(now, "en").qualifiersPerPool, 2);
    const stored = JSON.parse(serializeCreateGameDraft(draft)) as Record<
      string,
      unknown
    >;
    delete stored.qualifiersPerPool;
    assert.equal(
      parseCreateGameDraft(JSON.stringify(stored))?.qualifiersPerPool,
      2,
    );
    assert.equal(
      parseCreateGameDraft(JSON.stringify({ ...stored, qualifiersPerPool: 0 })),
      null,
    );
  });

  it("keeps the calendar day across month and year boundaries", () => {
    for (const day of ["2026-12-31", "2027-01-01", "2028-02-29"]) {
      const draft = { ...filledDraft(), day };
      assert.equal(
        parseCreateGameDraft(serializeCreateGameDraft(draft))?.day,
        day,
      );
    }
  });

  it("rejects missing, malformed or outdated drafts", () => {
    assert.equal(parseCreateGameDraft(null), null);
    assert.equal(parseCreateGameDraft(""), null);
    assert.equal(parseCreateGameDraft("{"), null);
    assert.equal(parseCreateGameDraft("[]"), null);
    const stored = JSON.parse(
      serializeCreateGameDraft(filledDraft()),
    ) as Record<string, unknown>;
    for (const broken of [
      { ...stored, version: 0 },
      { ...stored, day: "2026-02-30" },
      { ...stored, day: 20261031 },
      { ...stored, levelMin: "Z9" },
      { ...stored, teamCount: "12" },
      { ...stored, courtIds: [1] },
      { ...stored, isPublic: "yes" },
    ]) {
      assert.equal(parseCreateGameDraft(JSON.stringify(broken)), null);
    }
  });

  it("rejects a version 1 draft, whose day and Round count sat on other steps", () => {
    const stored = JSON.parse(
      serializeCreateGameDraft(filledDraft()),
    ) as Record<string, unknown>;
    assert.equal(stored.version, 2);
    assert.equal("roundCount" in stored, false);
    assert.equal(
      parseCreateGameDraft(
        JSON.stringify({ ...stored, version: 1, roundCount: 2 }),
      ),
      null,
    );
    const storage = memoryStorage();
    writeCreateGameDraft(
      storage,
      "friendly_tournament",
      JSON.stringify({ ...stored, version: 1 }),
    );
    assert.equal(readCreateGameDraft(storage, "friendly_tournament"), null);
  });

  it("is dirty only when a field differs from the initial draft", () => {
    const initial = initialCreateGameDraft(now, "en");
    assert.equal(
      isCreateGameDraftDirty(initialCreateGameDraft(now, "en"), initial),
      false,
    );
    assert.equal(
      isCreateGameDraftDirty({ ...initial, startTime: "18:00" }, initial),
      true,
    );
    assert.equal(
      isCreateGameDraftDirty({ ...initial, courtIds: ["court-1"] }, initial),
      true,
    );
  });

  it("stores drafts per create type and clears all of them", () => {
    const storage = memoryStorage();
    const draft = filledDraft();
    writeCreateGameDraft(
      storage,
      "friendly_tournament",
      serializeCreateGameDraft(draft),
    );
    assert.deepEqual(
      readCreateGameDraft(storage, "friendly_tournament"),
      draft,
    );
    assert.equal(readCreateGameDraft(storage, "friendly_game"), null);
    assert.ok(
      storage.values.has(createGameDraftStorageKey("friendly_tournament")),
    );

    writeCreateGameDraft(
      storage,
      "friendly_game",
      serializeCreateGameDraft(draft),
    );
    clearCreateGameDrafts(storage);
    assert.equal(storage.values.size, 0);
  });

  it("removes a stored draft when written as null", () => {
    const storage = memoryStorage();
    writeCreateGameDraft(
      storage,
      "friendly_game",
      serializeCreateGameDraft(filledDraft()),
    );
    writeCreateGameDraft(storage, "friendly_game", null);
    assert.equal(readCreateGameDraft(storage, "friendly_game"), null);
  });

  it("never throws when storage is missing or blocked", () => {
    const serialized = serializeCreateGameDraft(filledDraft());
    assert.equal(readCreateGameDraft(null, "friendly_game"), null);
    assert.equal(readCreateGameDraft(throwingStorage, "friendly_game"), null);
    assert.doesNotThrow(() => {
      writeCreateGameDraft(null, "friendly_game", serialized);
      writeCreateGameDraft(throwingStorage, "friendly_game", serialized);
      writeCreateGameDraft(throwingStorage, "friendly_game", null);
      clearCreateGameDrafts(throwingStorage);
    });
  });
});
