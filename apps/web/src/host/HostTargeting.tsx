import { Avatar } from "@/components/Avatar"
import { TimerBar } from "@/components/TimerBar"
import { cn } from "@/lib/utils"
import type { HostStage, PlayerSummary } from "@kif/protocol"
import { Crosshair, Crown, Loader2 } from "lucide-react"
import { RaceTrack } from "./RaceTrack"
import { byScore } from "./Scoreboard"

type Targeting = Extract<HostStage, { _tag: "Targeting" }>

const KIND_LABEL = { mc: "Multiple choice", tf: "True or false", number: "Closest number" } as const

/** Power-up time: who is still choosing, and who has already been targeted (but not by whom). */
export const HostTargeting = ({
  stage,
  players,
  offset,
}: {
  stage: Targeting
  players: readonly PlayerSummary[]
  offset: number
}) => {
  const ranked = byScore(players)
  const leader = ranked[0]
  return (
    <main className="flex min-h-svh flex-col gap-10 p-12">
      <header className="flex flex-col gap-3">
        <p className="text-2xl font-semibold uppercase tracking-widest text-amber-400">
          {stage.teaser.category} · Question {stage.teaser.index + 1} of {stage.teaser.count} ·{" "}
          {KIND_LABEL[stage.teaser.kind]}
        </p>
        <h1 className="text-6xl font-black">Power-ups! Pick your targets</h1>
        <p className="text-2xl text-muted-foreground">One hit per player per question. First come, first served.</p>
      </header>
      <TimerBar key={`target-${stage.teaser.index}`} deadline={stage.deadline} offset={offset} />
      {stage.track ? (
        <RaceTrack
          track={stage.track}
          players={players}
          badge={(id) =>
            stage.taken.includes(id) ? (
              <Crosshair className="size-10 text-rose-500" />
            ) : stage.deciding.includes(id) ? (
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-5 gap-x-6 gap-y-10">
          {ranked.map((p) => {
            const taken = stage.taken.includes(p.id)
            const deciding = stage.deciding.includes(p.id)
            return (
              <div key={p.id} className="flex flex-col items-center gap-2">
                <div className="relative">
                  <Avatar
                    player={p}
                    className={cn("size-32 transition", p.id === leader?.id && p.score > 0 && "ring-8 ring-amber-400")}
                  />
                  {p.id === leader?.id && p.score > 0 && (
                    <Crown className="absolute -top-5 -right-5 size-10 rotate-12 fill-amber-400 text-amber-500" />
                  )}
                  {taken && (
                    <div className="animate-in zoom-in-50 absolute inset-0 grid place-items-center rounded-xl bg-rose-600/70">
                      <Crosshair className="size-16 text-white" />
                    </div>
                  )}
                </div>
                <span className="text-2xl font-semibold">{p.name}</span>
                <span className="flex h-6 items-center gap-1 text-lg text-muted-foreground">
                  {deciding && (
                    <>
                      <Loader2 className="size-4 animate-spin" /> choosing…
                    </>
                  )}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </main>
  )
}
