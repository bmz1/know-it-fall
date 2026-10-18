import { decodeServerMsg, encodeClientMsg, type ClientMsg, type PlayerId, type Role, type ServerMsg } from "@kif/protocol"
import { Effect } from "effect"
import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

export type Status = "connecting" | "open" | "closed"
export type HostView = Extract<ServerMsg, { _tag: "HostView" }>
export type PlayerView = Extract<ServerMsg, { _tag: "PlayerView" }>
type ViewFor<R extends Role> = R extends "host" ? HostView : PlayerView

const tokenKey = (code: string) => `kif:token:${code}`
const readToken = (code: string) => {
  try {
    return localStorage.getItem(tokenKey(code)) ?? undefined
  } catch {
    return undefined
  }
}
const saveToken = (code: string, token: string) => {
  try {
    localStorage.setItem(tokenKey(code), token)
  } catch {}
}

/** Close codes after which reconnecting is pointless. */
const FINAL_CLOSE_CODES = new Set([4000, 4001])

/**
 * Connects to a room's DO, keeps reconnecting with backoff, and keeps the
 * latest view. Players reclaim their slot with the token from localStorage.
 */
export const useRoom = <R extends Role>(code: string, role: R) => {
  const [status, setStatus] = useState<Status>("connecting")
  const [view, setView] = useState<ViewFor<R> | null>(null)
  const [me, setMe] = useState<{ playerId: PlayerId | undefined; token: string } | null>(null)
  const [offset, setOffset] = useState(0)
  const ws = useRef<WebSocket | null>(null)

  useEffect(() => {
    let socket: WebSocket
    let retry: ReturnType<typeof setTimeout> | undefined
    let attempts = 0
    let stopped = false

    const connect = () => {
      const proto = location.protocol === "https:" ? "wss" : "ws"
      socket = new WebSocket(`${proto}://${location.host}/api/rooms/${code}/ws`)
      ws.current = socket
      const send = (msg: ClientMsg) => socket.send(encodeClientMsg(msg))

      socket.onopen = () => {
        attempts = 0
        setStatus("open")
        const token = role === "player" ? readToken(code) : undefined
        send({ _tag: "Hello", role, ...(token ? { token } : {}) })
        for (let i = 0; i < 3; i++) setTimeout(() => send({ _tag: "Ping", clientTime: Date.now() }), i * 200)
      }
      socket.onclose = (event) => {
        // A socket from an unmounted effect must not touch the live one's status.
        if (stopped) return
        setStatus("closed")
        if (FINAL_CLOSE_CODES.has(event.code)) return
        retry = setTimeout(connect, Math.min(500 * 2 ** attempts++, 5000))
      }
      socket.onmessage = (event) =>
        Effect.runPromise(decodeServerMsg(event.data)).then((msg) => {
          switch (msg._tag) {
            case "Pong":
              // Server time at the midpoint of the round trip.
              return setOffset(msg.serverTime - (msg.clientTime + Date.now()) / 2)
            case "Welcome":
              if (role === "player") saveToken(code, msg.token)
              return setMe({ playerId: msg.playerId, token: msg.token })
            case "HostView":
            case "PlayerView":
              return setView(msg as ViewFor<R>)
            case "Rejected":
              return toast.error(msg.reason)
          }
        }, console.error)
    }

    connect()
    return () => {
      stopped = true
      clearTimeout(retry)
      socket.close()
    }
  }, [code, role])

  const send = useCallback((msg: ClientMsg) => {
    if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(encodeClientMsg(msg))
  }, [])

  return { status, view, me, offset, send }
}

/** Server-time now, re-rendering every 100ms while `active`. */
export const useServerNow = (offset: number, active: boolean) => {
  const [now, setNow] = useState(() => Date.now() + offset)
  useEffect(() => {
    setNow(Date.now() + offset)
    if (!active) return
    const id = setInterval(() => setNow(Date.now() + offset), 100)
    return () => clearInterval(id)
  }, [offset, active])
  return now
}

export const avatarUrl = (key: string) => `/api/avatars/${key}`
