import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { MAX_OPTION_LENGTH, MAX_PROMPT_LENGTH, type Question } from "@kif/protocol"
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  CircleAlert,
  Hash,
  ListChecks,
  Plus,
  ToggleLeft,
  Trash2,
  X,
} from "lucide-react"
import { useState } from "react"
import { NumberField } from "./NumberField"

export const KIND_META = {
  mc: { label: "Multiple choice", icon: ListChecks },
  tf: { label: "True / false", icon: ToggleLeft },
  number: { label: "Closest number", icon: Hash },
} as const

export const QuestionCard = ({
  question: q,
  index,
  problems,
  onChange,
  onRemove,
  onMove,
  startOpen,
}: {
  question: Question
  index: number
  problems: string[]
  onChange: (q: Question) => void
  onRemove: () => void
  onMove: (delta: -1 | 1) => void
  startOpen: boolean
}) => {
  const [open, setOpen] = useState(startOpen)
  const { icon: Icon, label } = KIND_META[q.kind]

  return (
    <div className={cn("rounded-xl border bg-background", problems.length > 0 && "border-destructive/60")}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
        aria-expanded={open}
      >
        <span className="w-5 text-right text-sm text-muted-foreground tabular-nums">{index + 1}</span>
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-label={label} />
        <span className={cn("min-w-0 flex-1 truncate", !q.prompt && "text-muted-foreground italic")}>
          {q.prompt || "New question"}
        </span>
        {problems.length > 0 && <CircleAlert className="size-4 shrink-0 text-destructive" />}
        <ChevronDown className={cn("size-4 shrink-0 transition", open && "rotate-180")} />
      </button>

      {open && (
        <div className="flex flex-col gap-4 border-t p-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${q.id}-prompt`}>{label}</Label>
            <Textarea
              id={`${q.id}-prompt`}
              value={q.prompt}
              maxLength={MAX_PROMPT_LENGTH}
              placeholder={q.kind === "tf" ? "A statement that is true or false" : "The question"}
              onChange={(e) => onChange({ ...q, prompt: e.target.value })}
            />
          </div>

          {q.kind === "mc" && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">Options · tap the circle to mark the correct one</legend>
              {q.options.map((option, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`${q.id}-correct`}
                    aria-label={`Option ${i + 1} is correct`}
                    checked={q.correct === i}
                    onChange={() => onChange({ ...q, correct: i })}
                    className="size-5 accent-emerald-500"
                  />
                  <Input
                    value={option}
                    maxLength={MAX_OPTION_LENGTH}
                    aria-label={`Option ${i + 1}`}
                    placeholder={`Option ${i + 1}`}
                    onChange={(e) =>
                      onChange({ ...q, options: q.options.map((o, j) => (j === i ? e.target.value : o)) })
                    }
                    className={cn(q.correct === i && "border-emerald-500")}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={q.options.length <= 2}
                    aria-label={`Remove option ${i + 1}`}
                    onClick={() =>
                      onChange({
                        ...q,
                        options: q.options.filter((_, j) => j !== i),
                        correct: q.correct === i ? 0 : q.correct > i ? q.correct - 1 : q.correct,
                      })
                    }
                  >
                    <X />
                  </Button>
                </div>
              ))}
              {q.options.length < 4 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="self-start"
                  onClick={() => onChange({ ...q, options: [...q.options, ""] })}
                >
                  <Plus /> Add option
                </Button>
              )}
            </fieldset>
          )}

          {q.kind === "tf" && (
            <div className="flex gap-2" role="radiogroup" aria-label="Correct answer">
              {[true, false].map((v) => (
                <Button
                  key={String(v)}
                  type="button"
                  role="radio"
                  aria-checked={q.correct === v}
                  variant={q.correct === v ? "default" : "outline"}
                  className={cn("flex-1", q.correct === v && "bg-emerald-600 text-white hover:bg-emerald-600")}
                  onClick={() => onChange({ ...q, correct: v })}
                >
                  {v ? "True" : "False"}
                </Button>
              ))}
            </div>
          )}

          {q.kind === "number" && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="flex flex-col gap-1">
                <Label>Answer</Label>
                <NumberField label="Answer" value={q.answer} onChange={(answer) => onChange({ ...q, answer })} />
              </div>
              <div className="flex flex-col gap-1">
                <Label>Unit</Label>
                <Input
                  aria-label="Unit"
                  placeholder="optional"
                  value={q.unit ?? ""}
                  onChange={(e) => {
                    const { unit: _unit, ...rest } = q
                    onChange(e.target.value ? { ...rest, unit: e.target.value } : rest)
                  }}
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label>Lowest guess</Label>
                <NumberField label="Lowest guess" value={q.min} onChange={(min) => onChange({ ...q, min })} />
              </div>
              <div className="flex flex-col gap-1">
                <Label>Highest guess</Label>
                <NumberField label="Highest guess" value={q.max} onChange={(max) => onChange({ ...q, max })} />
              </div>
            </div>
          )}

          {problems.length > 0 && (
            <ul className="text-sm text-destructive">
              {problems.map((p) => (
                <li key={p}>This question {p}.</li>
              ))}
            </ul>
          )}

          <div className="flex items-center gap-1">
            <Button type="button" size="sm" variant="ghost" aria-label="Move up" onClick={() => onMove(-1)}>
              <ArrowUp />
            </Button>
            <Button type="button" size="sm" variant="ghost" aria-label="Move down" onClick={() => onMove(1)}>
              <ArrowDown />
            </Button>
            <Button type="button" size="sm" variant="ghost" className="ml-auto text-destructive" onClick={onRemove}>
              <Trash2 /> Delete question
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
