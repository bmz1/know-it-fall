import { MAX_AVATAR_BYTES, randomRoomCode, RoomCode } from "@kif/protocol"
import { Schema } from "effect"
import { Hono } from "hono"
import type { Env } from "./env.js"

export { Room } from "./room.js"

const isRoomCode = Schema.is(RoomCode)
// Drawings upload as PNG, selfies as JPEG; the bytes must say so, not just the header.
const IMAGE_SIGNATURES = [
  { type: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
]
const sniffImage = (body: Uint8Array) =>
  IMAGE_SIGNATURES.find(({ bytes }) => bytes.every((b, i) => body[i] === b))?.type

const app = new Hono<{ Bindings: Env; Variables: { code: string } }>().basePath("/api")

app.get("/health", (c) => c.json({ ok: true }))

// Pick a free code: a DO that already has an active room means try another.
app.post("/rooms", async (c) => {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomRoomCode()
    if (await c.env.ROOM.getByName(code).claim(code)) return c.json({ code }, 201)
  }
  return c.json({ error: "no free room code" }, 503)
})

app.use("/rooms/:code/*", async (c, next) => {
  const code = c.req.param("code").toUpperCase()
  if (!isRoomCode(code)) return c.json({ error: "bad room code" }, 400)
  c.set("code", code)
  await next()
})

app.get("/rooms/:code", async (c) => {
  const code = c.req.param("code").toUpperCase()
  if (!isRoomCode(code)) return c.json({ error: "bad room code" }, 400)
  return (await c.env.ROOM.getByName(code).isActive()) ? c.json({ code }) : c.json({ error: "room not found" }, 404)
})

// Forward the WebSocket upgrade to the room's DO; from here on they talk directly.
app.get("/rooms/:code/ws", async (c) => {
  if (c.req.header("Upgrade") !== "websocket") return c.text("expected websocket", 426)
  return c.env.ROOM.getByName(c.get("code")).fetch(c.req.raw)
})

// The phone uploads its drawn avatar before joining; its reconnect token says which player it is.
app.put("/rooms/:code/avatar", async (c) => {
  const token = c.req.header("Authorization")?.replace(/^Bearer /, "")
  if (!token) return c.json({ error: "missing token" }, 401)
  const declared = Number(c.req.header("Content-Length") ?? 0)
  if (declared > MAX_AVATAR_BYTES) return c.json({ error: "avatar too large" }, 413)

  const key = await c.env.ROOM.getByName(c.get("code")).avatarUploadKey(token)
  if (!key) return c.json({ error: "cannot upload an avatar now" }, 403)

  const body = new Uint8Array(await c.req.arrayBuffer())
  if (body.byteLength > MAX_AVATAR_BYTES) return c.json({ error: "avatar too large" }, 413)
  const contentType = sniffImage(body)
  if (!contentType) return c.json({ error: "avatar must be a PNG or JPEG" }, 415)

  await c.env.AVATARS.put(key, body, { httpMetadata: { contentType } })
  return c.json({ avatarKey: key })
})

app.get("/avatars/rooms/:code/:playerId{[0-9a-f-]+}", async (c) => {
  const code = c.req.param("code")
  if (!isRoomCode(code)) return c.notFound()
  const object = await c.env.AVATARS.get(`rooms/${code}/${c.req.param("playerId")}`)
  if (!object) return c.notFound()
  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "image/png",
      "Cache-Control": "public, max-age=3600",
      ETag: object.httpEtag,
    },
  })
})

export default app
