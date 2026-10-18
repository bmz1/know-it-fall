import {
  BALLOT_SIZE,
  CATEGORY_ROUNDS,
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
import { scoreChoice, scoreNumber } from "./scoring.js"
import {
  connectedPlayers,
  reject,
  type CategoryRound,
  type GameState,
  type Phase,
  type Rejection,
  type Round,
  type RoomState,
} from "./state.js"

export const VOTE_MS = 10_000
/** How long the TV shows the winning category before the round starts. */
export const VOTE_RESULT_MS = 2_500
export const ANSWER_MS = 15_000
export const NUMBER_ANSWER_MS = 20_000
export const ROUND_END_MS = 6_000

type Random = () => number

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

const openQuestion = (state: RoomState, round: Round, q: number, now: number): RoomState => {
  const question = state.game?.questions[q]
  if (!question) return { ...state, phase: { _tag: "Results" } }
  return {
    ...withGame(state, () => ({ answers: {}, results: [] })),
    // Targeting comes in with power-ups (milestone 5); until then nobody holds one, so it is skipped.
    phase: { _tag: "Answering", round, q, deadline: now + answerMs(question) },
  }
}

/** Categories that can still fill a round. */
const playableCategories = (game: GameState) =>
  game.set.categories.filter(
    (c) => !game.playedCategories.includes(c.id) && c.questions.length >= QUESTIONS_PER_ROUND,
  )

const shuffled = <A>(items: readonly A[], random: Random): A[] => {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** Play the chosen category: its first 6 questions, starting now. */
const startRound = (state: RoomState, round: CategoryRound, categoryId: string, now: number): RoomState => {
  const category = state.game?.set.categories.find((c) => c.id === categoryId)
  if (!category) return { ...state, phase: { _tag: "Results" } }
  const started = withGame(state, (g) => ({
    playedCategories: [...g.playedCategories, category.id],
    category: { id: category.id, name: category.name },
    questions: category.questions.slice(0, QUESTIONS_PER_ROUND),
  }))
  return openQuestion(started, round, 0, now)
}

/** Show the winning category for a moment; the alarm then starts the round. */
const announceWinner = (
  state: RoomState,
  round: CategoryRound,
  options: string[],
  winner: string,
  now: number,
  forcedBy: PlayerId | null = null,
): RoomState => ({
  ...state,
  phase: { _tag: "Vote", round, options, deadline: now + VOTE_RESULT_MS, winner, forcedBy },
})

/** Majority wins; ties are broken randomly. */
const decideVote = (state: RoomState, now: number, random: Random): RoomState => {
  const { phase, game } = state
  if (phase._tag !== "Vote" || phase.winner !== null || !game) return state
  const counts = new Map(phase.options.map((id) => [id, 0]))
  for (const id of Object.values(game.votes)) if (counts.has(id)) counts.set(id, counts.get(id)! + 1)
  const most = Math.max(...counts.values())
  const leaders = phase.options.filter((id) => counts.get(id) === most)
  const winner = leaders[Math.floor(random() * leaders.length)]!
  return announceWinner(state, phase.round, phase.options, winner, now)
}

/** A fresh ballot of up to 4 unplayed categories to vote on. */
const openVote = (state: RoomState, round: CategoryRound, now: number, random: Random): RoomState => {
  if (!state.game) return state
  const options = shuffled(playableCategories(state.game), random)
    .slice(0, BALLOT_SIZE)
    .map((c) => c.id)
  if (options.length === 0) return { ...state, phase: { _tag: "Results" } }
  const reset = withGame(state, () => ({ votes: {} }))
  if (options.length === 1) return announceWinner(reset, round, options, options[0]!, now)
  return { ...reset, phase: { _tag: "Vote", round, options, deadline: now + VOTE_MS, winner: null, forcedBy: null } }
}

/** The countdown ran out: copy the set in, zero the scores and open round 1's vote. */
export const startGame = (state: RoomState, set: GameSet, now: number, random: Random): RoomState => {
  const game: GameState = {
    set,
    playedCategories: [],
    vetoUsed: [],
    votes: {},
    category: { id: "", name: "" },
    questions: [],
    answers: {},
    results: [],
    scores: Object.fromEntries(state.players.map((p) => [p.id, 0])),
  }
  return openVote({ ...state, game }, 1, now, random)
}

const isPlayer = (state: RoomState, id: PlayerId) => state.players.some((p) => p.id === id)

const openVoteFor = (state: RoomState, id: PlayerId, categoryId: string, now: number) => {
  const { phase, game } = state
  if (phase._tag !== "Vote" || phase.winner !== null || !game || now > phase.deadline) return "Voting is closed"
  if (!isPlayer(state, id)) return "You are not in this game"
  if (!phase.options.includes(categoryId)) return "That category is not on the ballot"
  return null
}

/** Votes can change until the vote closes; it closes early once everyone has voted. */
export const submitVote = (
  state: RoomState,
  id: PlayerId,
  categoryId: string,
  now: number,
  random: Random,
): Effect.Effect<RoomState, Rejection> => {
  const problem = openVoteFor(state, id, categoryId, now)
  if (problem) return reject(problem)
  const voted = withGame(state, (g) => ({ votes: { ...g.votes, [id]: categoryId } }))
  return Effect.succeed(closeIfAllActed(voted, now, random))
}

/**
 * The veto: once per game, a player forces a category through, overriding the
 * vote. The first veto ends the vote on the spot, so two can never collide.
 */
export const submitVeto = (
  state: RoomState,
  id: PlayerId,
  categoryId: string,
  now: number,
): Effect.Effect<RoomState, Rejection> => {
  const problem = openVoteFor(state, id, categoryId, now)
  if (problem) return reject(problem)
  if (state.game!.vetoUsed.includes(id)) return reject("You already forced a category this game")
  if (state.phase._tag !== "Vote") return reject("Voting is closed")
  const spent = withGame(state, (g) => ({ vetoUsed: [...g.vetoUsed, id] }))
  return Effect.succeed(announceWinner(spent, state.phase.round, state.phase.options, categoryId, now, id))
}

/** Score the question and start walking the reveal. */
const reveal = (state: RoomState, now: number): RoomState => {
  const { phase, game } = state
  const question = currentQuestion(state)
  if (phase._tag !== "Answering" || !game || !question) return state
  const results = question.kind === "number" ? scoreNumber(question, game.answers) : scoreChoice(question, game.answers)
  const scores = { ...game.scores }
  for (const r of results) scores[r.playerId] = (scores[r.playerId] ?? 0) + r.points
  const [step, ms] = REVEAL_STEPS[0]!
  return {
    ...state,
    game: { ...game, results, scores },
    phase: { _tag: "Reveal", round: phase.round, q: phase.q, step, deadline: now + ms },
  }
}

/** A phase ends early once every connected player has done what it waits for. */
const closeIfAllActed = (state: RoomState, now: number, random: Random): RoomState => {
  const { phase, game } = state
  const connected = connectedPlayers(state)
  if (!game || connected.length === 0) return state
  switch (phase._tag) {
    case "Vote":
      return phase.winner === null && connected.every((p) => game.votes[p.id]) ? decideVote(state, now, random) : state
    case "Answering":
      return connected.every((p) => game.answers[p.id]) ? reveal(state, now) : state
    default:
      return state
  }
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
  random: Random,
): Effect.Effect<RoomState, Rejection> => {
  const { phase, game } = state
  const question = currentQuestion(state)
  if (phase._tag !== "Answering" || !game || !question || question.id !== questionId) {
    return reject("This question is closed")
  }
  if (!isPlayer(state, id)) return reject("You are not in this game")
  if (game.answers[id]) return reject("Your first answer is final")
  if (now > phase.deadline) return reject("Too late!")
  if (!validAnswer(question, value)) return reject("That is not a valid answer")
  const answered = withGame(state, (g) => ({ answers: { ...g.answers, [id]: { value, at: now } } }))
  return Effect.succeed(closeIfAllActed(answered, now, random))
}

/** A player dropped or came back; that may be the last answer, vote or veto we were waiting for. */
export const setPresence = (state: RoomState, id: PlayerId, connected: boolean, now: number, random: Random) =>
  closeIfAllActed(setConnected(state, id, connected, now), now, random)

/** Alarm handler: advance whatever timed phase has run out. */
export const tick = (state: RoomState, now: number, random: Random): RoomState => {
  const { phase } = state
  if (!("deadline" in phase) || now < phase.deadline) return state
  switch (phase._tag) {
    case "Vote":
      return phase.winner === null ? decideVote(state, now, random) : startRound(state, phase.round, phase.winner, now)
    case "Answering":
      return reveal(state, now)
    case "Reveal": {
      const i = REVEAL_STEPS.findIndex(([step]) => step === phase.step)
      const next = REVEAL_STEPS[i + 1]
      if (next) return { ...state, phase: { ...phase, step: next[0], deadline: now + next[1] } }
      if (phase.q + 1 < (state.game?.questions.length ?? 0)) return openQuestion(state, phase.round, phase.q + 1, now)
      // The race finale (milestone 6) will follow round 3 instead of going straight to Results.
      if (phase.round === "race") return { ...state, phase: { _tag: "Results" } }
      return { ...state, phase: { _tag: "RoundEnd", round: phase.round, deadline: now + ROUND_END_MS } }
    }
    case "RoundEnd":
      return phase.round < CATEGORY_ROUNDS
        ? openVote(state, (phase.round + 1) as CategoryRound, now, random)
        : { ...state, phase: { _tag: "Results" } }
  }
}

/** The next time the alarm must fire, if any. */
export const nextDeadline = ({ phase }: { phase: Phase }): number | null =>
  phase._tag === "Lobby" ? phase.countdownDeadline : "deadline" in phase ? phase.deadline : null
