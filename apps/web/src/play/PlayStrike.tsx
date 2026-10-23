import { Avatar } from "@/components/Avatar"
import { POWER_UP_STYLES } from "@/components/powerups"
import { TimerBar } from "@/components/TimerBar"
import { byTarget } from "@/host/HostStrike"
import { cn } from "@/lib/utils"
import type { PlayerStage, PlayerSummary } from "@kif/protocol"
import { ShieldCheck } from "lucide-react"

type Strike = Extract<PlayerStage, { _tag: "Strike" }>

/** Before the question: what's coming at me and how to get rid of it, then what everyone else did. */
export const PlayStrike = ({
  stage,
  me,
  players,
  offset,
}: {
  stage: Strike
  me: PlayerSummary
  players: readonly PlayerSummary[]
  offset: number
}) => {
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? "Someone"
  const incoming = stage.attacks.filter((a) => a.target === me.id)
  const mine = stage.attacks.find((a) => a.from === me.id)
  const others = byTarget(stage.attacks.filter((a) => a.target !== me.id && a.from !== me.id))

  return (
    <div className="flex flex-col gap-4">
      <TimerBar key={`strike-${stage.teaser.index}`} deadline={stage.deadline} offset={offset} />
      <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {stage.teaser.category} · {stage.teaser.index + 1}/{stage.teaser.count}
      </p>

      {incoming.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-3xl font-black">Incoming!</h2>
          {incoming.map((a, i) => {
            const { icon: Icon, name: power, bg, clear } = POWER_UP_STYLES[a.effect]
            return (
              <div
                key={a.from}
                className={cn(
                  "animate-in zoom-in-90 fade-in flex items-center gap-4 rounded-2xl p-4 text-white fill-mode-both",
                  bg,
                )}
                style={{ animationDelay: `${i * 300}ms` }}
              >
                <Icon className="size-12 shrink-0" />
                <div>
                  <p className="text-xl font-black">
                    {name(a.from)} sent you {power}
                  </p>
                  <p className="font-semibold opacity-90">{clear} when the question opens.</p>
                </div>
              </div>
            )
          })}
        </section>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl bg-card p-4">
          <ShieldCheck className="size-10 shrink-0 text-emerald-400" />
          <p className="text-xl font-bold">Nobody hit you this time.</p>
        </div>
      )}

      {mine && (
        <p className="rounded-2xl bg-card p-4 text-lg font-semibold">
          You {POWER_UP_STYLES[mine.effect].verb} <span className="font-black">{name(mine.target)}</span>!
        </p>
      )}

      {others.length > 0 && (
        <ul className="flex flex-col gap-2">
          {others.map(([targetId, hits]) => {
            const target = players.find((p) => p.id === targetId)
            return (
              <li key={targetId} className="flex items-center gap-3 rounded-xl bg-card/60 p-2">
                {target && <Avatar player={target} className="size-10" />}
                <span className="min-w-0 flex-1 truncate font-semibold">{name(targetId)}</span>
                <span className="flex gap-1">
                  {hits.map((a) => {
                    const { icon: Icon, bg } = POWER_UP_STYLES[a.effect]
                    return (
                      <span key={a.from} className={cn("grid size-8 place-items-center rounded-lg text-white", bg)}>
                        <Icon className="size-5" />
                      </span>
                    )
                  })}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
