import { Avatar } from "@/components/Avatar"
import { cn } from "@/lib/utils"
import type { HostStage, PlayerSummary } from "@kif/protocol"
import { Crown } from "lucide-react"
import { Scoreboard } from "./Scoreboard"

type Results = Extract<HostStage, { _tag: "Results" }>

const PODIUM = [
  { place: 2, height: "h-40", order: "order-1" },
  { place: 1, height: "h-56", order: "order-2" },
  { place: 3, height: "h-28", order: "order-3" },
]

export const HostResults = ({ stage, players }: { stage: Results; players: readonly PlayerSummary[] }) => {
  const byId = new Map(players.map((p) => [p.id, p]))
  const ranked = stage.ranking.flatMap((id) => byId.get(id) ?? [])
  return (
    <main className="grid min-h-svh grid-cols-2 gap-12 p-12">
      <section className="flex flex-col justify-end gap-8">
        <h1 className="text-center text-7xl font-black">
          {ranked[0]?.name} {stage.raceWinner ? "wins the race!" : "wins!"}
        </h1>
        <div className="flex items-end justify-center gap-6">
          {PODIUM.map(({ place, height, order }) => {
            const p = ranked[place - 1]
            if (!p) return null
            return (
              <div key={place} className={cn("flex w-48 flex-col items-center gap-3", order)}>
                {place === 1 && <Crown className="size-14 fill-amber-400 text-amber-500" />}
                <Avatar player={p} className="size-32" />
                <span className="truncate text-2xl font-bold">{p.name}</span>
                <div
                  className={cn(
                    "flex w-full items-start justify-center rounded-t-2xl bg-card pt-4 text-5xl font-black",
                    height,
                    place === 1 && "bg-amber-400 text-black",
                  )}
                >
                  {place}
                </div>
              </div>
            )
          })}
        </div>
      </section>
      <section className="flex flex-col justify-center">
        <Scoreboard players={ranked} ordered />
      </section>
    </main>
  )
}
