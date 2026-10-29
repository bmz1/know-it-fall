import { optionStyle } from "@/components/options"
import { POWER_UP_STYLES } from "@/components/powerups"
import { cn } from "@/lib/utils"
import { BombCover } from "@/play/effects/BombCover"
import { FREEZE_TAPS, type PowerUp } from "@kif/protocol"
import { Check, RotateCcw, Snowflake } from "lucide-react"
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Reveal } from "./motion"

const OPTIONS = ["Paris", "Rome", "Lisbon", "Vienna"]

/** Each power-up on a little phone you can actually clear, the same way you would mid-game. */
export const PowerUpPlayground = () => (
  <div className="grid gap-6 md:grid-cols-3">
    {(["freeze", "gloop", "bomb"] as const).map((p, i) => (
      <Reveal key={p} delay={i * 120}>
        <PowerUpCard powerUp={p} />
      </Reveal>
    ))}
  </div>
)

const PowerUpCard = ({ powerUp }: { powerUp: PowerUp }) => {
  const { name, icon: Icon, bg, color, does, clear } = POWER_UP_STYLES[powerUp]
  // Bumped by "Hit me again" so the effect remounts fresh.
  const [round, setRound] = useState(0)
  const [cleared, setCleared] = useState(false)
  const again = () => {
    setCleared(false)
    setRound((r) => r + 1)
  }
  return (
    <article className="group flex h-full flex-col gap-5 rounded-3xl border bg-card/60 p-5 backdrop-blur-sm transition-colors hover:border-white/20">
      <header className="flex items-start gap-3">
        <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl text-white shadow-lg", bg)}>
          <Icon className="size-6" />
        </span>
        <div>
          <h3 className="text-xl font-black">{name}</h3>
          <p className="text-sm text-muted-foreground">{does}.</p>
        </div>
      </header>
      <MiniPhone key={round}>
        {powerUp === "freeze" && <FreezeDemo onCleared={() => setCleared(true)} />}
        {powerUp === "gloop" && <GloopDemo onCleared={() => setCleared(true)} />}
        {powerUp === "bomb" && <BombDemo onCleared={() => setCleared(true)} />}
      </MiniPhone>
      <footer className="mt-auto flex min-h-11 items-center justify-between gap-3 text-sm">
        <p className={cn("font-semibold", color)}>
          <span className="text-muted-foreground">Try it: </span>
          {clear.toLowerCase()}.
        </p>
        <button
          type="button"
          onClick={again}
          className={cn(
            "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 font-semibold transition-all hover:bg-white/10",
            cleared ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        >
          <RotateCcw className="size-4" /> Again
        </button>
      </footer>
    </article>
  )
}

const MiniPhone = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto w-full max-w-64 rounded-[2.25rem] border-4 select-none border-zinc-700 bg-zinc-950 p-2 shadow-2xl shadow-black/50">
    <div className="relative h-80 overflow-hidden rounded-[1.75rem] bg-zinc-900">
      <div className="absolute top-2 left-1/2 z-30 h-1.5 w-16 -translate-x-1/2 rounded-full bg-zinc-950" />
      {children}
    </div>
  </div>
)

/** The answer buttons under each effect; once it's cleared you can answer, and a pick is final. */
const Answers = ({ live, children }: { live: boolean; children?: (i: number) => ReactNode }) => {
  const [picked, setPicked] = useState<number>()
  return (
    <div className="flex h-full flex-col gap-2 p-3 pt-6">
      <p className="px-1 pb-1 text-center text-xs font-semibold text-zinc-400">Capital of Portugal?</p>
      <div className="grid flex-1 grid-cols-2 gap-2">
        {OPTIONS.map((label, i) => {
          const { bg, icon: Icon } = optionStyle(i)
          return (
            <div key={label} className="relative">
              <button
                type="button"
                disabled={!live || picked !== undefined}
                onClick={() => setPicked(i)}
                className={cn(
                  "flex size-full flex-col items-center justify-center gap-1.5 rounded-2xl text-sm font-bold text-white transition-all disabled:cursor-default",
                  bg,
                  picked !== undefined && picked !== i && "opacity-30",
                  picked === i && "ring-4 ring-white",
                )}
              >
                {picked === i ? <Check className="size-7" strokeWidth={3} /> : <Icon className="size-7 fill-white" />}
                {label}
              </button>
              {children?.(i)}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Shown for a moment after an effect clears, like in the game, then gets out of the way. */
const ClearedFlash = () => (
  <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center motion-safe:animate-out motion-safe:fade-out motion-safe:fill-mode-forwards motion-safe:delay-500 motion-safe:duration-300">
    <span className="rounded-full bg-white px-4 py-1.5 text-lg font-black text-zinc-950 shadow-xl motion-safe:animate-pop">
      Cleared!
    </span>
  </div>
)

const FreezeDemo = ({ onCleared }: { onCleared: () => void }) => {
  const [taps, setTaps] = useState(0)
  const done = taps >= FREEZE_TAPS
  const cracks = useMemo(
    () =>
      Array.from({ length: FREEZE_TAPS }, () => {
        const x = 15 + Math.random() * 70
        const y = 15 + Math.random() * 70
        return Array.from({ length: 4 }, () => [x + (Math.random() - 0.5) * 55, y + (Math.random() - 0.5) * 55])
          .map(([px, py]) => `M${x},${y} L${px},${py}`)
          .join(" ")
      }),
    [],
  )
  return (
    <>
      <Answers live={done} />
      {done ? (
        <ClearedFlash />
      ) : (
        <button
          type="button"
          aria-label={`Frozen. Tap ${FREEZE_TAPS - taps} more times to break the ice`}
          onClick={() => {
            setTaps(taps + 1)
            if (taps + 1 >= FREEZE_TAPS) onCleared()
          }}
          className="absolute inset-0 z-10 flex touch-manipulation flex-col items-center justify-center gap-3 bg-gradient-to-br from-sky-100/95 via-cyan-200/90 to-sky-300/95 text-sky-950 backdrop-blur-md transition-transform active:scale-[0.98]"
        >
          <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {cracks.slice(0, taps).map((d, i) => (
              <path key={i} d={d} stroke="white" strokeWidth="1.5" fill="none" vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          <Snowflake className="size-16 motion-safe:animate-spin motion-safe:[animation-duration:6s]" />
          <p className="text-xl font-black">Ana froze you!</p>
          <p className="font-semibold tabular-nums">Tap to break the ice · {FREEZE_TAPS - taps}</p>
        </button>
      )}
    </>
  )
}

const BombDemo = ({ onCleared }: { onCleared: () => void }) => {
  const [defused, setDefused] = useState<number[]>([])
  const bombed = [0, 3]
  const done = bombed.every((i) => defused.includes(i))
  const defuse = (i: number) => {
    const next = [...defused, i]
    setDefused(next)
    if (bombed.every((b) => next.includes(b))) onCleared()
  }
  return (
    <>
      <Answers live>
        {(i) =>
          bombed.includes(i) &&
          !defused.includes(i) && (
            <BombCover label="Bomb. Tap 3 times to defuse" onDefused={() => defuse(i)} />
          )
        }
      </Answers>
      {done && <ClearedFlash />}
    </>
  )
}

const BRUSH = 30
const DONE_BELOW = 0.3

/** The game's gloop, sized to the little phone instead of the window. */
const GloopDemo = ({ onCleared }: { onCleared: () => void }) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const strokes = useRef(0)
  const wiped = useRef(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const c = canvas.current
    const ctx = c?.getContext("2d")
    if (!c || !ctx) return
    c.width = c.clientWidth
    c.height = c.clientHeight
    ctx.fillStyle = "#4d7c0f"
    ctx.fillRect(0, 0, c.width, c.height)
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = ["#65a30d", "#84cc16", "#3f6212"][i % 3]!
      ctx.beginPath()
      ctx.arc(Math.random() * c.width, Math.random() * c.height, 14 + Math.random() * 40, 0, Math.PI * 2)
      ctx.fill()
    }
    // Drips off the top edge.
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = "#65a30d"
      const x = 10 + Math.random() * (c.width - 20)
      ctx.beginPath()
      ctx.roundRect(x, -10, 8 + Math.random() * 8, 50 + Math.random() * 90, 8)
      ctx.fill()
    }
    ctx.fillStyle = "#ecfccb"
    ctx.textAlign = "center"
    ctx.font = "900 20px 'Geist Variable', system-ui"
    ctx.fillText("Cleo glooped you!", c.width / 2, c.height / 2 - 6)
    ctx.font = "600 15px 'Geist Variable', system-ui"
    ctx.fillText("Swipe it off!", c.width / 2, c.height / 2 + 18)
  }, [])

  const remaining = () => {
    const c = canvas.current
    const ctx = c?.getContext("2d")
    if (!c || !ctx) return 0
    const { data } = ctx.getImageData(0, 0, c.width, c.height)
    let left = 0
    let samples = 0
    for (let i = 3; i < data.length; i += 4 * 53) {
      samples++
      if (data[i]! > 0) left++
    }
    return left / samples
  }

  const wipe = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvas.current
    const ctx = c?.getContext("2d")
    if (!c || !ctx) return
    const r = c.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    ctx.globalCompositeOperation = "destination-out"
    ctx.lineWidth = BRUSH * 2
    ctx.lineCap = "round"
    ctx.beginPath()
    ctx.moveTo(last.current?.x ?? x, last.current?.y ?? y)
    ctx.lineTo(x, y)
    ctx.stroke()
    last.current = { x, y }
    if (++strokes.current % 6 === 0 && remaining() < DONE_BELOW) wiped.current = true
  }

  const lift = () => {
    last.current = null
    if (wiped.current && !done) {
      setDone(true)
      onCleared()
    }
  }

  return (
    <>
      <Answers live={done} />
      {done ? (
        <ClearedFlash />
      ) : (
        <canvas
          ref={canvas}
          role="img"
          aria-label="Glooped. Swipe to wipe it off"
          className="absolute inset-0 z-10 size-full cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            last.current = null
            wipe(e)
          }}
          onPointerMove={(e) => e.buttons > 0 && wipe(e)}
          onPointerUp={lift}
          onPointerCancel={lift}
        />
      )}
    </>
  )
}
