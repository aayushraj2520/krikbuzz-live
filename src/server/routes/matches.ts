import { Router } from "express";
import { and, asc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { balls, matches } from "@/db/schema";
import {
  MAX_OVERS_PER_INNINGS,
  calculateRequiredRunRate,
  calculateRunRate,
  formatOvers,
  getTotalLegalBalls,
} from "../utils/scorecard";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { bowlNextBall } from "../simulator/engine";

export const matchesRouter = Router();

// Exported so the simulator and WebSocket hub can reuse the exact same scoreboard shape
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

// GET /api/matches
matchesRouter.get("/", async (_req, res) => {
  try {
    const allMatches = await db.select().from(matches);
    const enriched = allMatches.map(enrichMatch);

    res.json({ matches: enriched });
  } catch (err) {
    console.error("Error fetching matches:", err);
    res.status(500).json({ error: "Failed to fetch matches" });
  }
});

// GET /api/matches/:id
matchesRouter.get("/:id", async (req, res) => {
  const matchId = req.params.id;

  try {
    const [match] = await db
      .select()
      .from(matches)
      .where(eq(matches.id, matchId))
      .limit(1);

    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    res.json({ match: enrichMatch(match) });
  } catch (err) {
    console.error("Error fetching match:", err);
    res.status(500).json({ error: "Failed to fetch match" });
  }
});

// GET /api/matches/:id/balls?since=<seq>
matchesRouter.get("/:id/balls", async (req, res) => {
  const matchId = req.params.id;
  const rawSince = req.query.since;

  // Default to 0 if 'since' is not provided
  const since = rawSince !== undefined ? Number(rawSince) : 0;

  if (!Number.isInteger(since) || since < 0) {
    res
      .status(400)
      .json({ error: 'Query param "since" must be a non-negative integer' });
    return;
  }

  try {
    // Verify match exists
    const [match] = await db
      .select({ id: matches.id })
      .from(matches)
      .where(eq(matches.id, matchId))
      .limit(1);

    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    // Fetch every ball strictly after 'since', ordered by seq ascending
    const missedBalls = await db
      .select()
      .from(balls)
      .where(and(eq(balls.matchId, matchId), gt(balls.seq, since)))
      .orderBy(asc(balls.seq));

    res.json({ balls: missedBalls });
  } catch (err) {
    console.error("Error fetching balls:", err);
    res.status(500).json({ error: "Failed to fetch balls" });
  }
});



// POST /api/matches/:id/simulate (Admin only: manually trigger the next ball)
matchesRouter.post("/:id/simulate", requireAuth, requireAdmin, async (req, res) => {
  const matchId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  try {
    const result = await bowlNextBall(matchId);
    res.status(201).json(result);
  } catch (err) {
    console.error("Error simulating ball:", err);
    res.status(404).json({ error: "Match not found or simulation failed" });
  }
});