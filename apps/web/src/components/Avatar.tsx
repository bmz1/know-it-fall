import { cn } from "@/lib/utils"
import { avatarUrl } from "@/room"
import type { PlayerSummary } from "@kif/protocol"

export const Avatar = ({ player, className }: { player: PlayerSummary; className?: string }) => (
  <img
    src={avatarUrl(player.avatarKey)}
    alt=""
    className={cn("rounded-xl bg-white object-cover", !player.connected && "opacity-40", className)}
  />
)
