# Krikbuzz Live — System Architecture

Krikbuzz Live is a real-time, mobile-first cricket match centre engineered around a **unified Node.js runtime** that combines Next.js (App Router), Express REST APIs, a stateful `ws` WebSocket hub, an always-live match simulator, PostgreSQL (Supabase + Drizzle ORM), Upstash Redis, and GroqCloud AI.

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

    subgraph Server["Unified Node.js Server (server.ts on Render)"]
        Next["Next.js App Router<br/>SSR & Static Assets (/*)"]
        Express["Express REST API (/api/*)<br/>Auth • Matches • Predictions • Chat • Ask"]
        WSHub["WebSocket Hub (/ws)<br/>Room Fan-Out + Ordered Replay"]
        Sim["Always-Live Simulator<br/>3s Tick Loop + Auto-Heal lastSeq"]
        AI["AI Service Layer<br/>Commentary • Moderation • Grounded Q&A • Summary"]
    end

    subgraph Data["External Infrastructure"]
        PG[("PostgreSQL (Supabase)<br/>Drizzle ORM")]
        Redis[("Upstash Redis<br/>Sliding-Window Rate Limit")]
        Groq["GroqCloud API<br/>openai/gpt-oss-20b"]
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
    Express -->|5 msgs / 10s Check| Redis
    Express -->|Moderation & Ask AI| AI
    Express -->|Broadcast chat| WSHub

    WSHub -->|Fetch Missed Balls seq > since| PG
    AI -->|LLM Inference + Timeout| Groq
    AI -->|Persist Commentary| PG
    AI -->|Broadcast commentary / summary| WSHub
```

---

## 2. Unified Custom Server (`server.ts`)

Standard serverless deployments (such as Vercel Functions) cannot maintain persistent WebSocket connections or run an always-live background match loop. To solve this cleanly on a single origin (`process.env.PORT || 3000`), `server.ts` creates one HTTP server and mounts four subsystems:

1. **Express Router (`/api/*`)**: Handles REST endpoints, JWT Bearer authentication, role-based access control (`fan` / `admin`), and Zod payload validation.
2. **WebSocket Server (`/ws`)**: Upgrades HTTP connections on `/ws` using the `ws` library—eliminating cross-origin WebSocket/CORS issues in production.
3. **Next.js Request Handler (`/*`)**: Serves all App Router pages, static assets, and PWA files (`/manifest.webmanifest`, `/sw.js`).
4. **Always-Live Demo Simulator**: Starts automatically on boot, bowling a delivery every 3 seconds in a continuous 5-over T20 match loop so evaluators immediately observe live activity.

---

## 3. Frontend Architecture (Next.js App Router + PWA)

### Route Structure
| Route | Responsibility |
| :--- | :--- |
| `/` | Main Match Centre: Live Scoreboard, AI Commentary Feed, Over Predictions + Leaderboard, AI-Moderated Fan Chat, and Voice Ask AI. |
| `/matches` | Live & recent matches directory fetched from `GET /api/matches`. |
| `/login` | Dedicated Sign In page with quick-fill Demo Fan / Demo Admin credentials. |
| `/signup` | Dedicated Sign Up page with instant JWT session hydration. |

### Component & Hook Organization
```text
src/
├── components/
│   ├── layout/Navbar.tsx           # Cricbuzz emerald bar, profile dropdown, mobile slide-out drawer
│   ├── match/
│   │   ├── ScoreboardCard.tsx      # Live runs/wickets/overs, CRR/RRR, recent 6 balls, Wicket Alerts, Admin Bowl button
│   │   └── CommentaryFeed.tsx      # Reverse-chronological ball feed + AI Innings Highlights banner
│   ├── engagement/
│   │   ├── PredictPanel.tsx        # Run-bucket selector (0-5, 6-10, 11+), pending predictions, live leaderboard
│   │   └── ChatPanel.tsx           # Full-height realtime chat stack with bottom-pinned input & moderation errors
│   └── ai/AskAiPanel.tsx           # Full-height Q&A chat, responding bubble, Web Speech API mic + TTS toggle
└── hooks/
    ├── useMatchSocket.ts           # Stateful WebSocket client with exponential backoff & seq tracking
    └── useWicketNotifications.ts   # Notification permission + Service Worker wicket alert dispatcher
```

### Key Frontend Patterns
* **Seamless Match-Loop Reset**: Tracks `match.matchStartSeq` via a `useRef`. When the demo simulator finishes a match and starts a fresh loop, the UI automatically clears previous innings highlights, resets recent ball chips, and clears old pending predictions.
* **Offline-Capable PWA**:
  * `src/app/manifest.ts` serves the Web App Manifest (`display: "standalone"`, `#009270` theme).
  * `public/sw.js` implements a **Network-First, Cache-Fallback** strategy for pages and match APIs (never intercepting `/ws` or `/api/auth`).
  * Latest `match` and `balls` snapshots are mirrored to `localStorage` so the scorecard renders immediately even when completely offline, accompanied by an offline status banner.
* **Voice "Ask the Match"**: Uses native `SpeechRecognition` / `webkitSpeechRecognition` for hands-free voice queries and `window.speechSynthesis` for optional spoken AI answers.

---

## 4. Backend Architecture (Express + PostgreSQL + Redis)

### Database Schema (PostgreSQL + Drizzle ORM)
| Table | Key Columns & Constraints |
| :--- | :--- |
| `users` | `id`, `name`, `email` (unique), `passwordHash` (bcrypt), `role` (`fan` \| `admin`) |
| `matches` | `id`, `title`, `teamA`, `teamB`, `battingTeam`, `bowlingTeam`, `innings1Score`, `targetRuns`, `status`, `currentInnings`, `currentOver`, `legalBallsInOver`, `totalRuns`, `wickets`, `lastSeq`, `matchStartSeq` |
| `balls` | `id`, `matchId`, `seq`, `innings`, `over`, `ballInOver`, `runs`, `batRuns`, `isExtra`, `extraType`, `isLegal`, `isWicket`, `wicketType`, `batsman`, `bowler`, `commentary` — **Unique Index on `(match_id, seq)`** |
| `predictions` | `id`, `matchId`, `userId`, `innings`, `over`, `bucket` (`0-5` \| `6-10` \| `11+`), `points` — **Unique per `(match, user, innings, over)`** |
| `chat_messages` | `id`, `matchId`, `userId`, `userName`, `text`, `createdAt` |

### Core Backend Workflows
* **Auth & RBAC**: `POST /api/auth/signup` and `POST /api/auth/login` issue signed JWTs (`Authorization: Bearer <token>`). Server middleware enforces `admin` role on `POST /api/matches/:id/simulate` and authenticated user checks on predictions and chat.
* **Simulator & `lastSeq` Auto-Heal**: On server startup, `startDemoSimulator()` queries `MAX(balls.seq)` and syncs `matches.lastSeq` if out of date—preventing unique constraint (`23505`) collisions after crashes or restarts.
* **Over Predictions & Scoring Engine**:
  * Predictions are accepted only for upcoming overs (`over > currentOver`) and locked immediately once an over starts.
  * When the 6th legal ball of an over completes, the engine sums actual runs in that over, maps them to a bucket (`0-5`, `6-10`, `11+`), and awards **+10 pts** for an exact match and **+3 pts** for an adjacent bucket.
* **Fan Chat Rate Limiting & 2-Layer Moderation**:
  * **Layer 1 (Rate Limit)**: Upstash Redis sliding window (`5 messages / 10 seconds` per user) returns `HTTP 429` on spam.
  * **Layer 2 (Moderation)**: Instant regex filter catches common English/Hinglish abuse in 0ms, followed by Groq AI moderation. Flagged messages are rejected with `HTTP 422` and never persisted or broadcast.

---

## 5. WebSocket Engine & Replay Protocol

The WebSocket hub (`src/server/ws/hub.ts`) guarantees **ordered, lossless delivery** even across unstable mobile networks.

```mermaid
sequenceDiagram
    participant C as Client (useMatchSocket)
    participant H as WS Hub (/ws)
    participant DB as PostgreSQL
    participant S as Match Simulator
    participant AI as AI Commentary

    Note over C,H: 1. Initial Connect / Reconnect
    C->>H: Connect /ws?matchId=demo&since=2680
    H->>DB: SELECT * FROM balls WHERE match_id='demo' AND seq > 2680 ORDER BY seq ASC
    DB-->>H: Missed Balls [2681, 2682]
    H-->>C: Replay { type: "ball", seq: 2681, ... }
    H-->>C: Replay { type: "ball", seq: 2682, ... }
    H->>H: Subscribe client to "demo" room

    Note over S,C: 2. Live Ball Fan-Out (<50ms)
    S->>DB: INSERT ball (seq: 2683) & UPDATE matches
    S->>H: broadcastEvent("demo", { type: "ball", seq: 2683, ball, match })
    H-->>C: Live { type: "ball", seq: 2683, ... }

    Note over S,C: 3. Non-Blocking AI Commentary (~600ms later)
    S--)AI: generateBallCommentaryAsync(ball, scoreContext)
    AI->>DB: UPDATE balls SET commentary=... WHERE id=ball.id
    AI->>H: broadcastEvent("demo", { type: "commentary", seq: 2683, commentary })
    H-->>C: Live { type: "commentary", seq: 2683, ... }
```

### WebSocket Event Contract
* `ball`: `{ type: "ball", seq, ball, match }` — Emitted immediately on every delivery (and during `since` replay).
* `commentary`: `{ type: "commentary", ballId, seq, commentary }` — Incremental patch updating a ball's commentary text without blocking the scoreboard.
* `chat`: `{ type: "chat", message }` — Broadcast to all match viewers after passing Redis rate limit and AI moderation.
* `summary`: `{ type: "summary", innings, summary }` — 3-bullet AI highlights pushed at the end of an innings.

### Client Resilience (`useMatchSocket.ts`)
* Tracks the highest received `seq` in `lastSeqRef`.
* On `onclose` / `onerror`, automatically reconnects using **exponential backoff** (`1s → 2s → 4s → max 10s`), passing `?since=<lastSeqRef>` so zero deliveries are dropped.

---

## 6. AI Pipeline & Quota Protection

All AI features use the **Vercel AI SDK** with **Groq (`openai/gpt-oss-20b`)**, configured with `reasoningEffort: "low"` and strict `AbortSignal.timeout()` guards:

1. **Non-Blocking Ball Commentary**:
   * Decoupled from `bowlNextBall()` so live score updates never wait for LLM latency.
   * **Quota Guard**: To stay safely within Groq free-tier RPM/RPD limits during a 3-second demo loop, Groq is invoked only when **at least 1 live viewer is connected** AND the ball is a **key delivery (Wicket, 4, 6, or end of over)**. Routine balls and rate-limit fallbacks use instant 0ms deterministic templates.
2. **Grounded "Ask the Match" (`/api/matches/:id/ask`)**:
   * Aggregates exact batting, bowling, and recent-ball stats directly from Postgres (`seq > matchStartSeq`) and injects them as strict grounding context.
   * If Groq times out or hits a rate limit, the endpoint degrades gracefully to a deterministic Postgres stats summary instead of returning an error.
3. **AI Innings Summary**:
   * Triggered asynchronously at innings end (only when live viewers are connected) to broadcast 3 concise, fact-grounded bullet highlights.

---

## 7. Deployment Architecture (Render)

* **Single Web Service**: Runs `npm install && npm run build` followed by `npm run start` (`tsx server.ts`).
* **Zero-CORS Design**: HTTP, REST (`/api/*`), and WebSockets (`/ws`) all share Render's single TLS-terminated port (`https://` and `wss://`).
* **Environment Variables**: `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `GROQ_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`.