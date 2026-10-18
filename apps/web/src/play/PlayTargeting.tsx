import { Avatar } from "@/components/Avatar"
import { POWER_UP_STYLES } from "@/components/powerups"
import { TimerBar } from "@/components/TimerBar"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { ClientMsg, PlayerStage, PowerUp } from "@kif/protocol"
import type { PlayerView } from "@/room"
import { Crosshair, Crown } from "lucide-react"
import { useState } from "react"

type Targeting = Extract<PlayerStage, { _tag: "Targeting" }>

export const PlayTargeting = ({
  stage,
  view,
  offset,
  send,
}: {
  stage: Targeting
  view: PlayerView
  offset: number
  send: (msg: ClientMsg) => void
}) => {
  const me = view.me!
  const kinds = [...new Set(view.powerUps)]
  const [picked, pick] = useState<PowerUp | undefined>(undefined)
  const powerUp = picked && kinds.includes(picked) ? picked : kinds[0]
  const choosing = powerUp !== undefined && stage.deciding.includes(me.id)
  const ranked = [...view.players].sort((a, b) => b.score - a.score)
  const leaderId = ranked[0]?.score ? ranked[0].id : undefined

  return (
    <div className="flex flex-col gap-4">
      <TimerBar key={`target-${stage.teaser.index}`} deadline={stage.deadline} offset={offset} />
      <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {stage.teaser.category} · {stage.teaser.index + 1}/{stage.teaser.count}
      </p>
      {!choosing ? (
        <div className="mt-16 flex flex-col items-center gap-3 text-center">
          <Crosshair className="size-12 text-muted-foreground" />
          <p className="text-2xl font-black">
            {stage.taken.length ? "Power-ups flying…" : powerUp ? "Saved for later" : "Get ready…"}
          </p>
          <p className="text-muted-foreground">The question is coming.</p>
        </div>
      ) : (
        <>
          <PowerUpCard powerUp={powerUp} left={view.powerUps.length} />
          {kinds.length > 1 && (
            <div className="flex gap-2">
              {kinds.map((k) => {
                const { name, icon: Icon, bg } = POWER_UP_STYLES[k]
                const count = view.powerUps.filter((p) => p === k).length
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => pick(k)}
                    className={cn(
                      "flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-bold text-white opacity-50 transition active:scale-95",
                      bg,
                      k === powerUp && "opacity-100 ring-2 ring-white",
                    )}
                  >
                    <Icon className="size-4" /> {name}
                    {count > 1 && ` ×${count}`}
                  </button>
                )
              })}
            </div>
          )}
          <p className="font-semibold">Who gets it? One per question.</p>
          <div className="grid grid-cols-2 gap-3">
            {ranked
              .filter((p) => p.id !== me.id)
              .map((p) => {
                const taken = stage.taken.includes(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={taken}
                    onClick={() => send({ _tag: "Target", targetId: p.id, powerUp })}
                    className={cn(
                      "relative flex items-center gap-3 rounded-2xl bg-card p-3 text-left font-bold transition active:scale-95",
                      taken && "opacity-40",
                      p.id === leaderId && "ring-2 ring-amber-400",
                    )}
                  >
                    <Avatar player={p} className="size-12" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{p.name}</span>
                      <span className="text-xs font-normal text-muted-foreground tabular-nums">
                        {taken ? "already hit" : `${p.score.toLocaleString()} pts`}
                      </span>
                    </span>
                    {p.id === leaderId && (
                      <Crown className="absolute -top-2 -right-2 size-6 fill-amber-400 text-amber-500" />
                    )}
                  </button>
                )
              })}
          </div>
          <Button variant="ghost" onClick={() => send({ _tag: "Hold" })}>
            Not this question
          </Button>
        </>
      )}
    </div>
  )
}

export const PowerUpCard = ({ powerUp, left }: { powerUp: PowerUp; left: number }) => {
  const { name, icon: Icon, bg } = POWER_UP_STYLES[powerUp]
  return (
    <div className={cn("flex items-center gap-4 rounded-2xl p-4 text-white", bg)}>
      <Icon className="size-12" />
      <div>
        <p className="text-sm font-semibold uppercase opacity-80">
          {left > 1 ? `Your power-ups · ${left} left` : "Your last power-up"}
        </p>
        <p className="text-3xl font-black">{name}</p>
      </div>
    </div>
  )
}

/** The header's reminder of what's left this round, icons only. */
export const PowerUpStash = ({ powerUps }: { powerUps: readonly PowerUp[] }) => (
  <span className="inline-flex items-center gap-0.5 rounded-full bg-card px-2 py-0.5" aria-label="Your power-ups">
    {powerUps.map((p, i) => {
      const { icon: Icon, color } = POWER_UP_STYLES[p]
      return <Icon key={i} className={cn("size-4", color)} />
    })}
  </span>
)
