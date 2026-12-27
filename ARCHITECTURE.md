# Krikbuzz Live — System Architecture

Krikbuzz Live is a real-time, mobile-first cricket match centre built around a **unified Node.js runtime** combining Next.js (App Router), Express REST APIs, a stateful `ws` WebSocket hub with optional Redis Pub/Sub horizontal scaling, an always-live match simulator, PostgreSQL (Drizzle ORM), Upstash Redis rate limiting, and Groq AI.

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Layer (Browser / Mobile PWA)"]
        UI["Next.js React 19 UI<br/>Scoreboard • Commentary • Predict • Chat • Ask AI"]
        WSClient["useMatchSocket Hook<br/>Auto-Reconnect + since=seq"]
        Voice["Web Speech API<br/>Mic STT + TTS Reply"]
        Notif["Wicket Push Alerts<br/>Notification API"]
        SW["Service Worker (sw.js)<br/>Network-First Cache + localStorage"]
    end

    subgraph Server["Unified Node.js Server (server.ts)"]
        Next["Next.js App Router<br/>SSR & Static Assets (/*)"]
        Express["Express REST API (/api/*)<br/>Auth • Matches • Predictions • Chat • Ask"]
        WSHub["WebSocket Hub (/ws)<br/>Room Fan-Out + Buffered Replay"]
        Sim["Always-Live Simulator<br/>3s Tick Loop + Auto-Heal lastSeq"]
        AI["AI Service Layer<br/>Commentary • Moderation • Grounded Q&A • Summary"]
    end

    subgraph Data["External Infrastructure"]
        PG[("PostgreSQL (Supabase)<br/>Drizzle ORM")]
        RedisRL[("Upstash Redis<br/>Sliding-Window Rate Limit")]
        RedisPS[("Redis Pub/Sub (Optional REDIS_URL)<br/>Cross-Instance WS Fan-Out (G1)")]
        Groq["Groq API<br/>openai/gpt-oss-20b"]
    end

    UI <-->|HTTP / JSON| Express
    UI <-->|SSR / Pages| Next
    WSClient <-->|WSS /ws?matchId&since| WSHub
    UI --- Voice
    UI --- Notif
    UI --- SW

    Sim -->|Persist Ball + Update Match| PG
    Sim -->|Broadcast ball| WSHub
    Sim -.->|Fire-and-Forget Async| AI

    Express -->|Read/Write| PG
    Express -->|5 msgs / 10s Check| RedisRL
    Express -->|Moderation & Ask AI| AI
    Express -->|Broadcast chat| WSHub

    WSHub -->|Fetch Missed Balls seq > since| PG
    WSHub <-->|Publish / Subscribe Envelope| RedisPS
    AI -->|LLM Inference + Timeout| Groq
    AI -->|Persist Commentary| PG
    AI -->|Broadcast commentary / summary| WSHub
```

---

## 2. Unified Custom Server (`server.ts` & `src/server/app.ts`)

Standard serverless deployments cannot maintain long-lived WebSocket connections or run an always-live 3-second ball loop. `server.ts` mounts one HTTP server on `process.env.PORT || 3000`:

1. **Express App (`src/server/app.ts`)**: Handles `/api/*` endpoints, JWT Bearer authentication, RBAC (`fan` vs `admin`), and Zod payload validation.
2. **WebSocket Upgrade Handler (`/ws`)**: Upgrades `/ws?matchId=<id>&since=<seq>` via `ws` on the same origin (zero CORS issues in production).
3. **Next.js Request Handler (`/*`)**: Serves App Router pages, static assets, and PWA files (`/manifest.webmanifest`, `/sw.js`).
4. **Always-Live Demo Simulator**: Starts automatically on boot, bowling a delivery every 3 seconds in a continuous 5-over T20 loop (`demo`).

---

## 3. Modular Frontend Architecture

```text
src/
├── app/
│   ├── page.tsx                         # Renders MatchCenter for the live 'demo' match
│   ├── matches/page.tsx                 # Matches directory with loading, error+retry, and empty states
│   └── (auth)/login|signup/page.tsx     # Accessible auth forms using AuthCardLayout
├── components/
│   ├── auth/AuthCardLayout.tsx          # Shared auth shell
│   ├── layout/
│   │   ├── Navbar.tsx                   # Sticky emerald bar with next-themes toggle
│   │   ├── ProfileMenu.tsx              # Accessible account menu (Escape/outside-click)
│   │   ├── MobileNavDrawer.tsx          # Modal mobile navigation drawer
│   │   └── OfflineBanner.tsx            # Offline status banner
│   ├── match/
│   │   ├── MatchCenter.tsx              # Stateful orchestrator for live scorecard & tabs
│   │   ├── ScoreboardCard.tsx           # Score, overs, CRR/RRR, chase equation, admin bowl, alerts
│   │   ├── RecentBallsStrip.tsx         # Last 6 deliveries row
│   │   ├── BallOutcomeBadge.tsx         # Shared ball chip (W, 6, 4, WD/NB, runs)
│   │   ├── CommentaryFeed.tsx           # Reverse-chronological feed + loading/empty states
│   │   ├── CommentaryItem.tsx           # Single ball commentary row
│   │   ├── InningsSummaryBanner.tsx     # G2 3-bullet innings highlights banner
│   │   ├── MatchTabNav.tsx              # ARIA tablist with arrow-key navigation
│   │   ├── MatchListCard.tsx            # Card for /matches directory
│   │   └── ScoreboardErrorState.tsx     # Error state with Retry button
│   ├── engagement/
│   │   ├── PredictPanel.tsx             # Prediction & leaderboard state orchestrator
│   │   ├── PredictionForm.tsx           # Bucket selector (0-5, 6-10, 11+) & lock banner
│   │   ├── PendingPredictionsList.tsx   # Active over predictions list
│   │   ├── LeaderboardCard.tsx          # Live ranked leaderboard
│   │   ├── ChatPanel.tsx                # Realtime fan chat orchestrator
│   │   ├── ChatMessageList.tsx          # Scrollable message stream
│   │   └── ChatInputBar.tsx             # Form input + rate-limit/moderation error alert
│   └── ai/
│       ├── AskAiPanel.tsx               # Grounded Ask AI + Voice orchestrator
│       ├── AskAiMessageList.tsx         # Message thread, quick suggestions, typing bubble
│       └── AskAiInputBar.tsx            # Mic toggle + question input + submit
└── hooks/
    ├── useAuthSession.ts                # JWT hydration and auth state
    ├── useMatchData.ts                  # REST snapshot, offline cache, WS state reducers
    ├── useMatchSocket.ts                # Reconnecting WS client with since=seq & gap healing
    ├── useOnlineStatus.ts               # useSyncExternalStore online/offline listener
    ├── useServiceWorker.ts              # PWA service worker registration
    ├── useVoiceInput.ts                 # Web Speech API STT + TTS
    └── useWicketNotifications.ts        # Notification API / Service Worker wicket alerts
```

---

## 4. Data Model (`src/db/schema.ts`)

| Table | Key Columns & Indexes |
| :--- | :--- |
| `users` | `id`, `name`, `email` (unique), `passwordHash` (bcrypt), `role` (`fan` \| `admin`) |
| `matches` | `id`, `title`, `teamA`, `teamB`, `battingTeam`, `innings1Score`, `targetRuns`, `status`, `currentInnings`, `currentOver`, `legalBallsInOver`, `totalRuns`, `wickets`, `lastSeq`, `matchStartSeq` |
| `balls` | `id`, `matchId`, `seq`, `innings`, `over`, `ballInOver`, `runs`, `batRuns`, `isExtra`, `extraType`, `isLegal`, `isWicket`, `wicketType`, `batsman`, `bowler`, `commentary` — **Unique Index on `(match_id, seq)`** |
| `predictions` | `id`, `matchId`, `userId`, `matchStartSeq`, `innings`, `over`, `bucket`, `pointsAwarded` — **Unique Index on `(match_id, user_id, match_start_seq, innings, over)`** |
| `chat_messages` | `id`, `matchId`, `userId`, `userName`, `text`, `createdAt` — **Index on `(match_id, created_at)`** |

---

## 5. Walkthrough Deep Dives & Trade-Offs

### A. How a Reconnecting Fan Receives Missed Balls Without Gaps or Duplicates
1. The client (`useMatchSocket.ts`) only opens `/ws` once the initial REST snapshot sets `initialLastSeq`, avoiding unnecessary full-history replays on initial page load.
2. Every accepted `ball` updates `lastSeqRef.current`. On disconnect, exponential backoff reconnects to `/ws?matchId=demo&since=<lastSeqRef>`.
3. On the server (`src/server/ws/hub.ts`), `handleConnection` adds the client to the room **first** with `replaying = true` before querying `SELECT * FROM balls WHERE match_id = $1 AND seq > $2 ORDER BY seq ASC`.
4. Any live ball broadcast while the Postgres query is in flight is pushed into `client.pendingBuffer`. Once replay completes, `pendingBuffer` is sorted by `seq`, deduplicated against `client.lastSentSeq`, and flushed before switching `replaying = false`.
5. As a second safety net, `useMatchSocket.ts` detects `incomingSeq > prevSeq + 1` and heals gaps via `GET /api/matches/:id/balls?since=<prevSeq>`.

### B. How We Prevent the AI from Inventing Stats
1. **Ask the Match (`src/server/ai/askContext.ts` + `src/server/routes/ask.ts`)**: Never passes raw free-form history or lets the model query unbounded context. Instead, `computePlayerStats()` deterministically aggregates runs, balls, 4s, 6s, wickets, extras, and recent deliveries directly from `balls` rows where `seq > match.matchStartSeq`.
2. **Strict Grounding & Refusal**: The system prompt instructs the model (`temperature: 0.1`) to answer solely from `MATCH DATA` and explicitly refuse anything not present.
3. **Deterministic Fallback**: If `GROQ_API_KEY` is missing, rate-limited, or times out, `buildGroundedFallback()` answers score/top-scorer/top-bowler questions from Postgres aggregates and refuses out-of-scope questions without throwing a `500`.
4. **Non-Blocking Commentary**: `generateBallCommentaryAsync()` receives only the single `ball` row and score string, runs asynchronously after `wsHub.broadcastBall()`, and falls back to deterministic templates when idle or rate-limited.

### C. What Breaks First at 100,000 Concurrent Fans & Scaling Trade-Offs
* **First Bottleneck — Single-Process Event Loop & PostgreSQL Replay Storm**:
  1. One Node.js process holding 100,000 open WebSocket connections hits single-core `JSON.stringify`/socket-write saturation and OS file-descriptor limits, causing fan-out latency to exceed 1 second.
  2. Even worse, if a network blip drops 50,000 fans simultaneously, 50,000 reconnects each executing `SELECT * FROM balls WHERE seq > since` against PostgreSQL will exhaust the DB connection pool (`MaxConnections`) and spike CPU to 100%.
* **How the Architecture Scales Beyond It**:
  1. **Horizontal WebSocket Gateway + Redis Pub/Sub (G1)**: Already wired via `src/server/redis/pubsub.ts` (`REDIS_URL`). Multiple stateless WS gateway nodes subscribe to `krikbuzz:ws:fanout` so the simulator publishes once and each gateway fans out to its local subset of sockets.
  2. **Redis Ring Buffer for Replay**: Cache the last ~200 balls per match in Redis (`ZRANGEBYSCORE` on `seq`) so reconnect replays serve from O(log N) in-memory Redis instead of hitting PostgreSQL.
  3. **Dedicated Simulator Process**: Extract `startDemoSimulator()` out of the web process into a single leader-elected worker so scaling web nodes never duplicates ball generation.
