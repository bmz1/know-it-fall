import { TimerBar } from "@/components/TimerBar"
import { cn } from "@/lib/utils"
import type { ClientMsg, PlayerId, PlayerStage } from "@kif/protocol"
import { Check, Gavel } from "lucide-react"
import { useEffect, useState } from "react"

type Ballot = Extract<PlayerStage, { _tag: "Vote" }>

/** How long the "tap again to force" confirmation stays armed. */
const ARM_MS = 3_000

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
  const [armed, setArmed] = useState<string | null>(null)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(null), ARM_MS)
    return () => clearTimeout(t)
  }, [armed])

  const { winner } = stage
  const myVote = stage.votes.find((v) => v.playerId === me)?.categoryId

  if (winner) {
    const name = stage.options.find((c) => c.id === winner)?.name
    return (
      <div className="mt-24 flex flex-col items-center gap-3 text-center">
        <p className="text-muted-foreground">
          {stage.forcedBy === me ? "You forced it!" : stage.forcedBy ? "Forced!" : "Next up"}
        </p>
        <p className="animate-in zoom-in-75 text-5xl font-black">{name}</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <TimerBar key={`vote-${stage.round}`} deadline={stage.deadline} offset={offset} />
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Round {stage.round} of 3</p>
        <h2 className="text-2xl font-black">Vote!</h2>
        <p className="text-sm text-muted-foreground">
          {stage.canVeto
            ? "Or force a category, whatever the vote says. Once per game."
            : "You've already forced a category this game."}
        </p>
      </div>
      <div className="flex flex-col gap-3">
        {stage.options.map((c) => {
          const chosen = myVote === c.id
          return (
            <div key={c.id} className="flex gap-2">
              <button
                type="button"
                onClick={() => send({ _tag: "Vote", categoryId: c.id })}
                className={cn(
                  "flex min-h-16 flex-1 items-center justify-between rounded-2xl bg-card px-5 text-left text-xl font-bold transition active:scale-95",
                  chosen && "bg-amber-400 text-black",
                )}
              >
                {c.name}
                {chosen && <Check className="size-6" />}
              </button>
              {stage.canVeto && (
                <button
                  type="button"
                  aria-label={armed === c.id ? `Tap again to force ${c.name}` : `Force ${c.name}`}
                  onClick={() => {
                    if (armed !== c.id) return setArmed(c.id)
                    setArmed(null)
                    send({ _tag: "Veto", categoryId: c.id })
                  }}
                  className={cn(
                    "flex min-h-16 items-center gap-2 rounded-2xl border-2 border-rose-500/60 px-4 text-sm font-bold text-rose-400 transition active:scale-95",
                    armed === c.id && "animate-pulse border-rose-500 bg-rose-600 text-white",
                  )}
                >
                  <Gavel className="size-5" />
                  {armed === c.id ? "Sure?" : "Force"}
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
