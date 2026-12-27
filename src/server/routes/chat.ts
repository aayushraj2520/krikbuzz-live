import { Router } from "express";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { chatMessages, matches } from "@/db/schema";
import { moderateChatMessage } from "../ai/moderation";
import { requireAuth } from "../middleware/auth";
import { checkChatRateLimit } from "../redis/client";
import { wsHub } from "../ws/hub";

export const chatRouter = Router();

const chatBodySchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(500, "Message must be 500 characters or fewer"),
});

// GET /api/matches/:id/chat (latest 50 messages in chronological order)
chatRouter.get("/:id/chat", async (req, res) => {
  const matchId = Array.isArray(req.params.id)
    ? req.params.id[0]
    : req.params.id;

  try {
    const rows = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.matchId, matchId))
      .orderBy(desc(chatMessages.createdAt))
      .limit(50);

    res.json({ messages: rows.reverse() });
  } catch (err) {
    console.error("Error fetching chat:", err);
    res.status(500).json({ error: "Failed to fetch chat messages" });
  }
});

// POST /api/matches/:id/chat
chatRouter.post("/:id/chat", requireAuth, async (req, res) => {
  const matchId = Array.isArray(req.params.id)
    ? req.params.id[0]
    : req.params.id;
  const parsed = chatBodySchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

  const user = req.user!;
  const { text } = parsed.data;

  try {
    // 1. Enforce slid
    // ing-window rate limit (5 messages per 10 seconds per user)
    const rateLimit = await checkChatRateLimit(user.id);
    if (!rateLimit.allowed) {
      res.status(429).json({
        error: "Rate limit exceeded: maximum 5 messages per 10 seconds",
      });
      return;
    }

    // 2. Verify match exists
    const [match] = await db
      .select({ id: matches.id })
      .from(matches)
      .where(eq(matches.id, matchId))
      .limit(1);

    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    // 3. Run heuristic + Groq AI moderation (blocks abuse with HTTP 422)
    const moderation = await moderateChatMessage(text);
    if (!moderation.allowed) {
      res.status(422).json({
        error: moderation.reason || "Message blocked by moderation",
      });
      return;
    }

    // 4. Persist chat message in Postgres
    const [created] = await db
      .insert(chatMessages)
      .values({
        matchId,
        userId: user.id,
        userName: user.name,
        text,
      })
      .returning();

    // 5. Broadcast to every connected WebSocket client in this match room
    wsHub.broadcastEvent(matchId, {
      type: "chat",
      message: created,
    });

    res.status(201).json({ message: created });
  } catch (err) {
    console.error("Error posting chat message:", err);
    res.status(500).json({ error: "Failed to send chat message" });
  }
});
