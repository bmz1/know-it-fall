import {
  optionsOf,
  QUESTIONS_PER_ROUND,
  type AnswerValue,
  type GameSet,
  type PlayerId,
  type Question,
  type RevealStep,
} from "@kif/protocol"
import { Effect } from "effect"
import { setConnected } from "./lobby.js"
import { scoreChoice } from "./scoring.js"
import { connectedPlayers, reject, type GameState, type Phase, type Rejection, type RoomState } from "./state.js"

export const ANSWER_MS = 15_000
export const NUMBER_ANSWER_MS = 20_000

/** Reveal steps and how long the TV shows each; about 10s in all. */
export const REVEAL_STEPS: readonly (readonly [RevealStep, number])[] = [
  ["distribution", 2_000],
  ["correct", 2_500],
  ["order", 2_500],
  ["deltas", 3_000],
]

const answerMs = (q: Question) => (q.kind === "number" ? NUMBER_ANSWER_MS : ANSWER_MS)

export const currentQuestion = (state: RoomState): Question | undefined => {
  const { phase, game } = state
  return phase._tag === "Answering" || phase._tag === "Reveal" ? game?.questions[phase.q] : undefined
}

const withGame = (state: RoomState, f: (game: GameState) => Partial<GameState>): RoomState =>
  state.game ? { ...state, game: { ...state.game, ...f(state.game) } } : state

const openQuestion = (state: RoomState, q: number, now: number): RoomState => {
  const question = state.game?.questions[q]
  if (!question) return { ...state, phase: { _tag: "Results" } }
  return {
    ...withGame(state, () => ({ answers: {}, results: [] })),
    // Targeting comes in with power-ups (milestone 5); until then nobody holds one, so it is skipped.
    phase: { _tag: "Answering", round: 1, q, deadline: now + answerMs(question) },
  }
}

/** Categories that can still fill a round. */
const playableCategories = (game: GameState) =>
  game.set.categories.filter(
    (c) => !game.playedCategories.includes(c.id) && c.questions.length >= QUESTIONS_PER_ROUND,
  )

/** The countdown ran out: copy the set in, zero the scores and open the first round. */
export const startGame = (state: RoomState, set: GameSet, now: number, random: () => number): RoomState => {
  const game: GameState = {
    set,
    playedCategories: [],
    category: { id: "", name: "" },
    questions: [],
    answers: {},
    results: [],
    scores: Object.fromEntries(state.players.map((p) => [p.id, 0])),
  }
  // Category veto and vote come in milestone 4; for now one random category.
  const candidates = playableCategories(game)
  const category = candidates[Math.floor(random() * candidates.length)]
  if (!category) return { ...state, game, phase: { _tag: "Results" } }
  return openQuestion(
    {
      ...state,
      game: {
        ...game,
        playedCategories: [category.id],
        category: { id: category.id, name: category.name },
        questions: category.questions.slice(0, QUESTIONS_PER_ROUND),
      },
    },
    0,
    now,
  )
}

/** Score the question and start walking the reveal. */
const reveal = (state: RoomState, now: number): RoomState => {
  const { phase, game } = state
  const question = currentQuestion(state)
  if (phase._tag !== "Answering" || !game || !question) return state
  // Closest-number scoring arrives with milestone 4.
  const results = question.kind === "number" ? [] : scoreChoice(question, game.answers)
  const scores = { ...game.scores }
  for (const r of results) scores[r.playerId] = (scores[r.playerId] ?? 0) + r.points
  const [step, ms] = REVEAL_STEPS[0]!
  return {
    ...state,
    game: { ...game, results, scores },
    phase: { _tag: "Reveal", round: phase.round, q: phase.q, step, deadline: now + ms },
  }
}

/** Answering ends early once every connected player has answered. */
const closeIfAllAnswered = (state: RoomState, now: number): RoomState => {
  if (state.phase._tag !== "Answering" || !state.game) return state
  const connected = connectedPlayers(state)
  const answers = state.game.answers
  return connected.length > 0 && connected.every((p) => answers[p.id]) ? reveal(state, now) : state
}

const validAnswer = (question: Question, value: AnswerValue): boolean => {
  if (question.kind === "number") return value._tag === "Guess" && value.value >= question.min && value.value <= question.max
  return value._tag === "Choice" && value.index >= 0 && value.index < optionsOf(question).length
}

export const submitAnswer = (
  state: RoomState,
  id: PlayerId,
  questionId: string,
  value: AnswerValue,
  now: number,
): Effect.Effect<RoomState, Rejection> => {
  const { phase, game } = state
  const question = currentQuestion(state)
  if (phase._tag !== "Answering" || !game || !question || question.id !== questionId) {
    return reject("This question is closed")
  }
  if (!state.players.some((p) => p.id === id)) return reject("You are not in this game")
  if (game.answers[id]) return reject("Your first answer is final")
  if (now > phase.deadline) return reject("Too late!")
  if (!validAnswer(question, value)) return reject("That is not a valid answer")
  const answered = withGame(state, (g) => ({ answers: { ...g.answers, [id]: { value, at: now } } }))
  return Effect.succeed(closeIfAllAnswered(answered, now))
}

/** A player dropped or came back; in a question that may be the last answer we were waiting for. */
export const setPresence = (state: RoomState, id: PlayerId, connected: boolean, now: number): RoomState =>
  closeIfAllAnswered(setConnected(state, id, connected, now), now)

/** Alarm handler: advance whatever timed phase has run out. */
export const tick = (state: RoomState, now: number): RoomState => {
  const { phase } = state
  if (!("deadline" in phase) || now < phase.deadline) return state
  switch (phase._tag) {
    case "Answering":
      return reveal(state, now)
    case "Reveal": {
      const i = REVEAL_STEPS.findIndex(([step]) => step === phase.step)
      const next = REVEAL_STEPS[i + 1]
      if (next) return { ...state, phase: { ...phase, step: next[0], deadline: now + next[1] } }
      return openQuestion(state, phase.q + 1, now)
    }
  }
}

/** The next time the alarm must fire, if any. */
export const nextDeadline = ({ phase }: { phase: Phase }): number | null =>
  phase._tag === "Lobby" ? phase.countdownDeadline : "deadline" in phase ? phase.deadline : null
