import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"
import { useEffect, useRef, useState } from "react"

/** getUserMedia only exists in secure contexts: https, or localhost in dev. */
export const canUseCamera = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia

/** Front-camera preview laid over the avatar canvas, cropped square and mirrored. */
export const SelfieCamera = ({
  onSnap,
  onCancel,
  onUnavailable,
  cancelLabel = "Cancel",
}: {
  onSnap: (video: HTMLVideoElement) => void
  onCancel: () => void
  /** No camera, or permission refused; without it, the overlay explains and waits for Cancel. */
  onUnavailable?: () => void
  cancelLabel?: string
}) => {
  const video = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<"starting" | "live" | "denied">("starting")

  useEffect(() => {
    let stream: MediaStream | undefined
    let cancelled = false
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } }, audio: false })
      .then(async (s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        stream = s
        if (!video.current) return
        video.current.srcObject = s
        await video.current.play()
        setState("live")
      })
      .catch(() => {
        if (cancelled) return
        if (onUnavailable) onUnavailable()
        else setState("denied")
      })
    return () => {
      cancelled = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  return (
    <div className="absolute inset-0 flex flex-col overflow-hidden rounded-xl bg-black">
      <video ref={video} playsInline muted className="size-full -scale-x-100 object-cover" />
      {state === "starting" && <Loader2 className="absolute inset-0 m-auto size-10 animate-spin text-white" />}
      {state === "denied" && (
        <p className="absolute inset-0 grid place-items-center p-6 text-center text-white">
          No camera access. Allow it in your browser settings, or draw instead below.
        </p>
      )}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-3 bg-gradient-to-t from-black/70 p-3">
        <Button type="button" variant="ghost" className="h-12 text-white" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button
          type="button"
          className="h-12 px-8 text-lg font-bold"
          disabled={state !== "live"}
          onClick={() => video.current && onSnap(video.current)}
        >
          Snap
        </Button>
      </div>
    </div>
  )
}
