import { groq } from "@ai-sdk/groq";
import { generateText } from "ai";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { balls } from "@/db/schema";
import { wsHub } from "../ws/hub";

type BallRow = typeof balls.$inferSelect;

/**
 * Deterministic 0ms fallback commentary.
 * Decision: Guarantees instant, accurate commentary when no viewers are connected,
 * on routine dot/single balls (to save API quota), or if Groq hits rate limits/timeouts.
 */
function buildFallbackCommentary(ball: BallRow): string {
  if (ball.isWicket) {
    return `OUT! ${ball.batsman} is ${ball.wicketType || "dismissed"} off ${ball.bowler}!`;
  }
  if (ball.isExtra) {
    return `${ball.extraType} signaled by the umpire — ${ball.runs} extra run${ball.runs === 1 ? "" : "s"} added.`;
  }
  if (ball.runs === 6) {
    return `SIX! ${ball.batsman} launches ${ball.bowler} high over the boundary!`;
  }
  if (ball.runs === 4) {
    return `FOUR! Crisp boundary by ${ball.batsman} off ${ball.bowler}.`;
  }
  if (ball.runs === 0) {
    return `Dot ball — ${ball.bowler} keeps it tight against ${ball.batsman}.`;
  }
  return `${ball.batsman} works ${ball.bowler} for ${ball.runs} run${ball.runs === 1 ? "" : "s"}.`;
}

/**
 * Generates 1-line ball commentary asynchronously (fire-and-forget).
 * Decision: Decoupled from `bowlNextBall` so live scoreboard updates reach WebSocket
 * clients in <50ms without waiting 500–800ms for the LLM response.
 */
export async function generateBallCommentaryAsync(
  ball: BallRow,
  scoreContext: string,
) {
  let commentaryText = buildFallbackCommentary(ball);

  /**
   * Quota Guard (Cost & Rate-Limit Protection):
   * Groq free tier allows ~10 RPM / 100 RPD on `openai/gpt-oss-20b`.
   * Since the demo match bowls every 3 seconds (20 balls/min), calling Groq on every
   * single ball would exhaust RPM within 30 seconds and break Chat Moderation / Ask AI.
   * Solution: Call Groq ONLY when at least 1 live viewer is connected AND the delivery
   * is a key moment (Wicket, 4, 6, or the final ball of an over).
   */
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
        // Decision: `gpt-oss-20b` is a reasoning model; internal reasoning tokens count
        // toward maxOutputTokens. Setting 256 + reasoningEffort: "low" prevents empty text outputs.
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
      // Fail open to deterministic fallback so commentary never stays blank
      console.error("[AI Commentary] Groq error (using fallback):", err);
    }
  }

  // Persist commentary to Postgres and broadcast an incremental update to live clients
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
 * Decision: Guarded by active room size so idle background loops never waste daily quota.
 */
export async function generateInningsSummaryAsync(
  matchId: string,
  innings: number,
  summaryContext: string,
) {
  if (wsHub.getRoomSize(matchId) === 0 || !process.env.GROQ_API_KEY) {
    return;
  }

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

    const summary = text.trim();
    if (!summary) return;

    wsHub.broadcastEvent(matchId, {
      type: "summary",
      innings,
      summary,
    });
  } catch (err) {
    console.error("[AI Summary] Groq error:", err);
  }
}
