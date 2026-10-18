import { Avatar } from "@/components/Avatar"
import { formatNumber } from "@/components/format"
import { optionStyle } from "@/components/options"
import { POWER_UP_STYLES } from "@/components/powerups"
import { cn } from "@/lib/utils"
import type { HostStage, PlayerSummary } from "@kif/protocol"
import { ArrowRight, Check, X } from "lucide-react"
import { QuestionHeader } from "./QuestionHeader"
import { Scoreboard } from "./Scoreboard"

type Reveal = Extract<HostStage, { _tag: "Reveal" }>

/** distribution → correct answer → answer order → score deltas, one step per alarm. */
export const HostReveal = ({ stage, players }: { stage: Reveal; players: readonly PlayerSummary[] }) => {
  const byId = new Map(players.map((p) => [p.id, p]))

  if (stage.step === "attacks") {
    return (
      <main className="flex min-h-svh flex-col gap-8 p-12">
        <QuestionHeader question={stage.question} />
        <h2 className="text-4xl font-black">Who hit whom</h2>
        <ul className="flex flex-col gap-4">
          {stage.attacks.map((a, i) => {
            const from = byId.get(a.from)
            const target = byId.get(a.target)
            const { icon: Icon, name, color } = POWER_UP_STYLES[a.effect]
            if (!from || !target) return null
            return (
              <li
                key={`${a.from}-${a.target}`}
                className="animate-in fade-in slide-in-from-left-8 flex items-center gap-6 rounded-2xl bg-card px-6 py-4 fill-mode-both"
                style={{ animationDelay: `${i * 300}ms` }}
              >
                <Avatar player={from} className="size-20" />
                <span className="w-48 truncate text-3xl font-bold">{from.name}</span>
                <span className={cn("flex items-center gap-3 text-3xl font-black", color)}>
                  <Icon className="size-12" /> {name} <ArrowRight className="size-10" />
                </span>
                <Avatar player={target} className="size-20" />
                <span className="truncate text-3xl font-bold">{target.name}</span>
              </li>
            )
          })}
        </ul>
      </main>
    )
  }

  if (stage.step === "deltas") {
    const deltas = new Map(stage.results.map((r) => [r.playerId, r.points]))
    return (
      <main className="flex min-h-svh flex-col gap-8 p-12">
        <h1 className="text-5xl font-black">Scores</h1>
        <Scoreboard players={players} deltas={deltas} />
      </main>
    )
  }

  if (stage.question.range && stage.answer !== undefined) {
    return <NumberReveal stage={stage} players={players} />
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
                <div
                  className="h-6 rounded-full bg-white/80 transition-[width] duration-700"
                  style={{ width: `${(count / most) * 60}%` }}
                />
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

/** Closest number: guesses on a number line, then the answer, then the ranking by distance. */
const NumberReveal = ({ stage, players }: { stage: Reveal; players: readonly PlayerSummary[] }) => {
  const byId = new Map(players.map((p) => [p.id, p]))
  const { min, max, unit } = stage.question.range!
  const answer = stage.answer!
  const pos = (v: number) => `${((v - min) / (max - min || 1)) * 100}%`
  const guesses = stage.results.flatMap((r) => (r.value._tag === "Guess" ? [{ ...r, guess: r.value.value }] : []))

  if (stage.step === "order") {
    const ranked = [...guesses].sort((a, b) => a.rank - b.rank)
    return (
      <main className="flex min-h-svh flex-col gap-8 p-12">
        <QuestionHeader question={stage.question} />
        <h2 className="text-3xl font-bold text-muted-foreground">
          Closest to <span className="text-foreground">{formatNumber(answer, unit)}</span>
        </h2>
        {ranked.length === 0 && <p className="text-4xl">Nobody guessed!</p>}
        <ol className="grid grid-cols-2 gap-4">
          {ranked.map((r, i) => {
            const p = byId.get(r.playerId)
            if (!p) return null
            return (
              <li
                key={r.playerId}
                className="animate-in fade-in slide-in-from-left-4 flex items-center gap-4 rounded-2xl bg-card p-4 fill-mode-both"
                style={{ animationDelay: `${i * 150}ms` }}
              >
                <span className="w-10 text-3xl font-black text-muted-foreground">{r.rank}</span>
                <Avatar player={p} className="size-16" />
                <span className="flex-1 truncate text-3xl font-semibold">{p.name}</span>
                <span className="text-right">
                  <span className="block text-3xl font-black tabular-nums">{formatNumber(r.guess)}</span>
                  <span
                    className={cn("text-lg", r.distance === 0 ? "font-bold text-emerald-400" : "text-muted-foreground")}
                  >
                    {r.distance === 0 ? "Exact!" : `${formatNumber(r.distance ?? 0)} off`}
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
      </main>
    )
  }

  return (
    <main className="flex min-h-svh flex-col gap-10 p-12">
      <QuestionHeader question={stage.question} />
      <div className="flex flex-1 flex-col justify-center gap-6 px-12">
        <div className="relative h-56">
          {guesses.map((r, i) => {
            const p = byId.get(r.playerId)
            return p ? (
              <div
                key={r.playerId}
                className="absolute flex -translate-x-1/2 flex-col items-center gap-1"
                style={{ left: pos(r.guess), bottom: `${(i % 3) * 64}px` }}
              >
                <Avatar player={p} className="size-14 ring-2 ring-background" />
                <span className="text-lg font-bold tabular-nums">{formatNumber(r.guess)}</span>
              </div>
            ) : null
          })}
        </div>
        <div className="relative h-4 rounded-full bg-muted">
          {stage.step === "correct" && (
            <div
              className="animate-in zoom-in-50 absolute -top-8 flex -translate-x-1/2 flex-col items-center"
              style={{ left: pos(answer) }}
            >
              <div className="h-20 w-2 rounded-full bg-amber-400" />
              <span className="mt-2 rounded-xl bg-amber-400 px-4 py-1 text-4xl font-black whitespace-nowrap text-black">
                {formatNumber(answer, unit)}
              </span>
            </div>
          )}
        </div>
        <div className="flex justify-between text-2xl text-muted-foreground">
          <span>{formatNumber(min)}</span>
          <span>{formatNumber(max, unit)}</span>
        </div>
      </div>
    </main>
  )
}
