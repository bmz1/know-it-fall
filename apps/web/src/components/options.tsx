import { Circle, Diamond, Square, Triangle, type LucideIcon } from "lucide-react"

/** Each answer slot keeps one color and shape on the TV and on phones. */
export const OPTION_STYLES: readonly { bg: string; icon: LucideIcon }[] = [
  { bg: "bg-rose-600", icon: Triangle },
  { bg: "bg-sky-600", icon: Diamond },
  { bg: "bg-amber-500", icon: Circle },
  { bg: "bg-emerald-600", icon: Square },
]

export const optionStyle = (i: number) => OPTION_STYLES[i % OPTION_STYLES.length]!
