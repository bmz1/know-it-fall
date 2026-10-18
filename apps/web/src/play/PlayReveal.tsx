import { formatNumber } from "@/components/format"
import { optionStyle } from "@/components/options"
import { cn } from "@/lib/utils"
import type { PlayerStage } from "@kif/protocol"
import { Check, X } from "lucide-react"

type Reveal = Extract<PlayerStage, { _tag: "Reveal" }>

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`

/** The phone's own result; it only arrives once the TV shows the correct answer. */
export const PlayReveal = ({ stage }: { stage: Reveal }) => {
  const { result, answer, question } = stage
  if (!result) {
    return <p className="mt-24 text-center text-3xl font-black">Eyes on the TV…</p>
  }
  if (question.range && result.answer !== undefined) {
    const { unit } = question.range
    const guessed = answer?._tag === "Guess"
    return (
      <div className="mt-12 flex flex-col items-center gap-5 text-center">
        <p className="text-muted-foreground">The answer was</p>
        <p className="animate-in zoom-in-50 text-6xl font-black tabular-nums">{formatNumber(result.answer, unit)}</p>
        {guessed ? (
          <>
            <p className="text-xl">
              You said <span className="font-bold">{formatNumber(answer.value, unit)}</span>
              {result.distance === 0 ? " — exact!" : `, ${formatNumber(result.distance ?? 0)} off`}
            </p>
            <p className="text-3xl font-black">
              {ordinal(result.rank)} closest
              {result.points > 0 && <span className="ml-3 text-emerald-400">+{result.points}</span>}
            </p>
          </>
        ) : (
          <p className="text-3xl font-black">Too slow!</p>
        )}
      </div>
    )
  }
  const correctOption = question.options[result.correctIndex]
  const { bg } = optionStyle(result.correctIndex)
  return (
    <div className="mt-12 flex flex-col items-center gap-6 text-center">
      <div
        className={cn(
          "animate-in zoom-in-50 grid size-32 place-items-center rounded-full text-white",
          result.correct ? "bg-emerald-500" : "bg-rose-600",
        )}
      >
        {result.correct ? <Check className="size-20" /> : <X className="size-20" />}
      </div>
      <p className="text-4xl font-black">{result.correct ? "Correct!" : answer ? "Wrong!" : "Too slow!"}</p>
      {result.correct && (
        <p className="text-xl">
          {ordinal(result.rank)} correct answer · <span className="font-bold text-emerald-400">+{result.points}</span>
        </p>
      )}
      {!result.correct && correctOption && (
        <p className="text-lg text-muted-foreground">
          The answer was <span className={cn("rounded-md px-2 py-0.5 font-bold text-white", bg)}>{correctOption}</span>
        </p>
      )}
    </div>
  )
}
