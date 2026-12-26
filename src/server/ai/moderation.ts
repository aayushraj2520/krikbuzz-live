import { groq } from "@ai-sdk/groq";
import { generateText } from "ai";

// Instant 0ms local blocklist for clear English & Hinglish profanity/threats
const BLOCKED_PATTERNS = [
  /\b(fuck|fucking|shit|bitch|asshole|bastard|dick|cunt|slut|whore)\b/i,
  /\b(idiot|moron|loser|trash|scum|stupid|kill\s+yourself|go\s+die|die\s+you|hate\s+you)\b/i,
  /\b(madarchod|behenchod|bhosdik\w*|chutiya|chut\w*|gaand\w*|gand\w*|harami|kamina|randi|lavd\w*)\b/i,
];

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
}

// Moderate fan chat using local rules + Groq openai/gpt-oss-20b via Vercel AI SDK 6
export async function moderateChatMessage(
  text: string,
): Promise<ModerationResult> {
  // 1. Instant local check (0ms)
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason: "Message blocked: abusive or inappropriate language detected",
      };
    }
  }

  if (!process.env.GROQ_API_KEY) {
    console.warn("[Moderation] GROQ_API_KEY is missing — skipping AI check");
    return { allowed: true };
  }

  // 2. Groq AI moderation (supports English, Hindi, Hinglish & regional Indian languages)
  try {
    const { text: verdict } = await generateText({
      model: groq("openai/gpt-oss-20b"),
      temperature: 0,
      maxOutputTokens: 256,
      providerOptions: {
        groq: { reasoningEffort: "low" },
      },
      abortSignal: AbortSignal.timeout(4000),
      system:
        "You are a strict live cricket fan chat moderator. Detect abuse in English, Hindi, Hinglish (Hindi written in Latin script), and regional Indian languages. Reply with ONLY one word: 'BLOCK' if the message contains profanity, swear words, sexual abuse, hate speech, slurs, personal attacks, or threats. Reply 'ALLOW' only for clean cricket cheering or friendly banter.",
      prompt: `Message: "${text}"`,
    });

    const normalized = verdict.trim().toUpperCase();
    console.log(`[Moderation] Groq verdict for "${text}": ${normalized}`);

    if (normalized.includes("BLOCK")) {
      return {
        allowed: false,
        reason: "Message blocked by AI moderation",
      };
    }

    return { allowed: true };
  } catch (err) {
    console.error("[Moderation] Groq error (failing open):", err);
    return { allowed: true };
  }
}
