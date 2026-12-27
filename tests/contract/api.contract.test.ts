import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocket, WebSocketServer } from "ws";
import { createExpressApp } from "@/server/app";
import { signToken } from "@/server/middleware/auth";
import { wsHub } from "@/server/ws/hub";

describe("API & WebSocket contract tests", () => {
  let server: Server;
  let baseUrl: string;
  let wsBaseUrl: string;

  before(async () => {
    const app = createExpressApp();
    server = createServer(app);
    const wss = new WebSocketServer({ noServer: true });

    server.on("upgrade", (req, socket, head) => {
      const url = new URL(
        req.url || "/",
        `http://${req.headers.host || "localhost"}`,
      );
      if (url.pathname === "/ws") {
        const matchId = url.searchParams.get("matchId") || "demo";
        const since = Number(url.searchParams.get("since") || "0");
        wss.handleUpgrade(req, socket, head, (ws) => {
          void wsHub.handleConnection(ws, matchId, since);
        });
      } else {
        socket.destroy();
      }
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });

    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
    wsBaseUrl = `ws://127.0.0.1:${address.port}`;
  });

  after(async () => {
    wsHub.resetReplayLoader();
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("GET /api/health returns { status: 'ok' }", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "ok" });
  });

  it("validates signup, login, predictions, chat, balls, and ask payloads", async () => {
    const fanToken = signToken({
      id: "00000000-0000-0000-0000-000000000001",
      email: "fan@krikbuzz.live",
      name: "Demo Fan",
      role: "fan",
    });

    // Invalid signup
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "bad", password: "123", name: "A" }),
    });
    assert.equal(signupRes.status, 400);

    // Unauthenticated simulate -> 401
    const unauthSim = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: "POST",
    });
    assert.equal(unauthSim.status, 401);

    // Fan simulate -> 403
    const fanSim = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: "POST",
      headers: { Authorization: `Bearer ${fanToken}` },
    });
    assert.equal(fanSim.status, 403);

    // Unauthenticated predictions/me -> 401
    const unauthPreds = await fetch(
      `${baseUrl}/api/matches/demo/predictions/me`,
    );
    assert.equal(unauthPreds.status, 401);

    // Invalid prediction bucket -> 400
    const badBucket = await fetch(`${baseUrl}/api/matches/demo/predictions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${fanToken}`,
      },
      body: JSON.stringify({ innings: 1, over: 2, bucket: "99+" }),
    });
    assert.equal(badBucket.status, 400);

    // Empty chat message -> 400
    const emptyChat = await fetch(`${baseUrl}/api/matches/demo/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${fanToken}`,
      },
      body: JSON.stringify({ text: "   " }),
    });
    assert.equal(emptyChat.status, 400);

    // Negative since query param -> 400
    const badSince = await fetch(`${baseUrl}/api/matches/demo/balls?since=-1`);
    assert.equal(badSince.status, 400);

    // Short ask question -> 400
    const shortAsk = await fetch(`${baseUrl}/api/matches/demo/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "?" }),
    });
    assert.equal(shortAsk.status, 400);
  });

  it("replays missed balls in order and fans out live events without duplicates", async () => {
    wsHub.setReplayLoader(async (_matchId, since) => {
      const stored = [
        { seq: 9, runs: 1 },
        { seq: 10, runs: 0 },
        { seq: 11, runs: 4 },
      ];
      return {
        missedBalls: stored.filter((b) => b.seq > since),
      };
    });

    const received: Array<{ type: string; seq: number }> = [];

    const client = new WebSocket(`${wsBaseUrl}/ws?matchId=test-room&since=10`);
    client.on("message", (raw) => {
      const parsed = JSON.parse(raw.toString("utf8"));
      if (parsed.type === "ball") {
        received.push(parsed);
      }
    });

    await new Promise<void>((resolve, reject) => {
      client.on("open", () => resolve());
      client.on("error", reject);
    });

    await new Promise((r) => setTimeout(r, 80));

    // Duplicate seq 11 (already replayed) must be ignored; 12 & 13 must arrive in order
    wsHub.broadcastBall("test-room", 11, { ball: { seq: 11, runs: 4 } });
    wsHub.broadcastBall("test-room", 12, { ball: { seq: 12, runs: 6 } });
    wsHub.broadcastBall("test-room", 12, { ball: { seq: 12, runs: 6 } });
    wsHub.broadcastBall("test-room", 13, { ball: { seq: 13, runs: 1 } });

    await new Promise((r) => setTimeout(r, 80));
    client.close();

    assert.deepEqual(
      received.map((m) => m.seq),
      [11, 12, 13],
    );
  });

  it("drops stale innings summaries belonging to a previous matchStartSeq", async () => {
    wsHub.setReplayLoader(async () => ({ missedBalls: [] }));
    const summaries: Array<{ innings: number; matchStartSeq?: number }> = [];

    const client = new WebSocket(`${wsBaseUrl}/ws?matchId=summary-room&since=0`);
    client.on("message", (raw) => {
      const parsed = JSON.parse(raw.toString("utf8"));
      if (parsed.type === "summary") {
        summaries.push(parsed);
      }
    });

    await new Promise<void>((resolve, reject) => {
      client.on("open", () => resolve());
      client.on("error", reject);
    });
    await new Promise((r) => setTimeout(r, 80));

    wsHub.clearMatchSummary("summary-room", 200);
    // Late summary from previous matchStartSeq=100 must be dropped
    wsHub.broadcastEvent("summary-room", {
      type: "summary",
      innings: 2,
      summary: "Old match summary",
      matchStartSeq: 100,
    });
    // Current matchStartSeq=200 summary must pass through
    wsHub.broadcastEvent("summary-room", {
      type: "summary",
      innings: 1,
      summary: "Current innings summary",
      matchStartSeq: 200,
    });

    await new Promise((r) => setTimeout(r, 80));
    client.close();

    assert.equal(summaries.length, 1);
    assert.equal(summaries[0].innings, 1);
    assert.equal(summaries[0].matchStartSeq, 200);
  });
});
