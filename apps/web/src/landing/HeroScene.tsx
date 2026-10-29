import { optionStyle } from "@/components/options"
import { POWER_UP_STYLES } from "@/components/powerups"
import { cn } from "@/lib/utils"
import { Check, Crown, Snowflake } from "lucide-react"
import { useEffect, useState } from "react"
import { prefersReducedMotion, useInView } from "./motion"

/** The loop the hero acts out: a question, someone gets hit, the answer lands. */
const PHASES = ["question", "strike", "reveal"] as const
type Phase = (typeof PHASES)[number]
const PHASE_MS: Record<Phase, number> = { question: 3200, strike: 3000, reveal: 3400 }

const OPTIONS = ["Jupiter", "Saturn", "Uranus", "Neptune"]
const CORRECT = 1

const SCORES = [
  { name: "Ana", delta: 1500, bg: "bg-rose-500" },
  { name: "Dani", delta: 1300, bg: "bg-sky-500" },
  { name: "Bob", delta: 0, bg: "bg-emerald-500" },
]

/** Runs the phase loop while visible; parked on the strike for anyone who'd rather not see motion. */
const usePhase = (active: boolean) => {
  const [i, setI] = useState(0)
  const [cycle, setCycle] = useState(0)
  useEffect(() => {
    if (prefersReducedMotion()) return setI(1)
    if (!active) return
    const t = setTimeout(() => {
      setI((i + 1) % PHASES.length)
      if (i === PHASES.length - 1) setCycle((c) => c + 1)
    }, PHASE_MS[PHASES[i]!])
    return () => clearTimeout(t)
  }, [i, active])
  return { phase: PHASES[i]!, cycle }
}

/** A TV and two phones acting out one question, so the page shows the game instead of describing it. */
export const HeroScene = () => {
  const [ref, inView] = useInView<HTMLDivElement>()
  const { phase, cycle } = usePhase(inView)
  const hit = phase !== "question"

  return (
    <div ref={ref} aria-hidden className="relative mx-auto w-full max-w-xl pb-20 select-none md:pb-24">
      {/* Glow so the TV sits in light rather than on the page. */}
      <div className="absolute inset-x-8 top-6 -z-10 h-3/4 rounded-full bg-gradient-to-r from-rose-600/30 via-amber-400/25 to-sky-600/30 blur-3xl" />

      <Tv phase={phase} cycle={cycle} />

      <Phone className="bottom-0 -left-1 -rotate-[8deg] sm:-left-4 motion-safe:animate-float">
        <PhoneOptions picked={phase === "reveal" ? CORRECT : undefined} />
        <Overlay show={hit && phase !== "reveal"}>
          <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-lime-500 via-lime-600 to-lime-800">
            <Goo />
            <p className="relative text-center text-[0.7rem] leading-tight font-black text-lime-50">
              Cleo glooped
              <br />
              you!
            </p>
          </div>
        </Overlay>
      </Phone>

      <Phone className="-right-1 -bottom-3 rotate-[7deg] sm:-right-4 motion-safe:animate-float motion-safe:[animation-delay:-2s]">
        <PhoneOptions picked={phase === "reveal" ? 0 : undefined} />
        <Overlay show={hit && phase !== "reveal"}>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-sky-100 via-cyan-200 to-sky-300 text-sky-950">
            <Snowflake className="size-8 motion-safe:animate-spin motion-safe:[animation-duration:6s]" />
            <p className="text-center text-[0.7rem] leading-tight font-black">
              Ana froze
              <br />
              you!
            </p>
            <p className="text-[0.55rem] font-semibold">Tap · 10</p>
          </div>
        </Overlay>
      </Phone>
    </div>
  )
}

const Tv = ({ phase, cycle }: { phase: Phase; cycle: number }) => (
  <div className="relative">
    <div className="relative aspect-video overflow-hidden rounded-[1.25rem] border-[6px] border-zinc-800 bg-zinc-950 shadow-2xl shadow-black/60 ring-1 ring-white/10 sm:rounded-[1.75rem] sm:border-8">
      <div className="absolute inset-0 bg-radial-[at_50%_0%] from-zinc-800/70 to-transparent to-70%" />
      <div className="relative flex h-full flex-col gap-[3%] p-[4%]">
        <div className="flex items-center justify-between text-[clamp(0.5rem,1.6vw,0.8rem)] font-semibold text-zinc-400">
          <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-zinc-200">Space · Question 3 of 6</span>
          <span className="flex items-center gap-1 text-amber-300">
            <Crown className="size-[1.2em]" /> Ana leads
          </span>
        </div>
        <p className="text-[clamp(0.85rem,3.2vw,1.6rem)] leading-tight font-black text-balance text-white">
          Which planet has the most moons?
        </p>
        <div className="grid flex-1 grid-cols-2 gap-[2.5%]">
          {OPTIONS.map((label, i) => {
            const { bg, icon: Icon } = optionStyle(i)
            const dim = phase === "reveal" && i !== CORRECT
            return (
              <div
                key={label}
                className={cn(
                  "flex items-center gap-[6%] rounded-lg px-[5%] text-[clamp(0.6rem,2vw,1rem)] font-bold text-white transition-all duration-500 sm:rounded-xl",
                  bg,
                  dim && "scale-95 opacity-25",
                  phase === "reveal" && i === CORRECT && "ring-4 ring-white",
                )}
              >
                <Icon className="size-[1.3em] shrink-0 fill-white" />
                <span className="truncate">{label}</span>
                {phase === "reveal" && i === CORRECT && <Check className="ml-auto size-[1.4em]" strokeWidth={3} />}
              </div>
            )
          })}
        </div>
        <div className="h-[3%] min-h-1 overflow-hidden rounded-full bg-zinc-800">
          {phase !== "reveal" && (
            <div
              key={cycle}
              className="h-full origin-left rounded-full bg-amber-400 motion-safe:animate-[shrink_9s_linear_forwards]"
            />
          )}
        </div>
      </div>

      {/* The strike: who hit whom, over the question. */}
      <div
        className={cn(
          "absolute inset-x-[6%] top-[36%] flex flex-col gap-[0.4em] text-[clamp(0.55rem,1.9vw,0.95rem)]",
          phase !== "strike" && "pointer-events-none",
        )}
      >
        <StrikeLine from="Ana" effect="freeze" target="Bob" show={phase === "strike"} />
        <StrikeLine from="Cleo" effect="gloop" target="Ana" show={phase === "strike"} delayMs={450} />
      </div>

      {/* The deltas at the end of the reveal. */}
      <div
        className={cn(
          "absolute right-[4%] bottom-[10%] flex flex-col items-end gap-1 transition-all duration-500",
          phase === "reveal" ? "translate-y-0 opacity-100 delay-700" : "translate-y-2 opacity-0",
        )}
      >
        {SCORES.filter((s) => s.delta > 0).map((s) => (
          <span
            key={s.name}
            className="flex items-center gap-1.5 rounded-full bg-zinc-950/90 px-2 py-0.5 text-[clamp(0.5rem,1.6vw,0.8rem)] font-bold text-white ring-1 ring-white/15"
          >
            <span className={cn("size-[1em] rounded-full", s.bg)} />
            {s.name} <span className="text-emerald-400">+{s.delta}</span>
          </span>
        ))}
      </div>
    </div>
    {/* Stand */}
    <div className="mx-auto h-3 w-1/4 rounded-b-lg bg-zinc-800 sm:h-4" />
    <div className="mx-auto h-1.5 w-2/5 rounded-full bg-zinc-800/80" />
  </div>
)

const StrikeLine = ({
  from,
  effect,
  target,
  show,
  delayMs = 0,
}: {
  from: string
  effect: "freeze" | "gloop"
  target: string
  show: boolean
  delayMs?: number
}) => {
  const { verb, icon: Icon, bg } = POWER_UP_STYLES[effect]
  return (
    <div
      style={{ transitionDelay: show ? `${delayMs}ms` : "0ms" }}
      className={cn(
        "flex items-center justify-center gap-[0.6em] rounded-xl bg-zinc-950/95 px-[0.8em] py-[0.5em] font-black text-white shadow-xl ring-1 ring-white/15 transition-all duration-300",
        show ? "translate-y-0 scale-100 opacity-100" : "translate-y-2 scale-95 opacity-0",
      )}
    >
      <span>{from}</span>
      <span className={cn("grid size-[1.8em] place-items-center rounded-full", bg)}>
        <Icon className="size-[1.1em]" />
      </span>
      <span className="font-semibold text-zinc-300">{verb}</span>
      <span>{target}</span>
    </div>
  )
}

const Phone = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <div
    className={cn(
      "absolute w-[17%] min-w-18 rounded-[1.1rem] border-[3px] border-zinc-700 bg-zinc-950 p-1 shadow-2xl shadow-black/70 ring-1 ring-white/10",
      className,
    )}
  >
    <div className="relative aspect-[9/17] overflow-hidden rounded-[0.8rem] bg-zinc-900">
      <div className="absolute top-1 left-1/2 z-20 h-1 w-1/3 -translate-x-1/2 rounded-full bg-zinc-950" />
      {children}
    </div>
  </div>
)

const PhoneOptions = ({ picked }: { picked: number | undefined }) => (
  <div className="grid h-full grid-cols-1 gap-1 p-1.5 pt-3.5">
    {OPTIONS.map((label, i) => {
      const { bg, icon: Icon } = optionStyle(i)
      return (
        <div
          key={label}
          className={cn(
            "grid place-items-center rounded-md transition-opacity duration-500",
            bg,
            picked !== undefined && picked !== i && "opacity-30",
            picked === i && "ring-2 ring-white",
          )}
        >
          <Icon className="size-3.5 fill-white text-white" />
        </div>
      )
    })}
  </div>
)

const Overlay = ({ show, children }: { show: boolean; children: React.ReactNode }) => (
  <div
    className={cn(
      "absolute inset-0 z-10 transition-all duration-300",
      show ? "scale-100 opacity-100" : "pointer-events-none scale-110 opacity-0",
    )}
  >
    {children}
  </div>
)

/** A few blobs and drips so the gloop reads as goo, not a green panel. */
const Goo = () => (
  <svg viewBox="0 0 90 170" className="absolute inset-0 size-full" preserveAspectRatio="none">
    <circle cx="15" cy="30" r="22" fill="#84cc16" />
    <circle cx="75" cy="60" r="26" fill="#65a30d" />
    <circle cx="30" cy="120" r="28" fill="#3f6212" />
    <circle cx="80" cy="145" r="20" fill="#84cc16" />
    <rect x="22" y="0" width="7" height="60" rx="3.5" fill="#65a30d" />
    <rect x="58" y="0" width="5" height="90" rx="2.5" fill="#84cc16" />
  </svg>
)
