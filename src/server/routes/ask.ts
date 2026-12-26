import { groq } from "@ai-sdk/groq";
import { generateText } from "ai";
import { and, asc, eq, gt } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { db } from "@/db";
import { balls, matches } from "@/db/schema";
import { enrichMatch } from "./matches";

export const askRouter = Router();

const askBodySchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, "Question is too short")
    .max(300, "Question must be 300 characters or fewer"),
});

/**
 * Aggregates exact batting, bowling, and recent-ball stats strictly from Postgres.
 * Decision: Grounding the LLM in pre-computed deterministic stats prevents hallucinations
 * and keeps the prompt compact and fast.
 */
function buildMatchContext(
  enriched: ReturnType<typeof enrichMatch>,
  matchBalls: Array<typeof balls.$inferSelect>,
) {
  const batterStats = new Map<
    string,
    { runs: number; balls: number; fours: number; sixes: number; out: boolean }
  >();
  const bowlerStats = new Map<
    string,
    { runs: number; legalBalls: number; wickets: number }
  >();

  for (const b of matchBalls) {
    const bat = batterStats.get(b.batsman) || {
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      out: false,
    };
    bat.runs += b.batRuns;
    if (b.isLegal) bat.balls += 1;
    if (b.batRuns === 4) bat.fours += 1;
    if (b.batRuns === 6) bat.sixes += 1;
    if (b.isWicket) bat.out = true;
    batterStats.set(b.batsman, bat);

    const bowl = bowlerStats.get(b.bowler) || {
      runs: 0,
      legalBalls: 0,
      wickets: 0,
    };
    bowl.runs += b.runs;
    if (b.isLegal) bowl.legalBalls += 1;
    if (b.isWicket) bowl.wickets += 1;
    bowlerStats.set(b.bowler, bowl);
  }

  const topBatters = [...batterStats.entries()]
    .sort((a, b) => b[1].runs - a[1].runs)
    .map(
      ([name, s]) =>
        `${name}: ${s.runs}(${s.balls}) [4s:${s.fours}, 6s:${s.sixes}${s.out ? ", out" : ""}]`,
    )
    .join("; ");

  const topBowlers = [...bowlerStats.entries()]
    .sort((a, b) => b[1].wickets - a[1].wickets || a[1].runs - b[1].runs)
    .map(
      ([name, s]) =>
        `${name}: ${s.wickets}/${s.runs} (${Math.floor(s.legalBalls / 6)}.${s.legalBalls % 6} ov)`,
    )
    .join("; ");

  const recentBalls = matchBalls
    .slice(-6)
    .map(
      (b) =>
        `Innings ${b.innings} Ov ${b.over}.${b.ballInOver}: ${b.bowler} to ${b.batsman} -> ${
          b.isWicket
            ? `W(${b.wicketType})`
            : b.isExtra
              ? `${b.extraType}+${b.runs}`
              : `${b.runs}r`
        }`,
    )
    .join(" | ");

  return [
    `Match: ${enriched.title} (${enriched.teamA} vs ${enriched.teamB})`,
    `Status: ${enriched.status} | Toss: ${enriched.tossText}`,
    `Current Innings: ${enriched.currentInnings} | Batting: ${enriched.battingTeam} | Bowling: ${enriched.bowlingTeam}`,
    `Current Score: ${enriched.totalRuns}/${enriched.wickets} in ${enriched.overs} overs (CRR: ${enriched.runRate})`,
    enriched.innings1Score
      ? `Innings 1 Score: ${enriched.innings1Score}`
      : null,
    enriched.targetRuns
      ? `Target: ${enriched.targetRuns} | Runs Needed: ${enriched.runsNeeded} off ${enriched.ballsRemaining} balls (RRR: ${enriched.requiredRunRate ?? "N/A"})`
      : null,
    enriched.resultText ? `Result: ${enriched.resultText}` : null,
    `Batters: ${topBatters || "No balls bowled yet"}`,
    `Bowlers: ${topBowlers || "No balls bowled yet"}`,
    `Last 6 Balls: ${recentBalls || "None"}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Deterministic DB fallback used if Groq is rate-limited (429) or times out.
 * Decision: Never return a broken 500 error to the user when we already have
 * live grounded match stats in Postgres.
 */
function buildGroundedFallback(
  enriched: ReturnType<typeof enrichMatch>,
  matchBalls: Array<typeof balls.$inferSelect>,
): string {
  const lastBall = matchBalls[matchBalls.length - 1];
  const lines = [
    `${enriched.battingTeam} are ${enriched.totalRuns}/${enriched.wickets} in ${enriched.overs} overs (CRR: ${enriched.runRate.toFixed(2)}).`,
    lastBall
      ? `Latest delivery: ${lastBall.bowler} to ${lastBall.batsman}.`
      : null,
    enriched.runsNeeded !== null
      ? `Need ${enriched.runsNeeded} runs in ${enriched.ballsRemaining} balls (Target ${enriched.targetRuns}).`
      : null,
  ].filter(Boolean);

  return lines.join(" ");
}

// POST /api/matches/:id/ask
askRouter.post("/:id/ask", async (req, res) => {
  const matchId = Array.isArray(req.params.id)
    ? req.params.id[0]
    : req.params.id;
  const parsed = askBodySchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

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

    // Decision: Filter by `seq > matchStartSeq` so stats reflect ONLY the active match loop
    const matchBalls = await db
      .select()
      .from(balls)
      .where(
        and(eq(balls.matchId, matchId), gt(balls.seq, match.matchStartSeq)),
      )
      .orderBy(asc(balls.seq));

    const enriched = enrichMatch(match);
    const context = buildMatchContext(enriched, matchBalls);

    if (!process.env.GROQ_API_KEY) {
      res.json({ answer: buildGroundedFallback(enriched, matchBalls) });
      return;
    }

    try {
      const { text } = await generateText({
        model: groq("openai/gpt-oss-20b"),
        temperature: 0.2,
        maxOutputTokens: 350,
        providerOptions: {
          groq: { reasoningEffort: "low" },
        },
        abortSignal: AbortSignal.timeout(6000),
        system:
          "You are Krikbuzz AI, a live cricket match assistant. Answer the user's question concisely (2-3 sentences max) using ONLY the provided match data. Never invent players, scores, or facts. If a stat is not in the data, clearly say so.",
        prompt: `MATCH DATA:\n${context}\n\nUSER QUESTION: ${parsed.data.question}`,
      });

      res.json({
        answer: text.trim() || buildGroundedFallback(enriched, matchBalls),
      });
    } catch (aiErr) {
      // Graceful degradation: serve grounded DB stats instead of failing with 500
      console.error("[Ask AI] Groq error (using grounded DB fallback):", aiErr);
      res.json({ answer: buildGroundedFallback(enriched, matchBalls) });
    }
  } catch (err) {
    console.error("Error in /ask endpoint:", err);
    res.status(500).json({ error: "Failed to answer match question" });
  }
});
