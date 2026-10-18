import type { PlayerStage } from "@kif/protocol"
import type { PlayerView } from "@/room"

type RoundEnd = Extract<PlayerStage, { _tag: "RoundEnd" }>

export const PlayRoundEnd = ({ stage, view }: { stage: RoundEnd; view: PlayerView }) => {
  const ranked = [...view.players].sort((a, b) => b.score - a.score)
  const place = ranked.findIndex((p) => p.id === view.me?.id) + 1
  return (
    <div className="mt-16 flex flex-col items-center gap-3 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Round {stage.round} done</p>
      <p className="text-6xl font-black">#{place}</p>
      <p className="text-2xl font-bold tabular-nums">{view.me?.score.toLocaleString()} points</p>
      {stage.race ? (
        <p className="text-muted-foreground">
          Race finale next! Your head start:{" "}
          <span className="font-bold text-foreground">
            {(stage.race.runners.find((r) => r.playerId === view.me?.id)?.position ?? 0).toFixed(1).replace(/\.0$/, "")}
          </span>{" "}
          of {stage.race.length}
        </p>
      ) : (
        place === 1 && <p className="text-muted-foreground">You're in the lead. Everyone is coming for you.</p>
      )}
    </div>
  )
}
