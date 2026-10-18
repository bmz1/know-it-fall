import type { AnswerResult, AnswerValue, GameSet, PlayerId, Question, RevealStep } from "@kif/protocol"
import { Data, Effect } from "effect"

export interface Player {
  id: PlayerId
  name: string
  avatarKey: string
  ready: boolean
  connected: boolean
}

export type Round = 1 | 2 | 3 | "race"

export type Phase =
  | { _tag: "Lobby"; countdownDeadline: number | null; forced: boolean }
  | { _tag: "Answering"; round: Round; q: number; deadline: number }
  | { _tag: "Reveal"; round: Round; q: number; step: RevealStep; deadline: number }
  | { _tag: "Results" }

export interface Answer {
  value: AnswerValue
  /** When the DO received it; decides answer order. */
  at: number
}

export interface GameState {
  /** The DO's own copy of the set, loaded once at game start. */
  set: GameSet
  playedCategories: string[]
  category: { id: string; name: string }
  /** The current round's questions, in play order. */
  questions: Question[]
  /** Answers to the current question. */
  answers: Record<PlayerId, Answer>
  /** Scored outcome of the current question, set when its reveal starts. */
  results: AnswerResult[]
  scores: Record<PlayerId, number>
}

export interface RoomState {
  code: string
  createdAt: number
  phase: Phase
  /** Joined players in join order; the order decides who is VIP. */
  players: Player[]
  /** Reconnect token → player id, for every phone that said Hello, joined or not. */
  seats: Record<string, PlayerId>
  /** Null until the game starts. */
  game: GameState | null
}

/** Sent back to the client as `Rejected`; the state is left unchanged. */
export class Rejection extends Data.TaggedError("Rejection")<{ reason: string }> {}

export const reject = (reason: string) => Effect.fail(new Rejection({ reason }))

export const newRoom = (code: string, now: number): RoomState => ({
  code,
  createdAt: now,
  phase: { _tag: "Lobby", countdownDeadline: null, forced: false },
  players: [],
  seats: {},
  game: null,
})

export const connectedPlayers = (state: RoomState) => state.players.filter((p) => p.connected)
