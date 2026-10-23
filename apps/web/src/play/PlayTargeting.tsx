import { Avatar } from "@/components/Avatar"
import { POWER_UP_STYLES } from "@/components/powerups"
import { TimerBar } from "@/components/TimerBar"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { PlayerView } from "@/room"
import type { ClientMsg, PlayerId, PlayerStage, PowerUp } from "@kif/protocol"
import { Check, Crosshair, Crown, Hourglass } from "lucide-react"
import { useState } from "react"

type Targeting = Extract<PlayerStage, { _tag: "Targeting" }>

/**
 * Power-up time, written for someone who has never played: what each
 * power-up does, then tap a rival to send it. One per question.
 */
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
  // What this phone just did, to confirm it until the strike screen shows everyone's.
  const [sent, setSent] = useState<{ powerUp: PowerUp; target: PlayerId } | "held" | null>(null)
  const powerUp = picked && kinds.includes(picked) ? picked : kinds[0]
  const choosing = !sent && powerUp !== undefined && stage.deciding.includes(me.id)

  return (
    <div className="flex flex-col gap-4">
      <TimerBar key={`target-${stage.teaser.index}`} deadline={stage.deadline} offset={offset} />
      <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {stage.teaser.category} · {stage.teaser.index + 1}/{stage.teaser.count}
      </p>
      {choosing ? (
        <>
          <div>
            <h2 className="text-2xl font-black">Power-up time!</h2>
            <p className="text-muted-foreground">
              Send one to a rival before the question. One per question; the rest keep for later this round.
            </p>
          </div>
          <PowerUpPicker kinds={kinds} held={view.powerUps} selected={powerUp} onSelect={pick} />
          <TargetGrid
            view={view}
            targeted={stage.targeted}
            powerUp={powerUp}
            onTarget={(target) => {
              setSent({ powerUp, target })
              send({ _tag: "Target", targetId: target, powerUp })
            }}
          />
          <Button
            variant="ghost"
            className="h-12 text-base"
            onClick={() => {
              setSent("held")
              send({ _tag: "Hold" })
            }}
          >
            Save it for a later question
          </Button>
        </>
      ) : (
        <Waiting sent={sent} view={view} hits={stage.targeted.length} />
      )}
    </div>
  )
}

/** Each power-up you hold, with what it does; tap one to aim it. */
const PowerUpPicker = ({
  kinds,
  held,
  selected,
  onSelect,
}: {
  kinds: readonly PowerUp[]
  held: readonly PowerUp[]
  selected: PowerUp
  onSelect: (p: PowerUp) => void
}) => (
  <div role="radiogroup" aria-label="Your power-ups" className="flex flex-col gap-2">
    <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">1 · Pick a power-up</p>
    {kinds.map((k) => {
      const { name, icon: Icon, bg, does } = POWER_UP_STYLES[k]
      const count = held.filter((p) => p === k).length
      const on = k === selected
      return (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={on}
          onClick={() => onSelect(k)}
          className={cn(
            "flex items-center gap-3 rounded-2xl p-3 text-left text-white transition active:scale-[0.98]",
            bg,
            on ? "ring-4 ring-white" : "opacity-50",
          )}
        >
          <Icon className="size-10 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-xl font-black">
              {name}
              {count > 1 && <span className="font-semibold opacity-80"> ×{count}</span>}
            </span>
            <span className="block text-sm font-semibold opacity-90">{does}</span>
          </span>
          {on && <Check className="size-7 shrink-0" />}
        </button>
      )
    })}
  </div>
)

/** Everyone else, leader first and marked; how many hits each has taken so far. */
const TargetGrid = ({
  view,
  targeted,
  powerUp,
  onTarget,
}: {
  view: PlayerView
  targeted: readonly PlayerId[]
  powerUp: PowerUp
  onTarget: (id: PlayerId) => void
}) => {
  const me = view.me!
  const ranked = [...view.players].sort((a, b) => b.score - a.score)
  const leaderId = ranked[0]?.score ? ranked[0].id : undefined
  const { name } = POWER_UP_STYLES[powerUp]
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        2 · Tap who gets the {name}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {ranked
          .filter((p) => p.id !== me.id)
          .map((p) => {
            const hits = targeted.filter((t) => t === p.id).length
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onTarget(p.id)}
                aria-label={`Send ${name} to ${p.name}`}
                className={cn(
                  "relative flex min-h-16 items-center gap-3 rounded-2xl bg-card p-3 text-left font-bold transition active:scale-95",
                  p.id === leaderId && "ring-2 ring-amber-400",
                )}
              >
                <Avatar player={p} className="size-12" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{p.name}</span>
                  <span className="text-xs font-normal text-muted-foreground tabular-nums">
                    {p.id === leaderId ? "Leading · " : ""}
                    {p.score.toLocaleString()} pts
                  </span>
                </span>
                {hits > 0 && (
                  <span className="absolute -bottom-2 -left-2 flex items-center gap-0.5 rounded-full bg-rose-600 px-2 py-0.5 text-xs font-black text-white">
                    <Crosshair className="size-3" /> {hits}
                  </span>
                )}
                {p.id === leaderId && (
                  <Crown className="absolute -top-2 -right-2 size-6 fill-amber-400 text-amber-500" />
                )}
              </button>
            )
          })}
      </div>
    </div>
  )
}

const Waiting = ({
  sent,
  view,
  hits,
}: {
  sent: { powerUp: PowerUp; target: PlayerId } | "held" | null
  view: PlayerView
  hits: number
}) => {
  const target = sent && sent !== "held" ? view.players.find((p) => p.id === sent.target) : undefined
  if (sent && sent !== "held") {
    const { icon: Icon, bg, name } = POWER_UP_STYLES[sent.powerUp]
    return (
      <div className="mt-10 flex flex-col items-center gap-4 text-center">
        <span className={cn("animate-in zoom-in-50 grid size-24 place-items-center rounded-3xl text-white", bg)}>
          <Icon className="size-14" />
        </span>
        <p className="text-2xl font-black">
          You sent {name} to {target?.name ?? "them"}!
        </p>
        <p className="text-muted-foreground">See who else got hit in a moment.</p>
      </div>
    )
  }
  return (
    <div className="mt-16 flex flex-col items-center gap-3 text-center">
      <Hourglass className="size-12 text-muted-foreground" />
      <p className="text-2xl font-black">
        {sent === "held"
          ? `Saved! ${view.powerUps.length} left this round`
          : hits > 0
            ? "Power-ups flying…"
            : "Others are picking targets…"}
      </p>
      <p className="text-muted-foreground">The question is coming.</p>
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
