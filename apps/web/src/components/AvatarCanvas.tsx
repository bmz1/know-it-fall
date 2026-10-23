import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Camera, RotateCcw, Shuffle } from "lucide-react"
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react"
import { SelfieCamera, canUseCamera } from "./SelfieCamera"

const SIZE = 256
const BACKGROUND = "#ffffff"
const COLORS = ["#111111", "#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ec4899", "#ffffff"]
const BRUSHES = [6, 14]
/** The answer colors (rose, sky, amber, emerald) for random avatars, so they match the game. */
const SURPRISE_COLORS = ["#e11d48", "#0284c7", "#f59e0b", "#059669"]

export interface AvatarCanvasHandle {
  /**
   * The avatar, or null if nothing has been drawn or snapped yet. Drawings are
   * PNG; anything with a selfie in it is JPEG, which is far smaller for photos.
   */
  toImage: () => Promise<Blob | null>
}

/** One of the four answer shapes, in white, filling most of the canvas. */
const drawShape = (c: CanvasRenderingContext2D, shape: number) => {
  const m = SIZE / 2
  const r = SIZE * 0.36
  c.fillStyle = "rgba(255,255,255,0.28)"
  c.beginPath()
  if (shape === 0) {
    c.moveTo(m, m - r)
    c.lineTo(m + r, m + r * 0.8)
    c.lineTo(m - r, m + r * 0.8)
  } else if (shape === 1) {
    c.moveTo(m, m - r)
    c.lineTo(m + r, m)
    c.lineTo(m, m + r)
    c.lineTo(m - r, m)
  } else if (shape === 2) {
    c.arc(m, m, r, 0, Math.PI * 2)
  } else {
    c.rect(m - r * 0.85, m - r * 0.85, r * 1.7, r * 1.7)
  }
  c.closePath()
  c.fill()
}

/**
 * The player's face for the TV: a selfie first (retake as often as you like,
 * doodle on top), or a drawing, or a random one for anyone in a hurry.
 */
export const AvatarCanvas = ({
  ref,
  initial,
  onDrawn,
}: {
  ref: Ref<AvatarCanvasHandle>
  /** Shown big on a random avatar. */
  initial: string
  onDrawn?: () => void
}) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [color, setColor] = useState(COLORS[0]!)
  const [brush, setBrush] = useState(BRUSHES[0]!)
  const [drawn, setDrawn] = useState(false)
  const [hasPhoto, setHasPhoto] = useState(false)
  // Selfies are the quickest way in, so the camera opens straight away where there is one.
  const [camera, setCamera] = useState(canUseCamera)
  // Set once the camera fails to start (none, or permission refused): drawing takes over.
  const [noCamera, setNoCamera] = useState(false)

  const ctx = () => canvas.current?.getContext("2d") ?? null

  const clear = () => {
    const c = ctx()
    if (!c) return
    c.fillStyle = BACKGROUND
    c.fillRect(0, 0, SIZE, SIZE)
    setDrawn(false)
    setHasPhoto(false)
  }

  const markDrawn = () => {
    if (drawn) return
    setDrawn(true)
    onDrawn?.()
  }

  /** Center-crops the video frame into the canvas, mirrored like the preview. */
  const snap = (video: HTMLVideoElement) => {
    const c = ctx()
    if (!c) return
    const side = Math.min(video.videoWidth, video.videoHeight)
    const sx = (video.videoWidth - side) / 2
    const sy = (video.videoHeight - side) / 2
    c.save()
    c.translate(SIZE, 0)
    c.scale(-1, 1)
    c.drawImage(video, sx, sy, side, side, 0, 0, SIZE, SIZE)
    c.restore()
    setHasPhoto(true)
    setCamera(false)
    markDrawn()
  }

  /** A random answer color and shape with the player's initial: never blocks anyone from joining. */
  const surprise = () => {
    const c = ctx()
    if (!c) return
    const pick = Math.floor(Math.random() * SURPRISE_COLORS.length)
    c.fillStyle = SURPRISE_COLORS[pick]!
    c.fillRect(0, 0, SIZE, SIZE)
    drawShape(c, Math.floor(Math.random() * 4))
    c.fillStyle = "#ffffff"
    c.font = `900 ${SIZE * 0.5}px system-ui, sans-serif`
    c.textAlign = "center"
    c.textBaseline = "middle"
    c.fillText((initial.trim()[0] ?? "?").toUpperCase(), SIZE / 2, SIZE / 2 + SIZE * 0.04)
    setHasPhoto(false)
    setCamera(false)
    markDrawn()
  }

  useEffect(clear, [])

  useImperativeHandle(ref, () => ({
    toImage: () =>
      new Promise((resolve) => {
        if (!drawn || !canvas.current) return resolve(null)
        if (hasPhoto) canvas.current.toBlob(resolve, "image/jpeg", 0.85)
        else canvas.current.toBlob(resolve, "image/png")
      }),
  }))

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: ((e.clientX - rect.left) / rect.width) * SIZE, y: ((e.clientY - rect.top) / rect.height) * SIZE }
  }

  const stroke = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const c = ctx()
    if (!c) return
    c.strokeStyle = color
    c.lineWidth = brush
    c.lineCap = "round"
    c.lineJoin = "round"
    c.beginPath()
    c.moveTo(from.x, from.y)
    c.lineTo(to.x, to.y)
    c.stroke()
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <canvas
          ref={canvas}
          width={SIZE}
          height={SIZE}
          aria-label="Draw your avatar"
          className="aspect-square w-full touch-none rounded-2xl bg-white shadow-inner"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            const p = point(e)
            last.current = p
            stroke(p, p)
            markDrawn()
          }}
          onPointerMove={(e) => {
            if (!last.current) return
            const p = point(e)
            stroke(last.current, p)
            last.current = p
          }}
          onPointerUp={() => (last.current = null)}
          onPointerCancel={() => (last.current = null)}
        />
        {!drawn && !camera && (
          <p className="pointer-events-none absolute inset-0 grid place-items-center text-xl font-bold text-neutral-400">
            Draw yourself here
          </p>
        )}
        {camera && (
          <SelfieCamera
            onSnap={snap}
            onCancel={() => setCamera(false)}
            onUnavailable={() => {
              setNoCamera(true)
              setCamera(false)
            }}
            cancelLabel="Draw instead"
          />
        )}
      </div>

      {!camera && (
        <>
          {noCamera && (
            <p className="text-sm text-muted-foreground">No camera here, so draw yourself or let us surprise you.</p>
          )}
          <div className="flex gap-2">
            {canUseCamera() && !noCamera && (
              <Button type="button" variant="secondary" className="h-11 flex-1" onClick={() => setCamera(true)}>
                <Camera /> {hasPhoto ? "Retake" : "Take a selfie"}
              </Button>
            )}
            <Button type="button" variant="secondary" className="h-11 flex-1" onClick={surprise}>
              <Shuffle /> Surprise me
            </Button>
          </div>
          <p className="text-sm font-semibold text-muted-foreground">
            {hasPhoto ? "Doodle on your photo" : "Draw with your finger"}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className={cn(
                  "size-9 rounded-full border-2 border-neutral-600",
                  color === c && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
                )}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            {BRUSHES.map((b) => (
              <Button
                key={b}
                type="button"
                variant={brush === b ? "default" : "outline"}
                className="h-10"
                onClick={() => setBrush(b)}
              >
                {b === BRUSHES[0] ? "Thin" : "Thick"}
              </Button>
            ))}
            {drawn && (
              <Button type="button" variant="ghost" className="ml-auto h-10" onClick={clear}>
                <RotateCcw /> Start over
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
