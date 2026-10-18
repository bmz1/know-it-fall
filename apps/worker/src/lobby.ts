import {
  avatarKey,
  isPlayable,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MIN_PLAYERS,
  START_COUNTDOWN_MS,
  type GameSet,
  type PlayerId,
} from "@kif/protocol"
import { Effect } from "effect"
import { connectedPlayers, reject, type Player, type Rejection, type RoomState } from "./state.js"

const MAX_SEATS = 64

/** VIP is the earliest joiner who is still connected, so it passes on if they leave. */
export const vipId = (state: RoomState): PlayerId | undefined => state.players.find((p) => p.connected)?.id

/**
 * Starts the countdown once every connected player is ready, and cancels it
 * when that stops being true. A forced countdown only cancels if too few
 * players are left.
 */
const syncCountdown = (state: RoomState, now: number): RoomState => {
  if (state.phase._tag !== "Lobby") return state
  const connected = connectedPlayers(state)
  // No countdown until the VIP has picked a set.
  const enough = connected.length >= MIN_PLAYERS && state.pickedSet !== null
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
  if (!state.pickedSet) return reject("Pick a question set first")
  if (connectedPlayers(state).length < MIN_PLAYERS) return reject(`Need at least ${MIN_PLAYERS} players`)
  if (state.phase.countdownDeadline !== null) return Effect.succeed(state)
  return Effect.succeed({
    ...state,
    phase: { _tag: "Lobby", countdownDeadline: now + START_COUNTDOWN_MS, forced: true },
  })
}

/** The VIP picks the question set; it must be playable. */
export const pickSet = (state: RoomState, id: PlayerId, set: GameSet, now: number): Effect.Effect<RoomState, Rejection> => {
  if (state.phase._tag !== "Lobby") return reject("The game has already started")
  if (vipId(state) !== id) return reject("Only the VIP can pick the set")
  if (!isPlayable(set)) return reject("That set isn't playable yet. Fix it in the editor first")
  return Effect.succeed(syncCountdown({ ...state, pickedSet: set }, now))
}

/** Players keep their slot when they drop; the game just treats them as absent. */
export const setConnected = (state: RoomState, id: PlayerId, connected: boolean, now: number): RoomState =>
  state.players.some((p) => p.id === id)
    ? syncCountdown(updatePlayer(state, id, (p) => ({ ...p, connected })), now)
    : state

/** True once the start countdown has run out and the game should begin. */
export const countdownDue = (state: RoomState, now: number) =>
  state.phase._tag === "Lobby" && state.phase.countdownDeadline !== null && now >= state.phase.countdownDeadline
