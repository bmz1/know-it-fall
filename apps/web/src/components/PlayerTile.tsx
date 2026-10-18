import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { avatarUrl } from "@/room"
import type { PlayerSummary } from "@kif/protocol"
import { Crown, WifiOff } from "lucide-react"

export const PlayerTile = ({
  player,
  size = "md",
  showReady = true,
}: {
  player: PlayerSummary
  size?: "md" | "lg"
  showReady?: boolean
}) => (
  <div className={cn("flex flex-col items-center gap-2", !player.connected && "opacity-40")}>
    <div className="relative">
      <img
        src={avatarUrl(player.avatarKey)}
        alt=""
        className={cn("rounded-2xl bg-white object-cover shadow-lg", size === "lg" ? "size-36" : "size-16")}
      />
      {player.vip && (
        <Crown className="absolute -top-3 -right-3 size-7 rotate-12 fill-amber-400 text-amber-500" aria-label="VIP" />
      )}
      {!player.connected && <WifiOff className="absolute -bottom-2 -right-2 size-6" aria-label="Disconnected" />}
    </div>
    <span className={cn("max-w-full truncate font-semibold", size === "lg" ? "text-2xl" : "text-sm")}>{player.name}</span>
    {showReady && (
      <Badge
        variant={player.ready ? "default" : "outline"}
        className={cn(player.ready && "bg-emerald-500 text-white", size === "lg" && "text-base")}
      >
        {player.ready ? "Ready" : "Not ready"}
      </Badge>
    )}
  </div>
)
