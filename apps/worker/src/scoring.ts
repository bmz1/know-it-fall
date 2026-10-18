import { correctIndexOf, type AnswerResult, type McQuestion, type PlayerId, type TfQuestion } from "@kif/protocol"
import type { Answer } from "./state.js"

// Starting numbers from the plan; tune in playtests.
export const CORRECT_POINTS = 1000
export const RANK_BONUS = [500, 300, 150]
export const LATER_BONUS = 50

/**
 * MC and T/F: correctness first, then a bonus by the order correct answers
 * reached the DO. Results come back in answer order.
 */
export const scoreChoice = (q: McQuestion | TfQuestion, answers: Record<PlayerId, Answer>): AnswerResult[] => {
  const correctIndex = correctIndexOf(q)
  let rank = 0
  return (Object.entries(answers) as [PlayerId, Answer][])
    .sort(([, a], [, b]) => a.at - b.at)
    .map(([playerId, { value }]) => {
      const correct = value._tag === "Choice" && value.index === correctIndex
      if (!correct) return { playerId, value, correct, rank: 0, points: 0 }
      rank++
      return { playerId, value, correct, rank, points: CORRECT_POINTS + (RANK_BONUS[rank - 1] ?? LATER_BONUS) }
    })
}
