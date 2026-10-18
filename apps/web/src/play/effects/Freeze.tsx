import { FREEZE_TAPS } from "@kif/protocol"
import { Snowflake } from "lucide-react"
import { useMemo, useState } from "react"

/** Ice over the whole screen; tap it 10 times to break it. */
export const Freeze = ({ from, onCleared }: { from: string; onCleared: () => void }) => {
  const [taps, setTaps] = useState(0)
  // One crack per tap, fixed per mount.
  const cracks = useMemo(
    () =>
      Array.from({ length: FREEZE_TAPS }, () => {
        const x = 10 + Math.random() * 80
        const y = 10 + Math.random() * 80
        return Array.from({ length: 4 }, () => [x + (Math.random() - 0.5) * 50, y + (Math.random() - 0.5) * 50])
          .map(([px, py]) => `M${x},${y} L${px},${py}`)
          .join(" ")
      }),
    [],
  )
  return (
    <button
      type="button"
      aria-label={`Frozen by ${from}. Tap to break the ice`}
      onClick={() => (taps + 1 >= FREEZE_TAPS ? onCleared() : setTaps(taps + 1))}
      className="animate-in fade-in fixed inset-0 z-40 flex touch-manipulation flex-col items-center justify-center gap-4 bg-gradient-to-br from-sky-100/90 via-cyan-200/85 to-sky-300/90 text-sky-950 backdrop-blur-md"
    >
      <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {cracks.slice(0, taps).map((d, i) => (
          <path key={i} d={d} stroke="white" strokeWidth="0.6" fill="none" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <Snowflake className="size-24 animate-spin [animation-duration:6s]" />
      <p className="text-3xl font-black">{from} froze you!</p>
      <p className="text-xl font-semibold">Tap to break the ice · {FREEZE_TAPS - taps}</p>
    </button>
  )
}
