import { formatNumber } from "@/components/format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Lock } from "lucide-react"
import { useEffect, useState } from "react"

/** A slider step that gives about 100 stops over the range: 1 for 0–100, 0.1 for 0–10. */
const stepFor = (min: number, max: number) => Math.min(1, 10 ** Math.floor(Math.log10(Math.max(max - min, 1e-9) / 100)))

const PICK_DEBOUNCE_MS = 300

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export const NumberInput = ({
  range,
  locked,
  picked,
  onPick,
  onSubmit,
}: {
  range: { min: number; max: number; unit?: string | undefined }
  locked: number | undefined
  /** The guess the server holds for this player, which counts at the deadline unless locked in. */
  picked: number | undefined
  onPick: (value: number) => void
  onSubmit: (value: number) => void
}) => {
  const { min, max, unit } = range
  const [text, setText] = useState(String(picked ?? Math.round((min + max) / 2)))
  const [touched, setTouched] = useState(false)
  const value = Number(text)
  const valid = text.trim() !== "" && Number.isFinite(value) && value >= min && value <= max
  const edit = (next: string) => {
    setText(next)
    setTouched(true)
  }

  // Keep the server's pick in step with the input once the player has moved it, so it counts if time runs out.
  useEffect(() => {
    if (!touched || !valid || locked !== undefined || value === picked) return
    const timer = setTimeout(() => onPick(value), PICK_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [touched, valid, locked, value, picked, onPick])

  if (locked !== undefined) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl bg-card p-6 text-center">
        <Lock className="size-8 text-emerald-400" />
        <p className="text-5xl font-black tabular-nums">{formatNumber(locked, unit)}</p>
        <p className="text-muted-foreground">Locked in. Watch the TV!</p>
      </div>
    )
  }

  return (
    <form
      className="flex flex-1 flex-col justify-center gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onSubmit(value)
      }}
    >
      <Input
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step="any"
        value={text}
        onChange={(e) => edit(e.target.value)}
        onBlur={() => Number.isFinite(value) && text !== "" && setText(String(clamp(value, min, max)))}
        aria-label="Your guess"
        className="h-20 text-center text-5xl font-black tabular-nums"
      />
      <input
        type="range"
        min={min}
        max={max}
        step={stepFor(min, max)}
        value={valid ? value : min}
        onChange={(e) => edit(e.target.value)}
        aria-label="Your guess, slider"
        className="w-full accent-amber-400"
      />
      <div className="flex justify-between text-sm text-muted-foreground">
        <span>{formatNumber(min)}</span>
        <span>{formatNumber(max, unit)}</span>
      </div>
      <Button type="submit" size="lg" className="h-16 text-2xl" disabled={!valid}>
        Lock in
      </Button>
      <p className="text-center text-sm text-muted-foreground">Not locked in when time runs out? Your last guess counts.</p>
    </form>
  )
}
