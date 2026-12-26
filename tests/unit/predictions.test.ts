import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculatePredictionPoints,
  getRunsBucket,
} from "@/server/utils/predictions";

describe("prediction buckets and scoring", () => {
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
});
