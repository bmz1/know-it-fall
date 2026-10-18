import { Avatar } from "@/components/Avatar"
import { cn } from "@/lib/utils"
import type { PlayerId, PlayerSummary, RaceTrack as Track } from "@kif/protocol"
import { Flag } from "lucide-react"

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

/**
 * One lane per runner, in join order so avatars slide rather than swap rows.
 * `badge` puts something next to a runner (a spinner, a target mark).
 */
export const RaceTrack = ({
  track,
  players,
  compact = false,
  showMoves = false,
  badge,
}: {
  track: Track
  players: readonly PlayerSummary[]
  compact?: boolean
  showMoves?: boolean
  badge?: (id: PlayerId) => React.ReactNode
}) => {
  const byId = new Map(players.map((p) => [p.id, p]))
  const leader = Math.max(...track.runners.map((r) => r.position))
  return (
    <div className={cn("flex flex-col", compact ? "gap-1.5" : "gap-3")}>
      {track.runners.map((r) => {
        const p = byId.get(r.playerId)
        if (!p) return null
        const pct = Math.min(1, r.position / track.length)
        return (
          <div key={r.playerId} className="flex items-center gap-4">
            <span className={cn("w-32 truncate text-right font-semibold", compact ? "text-base" : "text-2xl")}>
              {p.name}
            </span>
            <div className={cn("relative flex-1 rounded-full bg-card", compact ? "h-10" : "h-16")}>
              {Array.from({ length: track.length - 1 }, (_, i) => (
                <div
                  key={i}
                  className="absolute inset-y-2 w-px bg-muted"
                  style={{ left: `${((i + 1) / track.length) * 100}%` }}
                />
              ))}
              <Flag
                className={cn(
                  "absolute top-1/2 right-1 -translate-y-1/2 text-amber-400",
                  compact ? "size-5" : "size-8",
                )}
              />
              <div
                className="absolute top-1/2 flex -translate-y-1/2 items-center gap-2 transition-[left] duration-[1500ms] ease-out"
                style={{ left: `calc(${pct} * (100% - ${compact ? 2.5 : 4}rem))` }}
              >
                <Avatar
                  player={p}
                  className={cn(
                    compact ? "size-10" : "size-16",
                    r.position === leader && leader > 0 && "ring-4 ring-amber-400",
                  )}
                />
                {showMoves && r.moved > 0 && (
                  <span className="animate-in fade-in zoom-in-50 rounded-full bg-emerald-500 px-3 py-1 text-xl font-black text-white">
                    +{r.moved}
                  </span>
                )}
                {badge?.(r.playerId)}
              </div>
            </div>
            <span className={cn("w-14 font-mono font-bold tabular-nums", compact ? "text-base" : "text-2xl")}>
              {fmt(r.position)}
            </span>
          </div>
        )
      })}
    </div>
  )
}
