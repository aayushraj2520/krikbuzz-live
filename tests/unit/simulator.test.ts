import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateDeliveryOutcome } from "@/server/simulator/engine";

describe("simulator delivery generator", () => {
  it("produces valid cricket delivery invariants across 500 deliveries", () => {
    for (let i = 0; i < 500; i++) {
      const d = generateDeliveryOutcome();

      assert.ok(d.runs >= 0 && d.runs <= 6);
      assert.ok(d.batRuns >= 0 && d.batRuns <= d.runs);

      if (d.isExtra) {
        assert.equal(d.isLegal, false);
        assert.ok(d.extraType === "WD" || d.extraType === "NB");
        assert.equal(d.batRuns, 0);
      } else {
        assert.equal(d.isLegal, true);
        assert.equal(d.extraType, null);
      }

      if (d.isWicket) {
        assert.equal(d.isLegal, true);
        assert.ok(d.wicketType !== null);
      } else {
        assert.equal(d.wicketType, null);
      }
    }
  });
});
