import { DurableObject } from "cloudflare:workers"
import {
  avatarKey,
  decodeClientMsg,
  encodeServerMsg,
  type ClientMsg,
  type PlayerId,
  type Role,
  type ServerMsg,
} from "@kif/protocol"
import { Effect } from "effect"
import type { Env } from "./env.js"
import {
  nextDeadline,
  setPresence,
  skipWait,
  startGame,
  submitAnswer,
  submitHold,
  submitNextRound,
  submitPick,
  submitTarget,
  submitVeto,
  submitVote,
  tick,
} from "./game.js"
import { countdownDue, forceStart, join, pickSet, seat, setReady, vipId } from "./lobby.js"
import { SAMPLE_SET } from "./sample-set.js"
import { loadSet } from "./sets.js"
import { newRoom, STATE_VERSION, type RoomState } from "./state.js"
import { hostView, playerView } from "./views.js"

// Stored on each socket with serializeAttachment so it survives hibernation.
interface Attachment {
  role: Role | null
  playerId: PlayerId | null
}

const STATE_KEY = "state"
/** A room code is free again once its room is this old; games last 20 minutes. */
const ROOM_TTL_MS = 12 * 60 * 60 * 1000

const attachment = (ws: WebSocket): Attachment => ws.deserializeAttachment() as Attachment
const send = (ws: WebSocket, msg: ServerMsg): void => ws.send(encodeServerMsg(msg))

/**
 * One DO per room. The DO can be evicted between messages, so there are no
 * long-lived fibers or in-memory refs: each message or alarm runs as one short
 * Effect program (load state → decide → save state → broadcast → set alarm).
 */
export class Room extends DurableObject<Env> {
  private load = Effect.promise(async () => {
    const state = await this.ctx.storage.get<RoomState>(STATE_KEY)
    if (!state || state.version !== STATE_VERSION) return undefined
    return Date.now() - state.createdAt < ROOM_TTL_MS ? state : undefined
  })

  /** Persist first, then tell everyone, then line up the next phase change. */
  private commit = (state: RoomState) =>
    Effect.promise(async () => {
      await this.ctx.storage.put(STATE_KEY, state)
      const deadline = nextDeadline(state)
      if (deadline === null) await this.ctx.storage.deleteAlarm()
      else await this.ctx.storage.setAlarm(deadline)
      this.broadcast(state)
    })

  private broadcast(state: RoomState) {
    for (const ws of this.ctx.getWebSockets()) {
      // A socket that is closing is still listed, and sending to it throws.
      if (ws.readyState !== WebSocket.OPEN) continue
      const { role, playerId } = attachment(ws)
      if (role === "host") send(ws, hostView(state))
      else if (role === "player" && playerId) send(ws, playerView(state, playerId))
    }
  }

  async claim(code: string, hostUserId: string): Promise<boolean> {
    if (await Effect.runPromise(this.load)) return false
    for (const ws of this.ctx.getWebSockets()) ws.close(4000, "room expired")
    await this.ctx.storage.deleteAll()
    await this.ctx.storage.put<RoomState>(STATE_KEY, newRoom(code, Date.now(), hostUserId))
    return true
  }

  /** The host's user id, if this token belongs to the room's VIP while it is still in the lobby. */
  async vipHostFor(token: string): Promise<string | null> {
    const state = await Effect.runPromise(this.load)
    const playerId = state?.seats[token]
    if (!state || !playerId || state.phase._tag !== "Lobby" || vipId(state) !== playerId) return null
    return state.hostUserId
  }

  async isActive(): Promise<boolean> {
    return (await Effect.runPromise(this.load)) !== undefined
  }

  /** R2 key a phone may upload its avatar to, or null if its token can't (yet or anymore). */
  async avatarUploadKey(token: string): Promise<string | null> {
    const state = await Effect.runPromise(this.load)
    const playerId = state?.seats[token]
    if (!state || !playerId || state.phase._tag !== "Lobby") return null
    if (state.players.some((p) => p.id === playerId)) return null
    return avatarKey(state.code, playerId)
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 })
    if (!(await this.isActive())) return new Response("room not found", { status: 404 })
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ role: null, playerId: null } satisfies Attachment)
    return new Response(null, { status: 101, webSocket: client })
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const program = decodeClientMsg(typeof raw === "string" ? raw : new TextDecoder().decode(raw)).pipe(
      Effect.catch(() => Effect.fail({ reason: "malformed message" })),
      Effect.flatMap((msg) => this.handle(ws, msg)),
      Effect.catch(({ reason }) => Effect.sync(() => send(ws, { _tag: "Rejected", reason }))),
    )
    await Effect.runPromise(program)
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    // The client's code may be reserved (1005/1006) and can't be echoed; the
    // runtime may also have completed the close handshake already.
    try {
      ws.close(1000, "bye")
    } catch {}
    await this.disconnected(ws)
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.disconnected(ws)
  }

  override async alarm(): Promise<void> {
    const self = this
    await Effect.runPromise(
      Effect.gen(function* () {
        const state = yield* self.load
        if (!state) return
        const now = Date.now()
        if (countdownDue(state, now) && state.pickedSet) {
          // The game keeps its own copy of the set from here on.
          yield* self.commit({ ...startGame(state, state.pickedSet, now, Math.random), pickedSet: null })
        } else yield* self.commit(tick(state, now, Math.random))
      }),
    )
  }

  private async disconnected(ws: WebSocket) {
    const { playerId } = attachment(ws)
    if (!playerId) return
    // Another tab or a fresh reconnect may still hold this player's slot.
    const stillThere = this.ctx
      .getWebSockets()
      .some((other) => other !== ws && other.readyState === WebSocket.OPEN && attachment(other).playerId === playerId)
    if (stillThere) return
    const self = this
    await Effect.runPromise(
      Effect.gen(function* () {
        const state = yield* self.load
        if (state) yield* self.commit(setPresence(state, playerId, false, Date.now(), Math.random))
      }),
    )
  }

  private handle(ws: WebSocket, msg: ClientMsg): Effect.Effect<void, { reason: string }> {
    const self = this
    return Effect.gen(function* () {
      if (msg._tag === "Ping") return send(ws, { _tag: "Pong", clientTime: msg.clientTime, serverTime: Date.now() })

      const state = yield* self.load
      if (!state) return yield* Effect.fail({ reason: "This room has closed" })
      const now = Date.now()
      const { playerId } = attachment(ws)
      const asPlayer = playerId ? Effect.succeed(playerId) : Effect.fail({ reason: "Say Hello first" })

      switch (msg._tag) {
        case "Hello": {
          if (msg.role === "host") {
            ws.serializeAttachment({ role: "host", playerId: null } satisfies Attachment)
            send(ws, { _tag: "Welcome", token: crypto.randomUUID() })
            return send(ws, hostView(state))
          }
          const fresh = { id: crypto.randomUUID() as PlayerId, token: crypto.randomUUID() }
          const seated = yield* seat(state, msg.token, fresh)
          // One socket per player: a reconnect replaces a stale tab.
          for (const other of self.ctx.getWebSockets()) {
            if (other !== ws && attachment(other).playerId === seated.playerId) other.close(4001, "replaced")
          }
          ws.serializeAttachment({ role: "player", playerId: seated.playerId } satisfies Attachment)
          send(ws, { _tag: "Welcome", playerId: seated.playerId, token: seated.token })
          return yield* self.commit(setPresence(seated.state, seated.playerId, true, now, Math.random))
        }
        case "Join":
          return yield* self.commit(yield* join(state, yield* asPlayer, msg.name, msg.avatarKey, now))
        case "Ready":
          return yield* self.commit(yield* setReady(state, yield* asPlayer, msg.ready, now))
        case "ForceStart":
          return yield* self.commit(yield* forceStart(state, yield* asPlayer, now))
        case "Pick":
          return yield* self.commit(yield* submitPick(state, yield* asPlayer, msg.questionId, msg.value, now))
        case "Answer":
          return yield* self.commit(
            yield* submitAnswer(state, yield* asPlayer, msg.questionId, msg.value, now, Math.random),
          )
        case "PickSet": {
          const id = yield* asPlayer
          const hostUserId = state.hostUserId
          const set =
            msg.setId === SAMPLE_SET.id
              ? SAMPLE_SET
              : hostUserId
                ? yield* Effect.promise(() => loadSet(self.env.DB, hostUserId, msg.setId))
                : null
          if (!set) return yield* Effect.fail({ reason: "That set doesn't exist" })
          return yield* self.commit(yield* pickSet(state, id, set, now))
        }
        case "Target":
          return yield* self.commit(
            yield* submitTarget(state, yield* asPlayer, msg.targetId, msg.powerUp, now, Math.random),
          )
        case "Hold":
          return yield* self.commit(yield* submitHold(state, yield* asPlayer, now, Math.random))
        case "NextRound":
          return yield* self.commit(yield* submitNextRound(state, yield* asPlayer, now, Math.random))
        case "SkipWait":
          return yield* self.commit(yield* skipWait(state, yield* asPlayer, now, Math.random))
        case "Veto":
          return yield* self.commit(yield* submitVeto(state, yield* asPlayer, msg.categoryId, now))
        case "Vote":
          return yield* self.commit(yield* submitVote(state, yield* asPlayer, msg.categoryId, now, Math.random))
        default:
          return yield* Effect.fail({ reason: "Unknown message" })
      }
    })
  }
}
