import type { HostStage, PlayerSummary } from "@kif/protocol"
import { Scoreboard } from "./Scoreboard"

type RoundEnd = Extract<HostStage, { _tag: "RoundEnd" }>

export const HostRoundEnd = ({ stage, players }: { stage: RoundEnd; players: readonly PlayerSummary[] }) => (
  <main className="flex min-h-svh flex-col gap-8 p-12">
    <header className="flex flex-col gap-2">
      <p className="text-2xl font-semibold uppercase tracking-widest text-amber-400">Round {stage.round} done</p>
      <h1 className="text-6xl font-black">{stage.round < 3 ? "Standings" : "Final standings"}</h1>
    </header>
    <Scoreboard players={players} />
  </main>
)
