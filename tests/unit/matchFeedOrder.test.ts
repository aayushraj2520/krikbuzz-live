import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mergeBallOrdered } from "@/hooks/useMatchData";
import type { BallData } from "@/types/match";

function makeBall(seq: number, over: number, ballInOver: number): BallData {
  return {
    id: `ball-${seq}`,
    matchId: "demo",
    seq,
    innings: 1,
    over,
    ballInOver,
    runs: 1,
    batRuns: 1,
    isExtra: false,
    extraType: null,
    isLegal: true,
    isWicket: false,
    wicketType: null,
    batsman: "V. Kohli",
    bowler: "M. Starc",
    commentary: null,
    createdAt: new Date().toISOString(),
  };
}

describe("mergeBallOrdered feed ordering", () => {
  it("keeps balls sorted by seq descending when a missed ball arrives late", () => {
    // 0.6 arrives (seq 6), then 1.2 arrives (seq 8) before gap-healed 1.1 (seq 7)
    let feed: BallData[] = [makeBall(6, 1, 6)];
    feed = mergeBallOrdered(feed, makeBall(8, 2, 2));
    feed = mergeBallOrdered(feed, makeBall(7, 2, 1));
    feed = mergeBallOrdered(feed, makeBall(9, 2, 3));

    assert.deepEqual(
      feed.map((b) => b.seq),
      [9, 8, 7, 6],
    );
  });

  it("ignores duplicate deliveries with the same seq", () => {
    let feed: BallData[] = [makeBall(8, 2, 2), makeBall(7, 2, 1)];
    feed = mergeBallOrdered(feed, makeBall(8, 2, 2));

    assert.deepEqual(
      feed.map((b) => b.seq),
      [8, 7],
    );
  });
});
