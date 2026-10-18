import { avatarKey, type PlayerId, type PlayerStage } from "@kif/protocol"
import { Effect, Exit } from "effect"
import { describe, expect, it } from "vitest"
import { ANSWER_MS, nextDeadline, REVEAL_STEPS, setPresence, startGame, submitAnswer, tick } from "./game.js"
import { join, seat } from "./lobby.js"
import { SAMPLE_SET } from "./sample-set.js"
import { scoreChoice } from "./scoring.js"
import { newRoom, type RoomState } from "./state.js"
import { hostView, playerView } from "./views.js"

const id = (n: number) => `p${n}` as PlayerId
const run = <A, E>(e: Effect.Effect<A, E>) => Effect.runSync(e)
const rejected = <A, E>(e: Effect.Effect<A, E>) => Exit.isFailure(Effect.runSyncExit(e))
const choice = (index: number) => ({ _tag: "Choice" as const, index })

/** A started game with n players on the first Space question (random → 0 picks Space). */
const started = (n: number): RoomState => {
  let s = newRoom("ABCD", 0)
  for (let i = 1; i <= n; i++) {
    s = run(seat(s, undefined, { id: id(i), token: `t${i}` })).state
    s = run(join(s, id(i), `P${i}`, avatarKey("ABCD", id(i)), 0))
  }
  return startGame(s, SAMPLE_SET, 1000, () => 0)
}

const question = (s: RoomState) => {
  if (!("q" in s.phase) || !s.game) throw new Error("no question")
  return s.game.questions[s.phase.q]!
}
const correctIdx = (s: RoomState) => {
  const q = question(s)
  return q.kind === "mc" ? q.correct : q.kind === "tf" ? (q.correct ? 0 : 1) : -1
}
const answer = (s: RoomState, n: number, index: number, at: number) =>
  run(submitAnswer(s, id(n), question(s).id, choice(index), at))
const stage = (view: { stage: unknown }) => view.stage
const advance = (s: RoomState) => tick(s, nextDeadline(s)!)

/** Advance through every reveal step to the next question. */
const finishReveal = (s: RoomState) => {
  for (let i = 0; i < REVEAL_STEPS.length; i++) s = tick(s, nextDeadline(s)!)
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

describe("question loop", () => {
  it("starts on the first question of one category with zeroed scores", () => {
    const s = started(2)
    expect(s.phase).toEqual({ _tag: "Answering", round: 1, q: 0, deadline: 1000 + ANSWER_MS })
    expect(s.game?.category.name).toBe("Space")
    expect(s.game?.scores).toEqual({ [id(1)]: 0, [id(2)]: 0 })
  })

  it("validates answers", () => {
    const s = started(2)
    const qid = question(s).id
    expect(rejected(submitAnswer(s, id(1), "other", choice(0), 1100))).toBe(true)
    expect(rejected(submitAnswer(s, id(1), qid, choice(9), 1100))).toBe(true)
    expect(rejected(submitAnswer(s, id(1), qid, { _tag: "Guess", value: 3 }, 1100))).toBe(true)
    expect(rejected(submitAnswer(s, id(9), qid, choice(0), 1100))).toBe(true)
    expect(rejected(submitAnswer(s, id(1), qid, choice(0), 1000 + ANSWER_MS + 1))).toBe(true)
    expect(rejected(submitAnswer(answer(started(3), 1, 0, 1100), id(1), qid, choice(1), 1200))).toBe(true)
  })

  it("closes early once every connected player has answered", () => {
    let s = answer(started(2), 1, 0, 1100)
    expect(s.phase._tag).toBe("Answering")
    s = answer(s, 2, 0, 1200)
    expect(s.phase).toMatchObject({ _tag: "Reveal", step: "distribution", deadline: 1200 + REVEAL_STEPS[0]![1] })
  })

  it("does not wait for disconnected players, and a drop can close the question", () => {
    let s = answer(started(3), 1, 0, 1100)
    s = setPresence(s, id(3), false, 1150)
    expect(s.phase._tag).toBe("Answering")
    s = setPresence(s, id(2), false, 1200)
    expect(s.phase._tag).toBe("Reveal")
  })

  it("reveals on the deadline even if nobody answered", () => {
    const s = tick(started(2), 1000 + ANSWER_MS)
    expect(s.phase._tag).toBe("Reveal")
    expect(s.game?.results).toEqual([])
  })

  it("walks the reveal steps, then opens the next question", () => {
    let s = tick(started(2), 1000 + ANSWER_MS)
    const steps = []
    for (let i = 0; i < REVEAL_STEPS.length; i++) {
      if (s.phase._tag === "Reveal") steps.push(s.phase.step)
      s = tick(s, nextDeadline(s)!)
    }
    expect(steps).toEqual(["distribution", "correct", "order", "deltas"])
    expect(s.phase).toMatchObject({ _tag: "Answering", q: 1 })
    expect(s.game?.answers).toEqual({})
  })

  it("ignores early alarms", () => {
    const s = started(2)
    expect(tick(s, 1000 + ANSWER_MS - 1)).toBe(s)
  })

  it("ends in Results after 6 questions with scores summed", () => {
    let s = started(2)
    for (let q = 0; q < 6; q++) {
      const at = (s.phase as { deadline: number }).deadline - ANSWER_MS + 100
      s = answer(s, 1, correctIdx(s), at)
      s = answer(s, 2, correctIdx(s) === 0 ? 1 : 0, at + 50)
      s = finishReveal(s)
    }
    expect(s.phase._tag).toBe("Results")
    expect(s.game?.scores).toEqual({ [id(1)]: 6 * 1500, [id(2)]: 0 })
    expect(nextDeadline(s)).toBeNull()
  })
})

describe("views", () => {
  it("never sends the correct answer to phones while answering", () => {
    const s = started(2)
    const text = JSON.stringify(playerView(s, id(1)))
    expect(text).not.toMatch(/"correct/)
    expect(stage(playerView(s, id(1)))).toMatchObject({ _tag: "Answering", question: { index: 0, count: 6 } })
  })

  it("shows a phone its result only from the 'correct' step, and points only at 'deltas'", () => {
    let s = answer(started(2), 1, correctIdx(started(2)), 1100)
    s = answer(s, 2, correctIdx(s) === 0 ? 1 : 0, 1200)
    const mine = () => stage(playerView(s, id(1))) as Extract<PlayerStage, { _tag: "Reveal" }>
    const score = () => hostView(s).players[0]!.score

    expect(mine().step).toBe("distribution")
    expect(mine().result).toBeUndefined()
    expect(score()).toBe(0)
    s = advance(s)
    expect(mine().result).toEqual({ correct: true, rank: 1, points: 1500, correctIndex: correctIdx(s) })
    s = advance(advance(s))
    expect(mine().step).toBe("deltas")
    expect(score()).toBe(1500)
  })

  it("gives the TV the answer distribution", () => {
    let s = answer(started(3), 1, 0, 1100)
    s = answer(s, 2, 0, 1200)
    s = answer(s, 3, 1, 1300)
    expect(stage(hostView(s))).toMatchObject({ _tag: "Reveal", distribution: [2, 1, 0, 0] })
  })
})
