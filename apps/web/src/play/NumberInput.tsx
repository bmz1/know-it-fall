import { formatNumber } from "@/components/format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Check } from "lucide-react"
import { useState } from "react"

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** Closest number: set the guess, then Send. Sending is final, so moving the slider never sends anything. */
export const NumberInput = ({
  range,
  sent,
  onAnswer,
}: {
  range: { min: number; max: number; unit?: string | undefined }
  /** The guess the server holds for this player, if any. */
  sent: number | undefined
  onAnswer: (value: number) => void
}) => {
  const { min, max, unit } = range
  const [text, setText] = useState(String(Math.round((min + max) / 2)))
  // Shown straight away; the server's copy catches up a moment later.
  const [answered, setAnswered] = useState(sent)
  const value = Number(text)
  const valid = text.trim() !== "" && Number.isInteger(value) && value >= min && value <= max

  if (answered !== undefined) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl bg-card p-6 text-center">
        <Check className="size-8 text-emerald-400" />
        <p className="text-5xl font-black tabular-nums">{formatNumber(answered, unit)}</p>
        <p className="text-muted-foreground">Answer in! Watch the TV</p>
      </div>
    )
  }

  return (
    <form
      className="flex flex-1 flex-col justify-center gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (!valid) return
        setAnswered(value)
        onAnswer(value)
      }}
    >
      <Input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => Number.isFinite(value) && text !== "" && setText(String(clamp(Math.round(value), Math.ceil(min), Math.floor(max))))}
        aria-label="Your guess"
        className="h-20 text-center text-5xl font-black tabular-nums"
      />
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={valid ? value : min}
        onChange={(e) => setText(e.target.value)}
        aria-label="Your guess, slider"
        className="w-full accent-amber-400"
      />
      <div className="flex justify-between text-sm text-muted-foreground">
        <span>{formatNumber(min)}</span>
        <span>{formatNumber(max, unit)}</span>
      </div>
      <Button type="submit" size="lg" className="h-16 text-2xl" disabled={!valid}>
        Send
      </Button>
      <p className="text-center text-sm text-muted-foreground">Once sent, it's final.</p>
    </form>
  )
}
