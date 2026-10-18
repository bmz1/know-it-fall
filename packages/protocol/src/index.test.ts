import { Effect, Exit } from "effect"
import { describe, expect, it } from "vitest"
import { decodeClientMsg, encodeServerMsg, decodeServerMsg, randomRoomCode, ROOM_CODE_ALPHABET } from "./index.js"

describe("protocol", () => {
  it("decodes a client Ping from JSON", async () => {
    const msg = await Effect.runPromise(decodeClientMsg(JSON.stringify({ _tag: "Ping", clientTime: 42 })))
    expect(msg).toEqual({ _tag: "Ping", clientTime: 42 })
  })

  it("rejects unknown tags and malformed JSON", async () => {
    for (const raw of ['{"_tag":"Nope"}', "not json", '{"_tag":"Ping","clientTime":"x"}']) {
      const exit = await Effect.runPromiseExit(decodeClientMsg(raw))
      expect(Exit.isFailure(exit)).toBe(true)
    }
  })

  it("round-trips a server message", async () => {
    const text = encodeServerMsg({ _tag: "Pong", clientTime: 1, serverTime: 2 })
    expect(await Effect.runPromise(decodeServerMsg(text))).toEqual({ _tag: "Pong", clientTime: 1, serverTime: 2 })
  })

  it("generates 4-letter codes from the alphabet", () => {
    for (let i = 0; i < 100; i++) {
      const code = randomRoomCode()
      expect(code).toHaveLength(4)
      for (const c of code) expect(ROOM_CODE_ALPHABET).toContain(c)
    }
  })
})
