import { optionStyle } from "@/components/options"
import { cn } from "@/lib/utils"
import type { PlayerId, PlayerStage, PlayerSummary } from "@kif/protocol"
import { Check, Flag, X } from "lucide-react"

type Run = Extract<PlayerStage, { _tag: "Run" }>

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

export const PlayRun = ({ stage, me, players }: { stage: Run; me: PlayerId; players: readonly PlayerSummary[] }) => {
  const answer = stage.question.options[stage.correctIndex]
  const winnerName = players.find((p) => p.id === stage.winner)?.name
  return (
    <div className="mt-10 flex flex-col items-center gap-5 text-center">
      {stage.winner ? (
        <>
          <Flag className="size-16 text-amber-400" />
          <p className="text-4xl font-black">{stage.winner === me ? "You win the race!" : `${winnerName} wins!`}</p>
        </>
      ) : (
        <div
          className={cn(
            "animate-in zoom-in-50 grid size-28 place-items-center rounded-full text-white",
            stage.correct ? "bg-emerald-500" : "bg-rose-600",
          )}
        >
          {stage.correct ? <Check className="size-16" /> : <X className="size-16" />}
        </div>
      )}
      <p className="text-3xl font-black">
        {stage.moved > 0
          ? `+${stage.moved}!`
          : stage.correct
            ? "Correct, but too slow to move"
            : stage.answer
              ? "Wrong!"
              : "Too slow!"}
      </p>
      {!stage.correct && answer && (
        <p className="text-muted-foreground">
          It was{" "}
          <span className={cn("rounded-md px-2 py-0.5 font-bold text-white", optionStyle(stage.correctIndex).bg)}>
            {answer}
          </span>
        </p>
      )}
      <div className="w-full">
        <div className="relative h-4 rounded-full bg-card">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-amber-400 transition-[width] duration-1000"
            style={{ width: `${Math.min(100, (stage.position / stage.length) * 100)}%` }}
          />
        </div>
        <p className="mt-2 text-sm text-muted-foreground tabular-nums">
          {fmt(stage.position)} / {stage.length} to the finish
        </p>
      </div>
    </div>
  )
}
