import type { PowerUp } from "@kif/protocol"
import { Bomb, Droplets, Snowflake, type LucideIcon } from "lucide-react"

export const POWER_UP_STYLES: Record<
  PowerUp,
  { name: string; verb: string; icon: LucideIcon; color: string; bg: string }
> = {
  freeze: { name: "Freeze", verb: "froze", icon: Snowflake, color: "text-sky-300", bg: "bg-sky-500" },
  gloop: { name: "Gloop", verb: "glooped", icon: Droplets, color: "text-lime-300", bg: "bg-lime-600" },
  bomb: { name: "Bomb", verb: "bombed", icon: Bomb, color: "text-orange-300", bg: "bg-orange-600" },
}

export const PowerUpIcon = ({ powerUp, className = "size-6" }: { powerUp: PowerUp; className?: string }) => {
  const { icon: Icon, color } = POWER_UP_STYLES[powerUp]
  return <Icon className={`${color} ${className}`} />
}
