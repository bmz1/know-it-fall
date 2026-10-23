import { formatNumber } from "@/components/format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Check } from "lucide-react"
import { useEffect, useState } from "react"

/** How long the guess has to sit still before it is sent on its own. */
const SEND_DEBOUNCE_MS = 500

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/**
 * Closest number: the guess is sent once the player stops moving it, and can
 * change until time's up. "Send" sends it straight away, which only matters
 * for breaking ties.
 */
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
  const [text, setText] = useState(String(sent ?? Math.round((min + max) / 2)))
  const [touched, setTouched] = useState(false)
  const value = Number(text)
  const valid = text.trim() !== "" && Number.isInteger(value) && value >= min && value <= max
  const isSent = valid && value === sent
  const edit = (next: string) => {
    setText(next)
    setTouched(true)
  }

  useEffect(() => {
    if (!touched || !valid || value === sent) return
    const timer = setTimeout(() => onAnswer(value), SEND_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [touched, valid, value, sent, onAnswer])

  return (
    <form
      className="flex flex-1 flex-col justify-center gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid && !isSent) onAnswer(value)
      }}
    >
      <Input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={text}
        onChange={(e) => edit(e.target.value)}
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
        onChange={(e) => edit(e.target.value)}
        aria-label="Your guess, slider"
        className="w-full accent-amber-400"
      />
      <div className="flex justify-between text-sm text-muted-foreground">
        <span>{formatNumber(min)}</span>
        <span>{formatNumber(max, unit)}</span>
      </div>
      <Button type="submit" size="lg" variant={isSent ? "outline" : "default"} className="h-16 text-2xl" disabled={!valid}>
        {isSent ? (
          <>
            <Check className="size-6" /> Sent
          </>
        ) : (
          "Send"
        )}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {sent === undefined ? "Your guess sends itself when you stop moving it." : "You can change it until time's up."}
      </p>
    </form>
  )
}
