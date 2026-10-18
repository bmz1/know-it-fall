import type { Status } from "@/room"

export const ConnectionBanner = ({ status }: { status: Status }) =>
  status === "open" ? null : (
    <div className="fixed inset-x-0 top-0 z-40 bg-destructive py-1 text-center text-sm font-medium text-white">
      {status === "connecting" ? "Connecting…" : "Connection lost, reconnecting…"}
    </div>
  )
