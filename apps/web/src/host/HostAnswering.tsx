import { Avatar } from "@/components/Avatar"
import { formatNumber } from "@/components/format"
import { optionStyle } from "@/components/options"
import { PowerUpIcon } from "@/components/powerups"
import { TimerBar } from "@/components/TimerBar"
import { cn } from "@/lib/utils"
import type { HostStage, PlayerSummary } from "@kif/protocol"
import { Check } from "lucide-react"
import { QuestionHeader } from "./QuestionHeader"
import { RaceTrack } from "./RaceTrack"

type Answering = Extract<HostStage, { _tag: "Answering" }>

export const HostAnswering = ({
  stage,
  players,
  offset,
}: {
  stage: Answering
  players: readonly PlayerSummary[]
  offset: number
}) => (
  <main className="flex min-h-svh flex-col gap-10 p-12">
    <QuestionHeader question={stage.question} large />
    <TimerBar key={stage.question.id} deadline={stage.deadline} offset={offset} />
    {stage.question.range ? (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-3xl bg-card text-center">
        <p className="text-4xl font-bold">Closest guess wins</p>
        <p className="text-3xl text-muted-foreground">
          Somewhere between {formatNumber(stage.question.range.min)} and{" "}
          {formatNumber(stage.question.range.max, stage.question.range.unit)}
        </p>
      </div>
    ) : (
      <div className="grid flex-1 grid-cols-2 gap-6">
        {stage.question.options.map((option, i) => {
          const { bg, icon: Icon } = optionStyle(i)
          return (
            <div key={i} className={cn("flex items-center gap-6 rounded-3xl px-10 text-5xl font-bold text-white", bg)}>
              <Icon className="size-14 shrink-0 fill-white/30" />
              {option}
            </div>
          )
        })}
      </div>
    )}
    {stage.track ? (
      <RaceTrack
        compact
        track={stage.track}
        players={players}
        badge={(id) => {
          const hit = stage.hits.find((h) => h.target === id)
          if (stage.answered.includes(id))
            return <Check className="size-6 rounded-full bg-emerald-500 p-1 text-white" />
          return hit ? <PowerUpIcon powerUp={hit.effect} className="size-6 animate-pulse" /> : null
        }}
      />
    ) : (
      <footer className="flex flex-wrap justify-center gap-6">
        {players.map((p) => {
          const done = stage.answered.includes(p.id)
          const hit = stage.hits.find((h) => h.target === p.id)
          return (
            <div key={p.id} className="flex flex-col items-center gap-1">
              <div className="relative">
                <Avatar player={p} className={cn("size-20 transition", !done && "grayscale")} />
                {hit && !done && (
                  <span className="absolute -top-3 -left-3 rounded-full bg-background p-1.5">
                    <PowerUpIcon powerUp={hit.effect} className="size-7 animate-pulse" />
                  </span>
                )}
                {done && (
                  <Check className="absolute -right-2 -bottom-2 size-8 rounded-full bg-emerald-500 p-1 text-white" />
                )}
              </div>
              <span className="text-lg font-medium">{p.name}</span>
            </div>
          )
        })}
      </footer>
    )}
  </main>
)
