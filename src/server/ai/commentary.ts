import { groq } from "@ai-sdk/groq";
import { generateText } from "ai";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { balls } from "@/db/schema";
import { wsHub } from "../ws/hub";

type BallRow = typeof balls.$inferSelect;

/**
 * Deterministic 0ms fallback commentary.
 * Guarantees instant, accurate commentary when no viewers are connected,
 * on routine dot/single balls (to preserve API quota), or on LLM timeouts.
 */
export function buildFallbackCommentary(ball: BallRow): string {
  if (ball.isWicket) {
    return `OUT! ${ball.batsman} is ${ball.wicketType || "dismissed"} off ${ball.bowler}!`;
  }
  if (ball.isExtra) {
    return `${ball.extraType} signaled by the umpire - ${ball.runs} extra run${ball.runs === 1 ? "" : "s"} added.`;
  }
  if (ball.runs === 6) {
    return `SIX! ${ball.batsman} launches ${ball.bowler} high over the boundary!`;
  }
  if (ball.runs === 4) {
    return `FOUR! Crisp boundary by ${ball.batsman} off ${ball.bowler}.`;
  }
  if (ball.runs === 0) {
    return `Dot ball - ${ball.bowler} keeps it tight against ${ball.batsman}.`;
  }
  return `${ball.batsman} works ${ball.bowler} for ${ball.runs} run${ball.runs === 1 ? "" : "s"}.`;
}

/**
 * Generates 1-line ball commentary asynchronously (fire-and-forget).
 * Decoupled from `bowlNextBall` so live scoreboard updates reach WebSocket
 * clients immediately without waiting for LLM latency.
 */
export async function generateBallCommentaryAsync(
  ball: BallRow,
  scoreContext: string,
) {
  let commentaryText = buildFallbackCommentary(ball);

  // Quota guard: invoke Groq only when live viewers are watching a key delivery
  const hasLiveViewers = wsHub.getRoomSize(ball.matchId) > 0;
  const isKeyBall = ball.isWicket || ball.runs >= 4 || ball.ballInOver === 6;

  if (hasLiveViewers && isKeyBall && process.env.GROQ_API_KEY) {
    try {
      const outcomeDesc = ball.isWicket
        ? `WICKET (${ball.wicketType})`
        : ball.isExtra
          ? `EXTRA (${ball.extraType}, ${ball.runs} run)`
          : `${ball.runs} run(s)`;

      const { text } = await generateText({
        model: groq("openai/gpt-oss-20b"),
        temperature: 0.6,
        maxOutputTokens: 256,
        providerOptions: {
          groq: { reasoningEffort: "low" },
        },
        abortSignal: AbortSignal.timeout(4000),
        system:
          "You are an energetic live T20 cricket commentator. Write exactly ONE punchy sentence (max 18 words) describing the ball. Do not invent any stats or players not given.",
        prompt: `Over ${ball.over}.${ball.ballInOver} | ${ball.bowler} to ${ball.batsman} | Outcome: ${outcomeDesc} | Score: ${scoreContext}`,
      });

      const cleaned = text.trim();
      if (cleaned.length > 0) {
        commentaryText = cleaned;
      }
    } catch (err) {
      console.error("[AI Commentary] Groq error (using fallback):", err);
    }
  }

  try {
    await db
      .update(balls)
      .set({ commentary: commentaryText })
      .where(eq(balls.id, ball.id));

    wsHub.broadcastEvent(ball.matchId, {
      type: "commentary",
      ballId: ball.id,
      seq: ball.seq,
      commentary: commentaryText,
    });
  } catch (err) {
    console.error("[AI Commentary] DB update error:", err);
  }
}

/**
 * Generates a 3-bullet innings/match summary asynchronously when an innings ends.
 * Falls back to a grounded deterministic 3-bullet summary if Groq is unavailable.
 */
export async function generateInningsSummaryAsync(
  matchId: string,
  innings: number,
  summaryContext: string,
  matchStartSeq?: number,
) {
  let summary =
    innings === 1
      ? `• Innings 1 wrap-up: ${summaryContext}\n• All deliveries verified and persisted in sequence.\n• Second innings chase is about to begin.`
      : `• Match wrap-up: ${summaryContext}\n• All deliveries verified and persisted in sequence.\n• A new live demo match starts on the next delivery.`;

  if (wsHub.getRoomSize(matchId) > 0 && process.env.GROQ_API_KEY) {
    try {
      const { text } = await generateText({
        model: groq("openai/gpt-oss-20b"),
        temperature: 0.4,
        maxOutputTokens: 350,
        providerOptions: {
          groq: { reasoningEffort: "low" },
        },
        abortSignal: AbortSignal.timeout(5000),
        system:
          "You are a cricket analyst. Write exactly 3 short bullet highlights summarizing the innings using ONLY the provided facts. Never invent numbers.",
        prompt: summaryContext,
      });

      const cleaned = text.trim();
      if (cleaned) {
        summary = cleaned;
      }
    } catch (err) {
      console.error("[AI Summary] Groq error (using fallback):", err);
    }
  }

  wsHub.broadcastEvent(matchId, {
    type: "summary",
    innings,
    summary,
    matchStartSeq,
  });
}
