import { PowerUpIcon } from "@/components/powerups"
import { Button } from "@/components/ui/button"
import type { ClientMsg, PlayerStage } from "@kif/protocol"
import type { PlayerView } from "@/room"
import { Check } from "lucide-react"

type RoundEnd = Extract<PlayerStage, { _tag: "RoundEnd" }>

export const PlayRoundEnd = ({
  stage,
  view,
  send,
}: {
  stage: RoundEnd
  view: PlayerView
  send: (msg: ClientMsg) => void
}) => {
  const me = view.me
  const ranked = [...view.players].sort((a, b) => b.score - a.score)
  const place = ranked.findIndex((p) => p.id === me?.id) + 1
  const gained = stage.gains.find((g) => g.playerId === me?.id)?.points ?? 0
  const name = (id: string) => view.players.find((p) => p.id === id)?.name ?? "Someone"
  const dealt = stage.attacks.filter((a) => a.from === me?.id)
  const taken = stage.attacks.filter((a) => a.target === me?.id)
  const ready = !!me && stage.ready.includes(me.id)
  const waiting = view.players.filter((p) => !stage.ready.includes(p.id))

  return (
    <div className="mt-6 flex flex-1 flex-col items-center gap-3 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Round {stage.round} done</p>
      <p className="text-6xl font-black">#{place}</p>
      <p className="text-2xl font-bold tabular-nums">{me?.score.toLocaleString()} points</p>
      <p className="font-semibold text-emerald-400 tabular-nums">+{gained.toLocaleString()} this round</p>
      {stage.race ? (
        <p className="text-muted-foreground">
          Race finale next! Your head start:{" "}
          <span className="font-bold text-foreground">
            {(stage.race.runners.find((r) => r.playerId === me?.id)?.position ?? 0).toFixed(1).replace(/\.0$/, "")}
          </span>{" "}
          of {stage.race.length}
        </p>
      ) : (
        place === 1 && <p className="text-muted-foreground">You're in the lead. Everyone is coming for you.</p>
      )}
      {(dealt.length > 0 || taken.length > 0) && (
        <div className="flex w-full flex-col gap-2 rounded-2xl bg-card p-4 text-left text-sm">
          {dealt.length > 0 && (
            <p className="flex flex-wrap items-center gap-1">
              <span className="font-semibold">You hit:</span>
              {dealt.map((a, i) => (
                <span key={i} className="inline-flex items-center gap-0.5">
                  <PowerUpIcon powerUp={a.effect} className="size-4" /> {name(a.target)}
                  {i < dealt.length - 1 && ","}
                </span>
              ))}
            </p>
          )}
          {taken.length > 0 && (
            <p className="flex flex-wrap items-center gap-1">
              <span className="font-semibold">Hit by:</span>
              {taken.map((a, i) => (
                <span key={i} className="inline-flex items-center gap-0.5">
                  <PowerUpIcon powerUp={a.effect} className="size-4" /> {name(a.from)}
                  {i < taken.length - 1 && ","}
                </span>
              ))}
            </p>
          )}
        </div>
      )}
      <div className="mt-auto flex w-full flex-col gap-2 pt-6">
        {ready ? (
          <p className="flex items-center justify-center gap-2 font-semibold text-emerald-400">
            <Check className="size-5" /> Ready! Waiting for {waiting.map((p) => p.name).join(", ")}
          </p>
        ) : (
          <Button size="lg" className="h-16 text-xl font-black" onClick={() => send({ _tag: "NextRound" })}>
            Ready for the next round
          </Button>
        )}
        {me?.vip && ready && waiting.length > 0 && (
          <Button variant="ghost" onClick={() => send({ _tag: "SkipWait" })}>
            Start without them
          </Button>
        )}
      </div>
    </div>
  )
}
