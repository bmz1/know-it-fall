import { describe, expect, it } from "vitest"
import { isPlayable, setProblems } from "./rules.js"
import type { GameSet, McQuestion, Question } from "./set.js"

const mc = (id: string): McQuestion => ({ id, kind: "mc", prompt: "Q?", options: ["a", "b", "c"], correct: 0 })
const category = (name: string, n = 6) => ({
  id: name,
  name,
  questions: Array.from({ length: n }, (_, i): Question => mc(`${name}${i}`)),
})
const playable: GameSet = {
  id: "s",
  title: "Set",
  categories: ["A", "B", "C", "D", "E", "F"].map((n) => category(n)),
  race: Array.from({ length: 10 }, (_, i) => mc(`r${i}`)),
}
const messages = (set: GameSet) => setProblems(set).map((p) => `${p.severity}: ${p.where}: ${p.message}`)

describe("setProblems", () => {
  it("accepts a full set", () => {
    expect(setProblems(playable)).toEqual([])
    expect(isPlayable(playable)).toBe(true)
  })

  it("needs 3 full categories, and recommends 6", () => {
    const three = { ...playable, categories: playable.categories.slice(0, 3) }
    expect(isPlayable(three)).toBe(true)
    expect(messages(three)).toEqual(["warning: Set: 6+ full categories give every round a 4-way vote (has 3)"])
    const thin = { ...playable, categories: [category("A"), category("B"), category("C", 5)] }
    expect(isPlayable(thin)).toBe(false)
    expect(messages(thin)).toContain("warning: C: has 5 of 6 questions, so it won't be on the ballot")
  })

  it("needs 10 race questions", () => {
    expect(messages({ ...playable, race: playable.race.slice(0, 9) })).toEqual([
      "error: Race pool: needs at least 10 questions (has 9)",
    ])
  })

  it("checks each question", () => {
    const bad: Question[] = [
      { id: "1", kind: "mc", prompt: " ", options: ["a", "a"], correct: 2 },
      { id: "2", kind: "number", prompt: "N?", answer: 5, min: 5, max: 10 },
      { id: "3", kind: "mc", prompt: "Q?", options: ["a", ""], correct: 0 },
      { id: "4", kind: "number", prompt: "N?", answer: 2.5, min: 0, max: 10 },
    ]
    const set = { ...playable, categories: [{ id: "x", name: "X", questions: [...bad, mc("5"), mc("6")] }] }
    expect(messages(set)).toEqual(
      expect.arrayContaining([
        "error: X · question 1: needs a question",
        "error: X · question 1: has duplicate options",
        "error: X · question 1: needs a correct option",
        "error: X · question 2: needs min < answer < max",
        "error: X · question 3: has an empty option",
        "error: X · question 4: needs whole numbers",
      ]),
    )
  })

  it("flags unnamed and duplicate categories and a missing title", () => {
    const set = { ...playable, title: "", categories: [...playable.categories, category("a")] }
    set.categories[1] = { ...set.categories[1]!, name: "" }
    expect(messages(set)).toEqual(
      expect.arrayContaining([
        "error: Set: needs a title",
        "error: Category 2: needs a name",
        "error: a: has the same name as another category",
      ]),
    )
  })
})
