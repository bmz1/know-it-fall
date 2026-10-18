import { Avatar } from "@/components/Avatar"
import { attackPairs, mostHit, PowerUpIcon } from "@/components/powerups"
import { cn } from "@/lib/utils"
import type { HostStage, PlayerSummary } from "@kif/protocol"
import { ArrowRight, Check, Swords } from "lucide-react"
import { RaceTrack } from "./RaceTrack"
import { Scoreboard } from "./Scoreboard"

type RoundEnd = Extract<HostStage, { _tag: "RoundEnd" }>

/** Standings with this round's gains, who hit whom, and who is back and ready. */
export const HostRoundEnd = ({ stage, players }: { stage: RoundEnd; players: readonly PlayerSummary[] }) => {
  const gains = new Map(stage.gains.map((g) => [g.playerId, g.points]))
  return (
    <main className="flex min-h-svh flex-col gap-8 p-12">
      <header className="flex flex-col gap-2">
        <p className="text-2xl font-semibold uppercase tracking-widest text-amber-400">Round {stage.round} done</p>
        <h1 className="text-6xl font-black">{stage.race ? "On to the race finale!" : "Standings"}</h1>
      </header>
      <div className="grid flex-1 grid-cols-[2fr_3fr] gap-12">
        <Scoreboard players={players} deltas={gains} />
        <section className="flex flex-col gap-8">
          {stage.race && (
            <div className="flex flex-col gap-4">
              <h2 className="text-3xl font-bold text-muted-foreground">
                Head starts: the leader gets 4. First across the line wins the game.
              </h2>
              <RaceTrack track={stage.race} players={players} compact />
            </div>
          )}
          <AttackRecap stage={stage} players={players} />
        </section>
      </div>
      <ReadyStrip stage={stage} players={players} />
    </main>
  )
}

const AttackRecap = ({ stage, players }: { stage: RoundEnd; players: readonly PlayerSummary[] }) => {
  const byId = new Map(players.map((p) => [p.id, p]))
  const pairs = attackPairs(stage.attacks)
  const victim = mostHit(stage.attacks)
  const victimPlayer = victim && byId.get(victim.playerId)
  return (
    <div className="flex flex-col gap-4">
      <h2 className="flex items-center gap-3 text-4xl font-black">
        <Swords className="size-9 text-rose-400" /> Who hit whom
      </h2>
      {pairs.length === 0 ? (
        <p className="text-2xl text-muted-foreground">Nobody attacked anyone. How peaceful.</p>
      ) : (
        <>
          {victimPlayer && (
            <p className="text-2xl text-muted-foreground">
              Most wanted: <span className="font-bold text-foreground">{victimPlayer.name}</span>, hit{" "}
              {victim.hits} times
            </p>
          )}
          <ul className="grid grid-cols-2 gap-3">
            {pairs.map((pair, i) => {
              const from = byId.get(pair.from)
              const target = byId.get(pair.target)
              if (!from || !target) return null
              return (
                <li
                  key={`${pair.from}-${pair.target}`}
                  className="animate-in fade-in slide-in-from-right-8 flex items-center gap-3 rounded-2xl bg-card px-4 py-3 fill-mode-both"
                  style={{ animationDelay: `${i * 150}ms` }}
                >
                  <Avatar player={from} className="size-12" />
                  <span className="min-w-0 flex-1 truncate text-2xl font-bold">{from.name}</span>
                  <span className="flex items-center">
                    {pair.effects.map((e, j) => (
                      <PowerUpIcon key={j} powerUp={e} className="size-7" />
                    ))}
                  </span>
                  <ArrowRight className="size-6 text-muted-foreground" />
                  <Avatar player={target} className="size-12" />
                  <span className="min-w-0 flex-1 truncate text-2xl font-bold">{target.name}</span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}

const ReadyStrip = ({ stage, players }: { stage: RoundEnd; players: readonly PlayerSummary[] }) => {
  const waiting = players.filter((p) => !stage.ready.includes(p.id))
  return (
    <footer className="flex items-center gap-6 rounded-3xl bg-card px-8 py-5">
      <p className="text-3xl font-bold">
        {waiting.length === 0 ? "Here we go!" : `Tap Ready on your phone · waiting for ${waiting.length}`}
      </p>
      <ul className="ml-auto flex gap-3">
        {players.map((p) => {
          const ready = stage.ready.includes(p.id)
          return (
            <li key={p.id} className="relative">
              <Avatar player={p} className={cn("size-16", !ready && "opacity-40 grayscale")} />
              {ready && (
                <Check className="absolute -right-2 -bottom-2 size-7 rounded-full bg-emerald-500 p-1 text-white" />
              )}
            </li>
          )
        })}
      </ul>
    </footer>
  )
}
