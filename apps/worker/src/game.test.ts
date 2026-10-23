import { avatarKey, type Category, type GameSet, type PlayerId, type PlayerStage, type Question } from "@kif/protocol"
import { Effect, Exit } from "effect"
import { describe, expect, it } from "vitest"
import {
  ANSWER_MS,
  EFFECT_MS,
  headStarts,
  nextDeadline,
  ranking,
  RUN_MS,
  REVEAL_STEPS,
  setPresence,
  skipWait,
  startGame,
  submitAnswer,
  submitHold,
  submitNextRound,
  submitTarget,
  submitVeto,
  submitVote,
  SETTLE_MS,
  STRIKE_MS,
  TARGETING_MS,
  tick,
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
/** Everyone taps ready for the next round. */
const allReady = (s: RoomState) => s.players.reduce((acc, p) => run(submitNextRound(acc, p.id, 0, zero)), s)
/** Whatever the current phase waits for: its deadline, or everyone ready between rounds. */
const advance = (s: RoomState) => (s.phase._tag === "RoundEnd" ? allReady(s) : tick(s, at(s), zero))

/** Through the vote (nobody votes; tie → first option) to the round's first question. */
const toQuestions = (s: RoomState) => {
  while (s.phase._tag !== "Answering") s = advance(s)
  return s
}

const started = (n: number) => toQuestions(startGame(lobby(n), SET, 1000, zero))

const question = (s: RoomState) => {
  if (!("q" in s.phase) || !s.game) throw new Error("no question")
  return s.game.questions[s.phase.q]!
}
/** When the current question's answering opened; its deadline can move, so not from that. */
const opened = (s: RoomState) => (s.phase._tag === "Answering" ? s.phase.openedAt : at(s) - ANSWER_MS)
const answer = (s: RoomState, n: number, value: ReturnType<typeof choice | typeof guess>, time = opened(s) + n) =>
  run(submitAnswer(s, id(n), question(s).id, value, time, zero))

/** Through the reveal and the next question's targeting (nobody attacks), to the next phase that waits on players. */
const finishReveal = (s: RoomState) => {
  while (s.phase._tag === "Reveal") s = advance(s)
  while (s.phase._tag === "Targeting") s = advance(s)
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

describe("vote", () => {
  const vote = (n: number) => startGame(lobby(n), SET, 1000, zero)
  const options = (s: RoomState) => (s.phase._tag === "Vote" ? s.phase.options : [])

  it("opens round 1 straight on a 4-category vote", () => {
    const s = vote(3)
    expect(s.phase).toMatchObject({ _tag: "Vote", round: 1, deadline: 1000 + VOTE_MS, winner: null })
    expect(options(s)).toHaveLength(4)
  })

  it("lets players change their vote and closes once everyone voted", () => {
    let s = vote(3)
    const [a, b] = options(s)
    s = run(submitVote(s, id(1), a!, 2000, zero))
    s = run(submitVote(s, id(1), b!, 2100, zero))
    s = run(submitVote(s, id(2), b!, 2200, zero))
    expect(s.phase).toMatchObject({ _tag: "Vote", winner: null })
    s = run(submitVote(s, id(3), a!, 2300, zero))
    expect(s.phase).toMatchObject({ _tag: "Vote", winner: b, forcedBy: null, deadline: 2300 + VOTE_RESULT_MS })
    expect(rejected(submitVote(s, id(3), b!, 2400, zero))).toBe(true)
  })

  it("breaks ties randomly among the leaders", () => {
    let s = vote(2)
    const [a, b] = options(s)
    s = run(submitVote(s, id(1), a!, 2000, zero))
    expect(run(submitVote(s, id(2), b!, 2100, () => 0.99)).phase).toMatchObject({ winner: b })
    expect(run(submitVote(s, id(2), b!, 2100, () => 0)).phase).toMatchObject({ winner: a })
  })

  it("rejects categories that are not on the ballot", () => {
    expect(rejected(submitVote(vote(2), id(1), "nope", 2000, zero))).toBe(true)
    expect(rejected(submitVeto(vote(2), id(1), "nope", 2000))).toBe(true)
  })

  it("starts the round with the winner after the announcement", () => {
    let s = vote(2)
    const [a] = options(s)
    s = advance(s) // nobody voted: random tie among all → the first
    expect(s.phase).toMatchObject({ _tag: "Vote", winner: a })
    s = advance(s)
    expect(s.phase).toMatchObject({ _tag: "Targeting", round: 1, q: 0 })
    expect(s.game?.category.id).toBe(a)
  })
})

describe("veto", () => {
  const vote = (n: number) => startGame(lobby(n), SET, 1000, zero)
  const options = (s: RoomState) => (s.phase._tag === "Vote" ? s.phase.options : [])

  it("forces a category over the majority and ends the vote at once", () => {
    let s = vote(3)
    const [a, b] = options(s)
    s = run(submitVote(s, id(1), a!, 2000, zero))
    s = run(submitVote(s, id(2), a!, 2100, zero))
    s = run(submitVeto(s, id(3), b!, 2200))
    expect(s.phase).toMatchObject({ _tag: "Vote", winner: b, forcedBy: id(3), deadline: 2200 + VOTE_RESULT_MS })
    expect(s.game?.vetoUsed).toEqual([id(3)])
  })

  it("can't be played once the vote is decided, so the first veto wins", () => {
    let s = vote(3)
    const [a, b] = options(s)
    s = run(submitVeto(s, id(1), a!, 2000))
    expect(rejected(submitVeto(s, id(2), b!, 2100))).toBe(true)
    expect(s.game?.vetoUsed).toEqual([id(1)])
  })

  it("is spent for the whole game", () => {
    let s = vote(2)
    s = run(submitVeto(s, id(1), options(s)[0]!, 2000))
    s = toQuestions(s)
    for (let q = 0; q < 6; q++) s = finishReveal(advance(s))
    expect(s.phase._tag).toBe("RoundEnd")
    s = advance(s)
    expect(s.phase).toMatchObject({ _tag: "Vote", round: 2 })
    expect(rejected(submitVeto(s, id(1), options(s)[0]!, at(s) - 1))).toBe(true)
    expect(run(submitVeto(s, id(2), options(s)[0]!, at(s) - 1)).phase).toMatchObject({ forcedBy: id(2) })
  })
})

describe("power-ups", () => {
  /** The first targeting phase of round 1; with random → 0 everyone holds a freeze. */
  const targeting = (n: number) => {
    let s = startGame(lobby(n), SET, 1000, zero)
    while (s.phase._tag !== "Targeting") s = advance(s)
    return s
  }
  const t = (s: RoomState) => at(s) - TARGETING_MS + 100

  it("hands everyone three random power-ups when the round's vote opens", () => {
    const s = startGame(lobby(3), SET, 1000, () => 0.7)
    const three = ["bomb", "bomb", "bomb"]
    expect(s.game?.powerUps).toEqual({ [id(1)]: three, [id(2)]: three, [id(3)]: three })
    expect(playerView(s, id(1)).powerUps).toEqual(three)
  })

  it("opens each question with targeting while anyone holds one", () => {
    const s = targeting(3)
    expect(s.phase).toMatchObject({ _tag: "Targeting", q: 0 })
    expect(at(s) - t(s)).toBe(TARGETING_MS - 100)
    expect(hostView(s).stage).toMatchObject({ _tag: "Targeting", teaser: { kind: "mc", index: 0, count: 6 } })
    expect(JSON.stringify(playerView(s, id(1)).stage)).not.toMatch(/prompt|options/)
  })

  it("spends one power-up on a hit; one attack per player, but a target can take several", () => {
    let s = targeting(3)
    s = run(submitTarget(s, id(1), id(3), "freeze", t(s), zero))
    expect(s.game?.powerUps[id(1)]).toEqual(["freeze", "freeze"])
    expect(s.game?.attacks).toEqual([{ from: id(1), target: id(3), effect: "freeze" }])
    expect(rejected(submitTarget(s, id(2), id(2), "freeze", t(s), zero))).toBe(true) // not yourself
    expect(rejected(submitTarget(s, id(2), id(1), "bomb", t(s), zero))).toBe(true) // not one you hold
    expect(rejected(submitTarget(s, id(1), id(2), "freeze", t(s), zero))).toBe(true) // one per question
    expect(hostView(s).stage).toMatchObject({ deciding: [id(2), id(3)], targeted: [id(3)] })
    s = run(submitTarget(s, id(2), id(3), "freeze", t(s), zero))
    expect(hostView(s).stage).toMatchObject({ deciding: [id(3)], targeted: [id(3), id(3)] })
  })

  it("ends targeting early once every connected holder attacked or held", () => {
    let s = targeting(3)
    s = run(submitTarget(s, id(1), id(2), "freeze", t(s), zero))
    s = run(submitHold(s, id(2), t(s), zero))
    expect(s.phase._tag).toBe("Targeting")
    s = setPresence(s, id(3), false, t(s), zero)
    expect(s.phase).toMatchObject({ _tag: "Strike", q: 0 })
  })

  it("lets a held power-up be used on a later question", () => {
    let s = targeting(2)
    s = run(submitHold(s, id(1), t(s), zero))
    s = run(submitHold(s, id(2), t(s), zero))
    expect(s.phase._tag).toBe("Answering")
    s = advance(s) // reveal
    while (s.phase._tag === "Reveal") s = advance(s)
    expect(s.phase).toMatchObject({ _tag: "Targeting", q: 1 })
    expect(run(submitTarget(s, id(1), id(2), "freeze", t(s), zero)).game?.attacks).toHaveLength(1)
  })

  it("skips targeting once nobody has a power-up left", () => {
    let s = targeting(2)
    for (let q = 0; q < 3; q++) {
      expect(s.phase).toMatchObject({ _tag: "Targeting", q })
      s = run(submitTarget(s, id(1), id(2), "freeze", t(s), zero))
      s = run(submitTarget(s, id(2), id(1), "freeze", t(s), zero))
      s = advance(advance(s)) // strike, then answering
      while (s.phase._tag === "Reveal") s = advance(s)
    }
    expect(s.phase).toMatchObject({ _tag: "Answering", q: 3 })
  })

  it("gives the target every hit and when each clears", () => {
    let s = targeting(3)
    s = run(submitTarget(s, id(1), id(2), "freeze", t(s), zero))
    s = run(submitTarget(s, id(3), id(2), "freeze", t(s), zero))
    s = advance(advance(s))
    const openedAt = s.phase._tag === "Answering" ? s.phase.openedAt : 0
    const clearBy = openedAt + EFFECT_MS
    expect(playerView(s, id(2)).stage).toMatchObject({
      _tag: "Answering",
      hits: [
        { effect: "freeze", from: id(1), clearBy },
        { effect: "freeze", from: id(3), clearBy },
      ],
    })
    expect(playerView(s, id(3)).stage).toMatchObject({ hits: [] })
    expect(hostView(s).stage).toMatchObject({ hits: [{ target: id(2) }, { target: id(2) }] })
  })

  it("shows everyone who hit whom before the question opens, only when someone attacked", () => {
    let s = targeting(2)
    s = run(submitTarget(s, id(1), id(2), "freeze", t(s), zero))
    const targetingEnds = at(s)
    s = advance(s)
    const strike = { _tag: "Strike", attacks: [{ from: id(1), target: id(2), effect: "freeze" }] }
    expect(at(s) - targetingEnds).toBe(STRIKE_MS)
    expect(hostView(s).stage).toMatchObject(strike)
    expect(playerView(s, id(2)).stage).toMatchObject(strike)
    expect(JSON.stringify(playerView(s, id(2)).stage)).not.toMatch(/prompt|options/)
    s = advance(s)
    expect(s.phase).toMatchObject({ _tag: "Answering", q: 0 })
    s = advance(s)
    while (s.phase._tag === "Reveal") s = advance(s)
    expect(s.phase).toMatchObject({ _tag: "Targeting", q: 1 })
    s = advance(s) // nobody attacked: straight to answering
    expect(s.phase).toMatchObject({ _tag: "Answering", q: 1 })
    expect(advance(s).phase).toMatchObject({ _tag: "Reveal", step: "distribution" })
  })

  it("expires unused power-ups at the round's end and deals new ones next round", () => {
    let s = targeting(2)
    for (let q = 0; q < 6; q++) s = finishReveal(advance(finishReveal(s)))
    while (s.phase._tag !== "RoundEnd") s = advance(s)
    expect(s.game?.powerUps).toEqual({})
    expect(playerView(s, id(1)).powerUps).toEqual([])
    s = advance(s)
    expect(s.phase).toMatchObject({ _tag: "Vote", round: 2 })
    expect(Object.values(s.game?.powerUps ?? {}).map((p) => p.length)).toEqual([3, 3])
  })
})

describe("round end", () => {
  /** Round 1 played with one attack on the first question and p1 answering everything right. */
  const roundEnd = (n: number) => {
    let s = startGame(lobby(n), SET, 1000, zero)
    while (s.phase._tag !== "Targeting") s = advance(s)
    s = run(submitTarget(s, id(2), id(1), "freeze", at(s) - 1, zero))
    while (s.phase._tag !== "RoundEnd") {
      if (s.phase._tag === "Answering" && question(s).kind === "mc" && !s.game?.answers[id(1)]) s = answer(s, 1, choice(2))
      else s = advance(s)
    }
    return s
  }

  it("waits for everyone, connected or not, with no deadline", () => {
    let s = roundEnd(3)
    expect(nextDeadline(s)).toBeNull()
    s = setPresence(s, id(3), false, 0, zero)
    s = run(submitNextRound(s, id(1), 0, zero))
    s = run(submitNextRound(s, id(2), 0, zero))
    expect(s.phase).toMatchObject({ _tag: "RoundEnd", ready: [id(1), id(2)] })
    s = run(submitNextRound(s, id(3), 0, zero))
    expect(s.phase).toMatchObject({ _tag: "Vote", round: 2 })
    expect(rejected(submitNextRound(s, id(1), 0, zero))).toBe(true)
  })

  it("lets only the VIP go on without the rest", () => {
    const s = roundEnd(3)
    expect(rejected(skipWait(s, id(2), 0, zero))).toBe(true)
    expect(run(skipWait(s, id(1), 0, zero)).phase).toMatchObject({ _tag: "Vote", round: 2 })
  })

  it("recaps the round's points and every attack", () => {
    const s = roundEnd(2)
    expect(hostView(s).stage).toEqual({
      _tag: "RoundEnd",
      round: 1,
      ready: [],
      gains: [
        { playerId: id(1), points: 5 * 1500 },
        { playerId: id(2), points: 0 },
      ],
      attacks: [{ from: id(2), target: id(1), effect: "freeze" }],
    })
    // The next round's recap starts fresh.
    let next = advance(s)
    while (next.phase._tag !== "RoundEnd") next = advance(next)
    expect(hostView(next).stage).toMatchObject({ round: 2, attacks: [], gains: [{ points: 0 }, { points: 0 }] })
  })
})

describe("race finale", () => {
  const RACE_SET: GameSet = {
    ...SET,
    race: Array.from({ length: 10 }, (_, i) => ({
      id: `r${i}`,
      kind: "mc" as const,
      prompt: "?",
      options: ["a", "b", "c", "d"],
      correct: 1,
    })),
  }
  /** Straight to the race's first question with these final scores (player n gets scores[n-1]). */
  const race = (scores: number[]) => {
    let s = startGame(lobby(scores.length), RACE_SET, 1000, zero)
    s = {
      ...s,
      game: { ...s.game!, scores: Object.fromEntries(scores.map((x, i) => [id(i + 1), x])) },
      phase: { _tag: "RoundEnd", round: 3, ready: [] },
    }
    return { roundEnd: s, started: allReady(s) }
  }
  const toAnswering = (s: RoomState) => {
    while (s.phase._tag === "Targeting") s = advance(s)
    return s
  }
  const raceAnswer = (s: RoomState, n: number, index: number, dt = n) =>
    run(submitAnswer(s, id(n), question(s).id, choice(index), opened(s) + dt, zero))
  const pos = (s: RoomState) => s.game?.race?.positions

  it("gives head starts by final rank: 4 for the leader, 0 for last, ties share the better", () => {
    const { roundEnd } = race([3000, 1000, 0])
    expect(headStarts(roundEnd)).toEqual({ [id(1)]: 4, [id(2)]: 2, [id(3)]: 0 })
    expect(headStarts(race([500, 500, 0, 0, 100]).roundEnd)).toEqual({
      [id(1)]: 4,
      [id(2)]: 4,
      [id(5)]: 2,
      [id(3)]: 1,
      [id(4)]: 1,
    })
    expect(hostView(roundEnd).stage).toMatchObject({ _tag: "RoundEnd", round: 3, race: { length: 15 } })
  })

  it("starts with one power-up each and race questions on the same clock", () => {
    const { started } = race([3000, 1000, 0])
    expect(started.phase).toMatchObject({ _tag: "Targeting", round: "race", q: 0 })
    expect(Object.values(started.game?.powerUps ?? {}).map((p) => p.length)).toEqual([1, 1, 1])
    expect(hostView(started).stage).toMatchObject({ _tag: "Targeting", track: { length: 15 } })
    const s = toAnswering(started)
    expect(s.phase._tag === "Answering" && s.phase.deadline - s.phase.openedAt).toBe(ANSWER_MS)
    expect(question(s).id).toBe("r0")
  })

  it("moves the first 3 correct answers +3 / +2 / +1 and leaves everyone else", () => {
    let s = toAnswering(race([0, 0, 0, 0, 0]).started)
    s = raceAnswer(s, 5, 1, 1)
    s = raceAnswer(s, 1, 0, 2) // wrong
    s = raceAnswer(s, 3, 1, 3)
    s = raceAnswer(s, 2, 1, 4)
    s = advance(raceAnswer(s, 4, 1, 5)) // 4th correct: stays
    expect(s.phase).toMatchObject({ _tag: "Run", q: 0, deadline: at(s) })
    expect(at(s)).toBeGreaterThan(0)
    expect(s.game?.race?.moved).toEqual({ [id(5)]: 3, [id(3)]: 2, [id(2)]: 1 })
    expect(pos(s)).toMatchObject({ [id(1)]: 4, [id(5)]: 7, [id(3)]: 6, [id(2)]: 5, [id(4)]: 4 })
    expect(playerView(s, id(5)).stage).toMatchObject({ _tag: "Run", correct: true, moved: 3, position: 7, correctIndex: 1 })
    expect(s.game?.scores).toEqual({ [id(1)]: 0, [id(2)]: 0, [id(3)]: 0, [id(4)]: 0, [id(5)]: 0 })
  })

  it("ends when someone crosses; if several cross on one question, the faster answer wins", () => {
    let s = toAnswering(race([0, 0, 0]).started)
    s = { ...s, game: { ...s.game!, race: { ...s.game!.race!, positions: { [id(1)]: 13, [id(2)]: 14, [id(3)]: 2 } } } }
    s = raceAnswer(s, 2, 0, 1) // wrong
    s = raceAnswer(s, 1, 1, 2) // 13 + 3 = 16
    s = advance(raceAnswer(s, 3, 1, 3))
    expect(s.game?.race?.winner).toBe(id(1))
    expect(hostView(s).stage).toMatchObject({ _tag: "Run", winner: id(1) })
    s = advance(s)
    expect(s.phase._tag).toBe("Results")
    expect(hostView(s).stage).toEqual({ _tag: "Results", ranking: [id(1), id(2), id(3)], raceWinner: id(1) })

    let t = toAnswering(race([0, 0, 0]).started)
    t = { ...t, game: { ...t.game!, race: { ...t.game!.race!, positions: { [id(1)]: 14, [id(2)]: 14, [id(3)]: 0 } } } }
    t = raceAnswer(t, 2, 1, 1) // first correct: +3 → 17
    t = raceAnswer(t, 1, 1, 2) // second: +2 → 16, also across
    t = advance(raceAnswer(t, 3, 0, 3))
    expect(t.game?.race?.winner).toBe(id(2))
  })

  it("after 10 questions with no finisher, the furthest runner wins, then game score", () => {
    let s = race([100, 300, 200]).started
    for (let q = 0; q < 10; q++) {
      s = toAnswering(s)
      s = advance(s) // nobody answers
      expect(s.phase._tag).toBe("Run")
      s = advance(s)
    }
    expect(s.phase._tag).toBe("Results")
    expect(ranking(s)).toEqual([id(2), id(3), id(1)]) // head starts 4 / 2 / 0 by score
    expect(hostView(s).stage).toMatchObject({ _tag: "Results", raceWinner: id(2) })
    expect(s.game?.powerUps).toEqual({})
  })

  it("skips straight to Results when the set has no race questions", () => {
    let s = startGame(lobby(2), SET, 1000, zero)
    s = { ...s, phase: { _tag: "RoundEnd", round: 3, ready: [] } }
    expect(allReady(s).phase._tag).toBe("Results")
    expect(RUN_MS).toBeGreaterThan(0)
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
  })

  it("lets an answer change until the deadline; the last change decides answer order", () => {
    let s = started(3)
    const t0 = opened(s)
    s = answer(s, 1, choice(2), t0 + 1)
    s = answer(s, 2, choice(2), t0 + 2)
    s = answer(answer(s, 1, choice(0), t0 + 3000), 1, choice(2), t0 + 3500) // changed, then back
    expect(hostView(s).stage).toMatchObject({ answered: [id(1), id(2)] })
    expect(playerView(s, id(1)).stage).toMatchObject({ _tag: "Answering", answer: choice(2) })
    s = answer(s, 2, choice(2), t0 + 3600) // the same answer again changes nothing
    s = answer(s, 3, choice(2), t0 + 4000)
    s = advance(s)
    expect(s.game?.results.map((r) => [r.playerId, r.rank])).toEqual([
      [id(2), 1],
      [id(1), 2],
      [id(3), 3],
    ])
  })

  it("closes SETTLE_MS after the last change once every connected player has answered", () => {
    let s = started(3)
    const t0 = opened(s)
    s = answer(answer(s, 1, choice(0), t0 + 1000), 2, choice(1), t0 + 2000)
    expect(at(s)).toBe(t0 + ANSWER_MS)
    s = answer(s, 3, choice(2), t0 + 3000)
    expect(s.phase).toMatchObject({ _tag: "Answering", deadline: t0 + 3000 + SETTLE_MS })
    s = answer(s, 1, choice(3), t0 + 4000) // a change restarts the wait
    expect(at(s)).toBe(t0 + 4000 + SETTLE_MS)
    expect(tick(s, t0 + 4000 + SETTLE_MS, zero).phase).toMatchObject({ _tag: "Reveal", step: "distribution" })
    // Never later than the question's own deadline.
    s = answer(s, 2, choice(3), t0 + 5500)
    expect(at(s)).toBe(t0 + 7500)
    s = answer(s, 3, choice(0), t0 + 7000)
    s = answer(s, 1, choice(0), t0 + 8500)
    expect(at(s)).toBe(t0 + ANSWER_MS)
  })

  it("counts a drop: the rest answered long ago closes at once, otherwise it waits the full time", () => {
    let s = started(3)
    const t0 = opened(s)
    s = answer(answer(s, 1, choice(0), t0 + 1), 2, choice(0), t0 + 2)
    s = setPresence(s, id(3), false, t0 + 5000, zero)
    expect(s.phase).toMatchObject({ _tag: "Reveal", step: "distribution" })
    let t = answer(answer(started(3), 1, choice(0), t0 + 1), 2, choice(0), t0 + 2)
    t = setPresence(t, id(3), false, t0 + 500, zero)
    expect(t.phase).toMatchObject({ _tag: "Answering", deadline: t0 + 2 + SETTLE_MS })
    t = setPresence(t, id(3), true, t0 + 600, zero) // back without an answer
    expect(at(t)).toBe(t0 + ANSWER_MS)
  })

  it("walks the reveal steps, then opens the next question", () => {
    let s = advance(started(2))
    const steps = []
    while (s.phase._tag === "Reveal") {
      steps.push(s.phase.step)
      s = advance(s)
    }
    expect(steps).toEqual(["distribution", "correct", "order", "deltas"])
    expect(s.phase).toMatchObject({ _tag: "Targeting", q: 1 })
    expect(s.game?.answers).toEqual({})
  })

  it("ignores early alarms", () => {
    const s = started(2)
    expect(tick(s, at(s) - 1, zero)).toBe(s)
  })

  it("gives closest number the same clock and validates the range", () => {
    let s = started(2)
    for (let q = 0; q < 5; q++) s = finishReveal(advance(s))
    expect(question(s).kind).toBe("number")
    expect(s.phase._tag === "Answering" && s.phase.deadline - s.phase.openedAt).toBe(ANSWER_MS)
    expect(rejected(submitAnswer(s, id(1), question(s).id, guess(101), opened(s) + 1, zero))).toBe(true)
    expect(rejected(submitAnswer(s, id(1), question(s).id, guess(2.5), opened(s) + 1, zero))).toBe(true)
    expect(rejected(submitAnswer(s, id(1), question(s).id, choice(0), opened(s) + 1, zero))).toBe(true)
    s = advance(answer(answer(s, 1, guess(50)), 2, guess(10)))
    expect(s.game?.results.map((r) => r.points)).toEqual([1500, 700])
  })

  it("plays 3 rounds of different categories with round ends between, then Results", () => {
    let s = startGame(lobby(2), SET, 1000, zero)
    const rounds: { round: number; category: string }[] = []
    while (s.phase._tag !== "Results") {
      if (s.phase._tag === "Answering" && s.phase.q === 0) rounds.push({ round: s.phase.round as number, category: s.game!.category.id })
      if (s.phase._tag === "Answering" && question(s).kind === "mc") s = answer(s, 1, choice(2))
      if (s.phase._tag === "RoundEnd") expect(nextDeadline(s)).toBeNull()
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
    s = advance(answer(s, 2, choice(0)))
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
    s = advance(answer(answer(answer(s, 1, choice(0)), 2, choice(0)), 3, choice(1)))
    expect(hostView(s).stage).toMatchObject({ _tag: "Reveal", distribution: [2, 1, 0, 0], correctIndex: 2 })
    s = finishReveal(s)
    for (let q = 1; q < 5; q++) s = finishReveal(advance(s))
    expect(question(s).kind).toBe("number")
    s = advance(s)
    expect(hostView(s).stage).toMatchObject({ _tag: "Reveal", distribution: [], correctIndex: -1, answer: 50 })
  })

  it("shows the ballot, and who forced the winner", () => {
    let s = startGame(lobby(2), SET, 1000, zero)
    const c = s.phase._tag === "Vote" ? s.phase.options[1]! : ""
    expect(playerView(s, id(1)).stage).toMatchObject({ _tag: "Vote", canVeto: true })
    s = run(submitVeto(s, id(1), c, 1100))
    expect(hostView(s).stage).toMatchObject({ _tag: "Vote", winner: c, forcedBy: id(1) })
    expect(playerView(s, id(1)).stage).toMatchObject({ _tag: "Vote", canVeto: false })
    expect(playerView(s, id(2)).stage).toMatchObject({ _tag: "Vote", canVeto: true })
  })
  it("shows a question's image on the TV and phones once answering opens, not while targeting", () => {
    const image = "sets/t/00000000-0000-4000-8000-000000000000"
    const withImages: GameSet = {
      ...SET,
      categories: SET.categories.map((c) => ({ ...c, questions: c.questions.map((q) => ({ ...q, image })) })),
    }
    let s = startGame(lobby(2), withImages, 1000, zero)
    while (s.phase._tag !== "Targeting") s = advance(s)
    expect(JSON.stringify([hostView(s), playerView(s, id(1))])).not.toContain(image)
    s = advance(s)
    expect(hostView(s).stage).toMatchObject({ _tag: "Answering", question: { image } })
    expect(playerView(s, id(1)).stage).toMatchObject({ _tag: "Answering", question: { image } })
  })
})
