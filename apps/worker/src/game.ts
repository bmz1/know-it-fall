import {
  BALLOT_SIZE,
  CATEGORY_ROUNDS,
  optionsOf,
  POWER_UPS,
  POWER_UPS_PER_ROUND,
  RACE_HEAD_START,
  RACE_LENGTH,
  RACE_MOVES,
  RACE_QUESTIONS,
  type PowerUp,
  QUESTIONS_PER_ROUND,
  type AnswerValue,
  type GameSet,
  type PlayerId,
  type Question,
  type RevealStep,
} from "@kif/protocol"
import { Effect } from "effect"
import { setConnected, vipId } from "./lobby.js"
import { scoreChoice, scoreNumber } from "./scoring.js"
import {
  connectedPlayers,
  reject,
  type Answer,
  type CategoryRound,
  type GameState,
  type Phase,
  type Rejection,
  type Round,
  type RoomState,
} from "./state.js"

export const VOTE_MS = 15_000
/** How long the TV shows the winning category before the round starts. */
export const VOTE_RESULT_MS = 4_000
export const TARGETING_MS = 8_000
/** How long everyone sees who hit whom before the question opens. */
export const STRIKE_MS = 5_000
/** Effects clear themselves this long after answering opens, at the latest. */
export const EFFECT_MS = 6_000
/** Every question, closest number and race included. */
export const ANSWER_MS = 10_000
export const RUN_MS = 5_000

type Random = () => number

/** Reveal steps and how long the TV shows each; about 14s in all. */
export const REVEAL_STEPS: readonly (readonly [RevealStep, number])[] = [
  ["distribution", 3_000],
  ["correct", 3_500],
  ["order", 3_500],
  ["deltas", 4_000],
]

export const currentQuestion = (state: RoomState): Question | undefined => {
  const { phase, game } = state
  return phase._tag === "Targeting" ||
    phase._tag === "Strike" ||
    phase._tag === "Answering" ||
    phase._tag === "Reveal" ||
    phase._tag === "Run"
    ? game?.questions[phase.q]
    : undefined
}

const withGame = (state: RoomState, f: (game: GameState) => Partial<GameState>): RoomState =>
  state.game ? { ...state, game: { ...state.game, ...f(state.game) } } : state

const openAnswering = (state: RoomState, now: number): RoomState => {
  const { phase } = state
  const question = currentQuestion(state)
  if ((phase._tag !== "Targeting" && phase._tag !== "Strike") || !question) return state
  const opened = { round: phase.round, q: phase.q, openedAt: now, deadline: now + ANSWER_MS }
  return { ...state, phase: { _tag: "Answering", ...opened } }
}

/** Targeting is over: show who hit whom first, if anyone attacked. */
const endTargeting = (state: RoomState, now: number): RoomState => {
  const { phase, game } = state
  if (phase._tag !== "Targeting" || !game) return state
  if (game.attacks.length === 0) return openAnswering(state, now)
  return { ...state, phase: { _tag: "Strike", round: phase.round, q: phase.q, deadline: now + STRIKE_MS } }
}

/** Connected players with a power-up left who haven't attacked or held yet this question. */
export const deciding = (state: RoomState): PlayerId[] => {
  const game = state.game
  if (!game) return []
  return connectedPlayers(state)
    .filter(
      (p) =>
        game.powerUps[p.id]?.length && !game.holding.includes(p.id) && !game.attacks.some((a) => a.from === p.id),
    )
    .map((p) => p.id)
}

/** Each question starts with targeting, unless nobody connected holds a power-up. */
const openQuestion = (state: RoomState, round: Round, q: number, now: number): RoomState => {
  if (!state.game?.questions[q]) return { ...state, phase: { _tag: "Results" } }
  const reset = withGame(state, () => ({ answers: {}, picks: {}, results: [], attacks: [], holding: [] }))
  const targeting: RoomState = { ...reset, phase: { _tag: "Targeting", round, q, deadline: now + TARGETING_MS } }
  return deciding(targeting).length > 0 ? targeting : openAnswering(targeting, now)
}

/** Random power-ups for everyone, replacing whatever was left from the last round. */
const handOutPowerUps = (state: RoomState, count: number, random: Random): RoomState =>
  withGame(state, () => ({
    powerUps: Object.fromEntries(
      state.players.map((p) => [
        p.id,
        Array.from({ length: count }, () => POWER_UPS[Math.floor(random() * POWER_UPS.length)]!),
      ]),
    ),
  }))

const expirePowerUps = (state: RoomState): RoomState => withGame(state, () => ({ powerUps: {} }))

/** Categories that can still fill a round. */
const playableCategories = (game: GameState) =>
  game.set.categories.filter((c) => !game.playedCategories.includes(c.id) && c.questions.length >= QUESTIONS_PER_ROUND)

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
    roundAttacks: [],
    roundStartScores: { ...g.scores },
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
  const reset = handOutPowerUps(
    withGame(state, () => ({ votes: {} })),
    POWER_UPS_PER_ROUND,
    random,
  )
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
    powerUps: {},
    attacks: [],
    roundAttacks: [],
    roundStartScores: {},
    holding: [],
    race: null,
    category: { id: "", name: "" },
    questions: [],
    answers: {},
    picks: {},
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

const targetingOpen = (state: RoomState, id: PlayerId, now: number) => {
  const { phase, game } = state
  if (phase._tag !== "Targeting" || !game || now > phase.deadline) return "Targeting is closed"
  if (!isPlayer(state, id)) return "You are not in this game"
  return null
}

/**
 * Hit someone with one of this round's power-ups. Each player attacks at most
 * once per question; a target can take several, even the same kind twice.
 */
export const submitTarget = (
  state: RoomState,
  id: PlayerId,
  targetId: PlayerId,
  powerUp: PowerUp,
  now: number,
  random: Random,
): Effect.Effect<RoomState, Rejection> => {
  const problem = targetingOpen(state, id, now)
  if (problem) return reject(problem)
  const game = state.game!
  const mine = game.powerUps[id] ?? []
  if (!mine.includes(powerUp)) return reject("You don't have that power-up")
  if (game.attacks.some((a) => a.from === id)) return reject("One power-up per question")
  if (targetId === id) return reject("You can't target yourself")
  if (!isPlayer(state, targetId)) return reject("That player is not in this game")
  const spent = mine.indexOf(powerUp)
  const attacked = withGame(state, (g) => ({
    powerUps: { ...g.powerUps, [id]: mine.filter((_, i) => i !== spent) },
    attacks: [...g.attacks, { from: id, target: targetId, effect: powerUp }],
  }))
  return Effect.succeed(closeIfAllActed(attacked, now, random))
}

/** Keep the power-ups for a later question this round. */
export const submitHold = (state: RoomState, id: PlayerId, now: number, random: Random) => {
  const problem = targetingOpen(state, id, now)
  if (problem) return reject(problem)
  if (!state.game!.powerUps[id]?.length) return reject("You have no power-up to hold")
  const held = withGame(state, (g) => ({ holding: [...new Set([...g.holding, id])] }))
  return Effect.succeed(closeIfAllActed(held, now, random))
}

/** The leader starts at 4 units, last at 0, the rest spread evenly; tied scores share the better start. */
export const headStarts = (state: RoomState): Record<PlayerId, number> => {
  const score = (id: PlayerId) => state.game?.scores[id] ?? 0
  const ranked = [...state.players].sort((a, b) => score(b.id) - score(a.id))
  const last = Math.max(1, ranked.length - 1)
  return Object.fromEntries(
    ranked.map((p) => {
      const rank = ranked.findIndex((r) => score(r.id) === score(p.id))
      return [p.id, ranked.length === 1 ? RACE_HEAD_START : (RACE_HEAD_START * (last - rank)) / last]
    }),
  )
}

/**
 * After round 3: head starts by final rank (the leader at 4 units, last at 0,
 * the rest spread evenly; tied scores share the better start), a fresh
 * power-up each, and the first race question.
 */
const startRace = (state: RoomState, now: number, random: Random): RoomState => {
  const game = state.game
  if (!game) return state
  const questions = game.set.race.slice(0, RACE_QUESTIONS)
  if (questions.length === 0) return { ...state, phase: { _tag: "Results" } }
  const positions = headStarts(state)
  const raced = handOutPowerUps(
    withGame(state, () => ({
      category: { id: "race", name: "Race finale" },
      questions,
      race: { positions, moved: {}, winner: null },
    })),
    1,
    random,
  )
  return openQuestion(raced, "race", 0, now)
}

/** The first 3 correct answers move +3 / +2 / +1; whoever crosses the line first (fastest answer) wins. */
const runRace = (state: RoomState, now: number): RoomState => {
  const { phase, game } = state
  const question = currentQuestion(state)
  if (phase._tag !== "Answering" || !game?.race || !question || question.kind !== "mc") return state
  const results = scoreChoice(question, game.answers).map((r) => ({ ...r, points: 0 }))
  const moved: Record<PlayerId, number> = {}
  const positions = { ...game.race.positions }
  for (const r of results) {
    const step = r.correct ? (RACE_MOVES[r.rank - 1] ?? 0) : 0
    if (step > 0) {
      moved[r.playerId] = step
      positions[r.playerId] = (positions[r.playerId] ?? 0) + step
    }
  }
  // Results are in answer order, so the first to cross is the fastest.
  const winner = results.find((r) => (positions[r.playerId] ?? 0) >= RACE_LENGTH && moved[r.playerId])?.playerId ?? null
  return {
    ...state,
    game: { ...game, results, race: { positions, moved, winner } },
    phase: { _tag: "Run", q: phase.q, deadline: now + RUN_MS },
  }
}

/** Race order: the winner, then furthest along, then game score. Without a race, by score. */
export const ranking = (state: RoomState): PlayerId[] => {
  const game = state.game
  const score = (id: PlayerId) => game?.scores[id] ?? 0
  const race = game?.race
  return [...state.players]
    .map((p) => p.id)
    .sort((a, b) => {
      if (race) {
        if (race.winner === a) return -1
        if (race.winner === b) return 1
        const byPosition = (race.positions[b] ?? 0) - (race.positions[a] ?? 0)
        if (byPosition !== 0) return byPosition
      }
      return score(b) - score(a)
    })
}

/** Game over. A race that hit the question cap goes to the runner furthest along. */
const finishGame = (state: RoomState): RoomState => {
  const race = state.game?.race
  const decided =
    race && !race.winner ? withGame(state, (g) => ({ race: { ...race, winner: ranking(state)[0] ?? null } })) : state
  return { ...expirePowerUps(decided), phase: { _tag: "Results" } }
}

/**
 * Picks nobody locked in count as answers at the deadline, after every
 * locked-in answer and in the order they were last changed.
 */
const lockPicks = (state: RoomState): RoomState => {
  const { phase, game } = state
  if (phase._tag !== "Answering" || !game) return state
  const late = (Object.entries(game.picks) as [PlayerId, Answer][])
    .filter(([id]) => !game.answers[id])
    .sort(([, a], [, b]) => a.at - b.at)
    .map(([id, { value }]) => [id, { value, at: phase.deadline }] as const)
  return withGame(state, (g) => ({ answers: { ...g.answers, ...Object.fromEntries(late) }, picks: {} }))
}

/** Score the question and start walking the reveal. */
const reveal = (unlocked: RoomState, now: number): RoomState => {
  const state = lockPicks(unlocked)
  const { phase, game } = state
  if (phase._tag === "Answering" && phase.round === "race") return runRace(state, now)
  const question = currentQuestion(state)
  if (phase._tag !== "Answering" || !game || !question) return state
  const results = question.kind === "number" ? scoreNumber(question, game.answers) : scoreChoice(question, game.answers)
  const scores = { ...game.scores }
  for (const r of results) scores[r.playerId] = (scores[r.playerId] ?? 0) + r.points
  const [step, ms] = REVEAL_STEPS[0]!
  return {
    ...state,
    game: { ...game, results, scores, roundAttacks: [...game.roundAttacks, ...game.attacks] },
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
    case "Targeting":
      return deciding(state).length === 0 ? endTargeting(state, now) : state
    case "Answering":
      return connected.every((p) => game.answers[p.id]) ? reveal(state, now) : state
    default:
      return state
  }
}

const validAnswer = (question: Question, value: AnswerValue): boolean => {
  if (question.kind === "number")
    return (
      value._tag === "Guess" &&
      Number.isInteger(value.value) &&
      value.value >= question.min &&
      value.value <= question.max
    )
  return value._tag === "Choice" && value.index >= 0 && value.index < optionsOf(question).length
}

const checkAnswer = (
  state: RoomState,
  id: PlayerId,
  questionId: string,
  value: AnswerValue,
  now: number,
): Effect.Effect<void, Rejection> => {
  const { phase, game } = state
  const question = currentQuestion(state)
  if (phase._tag !== "Answering" || !game || !question || question.id !== questionId) {
    return reject("This question is closed")
  }
  if (!isPlayer(state, id)) return reject("You are not in this game")
  if (game.answers[id]) return reject("Your answer is locked in")
  if (now > phase.deadline) return reject("Too late!")
  if (!validAnswer(question, value)) return reject("That is not a valid answer")
  return Effect.void
}

/** A tentative answer: it can change until the deadline, and counts then if nothing was locked in. */
export const submitPick = (
  state: RoomState,
  id: PlayerId,
  questionId: string,
  value: AnswerValue,
  now: number,
): Effect.Effect<RoomState, Rejection> =>
  Effect.as(
    checkAnswer(state, id, questionId, value, now),
    withGame(state, (g) => ({ picks: { ...g.picks, [id]: { value, at: now } } })),
  )

/** A locked-in answer: final, and its arrival decides answer order. */
export const submitAnswer = (
  state: RoomState,
  id: PlayerId,
  questionId: string,
  value: AnswerValue,
  now: number,
  random: Random,
): Effect.Effect<RoomState, Rejection> =>
  Effect.map(checkAnswer(state, id, questionId, value, now), () => {
    const answered = withGame(state, (g) => ({ answers: { ...g.answers, [id]: { value, at: now } } }))
    return closeIfAllActed(answered, now, random)
  })

/** After a category round: the next round's vote, or the race after round 3. */
const nextRound = (state: RoomState, now: number, random: Random): RoomState => {
  const { phase } = state
  if (phase._tag !== "RoundEnd") return state
  return phase.round < CATEGORY_ROUNDS
    ? openVote(state, (phase.round + 1) as CategoryRound, now, random)
    : startRace(state, now, random)
}

/** Ready for the next round. It starts once every player in the game is ready, connected or not. */
export const submitNextRound = (
  state: RoomState,
  id: PlayerId,
  now: number,
  random: Random,
): Effect.Effect<RoomState, Rejection> => {
  const { phase } = state
  if (phase._tag !== "RoundEnd") return reject("The next round has already started")
  if (!isPlayer(state, id)) return reject("You are not in this game")
  const ready = [...new Set([...phase.ready, id])]
  const waiting: RoomState = { ...state, phase: { ...phase, ready } }
  return Effect.succeed(state.players.every((p) => ready.includes(p.id)) ? nextRound(waiting, now, random) : waiting)
}

/** The VIP goes on without whoever isn't back yet. */
export const skipWait = (
  state: RoomState,
  id: PlayerId,
  now: number,
  random: Random,
): Effect.Effect<RoomState, Rejection> => {
  if (state.phase._tag !== "RoundEnd") return reject("The next round has already started")
  if (vipId(state) !== id) return reject("Only the VIP can skip the wait")
  return Effect.succeed(nextRound(state, now, random))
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
    case "Targeting":
      return endTargeting(state, now)
    case "Strike":
      return openAnswering(state, now)
    case "Answering":
      return reveal(state, now)
    case "Reveal": {
      const i = REVEAL_STEPS.findIndex(([step]) => step === phase.step)
      const next = REVEAL_STEPS[i + 1]
      if (next) return { ...state, phase: { ...phase, step: next[0], deadline: now + next[1] } }
      if (phase.q + 1 < (state.game?.questions.length ?? 0)) return openQuestion(state, phase.round, phase.q + 1, now)
      if (phase.round === "race") return finishGame(state)
      return { ...expirePowerUps(state), phase: { _tag: "RoundEnd", round: phase.round, ready: [] } }
    }
    case "Run": {
      const done = state.game?.race?.winner || phase.q + 1 >= (state.game?.questions.length ?? 0)
      return done ? finishGame(state) : openQuestion(state, "race", phase.q + 1, now)
    }
  }
}

/** The next time the alarm must fire, if any. */
export const nextDeadline = ({ phase }: { phase: Phase }): number | null =>
  phase._tag === "Lobby" ? phase.countdownDeadline : "deadline" in phase ? phase.deadline : null
