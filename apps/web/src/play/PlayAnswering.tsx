import { optionStyle } from "@/components/options"
import { TimerBar } from "@/components/TimerBar"
import { cn } from "@/lib/utils"
import type { ClientMsg, Hit, PlayerStage, PlayerSummary, PowerUp } from "@kif/protocol"
import { Lock, Tv } from "lucide-react"
import { useState } from "react"
import { BombCover, bombedOptions } from "./effects/BombCover"
import { Freeze } from "./effects/Freeze"
import { Gloop } from "./effects/Gloop"
import { useCleared } from "./effects/useCleared"
import { NumberInput } from "./NumberInput"

type Answering = Extract<PlayerStage, { _tag: "Answering" }>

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
  const chosen = answer?._tag === "Choice" ? answer.index : undefined
  const from = attackers(hits, players)
  // Every hit lands when answering opens, so they all clear by the same time.
  const clearBy = hits[0]?.clearBy ?? 0
  const bomber = from.get("bomb")
  // Bombs on a choice question with 3+ options cover two options; otherwise the whole input.
  const bombSlots =
    bomber && question.options.length > 2 ? bombedOptions(`${question.id}:${me.id}`, question.options.length) : []
  const coverAll = bomber !== undefined && bombSlots.length === 0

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
      {bomber && !answer && (
        <p className="font-semibold text-orange-300">{bomber} bombed you! Tap the bombs to defuse them.</p>
      )}
      <Bombable clearBy={clearBy} active={coverAll && !answer} offset={offset}>
        {question.range ? (
          <NumberInput
            range={question.range}
            locked={answer?._tag === "Guess" ? answer.value : undefined}
            picked={stage.pick?._tag === "Guess" ? stage.pick.value : undefined}
            onPick={(value) => send({ _tag: "Pick", questionId: question.id, value: { _tag: "Guess", value } })}
            onSubmit={(value) => send({ _tag: "Answer", questionId: question.id, value: { _tag: "Guess", value } })}
          />
        ) : (
          <ChoiceButtons
            stage={stage}
            chosen={chosen}
            bombSlots={answer ? [] : bombSlots}
            clearBy={clearBy}
            offset={offset}
            send={send}
          />
        )}
      </Bombable>
      {/* Gloop first so the ice sits on top: break the ice, then wipe the goo. */}
      {!answer && from.has("gloop") && <ScreenEffect effect="gloop" from={from.get("gloop")!} clearBy={clearBy} offset={offset} />}
      {!answer && from.has("freeze") && <ScreenEffect effect="freeze" from={from.get("freeze")!} clearBy={clearBy} offset={offset} />}
    </div>
  )
}

/** Freeze and gloop cover the whole screen until cleared. */
const ScreenEffect = ({
  effect,
  from,
  clearBy,
  offset,
}: {
  effect: "freeze" | "gloop"
  from: string
  clearBy: number
  offset: number
}) => {
  const [cleared, clear] = useCleared(clearBy, offset)
  if (cleared) return null
  return effect === "freeze" ? <Freeze from={from} onCleared={clear} /> : <Gloop from={from} onCleared={clear} />
}

/** For T/F, closest number and 2-option MC, one bomb covers the whole input. */
const Bombable = ({
  clearBy,
  active,
  offset,
  children,
}: {
  clearBy: number
  active: boolean
  offset: number
  children: React.ReactNode
}) => {
  const [cleared, clear] = useCleared(clearBy, offset)
  return (
    <div className="relative flex flex-1 flex-col gap-3">
      {children}
      {active && !cleared && <BombCover label="Bomb over your answers. Tap 3 times to defuse" onDefused={clear} />}
    </div>
  )
}

/** First tap picks (still changeable, counts when time runs out); tapping the pick again locks it in. */
const ChoiceButtons = ({
  stage: { question, answer, pick },
  chosen,
  bombSlots,
  clearBy,
  offset,
  send,
}: {
  stage: Answering
  chosen: number | undefined
  bombSlots: number[]
  clearBy: number
  offset: number
  send: (msg: ClientMsg) => void
}) => {
  const [defused, setDefused] = useState<number[]>([])
  const [picked, setPicked] = useState(pick?._tag === "Choice" ? pick.index : undefined)
  const [expired] = useCleared(clearBy, offset)
  const bombed = (i: number) => bombSlots.includes(i) && !defused.includes(i) && !expired

  const tap = (index: number) => {
    const value = { _tag: "Choice", index } as const
    if (picked === index) return send({ _tag: "Answer", questionId: question.id, value })
    setPicked(index)
    send({ _tag: "Pick", questionId: question.id, value })
  }

  return (
    <>
      {answer ? (
        <p className="flex items-center gap-2 font-semibold text-emerald-400">
          <Lock className="size-4" /> Locked in. Watch the TV!
        </p>
      ) : (
        <p className={cn("font-semibold", picked === undefined ? "text-muted-foreground" : "text-orange-400")}>
          {picked === undefined ? "Tap to pick, tap again to lock in" : "Tap again to lock in, or pick another"}
        </p>
      )}
      <div className={cn("grid flex-1 gap-3", question.options.length > 2 ? "grid-cols-2" : "grid-cols-1")}>
        {question.options.map((option, i) => {
          const { bg, icon: Icon } = optionStyle(i)
          const isPicked = answer === undefined && picked === i
          return (
            <div key={i} className="relative flex">
              <button
                type="button"
                disabled={answer !== undefined}
                aria-pressed={isPicked || chosen === i}
                onClick={() => tap(i)}
                className={cn(
                  "relative flex min-h-28 flex-1 flex-col items-center justify-center gap-2 rounded-2xl p-3 text-lg font-bold text-white transition active:scale-95",
                  bg,
                  answer !== undefined && chosen !== i && "opacity-25",
                  isPicked && "ring-4 ring-orange-400 ring-offset-4 ring-offset-background",
                  chosen === i && "ring-4 ring-white ring-offset-4 ring-offset-background",
                )}
              >
                {chosen === i && <Lock className="absolute top-2 right-2 size-5" />}
                <Icon className="size-8 fill-white/30" />
                {option}
              </button>
              {bombed(i) && (
                <BombCover
                  label={`Bomb on ${option}. Tap 3 times to defuse`}
                  onDefused={() => setDefused((d) => [...d, i])}
                />
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
