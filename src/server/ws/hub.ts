import type { WebSocket } from "ws";
import { and, asc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { balls, matches } from "@/db/schema";
import { wsPubSub } from "../redis/pubsub";
import { enrichMatch } from "../utils/matchEnricher";

interface BufferedMessage {
  seq: number;
  raw: string;
}

interface ClientMeta {
  ws: WebSocket;
  lastSentSeq: number;
  replaying: boolean;
  pendingBuffer: BufferedMessage[];
}

export interface InningsSummarySnapshot {
  innings: number;
  summary: string;
  matchStartSeq?: number;
}

export type ReplayDataLoader = (
  matchId: string,
  since: number,
) => Promise<{
  match?: ReturnType<typeof enrichMatch>;
  missedBalls: Array<Record<string, unknown> & { seq: number }>;
}>;

const defaultReplayLoader: ReplayDataLoader = async (matchId, since) => {
  const [[matchRow], missedBalls] = await Promise.all([
    db.select().from(matches).where(eq(matches.id, matchId)).limit(1),
    db
      .select()
      .from(balls)
      .where(and(eq(balls.matchId, matchId), gt(balls.seq, since)))
      .orderBy(asc(balls.seq)),
  ]);

  return {
    match: matchRow ? enrichMatch(matchRow) : undefined,
    missedBalls,
  };
};

class MatchWebSocketHub {
  private rooms = new Map<string, Set<ClientMeta>>();
  private latestSummaryByMatch = new Map<string, InningsSummarySnapshot>();
  private activeMatchStartSeq = new Map<string, number>();
  private pubSubInitialized = false;
  private replayLoader: ReplayDataLoader = defaultReplayLoader;

  setReplayLoader(loader: ReplayDataLoader) {
    this.replayLoader = loader;
  }

  resetReplayLoader() {
    this.replayLoader = defaultReplayLoader;
  }

  private ensurePubSub() {
    if (this.pubSubInitialized) return;
    this.pubSubInitialized = true;

    wsPubSub.start((envelope) => {
      if (envelope.kind === "ball" && typeof envelope.seq === "number") {
        this.localBroadcastBall(
          envelope.matchId,
          envelope.seq,
          envelope.payload,
        );
      } else if (envelope.kind === "event") {
        this.localBroadcastEvent(envelope.matchId, envelope.payload);
      }
    });
  }

  /**
   * Handle a new WebSocket connection with ordered replay from `since`.
   * Registers the client in the room before querying Postgres so any live
   * deliveries emitted mid-query are buffered and flushed strictly after replay.
   */
  async handleConnection(ws: WebSocket, matchId: string, since: number) {
    this.ensurePubSub();

    const client: ClientMeta = {
      ws,
      lastSentSeq: since,
      replaying: true,
      pendingBuffer: [],
    };

    if (!this.rooms.has(matchId)) {
      this.rooms.set(matchId, new Set());
    }
    this.rooms.get(matchId)!.add(client);

    const cleanup = () => {
      const room = this.rooms.get(matchId);
      if (room) {
        room.delete(client);
        if (room.size === 0) {
          this.rooms.delete(matchId);
        }
      }
    };

    ws.on("close", cleanup);
    ws.on("error", cleanup);

    try {
      const { match: enrichedMatch, missedBalls } = await this.replayLoader(
        matchId,
        since,
      );

      for (let i = 0; i < missedBalls.length; i++) {
        if (ws.readyState !== ws.OPEN) return;

        const ball = missedBalls[i];
        const isLastReplayed = i === missedBalls.length - 1;

        ws.send(
          JSON.stringify({
            type: "ball",
            seq: ball.seq,
            ball,
            ...(isLastReplayed && enrichedMatch ? { match: enrichedMatch } : {}),
          }),
        );
        client.lastSentSeq = ball.seq;
      }

      // Send cached innings summary only if it belongs to the active match loop
      const cachedSummary = this.latestSummaryByMatch.get(matchId);
      const summaryBelongsToMatch =
        cachedSummary &&
        (!enrichedMatch ||
          cachedSummary.matchStartSeq === undefined ||
          cachedSummary.matchStartSeq === enrichedMatch.matchStartSeq);

      if (summaryBelongsToMatch && ws.readyState === ws.OPEN) {
        ws.send(
          JSON.stringify({
            type: "summary",
            innings: cachedSummary.innings,
            summary: cachedSummary.summary,
            matchStartSeq: cachedSummary.matchStartSeq,
          }),
        );
      }
    } catch (err) {
      console.error(`WS replay error for match ${matchId}:`, err);
    }

    // Flush any live balls that arrived while the replay query was in flight
    if (ws.readyState === ws.OPEN) {
      client.pendingBuffer.sort((a, b) => a.seq - b.seq);
      for (const buffered of client.pendingBuffer) {
        if (ws.readyState !== ws.OPEN) break;
        if (buffered.seq > client.lastSentSeq) {
          ws.send(buffered.raw);
          client.lastSentSeq = buffered.seq;
        }
      }
    }

    client.pendingBuffer = [];
    client.replaying = false;
  }

  /**
   * Broadcast a ball event locally and publish to peer instances via Redis Pub/Sub.
   */
  broadcastBall(
    matchId: string,
    seq: number,
    payload: Record<string, unknown>,
  ) {
    this.ensurePubSub();
    const matchObj = payload.match as { matchStartSeq?: number } | undefined;
    if (typeof matchObj?.matchStartSeq === "number") {
      this.activeMatchStartSeq.set(matchId, matchObj.matchStartSeq);
    }
    this.localBroadcastBall(matchId, seq, payload);
    wsPubSub.publish(matchId, "ball", payload, seq);
  }

  /**
   * Broadcast non-ball events (chat, commentary patch, innings summary).
   */
  broadcastEvent(matchId: string, payload: Record<string, unknown>) {
    this.ensurePubSub();

    if (
      payload.type === "summary" &&
      typeof payload.innings === "number" &&
      typeof payload.summary === "string"
    ) {
      const summaryStartSeq =
        typeof payload.matchStartSeq === "number"
          ? payload.matchStartSeq
          : undefined;
      const currentStartSeq = this.activeMatchStartSeq.get(matchId);

      // Drop late async summaries from a previous completed match loop
      if (
        summaryStartSeq !== undefined &&
        currentStartSeq !== undefined &&
        summaryStartSeq !== currentStartSeq
      ) {
        return;
      }

      this.latestSummaryByMatch.set(matchId, {
        innings: payload.innings,
        summary: payload.summary,
        matchStartSeq: summaryStartSeq,
      });
    }

    this.localBroadcastEvent(matchId, payload);
    wsPubSub.publish(matchId, "event", payload);
  }

  clearMatchSummary(matchId: string, newMatchStartSeq?: number) {
    this.latestSummaryByMatch.delete(matchId);
    if (typeof newMatchStartSeq === "number") {
      this.activeMatchStartSeq.set(matchId, newMatchStartSeq);
    }
  }

  getRoomSize(matchId: string): number {
    return this.rooms.get(matchId)?.size ?? 0;
  }

  private localBroadcastBall(
    matchId: string,
    seq: number,
    payload: Record<string, unknown>,
  ) {
    const room = this.rooms.get(matchId);
    if (!room || room.size === 0) return;

    const message = JSON.stringify({
      type: "ball",
      seq,
      ...payload,
    });

    for (const client of room) {
      if (client.ws.readyState !== client.ws.OPEN) continue;

      if (client.replaying) {
        client.pendingBuffer.push({ seq, raw: message });
        continue;
      }

      if (seq > client.lastSentSeq) {
        client.ws.send(message);
        client.lastSentSeq = seq;
      }
    }
  }

  private localBroadcastEvent(
    matchId: string,
    payload: Record<string, unknown>,
  ) {
    const room = this.rooms.get(matchId);
    if (!room || room.size === 0) return;

    const message = JSON.stringify(payload);
    for (const client of room) {
      if (client.ws.readyState === client.ws.OPEN) {
        client.ws.send(message);
      }
    }
  }
}

export const wsHub = new MatchWebSocketHub();
