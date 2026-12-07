<div align="center">

# Know-It-Fall

### The party trivia game where you sabotage your friends.

Questions on the TV. Answers on your phones. Zero apps to install.<br />
Freeze, gloop, and bomb whoever's winning — then settle it in a race to the line.

<p>
  <a href="https://know-it-fall.bmzcodez.dev/"><strong>Play Live → know-it-fall.bmzcodez.dev</strong></a>
</p>

<p>
  <a href="https://know-it-fall.bmzcodez.dev/"><img src="https://img.shields.io/badge/Live_Demo-know--it--fall.bmzcodez.dev-fbbf24?style=for-the-badge&labelColor=0a0a0a" alt="Live Demo" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-22c55e?style=for-the-badge&labelColor=0a0a0a" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Cloudflare-Workers_+_DO_+_D1_+_R2-f38020?style=for-the-badge&logo=cloudflare&logoColor=white&labelColor=0a0a0a" alt="Cloudflare Workers" />
  <img src="https://img.shields.io/badge/React_19-Tailwind_v4-38bdf8?style=for-the-badge&logo=react&logoColor=white&labelColor=0a0a0a" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-Effect_v4-818cf8?style=for-the-badge&logo=typescript&logoColor=white&labelColor=0a0a0a" alt="TypeScript & Effect" />
</p>

<br />

<a href="https://know-it-fall.bmzcodez.dev/">
  <img src="./docs/screenshots/hero.png" alt="Know-It-Fall landing page showing the 4-letter room join form alongside a live TV trivia screen and flanking player phones" width="100%" />
</a>

</div>

---

## What Is Know-It-Fall?

**Know-It-Fall** is a living-room party trivia game for **2–10 friends** gathered around one TV (or laptop) with their phones as controllers. It blends **Jackbox's** effortless QR-code join and hand-drawn avatars with **Knowledge is Power's** chaotic power-up sabotage and high-stakes race finale.

- **One TV, everyone's phones** — scan a QR code or type a 4-letter room code (no `I` or `O`). Players join anonymously in seconds; only the host signs in to access their custom question sets.
- **Selfie or doodle avatars** — snap a selfie, doodle on top of it, draw from scratch on a canvas, or tap *Surprise me* for an instant geometric badge.
- **Built for real living rooms** — server-synchronized countdowns, instant reconnect if a phone drops or reloads, and untimed breaks between rounds so everyone can grab a drink.
- **Play tonight or write your own** — includes a built-in sample set out of the box, plus a mobile-first question editor and JSON/AI import pipeline for custom trivia nights.

---

## Sabotage Power-Ups

Every player receives **3 random power-ups** at the start of each category round (and **1** for the race finale). Before each question opens, you can target any other player — and the current leader wears a crown so everyone knows who to pile onto.

<p align="center">
  <img src="./docs/screenshots/powerups.png" alt="Interactive preview of Know-It-Fall's three sabotage power-ups: Freeze, Gloop, and Bomb" width="100%" />
</p>

| Power-Up | Effect on Target's Phone | How to Clear |
| --- | --- | --- |
| **Freeze** | Ices over the entire answer screen | Tap **10 times** to shatter the ice |
| **Gloop** | Splats thick green goo across the screen | **Swipe** to wipe it off |
| **Bomb** | Covers answer options with armed bombs | Tap each bomb **3 times** to defuse |

> Every effect auto-clears after 6 seconds at most, followed by a brief 0.6s tap shield so a frantic final tap never accidentally submits the wrong answer.

---

## How a Game Plays

A full game takes about **18–20 minutes** plus breaks between rounds:

1. **Lobby** — The host opens a room on the TV. The first player to join becomes the **VIP** and picks a question set (any of the host's playable sets or the built-in sample set). Everyone taps **Ready** for a 3-second countdown, or the VIP can force-start once at least 2 players are in.
2. **3 Category Rounds (6 questions each)** — Each round opens with a 15-second ballot across 4 unplayed categories. Majority wins, unless a player spends their **once-per-game Force** to override the room and pick their own category on the spot.
3. **Target → Strike → Answer → Reveal** — Holders aim power-ups (8s), the TV announces who hit whom (5s), everyone gets **10 seconds** to lock in a single final answer, and the TV steps through answer distribution, correct answer, speed order, and score deltas.
4. **The Race Finale** — Three rounds of points buy a head start, not the trophy.

<p align="center">
  <img src="./docs/screenshots/race.png" alt="Know-It-Fall Race Finale showing the 15-step running track, head starts, and race rules" width="100%" />
</p>

- **Head starts:** 1st place starts **4 steps** up a **15-step** track; last place starts at `0`, with everyone else spaced in between.
- **Fastest three move:** Up to 10 multiple-choice race questions. On each question, the first 3 correct answers advance **+3 / +2 / +1** steps — everyone else stands still, and power-ups keep flying.
- **First across the line wins:** Comebacks happen fast when the leader gets frozen.

<details>
<summary><strong>Scoring breakdown</strong></summary>

| Question Type | Outcome | Points |
| --- | --- | --- |
| Multiple choice / True or false | Correct answer | `+1000` |
| Multiple choice / True or false | 1st / 2nd / 3rd fastest correct | `+500` / `+300` / `+150` |
| Multiple choice / True or false | 4th+ correct | `+50` |
| Closest number | Distance rank 1st → 5th | `1000` / `700` / `500` / `300` / `100` |
| Closest number | Exact hit bonus | `+500` |
| Any | Wrong or no answer | `0` |

</details>

---

## Custom Question Sets & AI Import

Write quizzes tailored to your friend group — inside jokes, your city, last summer's trip — right from your phone or desktop. Sets stay private to their author and validate live as you edit.

<p align="center">
  <img src="./docs/screenshots/sets.png" alt="Know-It-Fall custom question set editor preview and supported question kinds" width="100%" />
</p>

- **4 question formats:** Multiple Choice (2–4 options), True / False, Closest Number (whole-number slider with custom range and unit), and **Picture Questions** (resized to 1600px JPEG, stored in R2, shown on the TV).
- **Playable-set validation:** Live errors and warnings check that a set has at least 3 categories with 6+ main questions each (6+ recommended for full 4-way ballots) and 10+ multiple-choice race questions.
- **JSON Import & Export (`kif-set@1`):** Export any set as clean JSON, paste JSON directly into the editor's **Import** dialog, or click **Copy AI prompt** to generate a schema-compliant trivia set with any LLM and validate/import it in one step.

---

## Architecture

Know-It-Fall runs entirely on **Cloudflare's edge platform** as a single deployable Worker serving both the SPA static assets and the `/api/*` backend from one origin.

```mermaid
flowchart LR
  TV["Host TV<br/>(React SPA)"] <-->|"WebSocket + REST"| Worker
  Phones["2–10 Phones<br/>(React SPA)"] <-->|"WebSocket + REST"| Worker

  subgraph Cloudflare["Cloudflare Edge"]
    Worker["Worker (Hono)<br/>Static Assets · Auth · Routing"]
    DO["Room Durable Object<br/>1 per 4-letter code<br/>WebSocket Hibernation + Alarms"]
    D1[("D1 SQLite<br/>Accounts & Question Sets")]
    R2A[("R2: Avatars<br/>1-day TTL")]
    R2I[("R2: Question Images<br/>Immutable cache")]

    Worker <-->|"WebSocket forward & RPC"| DO
    Worker <-->|"Better Auth + Set CRUD"| D1
    DO -.->|"Load set snapshot on start"| D1
    Worker <-->|"Upload / Serve"| R2A
    Worker <-->|"Upload / Serve / Prune"| R2I
  end
```

### Design Highlights

- **One Durable Object per room:** Room state lives in a SQLite-backed Durable Object addressed by its 4-letter code (`ROOM.getByName(code)`). Sockets use the **WebSocket Hibernation API** with `serializeAttachment`, and every timed phase is driven by Durable Object alarms — so slow or disconnected phones never stall a game.
- **Pure functional game engine:** Game transitions (`lobby.ts`, `game.ts`, `scoring.ts`) and per-audience projections (`views.ts`) are pure functions of `(state, now, random)`. Correct answers never leave the server until the TV reaches the reveal step.
- **End-to-end typed protocol:** `packages/protocol` defines every WebSocket message, question set, and JSON import schema using **Effect v4 Schema**, shared directly by the Worker and React client.

### Monorepo Layout

```text
know-it-fall/
├── apps/
│   ├── web/              # React 19 + Vite + Tailwind v4 + shadcn/ui (TV, phones, editor, landing)
│   └── worker/           # Cloudflare Worker (Hono, Room DO, Better Auth, D1 migrations, R2)
├── packages/
│   └── protocol/         # Shared Effect Schema messages, set rules, kif-set@1 JSON schema & AI prompt
├── docs/screenshots/     # README screenshots
└── PLAN.md               # Full design doc, phase state machine, and protocol spec
```

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, shadcn/ui, Radix UI, Lucide icons |
| **Backend & Runtime** | Cloudflare Workers, Durable Objects (SQLite + Hibernation), Hono |
| **Storage & Auth** | Cloudflare D1, Cloudflare R2, Better Auth (email/password + bearer tokens) |
| **Protocol & Validation** | TypeScript, Effect v4 Schema (`@kif/protocol`), Vitest |

---

## Local Development

### Prerequisites

- **Node.js 22+**
- **pnpm 10+** (`corepack enable` or `npm i -g pnpm`)

### Setup & Run

```bash
# 1. Clone and install dependencies
git clone https://github.com/bmz1/know-it-fall.git
cd know-it-fall
pnpm install

# 2. Configure local Worker secrets
cp apps/worker/.dev.vars.example apps/worker/.dev.vars
# (Optional) Replace BETTER_AUTH_SECRET in apps/worker/.dev.vars with: openssl rand -hex 32

# 3. Apply D1 migrations locally
pnpm --filter @kif/worker exec wrangler d1 migrations apply know-it-fall --local

# 4. Start both the Worker (:8787) and Vite dev server (:5173)
pnpm dev
```

Open **http://localhost:5173** in your browser. Vite proxies `/api/*` (including WebSockets) to `wrangler dev` on port `8787` and binds with `host: true` so phones on the same Wi-Fi can join using your computer's LAN IP.

> **Note:** Browser camera access (`getUserMedia`) requires HTTPS or `localhost`, so phones joining a local LAN dev server will use the drawing canvas instead of selfies.

---

## Self-Hosting on Cloudflare

You can deploy your own instance to Cloudflare Workers in a few minutes.

### 1. Create Cloudflare Resources

```bash
# Authenticate Wrangler
pnpm --filter @kif/worker exec wrangler login

# Create the D1 database
pnpm --filter @kif/worker exec wrangler d1 create know-it-fall

# Create the two R2 buckets
pnpm --filter @kif/worker exec wrangler r2 bucket create know-it-fall-avatars
pnpm --filter @kif/worker exec wrangler r2 bucket create know-it-fall-images
```

*(Recommended)* Add a **1-day object expiration lifecycle rule** on the `know-it-fall-avatars` R2 bucket in the Cloudflare dashboard so temporary lobby avatars clean themselves up automatically.

### 2. Configure `wrangler.jsonc`

Update `database_id` in [`apps/worker/wrangler.jsonc`](./apps/worker/wrangler.jsonc) with the UUID printed by `wrangler d1 create know-it-fall` (and adjust `name` or bucket names if desired).

### 3. Set Production Secret & Run Migrations

```bash
# Generate and store BETTER_AUTH_SECRET (use `openssl rand -hex 32`)
pnpm --filter @kif/worker exec wrangler secret put BETTER_AUTH_SECRET

# Apply D1 schema to production
pnpm --filter @kif/worker exec wrangler d1 migrations apply know-it-fall --remote
```

### 4. Build & Deploy

```bash
pnpm run deploy
```

> Use `pnpm run deploy` (not `pnpm deploy`, which is a built-in pnpm workspace command). This builds `apps/web` into `apps/web/dist` and deploys the Worker together with its static assets.

---

## Programmatic Set Import API

Know-It-Fall exposes a public JSON Schema and authenticated import/export endpoints so scripts or AI tools can generate and upload custom trivia sets directly:

| Endpoint | Auth | Description |
| --- | --- | --- |
| `GET /api/schema/set.json` | Public | JSON Schema (Draft 2020-12) for the `kif-set@1` document format |
| `POST /api/auth/sign-in/email` | Public | Returns a 30-day session `token` for `Authorization: Bearer <token>` |
| `POST /api/sets/import` | Bearer / Cookie | Validate & create a set (`?dryRun=true`, `?requirePlayable=true`, `?shuffle=false`) |
| `GET /api/sets/:id/document` | Bearer / Cookie | Export an existing set as `kif-set@1` JSON |

```bash
# Dry-run validate a set document before importing
curl -X POST "https://know-it-fall.bmzcodez.dev/api/sets/import?dryRun=true&requirePlayable=true" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data @my-quiz.json
```

---

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Run Cloudflare Worker (`:8787`) and Vite web app (`:5173`) in parallel |
| `pnpm typecheck` | Type-check all workspace packages (`protocol`, `worker`, `web`) |
| `pnpm test` | Run all Vitest unit test suites across the monorepo |
| `pnpm build` | Build the production web app bundle |
| `pnpm run deploy` | Build the web app and deploy to Cloudflare Workers |

---

## Documentation & Contributing

- **[PLAN.md](./PLAN.md)** — Deep-dive architecture, full Durable Object phase machine, WebSocket protocol, and design decisions.
- **[CONTRIBUTING.md](./CONTRIBUTING.md)** — Setup guide, project conventions, and PR checklist.
- **[SECURITY.md](./SECURITY.md)** — Responsible vulnerability disclosure policy.

---

## License

Released under the [MIT License](./LICENSE).
