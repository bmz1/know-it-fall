import { Avatar } from "@/components/Avatar"
import { TimerBar } from "@/components/TimerBar"
import { cn } from "@/lib/utils"
import type { HostStage, PlayerSummary } from "@kif/protocol"
import { Ban } from "lucide-react"

type Ballot = Extract<HostStage, { _tag: "Veto" | "Vote" }>

/** Veto (strike one, once per game) and then vote, on the same 4-card ballot. */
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
  const isVeto = stage._tag === "Veto"
  const winner = stage._tag === "Vote" ? stage.winner : undefined
  const cards = isVeto ? stage.candidates : stage.options
  const struck = stage.vetoes.filter((v) => !cards.some((c) => c.id === v.categoryId) || isVeto)

  return (
    <main className="flex min-h-svh flex-col gap-10 p-12">
      <header className="flex flex-col gap-3">
        <p className="text-2xl font-semibold uppercase tracking-widest text-amber-400">Round {stage.round} of 3</p>
        <h1 className="text-6xl font-black">
          {winner ? "Next up…" : isVeto ? "Veto a category!" : "Vote for the next category"}
        </h1>
        <p className="text-2xl text-muted-foreground">
          {winner ? "" : isVeto ? "Everyone gets one veto per game. Use it wisely." : "Majority wins. Ties are random."}
        </p>
      </header>
      {!winner && <TimerBar key={`${stage._tag}-${stage.round}`} deadline={stage.deadline} offset={offset} />}

      <div className={cn("grid flex-1 gap-6", winner ? "place-items-center" : "grid-cols-2")}>
        {cards
          .filter((c) => !winner || c.id === winner)
          .map((c) => {
            const veto = isVeto ? stage.vetoes.find((v) => v.categoryId === c.id) : undefined
            const voters = stage._tag === "Vote" ? stage.votes.filter((v) => v.categoryId === c.id) : []
            const vetoer = veto && byId.get(veto.playerId)
            return (
              <div
                key={c.id}
                className={cn(
                  "relative flex flex-col justify-between gap-6 rounded-3xl bg-card p-8 transition duration-500",
                  veto && "opacity-40",
                  winner && "animate-in zoom-in-75 w-2/3 bg-amber-400 py-20 text-center text-black",
                )}
              >
                <span className={cn("text-5xl font-black", veto && "line-through", winner && "text-8xl")}>
                  {c.name}
                </span>
                {vetoer && (
                  <div className="flex items-center gap-3 text-2xl font-semibold text-rose-400">
                    <Ban className="size-8" /> Vetoed by <Avatar player={vetoer} className="size-12" /> {vetoer.name}
                  </div>
                )}
                {!winner && voters.length > 0 && (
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

      {!isVeto && !winner && struck.length > 0 && (
        <footer className="flex flex-wrap gap-6 text-xl text-muted-foreground">
          {struck.map((v) => (
            <span key={v.categoryId} className="flex items-center gap-2">
              <Ban className="size-5 text-rose-400" /> {byId.get(v.playerId)?.name} vetoed a category
            </span>
          ))}
        </footer>
      )}
    </main>
  )
}
