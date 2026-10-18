import { Schema } from "effect"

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
  Schema.TaggedStruct("Veto", { categoryId: Schema.String }),
  Schema.TaggedStruct("Vote", { categoryId: Schema.String }),
  Schema.TaggedStruct("Target", { targetId: PlayerId, powerUp: PowerUp }),
  Schema.TaggedStruct("Answer", { questionId: Schema.String, value: AnswerValue }),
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
})

export const CategoryInfo = Schema.Struct({ id: Schema.String, name: Schema.String })
export type CategoryInfo = typeof CategoryInfo.Type

const RoundNumber = Schema.Literals([1, 2, 3])

const VetoStage = {
  round: RoundNumber,
  candidates: Schema.Array(CategoryInfo),
  vetoes: Schema.Array(Schema.Struct({ categoryId: Schema.String, playerId: PlayerId })),
  deadline: Schema.Number,
}

const VoteStage = {
  round: RoundNumber,
  options: Schema.Array(CategoryInfo),
  vetoes: Schema.Array(Schema.Struct({ categoryId: Schema.String, playerId: PlayerId })),
  votes: Schema.Array(Schema.Struct({ categoryId: Schema.String, playerId: PlayerId })),
  deadline: Schema.Number,
  winner: Schema.optional(Schema.String), // set once the vote is decided, shown briefly before the round
}

const RoundEndStage = Schema.TaggedStruct("RoundEnd", { round: RoundNumber, deadline: Schema.Number })

/** The correct answer as revealed: an option index, or the number for closest number. */
const RevealedAnswer = {
  correctIndex: Schema.Int, // -1 for closest number
  answer: Schema.optional(Schema.Number), // closest number only
}

export const HostStage = Schema.Union([
  LobbyStage,
  Schema.TaggedStruct("Veto", VetoStage),
  Schema.TaggedStruct("Vote", VoteStage),
  RoundEndStage,
  Schema.TaggedStruct("Answering", {
    question: PublicQuestion,
    deadline: Schema.Number,
    answered: Schema.Array(PlayerId),
  }),
  Schema.TaggedStruct("Reveal", {
    question: PublicQuestion,
    step: RevealStep,
    deadline: Schema.Number,
    distribution: Schema.Array(Schema.Int), // answers per option; empty for closest number
    ...RevealedAnswer,
    results: Schema.Array(AnswerResult),
  }),
  Schema.TaggedStruct("Results", {}),
])
export type HostStage = typeof HostStage.Type

export const PlayerStage = Schema.Union([
  LobbyStage,
  Schema.TaggedStruct("Veto", { ...VetoStage, canVeto: Schema.Boolean }),
  Schema.TaggedStruct("Vote", VoteStage),
  RoundEndStage,
  Schema.TaggedStruct("Answering", {
    question: PublicQuestion,
    deadline: Schema.Number,
    answer: Schema.optional(AnswerValue),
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
  Schema.TaggedStruct("Results", {}),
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
    stage: PlayerStage,
  }),
  Schema.TaggedStruct("Hit", { effect: PowerUp, from: PlayerId, clearBy: Schema.Number }),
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
export const CATEGORY_ROUNDS = 3
export const BALLOT_SIZE = 4

// R2 key for a player's avatar (PNG drawing or JPEG selfie); served by the Worker at /api/avatars/<key>.
export const avatarKey = (roomCode: string, playerId: string) => `rooms/${roomCode}/${playerId}`

// Room codes: 4 letters, no I/O to avoid confusion with 1/0 on a TV.
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"
export const RoomCode = Schema.String.check(Schema.isPattern(/^[A-HJ-NP-Z]{4}$/))

export const randomRoomCode = (random: () => number = Math.random): string =>
  Array.from({ length: 4 }, () => ROOM_CODE_ALPHABET[Math.floor(random() * ROOM_CODE_ALPHABET.length)]).join("")
