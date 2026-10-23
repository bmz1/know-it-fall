import { Schema } from "effect"

export * from "./document.js"
export * from "./prompt.js"
export * from "./rules.js"
export * from "./set.js"

export const PowerUp = Schema.Literals(["freeze", "gloop", "bomb"])
export type PowerUp = typeof PowerUp.Type

export const PlayerId = Schema.String.pipe(Schema.brand("PlayerId"))
export type PlayerId = typeof PlayerId.Type

export const Role = Schema.Literals(["host", "player"])
export type Role = typeof Role.Type

export const AnswerValue = Schema.Union([
  Schema.TaggedStruct("Choice", { index: Schema.Int }), // MC, T/F
  Schema.TaggedStruct("Guess", { value: Schema.Number }), // closest number
])
export type AnswerValue = typeof AnswerValue.Type

// phone or host → DO
export const ClientMsg = Schema.Union([
  Schema.TaggedStruct("Hello", { role: Role, token: Schema.optional(Schema.String) }),
  Schema.TaggedStruct("Join", { name: Schema.String, avatarKey: Schema.String }),
  Schema.TaggedStruct("Ready", { ready: Schema.Boolean }),
  Schema.TaggedStruct("ForceStart", {}), // VIP only
  Schema.TaggedStruct("PickSet", { setId: Schema.String }), // VIP only
  Schema.TaggedStruct("Veto", { categoryId: Schema.String }), // once per game: force this category through the vote
  Schema.TaggedStruct("Vote", { categoryId: Schema.String }),
  Schema.TaggedStruct("Target", { targetId: PlayerId, powerUp: PowerUp }),
  Schema.TaggedStruct("Hold", {}), // keep this round's power-ups for a later question
  Schema.TaggedStruct("NextRound", {}), // between rounds: ready to go on
  Schema.TaggedStruct("SkipWait", {}), // VIP only: go on without whoever isn't ready
  Schema.TaggedStruct("Pick", { questionId: Schema.String, value: AnswerValue }), // changeable; counts at the deadline
  Schema.TaggedStruct("Answer", { questionId: Schema.String, value: AnswerValue }), // final
  Schema.TaggedStruct("Ping", { clientTime: Schema.Number }),
])
export type ClientMsg = typeof ClientMsg.Type

export const PlayerSummary = Schema.Struct({
  id: PlayerId,
  name: Schema.String,
  avatarKey: Schema.String,
  connected: Schema.Boolean,
  ready: Schema.Boolean,
  vip: Schema.Boolean,
  score: Schema.Number, // as the TV should show it: a question's points land at the "deltas" reveal step
})
export type PlayerSummary = typeof PlayerSummary.Type

/** A question as phones and the TV see it while it is open: no answer in it. */
export const PublicQuestion = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literals(["mc", "tf", "number"]),
  prompt: Schema.String,
  image: Schema.optional(Schema.String), // R2 key, served at /api/images/<key>
  options: Schema.Array(Schema.String), // empty for closest number
  // Closest number only: the phone's input is clamped to this range.
  range: Schema.optional(Schema.Struct({ min: Schema.Number, max: Schema.Number, unit: Schema.optional(Schema.String) })),
  category: Schema.String,
  index: Schema.Int, // 0-based within the round
  count: Schema.Int,
})
export type PublicQuestion = typeof PublicQuestion.Type

// The reveal walks these steps on short alarms; the TV renders the current one.
export const RevealStep = Schema.Literals(["distribution", "correct", "order", "deltas"])
export type RevealStep = typeof RevealStep.Type

/** One player's outcome for a question, in the order the DO received answers. */
export const AnswerResult = Schema.Struct({
  playerId: PlayerId,
  value: AnswerValue,
  correct: Schema.Boolean, // closest number: an exact hit
  rank: Schema.Int, // 1-based position among correct answers (closest number: by distance); 0 if wrong
  points: Schema.Number,
  distance: Schema.optional(Schema.Number), // closest number only
})
export type AnswerResult = typeof AnswerResult.Type

const LobbyStage = Schema.TaggedStruct("Lobby", {
  countdownDeadline: Schema.optional(Schema.Number), // server time; set while the start countdown runs
  set: Schema.optional(Schema.Struct({ id: Schema.String, title: Schema.String })), // the set the VIP picked
})

export const CategoryInfo = Schema.Struct({ id: Schema.String, name: Schema.String })
export type CategoryInfo = typeof CategoryInfo.Type

const RoundNumber = Schema.Literals([1, 2, 3])

const VoteStage = {
  round: RoundNumber,
  options: Schema.Array(CategoryInfo),
  votes: Schema.Array(Schema.Struct({ categoryId: Schema.String, playerId: PlayerId })),
  deadline: Schema.Number,
  winner: Schema.optional(Schema.String), // set once the vote is decided, shown briefly before the round
  forcedBy: Schema.optional(PlayerId), // the player whose veto forced the winner
}

/** The race finale's track: every runner's position, and how far they moved on the last question. */
export const RaceTrack = Schema.Struct({
  length: Schema.Number,
  runners: Schema.Array(Schema.Struct({ playerId: PlayerId, position: Schema.Number, moved: Schema.Number })),
})
export type RaceTrack = typeof RaceTrack.Type

export const Attack = Schema.Struct({ from: PlayerId, target: PlayerId, effect: PowerUp })
export type Attack = typeof Attack.Type

/** Between rounds the game waits until everyone taps ready (or the VIP skips the wait). */
const RoundEndStage = Schema.TaggedStruct("RoundEnd", {
  round: RoundNumber,
  ready: Schema.Array(PlayerId),
  gains: Schema.Array(Schema.Struct({ playerId: PlayerId, points: Schema.Number })), // points won this round
  attacks: Schema.Array(Attack), // every attack this round, in order
  race: Schema.optional(RaceTrack), // after round 3: the head starts
})

const ResultsStage = Schema.TaggedStruct("Results", {
  ranking: Schema.Array(PlayerId), // race finish order, else by score
  raceWinner: Schema.optional(PlayerId),
})

/** What a hit phone must clear; it clears itself at `clearBy` (server time) at the latest. */
export const Hit = Schema.Struct({ effect: PowerUp, from: PlayerId, clearBy: Schema.Number })
export type Hit = typeof Hit.Type

/** Enough to say what is coming during targeting, without the question itself. */
export const QuestionTeaser = Schema.Struct({
  kind: Schema.Literals(["mc", "tf", "number"]),
  category: Schema.String,
  index: Schema.Int,
  count: Schema.Int,
})
export type QuestionTeaser = typeof QuestionTeaser.Type

const TargetingStage = {
  teaser: QuestionTeaser,
  deadline: Schema.Number,
  deciding: Schema.Array(PlayerId), // connected players with a power-up left who haven't attacked or held yet
  targeted: Schema.Array(PlayerId), // one entry per hit so far this question; a target can take several
  track: Schema.optional(RaceTrack), // race questions only
}

/** After targeting, before the question: who hit whom with what, for everyone to see. */
const StrikeStage = Schema.TaggedStruct("Strike", {
  teaser: QuestionTeaser,
  deadline: Schema.Number,
  attacks: Schema.Array(Attack),
  track: Schema.optional(RaceTrack), // race questions only
})

/** The correct answer as revealed: an option index, or the number for closest number. */
const RevealedAnswer = {
  correctIndex: Schema.Int, // -1 for closest number
  answer: Schema.optional(Schema.Number), // closest number only
}

export const HostStage = Schema.Union([
  LobbyStage,
  Schema.TaggedStruct("Vote", VoteStage),
  RoundEndStage,
  Schema.TaggedStruct("Targeting", TargetingStage),
  StrikeStage,
  Schema.TaggedStruct("Answering", {
    question: PublicQuestion,
    deadline: Schema.Number,
    answered: Schema.Array(PlayerId),
    hits: Schema.Array(Schema.Struct({ target: PlayerId, effect: PowerUp })), // a target can appear more than once
    track: Schema.optional(RaceTrack), // race questions only
  }),
  Schema.TaggedStruct("Reveal", {
    question: PublicQuestion,
    step: RevealStep,
    deadline: Schema.Number,
    attacks: Schema.Array(Attack),
    distribution: Schema.Array(Schema.Int), // answers per option; empty for closest number
    ...RevealedAnswer,
    results: Schema.Array(AnswerResult),
  }),
  // The race's reveal: the correct answer, then the runners move.
  Schema.TaggedStruct("Run", {
    question: PublicQuestion,
    deadline: Schema.Number,
    correctIndex: Schema.Int,
    attacks: Schema.Array(Attack),
    results: Schema.Array(AnswerResult),
    track: RaceTrack,
    winner: Schema.optional(PlayerId), // set when someone crossed the line on this question
  }),
  ResultsStage,
])
export type HostStage = typeof HostStage.Type

export const PlayerStage = Schema.Union([
  LobbyStage,
  Schema.TaggedStruct("Vote", { ...VoteStage, canVeto: Schema.Boolean }),
  RoundEndStage,
  Schema.TaggedStruct("Targeting", TargetingStage),
  StrikeStage,
  Schema.TaggedStruct("Answering", {
    question: PublicQuestion,
    deadline: Schema.Number,
    answer: Schema.optional(AnswerValue),
    pick: Schema.optional(AnswerValue), // not locked in yet; only while there is no answer
    hits: Schema.Array(Hit), // every power-up aimed at this player this question
  }),
  Schema.TaggedStruct("Reveal", {
    question: PublicQuestion,
    step: RevealStep,
    deadline: Schema.Number,
    answer: Schema.optional(AnswerValue),
    // Only from the "correct" step on, so the phone can't spoil the TV.
    result: Schema.optional(
      Schema.Struct({
        correct: Schema.Boolean,
        rank: Schema.Int,
        points: Schema.Number,
        distance: Schema.optional(Schema.Number),
        ...RevealedAnswer,
      }),
    ),
  }),
  Schema.TaggedStruct("Run", {
    question: PublicQuestion,
    deadline: Schema.Number,
    correctIndex: Schema.Int,
    answer: Schema.optional(AnswerValue),
    correct: Schema.Boolean,
    moved: Schema.Number,
    position: Schema.Number,
    length: Schema.Number,
    winner: Schema.optional(PlayerId),
  }),
  ResultsStage,
])
export type PlayerStage = typeof PlayerStage.Type

// DO → phone or host
export const ServerMsg = Schema.Union([
  Schema.TaggedStruct("Welcome", { playerId: Schema.optional(PlayerId), token: Schema.String }),
  Schema.TaggedStruct("Pong", { clientTime: Schema.Number, serverTime: Schema.Number }),
  Schema.TaggedStruct("HostView", {
    roomCode: Schema.String,
    players: Schema.Array(PlayerSummary),
    stage: HostStage,
  }),
  Schema.TaggedStruct("PlayerView", {
    roomCode: Schema.String,
    me: Schema.optional(PlayerSummary), // absent until this phone has joined
    players: Schema.Array(PlayerSummary),
    powerUps: Schema.Array(PowerUp), // this round's unused power-ups
    stage: PlayerStage,
  }),
  Schema.TaggedStruct("Rejected", { reason: Schema.String }),
])
export type ServerMsg = typeof ServerMsg.Type

// Wire format: JSON text frames.
export const ClientMsgJson = Schema.fromJsonString(ClientMsg)
export const ServerMsgJson = Schema.fromJsonString(ServerMsg)

export const decodeClientMsg = Schema.decodeUnknownEffect(ClientMsgJson)
export const encodeClientMsg = Schema.encodeSync(ClientMsgJson)
export const decodeServerMsg = Schema.decodeUnknownEffect(ServerMsgJson)
export const encodeServerMsg = Schema.encodeSync(ServerMsgJson)

export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 10
export const MAX_NAME_LENGTH = 16
export const MAX_AVATAR_BYTES = 100_000
export const START_COUNTDOWN_MS = 3_000
export const QUESTIONS_PER_ROUND = 6
export const POWER_UPS = ["freeze", "gloop", "bomb"] as const
/** Power-ups each player gets per category round; the race gets one. */
export const POWER_UPS_PER_ROUND = 3
export const FREEZE_TAPS = 10
export const BOMB_TAPS = 3
export const CATEGORY_ROUNDS = 3
export const BALLOT_SIZE = 4
export const RACE_LENGTH = 15
export const RACE_HEAD_START = 4
export const RACE_MOVES = [3, 2, 1]
export const RACE_QUESTIONS = 10

// R2 key for a player's avatar (PNG drawing or JPEG selfie); served by the Worker at /api/avatars/<key>.
export const avatarKey = (roomCode: string, playerId: string) => `rooms/${roomCode}/${playerId}`

// Room codes: 4 letters, no I/O to avoid confusion with 1/0 on a TV.
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"
export const RoomCode = Schema.String.check(Schema.isPattern(/^[A-HJ-NP-Z]{4}$/))

export const randomRoomCode = (random: () => number = Math.random): string =>
  Array.from({ length: 4 }, () => ROOM_CODE_ALPHABET[Math.floor(random() * ROOM_CODE_ALPHABET.length)]).join("")
