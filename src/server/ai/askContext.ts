import { balls } from "@/db/schema";
import type { enrichMatch } from "../utils/matchEnricher";

export type EnrichedMatch = ReturnType<typeof enrichMatch>;
export type BallRecord = typeof balls.$inferSelect;

export interface BatterStats {
  name: string;
  innings: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
}

export interface BowlerStats {
  name: string;
  innings: number;
  runs: number;
  legalBalls: number;
  wickets: number;
}

export function computePlayerStats(matchBalls: BallRecord[]): {
  batters: BatterStats[];
  bowlers: BowlerStats[];
  extrasTotal: number;
} {
  const batterMap = new Map<string, BatterStats>();
  const bowlerMap = new Map<string, BowlerStats>();
  let extrasTotal = 0;

  for (const b of matchBalls) {
    if (b.isExtra) {
      extrasTotal += b.runs;
    }

    const batKey = `${b.innings}:${b.batsman}`;
    const bat = batterMap.get(batKey) ?? {
      name: b.batsman,
      innings: b.innings,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      out: false,
    };
    bat.runs += b.batRuns;
    if (b.isLegal) bat.balls += 1;
    if (b.batRuns === 4) bat.fours += 1;
    if (b.batRuns === 6) bat.sixes += 1;
    if (b.isWicket) bat.out = true;
    batterMap.set(batKey, bat);

    const bowlKey = `${b.innings}:${b.bowler}`;
    const bowl = bowlerMap.get(bowlKey) ?? {
      name: b.bowler,
      innings: b.innings,
      runs: 0,
      legalBalls: 0,
      wickets: 0,
    };
    bowl.runs += b.runs;
    if (b.isLegal) bowl.legalBalls += 1;
    if (b.isWicket) bowl.wickets += 1;
    bowlerMap.set(bowlKey, bowl);
  }

  const batters = [...batterMap.values()].sort(
    (a, b) => b.runs - a.runs || a.balls - b.balls,
  );
  const bowlers = [...bowlerMap.values()].sort(
    (a, b) => b.wickets - a.wickets || a.runs - b.runs,
  );

  return { batters, bowlers, extrasTotal };
}

/**
 * Aggregate exact batting, bowling, extras, and recent-ball stats strictly
 * from Postgres rows so the LLM is grounded in verified numbers only.
 */
export function buildMatchContext(
  enriched: EnrichedMatch,
  matchBalls: BallRecord[],
): string {
  const { batters, bowlers, extrasTotal } = computePlayerStats(matchBalls);

  const topBatters = batters
    .map(
      (s) =>
        `Inn ${s.innings} ${s.name}: ${s.runs}(${s.balls}) [4s:${s.fours}, 6s:${s.sixes}${s.out ? ", out" : ""}]`,
    )
    .join("; ");

  const topBowlers = bowlers
    .map(
      (s) =>
        `Inn ${s.innings} ${s.name}: ${s.wickets}/${s.runs} (${Math.floor(s.legalBalls / 6)}.${s.legalBalls % 6} ov)`,
    )
    .join("; ");

  const recentBalls = matchBalls
    .slice(-6)
    .map(
      (b) =>
        `Inn ${b.innings} Ov ${b.over}.${b.ballInOver}: ${b.bowler} to ${b.batsman} -> ${
          b.isWicket
            ? `W(${b.wicketType})`
            : b.isExtra
              ? `${b.extraType}+${b.runs}`
              : `${b.runs}r`
        }`,
    )
    .join(" | ");

  return [
    `Match: ${enriched.title} (${enriched.teamA} vs ${enriched.teamB})`,
    `Status: ${enriched.status} | Toss: ${enriched.tossText}`,
    `Current Innings: ${enriched.currentInnings} | Batting: ${enriched.battingTeam} | Bowling: ${enriched.bowlingTeam}`,
    `Current Score: ${enriched.totalRuns}/${enriched.wickets} in ${enriched.overs} overs (CRR: ${enriched.runRate})`,
    `Total Extras (current match): ${extrasTotal}`,
    enriched.innings1Score
      ? `Innings 1 Score: ${enriched.innings1Score}`
      : null,
    enriched.targetRuns
      ? `Target: ${enriched.targetRuns} | Runs Needed: ${enriched.runsNeeded} off ${enriched.ballsRemaining} balls (RRR: ${enriched.requiredRunRate ?? "N/A"})`
      : null,
    enriched.resultText ? `Result: ${enriched.resultText}` : null,
    `Batters: ${topBatters || "No balls bowled yet"}`,
    `Bowlers: ${topBowlers || "No balls bowled yet"}`,
    `Last 6 Balls: ${recentBalls || "None"}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Deterministic DB-grounded answer builder used when GROQ_API_KEY is missing
 * or the LLM times out/rate-limits. Never invents stats and refuses unrelated queries.
 */
export function buildGroundedFallback(
  question: string,
  enriched: EnrichedMatch,
  matchBalls: BallRecord[],
): string {
  const q = question.toLowerCase();
  const { batters, bowlers } = computePlayerStats(matchBalls);

  if (q.includes("top scorer") || q.includes("most runs") || q.includes("highest run")) {
    if (batters.length === 0) {
      return "No deliveries have been bowled yet in this match, so there is no top scorer yet.";
    }
    const top = batters[0];
    return `The top scorer so far is ${top.name} with ${top.runs} runs off ${top.balls} balls (Innings ${top.innings}).`;
  }

  if (q.includes("bowler") || q.includes("wicket") || q.includes("most wickets")) {
    if (bowlers.length === 0) {
      return "No deliveries have been bowled yet in this match, so no bowling figures are recorded.";
    }
    const best = bowlers[0];
    return `The leading bowler so far is ${best.name} with ${best.wickets}/${best.runs} in ${Math.floor(best.legalBalls / 6)}.${best.legalBalls % 6} overs (Innings ${best.innings}).`;
  }

  const isMatchQuestion =
    /\b(score|run|runs|over|overs|rate|crr|rrr|target|need|batter|batsman|toss|win|won|status|innings|ball)\b/.test(
      q,
    );

  if (!isMatchQuestion) {
    return "I can only answer questions using the live scorecard and ball-by-ball data stored for this match, and that information is not available in the match data.";
  }

  const lastBall = matchBalls[matchBalls.length - 1];
  const lines = [
    `${enriched.battingTeam} are ${enriched.totalRuns}/${enriched.wickets} in ${enriched.overs} overs (CRR: ${enriched.runRate.toFixed(2)}).`,
    lastBall
      ? `Latest delivery: ${lastBall.bowler} to ${lastBall.batsman}.`
      : null,
    enriched.runsNeeded !== null
      ? `Need ${enriched.runsNeeded} runs in ${enriched.ballsRemaining} balls (Target ${enriched.targetRuns}).`
      : null,
  ].filter(Boolean);

  return lines.join(" ");
}
