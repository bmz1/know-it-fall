import { Avatar } from "@/components/Avatar"
import { POWER_UP_STYLES } from "@/components/powerups"
import { TimerBar } from "@/components/TimerBar"
import { cn } from "@/lib/utils"
import type { Attack, HostStage, PlayerId, PlayerSummary } from "@kif/protocol"
import { ArrowLeft } from "lucide-react"

type Strike = Extract<HostStage, { _tag: "Strike" }>

/** Attacks grouped by target, most-hit first, keeping the order they came in. */
export const byTarget = (attacks: readonly Attack[]) => {
  const groups = new Map<PlayerId, Attack[]>()
  for (const a of attacks) groups.set(a.target, [...(groups.get(a.target) ?? []), a])
  return [...groups.entries()].sort((a, b) => b[1].length - a[1].length)
}

/** Between targeting and the question: who hit whom, so the room can laugh about it before answering. */
export const HostStrike = ({
  stage,
  players,
  offset,
}: {
  stage: Strike
  players: readonly PlayerSummary[]
  offset: number
}) => {
  const byId = new Map(players.map((p) => [p.id, p]))
  return (
    <main className="flex min-h-svh flex-col gap-8 p-12">
      <header className="flex flex-col gap-3">
        <p className="text-2xl font-semibold uppercase tracking-widest text-amber-400">
          {stage.teaser.category} · Question {stage.teaser.index + 1} of {stage.teaser.count}
        </p>
        <h1 className="text-6xl font-black">Incoming!</h1>
      </header>
      <TimerBar key={`strike-${stage.teaser.index}`} deadline={stage.deadline} offset={offset} />
      <ul className="flex flex-col gap-5">
        {byTarget(stage.attacks).map(([targetId, hits], i) => {
          const target = byId.get(targetId)
          if (!target) return null
          return (
            <li
              key={targetId}
              className="animate-in fade-in slide-in-from-left-8 flex items-center gap-8 rounded-3xl bg-card px-8 py-5 fill-mode-both"
              style={{ animationDelay: `${i * 400}ms` }}
            >
              <div className="flex w-80 shrink-0 items-center gap-5">
                <Avatar player={target} className="size-24" />
                <span className="line-clamp-2 text-4xl font-black">{target.name}</span>
              </div>
              <ArrowLeft className="size-12 shrink-0 text-muted-foreground" />
              <div className="flex flex-wrap gap-4">
                {hits.map((a) => {
                  const from = byId.get(a.from)
                  const { icon: Icon, name, bg } = POWER_UP_STYLES[a.effect]
                  return (
                    <span
                      key={a.from}
                      className={cn("flex items-center gap-3 rounded-2xl py-2 pr-5 pl-2 text-3xl font-bold text-white", bg)}
                    >
                      {from && <Avatar player={from} className="size-14" />}
                      <Icon className="size-10" /> {name}
                      <span className="font-semibold opacity-80">from {from?.name ?? "someone"}</span>
                    </span>
                  )
                })}
              </div>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
