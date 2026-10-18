import { optionStyle } from "@/components/options"
import { TimerBar } from "@/components/TimerBar"
import { cn } from "@/lib/utils"
import type { ClientMsg, PlayerStage } from "@kif/protocol"
import { Lock } from "lucide-react"
import { NumberInput } from "./NumberInput"

type Answering = Extract<PlayerStage, { _tag: "Answering" }>

export const PlayAnswering = ({
  stage,
  offset,
  send,
}: {
  stage: Answering
  offset: number
  send: (msg: ClientMsg) => void
}) => {
  const { question, answer } = stage
  const chosen = answer?._tag === "Choice" ? answer.index : undefined

  return (
    <div className="flex flex-1 flex-col gap-4">
      <TimerBar key={question.id} deadline={stage.deadline} offset={offset} />
      <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {question.category} · {question.index + 1}/{question.count}
      </p>
      <p className="text-lg font-semibold text-balance">{question.prompt}</p>
      {question.range ? (
        <NumberInput
          key={`${question.id}-guess`}
          range={question.range}
          locked={answer?._tag === "Guess" ? answer.value : undefined}
          onSubmit={(value) => send({ _tag: "Answer", questionId: question.id, value: { _tag: "Guess", value } })}
        />
      ) : (
        <ChoiceButtons stage={stage} chosen={chosen} send={send} />
      )}
    </div>
  )
}

const ChoiceButtons = ({
  stage: { question, answer },
  chosen,
  send,
}: {
  stage: Answering
  chosen: number | undefined
  send: (msg: ClientMsg) => void
}) => (
  <>
    {answer && (
      <p className="flex items-center gap-2 font-semibold text-emerald-400">
        <Lock className="size-4" /> Locked in. Watch the TV!
      </p>
    )}
    <div className={cn("grid flex-1 gap-3", question.options.length > 2 ? "grid-cols-2" : "grid-cols-1")}>
      {question.options.map((option, i) => {
        const { bg, icon: Icon } = optionStyle(i)
        return (
          <button
            key={i}
            type="button"
            disabled={answer !== undefined}
            onClick={() => send({ _tag: "Answer", questionId: question.id, value: { _tag: "Choice", index: i } })}
            className={cn(
              "flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl p-3 text-lg font-bold text-white transition active:scale-95",
              bg,
              answer !== undefined && chosen !== i && "opacity-25",
              chosen === i && "ring-4 ring-white",
            )}
          >
            <Icon className="size-8 fill-white/30" />
            {option}
          </button>
        )
      })}
    </div>
  </>
)
