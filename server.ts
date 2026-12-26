import "dotenv/config";
import http from "node:http";
import express from "express";
import next from "next";
import { WebSocketServer } from "ws";


import { authRouter } from './src/server/routes/auth';
import { matchesRouter } from "./src/server/routes/matches";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT) || 3000;

const app = next({ dev });
const handle = app.getRequestHandler();

async function bootstrap() {
  await app.prepare();

  const expressApp = express();
  expressApp.use(express.json());

  // 1. Required Contract: Health Check
  expressApp.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // (Step 2, 3, 4 में बाकी /api/* routes यहाँ mount होंगे)
  expressApp.use("/api/auth", authRouter);
  expressApp.use("/api/matches", matchesRouter);


  // 2. बाकी सारे routes Next.js handle करेगा
  expressApp.all("/{*splat}", (req, res) => {
    return handle(req, res);
  });

  const server = http.createServer(expressApp);

  // 3. Native WebSocket Server on /ws (noServer mode ताकि Next.js HMR से conflict न हो)
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url || "/", `http://${request.headers.host}`);

    if (url.pathname === "/ws") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    }
    // Next.js HMR (/_next/webpack-hmr) को touch नहीं करेंगे
  });

  wss.on("connection", (ws) => {
    ws.send(
      JSON.stringify({ type: "connected", message: "Krikbuzz WS ready" }),
    );
  });

  server.listen(port, () => {
    console.log(`🚀 Krikbuzz Live running on http://localhost:${port}`);
  });
}

bootstrap().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
