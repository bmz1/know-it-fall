import {
  correctIndexOf,
  type AnswerResult,
  type McQuestion,
  type NumberQuestion,
  type PlayerId,
  type TfQuestion,
} from "@kif/protocol"
import type { Answer } from "./state.js"

// Starting numbers from the plan; tune in playtests.
export const CORRECT_POINTS = 1000
export const RANK_BONUS = [500, 300, 150]
export const LATER_BONUS = 50
export const DISTANCE_POINTS = [1000, 700, 500, 300, 100]
export const EXACT_BONUS = 500

const byArrival = (answers: Record<PlayerId, Answer>) =>
  (Object.entries(answers) as [PlayerId, Answer][]).sort(([, a], [, b]) => a.at - b.at)

/**
 * MC and T/F: correctness first, then a bonus by the order correct answers
 * reached the DO. Results come back in answer order.
 */
export const scoreChoice = (q: McQuestion | TfQuestion, answers: Record<PlayerId, Answer>): AnswerResult[] => {
  const correctIndex = correctIndexOf(q)
  let rank = 0
  return byArrival(answers).map(([playerId, { value }]) => {
    const correct = value._tag === "Choice" && value.index === correctIndex
    if (!correct) return { playerId, value, correct, rank: 0, points: 0 }
    rank++
    return { playerId, value, correct, rank, points: CORRECT_POINTS + (RANK_BONUS[rank - 1] ?? LATER_BONUS) }
  })
}

/**
 * Closest number: points by distance rank, plus a bonus for an exact hit.
 * Speed only breaks ties. Results come back in answer order, like MC.
 */
export const scoreNumber = (q: NumberQuestion, answers: Record<PlayerId, Answer>): AnswerResult[] => {
  const arrived = byArrival(answers).flatMap(([playerId, { value }]) =>
    value._tag === "Guess" ? [{ playerId, value, distance: Math.abs(value.value - q.answer) }] : [],
  )
  // A stable sort keeps arrival order among equal distances.
  const ranks = new Map([...arrived].sort((a, b) => a.distance - b.distance).map((a, i) => [a.playerId, i + 1]))
  return arrived.map(({ playerId, value, distance }) => {
    const rank = ranks.get(playerId)!
    const exact = distance === 0
    const points = (DISTANCE_POINTS[rank - 1] ?? 0) + (exact ? EXACT_BONUS : 0)
    return { playerId, value, correct: exact, rank, points, distance }
  })
}
