import { groq } from "@ai-sdk/groq";
import { generateText } from "ai";
import { and, asc, eq, gt } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { db } from "@/db";
import { balls, matches } from "@/db/schema";
import { buildGroundedFallback, buildMatchContext } from "../ai/askContext";
import { enrichMatch } from "../utils/matchEnricher";

export const askRouter = Router();

const askBodySchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, "Question is too short")
    .max(300, "Question must be 300 characters or fewer"),
});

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

  const question = parsed.data.question;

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

    // Filter by `seq > matchStartSeq` so stats reflect only the active match loop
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
      res.json({
        answer: buildGroundedFallback(question, enriched, matchBalls),
      });
      return;
    }

    try {
      const { text } = await generateText({
        model: groq("openai/gpt-oss-20b"),
        temperature: 0.1,
        maxOutputTokens: 350,
        providerOptions: {
          groq: { reasoningEffort: "low" },
        },
        abortSignal: AbortSignal.timeout(6000),
        system:
          "You are Krikbuzz AI, a strictly grounded live cricket match assistant. Answer concisely (2-3 sentences max) using ONLY the provided MATCH DATA. Never invent players, scores, venues, dates, or external facts. If the MATCH DATA cannot answer the question, explicitly refuse by stating that the information is not available in the match data.",
        prompt: `MATCH DATA:\n${context}\n\nUSER QUESTION: ${question}`,
      });

      res.json({
        answer:
          text.trim() || buildGroundedFallback(question, enriched, matchBalls),
      });
    } catch (aiErr) {
      console.error("[Ask AI] Groq error (using grounded DB fallback):", aiErr);
      res.json({
        answer: buildGroundedFallback(question, enriched, matchBalls),
      });
    }
  } catch (err) {
    console.error("Error in /ask endpoint:", err);
    res.status(500).json({ error: "Failed to answer match question" });
  }
});
