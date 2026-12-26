# Krikbuzz Live — Real-Time Cricket Match Centre

A mobile-first, real-time cricket match centre inspired by Cricbuzz, featuring sequenced WebSocket delivery fan-out, over-by-over run-bucket predictions with a live leaderboard, AI-moderated fan chat, non-blocking AI commentary, grounded "Ask the Match" Q&A, voice input, wicket push notifications, and an offline-capable PWA scorecard.

## Live Demo
- **App URL:** `<YOUR_RENDER_URL>`
- **Health Check:** `<YOUR_RENDER_URL>/api/health`

### Demo Credentials
| Role | Email | Password |
| :--- | :--- | :--- |
| **Fan** | `fan@krikbuzz.live` | `Fan@123` |
| **Admin** | `admin@krikbuzz.live` | `Admin@123` |

---

## Implemented Features

### Core (M1 – M7)
- **M1 Auth & Roles:** JWT Bearer authentication (`/api/auth/signup`, `/api/auth/login`, `/api/auth/me`) with server-enforced `fan` and `admin` roles.
- **M2 Live Feed:** Every delivery is persisted in PostgreSQL with a monotonically increasing `seq` number; scoreboard calculates runs, wickets, legal-ball overs, CRR, and RRR accurately.
- **M3 Realtime & Replay:** WebSocket hub (`/ws?matchId=<id>&since=<seq>`) broadcasts balls within <1s and replays missed deliveries in exact order on reconnect.
- **M4 Over Predictions:** Fans predict run buckets (`0-5`, `6-10`, `11+`) for upcoming overs. Locked once the over starts, one prediction per fan per over, auto-scored (`+10` exact, `+3` adjacent) with a live leaderboard.
- **M5 Fan Chat:** Realtime match chat with Upstash Redis rate limiting (`5 messages / 10s`) and AI + heuristic moderation blocking abuse (`HTTP 422`).
- **M6 AI Features:**
  - Non-blocking, 1-line AI ball commentary (never delays the live scoreboard).
  - Grounded **Ask the Match** Q&A strictly backed by live PostgreSQL stats.
- **M7 Product Quality:** Mobile-first Cricbuzz emerald UI (`#009270`), dark/light themes, loading/empty/error states, and accessible controls.

### Good-to-Have & Bonus
- **G2 AI Innings Summary:** 3-bullet AI highlights broadcast automatically at innings end.
- **Voice "Ask the Match":** Native Web Speech API mic input + optional spoken AI replies.
- **Wicket Push Notifications:** Opt-in browser/Service Worker alerts whenever a wicket falls.
- **Offline PWA Scorecard:** Web App Manifest + Network-First Service Worker + `localStorage` scorecard caching.

---

## Tech Stack
- **Frontend:** Next.js (App Router), React 19, TypeScript, Tailwind CSS v4, `react-icons`
- **Backend:** Custom Node.js + Express + `ws` WebSocket server (`server.ts`)
- **Database:** PostgreSQL (Supabase) + Drizzle ORM
- **Rate Limiting:** Upstash Redis (`@upstash/ratelimit`)
- **AI:** Vercel AI SDK + Groq (`openai/gpt-oss-20b`)

---

## API & WebSocket Contract
| Endpoint | Description |
| :--- | :--- |
| `GET /api/health` | Returns `{ "status": "ok" }` |
| `POST /api/auth/signup` | `{ name, email, password }` → `{ token, user }` |
| `POST /api/auth/login` | `{ email, password }` → `{ token, user }` |
| `GET /api/matches` | Lists available matches |
| `GET /api/matches/:id/balls?since=<seq>` | Returns `{ balls: [...] }` strictly after `seq` |
| `WS /ws?matchId=<id>&since=<seq>` | Replays missed balls, then streams live `ball`, `commentary`, `chat`, and `summary` events |
| `POST /api/matches/:id/predictions` | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`) |
| `GET /api/matches/:id/leaderboard` | Live points leaderboard |
| `POST /api/matches/:id/chat` | `{ text }` — rate-limited & AI moderated (`422` on abuse) |
| `POST /api/matches/:id/ask` | `{ question }` → `{ answer }` grounded in DB stats |
| `POST /api/matches/:id/simulate` | Admin-only manual ball trigger |

---

## Local Setup
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure `.env`:**
   ```env
   DATABASE_URL="postgresql://..."
   JWT_SECRET="your-secret-key"
   GROQ_API_KEY="gsk_..."
   UPSTASH_REDIS_REST_URL="https://..."
   UPSTASH_REDIS_REST_TOKEN="..."
   ```
3. **Push schema & run dev server:**
   ```bash
   npx drizzle-kit push
   npm run dev
   ```
4. Open `http://localhost:3000`.