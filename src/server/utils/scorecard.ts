// Max overs per innings for the always-live demo match
export const MAX_OVERS_PER_INNINGS = 5;

// Format overs string from completed overs and legal balls in current over (e.g., "4.3")
export function formatOvers(
  completedOvers: number,
  legalBallsInOver: number,
): string {
  return `${completedOvers}.${legalBallsInOver}`;
}

// Calculate total legal balls bowled so far in the current innings
export function getTotalLegalBalls(
  completedOvers: number,
  legalBallsInOver: number,
): number {
  return completedOvers * 6 + legalBallsInOver;
}

// Calculate run rate rounded to 2 decimal places (returns 0 if no legal balls bowled yet)
export function calculateRunRate(
  totalRuns: number,
  totalLegalBalls: number,
): number {
  if (totalLegalBalls <= 0) return 0;
  const oversDecimal = totalLegalBalls / 6;
  return Number((totalRuns / oversDecimal).toFixed(2));
}

// Calculate required run rate for innings 2 chase (returns null if not chasing or no balls left)
export function calculateRequiredRunRate(
  runsNeeded: number | null,
  ballsRemaining: number,
): number | null {
  if (runsNeeded === null || runsNeeded <= 0 || ballsRemaining <= 0)
    return null;
  const oversRemaining = ballsRemaining / 6;
  return Number((runsNeeded / oversRemaining).toFixed(2));
}
