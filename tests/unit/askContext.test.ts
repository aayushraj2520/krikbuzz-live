import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildGroundedFallback,
  buildMatchContext,
  computePlayerStats,
  type BallRecord,
  type EnrichedMatch,
} from "@/server/ai/askContext";

const sampleMatch: EnrichedMatch = {
  id: "demo",
  title: "India vs Australia - T20 Live Demo",
  teamA: "IND",
  teamB: "AUS",
  battingTeam: "IND",
  bowlingTeam: "AUS",
  tossText: "IND won the toss and elected to bat",
  innings1Score: null,
  targetRuns: null,
  resultText: null,
  status: "live",
  currentInnings: 1,
  currentOver: 1,
  legalBallsInOver: 2,
  totalRuns: 17,
  wickets: 1,
  lastSeq: 9,
  matchStartSeq: 0,
  createdAt: new Date(),
  overs: "1.2",
  runRate: 12.75,
  runsNeeded: null,
  ballsRemaining: 22,
  requiredRunRate: null,
};

function makeBall(overrides: Partial<BallRecord>): BallRecord {
  return {
    id: "ball-1",
    matchId: "demo",
    seq: 1,
    innings: 1,
    over: 1,
    ballInOver: 1,
    runs: 0,
    batRuns: 0,
    isExtra: false,
    extraType: null,
    isLegal: true,
    isWicket: false,
    wicketType: null,
    batsman: "R. Sharma",
    bowler: "M. Starc",
    commentary: null,
    createdAt: new Date(),
    ...overrides,
  };
}

const sampleBalls: BallRecord[] = [
  makeBall({ id: "b1", seq: 1, runs: 4, batRuns: 4, batsman: "R. Sharma" }),
  makeBall({ id: "b2", seq: 2, ballInOver: 2, runs: 6, batRuns: 6, batsman: "V. Kohli" }),
  makeBall({
    id: "b3",
    seq: 3,
    ballInOver: 3,
    runs: 1,
    batRuns: 0,
    isExtra: true,
    extraType: "WD",
    isLegal: false,
    batsman: "V. Kohli",
  }),
  makeBall({
    id: "b4",
    seq: 4,
    ballInOver: 3,
    runs: 0,
    batRuns: 0,
    isWicket: true,
    wicketType: "bowled",
    batsman: "R. Sharma",
    bowler: "P. Cummins",
  }),
];

describe("askContext grounding and fallback", () => {
  it("computes batter and bowler stats strictly from stored balls", () => {
    const { batters, bowlers, extrasTotal } = computePlayerStats(sampleBalls);

    assert.equal(extrasTotal, 1);
    assert.equal(batters[0].name, "V. Kohli");
    assert.equal(batters[0].runs, 6);
    assert.equal(batters[0].balls, 1);
    assert.equal(bowlers[0].name, "P. Cummins");
    assert.equal(bowlers[0].wickets, 1);
  });

  it("formats grounded match context without inventing stats", () => {
    const context = buildMatchContext(sampleMatch, sampleBalls);
    assert.match(context, /IND/);
    assert.match(context, /V\. Kohli: 6\(1\)/);
    assert.match(context, /P\. Cummins: 1\/0/);
    assert.match(context, /Total Extras \(current match\): 1/);
  });

  it("answers top scorer and leading bowler from DB and refuses unknown topics", () => {
    const scorerAns = buildGroundedFallback(
      "Who is the top scorer?",
      sampleMatch,
      sampleBalls,
    );
    assert.match(scorerAns, /V\. Kohli/);
    assert.match(scorerAns, /6 runs/);

    const bowlerAns = buildGroundedFallback(
      "Who took the most wickets?",
      sampleMatch,
      sampleBalls,
    );
    assert.match(bowlerAns, /P\. Cummins/);

    const refusal = buildGroundedFallback(
      "What is the weather forecast in Mumbai tomorrow?",
      sampleMatch,
      sampleBalls,
    );
    assert.match(refusal, /not available in the match data/i);
  });
});
