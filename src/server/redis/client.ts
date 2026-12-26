import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

// Initialize Upstash Redis client when credentials are configured
export const redis =
  redisUrl && redisToken
    ? new Redis({
        url: redisUrl,
        token: redisToken,
      })
    : null;

// Sliding window rate limiter: max 5 chat messages per 10 seconds per user
const upstashChatLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(5, "10 s"),
      prefix: "krikbuzz:chat:rl",
    })
  : null;

// Fallback in-memory sliding window (only used if Redis env vars are missing)
const memoryTimestamps = new Map<string, number[]>();

export async function checkChatRateLimit(userId: string): Promise<{
  allowed: boolean;
  remaining: number;
}> {
  if (upstashChatLimiter) {
    const result = await upstashChatLimiter.limit(userId);
    return {
      allowed: result.success,
      remaining: result.remaining,
    };
  }

  const now = Date.now();
  const windowMs = 10_000;
  const recent = (memoryTimestamps.get(userId) || []).filter(
    (ts) => now - ts < windowMs,
  );

  if (recent.length >= 5) {
    memoryTimestamps.set(userId, recent);
    return { allowed: false, remaining: 0 };
  }

  recent.push(now);
  memoryTimestamps.set(userId, recent);
  return { allowed: true, remaining: 5 - recent.length };
}
