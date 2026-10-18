import type { HostStage, PlayerSummary } from "@kif/protocol"
import { RaceTrack } from "./RaceTrack"
import { Scoreboard } from "./Scoreboard"

type RoundEnd = Extract<HostStage, { _tag: "RoundEnd" }>

export const HostRoundEnd = ({ stage, players }: { stage: RoundEnd; players: readonly PlayerSummary[] }) => (
  <main className="flex min-h-svh flex-col gap-8 p-12">
    <header className="flex flex-col gap-2">
      <p className="text-2xl font-semibold uppercase tracking-widest text-amber-400">Round {stage.round} done</p>
      <h1 className="text-6xl font-black">{stage.race ? "On to the race finale!" : "Standings"}</h1>
    </header>
    {stage.race ? (
      <div className="grid flex-1 grid-cols-[2fr_3fr] gap-12">
        <Scoreboard players={players} />
        <section className="flex flex-col gap-6">
          <h2 className="text-3xl font-bold text-muted-foreground">
            Head starts: the leader gets 4. First across the line wins the game.
          </h2>
          <RaceTrack track={stage.race} players={players} />
        </section>
      </div>
    ) : (
      <Scoreboard players={players} />
    )}
  </main>
)
