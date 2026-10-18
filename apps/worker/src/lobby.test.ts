import { avatarKey, START_COUNTDOWN_MS, type PlayerId } from "@kif/protocol"
import { Effect, Exit } from "effect"
import { describe, expect, it } from "vitest"
import { nextDeadline, startGame } from "./game.js"
import { countdownDue, forceStart, join, pickSet, seat, setConnected, setReady, vipId } from "./lobby.js"
import { SAMPLE_SET } from "./sample-set.js"
import { newRoom, type RoomState } from "./state.js"

const id = (n: number) => `p${n}` as PlayerId
const run = <A, E>(e: Effect.Effect<A, E>) => Effect.runSync(e)
const rejected = <A, E>(e: Effect.Effect<A, E>) => Exit.isFailure(Effect.runSyncExit(e))

const withPlayers = (n: number, now = 0): RoomState => {
  let s = newRoom("ABCD", now)
  for (let i = 1; i <= n; i++) {
    s = run(seat(s, undefined, { id: id(i), token: `t${i}` })).state
    s = run(join(s, id(i), `Player ${i}`, avatarKey("ABCD", id(i)), now))
  }
  return n > 0 ? run(pickSet(s, id(1), SAMPLE_SET, now)) : s
}

const deadline = (s: RoomState) => (s.phase._tag === "Lobby" ? s.phase.countdownDeadline : "not lobby")

describe("seat", () => {
  it("reuses the seat for a known token", () => {
    const s = withPlayers(1)
    const again = run(seat(s, "t1", { id: id(9), token: "t9" }))
    expect(again.playerId).toBe(id(1))
    expect(again.token).toBe("t1")
  })

  it("issues a fresh seat for an unknown token", () => {
    const s = withPlayers(1)
    expect(run(seat(s, "bogus", { id: id(9), token: "t9" })).playerId).toBe(id(9))
  })

  it("refuses new phones once the game started, but lets old ones back in", () => {
    const s = startGame(run(forceStart(withPlayers(2), id(1), 0)), SAMPLE_SET, START_COUNTDOWN_MS, () => 0)
    expect(s.phase._tag).toBe("Vote")
    expect(rejected(seat(s, undefined, { id: id(9), token: "t9" }))).toBe(true)
    expect(run(seat(s, "t2", { id: id(9), token: "t9" })).playerId).toBe(id(2))
  })
})

describe("join", () => {
  it("validates names, duplicates, avatar key and room size", () => {
    const s = run(seat(withPlayers(1), undefined, { id: id(2), token: "t2" })).state
    const key = avatarKey("ABCD", id(2))
    expect(rejected(join(s, id(2), "   ", key, 0))).toBe(true)
    expect(rejected(join(s, id(2), "x".repeat(17), key, 0))).toBe(true)
    expect(rejected(join(s, id(2), "player 1", key, 0))).toBe(true)
    expect(rejected(join(s, id(2), "Bo", avatarKey("ABCD", id(1)), 0))).toBe(true)
    expect(rejected(join(s, id(1), "Again", avatarKey("ABCD", id(1)), 0))).toBe(true)
    expect(run(join(s, id(2), "  Bo   Jo ", key, 0)).players[1]?.name).toBe("Bo Jo")

    const full = withPlayers(10)
    const s11 = run(seat(full, undefined, { id: id(11), token: "t11" })).state
    expect(rejected(join(s11, id(11), "Eleven", avatarKey("ABCD", id(11)), 0))).toBe(true)
  })
})

describe("VIP", () => {
  it("is the first joiner and passes on when they disconnect", () => {
    const s = withPlayers(3)
    expect(vipId(s)).toBe(id(1))
    const dropped = setConnected(s, id(1), false, 0)
    expect(vipId(dropped)).toBe(id(2))
    expect(vipId(setConnected(dropped, id(1), true, 0))).toBe(id(1))
  })
})

describe("countdown", () => {
  it("starts when everyone is ready and cancels when someone un-readies", () => {
    let s = withPlayers(2)
    s = run(setReady(s, id(1), true, 100))
    expect(deadline(s)).toBeNull()
    s = run(setReady(s, id(2), true, 200))
    expect(deadline(s)).toBe(200 + START_COUNTDOWN_MS)
    expect(nextDeadline(s)).toBe(200 + START_COUNTDOWN_MS)
    s = run(setReady(s, id(2), false, 300))
    expect(deadline(s)).toBeNull()
  })

  it("needs at least 2 players", () => {
    expect(deadline(run(setReady(withPlayers(1), id(1), true, 0)))).toBeNull()
  })

  it("ignores disconnected players when checking readiness", () => {
    let s = withPlayers(3)
    s = run(setReady(s, id(1), true, 0))
    s = run(setReady(s, id(2), true, 0))
    expect(deadline(s)).toBeNull()
    expect(deadline(setConnected(s, id(3), false, 50))).toBe(50 + START_COUNTDOWN_MS)
  })

  it("is cancelled by a new joiner who is not ready yet", () => {
    let s = withPlayers(2)
    s = run(setReady(s, id(1), true, 0))
    s = run(setReady(s, id(2), true, 0))
    s = run(seat(s, undefined, { id: id(3), token: "t3" })).state
    s = run(join(s, id(3), "Late", avatarKey("ABCD", id(3)), 10))
    expect(deadline(s)).toBeNull()
  })

  it("is due only once the deadline has passed", () => {
    const s = run(setReady(run(setReady(withPlayers(2), id(1), true, 0)), id(2), true, 0))
    expect(countdownDue(s, START_COUNTDOWN_MS - 1)).toBe(false)
    expect(countdownDue(s, START_COUNTDOWN_MS)).toBe(true)
  })
})

describe("set picking", () => {
  it("is VIP-only, needs a playable set, and gates the countdown", () => {
    let s = newRoom("ABCD", 0)
    for (let i = 1; i <= 2; i++) {
      s = run(seat(s, undefined, { id: id(i), token: `t${i}` })).state
      s = run(join(s, id(i), `P${i}`, avatarKey("ABCD", id(i)), 0))
      s = run(setReady(s, id(i), true, 0))
    }
    expect(deadline(s)).toBeNull()
    expect(rejected(forceStart(s, id(1), 0))).toBe(true)
    expect(rejected(pickSet(s, id(2), SAMPLE_SET, 0))).toBe(true)
    expect(rejected(pickSet(s, id(1), { ...SAMPLE_SET, race: [] }, 0))).toBe(true)
    s = run(pickSet(s, id(1), SAMPLE_SET, 10))
    expect(s.pickedSet?.id).toBe("sample")
    expect(deadline(s)).toBe(10 + START_COUNTDOWN_MS)
  })
})

describe("force-start", () => {
  it("is VIP-only and needs 2 players", () => {
    expect(rejected(forceStart(withPlayers(1), id(1), 0))).toBe(true)
    expect(rejected(forceStart(withPlayers(2), id(2), 0))).toBe(true)
    expect(deadline(run(forceStart(withPlayers(2), id(1), 0)))).toBe(START_COUNTDOWN_MS)
  })

  it("survives someone un-readying but not dropping below 2 players", () => {
    let s = run(forceStart(withPlayers(3), id(1), 0))
    s = run(setReady(s, id(2), false, 10))
    expect(deadline(s)).toBe(START_COUNTDOWN_MS)
    s = setConnected(s, id(3), false, 20)
    expect(deadline(s)).toBe(START_COUNTDOWN_MS)
    s = setConnected(s, id(2), false, 30)
    expect(deadline(s)).toBeNull()
  })
})
