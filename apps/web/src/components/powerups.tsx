import { BOMB_TAPS, FREEZE_TAPS, type Attack, type PlayerId, type PowerUp } from "@kif/protocol"
import { Bomb, Droplets, Snowflake, type LucideIcon } from "lucide-react"

export const POWER_UP_STYLES: Record<
  PowerUp,
  {
    name: string
    verb: string
    icon: LucideIcon
    color: string
    bg: string
    /** What it does to the target, for first-timers choosing one. */
    does: string
    /** How the target gets rid of it. */
    clear: string
  }
> = {
  freeze: {
    name: "Freeze",
    verb: "froze",
    icon: Snowflake,
    color: "text-sky-300",
    bg: "bg-sky-500",
    does: "Ices over their whole screen",
    clear: `Tap ${FREEZE_TAPS} times to break the ice`,
  },
  gloop: {
    name: "Gloop",
    verb: "glooped",
    icon: Droplets,
    color: "text-lime-300",
    bg: "bg-lime-600",
    does: "Splats goo over their screen",
    clear: "Swipe the goo off",
  },
  bomb: {
    name: "Bomb",
    verb: "bombed",
    icon: Bomb,
    color: "text-orange-300",
    bg: "bg-orange-600",
    does: "Drops bombs on their answers",
    clear: `Tap each bomb ${BOMB_TAPS} times to defuse it`,
  },
}

export const PowerUpIcon = ({ powerUp, className = "size-6" }: { powerUp: PowerUp; className?: string }) => {
  const { icon: Icon, color } = POWER_UP_STYLES[powerUp]
  return <Icon className={`${color} ${className}`} />
}

/** Attacks grouped by attacker → target, most hits first, for the round recap. */
export const attackPairs = (attacks: readonly Attack[]) => {
  const pairs = new Map<string, { from: PlayerId; target: PlayerId; effects: PowerUp[] }>()
  for (const a of attacks) {
    const key = `${a.from}>${a.target}`
    const pair = pairs.get(key) ?? { from: a.from, target: a.target, effects: [] }
    pair.effects.push(a.effect)
    pairs.set(key, pair)
  }
  return [...pairs.values()].sort((a, b) => b.effects.length - a.effects.length)
}

/** The player hit most often, if anyone was hit more than once. */
export const mostHit = (attacks: readonly Attack[]) => {
  const counts = new Map<PlayerId, number>()
  for (const a of attacks) counts.set(a.target, (counts.get(a.target) ?? 0) + 1)
  const [top] = [...counts.entries()].sort((a, b) => b[1] - a[1])
  return top && top[1] > 1 ? { playerId: top[0], hits: top[1] } : undefined
}
