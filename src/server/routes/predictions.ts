import { Router } from "express";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { balls, matches, predictions, users } from "@/db/schema";
import { requireAuth } from "../middleware/auth";
import { MAX_OVERS_PER_INNINGS } from "../utils/scorecard";

export const predictionsRouter = Router();

const createPredictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(MAX_OVERS_PER_INNINGS),
  bucket: z.enum(["0-5", "6-10", "11+"]),
});

// GET /api/matches/:id/predictions/me (fan's predictions for the match)
predictionsRouter.get("/:id/predictions/me", requireAuth, async (req, res) => {
  const matchId = Array.isArray(req.params.id)
    ? req.params.id[0]
    : req.params.id;
  const userId = req.user!.id;

  try {
    const rows = await db
      .select({
        id: predictions.id,
        innings: predictions.innings,
        over: predictions.over,
        bucket: predictions.bucket,
        pointsAwarded: predictions.pointsAwarded,
      })
      .from(predictions)
      .where(
        and(eq(predictions.matchId, matchId), eq(predictions.userId, userId)),
      );

    res.json({ predictions: rows });
  } catch (err) {
    console.error("Fetch user predictions error:", err);
    res.status(500).json({ error: "Failed to fetch predictions" });
  }
});

// POST /api/matches/:id/predictions
predictionsRouter.post("/:id/predictions", requireAuth, async (req, res) => {
  const matchId = Array.isArray(req.params.id)
    ? req.params.id[0]
    : req.params.id;
  const parsed = createPredictionSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

  const { innings, over, bucket } = parsed.data;
  const userId = req.user!.id;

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

    // Also verify whether any delivery (including an opening wide/no-ball) has started this over
    const [firstBallInTargetOver] = await db
      .select({ id: balls.id })
      .from(balls)
      .where(
        and(
          eq(balls.matchId, matchId),
          eq(balls.innings, innings),
          eq(balls.over, over),
          gt(balls.seq, match.matchStartSeq),
        ),
      )
      .limit(1);

    const isPastInnings = innings < match.currentInnings;
    const isSameInningsLocked =
      innings === match.currentInnings &&
      (over <= match.currentOver ||
        (over === match.currentOver + 1 && match.legalBallsInOver > 0) ||
        Boolean(firstBallInTargetOver));

    if (match.status === "completed" || isPastInnings || isSameInningsLocked) {
      res.status(409).json({ error: "Predictions are locked for this over" });
      return;
    }

    const existing = await db
      .select({ id: predictions.id })
      .from(predictions)
      .where(
        and(
          eq(predictions.matchId, matchId),
          eq(predictions.userId, userId),
          eq(predictions.innings, innings),
          eq(predictions.over, over),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      res.status(409).json({
        error: "You have already submitted a prediction for this over",
      });
      return;
    }

    const [created] = await db
      .insert(predictions)
      .values({
        matchId,
        userId,
        innings,
        over,
        bucket,
      })
      .returning();

    res.status(201).json({ prediction: created });
  } catch (err) {
    console.error("Prediction error:", err);
    res.status(500).json({ error: "Failed to save prediction" });
  }
});

// GET /api/matches/:id/leaderboard
predictionsRouter.get("/:id/leaderboard", async (req, res) => {
  const matchId = Array.isArray(req.params.id)
    ? req.params.id[0]
    : req.params.id;

  try {
    const rows = await db
      .select({
        userId: predictions.userId,
        name: users.name,
        totalPoints: sql<number>`coalesce(sum(${predictions.pointsAwarded}), 0)::int`,
        predictionsCount: sql<number>`count(${predictions.id})::int`,
      })
      .from(predictions)
      .innerJoin(users, eq(predictions.userId, users.id))
      .where(eq(predictions.matchId, matchId))
      .groupBy(predictions.userId, users.name)
      .orderBy(desc(sql`coalesce(sum(${predictions.pointsAwarded}), 0)`));

    res.json({ leaderboard: rows });
  } catch (err) {
    console.error("Leaderboard error:", err);
    res.status(500).json({ error: "Failed to fetch leaderboard" });
  }
});
