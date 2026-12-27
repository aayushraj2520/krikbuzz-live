import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculatePredictionPoints,
  getRunsBucket,
  isOverLockedForPrediction,
} from "@/server/utils/predictions";

describe("prediction buckets, locking, and scoring", () => {
  it("maps over run totals into exact buckets", () => {
    assert.equal(getRunsBucket(0), "0-5");
    assert.equal(getRunsBucket(5), "0-5");
    assert.equal(getRunsBucket(6), "6-10");
    assert.equal(getRunsBucket(10), "6-10");
    assert.equal(getRunsBucket(11), "11+");
    assert.equal(getRunsBucket(24), "11+");
  });

  it("awards 10 points for exact match, 3 for adjacent, and 0 otherwise", () => {
    assert.equal(calculatePredictionPoints("0-5", "0-5"), 10);
    assert.equal(calculatePredictionPoints("6-10", "6-10"), 10);
    assert.equal(calculatePredictionPoints("11+", "11+"), 10);

    assert.equal(calculatePredictionPoints("0-5", "6-10"), 3);
    assert.equal(calculatePredictionPoints("6-10", "0-5"), 3);
    assert.equal(calculatePredictionPoints("6-10", "11+"), 3);
    assert.equal(calculatePredictionPoints("11+", "6-10"), 3);

    assert.equal(calculatePredictionPoints("0-5", "11+"), 0);
    assert.equal(calculatePredictionPoints("11+", "0-5"), 0);
  });

  it("locks overs accurately when started, completed, or match finished", () => {
    const startOfMatch = {
      status: "live" as const,
      currentInnings: 1,
      currentOver: 0,
      legalBallsInOver: 0,
    };

    // Before Over 1 starts, Over 1 and Over 2 are open
    assert.equal(isOverLockedForPrediction(startOfMatch, 1, 1, false), false);
    assert.equal(isOverLockedForPrediction(startOfMatch, 1, 2, false), false);

    // If ball 1 of Over 1 is a Wide (legalBallsInOver=0, hasDelivery=true), Over 1 is locked
    assert.equal(isOverLockedForPrediction(startOfMatch, 1, 1, true), true);
    assert.equal(isOverLockedForPrediction(startOfMatch, 1, 2, false), false);

    const midOver2 = {
      status: "live" as const,
      currentInnings: 1,
      currentOver: 1,
      legalBallsInOver: 3,
    };
    assert.equal(isOverLockedForPrediction(midOver2, 1, 1, true), true);
    assert.equal(isOverLockedForPrediction(midOver2, 1, 2, true), true);
    assert.equal(isOverLockedForPrediction(midOver2, 1, 3, false), false);

    const innings2 = {
      status: "live" as const,
      currentInnings: 2,
      currentOver: 1,
      legalBallsInOver: 0,
    };
    // Past innings locked; Over 1 in Innings 2 locked; Over 2 in Innings 2 open
    assert.equal(isOverLockedForPrediction(innings2, 1, 5, true), true);
    assert.equal(isOverLockedForPrediction(innings2, 2, 1, true), true);
    assert.equal(isOverLockedForPrediction(innings2, 2, 2, false), false);

    // Innings 1 Over 5 underway -> Innings 2 Over 1 still open
    const inn1Over5 = {
      status: "live" as const,
      currentInnings: 1,
      currentOver: 4,
      legalBallsInOver: 2,
    };
    assert.equal(isOverLockedForPrediction(inn1Over5, 1, 5, true), true);
    assert.equal(isOverLockedForPrediction(inn1Over5, 2, 1, false), false);

    // Completed match locks all overs
    const completed = {
      status: "completed" as const,
      currentInnings: 2,
      currentOver: 3,
      legalBallsInOver: 2,
    };
    assert.equal(isOverLockedForPrediction(completed, 2, 4, false), true);
  });
});
