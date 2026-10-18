import {
  avatarKey,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MIN_PLAYERS,
  START_COUNTDOWN_MS,
  type PlayerId,
  type PlayerSummary,
  type ServerMsg,
} from "@kif/protocol"
import { Data, Effect } from "effect"

export interface Player {
  id: PlayerId
  name: string
  avatarKey: string
  ready: boolean
  connected: boolean
}

export type Phase =
  | { _tag: "Lobby"; countdownDeadline: number | null; forced: boolean }
  | { _tag: "Intro" } // placeholder until the question loop (milestone 3)

export interface RoomState {
  code: string
  createdAt: number
  phase: Phase
  /** Joined players in join order; the order decides who is VIP. */
  players: Player[]
  /** Reconnect token → player id, for every phone that said Hello, joined or not. */
  seats: Record<string, PlayerId>
}

/** Sent back to the client as `Rejected`; the state is left unchanged. */
export class Rejection extends Data.TaggedError("Rejection")<{ reason: string }> {}

const reject = (reason: string) => Effect.fail(new Rejection({ reason }))

const MAX_SEATS = 64

export const newRoom = (code: string, now: number): RoomState => ({
  code,
  createdAt: now,
  phase: { _tag: "Lobby", countdownDeadline: null, forced: false },
  players: [],
  seats: {},
})

/** VIP is the earliest joiner who is still connected, so it passes on if they leave. */
export const vipId = (state: RoomState): PlayerId | undefined => state.players.find((p) => p.connected)?.id

const connectedPlayers = (state: RoomState) => state.players.filter((p) => p.connected)

/**
 * Starts the countdown once every connected player is ready, and cancels it
 * when that stops being true. A forced countdown only cancels if too few
 * players are left.
 */
const syncCountdown = (state: RoomState, now: number): RoomState => {
  if (state.phase._tag !== "Lobby") return state
  const connected = connectedPlayers(state)
  const enough = connected.length >= MIN_PLAYERS
  const allReady = enough && connected.every((p) => p.ready)
  const { countdownDeadline, forced } = state.phase
  if (countdownDeadline === null && allReady) {
    return { ...state, phase: { _tag: "Lobby", countdownDeadline: now + START_COUNTDOWN_MS, forced: false } }
  }
  if (countdownDeadline !== null && !(forced ? enough : allReady)) {
    return { ...state, phase: { _tag: "Lobby", countdownDeadline: null, forced: false } }
  }
  return state
}

const updatePlayer = (state: RoomState, id: PlayerId, f: (p: Player) => Player): RoomState => ({
  ...state,
  players: state.players.map((p) => (p.id === id ? f(p) : p)),
})

/** A phone said Hello: reuse its seat if the token is known, otherwise issue one. */
export const seat = (
  state: RoomState,
  token: string | undefined,
  fresh: { id: PlayerId; token: string },
): Effect.Effect<{ state: RoomState; playerId: PlayerId; token: string }, Rejection> => {
  if (token !== undefined) {
    const playerId = state.seats[token]
    if (playerId !== undefined) return Effect.succeed({ state, playerId, token })
  }
  if (state.phase._tag !== "Lobby") return reject("The game has already started")
  if (Object.keys(state.seats).length >= MAX_SEATS) return reject("Too many phones in this room")
  return Effect.succeed({
    state: { ...state, seats: { ...state.seats, [fresh.token]: fresh.id } },
    playerId: fresh.id,
    token: fresh.token,
  })
}

export const join = (
  state: RoomState,
  id: PlayerId,
  rawName: string,
  key: string,
  now: number,
): Effect.Effect<RoomState, Rejection> => {
  const name = rawName.trim().replace(/\s+/g, " ")
  if (state.phase._tag !== "Lobby") return reject("The game has already started")
  if (state.players.some((p) => p.id === id)) return reject("You have already joined")
  if (state.players.length >= MAX_PLAYERS) return reject(`The room is full (${MAX_PLAYERS} players)`)
  if (name.length === 0 || name.length > MAX_NAME_LENGTH) return reject(`Pick a name of 1–${MAX_NAME_LENGTH} characters`)
  if (state.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) return reject("That name is taken")
  if (key !== avatarKey(state.code, id)) return reject("Draw your avatar first")
  const player: Player = { id, name, avatarKey: key, ready: false, connected: true }
  return Effect.succeed(syncCountdown({ ...state, players: [...state.players, player] }, now))
}

export const setReady = (
  state: RoomState,
  id: PlayerId,
  ready: boolean,
  now: number,
): Effect.Effect<RoomState, Rejection> => {
  if (state.phase._tag !== "Lobby") return reject("The game has already started")
  if (!state.players.some((p) => p.id === id)) return reject("Join first")
  return Effect.succeed(syncCountdown(updatePlayer(state, id, (p) => ({ ...p, ready })), now))
}

export const forceStart = (state: RoomState, id: PlayerId, now: number): Effect.Effect<RoomState, Rejection> => {
  if (state.phase._tag !== "Lobby") return reject("The game has already started")
  if (vipId(state) !== id) return reject("Only the VIP can force-start")
  if (connectedPlayers(state).length < MIN_PLAYERS) return reject(`Need at least ${MIN_PLAYERS} players`)
  if (state.phase.countdownDeadline !== null) return Effect.succeed(state)
  return Effect.succeed({
    ...state,
    phase: { _tag: "Lobby", countdownDeadline: now + START_COUNTDOWN_MS, forced: true },
  })
}

/** Players keep their slot when they drop; the game just treats them as absent. */
export const setConnected = (state: RoomState, id: PlayerId, connected: boolean, now: number): RoomState =>
  state.players.some((p) => p.id === id)
    ? syncCountdown(updatePlayer(state, id, (p) => ({ ...p, connected })), now)
    : state

/** Alarm handler: advance whatever timed phase has run out. */
export const tick = (state: RoomState, now: number): RoomState => {
  const { phase } = state
  if (phase._tag === "Lobby" && phase.countdownDeadline !== null && now >= phase.countdownDeadline) {
    return { ...state, phase: { _tag: "Intro" } }
  }
  return state
}

/** The next time the alarm must fire, if any. */
export const nextDeadline = (state: RoomState): number | null =>
  state.phase._tag === "Lobby" ? state.phase.countdownDeadline : null

const summary = (state: RoomState, p: Player): PlayerSummary => ({
  id: p.id,
  name: p.name,
  avatarKey: p.avatarKey,
  connected: p.connected,
  ready: p.ready,
  vip: vipId(state) === p.id,
})

const countdown = (state: RoomState) =>
  state.phase._tag === "Lobby" && state.phase.countdownDeadline !== null
    ? { countdownDeadline: state.phase.countdownDeadline }
    : {}

export const hostView = (state: RoomState): ServerMsg => ({
  _tag: "HostView",
  roomCode: state.code,
  phase: state.phase._tag,
  players: state.players.map((p) => summary(state, p)),
  ...countdown(state),
})

export const playerView = (state: RoomState, id: PlayerId): ServerMsg => {
  const me = state.players.find((p) => p.id === id)
  return {
    _tag: "PlayerView",
    roomCode: state.code,
    phase: state.phase._tag,
    players: state.players.map((p) => summary(state, p)),
    ...(me ? { me: summary(state, me) } : {}),
    ...countdown(state),
  }
}
