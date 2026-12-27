import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { balls, predictions } from "@/db/schema";
import { MAX_OVERS_PER_INNINGS } from "./scorecard";

export type PredictionBucket = "0-5" | "6-10" | "11+";

const BUCKET_ORDER: PredictionBucket[] = ["0-5", "6-10", "11+"];

export interface MatchLockState {
  status: "upcoming" | "live" | "completed";
  currentInnings: number;
  currentOver: number;
  legalBallsInOver: number;
}

/**
 * Map total runs conceded in an over to its prediction bucket.
 */
export function getRunsBucket(runsInOver: number): PredictionBucket {
  if (runsInOver <= 5) return "0-5";
  if (runsInOver <= 10) return "6-10";
  return "11+";
}

/**
 * Award 10 points for an exact bucket match, 3 for an adjacent bucket, 0 otherwise.
 */
export function calculatePredictionPoints(
  predicted: PredictionBucket,
  actual: PredictionBucket,
): number {
  const diff = Math.abs(
    BUCKET_ORDER.indexOf(predicted) - BUCKET_ORDER.indexOf(actual),
  );
  if (diff === 0) return 10;
  if (diff === 1) return 3;
  return 0;
}

/**
 * Determine whether predictions are locked for `(targetInnings, targetOver)`.
 * Predictions lock immediately when the target over starts (either at least
 * one legal ball has been bowled or any extra delivery like WD/NB was recorded).
 */
export function isOverLockedForPrediction(
  match: MatchLockState,
  targetInnings: number,
  targetOver: number,
  hasDeliveryInTargetOver: boolean,
): boolean {
  if (match.status === "completed") return true;
  if (targetInnings < 1 || targetInnings > 2) return true;
  if (targetOver < 1 || targetOver > MAX_OVERS_PER_INNINGS) return true;

  if (targetInnings < match.currentInnings) return true;

  if (targetInnings === match.currentInnings) {
    if (targetOver <= match.currentOver) return true;
    if (targetOver === match.currentOver + 1 && match.legalBallsInOver > 0) {
      return true;
    }
    if (hasDeliveryInTargetOver) return true;
  }

  return false;
}

/**
 * Score all unscored predictions for a completed over within the current match loop.
 */
export async function scoreOverPredictions(
  matchId: string,
  innings: number,
  over: number,
  matchStartSeq: number,
): Promise<{
  scoredCount: number;
  actualBucket: PredictionBucket | null;
  totalRunsInOver: number;
}> {
  const overBalls = await db
    .select({ runs: balls.runs })
    .from(balls)
    .where(
      and(
        eq(balls.matchId, matchId),
        eq(balls.innings, innings),
        eq(balls.over, over),
        gt(balls.seq, matchStartSeq),
      ),
    );

  if (overBalls.length === 0) {
    return { scoredCount: 0, actualBucket: null, totalRunsInOver: 0 };
  }

  const totalRunsInOver = overBalls.reduce((sum, b) => sum + b.runs, 0);
  const actualBucket = getRunsBucket(totalRunsInOver);

  const pending = await db
    .select()
    .from(predictions)
    .where(
      and(
        eq(predictions.matchId, matchId),
        eq(predictions.matchStartSeq, matchStartSeq),
        eq(predictions.innings, innings),
        eq(predictions.over, over),
        isNull(predictions.pointsAwarded),
      ),
    );

  for (const pred of pending) {
    const pts = calculatePredictionPoints(pred.bucket, actualBucket);
    await db
      .update(predictions)
      .set({ pointsAwarded: pts })
      .where(eq(predictions.id, pred.id));
  }

  return {
    scoredCount: pending.length,
    actualBucket,
    totalRunsInOver,
  };
}
