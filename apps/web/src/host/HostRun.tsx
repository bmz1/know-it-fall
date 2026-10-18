import { Avatar } from "@/components/Avatar"
import { optionStyle } from "@/components/options"
import { cn } from "@/lib/utils"
import type { HostStage, PlayerSummary } from "@kif/protocol"
import { Flag } from "lucide-react"
import { QuestionHeader } from "./QuestionHeader"
import { RaceTrack } from "./RaceTrack"

type Run = Extract<HostStage, { _tag: "Run" }>

/** After each race question: the answer, then the first three correct runners move. */
export const HostRun = ({ stage, players }: { stage: Run; players: readonly PlayerSummary[] }) => {
  const winner = stage.winner ? players.find((p) => p.id === stage.winner) : undefined
  const answer = stage.question.options[stage.correctIndex]
  return (
    <main className="relative flex min-h-svh flex-col gap-8 p-12">
      <QuestionHeader question={stage.question} />
      {answer && (
        <p className="text-3xl font-bold">
          The answer:{" "}
          <span className={cn("rounded-xl px-4 py-1 text-white", optionStyle(stage.correctIndex).bg)}>{answer}</span>
        </p>
      )}
      <RaceTrack track={stage.track} players={players} showMoves />
      {winner && (
        <div className="animate-in fade-in zoom-in-75 absolute inset-0 grid place-items-center bg-background/85 delay-700 fill-mode-both">
          <div className="flex flex-col items-center gap-6 text-center">
            <Flag className="size-20 text-amber-400" />
            <Avatar player={winner} className="size-48 ring-8 ring-amber-400" />
            <p className="text-7xl font-black">{winner.name} crosses the line!</p>
          </div>
        </div>
      )}
    </main>
  )
}
