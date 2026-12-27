import { Router } from "express";
import { and, asc, desc, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { balls, matches, predictions, users } from "@/db/schema";
import { requireAuth } from "../middleware/auth";
import { isOverLockedForPrediction } from "../utils/predictions";
import { MAX_OVERS_PER_INNINGS } from "../utils/scorecard";

export const predictionsRouter = Router();

const createPredictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(MAX_OVERS_PER_INNINGS),
  bucket: z.enum(["0-5", "6-10", "11+"]),
});

function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; cause?: { code?: string } };
  return e.code === "23505" || e.cause?.code === "23505";
}

// GET /api/matches/:id/predictions/me (fan's predictions for the active match loop)
predictionsRouter.get("/:id/predictions/me", requireAuth, async (req, res) => {
  const matchId = Array.isArray(req.params.id)
    ? req.params.id[0]
    : req.params.id;
  const userId = req.user!.id;

  try {
    const [match] = await db
      .select({ id: matches.id, matchStartSeq: matches.matchStartSeq })
      .from(matches)
      .where(eq(matches.id, matchId))
      .limit(1);

    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    const rows = await db
      .select({
        id: predictions.id,
        matchStartSeq: predictions.matchStartSeq,
        innings: predictions.innings,
        over: predictions.over,
        bucket: predictions.bucket,
        pointsAwarded: predictions.pointsAwarded,
      })
      .from(predictions)
      .where(
        and(
          eq(predictions.matchId, matchId),
          eq(predictions.userId, userId),
          eq(predictions.matchStartSeq, match.matchStartSeq),
        ),
      )
      .orderBy(asc(predictions.innings), asc(predictions.over));

    res.json({
      predictions: rows,
      matchStartSeq: match.matchStartSeq,
    });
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
    const result = await db.transaction(async (tx) => {
      const [match] = await tx
        .select()
        .from(matches)
        .where(eq(matches.id, matchId))
        .limit(1);

      if (!match) {
        return { status: 404 as const, error: "Match not found" };
      }

      const [firstBallInTargetOver] = await tx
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

      const locked = isOverLockedForPrediction(
        match,
        innings,
        over,
        Boolean(firstBallInTargetOver),
      );

      if (locked) {
        return {
          status: 409 as const,
          error: "Predictions are locked for this over",
        };
      }

      const existing = await tx
        .select({ id: predictions.id })
        .from(predictions)
        .where(
          and(
            eq(predictions.matchId, matchId),
            eq(predictions.userId, userId),
            eq(predictions.matchStartSeq, match.matchStartSeq),
            eq(predictions.innings, innings),
            eq(predictions.over, over),
          ),
        )
        .limit(1);

      if (existing.length > 0) {
        return {
          status: 409 as const,
          error: "You have already submitted a prediction for this over",
        };
      }

      const [created] = await tx
        .insert(predictions)
        .values({
          matchId,
          userId,
          matchStartSeq: match.matchStartSeq,
          innings,
          over,
          bucket,
        })
        .returning();

      return { status: 201 as const, prediction: created };
    });

    if (result.status !== 201) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(201).json({ prediction: result.prediction });
  } catch (err) {
    if (isUniqueViolation(err)) {
      res.status(409).json({
        error: "You have already submitted a prediction for this over",
      });
      return;
    }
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
      .orderBy(
        desc(sql`coalesce(sum(${predictions.pointsAwarded}), 0)`),
        desc(sql`count(${predictions.id})`),
        asc(users.name),
      );

    res.json({ leaderboard: rows });
  } catch (err) {
    console.error("Leaderboard error:", err);
    res.status(500).json({ error: "Failed to fetch leaderboard" });
  }
});
