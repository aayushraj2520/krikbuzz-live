import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { balls, predictions } from "@/db/schema";

export type PredictionBucket = "0-5" | "6-10" | "11+";

const BUCKET_ORDER: PredictionBucket[] = ["0-5", "6-10", "11+"];

// Map total runs in an over to its bucket
export function getRunsBucket(runsInOver: number): PredictionBucket {
  if (runsInOver <= 5) return "0-5";
  if (runsInOver <= 10) return "6-10";
  return "11+";
}

// Award 10 points for exact bucket, 3 for adjacent bucket, 0 otherwise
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

// Score all unscored predictions for a completed over
export async function scoreOverPredictions(
  matchId: string,
  innings: number,
  over: number,
  matchStartSeq: number,
) {
  // Fetch balls of this specific over in the current match loop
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

  if (overBalls.length === 0) return;

  const totalRunsInOver = overBalls.reduce((sum, b) => sum + b.runs, 0);
  const actualBucket = getRunsBucket(totalRunsInOver);

  // Find all pending predictions for this over
  const pending = await db
    .select()
    .from(predictions)
    .where(
      and(
        eq(predictions.matchId, matchId),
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
}
