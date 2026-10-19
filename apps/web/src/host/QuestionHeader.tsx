import { QuestionImage } from "@/components/QuestionImage"
import { cn } from "@/lib/utils"
import type { PublicQuestion } from "@kif/protocol"

/** The question at the top of the TV; `large` gives its image room while answering. */
export const QuestionHeader = ({ question, large = false }: { question: PublicQuestion; large?: boolean }) => (
  <header className="flex items-start gap-10">
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <p className="text-2xl font-semibold uppercase tracking-widest text-amber-400">
        {question.category} · Question {question.index + 1} of {question.count}
      </p>
      <h1 className="text-6xl font-black leading-tight text-balance">{question.prompt}</h1>
    </div>
    {question.image && (
      <QuestionImage
        image={question.image}
        className={cn("shrink-0", large ? "max-h-[40svh] max-w-[45vw]" : "max-h-48 max-w-[30vw]")}
      />
    )}
  </header>
)
