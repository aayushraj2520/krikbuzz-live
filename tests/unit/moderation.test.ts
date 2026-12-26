import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { checkLocalModeration } from "@/server/ai/moderation";

describe("local chat moderation", () => {
  it("allows clean cricket cheering and banter", () => {
    assert.equal(checkLocalModeration("What a six by Kohli!").allowed, true);
    assert.equal(checkLocalModeration("IND will win in 4 overs").allowed, true);
  });

  it("blocks abusive English and Hinglish messages", () => {
    assert.equal(checkLocalModeration("you are an idiot").allowed, false);
    assert.equal(checkLocalModeration("what a fucking shot").allowed, false);
    assert.equal(checkLocalModeration("bc harami player").allowed, false);
  });
});
