import "dotenv/config";
import { createServer } from "http";
import express from "express";
import next from "next";
import { WebSocketServer } from "ws";
import { authRouter } from "./src/server/routes/auth";
import { matchesRouter } from "./src/server/routes/matches";
import { startDemoSimulator } from "./src/server/simulator/engine";
import { predictionsRouter } from "./src/server/routes/predictions";
import { chatRouter } from "./src/server/routes/chat";
import { askRouter } from "./src/server/routes/ask";
import { wsHub } from "./src/server/ws/hub";

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = Number(process.env.PORT) || 3000;

const nextApp = next({ dev, hostname, port });
const handle = nextApp.getRequestHandler();

nextApp.prepare().then(() => {
  const expressApp = express();
  expressApp.use(express.json());

  // Health check endpoint (required contract)
  expressApp.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Mount REST API routes
  expressApp.use("/api/auth", authRouter);
  expressApp.use("/api/matches", matchesRouter);
  expressApp.use("/api/matches", predictionsRouter);
  expressApp.use("/api/matches", chatRouter);
  expressApp.use("/api/matches", askRouter);

  // Create single HTTP server routing /api/* to Express and everything else to Next.js
  const httpServer = createServer((req, res) => {
    const url = req.url || "/";
    if (url.startsWith("/api/")) {
      expressApp(req, res);
    } else {
      handle(req, res);
    }
  });

  // Create WebSocket server in noServer mode for /ws
  const wss = new WebSocketServer({ noServer: true });
  const nextUpgradeHandler = nextApp.getUpgradeHandler();

  httpServer.on("upgrade", (req, socket, head) => {
    const url = new URL(
      req.url || "/",
      `http://${req.headers.host || "localhost"}`,
    );

    if (url.pathname === "/ws") {
      const matchId = url.searchParams.get("matchId") || "demo";
      const rawSince = url.searchParams.get("since");
      const since =
        rawSince !== null &&
        Number.isInteger(Number(rawSince)) &&
        Number(rawSince) >= 0
          ? Number(rawSince)
          : 0;

      wss.handleUpgrade(req, socket, head, (ws) => {
        wsHub.handleConnection(ws, matchId, since);
      });
    } else {
      // Forward Next.js dev HMR WebSocket upgrades
      nextUpgradeHandler(req, socket, head);
    }
  });

  httpServer.listen(port, () => {
    console.log(`> Krikbuzz Live ready on http://localhost:${port}`);
    startDemoSimulator();
  });
});
