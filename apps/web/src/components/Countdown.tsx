import { useServerNow } from "@/room"

/** Full-screen 3-2-1 over whatever is below, driven by the server deadline. */
export const Countdown = ({ deadline, offset }: { deadline: number | undefined; offset: number }) => {
  const now = useServerNow(offset, deadline !== undefined)
  if (deadline === undefined) return null
  const left = Math.max(0, Math.ceil((deadline - now) / 1000))
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-4">
        <p className="text-xl font-semibold text-muted-foreground">Starting in</p>
        <p key={left} className="animate-in zoom-in-50 text-[30vmin] font-black leading-none tabular-nums">
          {left || "Go!"}
        </p>
      </div>
    </div>
  )
}
