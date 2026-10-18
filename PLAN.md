# Know-It-Fall — Design Doc

Oct 18, 2026 · @Mate Boer

## Overview

Know-It-Fall is a web party trivia game for 8–10 friends in one room: a shared host screen (TV) shows questions, reveals and sabotage; phones are controllers. It fuses Knowledge is Power (attack the leader with power-ups, race finale) with Jackbox (QR join, drawn avatars, phones stay simple). Registered users author their own question sets. A game lasts at most 20 minutes. Phones and the set editor are designed mobile-first; the host screen is a landscape TV layout.

| Area | Decision |
| --- | --- |
| Host screen | Spectator only; shows reveals and punishments; not a player |
| Start | Everyone taps ready → 3s countdown; first joiner is VIP and can force-start |
| Question types | Multiple choice, true/false, closest number |
| Accounts | Only set authors register; players join anonymously |
| Public sets | No; sets are private to their author in v1 |
| Players | 8–10, same room, no remote play |
| Scoring | Correctness first, then rank bonus by answer order |
| Closest number | Points by distance rank; speed only breaks ties |
| Power-ups | Freeze, gloop, bomb; every player gets one per round, no earning; players target anyone |
| Category choice | Majority vote; each player has 1 veto per game that forces a category through the vote |
| Finale | Running-track race, separate question pool, power-ups still active |
| Disconnects | Auto-skip the question; slot is held for reconnect |
| AI-generated sets | Not in v1 |
| Stack | Workers, Durable Objects, D1, R2, Hono, Effect v4 |

## Game rules

Three category rounds of 6 questions, then a race finale; the leader is everyone's target throughout.

### Lobby

1. Host opens a room on the TV, which shows a QR code and a 4-letter room code.
2. Players scan, enter a name and either draw an avatar on a canvas or snap a selfie (which they can doodle on).
3. The first player to join is VIP. The VIP sees the host's set picker on their phone (host must be logged in as the set author).
4. Everyone taps Ready → 3s countdown → game starts. The VIP can force-start once at least 2 players are in.

### Category round

1. **Vote (10s).** The TV shows 4 candidate categories and players vote; votes can change until it closes. Majority wins, ties broken randomly. It closes early once everyone has voted.
2. **Veto (during the vote).** Once per game, a player can spend their veto to force a category, overriding the majority. The first veto ends the vote on the spot, so two can't collide. The TV announces who used it.
3. The round plays 6 questions from that category.

### Each question

1. **Targeting (5s).** Players holding power-ups pick a target, or save it for a later question in the round. The TV and phones show only the category, question number and kind, not the question. Max one effect per target per question: first come, first served, and a bounced attacker keeps the power-up. Ends early once every connected holder has attacked or saved.
2. **Answering (15s; 20s for closest number).** Effects hit at the start. The first answer is final.
3. **Reveal (\~10s on TV).** Who attacked whom → answer distribution → correct answer → answer order → score deltas.
4. Each phone shows its own result: correct or not, rank, points.

### Scoring (starting numbers to tune in playtests)

| Outcome | Points |
| --- | --- |
| Correct (MC, T/F) | 1000 |
| Rank bonus, 1st / 2nd / 3rd correct | +500 / +300 / +150 |
| Any later correct | +50 |
| Wrong or no answer | 0 |
| Closest number, by distance rank 1st → 5th | 1000 / 700 / 500 / 300 / 100 |
| Closest number, exact hit | +500 |

Answer order uses the time the Durable Object receives the answer. Closest-number ties are broken by that order.

### Power-ups

- **Allowance:** every player gets one random power-up at the start of each round (6 questions); the race counts as one round. Nothing is earned by answering. An unused power-up expires when the round ends.
- **Targeting:** any player, any time a targeting phase runs. Expect everyone to hit the leader; that's the genre.
- **Effects** (each clears itself after 5s at most):
  - **Freeze:** screen ices over; tap 10 times to break it.
  - **Gloop:** goo covers the screen; swipe to wipe it off.
  - **Bomb:** 2 random options are covered by bombs; tap each 3 times to defuse. On T/F and closest number it covers the whole input instead.
- **Authority:** the server decides who is hit, with what and when, and broadcasts it (the TV reveal depends on it). Clearing is client-only. Freeze blocks answering on the client only; no anti-cheat among friends.

### Race finale

- **Track:** 15 units, avatars as runners on the TV.
- **Head start by final rank:** 1st starts at 4 units, last at 0, others spread evenly between.
- **Each race question:** targeting (5s) → answer (12s, MC only) → runner animation (\~4s).
- **Movement:** the first 3 correct answers move +3 / +2 / +1. Everyone else stays put.
- **Power-ups:** still active; everyone gets one for the race, like any round.
- **End:** first runner across the line wins. If several cross on the same question, the faster answer wins. Hard cap of 10 questions; after that, the furthest runner wins.
- **Questions** come from the set's separate race pool.

## Time budget

A full game runs about 17–18 minutes, leaving roughly 2 minutes of slack under the 20-minute cap.

| Segment | Math | Duration |
| --- | --- | --- |
| Lobby | join, draw, ready | \~3 min |
| Category rounds | 3 × (10s vote + 6 × 30s questions) | \~9 min 30s |
| Race finale | up to 10 × (5s target + 12s answer + 4s animation) | \~3 min 30s |
| Final results | podium, awards | \~1 min |
| **Total** |  | **\~17 min** |

A 30s question = 5s targeting + 15s answering + 10s reveal. Closest-number questions add 5s each.

## Architecture on Cloudflare

&#91;embedded content: architecture · Worker routes, one DO per room, D1 and R2\]

The Worker is a thin router; once a WebSocket is upgraded and forwarded, the room's Durable Object talks to the TV and phones directly.

- **Room codes:** the Worker generates a 4-letter code and maps it with `idFromName(code)`. If that DO reports an active game, it picks another code.
- **Connections:** the DO accepts sockets with the Hibernation API and stores `{ role, playerId }` with `serializeAttachment`, so an idle lobby costs almost nothing.
- **Effect inside the DO:** the DO can be evicted between messages, so no long-lived fibers or in-memory refs. Each message or alarm runs as one short Effect program: load state → decide → save state → broadcast views → set the next alarm.
- **Avatars:** the phone uploads a 256px canvas image through the Worker to R2 (PNG for drawings, JPEG for selfies, max 100 KB); the DO only stores the key.

## DO phase machine

&#91;embedded content: DO phase machine · 11 phases, 3 loops\]

Every timed phase stores a `deadline` and sets a DO alarm; the alarm handler advances the phase, so a slow or missing client never stalls the game. A phase also ends early when every connected player has acted.

```ts
type Phase =
  | { _tag: "Lobby" }
  | { _tag: "Vote"; round: 1 | 2 | 3; options: CategoryId[]; deadline: number; winner: CategoryId | null; forcedBy: PlayerId | null }
  | { _tag: "Targeting"; round: Round; q: number; deadline: number }
  | { _tag: "Answering"; round: Round; q: number; openedAt: number; deadline: number }
  | { _tag: "Reveal"; round: Round; q: number; step: RevealStep; deadline: number }
  | { _tag: "RoundEnd"; round: 1 | 2 | 3; deadline: number }
  | { _tag: "Run"; q: number; deadline: number }
  | { _tag: "Results" }

type Round = 1 | 2 | 3 | "race"
```

- Race targeting and answering reuse `Targeting` and `Answering` with `round: "race"`.
- Each power-up is handed out on entering a round (`Vote` for rounds 1–3, the first race `Targeting` for the race) and cleared on `RoundEnd` or `Results`.
- `Targeting` is skipped when no connected player still holds a power-up.
- `Reveal` walks its steps (attacks → distribution → correct answer → order → deltas) on short alarms, so the TV just renders the current step.

## Message protocol

One `packages/protocol` module defines every WebSocket message as an Effect Schema tagged union, shared by the DO, the host screen and the phone. Clients send intents; the DO replies with full per-audience snapshots, which with 10 players are a few KB.

Schema names below follow the Effect v4 API (`Schema.Union([...])`, `Schema.Literals([...])`); check them against the version you pin.

```ts
import { Schema } from "effect"

export const PowerUp = Schema.Literals(["freeze", "gloop", "bomb"])
export const PlayerId = Schema.String.pipe(Schema.brand("PlayerId"))

const AnswerValue = Schema.Union([
  Schema.TaggedStruct("Choice", { index: Schema.Int }),   // MC, T/F
  Schema.TaggedStruct("Guess", { value: Schema.Number }), // closest number
])

// phone or host → DO
export const ClientMsg = Schema.Union([
  Schema.TaggedStruct("Hello", { role: Schema.Literals(["host", "player"]), token: Schema.optional(Schema.String) }),
  Schema.TaggedStruct("Join", { name: Schema.String, avatarKey: Schema.String }),
  Schema.TaggedStruct("Ready", { ready: Schema.Boolean }),
  Schema.TaggedStruct("ForceStart", {}),             // VIP only
  Schema.TaggedStruct("PickSet", { setId: Schema.String }), // VIP only
  Schema.TaggedStruct("Veto", { categoryId: Schema.String }), // force this category through the vote
  Schema.TaggedStruct("Vote", { categoryId: Schema.String }),
  Schema.TaggedStruct("Target", { targetId: PlayerId, powerUp: PowerUp }),
  Schema.TaggedStruct("Hold", {}),                    // save this round's power-up for a later question
  Schema.TaggedStruct("Answer", { questionId: Schema.String, value: AnswerValue }),
  Schema.TaggedStruct("Ping", { clientTime: Schema.Number }),
])

// DO → phone or host
export const ServerMsg = Schema.Union([
  Schema.TaggedStruct("Welcome", { playerId: Schema.optional(PlayerId), token: Schema.String }),
  Schema.TaggedStruct("Pong", { clientTime: Schema.Number, serverTime: Schema.Number }),
  Schema.TaggedStruct("HostView", { /* phase, players, scores, reveal steps */ }),
  Schema.TaggedStruct("PlayerView", { /* phase, own inventory, own answer, own result */ }),
  Schema.TaggedStruct("Rejected", { reason: Schema.String }),
])
```

- **Hits travel in the view:** the target's `PlayerView` carries `hit: { effect, from, clearBy }` while answering, and the TV's view lists who is hit (not by whom). A phone that reloads mid-question is still hit, so there is no separate `Hit` message.
- **Views are pure functions** of game state: `hostView(state)` and `playerView(state, playerId)`. The correct answer never reaches a phone before the Reveal phase.
- **Clock sync:** clients send a few `Ping`s on connect and estimate their offset to server time. Every phase carries a `deadline` in server time, so countdowns match across devices.
- **Reconnect:** `Welcome.token` goes into localStorage. On reconnect, `Hello { token }` restores the player slot; a missed question counts as no answer.

## D1 schema and set validation

D1 holds only authored content and accounts; live game state never touches it. When a game starts, the DO loads the whole set once and keeps a copy in its own storage.

```sql
-- Better Auth owns: user, session, account, verification

CREATE TABLE question_set (
  id          TEXT PRIMARY KEY,
  owner_id    TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE TABLE category (
  id        TEXT PRIMARY KEY,
  set_id    TEXT NOT NULL REFERENCES question_set(id) ON DELETE CASCADE,
  name      TEXT NOT NULL,
  position  INTEGER NOT NULL
);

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

**Payload per kind:** `mc` = `{ options: string[2..4], correct: number }`, `tf` = `{ correct: boolean }`, `number` = `{ answer: number, min: number, max: number, unit?: string }`. The phone's number input is clamped to `min`–`max`.

**Playable-set rules**, checked in the editor and again when a game starts:

| Rule | Why |
| --- | --- |
| At least 3 categories with 6+ main questions each | One category per round, 3 rounds |
| 6+ such categories recommended | A full 4-option ballot every round, since played categories leave the pool |
| At least 10 race questions, all MC | One per race question, 10-question cap |
| MC has 2–4 options, exactly one correct | Bomb and answer UI assume it |
| Number questions have `min` < `answer` < `max` | Distance ranking stays sane |

Avatars are not in D1. They live in R2 under `rooms/<code>/<playerId>` (PNG or JPEG, content type stored on the object), with a lifecycle rule deleting them after 1 day.

## Build order

Each milestone ends playable on real phones; the set editor comes late because a hardcoded JSON set unblocks everything before it.

- [x] **1. Skeleton.** pnpm monorepo: `apps/worker` (Hono + DO), `apps/web` (host, play and editor routes), `packages/protocol`. Wrangler dev with DO, D1 and R2 bindings; deploy once.
- [ ] **2. Lobby.** Create room, QR + code on TV, join, name, avatar canvas → R2, ready/VIP/force-start, reconnect token. Test with 4 phones and a laptop.
- [ ] **3. Question loop.** Hardcoded set, MC and T/F, alarm-driven phases, clock sync, scoring with rank bonus, TV reveal sequence, personal result on phones.
- [ ] **4. Rounds.** Closest-number questions, category veto and vote, 3-round structure, final scoreboard.
- [ ] **5. Power-ups.** Per-round allowance, targeting phase, the one-per-target limit, freeze/gloop/bomb clearing, attack reveal on TV.
- [ ] **6. Race finale.** Head start, track animation, movement rules, finish and tie-break.
- [ ] **7. Authoring.** Better Auth, set editor, D1, playable-set validation, VIP set picker.
- [ ] **8. First real playtest.** Then tune timers and points, and add sound and polish.

## Open questions

- [ ] **Power-up limit:** is the per-round power-up random (assumed here) or picked by the player? Does an unused one expire at round end (assumed) or carry over?
- [ ] **Race movement:** only the top 3 correct move. Should other correct answers move +1, or wrong answers step back 1? Slow players may otherwise never move.
- [ ] **Race power-ups:** one power-up for the whole race is assumed. Is one enough for a 10-question finale, or should the race hand out a second at halfway?
- [ ] **Set selection:** does the host log in on the TV so the VIP picks from the author's sets, or does a set get a share code anyone can enter?
- [ ] **VIP leaves:** pass VIP to the next player by join order?
- [ ] **Reconnect window:** how long is a dropped player's slot held: the rest of the game, or 2 minutes?
- [ ] **Audio:** does the TV play sound and music? It matters a lot for party feel, and browsers need a click to unlock audio.
