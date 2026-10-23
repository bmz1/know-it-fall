import { Avatar } from "@/components/Avatar"
import { POWER_UP_STYLES } from "@/components/powerups"
import { TimerBar } from "@/components/TimerBar"
import { cn } from "@/lib/utils"
import { POWER_UPS, type HostStage, type PlayerSummary } from "@kif/protocol"
import { Crosshair, Crown, Loader2 } from "lucide-react"
import { RaceTrack } from "./RaceTrack"
import { byScore } from "./Scoreboard"

type Targeting = Extract<HostStage, { _tag: "Targeting" }>

const KIND_LABEL = { mc: "Multiple choice", tf: "True or false", number: "Closest number" } as const

/** Power-up time: how it works, who is still choosing, and how often each player has been hit so far (not by whom). */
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
        <h1 className="text-6xl font-black">Power-up time!</h1>
        <p className="text-3xl text-muted-foreground">
          On your phone: pick a power-up, then tap who gets it. One each per question.
        </p>
      </header>
      <TimerBar key={`target-${stage.teaser.index}`} deadline={stage.deadline} offset={offset} />
      {stage.track ? (
        <RaceTrack
          track={stage.track}
          players={players}
          badge={(id) =>
            stage.targeted.includes(id) ? (
              <Crosshair className="size-10 text-rose-500" />
            ) : stage.deciding.includes(id) ? (
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-5 gap-x-6 gap-y-10">
          {ranked.map((p) => {
            const hits = stage.targeted.filter((t) => t === p.id).length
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
                  {hits > 0 && (
                    <div
                      key={hits}
                      className="animate-in zoom-in-50 absolute inset-0 grid place-items-center rounded-xl bg-rose-600/70"
                    >
                      <span className="flex items-center gap-1 text-4xl font-black text-white">
                        <Crosshair className="size-14" />
                        {hits > 1 && `×${hits}`}
                      </span>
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
      <footer className="mt-auto grid grid-cols-3 gap-6">
        {POWER_UPS.map((k) => {
          const { name, icon: Icon, bg, does } = POWER_UP_STYLES[k]
          return (
            <div key={k} className={cn("flex items-center gap-4 rounded-2xl p-5 text-white", bg)}>
              <Icon className="size-14 shrink-0" />
              <div>
                <p className="text-3xl font-black">{name}</p>
                <p className="text-xl font-semibold opacity-90">{does}</p>
              </div>
            </div>
          )
        })}
      </footer>
    </main>
  )
}
