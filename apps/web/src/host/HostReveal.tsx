import { Avatar } from "@/components/Avatar"
import { optionStyle } from "@/components/options"
import { cn } from "@/lib/utils"
import type { HostStage, PlayerSummary } from "@kif/protocol"
import { Check, X } from "lucide-react"
import { QuestionHeader } from "./QuestionHeader"
import { Scoreboard } from "./Scoreboard"

type Reveal = Extract<HostStage, { _tag: "Reveal" }>

/** distribution → correct answer → answer order → score deltas, one step per alarm. */
export const HostReveal = ({ stage, players }: { stage: Reveal; players: readonly PlayerSummary[] }) => {
  const byId = new Map(players.map((p) => [p.id, p]))

  if (stage.step === "deltas") {
    const deltas = new Map(stage.results.map((r) => [r.playerId, r.points]))
    return (
      <main className="flex min-h-svh flex-col gap-8 p-12">
        <h1 className="text-5xl font-black">Scores</h1>
        <Scoreboard players={players} deltas={deltas} />
      </main>
    )
  }

  if (stage.step === "order") {
    return (
      <main className="flex min-h-svh flex-col gap-8 p-12">
        <QuestionHeader question={stage.question} />
        <h2 className="text-3xl font-bold text-muted-foreground">Who answered first</h2>
        {stage.results.length === 0 && <p className="text-4xl">Nobody answered!</p>}
        <ol className="grid grid-cols-2 gap-4">
          {stage.results.map((r, i) => {
            const p = byId.get(r.playerId)
            if (!p) return null
            return (
              <li
                key={r.playerId}
                className="animate-in fade-in slide-in-from-left-4 flex items-center gap-4 rounded-2xl bg-card p-4 fill-mode-both"
                style={{ animationDelay: `${i * 150}ms` }}
              >
                <span className="w-10 text-3xl font-black text-muted-foreground">{i + 1}</span>
                <Avatar player={p} className="size-16" />
                <span className="flex-1 truncate text-3xl font-semibold">{p.name}</span>
                {r.correct ? (
                  <Check className="size-10 rounded-full bg-emerald-500 p-1.5 text-white" />
                ) : (
                  <X className="size-10 rounded-full bg-rose-600 p-1.5 text-white" />
                )}
              </li>
            )
          })}
        </ol>
      </main>
    )
  }

  const showCorrect = stage.step === "correct"
  const most = Math.max(1, ...stage.distribution)
  return (
    <main className="flex min-h-svh flex-col gap-10 p-12">
      <QuestionHeader question={stage.question} />
      <div className="grid flex-1 grid-cols-2 gap-6">
        {stage.question.options.map((option, i) => {
          const { bg, icon: Icon } = optionStyle(i)
          const count = stage.distribution[i] ?? 0
          const isCorrect = i === stage.correctIndex
          const voters = stage.results.filter((r) => r.value._tag === "Choice" && r.value.index === i)
          return (
            <div
              key={i}
              className={cn(
                "relative flex flex-col justify-between gap-4 overflow-hidden rounded-3xl p-8 text-white transition duration-500",
                bg,
                showCorrect && !isCorrect && "opacity-25 grayscale",
                showCorrect && isCorrect && "scale-[1.03] ring-8 ring-white",
              )}
            >
              <div className="flex items-center gap-6 text-5xl font-bold">
                <Icon className="size-14 shrink-0 fill-white/30" />
                <span className="flex-1">{option}</span>
                {showCorrect && isCorrect && <Check className="size-16" />}
              </div>
              <div className="flex items-end gap-4">
                <div className="h-6 rounded-full bg-white/80 transition-[width] duration-700" style={{ width: `${(count / most) * 60}%` }} />
                <span className="text-4xl font-black tabular-nums">{count}</span>
                <div className="ml-auto flex -space-x-3">
                  {voters.map((r) => {
                    const p = byId.get(r.playerId)
                    return p ? <Avatar key={r.playerId} player={p} className="size-12 ring-2 ring-white" /> : null
                  })}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </main>
  )
}
