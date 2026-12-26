# Krikbuzz Live — Real-Time Cricket Match Centre

**Summary:** Krikbuzz Live is a mobile-first, real-time cricket match centre featuring sequenced WebSocket delivery fan-out, over predictions with a live leaderboard, AI-moderated fan chat, and grounded AI commentary/Q&A. Built with Next.js 16, Express, `ws`, Drizzle ORM on PostgreSQL, Upstash Redis rate limiting, optional Redis Pub/Sub, and Groq AI on a single unified server. Next, I would move the match simulator to an independent worker service and shard WebSocket rooms behind sticky load-balanced edges for 100k+ concurrent fans.

---

## Live Demo & Test Logins
- **App URL:** `<YOUR_LIVE_URL>`
- **Health Check:** `<YOUR_LIVE_URL>/api/health`

| Role | Email | Password |
| :--- | :--- | :--- |
| **Fan** | `fan@krikbuzz.live` | `Fan@123` |
| **Admin** | `admin@krikbuzz.live` | `Admin@123` |

---

## Feature Status

| ID | Feature | Status | Implementation Highlights |
| :--- | :--- | :--- | :--- |
| **M1** | Auth & Roles | Done | JWT Bearer auth (`/api/auth/signup`, `/login`, `/me`) with server-enforced `fan` and `admin` RBAC |
| **M2** | Live Feed & Scoreboard | Done | Sequenced deliveries (`seq`), legal-ball overs, runs, wickets, CRR, target & RRR |
| **M3** | Realtime & Replay | Done | `/ws?matchId=<id>&since=<seq>` replays missed balls in order before live events with gap healing |
| **M4** | Over Predictions | Done | `0-5`, `6-10`, `11+` buckets; locked on over start; `+10` exact / `+3` adjacent scoring; live leaderboard |
| **M5** | Fan Chat | Done | Realtime WS chat, 5 msgs / 10s rate limit (`HTTP 429`), heuristic + Groq AI moderation (`HTTP 422`) |
| **M6** | AI Commentary & Q&A | Done | Async 1-line commentary per ball + grounded Ask the Match refusing unsupported questions |
| **M7** | Product Quality | Done | Mobile-first UI, dark/light themes, loading/empty/error+retry states, ARIA tabs & keyboard nav |
| **G1** | Redis Pub/Sub Scaling | Done | TCP/TLS RESP2 Pub/Sub bridge (`REDIS_URL`) fanning out WS events across instances |
| **G2** | AI Innings Summary | Done | 3-bullet innings highlights broadcast automatically at innings/match completion |
| **Bonus** | PWA, Alerts, Voice | Done | Network-first Service Worker + `localStorage` offline scorecard, wicket push alerts, Web Speech mic/TTS |

---

## API & WebSocket Contract

| Endpoint | Purpose |
| :--- | :--- |
| `GET /api/health` | Returns `{ "status": "ok" }` |
| `POST /api/auth/signup` | `{ email, password, name }` -> `{ token, user }` |
| `POST /api/auth/login` | `{ email, password }` -> `{ token, user }` |
| `GET /api/matches` | Lists matches with live derived stats |
| `GET /api/matches/:id/balls?since=<seq>` | Returns `{ balls: [...] }` strictly after `seq` |
| `WS /ws?matchId=<id>&since=<seq>` | Replays missed balls (`type: "ball"`, increasing `seq`), then streams live updates |
| `POST /api/matches/:id/predictions` | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`) |
| `GET /api/matches/:id/leaderboard` | Returns ranked points leaderboard |
| `POST /api/matches/:id/chat` | `{ text }` — rate-limited (`429`) & AI moderated (`422`) |
| `POST /api/matches/:id/ask` | `{ question }` -> `{ answer }` strictly grounded in DB stats |
| `POST /api/matches/:id/simulate` | Admin-only (`403` for fans) manual delivery trigger |

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your values:
   ```bash
   cp .env.example .env
   ```
3. **Push schema & seed demo accounts/match:**
   ```bash
   npm run db:push
   npm run db:seed
   ```
4. **Run development server:**
   ```bash
   npm run dev
   ```
5. **Run verification checks:**
   ```bash
   npm test
   npm run lint
   npx tsc --noEmit
   npm run build
   ```

---

## AI Usage Log
- **Runtime AI (Groq `openai/gpt-oss-20b` via Vercel AI SDK):**
  - Asynchronous single-line delivery commentary (`src/server/ai/commentary.ts`) with quota guard and deterministic fallback.
  - Bilingual English/Hinglish fan chat moderation (`src/server/ai/moderation.ts`) paired with instant regex pre-filtering.
  - Grounded "Ask the Match" Q&A (`src/server/ai/askContext.ts`, `src/server/routes/ask.ts`) using pre-aggregated PostgreSQL batting/bowling stats and strict refusal instructions.
  - 3-bullet innings highlights (`generateInningsSummaryAsync`) broadcast when an innings concludes.
- **Development Assistance:** Used AI coding tools to scaffold boilerplate routes, refactor modular React components, generate unit/contract tests, and audit accessibility/edge cases; all architecture decisions, SQL/WS replay guarantees, and tests were reviewed and verified locally.
