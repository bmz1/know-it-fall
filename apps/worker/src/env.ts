import type { Room } from "./room.js"

export interface Env {
  ROOM: DurableObjectNamespace<Room>
  DB: D1Database
  AVATARS: R2Bucket
  IMAGES: R2Bucket
  BETTER_AUTH_SECRET: string
}
