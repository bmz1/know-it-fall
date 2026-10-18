import { TimerBar } from "@/components/TimerBar"
import { cn } from "@/lib/utils"
import type { ClientMsg, PlayerId, PlayerStage } from "@kif/protocol"
import { Ban, Check } from "lucide-react"

type Ballot = Extract<PlayerStage, { _tag: "Veto" | "Vote" }>

export const PlayBallot = ({
  stage,
  me,
  offset,
  send,
}: {
  stage: Ballot
  me: PlayerId
  offset: number
  send: (msg: ClientMsg) => void
}) => {
  const isVeto = stage._tag === "Veto"
  const winner = stage._tag === "Vote" ? stage.winner : undefined
  const cards = isVeto ? stage.candidates : stage.options
  const myVote = stage._tag === "Vote" ? stage.votes.find((v) => v.playerId === me)?.categoryId : undefined
  const canVeto = stage._tag === "Veto" && stage.canVeto
  const vetoesLeft = isVeto ? cards.length - stage.vetoes.length : 0

  if (winner) {
    const name = cards.find((c) => c.id === winner)?.name
    return (
      <div className="mt-24 flex flex-col items-center gap-3 text-center">
        <p className="text-muted-foreground">Next up</p>
        <p className="animate-in zoom-in-75 text-5xl font-black">{name}</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <TimerBar key={`${stage._tag}-${stage.round}`} deadline={stage.deadline} offset={offset} />
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Round {stage.round} of 3</p>
        <h2 className="text-2xl font-black">
          {isVeto ? (canVeto ? "Strike a category?" : "Watch the vetoes…") : "Vote!"}
        </h2>
        {isVeto && (
          <p className="text-sm text-muted-foreground">
            {canVeto ? "You have one veto for the whole game." : "You've used your veto this game."}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-3">
        {cards.map((c) => {
          const vetoed = isVeto && stage.vetoes.some((v) => v.categoryId === c.id)
          const chosen = myVote === c.id
          const disabled = isVeto ? !canVeto || vetoed || vetoesLeft <= 1 : false
          return (
            <button
              key={c.id}
              type="button"
              disabled={disabled}
              onClick={() => send({ _tag: isVeto ? "Veto" : "Vote", categoryId: c.id })}
              className={cn(
                "flex min-h-16 items-center justify-between rounded-2xl bg-card px-5 text-left text-xl font-bold transition active:scale-95",
                vetoed && "line-through opacity-40",
                chosen && "bg-amber-400 text-black",
                disabled && !vetoed && "opacity-70",
              )}
            >
              {c.name}
              {vetoed ? (
                <Ban className="size-6 text-rose-400" />
              ) : chosen ? (
                <Check className="size-6" />
              ) : isVeto && canVeto ? (
                <Ban className="size-6 text-muted-foreground" />
              ) : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}
