import type { PublicQuestion } from "@kif/protocol"

export const QuestionHeader = ({ question }: { question: PublicQuestion }) => (
  <header className="flex flex-col gap-4">
    <p className="text-2xl font-semibold uppercase tracking-widest text-amber-400">
      {question.category} · Question {question.index + 1} of {question.count}
    </p>
    <h1 className="text-6xl font-black leading-tight text-balance">{question.prompt}</h1>
  </header>
)
