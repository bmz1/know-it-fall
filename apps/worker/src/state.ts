import type { AnswerResult, AnswerValue, Attack, GameSet, PlayerId, PowerUp, Question, RevealStep } from "@kif/protocol"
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
  | {
      _tag: "Vote"
      round: CategoryRound
      options: string[]
      deadline: number
      winner: string | null
      /** Set when a player's veto forced the winner instead of the majority. */
      forcedBy: PlayerId | null
    }
  | { _tag: "Targeting"; round: Round; q: number; deadline: number }
  /** Who hit whom, shown before the question opens; only when someone attacked. */
  | { _tag: "Strike"; round: Round; q: number; deadline: number }
  | { _tag: "Answering"; round: Round; q: number; openedAt: number; deadline: number }
  | { _tag: "Reveal"; round: Round; q: number; step: RevealStep; deadline: number }
  /** No deadline: waits until every player is ready, or the VIP skips the wait. */
  | { _tag: "RoundEnd"; round: CategoryRound; ready: PlayerId[] }
  /** The race's runner animation after each race question. */
  | { _tag: "Run"; q: number; deadline: number }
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
  /** Players who have spent their one veto (forcing a category) this game. */
  vetoUsed: PlayerId[]
  /** This round's votes, player → category id. */
  votes: Record<PlayerId, string>
  category: { id: string; name: string }
  /** The current round's questions, in play order. */
  questions: Question[]
  /** This round's unused power-ups per player; leftovers expire at the round's end. */
  powerUps: Record<PlayerId, PowerUp[]>
  /** Attacks on the current question; at most one per target and one per attacker. */
  attacks: Attack[]
  /** Every attack this round, for the round-end recap. */
  roundAttacks: Attack[]
  /** Scores when the round started, so the recap can show what each player won. */
  roundStartScores: Record<PlayerId, number>
  /** Holders who chose to keep their power-up during this question's targeting. */
  holding: PlayerId[]
  /** Answers to the current question. */
  answers: Record<PlayerId, Answer>
  /** Picks not locked in yet; each counts as an answer at the deadline unless its player locks one in. */
  picks: Record<PlayerId, Answer>
  /** Scored outcome of the current question, set when its reveal starts. */
  results: AnswerResult[]
  scores: Record<PlayerId, number>
  /** Set when the race finale is set up, after round 3. */
  race: RaceState | null
}

export interface RaceState {
  positions: Record<PlayerId, number>
  /** How far each runner moved on the last race question. */
  moved: Record<PlayerId, number>
  winner: PlayerId | null
}

/**
 * Bump whenever RoomState's shape changes: a room saved by an older deploy is
 * then treated as expired instead of crashing the new code.
 */
export const STATE_VERSION = 7

export interface RoomState {
  version: number
  code: string
  createdAt: number
  phase: Phase
  /** Joined players in join order; the order decides who is VIP. */
  players: Player[]
  /** Reconnect token → player id, for every phone that said Hello, joined or not. */
  seats: Record<string, PlayerId>
  /** The signed-in author who opened the room on the TV; the VIP picks from their sets. */
  hostUserId: string | null
  /** The set the VIP picked, held until the game starts and copies it into `game`. */
  pickedSet: GameSet | null
  /** Null until the game starts. */
  game: GameState | null
}

/** Sent back to the client as `Rejected`; the state is left unchanged. */
export class Rejection extends Data.TaggedError("Rejection")<{ reason: string }> {}

export const reject = (reason: string) => Effect.fail(new Rejection({ reason }))

export const newRoom = (code: string, now: number, hostUserId: string | null = null): RoomState => ({
  version: STATE_VERSION,
  code,
  hostUserId,
  pickedSet: null,
  createdAt: now,
  phase: { _tag: "Lobby", countdownDeadline: null, forced: false },
  players: [],
  seats: {},
  game: null,
})

export const connectedPlayers = (state: RoomState) => state.players.filter((p) => p.connected)
