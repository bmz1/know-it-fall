import { useServerNow } from "@/room"
import { useState } from "react"

/** Cleared by the player, or by the server's clear-by time at the latest. */
export const useCleared = (clearBy: number, offset: number) => {
  const [done, setDone] = useState(false)
  // Only tick while the effect can still be on screen.
  const now = useServerNow(offset, !done && clearBy > Date.now() + offset)
  return [done || now >= clearBy, () => setDone(true)] as const
}
