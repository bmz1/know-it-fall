import { Avatar } from "@/components/Avatar"
import { TimerBar } from "@/components/TimerBar"
import { cn } from "@/lib/utils"
import type { HostStage, PlayerSummary } from "@kif/protocol"
import { Gavel } from "lucide-react"

type Ballot = Extract<HostStage, { _tag: "Vote" }>

/** The category vote; once per game, any player can force the winner against the majority. */
export const HostBallot = ({
  stage,
  players,
  offset,
}: {
  stage: Ballot
  players: readonly PlayerSummary[]
  offset: number
}) => {
  const byId = new Map(players.map((p) => [p.id, p]))
  const { winner } = stage
  const forcer = stage.forcedBy ? byId.get(stage.forcedBy) : undefined

  if (winner) {
    const name = stage.options.find((c) => c.id === winner)?.name
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-10 p-12 text-center">
        {forcer ? (
          <div className="animate-in fade-in slide-in-from-top-4 flex items-center gap-5 text-5xl font-black text-rose-400">
            <Gavel className="size-14" />
            <Avatar player={forcer} className="size-24" />
            {forcer.name} forced it!
          </div>
        ) : (
          <p className="text-4xl font-bold text-muted-foreground">Next up…</p>
        )}
        <div className="animate-in zoom-in-75 w-2/3 rounded-3xl bg-amber-400 py-20 text-8xl font-black text-black">
          {name}
        </div>
      </main>
    )
  }

  return (
    <main className="flex min-h-svh flex-col gap-10 p-12">
      <header className="flex flex-col gap-3">
        <p className="text-2xl font-semibold uppercase tracking-widest text-amber-400">Round {stage.round} of 3</p>
        <h1 className="text-6xl font-black">Vote for the next category</h1>
        <p className="text-2xl text-muted-foreground">
          Majority wins, ties are random… unless someone forces a category. Everyone can, once per game.
        </p>
      </header>
      <TimerBar key={`vote-${stage.round}`} deadline={stage.deadline} offset={offset} />
      <div className="grid flex-1 grid-cols-2 gap-6">
        {stage.options.map((c) => {
          const voters = stage.votes.filter((v) => v.categoryId === c.id)
          return (
            <div key={c.id} className={cn("flex flex-col justify-between gap-6 rounded-3xl bg-card p-8")}>
              <span className="text-5xl font-black">{c.name}</span>
              {voters.length > 0 && (
                <div className="flex items-center gap-4">
                  <span className="text-4xl font-black tabular-nums">{voters.length}</span>
                  <div className="flex -space-x-3">
                    {voters.map((v) => {
                      const p = byId.get(v.playerId)
                      return p ? <Avatar key={v.playerId} player={p} className="size-12 ring-2 ring-card" /> : null
                    })}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </main>
  )
}
