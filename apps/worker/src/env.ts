import type { Room } from "./room.js"

export interface Env {
  ROOM: DurableObjectNamespace<Room>
  DB: D1Database
  AVATARS: R2Bucket
}
