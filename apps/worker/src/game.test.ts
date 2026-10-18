import { avatarKey, type Category, type GameSet, type PlayerId, type PlayerStage, type Question } from "@kif/protocol"
import { Effect, Exit } from "effect"
import { describe, expect, it } from "vitest"
import {
  ANSWER_MS,
  nextDeadline,
  NUMBER_ANSWER_MS,
  REVEAL_STEPS,
  ROUND_END_MS,
  setPresence,
  startGame,
  submitAnswer,
  submitVeto,
  submitVote,
  tick,
  VETO_MS,
  VOTE_MS,
  VOTE_RESULT_MS,
} from "./game.js"
import { join, seat } from "./lobby.js"
import { scoreChoice, scoreNumber } from "./scoring.js"
import { newRoom, type RoomState } from "./state.js"
import { hostView, playerView } from "./views.js"

const id = (n: number) => `p${n}` as PlayerId
const run = <A, E>(e: Effect.Effect<A, E>) => Effect.runSync(e)
const rejected = <A, E>(e: Effect.Effect<A, E>) => Exit.isFailure(Effect.runSyncExit(e))
const choice = (index: number) => ({ _tag: "Choice" as const, index })
const guess = (value: number) => ({ _tag: "Guess" as const, value })
const zero = () => 0

/** Five MC questions (correct = option 2), then one closest number (answer 50 in 0..100). */
const category = (cid: string): Category => ({
  id: cid,
  name: cid.toUpperCase(),
  questions: [
    ...Array.from({ length: 5 }, (_, i): Question => ({
      id: `${cid}-${i}`,
      kind: "mc",
      prompt: "?",
      options: ["a", "b", "c", "d"],
      correct: 2,
    })),
    { id: `${cid}-n`, kind: "number", prompt: "#", answer: 50, min: 0, max: 100 },
  ],
})

const SET: GameSet = { id: "t", title: "Test", categories: ["a", "b", "c", "d", "e", "f"].map(category), race: [] }

const lobby = (n: number): RoomState => {
  let s = newRoom("ABCD", 0)
  for (let i = 1; i <= n; i++) {
    s = run(seat(s, undefined, { id: id(i), token: `t${i}` })).state
    s = run(join(s, id(i), `P${i}`, avatarKey("ABCD", id(i)), 0))
  }
  return s
}

const at = (s: RoomState) => nextDeadline(s)!
const advance = (s: RoomState) => tick(s, at(s), zero)

/** Through veto and vote (nobody acts; ties → first option) to the round's first question. */
const toQuestions = (s: RoomState) => {
  while (s.phase._tag !== "Answering") s = advance(s)
  return s
}

const started = (n: number) => toQuestions(startGame(lobby(n), SET, 1000, zero))

const question = (s: RoomState) => {
  if (!("q" in s.phase) || !s.game) throw new Error("no question")
  return s.game.questions[s.phase.q]!
}
const opened = (s: RoomState) => at(s) - (question(s).kind === "number" ? NUMBER_ANSWER_MS : ANSWER_MS)
const answer = (s: RoomState, n: number, value: ReturnType<typeof choice | typeof guess>, time = opened(s) + n) =>
  run(submitAnswer(s, id(n), question(s).id, value, time, zero))

const finishReveal = (s: RoomState) => {
  for (let i = 0; i < REVEAL_STEPS.length; i++) s = advance(s)
  return s
}

describe("scoreChoice", () => {
  const q = { id: "q", kind: "mc" as const, prompt: "?", options: ["a", "b", "c", "d"], correct: 2 }
  it("ranks correct answers by arrival and gives later ones +50", () => {
    const answers = {
      [id(1)]: { value: choice(2), at: 30 },
      [id(2)]: { value: choice(0), at: 10 },
      [id(3)]: { value: choice(2), at: 20 },
      [id(4)]: { value: choice(2), at: 40 },
      [id(5)]: { value: choice(2), at: 50 },
    }
    expect(scoreChoice(q, answers).map((r) => [r.playerId, r.rank, r.points])).toEqual([
      [id(2), 0, 0],
      [id(3), 1, 1500],
      [id(1), 2, 1300],
      [id(4), 3, 1150],
      [id(5), 4, 1050],
    ])
  })

  it("scores T/F with index 0 as True", () => {
    const tf = { id: "t", kind: "tf" as const, prompt: "?", correct: false }
    const results = scoreChoice(tf, { [id(1)]: { value: choice(1), at: 0 }, [id(2)]: { value: choice(0), at: 1 } })
    expect(results.map((r) => r.correct)).toEqual([true, false])
  })
})

describe("scoreNumber", () => {
  const q = { id: "n", kind: "number" as const, prompt: "#", answer: 50, min: 0, max: 100 }
  it("ranks by distance, breaks ties by arrival, and pays an exact hit", () => {
    const answers = {
      [id(1)]: { value: guess(60), at: 10 }, // 10 off, first of the tie
      [id(2)]: { value: guess(50), at: 50 }, // exact, but slow
      [id(3)]: { value: guess(40), at: 20 }, // 10 off, second of the tie
      [id(4)]: { value: guess(0), at: 5 },
      [id(5)]: { value: guess(90), at: 6 },
      [id(6)]: { value: guess(100), at: 7 },
    }
    const byPlayer = Object.fromEntries(scoreNumber(q, answers).map((r) => [r.playerId, [r.rank, r.points, r.distance]]))
    expect(byPlayer).toEqual({
      [id(2)]: [1, 1500, 0],
      [id(1)]: [2, 700, 10],
      [id(3)]: [3, 500, 10],
      [id(5)]: [4, 300, 40],
      [id(4)]: [5, 100, 50],
      [id(6)]: [6, 0, 50],
    })
    expect(scoreNumber(q, answers).map((r) => r.playerId)).toEqual([id(4), id(5), id(6), id(1), id(3), id(2)])
  })
})

describe("veto", () => {
  const veto = (n: number) => startGame(lobby(n), SET, 1000, zero)

  it("opens round 1 with a ballot of 4 unplayed categories", () => {
    const s = veto(3)
    expect(s.phase).toMatchObject({ _tag: "Veto", round: 1, deadline: 1000 + VETO_MS })
    expect(s.phase._tag === "Veto" && s.phase.candidates).toHaveLength(4)
  })

  it("lets each player strike once per game; a bounced veto is not spent", () => {
    let s = veto(3)
    const [c1, c2] = s.phase._tag === "Veto" ? s.phase.candidates : []
    s = run(submitVeto(s, id(1), c1!, 1100))
    expect(rejected(submitVeto(s, id(1), c2!, 1200))).toBe(true) // already used
    expect(rejected(submitVeto(s, id(2), c1!, 1200))).toBe(true) // already struck
    s = run(submitVeto(s, id(2), c2!, 1300)) // the bounce did not spend it
    expect(s.game?.vetoes).toEqual({ [c1!]: id(1), [c2!]: id(2) })
  })

  it("never strikes the last category, and moves on once nobody can veto", () => {
    let s = veto(4)
    const cs = s.phase._tag === "Veto" ? s.phase.candidates : []
    s = run(submitVeto(s, id(1), cs[0]!, 1100))
    s = run(submitVeto(s, id(2), cs[1]!, 1200))
    // Two left; striking one more leaves a single category, which wins outright.
    s = run(submitVeto(s, id(3), cs[2]!, 1300))
    expect(s.phase).toMatchObject({ _tag: "Vote", options: [cs[3]], winner: cs[3], deadline: 1300 + VOTE_RESULT_MS })
  })

  it("closes early once no connected player has a veto left", () => {
    let s = veto(2)
    const cs = s.phase._tag === "Veto" ? s.phase.candidates : []
    s = run(submitVeto(s, id(1), cs[0]!, 1100))
    expect(s.phase._tag).toBe("Veto")
    s = setPresence(s, id(2), false, 1200, zero)
    expect(s.phase).toMatchObject({ _tag: "Vote", options: cs.slice(1), winner: null, deadline: 1200 + VOTE_MS })
  })

  it("skips the veto in later rounds when everyone already used theirs", () => {
    let s = veto(2)
    const cs = s.phase._tag === "Veto" ? s.phase.candidates : []
    s = run(submitVeto(s, id(1), cs[0]!, 1100))
    s = run(submitVeto(s, id(2), cs[1]!, 1200))
    s = toQuestions(s)
    for (let q = 0; q < 6; q++) s = finishReveal(tick(s, at(s), zero))
    expect(s.phase._tag).toBe("RoundEnd")
    expect(advance(s).phase).toMatchObject({ _tag: "Vote", round: 2 })
  })
})

describe("vote", () => {
  const vote = (n: number) => advance(startGame(lobby(n), SET, 1000, zero))
  const options = (s: RoomState) => (s.phase._tag === "Vote" ? s.phase.options : [])

  it("lets players change their vote and closes once everyone voted", () => {
    let s = vote(3)
    const [a, b] = options(s)
    s = run(submitVote(s, id(1), a!, 7000, zero))
    s = run(submitVote(s, id(1), b!, 7100, zero))
    s = run(submitVote(s, id(2), b!, 7200, zero))
    expect(s.phase).toMatchObject({ _tag: "Vote", winner: null })
    s = run(submitVote(s, id(3), a!, 7300, zero))
    expect(s.phase).toMatchObject({ _tag: "Vote", winner: b, deadline: 7300 + VOTE_RESULT_MS })
    expect(rejected(submitVote(s, id(3), b!, 7400, zero))).toBe(true)
  })

  it("breaks ties randomly among the leaders", () => {
    let s = vote(2)
    const [a, b] = options(s)
    s = run(submitVote(s, id(1), a!, 7000, zero))
    expect(run(submitVote(s, id(2), b!, 7100, () => 0.99)).phase).toMatchObject({ winner: b })
    expect(run(submitVote(s, id(2), b!, 7100, () => 0)).phase).toMatchObject({ winner: a })
  })

  it("rejects categories that are not on the ballot", () => {
    const s = vote(2)
    expect(rejected(submitVote(s, id(1), "nope", 7000, zero))).toBe(true)
  })

  it("starts the round with the winner after the announcement", () => {
    let s = vote(2)
    const [a] = options(s)
    s = advance(s) // nobody voted: random tie among all → the first
    expect(s.phase).toMatchObject({ _tag: "Vote", winner: a })
    s = advance(s)
    expect(s.phase).toMatchObject({ _tag: "Answering", round: 1, q: 0 })
    expect(s.game?.category.id).toBe(a)
  })
})

describe("question loop", () => {
  it("validates answers", () => {
    const s = started(3)
    const qid = question(s).id
    const t = opened(s) + 100
    expect(rejected(submitAnswer(s, id(1), "other", choice(0), t, zero))).toBe(true)
    expect(rejected(submitAnswer(s, id(1), qid, choice(9), t, zero))).toBe(true)
    expect(rejected(submitAnswer(s, id(1), qid, guess(3), t, zero))).toBe(true)
    expect(rejected(submitAnswer(s, id(9), qid, choice(0), t, zero))).toBe(true)
    expect(rejected(submitAnswer(s, id(1), qid, choice(0), at(s) + 1, zero))).toBe(true)
    expect(rejected(submitAnswer(answer(s, 1, choice(0)), id(1), qid, choice(1), t, zero))).toBe(true)
  })

  it("closes early once every connected player has answered, and a drop can close it", () => {
    let s = answer(started(3), 1, choice(0))
    s = answer(s, 2, choice(0))
    expect(s.phase._tag).toBe("Answering")
    s = setPresence(s, id(3), false, opened(s) + 500, zero)
    expect(s.phase).toMatchObject({ _tag: "Reveal", step: "distribution" })
  })

  it("walks the reveal steps, then opens the next question", () => {
    let s = advance(started(2))
    const steps = []
    for (let i = 0; i < REVEAL_STEPS.length; i++) {
      if (s.phase._tag === "Reveal") steps.push(s.phase.step)
      s = advance(s)
    }
    expect(steps).toEqual(["distribution", "correct", "order", "deltas"])
    expect(s.phase).toMatchObject({ _tag: "Answering", q: 1 })
    expect(s.game?.answers).toEqual({})
  })

  it("ignores early alarms", () => {
    const s = started(2)
    expect(tick(s, at(s) - 1, zero)).toBe(s)
  })

  it("gives closest number 20s and validates the range", () => {
    let s = started(2)
    for (let q = 0; q < 5; q++) s = finishReveal(advance(s))
    expect(question(s).kind).toBe("number")
    expect(at(s) - opened(s)).toBe(NUMBER_ANSWER_MS)
    expect(rejected(submitAnswer(s, id(1), question(s).id, guess(101), opened(s) + 1, zero))).toBe(true)
    expect(rejected(submitAnswer(s, id(1), question(s).id, choice(0), opened(s) + 1, zero))).toBe(true)
    s = answer(answer(s, 1, guess(50)), 2, guess(10))
    expect(s.game?.results.map((r) => r.points)).toEqual([1500, 700])
  })

  it("plays 3 rounds of different categories with round ends between, then Results", () => {
    let s = startGame(lobby(2), SET, 1000, zero)
    const rounds: { round: number; category: string }[] = []
    while (s.phase._tag !== "Results") {
      if (s.phase._tag === "Answering" && s.phase.q === 0) rounds.push({ round: s.phase.round as number, category: s.game!.category.id })
      if (s.phase._tag === "Answering" && question(s).kind === "mc") s = answer(s, 1, choice(2))
      if (s.phase._tag === "RoundEnd") expect(at(s)).toBeGreaterThanOrEqual(ROUND_END_MS)
      s = advance(s)
    }
    expect(rounds.map((r) => r.round)).toEqual([1, 2, 3])
    expect(new Set(rounds.map((r) => r.category)).size).toBe(3)
    expect(s.game?.playedCategories).toHaveLength(3)
    expect(s.game?.scores[id(1)]).toBe(3 * 5 * 1500)
    expect(nextDeadline(s)).toBeNull()
  })
})

describe("views", () => {
  it("never sends the correct answer to phones while answering", () => {
    let s = started(2)
    expect(JSON.stringify(playerView(s, id(1)))).not.toMatch(/"correct|"answer"/)
    for (let q = 0; q < 5; q++) s = finishReveal(advance(s))
    const view = playerView(s, id(1))
    expect(JSON.stringify(view)).not.toMatch(/"correct|"answer"/)
    expect(view.stage).toMatchObject({ _tag: "Answering", question: { kind: "number", range: { min: 0, max: 100 } } })
  })

  it("shows a phone its result only from the 'correct' step, and points only at 'deltas'", () => {
    let s = answer(started(2), 1, choice(2))
    s = answer(s, 2, choice(0))
    const mine = () => playerView(s, id(1)).stage as Extract<PlayerStage, { _tag: "Reveal" }>
    const score = () => hostView(s).players[0]!.score

    expect(mine().step).toBe("distribution")
    expect(mine().result).toBeUndefined()
    expect(score()).toBe(0)
    s = advance(s)
    expect(mine().result).toEqual({ correct: true, rank: 1, points: 1500, correctIndex: 2 })
    s = advance(advance(s))
    expect(mine().step).toBe("deltas")
    expect(score()).toBe(1500)
  })

  it("gives the TV the distribution, and the answer for closest number", () => {
    let s = started(3)
    s = answer(answer(answer(s, 1, choice(0)), 2, choice(0)), 3, choice(1))
    expect(hostView(s).stage).toMatchObject({ _tag: "Reveal", distribution: [2, 1, 0, 0], correctIndex: 2 })
    for (let q = 0; q < 4; q++) s = finishReveal(advance(s))
    s = finishReveal(s)
    expect(question(s).kind).toBe("number")
    s = advance(s)
    expect(hostView(s).stage).toMatchObject({ _tag: "Reveal", distribution: [], correctIndex: -1, answer: 50 })
  })

  it("shows the ballot with who vetoed what", () => {
    let s = startGame(lobby(2), SET, 1000, zero)
    const c = s.phase._tag === "Veto" ? s.phase.candidates[0]! : ""
    s = run(submitVeto(s, id(1), c, 1100))
    expect(hostView(s).stage).toMatchObject({ _tag: "Veto", vetoes: [{ categoryId: c, playerId: id(1) }] })
    expect(playerView(s, id(1)).stage).toMatchObject({ _tag: "Veto", canVeto: false })
    expect(playerView(s, id(2)).stage).toMatchObject({ _tag: "Veto", canVeto: true })
  })
})
