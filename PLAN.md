# Know-It-Fall — Design Doc

Oct 18, 2026 · @Mate Boer

## Overview

Know-It-Fall is a web party trivia game for 8–10 friends in one room: a shared host screen (TV) shows questions, reveals and sabotage; phones are controllers. It fuses Knowledge is Power (attack the leader with power-ups, race finale) with Jackbox (QR join, drawn avatars, phones stay simple). Registered users author their own question sets. A game runs about 20–25 minutes, plus however long breaks between rounds take. Phones and the set editor are designed mobile-first; the host screen is a landscape TV layout.

Live at <https://know-it-fall.bmz.workers.dev>. Milestones 1–7 are built; the first real-phone playtest is next.

| Area | Decision |
| --- | --- |
| Host screen | Spectator only; shows reveals and punishments; not a player |
| Hosting | The host signs in on the TV; the VIP picks one of the host's sets |
| Start | Everyone taps ready → 3s countdown; first joiner is VIP and can force-start |
| Avatars | Drawn on a canvas, or a selfie the player can doodle on |
| Question types | Multiple choice, true/false, closest number; any of them can carry an image ("Which city is this?") |
| Accounts | Only set authors register (email + password); players join anonymously |
| Public sets | No; sets are private to their author in v1. A built-in sample set is always available |
| Players | 2–10, same room, no remote play |
| Scoring | Correctness first, then rank bonus by answer order |
| Closest number | Points by distance rank; speed only breaks ties |
| Power-ups | Freeze, gloop, bomb; every player gets three per category round and one for the race, no earning; players target anyone but themselves |
| Category choice | Majority vote; once per game a player can force a category against the vote |
| Finale | Running-track race, separate question pool, power-ups still active; the race decides the winner |
| Disconnects | Auto-skip the question; slot is held for reconnect |
| AI-generated sets | Not in v1 |
| Stack | Workers, Durable Objects, D1, R2, Hono, Effect v4, Better Auth; React 19, Vite, Tailwind v4, shadcn/ui |

## Game rules

Three category rounds of 6 questions, then a race finale; the leader is everyone's target throughout.

### Lobby

1. The host signs in on the TV and opens a room, which shows a QR code and a 4-letter room code (no I or O).
2. Players scan and join in two steps. First a name (1–16 characters, unique in the room); a taken name or a full room is caught here, before the avatar. Then a face: the camera opens first for a selfie (retake as often as you like, doodle on top), or they draw one, or tap "Surprise me" for a random answer shape and color with their initial. Up to 10 players; new phones can't join once the game has started.
3. The first player to join is VIP. If the VIP disconnects, VIP passes to the earliest-joined player still connected, and comes back on reconnect.
4. The VIP picks the question set on their phone: the host's playable sets, plus the built-in sample set. Nothing starts until a set is picked; the TV shows which one.
5. The TV and every phone show one sentence saying what the lobby waits for: more players, the VIP's set, or who isn't ready yet ("Waiting on you and Bob"). Ready players get a green ring and check; joining pops a tile in, un-readying shakes it. The VIP's phone puts the set picker first and folds it to one line once picked. Everyone taps Ready → 3s countdown → game starts. The VIP can force-start once at least 2 players are in. Un-readying, or a new player joining, cancels a normal countdown; a forced one only cancels if fewer than 2 players are left.
6. A dropped phone reconnects into its own slot with its saved token.

### Category round

1. **Allowance.** Every player gets three random power-ups for the round when the vote opens.
2. **Vote (15s).** The TV shows 4 random unplayed categories and players vote; votes can change until it closes. Majority wins, ties broken randomly. It closes early once everyone has voted. The winner is shown for 4s.
3. **Forcing a category.** Once per game, a player can force a category, overriding the majority. The first one ends the vote on the spot, so two can't collide. The TV announces "<name> forced it!". On phones it takes two taps ("Force" → "Sure?") so it isn't wasted by accident. Internally and in the protocol this is still called a veto.
4. The round plays 6 questions from that category; unused power-ups then expire.
5. **Break.** The standings stay up with this round's points per player and a recap of who hit whom (most-hit player called out). There is no timer: the next round starts once every player, connected or not, taps "Ready for the next round", so people can grab a drink or go to the toilet. The VIP can "Start without them" once they are ready themselves.

### Each question

1. **Targeting (8s).** Players with power-ups left pick one and a target, or skip this question. A player uses at most one power-up per question, and a target can take several, even two of the same kind. The phone explains each power-up (what it does) before you tap a target, and the TV shows a legend and how often each player has been hit so far. The TV and phones show only the category, question number and kind, not the question. Nobody can target themselves. Ends early once every connected holder has attacked or skipped; skipped entirely when no connected player has one left.
2. **Strike (5s, only when someone attacked).** The TV and every phone show who hit whom with what. A hit phone says what is coming and how to clear it; the others see their own attack and everyone else's.
3. **Answering (10s, every question type).** Effects hit when answering opens; several of the same kind count once. One tap answers (white ring and check); tapping another option changes it, until time's up. Closest number sends the guess once it stops moving (or on Send) and can change too. When an effect clears, by the player or by running out, taps on the answers are ignored for 0.6s behind a "Cleared!" flash, so a tap aimed at the ice, goo or bomb can't land on an answer; goo clears when the finger lifts, not mid-swipe. Once every connected player has answered, the question closes 2s after the last change (never later than its 10s).
4. **Reveal (\~14s on TV).** Answer distribution → correct answer → answer order → score deltas. Scores on screen only change at the deltas step.
5. Each phone shows its own result once the TV shows the correct answer: correct or not, rank, points (closest number: the answer, your guess, how far off, your rank).

### Scoring (starting numbers to tune in playtests)

| Outcome | Points |
| --- | --- |
| Correct (MC, T/F) | 1000 |
| Rank bonus, 1st / 2nd / 3rd correct | +500 / +300 / +150 |
| Any later correct | +50 |
| Wrong or no answer | 0 |
| Closest number, by distance rank 1st → 5th | 1000 / 700 / 500 / 300 / 100 |
| Closest number, exact hit | +500 |

Answer order uses the time the Durable Object receives each player's last change, so switching late costs rank; sending the same answer again changes nothing. Closest-number ties are broken by that order.

### Power-ups

- **Allowance:** every player gets three random power-ups (duplicates possible) at the start of each category round (6 questions), and one for the whole race. Nothing is earned by answering. At most one is used per question; the rest wait for later questions in the same round, and unused ones expire when the round ends.
- **Targeting:** any other player, any time a targeting phase runs. Expect everyone to hit the leader, who wears a crown on the targeting screens; that's the genre.
- **Effects** (each clears itself 6s after answering opens at the latest):
  - **Freeze:** screen ices over; tap 10 times to break it. Answering is blocked until then.
  - **Gloop:** goo covers the screen; swipe to wipe it off.
  - **Bomb:** 2 options are covered by bombs; tap each 3 times to defuse. On T/F, closest number and 2-option MC one bomb covers the whole input instead. Which options get bombed is fixed per question and player, so a reload doesn't reshuffle.
- **Authority:** the server decides who is hit, with what and when, and puts it in the views. Who hit whom is public from the strike on. Clearing is client-only. Freeze blocks answering on the client only; no anti-cheat among friends.

### Race finale

- **Track:** 15 units, avatars as runners on the TV. The round-3 standings screen previews the head starts.
- **Head start by final rank:** 1st starts at 4 units, last at 0, others spread evenly between; tied scores share the better start.
- **Each race question:** targeting (8s) → strike (5s, if anyone attacked) → answer (10s, MC only) → run (5s): the TV shows the correct answer and the runners move.
- **Movement:** the first 3 correct answers move +3 / +2 / +1. Everyone else stays put. Race questions add no points.
- **Power-ups:** still active; everyone gets one for the whole race.
- **End:** first runner across the line wins. If several cross on the same question, the faster answer wins. Hard cap of 10 questions; after that, the furthest runner wins, then game score.
- **Questions** come from the set's separate race pool, in authored order.

### Results

A podium and the full order on the TV, and each player's place on their phone, ranked by the race (winner, then position, then score). Without a race pool, by score. There is no "play again" yet; a new game needs a new room.

## Time budget

Timers were lengthened after the first try felt rushed (Oct 18, 2026), then answering was cut to 10s for every question (Oct 22, 2026). Worst case, with every timer running out, a game now runs about 18 minutes plus breaks; real games run shorter because every phase that waits on players ends early once they have all acted.

| Segment | Math | Duration |
| --- | --- | --- |
| Lobby | join, draw, ready | \~3 min |
| Category rounds | 3 × (19s vote + 6 × 32s questions) + breaks | \~10 min 30s + breaks |
| Race finale | up to 10 × (8s target + 10s answer + 5s run) | \~3 min 50s |
| Final results | podium | \~1 min |
| **Total** |  | **\~18 min + breaks** |

A 32s question = 8s targeting + 10s answering + 14s reveal (37s with attacks, for the 5s strike).

## Architecture on Cloudflare

&#91;embedded content: architecture · Worker routes, one DO per room, D1 and R2\]

The Worker is a thin router; once a WebSocket is upgraded and forwarded, the room's Durable Object talks to the TV and phones directly. The same Worker serves the built web app as static assets, so the TV, phones, editor and API share one origin.

- **Room codes:** the Worker generates a 4-letter code and reaches its DO with `getByName(code)`. If that DO reports an active room, it picks another code. A room expires 12 hours after it was opened, freeing the code.
- **Connections:** the DO accepts sockets with the Hibernation API and stores `{ role, playerId }` with `serializeAttachment`, so an idle lobby costs almost nothing. One socket per player: a reconnect replaces a stale tab.
- **Effect inside the DO:** the DO can be evicted between messages, so no long-lived fibers or in-memory refs. Each message or alarm runs as one short Effect program: load state → decide → save state → broadcast views → set the next alarm. The rules themselves are plain functions of `(state, now, random)` in `lobby.ts` and `game.ts`, with views in `views.ts`.
- **State versioning:** the DO's stored state carries a `version`. A room saved by an older deploy reads as expired instead of crashing new code.
- **Avatars:** the phone uploads a 256px canvas image through the Worker to R2 (PNG for drawings, JPEG for selfies, max 100 KB, checked by file signature), authorized by its reconnect token and only before joining; the DO only stores the key.
- **Question images:** the editor shrinks a picked image to 1600px and re-encodes it as JPEG (max 1 MB, checked by file signature), then uploads it through the Worker to a second R2 bucket under `sets/<setId>/<uuid>`; the question stores the key. Images are public (players are anonymous; keys are unguessable) and cached as immutable. They show on the TV only, from answering on; phones say "Look at the TV for the picture". Saving a set prunes its images no question uses (after a day's grace, since uploads land before the save); deleting a set deletes them all.
- **Auth:** Better Auth on D1 (its built-in D1 dialect), built per request with the request's origin as base URL and only trusted origin. The Worker reads the session for author routes and room creation.

### Routes

| Route | What |
| --- | --- |
| `/api/auth/*` | Better Auth: sign up, sign in, session |
| `POST /api/rooms` | Open a room (signed in); the room remembers its host |
| `GET /api/rooms/:code` | Does the room exist |
| `GET /api/rooms/:code/ws` | WebSocket, forwarded to the room's DO |
| `PUT /api/rooms/:code/avatar` | Avatar upload (phone's token) |
| `GET /api/rooms/:code/sets` | The VIP's set picker: the host's sets plus the sample (VIP's token) |
| `GET /api/avatars/rooms/:code/:playerId` | Avatar image from R2 |
| `POST /api/sets/:id/images` | Upload a question image for one of your sets |
| `GET /api/images/sets/:setId/:imageId` | Question image from R2 |
| `GET, POST /api/sets` | List or create your sets (signed in) |
| `GET, PUT, DELETE /api/sets/:id` | Load, save (whole set) or delete one of your sets |

Web routes: `/` (join or host), `/login`, `/host/:code` (TV), `/play/:code` (phone), `/edit` (your sets), `/edit/:id` (set editor).

### Develop and deploy

- `pnpm dev` runs `wrangler dev` (:8787) and Vite (:5173, reachable from phones on the same Wi-Fi; Vite forwards `/api` and WebSockets to wrangler). Selfies need https, so phones on the LAN dev server only get drawing.
- Local secrets live in `apps/worker/.dev.vars` (`BETTER_AUTH_SECRET`); production has it as a Worker secret.
- Migrations: `wrangler d1 migrations apply know-it-fall --local` / `--remote`.
- Deploy with `pnpm run deploy` (not `pnpm deploy`, which is a pnpm built-in): builds the web app, then deploys the Worker with it.
- `pnpm typecheck`, `pnpm test`.

## DO phase machine

&#91;embedded content: DO phase machine · 11 phases, 3 loops\]

Every timed phase stores a `deadline` and sets a DO alarm; the alarm handler advances the phase, so a slow or missing client never stalls the game. A phase also ends early when every connected player has acted.

```ts
type Phase =
  | { _tag: "Lobby"; countdownDeadline: number | null; forced: boolean }
  | { _tag: "Vote"; round: 1 | 2 | 3; options: CategoryId[]; deadline: number; winner: CategoryId | null; forcedBy: PlayerId | null }
  | { _tag: "Targeting"; round: Round; q: number; deadline: number }
  | { _tag: "Strike"; round: Round; q: number; deadline: number }  // only when someone attacked
  | { _tag: "Answering"; round: Round; q: number; openedAt: number; deadline: number }
  | { _tag: "Reveal"; round: Round; q: number; step: RevealStep; deadline: number }
  | { _tag: "RoundEnd"; round: 1 | 2 | 3; ready: PlayerId[] }  // no deadline: waits for everyone
  | { _tag: "Run"; q: number; deadline: number }
  | { _tag: "Results" }

type Round = 1 | 2 | 3 | "race"
```

- `Vote` runs twice per round: open (`winner: null`), then a short announcement once the winner is known; its alarm then starts the round.
- Race targeting, strike and answering reuse `Targeting`, `Strike` and `Answering` with `round: "race"`; a race question goes to `Run` instead of `Reveal`.
- Power-ups are handed out on entering a round (three each at the `Vote` for rounds 1–3, one each at race setup) and cleared on `RoundEnd` or `Results`. Each round also records its attacks and starting scores for the `RoundEnd` recap.
- `RoundEnd` has no alarm: `NextRound` from every player, or `SkipWait` from the VIP, moves on.
- `Targeting` is skipped when no connected player has a power-up left.
- `Targeting` goes to `Strike` when anyone attacked, else straight to `Answering`.
- `Reveal` walks its steps (distribution → correct answer → order → deltas) on short alarms, so the TV just renders the current step.
- After round 3, `RoundEnd` hands over to the race: head starts, one power-up each, the first race `Targeting`.

## Message protocol

One `packages/protocol` module defines every WebSocket message as an Effect Schema tagged union, shared by the DO, the host screen and the phone, along with the question and set schemas and the playable-set rules. Clients send intents; the DO replies with full per-audience snapshots, which with 10 players are a few KB.

```ts
import { Schema } from "effect"

export const PowerUp = Schema.Literals(["freeze", "gloop", "bomb"])
export const PlayerId = Schema.String.pipe(Schema.brand("PlayerId"))

const AnswerValue = Schema.Union([
  Schema.TaggedStruct("Choice", { index: Schema.Int }),   // MC, T/F (0 = True)
  Schema.TaggedStruct("Guess", { value: Schema.Number }), // closest number
])

// phone or host → DO
export const ClientMsg = Schema.Union([
  Schema.TaggedStruct("Hello", { role: Schema.Literals(["host", "player"]), token: Schema.optional(Schema.String) }),
  Schema.TaggedStruct("Join", { name: Schema.String, avatarKey: Schema.String }),
  Schema.TaggedStruct("Ready", { ready: Schema.Boolean }),
  Schema.TaggedStruct("ForceStart", {}),                      // VIP only
  Schema.TaggedStruct("PickSet", { setId: Schema.String }),   // VIP only
  Schema.TaggedStruct("Vote", { categoryId: Schema.String }),
  Schema.TaggedStruct("Veto", { categoryId: Schema.String }), // once per game: force this category through the vote
  Schema.TaggedStruct("Target", { targetId: PlayerId, powerUp: PowerUp }),
  Schema.TaggedStruct("Hold", {}),                            // skip this question, keep the power-ups
  Schema.TaggedStruct("NextRound", {}),                       // between rounds: ready to go on
  Schema.TaggedStruct("SkipWait", {}),                        // VIP only: go on without whoever isn't ready
  Schema.TaggedStruct("Pick", { questionId: Schema.String, value: AnswerValue }), // changeable; counts at the deadline
  Schema.TaggedStruct("Answer", { questionId: Schema.String, value: AnswerValue }), // final
  Schema.TaggedStruct("Ping", { clientTime: Schema.Number }),
])

// DO → phone or host
export const ServerMsg = Schema.Union([
  Schema.TaggedStruct("Welcome", { playerId: Schema.optional(PlayerId), token: Schema.String }),
  Schema.TaggedStruct("Pong", { clientTime: Schema.Number, serverTime: Schema.Number }),
  Schema.TaggedStruct("HostView", { roomCode, players, stage: HostStage }),
  Schema.TaggedStruct("PlayerView", { roomCode, me?, players, powerUps, stage: PlayerStage }),
  Schema.TaggedStruct("Rejected", { reason: Schema.String }),
])
```

- **Stages:** each view carries a `stage` tagged by phase (`Lobby`, `Vote`, `Targeting`, `Strike`, `Answering`, `Reveal`, `RoundEnd`, `Run`, `Results`) with just what that audience may see. `PlayerSummary` holds name, avatar, connected, ready, VIP and the score as the TV should show it.
- **Hits travel in the view:** the target's `PlayerView` carries `hit: { effect, from, clearBy }` while answering, and the TV's view lists who is hit (not by whom). A phone that reloads mid-question is still hit, so there is no separate `Hit` message.
- **Views are pure functions** of game state: `hostView(state)` and `playerView(state, playerId)`. The correct answer never reaches a phone before the Reveal phase, and a phone's own result only arrives from the "correct" reveal step.
- **Clock sync:** clients send a few `Ping`s on connect and estimate their offset to server time. Every phase carries a `deadline` in server time, so countdowns match across devices.
- **Reconnect:** `Welcome.token` goes into localStorage per room. On reconnect, `Hello { token }` restores the player slot; a missed question counts as no answer. Phones reconnect automatically with backoff.

## D1 schema and set validation

D1 holds only authored content and accounts; live game state never touches it. When the VIP picks a set, the DO loads the whole set once and keeps a copy in its own storage for the game.

```sql
-- Better Auth's user, session, account and verification tables, generated with
-- its own migration compiler (see apps/worker/migrations/0001_init.sql).

CREATE TABLE question_set (
  id          TEXT PRIMARY KEY,
  owner_id    TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE INDEX question_set_by_owner ON question_set(owner_id, updated_at);

CREATE TABLE category (
  id        TEXT PRIMARY KEY,
  set_id    TEXT NOT NULL REFERENCES question_set(id) ON DELETE CASCADE,
  name      TEXT NOT NULL,
  position  INTEGER NOT NULL
);

CREATE INDEX category_by_set ON category(set_id, position);

CREATE TABLE question (
  id           TEXT PRIMARY KEY,
  set_id       TEXT NOT NULL REFERENCES question_set(id) ON DELETE CASCADE,
  category_id  TEXT REFERENCES category(id) ON DELETE CASCADE, -- NULL = race pool
  pool         TEXT NOT NULL CHECK (pool IN ('main', 'race')),
  kind         TEXT NOT NULL CHECK (kind IN ('mc', 'tf', 'number')),
  prompt       TEXT NOT NULL,
  payload      TEXT NOT NULL, -- JSON, decoded with Effect Schema per kind
  position     INTEGER NOT NULL,
  CHECK ((pool = 'race') = (category_id IS NULL)),
  CHECK (pool = 'main' OR kind = 'mc')
);

CREATE INDEX question_by_set ON question(set_id, pool);
```

**Payload per kind:** `mc` = `{ options: string[2..4], correct: number }`, `tf` = `{ correct: boolean }`, `number` = `{ answer: number, min: number, max: number, unit?: string }`. Every kind may add `image?: string`, an R2 key that must belong to the set. The phone's number input takes whole numbers only, clamped to `min`–`max`.

**Saving** replaces the whole set in one D1 batch, scoped to its owner. Category and question rows get fresh ids on every save, so a client can't reach rows outside its own set. Drafts can be saved while not yet playable; the editor and the save response list what's missing.

**Playable-set rules** (`setProblems` in `packages/protocol`), shown live in the editor and checked again when the VIP picks a set. Errors block play; warnings don't.

| Rule | Kind | Why |
| --- | --- | --- |
| At least 3 categories with 6+ main questions each | Error | One category per round, 3 rounds |
| 6+ such categories | Warning | A full 4-option ballot every round, since played categories leave the pool |
| A category with 1–5 questions | Warning | It won't be on the ballot |
| At least 10 race questions, all MC | Error | One per race question, 10-question cap |
| MC has 2–4 non-empty, distinct options, exactly one correct | Error | Bomb and answer UI assume it |
| Number questions have `min` < `answer` < `max` | Error | Distance ranking stays sane |
| Number questions use whole numbers for `answer`, `min` and `max` | Error | Phones only take whole-number guesses |
| Every question has a prompt; the set has a title; categories have distinct names | Error | Nothing blank on the TV |
| At most 20 categories, 40 questions per category, 30 race questions; prompts ≤ 300 and options ≤ 100 characters | Error | Keeps a set well inside a DO storage value |

**Set documents** (`packages/protocol/src/document.ts`) are how sets travel in and out through the API, e.g. generated outside the app. Format `kif-set@1`: `{ format, title, categories: [{ name, questions }], race }`, with no ids or images. Every question has `kind`, `prompt` and `answer`: `mc` adds `options` (2–4) and its `answer` is the right option's text, not an index, so a mixed-up answer is caught; `tf` answers `true`/`false`; `number` answers a whole number with `min`, `max` and optional `unit`. Unknown fields are rejected. The JSON Schema is generated from the same Effect Schema.

| Endpoint | Does |
| --- | --- |
| `GET /api/schema/set.json` | The document's JSON Schema; public |
| `POST /api/sets/import` | Creates a set from a document: `201 { id, playable, problems }`. Malformed → `422 { issues: [{ path, message }] }` with JSON Pointer paths, nothing saved. Well-formed but not playable → saved as a draft, unless `?requirePlayable=true`. `?dryRun=true` checks only. MC options are shuffled unless `?shuffle=false` |
| `GET /api/sets/:id/document` | Exports a set as a document (images left out) |

The editor's set list has an Import dialog (paste JSON, check, import) on the same endpoint, with a Copy AI prompt button (`setPrompt()`: instructions plus the JSON Schema, for an AI outside the app), and each set exports its current edits as JSON. Scripts authenticate with Better Auth's bearer plugin: `POST /api/auth/sign-in/email` returns a `token` (also in the `set-auth-token` header), sent as `Authorization: Bearer <token>` until the 30-day session ends. Set problems carry a JSON Pointer `path` next to `where`.

Avatars are not in D1. They live in R2 under `rooms/<code>/<playerId>` (PNG or JPEG, content type stored on the object), with a lifecycle rule deleting them after 1 day. Question images live in their own bucket, `know-it-fall-images`, with no lifecycle rule.

## Build order

Each milestone ends playable; the set editor came late because a hardcoded set unblocked everything before it. Milestones 2–7 are tested with unit tests, scripted WebSocket clients against local and deployed builds, and full games in a desktop browser with simulated phones; the first test on real phones is milestone 8.

- [x] **1. Skeleton.** pnpm monorepo: `apps/worker` (Hono + DO), `apps/web` (host, play and editor routes), `packages/protocol`. Wrangler dev with DO, D1 and R2 bindings; deploy once.
- [x] **2. Lobby.** Create room, QR + code on TV, join, name, avatar canvas or selfie → R2, ready/VIP/force-start, reconnect token.
- [x] **3. Question loop.** MC and T/F, alarm-driven phases, clock sync, scoring with rank bonus, TV reveal sequence, personal result on phones.
- [x] **4. Rounds.** Closest-number questions, category vote with the once-per-game force, 3-round structure, standings between rounds.
- [x] **5. Power-ups.** Per-round allowance, targeting phase, the one-per-target limit, freeze/gloop/bomb clearing, attack reveal on TV.
- [x] **6. Race finale.** Head start, track animation, movement rules, finish and tie-break, results by race.
- [x] **7. Authoring.** Better Auth, set editor, D1, playable-set validation, VIP set picker.
- [ ] **8. First real playtest.** Test with 4+ phones and a TV, then tune timers and points, and add sound and polish.

## Open questions

- [x] **Race power-ups:** one power-up for the whole race, like any round (decided Oct 18, 2026).
- [x] **Set selection:** the host signs in on the TV; the VIP picks from that author's playable sets, plus a built-in sample set (decided Oct 18, 2026).
- [x] **Forcing a category:** a once-per-game force during the vote that ends it on the spot, not a pre-vote strike; the UI calls it "force" (decided Oct 18, 2026).
- [x] **Power-up allowance:** three random per category round, one per question at most, leftovers expire; one for the race (decided Oct 18, 2026).
- [x] **Breaks:** no timer between rounds; everyone taps ready, or the VIP goes on without them (decided Oct 18, 2026).
- [ ] **Power-up choice:** should players pick their power-ups instead of getting random ones, or carry unused ones over?
- [ ] **Race movement:** only the top 3 correct move. Should other correct answers move +1, or wrong answers step back 1? Slow players may otherwise never move.
- [ ] **Race points:** race questions add no points today. Should they, given the race already decides the winner?
- [ ] **VIP leaves:** built as passing VIP to the earliest-joined connected player, returning on reconnect. Keep it?
- [ ] **Reconnect window:** built as holding a dropped player's slot for the rest of the game. Or 2 minutes?
- [ ] **Play again:** after Results, start a new game in the same room with the same players?
- [ ] **Audio:** does the TV play sound and music? It matters a lot for party feel, and browsers need a click to unlock audio.
- [ ] **Effect in the rules:** keep Effect for rejections in the pure rule modules, or make them plain functions and keep Effect for Schema and I/O?
