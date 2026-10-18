import { Avatar } from "@/components/Avatar"
import { cn } from "@/lib/utils"
import type { PlayerId, PlayerSummary } from "@kif/protocol"

export const byScore = (players: readonly PlayerSummary[]) => [...players].sort((a, b) => b.score - a.score)

export const Scoreboard = ({
  players,
  deltas,
  ordered = false,
}: {
  players: readonly PlayerSummary[]
  deltas?: ReadonlyMap<PlayerId, number>
  /** Keep the given order (e.g. race finish) instead of sorting by score. */
  ordered?: boolean
}) => (
  <ol className="flex flex-col gap-3">
    {(ordered ? players : byScore(players)).map((p, i) => {
      const delta = deltas?.get(p.id) ?? 0
      return (
        <li
          key={p.id}
          className={cn("flex items-center gap-5 rounded-2xl bg-card px-6 py-3", i === 0 && "ring-4 ring-amber-400")}
        >
          <span className="w-10 text-3xl font-black text-muted-foreground">{i + 1}</span>
          <Avatar player={p} className="size-14" />
          <span className="flex-1 truncate text-3xl font-semibold">{p.name}</span>
          {delta > 0 && (
            <span className="animate-in fade-in slide-in-from-bottom-2 text-2xl font-bold text-emerald-400">
              +{delta.toLocaleString()}
            </span>
          )}
          <span className="w-36 text-right text-4xl font-black tabular-nums">{p.score.toLocaleString()}</span>
        </li>
      )
    })}
  </ol>
)
