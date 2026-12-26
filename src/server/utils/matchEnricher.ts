import { matches } from "@/db/schema";
import {
  MAX_OVERS_PER_INNINGS,
  calculateRequiredRunRate,
  calculateRunRate,
  formatOvers,
  getTotalLegalBalls,
} from "./scorecard";

/**
 * Compute derived live scoreboard metrics (overs, CRR, RRR, chase equation)
 * from a persisted match row so REST, WS, and AI layers share one canonical shape.
 */
export function enrichMatch(match: typeof matches.$inferSelect) {
  const totalLegalBalls = getTotalLegalBalls(
    match.currentOver,
    match.legalBallsInOver,
  );
  const maxLegalBalls = MAX_OVERS_PER_INNINGS * 6;
  const ballsRemaining = Math.max(0, maxLegalBalls - totalLegalBalls);

  const bowlingTeam =
    match.battingTeam === match.teamA ? match.teamB : match.teamA;

  const runsNeeded =
    match.currentInnings === 2 && match.targetRuns !== null
      ? Math.max(0, match.targetRuns - match.totalRuns)
      : null;

  return {
    ...match,
    bowlingTeam,
    overs: formatOvers(match.currentOver, match.legalBallsInOver),
    runRate: calculateRunRate(match.totalRuns, totalLegalBalls),
    runsNeeded,
    ballsRemaining,
    requiredRunRate: calculateRequiredRunRate(runsNeeded, ballsRemaining),
  };
}
