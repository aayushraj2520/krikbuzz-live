import { Router } from "express";
import { and, asc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { balls, matches } from "@/db/schema";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { bowlNextBall } from "../simulator/engine";
import { enrichMatch } from "../utils/matchEnricher";

export { enrichMatch };

export const matchesRouter = Router();

// GET /api/matches
matchesRouter.get("/", async (_req, res) => {
  try {
    const allMatches = await db.select().from(matches);
    res.json({ matches: allMatches.map(enrichMatch) });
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
  const since = rawSince !== undefined ? Number(rawSince) : 0;

  if (!Number.isInteger(since) || since < 0) {
    res
      .status(400)
      .json({ error: 'Query param "since" must be a non-negative integer' });
    return;
  }

  try {
    const [match] = await db
      .select({ id: matches.id })
      .from(matches)
      .where(eq(matches.id, matchId))
      .limit(1);

    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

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

// POST /api/matches/:id/simulate (admin only: manually bowl next delivery)
matchesRouter.post(
  "/:id/simulate",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const matchId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    try {
      const result = await bowlNextBall(matchId);
      res.status(201).json(result);
    } catch (err) {
      console.error("Error simulating ball:", err);
      res.status(404).json({ error: "Match not found or simulation failed" });
    }
  },
);
