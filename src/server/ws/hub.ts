import type { WebSocket } from "ws";
import { and, asc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { balls } from "@/db/schema";

interface ClientMeta {
  ws: WebSocket;
  lastSentSeq: number;
}

class MatchWebSocketHub {
  // Map of matchId -> Set of connected clients
  private rooms = new Map<string, Set<ClientMeta>>();

  // Handle a new WebSocket connection with optional replay from `since`
  async handleConnection(ws: WebSocket, matchId: string, since: number) {
    const client: ClientMeta = { ws, lastSentSeq: since };

    // 1. Replay all missed balls strictly after `since`, in ascending seq order
    try {
      const missedBalls = await db
        .select()
        .from(balls)
        .where(and(eq(balls.matchId, matchId), gt(balls.seq, since)))
        .orderBy(asc(balls.seq));

      for (const ball of missedBalls) {
        if (ws.readyState !== ws.OPEN) return;

        ws.send(
          JSON.stringify({
            type: "ball",
            seq: ball.seq,
            ball,
          }),
        );
        client.lastSentSeq = ball.seq;
      }
    } catch (err) {
      console.error(`WS replay error for match ${matchId}:`, err);
    }

    // 2. Add client to the live room after replay finishes
    if (ws.readyState !== ws.OPEN) return;

    if (!this.rooms.has(matchId)) {
      this.rooms.set(matchId, new Set());
    }
    this.rooms.get(matchId)!.add(client);

    // 3. Clean up on disconnect
    ws.on("close", () => {
      const room = this.rooms.get(matchId);
      if (room) {
        room.delete(client);
        if (room.size === 0) {
          this.rooms.delete(matchId);
        }
      }
    });

    ws.on("error", () => {
      const room = this.rooms.get(matchId);
      if (room) room.delete(client);
    });
  }

  // Broadcast a ball event to every connected client in the match room
  broadcastBall(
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
      // Skip if client already received this seq during replay
      if (client.ws.readyState === client.ws.OPEN && seq > client.lastSentSeq) {
        client.ws.send(message);
        client.lastSentSeq = seq;
      }
    }
  }

  // Broadcast non-ball events (chat, commentary update, innings summary)
  broadcastEvent(matchId: string, payload: Record<string, unknown>) {
    const room = this.rooms.get(matchId);
    if (!room || room.size === 0) return;

    const message = JSON.stringify(payload);
    for (const client of room) {
      if (client.ws.readyState === client.ws.OPEN) {
        client.ws.send(message);
      }
    }
  }

  // Return number of active WebSocket clients watching a match
  getRoomSize(matchId: string): number {
    return this.rooms.get(matchId)?.size ?? 0;
  }
}

export const wsHub = new MatchWebSocketHub();
