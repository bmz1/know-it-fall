import { cn } from "@/lib/utils"
import { avatarUrl } from "@/room"
import type { PlayerSummary } from "@kif/protocol"
import { Check, Crown, WifiOff } from "lucide-react"
import { useEffect, useRef, useState } from "react"

/** Bumps each time `ready` goes from true to false, so the tile can shake. */
const useUnready = (ready: boolean) => {
  const [unreadied, setUnreadied] = useState(0)
  const was = useRef(ready)
  useEffect(() => {
    if (was.current && !ready) setUnreadied((n) => n + 1)
    was.current = ready
  }, [ready])
  return unreadied
}

/** A player in the lobby: pops in on joining; ready gets a green ring and check, un-readying shakes. */
export const PlayerTile = ({
  player,
  size = "md",
  showReady = true,
}: {
  player: PlayerSummary
  size?: "md" | "lg"
  showReady?: boolean
}) => {
  const unreadied = useUnready(player.ready)
  const ready = showReady && player.ready
  const lg = size === "lg"
  return (
    <div
      className={cn("flex flex-col items-center gap-2 motion-safe:animate-pop", !player.connected && "opacity-40")}
      aria-label={`${player.name}${showReady ? (player.ready ? ", ready" : ", not ready") : ""}`}
    >
      <div key={unreadied} className={cn("relative", unreadied > 0 && "motion-safe:animate-shake")}>
        <img
          src={avatarUrl(player.avatarKey)}
          alt=""
          className={cn(
            "rounded-2xl bg-white object-cover shadow-lg transition-shadow",
            lg ? "size-36" : "size-20",
            ready && (lg ? "ring-8 ring-emerald-500" : "ring-4 ring-emerald-500"),
          )}
        />
        {player.vip && (
          <Crown className="absolute -top-3 -right-3 size-7 rotate-12 fill-amber-400 text-amber-500" aria-label="VIP" />
        )}
        {ready && (
          <span
            className={cn(
              "animate-in zoom-in-50 absolute -right-2 -bottom-2 grid place-items-center rounded-full bg-emerald-500 text-white shadow-lg",
              lg ? "size-12" : "size-8",
            )}
          >
            <Check className={lg ? "size-8" : "size-5"} strokeWidth={3} />
          </span>
        )}
        {!player.connected && <WifiOff className="absolute -top-2 -left-2 size-6" aria-label="Disconnected" />}
      </div>
      <span className={cn("max-w-full truncate font-semibold", lg ? "text-2xl" : "text-sm")}>{player.name}</span>
      {showReady && (
        <span
          className={cn(
            "font-semibold",
            lg ? "text-lg" : "text-xs",
            player.ready ? "text-emerald-400" : "text-muted-foreground",
          )}
        >
          {player.ready ? "Ready" : "Not ready"}
        </span>
      )}
    </div>
  )
}
