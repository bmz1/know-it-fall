import { BOMB_TAPS } from "@kif/protocol"
import { Bomb } from "lucide-react"
import { useState } from "react"

/** A bomb over one option (or the whole input); tap it 3 times to defuse. */
export const BombCover = ({ onDefused, label }: { onDefused: () => void; label: string }) => {
  const [taps, setTaps] = useState(0)
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        if (taps + 1 >= BOMB_TAPS) onDefused()
        else setTaps(taps + 1)
      }}
      className="animate-in zoom-in-75 absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 rounded-2xl bg-zinc-900/95 text-orange-300"
    >
      <Bomb className="size-10 animate-bounce" style={{ animationDuration: `${0.9 - taps * 0.25}s` }} />
      <span className="text-sm font-bold">Tap {BOMB_TAPS - taps}×</span>
    </button>
  )
}

/** Which two options get bombs: fixed per question and player, so a reload doesn't reshuffle. */
export const bombedOptions = (seed: string, count: number): number[] => {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const first = Math.abs(h) % count
  const second = (first + 1 + (Math.abs(h >> 8) % (count - 1))) % count
  return [first, second]
}
