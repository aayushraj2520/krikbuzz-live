import "dotenv/config";
import { createServer } from "http";
import next from "next";
import { WebSocketServer } from "ws";
import { createExpressApp } from "./src/server/app";
import { startDemoSimulator } from "./src/server/simulator/engine";
import { wsHub } from "./src/server/ws/hub";

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = Number(process.env.PORT) || 3000;

const nextApp = next({ dev, hostname, port });
const handle = nextApp.getRequestHandler();

nextApp.prepare().then(() => {
  const expressApp = createExpressApp();

  // Single HTTP server routing /api/* to Express and all UI/PWA routes to Next.js
  const httpServer = createServer((req, res) => {
    const url = req.url || "/";
    if (url.startsWith("/api/")) {
      expressApp(req, res);
    } else {
      handle(req, res);
    }
  });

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
      nextUpgradeHandler(req, socket, head);
    }
  });

  httpServer.listen(port, () => {
    console.log(`> Krikbuzz Live ready on http://localhost:${port}`);
    startDemoSimulator();
  });
});
