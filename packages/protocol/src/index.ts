import { Schema } from "effect"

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

// Views grow with each milestone; for now they only describe the lobby.
// "Intro" is a placeholder for where the game goes after the countdown until
// the question loop lands (milestone 3).
export const PhaseTag = Schema.Literals([
  "Lobby",
  "Intro",
  "Veto",
  "Vote",
  "Targeting",
  "Answering",
  "Reveal",
  "RoundEnd",
  "Run",
  "Results",
])
export type PhaseTag = typeof PhaseTag.Type

export const PlayerSummary = Schema.Struct({
  id: PlayerId,
  name: Schema.String,
  avatarKey: Schema.String,
  connected: Schema.Boolean,
  ready: Schema.Boolean,
  vip: Schema.Boolean,
})
export type PlayerSummary = typeof PlayerSummary.Type

// DO → phone or host
export const ServerMsg = Schema.Union([
  Schema.TaggedStruct("Welcome", { playerId: Schema.optional(PlayerId), token: Schema.String }),
  Schema.TaggedStruct("Pong", { clientTime: Schema.Number, serverTime: Schema.Number }),
  Schema.TaggedStruct("HostView", {
    roomCode: Schema.String,
    phase: PhaseTag,
    players: Schema.Array(PlayerSummary),
    countdownDeadline: Schema.optional(Schema.Number), // server time; set while the start countdown runs
  }),
  Schema.TaggedStruct("PlayerView", {
    roomCode: Schema.String,
    phase: PhaseTag,
    me: Schema.optional(PlayerSummary), // absent until this phone has joined
    players: Schema.Array(PlayerSummary),
    countdownDeadline: Schema.optional(Schema.Number),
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

// R2 key for a player's avatar (PNG drawing or JPEG selfie); served by the Worker at /api/avatars/<key>.
export const avatarKey = (roomCode: string, playerId: string) => `rooms/${roomCode}/${playerId}`

// Room codes: 4 letters, no I/O to avoid confusion with 1/0 on a TV.
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"
export const RoomCode = Schema.String.check(Schema.isPattern(/^[A-HJ-NP-Z]{4}$/))

export const randomRoomCode = (random: () => number = Math.random): string =>
  Array.from({ length: 4 }, () => ROOM_CODE_ALPHABET[Math.floor(random() * ROOM_CODE_ALPHABET.length)]).join("")
