import {
  fromDocument,
  isPlayable,
  isSetImageKey,
  MAX_AVATAR_BYTES,
  MAX_QUESTION_IMAGE_BYTES,
  questionImageKey,
  parseSetDocument,
  randomRoomCode,
  RoomCode,
  setDocumentJsonSchema,
  setProblems,
  toDocument,
  type GameSet,
} from "@kif/protocol"
import { Schema } from "effect"
import { Hono } from "hono"
import { createMiddleware } from "hono/factory"
import { createAuth, userIdOf } from "./auth.js"
import type { Env } from "./env.js"
import { SAMPLE_SET } from "./sample-set.js"
import { deleteImages, pruneImages } from "./images.js"
import { createSet, decodeSet, deleteSet, insertSet, listSets, loadSet, ownsSet, saveSet } from "./sets.js"

export { Room } from "./room.js"

const isRoomCode = Schema.is(RoomCode)
// Drawings and question images upload as PNG or JPEG, selfies as JPEG; the bytes must say so, not just the header.
const IMAGE_SIGNATURES = [
  { type: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
]
const sniffImage = (body: Uint8Array) =>
  IMAGE_SIGNATURES.find(({ bytes }) => bytes.every((b, i) => body[i] === b))?.type

type AppEnv = { Bindings: Env; Variables: { code: string; userId: string } }
const app = new Hono<AppEnv>().basePath("/api")

app.get("/health", (c) => c.json({ ok: true }))

// The set document format, e.g. to hand an AI as its output schema. Public: it holds no data.
const SET_DOCUMENT_SCHEMA = setDocumentJsonSchema()
app.get("/schema/set.json", (c) => c.json(SET_DOCUMENT_SCHEMA, 200, { "Cache-Control": "public, max-age=300" }))

// Better Auth: sign up, sign in, sessions.
app.on(["GET", "POST"], "/auth/*", (c) => createAuth(c.env, c.req.raw).handler(c.req.raw))

/** Routes for set authors (and hosts): a session is required. */
const signedIn = createMiddleware<AppEnv>(async (c, next) => {
  const userId = await userIdOf(c.env, c.req.raw)
  if (!userId) return c.json({ error: "sign in first" }, 401)
  c.set("userId", userId)
  await next()
})

// The TV opens a room as its signed-in host. Pick a free code: a DO that
// already has an active room means try another.
app.post("/rooms", signedIn, async (c) => {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomRoomCode()
    if (await c.env.ROOM.getByName(code).claim(code, c.get("userId"))) return c.json({ code }, 201)
  }
  return c.json({ error: "no free room code" }, 503)
})

app.use("/sets", signedIn)
app.use("/sets/*", signedIn)

app.get("/sets", async (c) => c.json(await listSets(c.env.DB, c.get("userId"))))

app.post("/sets", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { title?: unknown }
  const title = typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 80) : "Untitled set"
  return c.json({ id: await createSet(c.env.DB, c.get("userId"), title) }, 201)
})

/** Plenty for the size caps in the set rules. */
const MAX_DOCUMENT_BYTES = 512_000

/**
 * Creates a set from a set document (see /api/schema/set.json). A malformed
 * document is a 422 listing every issue by JSON Pointer; a well-formed one is
 * saved even while not yet playable, like an editor save, unless
 * ?requirePlayable=true. ?dryRun=true checks without saving, and MC options
 * are shuffled unless ?shuffle=false.
 */
app.post("/sets/import", async (c) => {
  if (Number(c.req.header("Content-Length") ?? 0) > MAX_DOCUMENT_BYTES) return c.json({ error: "document too large" }, 413)
  const body = await c.req.text()
  if (body.length > MAX_DOCUMENT_BYTES) return c.json({ error: "document too large" }, 413)
  let input: unknown
  try {
    input = JSON.parse(body)
  } catch {
    return c.json({ error: "that isn't JSON", issues: [{ path: "", message: "not valid JSON" }] }, 422)
  }
  const parsed = parseSetDocument(input)
  if (!parsed.ok) return c.json({ error: "that isn't a valid set document", issues: parsed.issues }, 422)

  const set = fromDocument(parsed.document, crypto.randomUUID(), c.req.query("shuffle") === "false" ? undefined : Math.random)
  const problems = setProblems(set)
  const playable = isPlayable(set)
  if (c.req.query("requirePlayable") === "true" && !playable)
    return c.json({ error: "that set isn't playable yet", playable, problems }, 422)
  if (c.req.query("dryRun") === "true") return c.json({ playable, problems })
  await insertSet(c.env.DB, c.get("userId"), set)
  return c.json({ id: set.id, playable, problems }, 201)
})

app.get("/sets/:id/document", async (c) => {
  const set = await loadSet(c.env.DB, c.get("userId"), c.req.param("id"))
  return set ? c.json(toDocument(set)) : c.json({ error: "set not found" }, 404)
})

app.get("/sets/:id", async (c) => {
  const set = await loadSet(c.env.DB, c.get("userId"), c.req.param("id"))
  return set ? c.json(set) : c.json({ error: "set not found" }, 404)
})

// Saves the whole set; answers with what still keeps it from being playable.
app.put("/sets/:id", async (c) => {
  let set: GameSet
  try {
    set = decodeSet(await c.req.json())
  } catch {
    return c.json({ error: "that isn't a valid set" }, 400)
  }
  if (set.id !== c.req.param("id")) return c.json({ error: "set id mismatch" }, 400)
  const images = [...set.categories.flatMap((cat) => cat.questions), ...set.race].flatMap((q) => q.image ?? [])
  if (!images.every((key) => isSetImageKey(set.id, key))) return c.json({ error: "unknown image" }, 400)
  const problems = await saveSet(c.env.DB, c.get("userId"), set)
  if (!problems) return c.json({ error: "set not found" }, 404)
  c.executionCtx.waitUntil(pruneImages(c.env.IMAGES, set))
  return c.json({ problems })
})

app.delete("/sets/:id", async (c) => {
  if (!(await deleteSet(c.env.DB, c.get("userId"), c.req.param("id")))) return c.json({ error: "set not found" }, 404)
  c.executionCtx.waitUntil(deleteImages(c.env.IMAGES, c.req.param("id")))
  return c.body(null, 204)
})

// The editor uploads a question image (already shrunk) and puts the returned key on the question.
app.post("/sets/:id/images", async (c) => {
  const setId = c.req.param("id")
  if (Number(c.req.header("Content-Length") ?? 0) > MAX_QUESTION_IMAGE_BYTES)
    return c.json({ error: "image too large" }, 413)
  if (!(await ownsSet(c.env.DB, c.get("userId"), setId))) return c.json({ error: "set not found" }, 404)

  const body = new Uint8Array(await c.req.arrayBuffer())
  if (body.byteLength > MAX_QUESTION_IMAGE_BYTES) return c.json({ error: "image too large" }, 413)
  const contentType = sniffImage(body)
  if (!contentType) return c.json({ error: "image must be a PNG or JPEG" }, 415)

  const key = questionImageKey(setId, crypto.randomUUID())
  await c.env.IMAGES.put(key, body, { httpMetadata: { contentType } })
  return c.json({ image: key }, 201)
})

// Question images are public: anonymous phones show them, and keys are unguessable and never change.
app.get("/images/sets/:setId/:imageId{[0-9a-f-]{36}}", async (c) => {
  const object = await c.env.IMAGES.get(questionImageKey(c.req.param("setId"), c.req.param("imageId")))
  if (!object) return c.notFound()
  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable",
      ETag: object.httpEtag,
    },
  })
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

// The VIP's set picker: the host's sets plus the built-in sample, by the VIP's reconnect token.
app.get("/rooms/:code/sets", async (c) => {
  const token = c.req.header("Authorization")?.replace(/^Bearer /, "")
  const hostUserId = token ? await c.env.ROOM.getByName(c.get("code")).vipHostFor(token) : null
  if (!hostUserId) return c.json({ error: "only the VIP can pick a set" }, 403)
  const sample = { id: SAMPLE_SET.id, title: SAMPLE_SET.title, playable: true, sample: true }
  const own = (await listSets(c.env.DB, hostUserId)).map((s) => ({ id: s.id, title: s.title, playable: s.playable }))
  return c.json([...own, sample])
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
