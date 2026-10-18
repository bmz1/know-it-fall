import type { AnswerResult, AnswerValue, GameSet, PlayerId, Question, RevealStep } from "@kif/protocol"
import { Data, Effect } from "effect"

export interface Player {
  id: PlayerId
  name: string
  avatarKey: string
  ready: boolean
  connected: boolean
}

export type CategoryRound = 1 | 2 | 3
export type Round = CategoryRound | "race"

export type Phase =
  | { _tag: "Lobby"; countdownDeadline: number | null; forced: boolean }
  | { _tag: "Veto"; round: CategoryRound; candidates: string[]; deadline: number }
  | { _tag: "Vote"; round: CategoryRound; options: string[]; deadline: number; winner: string | null }
  | { _tag: "Answering"; round: Round; q: number; deadline: number }
  | { _tag: "Reveal"; round: Round; q: number; step: RevealStep; deadline: number }
  | { _tag: "RoundEnd"; round: CategoryRound; deadline: number }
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
  /** Players who have spent their one veto this game. */
  vetoUsed: PlayerId[]
  /** This round's strikes, category id → who struck it; the first veto per category wins. */
  vetoes: Record<string, PlayerId>
  /** This round's votes, player → category id. */
  votes: Record<PlayerId, string>
  category: { id: string; name: string }
  /** The current round's questions, in play order. */
  questions: Question[]
  /** Answers to the current question. */
  answers: Record<PlayerId, Answer>
  /** Scored outcome of the current question, set when its reveal starts. */
  results: AnswerResult[]
  scores: Record<PlayerId, number>
}

/**
 * Bump whenever RoomState's shape changes: a room saved by an older deploy is
 * then treated as expired instead of crashing the new code.
 */
export const STATE_VERSION = 2

export interface RoomState {
  version: number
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
  version: STATE_VERSION,
  code,
  createdAt: now,
  phase: { _tag: "Lobby", countdownDeadline: null, forced: false },
  players: [],
  seats: {},
  game: null,
})

export const connectedPlayers = (state: RoomState) => state.players.filter((p) => p.connected)
