import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_OVERS_PER_INNINGS,
  calculateRequiredRunRate,
  calculateRunRate,
  formatOvers,
  getTotalLegalBalls,
} from "@/server/utils/scorecard";

describe("scorecard utilities", () => {
  it("formats overs accurately from completed overs and legal balls", () => {
    assert.equal(formatOvers(0, 0), "0.0");
    assert.equal(formatOvers(2, 4), "2.4");
    assert.equal(formatOvers(MAX_OVERS_PER_INNINGS, 0), "5.0");
  });

  it("calculates total legal balls only", () => {
    assert.equal(getTotalLegalBalls(0, 0), 0);
    assert.equal(getTotalLegalBalls(1, 3), 9);
    assert.equal(getTotalLegalBalls(5, 0), 30);
  });

  it("calculates current run rate rounded to 2 decimals", () => {
    assert.equal(calculateRunRate(0, 0), 0);
    assert.equal(calculateRunRate(12, 6), 12);
    assert.equal(calculateRunRate(10, 4), 15);
    assert.equal(calculateRunRate(43, 19), 13.58);
  });

  it("calculates required run rate for chases and returns null when inapplicable", () => {
    assert.equal(calculateRequiredRunRate(null, 12), null);
    assert.equal(calculateRequiredRunRate(0, 12), null);
    assert.equal(calculateRequiredRunRate(10, 0), null);
    assert.equal(calculateRequiredRunRate(12, 6), 12);
    assert.equal(calculateRequiredRunRate(15, 10), 9);
  });
});
