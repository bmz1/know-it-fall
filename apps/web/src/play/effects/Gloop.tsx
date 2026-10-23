import { useEffect, useRef } from "react"

const BRUSH = 44
/** Cleared once this little of the goo is left. */
const DONE_BELOW = 0.25

/** Goo over the whole screen; swipe it off. */
export const Gloop = ({ from, onCleared }: { from: string; onCleared: () => void }) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const strokes = useRef(0)
  // Wiped enough; it clears when the finger lifts, so the rest of the swipe can't land on an answer.
  const wiped = useRef(false)

  useEffect(() => {
    const c = canvas.current
    const ctx = c?.getContext("2d")
    if (!c || !ctx) return
    c.width = window.innerWidth
    c.height = window.innerHeight
    ctx.fillStyle = "#4d7c0f"
    ctx.fillRect(0, 0, c.width, c.height)
    // Blobs and drips so it reads as goo, not a flat panel.
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = ["#65a30d", "#84cc16", "#3f6212"][i % 3]!
      ctx.beginPath()
      ctx.arc(Math.random() * c.width, Math.random() * c.height, 20 + Math.random() * 60, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = "#ecfccb"
    ctx.font = "bold 28px system-ui"
    ctx.textAlign = "center"
    ctx.fillText(`${from} glooped you!`, c.width / 2, c.height / 2 - 10)
    ctx.font = "600 20px system-ui"
    ctx.fillText("Swipe it off!", c.width / 2, c.height / 2 + 24)
  }, [from])

  const remaining = () => {
    const c = canvas.current
    const ctx = c?.getContext("2d")
    if (!c || !ctx) return 0
    const { data } = ctx.getImageData(0, 0, c.width, c.height)
    let left = 0
    let samples = 0
    for (let i = 3; i < data.length; i += 4 * 97) {
      samples++
      if (data[i]! > 0) left++
    }
    return left / samples
  }

  const wipe = (x: number, y: number) => {
    const ctx = canvas.current?.getContext("2d")
    if (!ctx) return
    ctx.globalCompositeOperation = "destination-out"
    ctx.lineWidth = BRUSH * 2
    ctx.lineCap = "round"
    ctx.beginPath()
    ctx.moveTo(last.current?.x ?? x, last.current?.y ?? y)
    ctx.lineTo(x, y)
    ctx.stroke()
    last.current = { x, y }
    if (++strokes.current % 8 === 0 && remaining() < DONE_BELOW) wiped.current = true
  }

  return (
    <canvas
      ref={canvas}
      aria-label={`Glooped by ${from}. Swipe to wipe it off`}
      className="animate-in fade-in fixed inset-0 z-40 size-full touch-none"
      onPointerDown={(e) => {
        last.current = null
        wipe(e.clientX, e.clientY)
      }}
      onPointerMove={(e) => e.buttons > 0 && wipe(e.clientX, e.clientY)}
      onPointerUp={() => {
        last.current = null
        if (wiped.current) onCleared()
      }}
      onPointerCancel={() => {
        last.current = null
        if (wiped.current) onCleared()
      }}
    />
  )
}
