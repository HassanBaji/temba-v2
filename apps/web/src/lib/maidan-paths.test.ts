import assert from "node:assert/strict";
import { describe, it } from "vitest";

import nextConfig from "../../next.config.js";
import {
  MAIDAN_HREF,
  MAIDAN_NEW_REQUEST_HREF,
  MAIDAN_PLAY_HREF,
  MAIDAN_REQUESTS_HREF,
  MAIDAN_RUSH_HREF,
  MAIDAN_TEAM_HREF,
  MAIDAN_VERSUS_HREF,
  maidanChallengeHref,
  OPERATOR_REQUESTS_HREF,
} from "./maidan-paths";

describe("Maidan paths", () => {
  it("puts the hub and its sections under /dashboard/maidan", () => {
    assert.equal(MAIDAN_HREF, "/dashboard/maidan");
    assert.equal(MAIDAN_TEAM_HREF, "/dashboard/maidan/team");
    assert.equal(MAIDAN_PLAY_HREF, "/dashboard/maidan/play");
    assert.equal(MAIDAN_REQUESTS_HREF, "/dashboard/maidan/requests");
  });

  it("puts the Game modes under Play", () => {
    assert.equal(MAIDAN_VERSUS_HREF, "/dashboard/maidan/play/versus");
    assert.equal(MAIDAN_RUSH_HREF, "/dashboard/maidan/play/rush");
  });

  it("puts the request form under Requests", () => {
    assert.equal(MAIDAN_NEW_REQUEST_HREF, "/dashboard/maidan/requests/new");
  });

  it("opens a Challenge by its id", () => {
    assert.equal(maidanChallengeHref("c1"), "/dashboard/maidan/challenges/c1");
  });

  it("keeps the Operator queue outside Maidan", () => {
    assert.equal(OPERATOR_REQUESTS_HREF, "/dashboard/operator/requests");
  });
});

describe("old Challenges links", () => {
  it("land on Maidan, the first rule that matches winning", async () => {
    const redirects = (await nextConfig.redirects()).filter((redirect) =>
      redirect.source.startsWith("/dashboard/challenges"),
    );

    assert.deepEqual(redirects, [
      {
        source: "/dashboard/challenges",
        has: [{ type: "query", key: "tab", value: "teams" }],
        destination: MAIDAN_TEAM_HREF,
        permanent: false,
      },
      {
        source: "/dashboard/challenges",
        destination: MAIDAN_VERSUS_HREF,
        permanent: false,
      },
      {
        source: "/dashboard/challenges/new",
        destination: MAIDAN_NEW_REQUEST_HREF,
        permanent: false,
      },
      {
        source: "/dashboard/challenges/:id",
        destination: maidanChallengeHref(":id"),
        permanent: false,
      },
    ]);
  });
});
