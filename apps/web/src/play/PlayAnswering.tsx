import { optionStyle } from "@/components/options"
import { TimerBar } from "@/components/TimerBar"
import { cn } from "@/lib/utils"
import type { ClientMsg, Hit, PlayerStage, PlayerSummary, PowerUp } from "@kif/protocol"
import { Check, ShieldCheck, Tv } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { BombCover, bombedOptions } from "./effects/BombCover"
import { Freeze } from "./effects/Freeze"
import { Gloop } from "./effects/Gloop"
import { useCleared } from "./effects/useCleared"
import { NumberInput } from "./NumberInput"

type Answering = Extract<PlayerStage, { _tag: "Answering" }>

/** After an effect goes away, taps are ignored this long, so a tap aimed at the effect can't land on an answer. */
const SHIELD_MS = 600

/** A short window in which taps on the answers do nothing; raise it whenever an effect clears. */
const useShield = () => {
  const [up, setUp] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const raise = useCallback(() => {
    setUp(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setUp(false), SHIELD_MS)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  return [up, raise] as const
}

/** Who hit me with each kind of power-up, e.g. "Alice & Bob". Each kind applies once however many sent it. */
const attackers = (hits: readonly Hit[], players: readonly PlayerSummary[]) => {
  const names = new Map<PowerUp, string[]>()
  for (const h of hits) {
    const name = players.find((p) => p.id === h.from)?.name ?? "Someone"
    names.set(h.effect, [...(names.get(h.effect) ?? []), name])
  }
  return new Map([...names].map(([effect, list]) => [effect, list.join(" & ")]))
}

export const PlayAnswering = (props: {
  stage: Answering
  me: PlayerSummary
  players: readonly PlayerSummary[]
  offset: number
  send: (msg: ClientMsg) => void
}) => (
  // Remount per question so effect and bomb state never carry over.
  <AnsweringScreen key={props.stage.question.id} {...props} />
)

const AnsweringScreen = ({
  stage,
  me,
  players,
  offset,
  send,
}: {
  stage: Answering
  me: PlayerSummary
  players: readonly PlayerSummary[]
  offset: number
  send: (msg: ClientMsg) => void
}) => {
  const { question, answer, hits } = stage
  const [shielded, shield] = useShield()
  // Stable, so the number input's send-when-still timer isn't restarted by every view update.
  const sendGuess = useCallback(
    (value: number) => send({ _tag: "Answer", questionId: question.id, value: { _tag: "Guess", value } }),
    [send, question.id],
  )
  const from = attackers(hits, players)
  // Every hit lands when answering opens, so they all clear by the same time.
  const clearBy = hits[0]?.clearBy ?? 0
  const bomber = from.get("bomb")
  // Bombs on a choice question with 3+ options cover two options; otherwise the whole input.
  const bombSlots =
    bomber && question.options.length > 2 ? bombedOptions(`${question.id}:${me.id}`, question.options.length) : []
  const coverAll = bomber !== undefined && bombSlots.length === 0
  // Effects that run out on their own clear just like ones the player clears.
  const [expired] = useCleared(clearBy, offset)
  useEffect(() => {
    if (expired && hits.length > 0) shield()
  }, [expired, hits.length, shield])

  return (
    <div className="flex flex-1 flex-col gap-4">
      <TimerBar deadline={stage.deadline} offset={offset} />
      <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {question.category} · {question.index + 1}/{question.count}
      </p>
      <p className="text-lg font-semibold text-balance">{question.prompt}</p>
      {/* Pictures only show on the TV, so phones stay quick to answer on. */}
      {question.image && (
        <p className="flex items-center gap-2 font-semibold text-amber-400">
          <Tv className="size-5" /> Look at the TV for the picture
        </p>
      )}
      {bomber && !expired && (
        <p className="font-semibold text-orange-300">{bomber} bombed you! Tap the bombs to defuse them.</p>
      )}
      <Bombable clearBy={clearBy} active={coverAll} offset={offset} onDefused={shield}>
        {question.range ? (
          <NumberInput
            range={question.range}
            sent={answer?._tag === "Guess" ? answer.value : undefined}
            onAnswer={sendGuess}
          />
        ) : (
          <ChoiceButtons
            stage={stage}
            bombSlots={bombSlots}
            clearBy={clearBy}
            offset={offset}
            onDefused={shield}
            send={send}
          />
        )}
      </Bombable>
      {/* Gloop first so the ice sits on top: break the ice, then wipe the goo. */}
      {from.has("gloop") && (
        <ScreenEffect effect="gloop" from={from.get("gloop")!} clearBy={clearBy} offset={offset} onCleared={shield} />
      )}
      {from.has("freeze") && (
        <ScreenEffect effect="freeze" from={from.get("freeze")!} clearBy={clearBy} offset={offset} onCleared={shield} />
      )}
      {shielded && (
        <div className="fixed inset-0 z-30 grid place-items-center" aria-hidden>
          <span className="animate-in zoom-in-75 fade-in flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2 text-xl font-black text-white shadow-lg">
            <ShieldCheck className="size-6" /> Cleared!
          </span>
        </div>
      )}
    </div>
  )
}

/** Freeze and gloop cover the whole screen until cleared. */
const ScreenEffect = ({
  effect,
  from,
  clearBy,
  offset,
  onCleared,
}: {
  effect: "freeze" | "gloop"
  from: string
  clearBy: number
  offset: number
  onCleared: () => void
}) => {
  const [cleared, clear] = useCleared(clearBy, offset)
  if (cleared) return null
  const done = () => {
    clear()
    onCleared()
  }
  return effect === "freeze" ? <Freeze from={from} onCleared={done} /> : <Gloop from={from} onCleared={done} />
}

/** For T/F, closest number and 2-option MC, one bomb covers the whole input. */
const Bombable = ({
  clearBy,
  active,
  offset,
  onDefused,
  children,
}: {
  clearBy: number
  active: boolean
  offset: number
  onDefused: () => void
  children: React.ReactNode
}) => {
  const [cleared, clear] = useCleared(clearBy, offset)
  return (
    <div className="relative flex flex-1 flex-col gap-3">
      {children}
      {active && !cleared && (
        <BombCover
          label="Bomb over your answers. Tap 3 times to defuse"
          onDefused={() => {
            clear()
            onDefused()
          }}
        />
      )}
    </div>
  )
}

/** One tap answers; tapping another option changes it until time's up. */
const ChoiceButtons = ({
  stage: { question, answer },
  bombSlots,
  clearBy,
  offset,
  onDefused,
  send,
}: {
  stage: Answering
  bombSlots: number[]
  clearBy: number
  offset: number
  onDefused: () => void
  send: (msg: ClientMsg) => void
}) => {
  const [defused, setDefused] = useState<number[]>([])
  // Shown straight away; the server's copy catches up a moment later.
  const [selected, setSelected] = useState(answer?._tag === "Choice" ? answer.index : undefined)
  const [expired] = useCleared(clearBy, offset)
  const bombed = (i: number) => bombSlots.includes(i) && !defused.includes(i) && !expired

  const tap = (index: number) => {
    if (selected === index) return
    setSelected(index)
    send({ _tag: "Answer", questionId: question.id, value: { _tag: "Choice", index } })
  }

  return (
    <>
      {selected === undefined ? (
        <p className="font-semibold text-muted-foreground">Tap your answer</p>
      ) : (
        <p className="flex items-center gap-2 font-semibold text-emerald-400">
          <Check className="size-4" /> Sent. Tap another to change it
        </p>
      )}
      <div className={cn("grid flex-1 gap-3", question.options.length > 2 ? "grid-cols-2" : "grid-cols-1")}>
        {question.options.map((option, i) => {
          const { bg, icon: Icon } = optionStyle(i)
          const isSelected = selected === i
          return (
            <div key={i} className="relative flex">
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => tap(i)}
                className={cn(
                  "relative flex min-h-28 flex-1 flex-col items-center justify-center gap-2 rounded-2xl p-3 text-lg font-bold text-white transition active:scale-95",
                  bg,
                  selected !== undefined && !isSelected && "opacity-50",
                  isSelected && "ring-4 ring-white ring-offset-4 ring-offset-background",
                )}
              >
                {isSelected && (
                  <span className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-white text-black">
                    <Check className="size-5" strokeWidth={3} />
                  </span>
                )}
                <Icon className="size-8 fill-white/30" />
                {option}
              </button>
              {bombed(i) && (
                <BombCover
                  label={`Bomb on ${option}. Tap 3 times to defuse`}
                  onDefused={() => {
                    setDefused((d) => [...d, i])
                    onDefused()
                  }}
                />
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
