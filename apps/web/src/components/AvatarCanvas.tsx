import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Camera, Eraser } from "lucide-react"
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react"
import { SelfieCamera, canUseCamera } from "./SelfieCamera"

const SIZE = 256
const BACKGROUND = "#ffffff"
const COLORS = ["#111111", "#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ec4899", "#8b5a2b"]
const BRUSHES = [6, 14]

export interface AvatarCanvasHandle {
  /**
   * The avatar, or null if nothing has been drawn or snapped yet. Drawings are
   * PNG; anything with a selfie in it is JPEG, which is far smaller for photos.
   */
  toImage: () => Promise<Blob | null>
}

export const AvatarCanvas = ({ ref, onDrawn }: { ref: Ref<AvatarCanvasHandle>; onDrawn?: () => void }) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [color, setColor] = useState(COLORS[0]!)
  const [brush, setBrush] = useState(BRUSHES[0]!)
  const [drawn, setDrawn] = useState(false)
  const [hasPhoto, setHasPhoto] = useState(false)
  const [camera, setCamera] = useState(false)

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
          className="aspect-square w-full touch-none rounded-xl bg-white shadow-inner"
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
        {camera && <SelfieCamera onSnap={snap} onCancel={() => setCamera(false)} />}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Color ${c}`}
            onClick={() => setColor(c)}
            className={cn("size-8 rounded-full border-2 border-transparent", color === c && "border-foreground")}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
      <div className="flex items-center gap-2">
        {BRUSHES.map((b) => (
          <Button
            key={b}
            type="button"
            size="sm"
            variant={brush === b ? "default" : "outline"}
            onClick={() => setBrush(b)}
          >
            {b === BRUSHES[0] ? "Thin" : "Thick"}
          </Button>
        ))}
        {canUseCamera() && (
          <Button type="button" size="sm" variant="secondary" className="ml-auto" onClick={() => setCamera(true)}>
            <Camera /> Selfie
          </Button>
        )}
        <Button type="button" size="sm" variant="ghost" className={cn(!canUseCamera() && "ml-auto")} onClick={clear}>
          <Eraser /> Clear
        </Button>
      </div>
    </div>
  )
}
