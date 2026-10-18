import { cn } from "@/lib/utils"
import { useServerNow } from "@/room"
import { useState } from "react"

/** Seconds left and a shrinking bar, measured against the server-time deadline. */
export const TimerBar = ({ deadline, offset, className }: { deadline: number; offset: number; className?: string }) => {
  const now = useServerNow(offset, true)
  // The total is whatever was left when this deadline first showed up.
  const [total] = useState(() => Math.max(1, deadline - (Date.now() + offset)))
  const left = Math.max(0, deadline - now)
  const urgent = left <= Math.min(5_000, total / 3)
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-[width] duration-100 ease-linear", urgent ? "bg-rose-500" : "bg-amber-400")}
          style={{ width: `${Math.min(100, (left / total) * 100)}%` }}
        />
      </div>
      <span className={cn("w-10 text-right font-mono text-xl font-bold tabular-nums", urgent && "text-rose-500")}>
        {Math.ceil(left / 1000)}
      </span>
    </div>
  )
}
