import express from "express";
import { askRouter } from "./routes/ask";
import { authRouter } from "./routes/auth";
import { chatRouter } from "./routes/chat";
import { matchesRouter } from "./routes/matches";
import { predictionsRouter } from "./routes/predictions";

/**
 * Create the configured Express application for all `/api/*` endpoints.
 * Exported separately from `server.ts` so contract tests can mount it cleanly.
 */
export function createExpressApp() {
  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/matches", matchesRouter);
  app.use("/api/matches", predictionsRouter);
  app.use("/api/matches", chatRouter);
  app.use("/api/matches", askRouter);

  return app;
}
