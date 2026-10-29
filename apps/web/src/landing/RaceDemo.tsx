import { cn } from "@/lib/utils"
import { RACE_HEAD_START, RACE_LENGTH, RACE_MOVES } from "@kif/protocol"
import { Crown, Flag } from "lucide-react"
import { useEffect, useState } from "react"
import { prefersReducedMotion, useInView } from "./motion"

/** Final standings after the category rounds; head starts spread from RACE_HEAD_START down to 0. */
const RUNNERS = [
  { name: "Ana", bg: "bg-rose-500" },
  { name: "Dani", bg: "bg-sky-500" },
  { name: "Cleo", bg: "bg-amber-500" },
  { name: "Bob", bg: "bg-emerald-500" },
] as const

const headStarts = () => RUNNERS.map((_, i) => RACE_HEAD_START * (1 - i / (RUNNERS.length - 1)))

/** Who answers right first on a race question. Trailing runners get lucky more often, so the leader gets caught. */
const podium = (positions: readonly number[]) => {
  const weights = positions.map((p) => 1 + (RACE_LENGTH - p) / 4 + Math.random() * 2)
  return weights
    .map((w, i) => ({ i, w }))
    .sort((a, b) => b.w - a.w)
    .slice(0, RACE_MOVES.length)
    .map(({ i }) => i)
}

const STEP_MS = 1700
const WIN_PAUSE_MS = 3200

/** A race finale on loop: the first three right answers move +3/+2/+1 until someone hits the line. */
export const RaceDemo = () => {
  const [ref, inView] = useInView<HTMLDivElement>()
  const [positions, setPositions] = useState(headStarts)
  const [moved, setMoved] = useState<number[]>(() => RUNNERS.map(() => 0))
  const [question, setQuestion] = useState(0)
  const winner = positions.findIndex((p) => p >= RACE_LENGTH)

  useEffect(() => {
    if (!inView || prefersReducedMotion()) return
    const t = setTimeout(
      () => {
        if (winner >= 0) {
          setPositions(headStarts())
          setMoved(RUNNERS.map(() => 0))
          setQuestion(0)
          return
        }
        const order = podium(positions)
        const deltas = RUNNERS.map((_, i) => {
          const rank = order.indexOf(i)
          return rank >= 0 ? RACE_MOVES[rank]! : 0
        })
        setMoved(deltas)
        setPositions(positions.map((p, i) => Math.min(RACE_LENGTH, p + deltas[i]!)))
        setQuestion((q) => q + 1)
      },
      winner >= 0 ? WIN_PAUSE_MS : STEP_MS,
    )
    return () => clearTimeout(t)
  }, [inView, positions, winner])

  const leader = Math.max(...positions)

  return (
    <div ref={ref} className="rounded-3xl border bg-card/60 p-4 backdrop-blur-sm sm:p-6" aria-hidden>
      <div className="mb-4 flex items-center justify-between text-sm font-semibold text-muted-foreground">
        <span>Race · Question {Math.max(1, question)}</span>
        <span className={cn("transition-opacity", winner >= 0 ? "text-amber-300 opacity-100" : "opacity-0")}>
          {winner >= 0 ? `${RUNNERS[winner]!.name} wins!` : "·"}
        </span>
      </div>
      <div className="flex flex-col gap-2.5">
        {RUNNERS.map((r, i) => {
          const pct = positions[i]! / RACE_LENGTH
          const won = winner === i
          return (
            <div key={r.name} className="flex items-center gap-3">
              <span className="w-10 shrink-0 text-right text-sm font-semibold sm:w-12">{r.name}</span>
              <div className="relative h-11 flex-1 rounded-full bg-zinc-900 ring-1 ring-white/5">
                {Array.from({ length: RACE_LENGTH - 1 }, (_, k) => (
                  <div
                    key={k}
                    className="absolute inset-y-2.5 w-px bg-white/5"
                    style={{ left: `${((k + 1) / RACE_LENGTH) * 100}%` }}
                  />
                ))}
                <Flag className="absolute top-1/2 right-2 size-4 -translate-y-1/2 text-amber-400" />
                <div
                  className="absolute top-1/2 flex -translate-y-1/2 items-center gap-1.5 transition-[left] duration-[1200ms] ease-out"
                  style={{ left: `calc(${pct} * (100% - 2.75rem) + 0.125rem)` }}
                >
                  <span
                    className={cn(
                      "relative grid size-10 place-items-center rounded-full text-base font-black text-white shadow-lg",
                      r.bg,
                      positions[i] === leader && leader > 0 && "ring-3 ring-amber-400",
                    )}
                  >
                    {r.name[0]}
                    {won && <Crown className="absolute -top-3.5 size-5 fill-amber-400 text-amber-400" />}
                  </span>
                  {moved[i]! > 0 && winner < 0 && (
                    <span
                      key={question}
                      className="rounded-full bg-emerald-500 px-2 py-0.5 text-xs font-black text-white motion-safe:animate-pop"
                    >
                      +{moved[i]}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
