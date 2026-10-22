import { describe, expect, it } from "vitest"
import { fromDocument, parseSetDocument, SET_FORMAT, setDocumentJsonSchema, toDocument, type SetDocument } from "./document.js"
import { isPlayable } from "./rules.js"

const mc = (n: number) => ({ kind: "mc" as const, prompt: `Q${n}?`, options: ["a", "b", "c", "d"], answer: "c" })
const doc: SetDocument = {
  format: SET_FORMAT,
  title: "AI set",
  categories: ["A", "B", "C"].map((name) => ({
    name,
    questions: [
      ...Array.from({ length: 4 }, (_, i) => mc(i)),
      { kind: "tf", prompt: "True?", answer: false },
      { kind: "number", prompt: "How tall?", answer: 330, min: 100, max: 600, unit: "m" },
    ],
  })),
  race: Array.from({ length: 10 }, (_, i) => mc(i)),
}

const issues = (input: unknown) => {
  const result = parseSetDocument(input)
  return result.ok ? [] : result.issues
}

describe("set document", () => {
  it("imports a full document as a playable set", () => {
    const result = parseSetDocument(doc)
    expect(result.ok).toBe(true)
    const set = fromDocument(doc, "s")
    expect(isPlayable(set)).toBe(true)
    expect(set.categories[0]!.questions[0]).toMatchObject({ kind: "mc", options: ["a", "b", "c", "d"], correct: 2 })
    expect(set.categories[0]!.questions[4]).toMatchObject({ kind: "tf", correct: false })
    expect(set.categories[0]!.questions[5]).toMatchObject({ kind: "number", answer: 330, unit: "m" })
  })

  it("keeps the correct answer when shuffling options", () => {
    const set = fromDocument(doc, "s", () => 0)
    const q = set.race[0]!
    expect(q.options).not.toEqual(["a", "b", "c", "d"])
    expect(q.options[q.correct]).toBe("c")
  })

  it("round-trips through export", () => {
    expect(toDocument(fromDocument(doc, "s"))).toEqual(doc)
  })

  it("reports every structural problem with a JSON Pointer, unknown fields included", () => {
    const bad = {
      ...doc,
      extra: true,
      categories: [
        {
          name: "A",
          questions: [
            { kind: "mc", prompt: "Q?", options: ["a"], answer: "a" },
            { kind: "number", prompt: "N?", answer: 2.5, min: 0, max: 10 },
            { kind: "tf", prompt: "T?", answer: true, explanation: "hallucinated" },
          ],
        },
      ],
    }
    const paths = issues(bad).map((i) => i.path)
    expect(paths).toEqual(
      expect.arrayContaining([
        "/extra",
        "/categories/0/questions/0/options",
        "/categories/0/questions/1/answer",
        "/categories/0/questions/2/explanation",
      ]),
    )
  })

  it("checks MC answers against their options and number ranges", () => {
    const bad: SetDocument = {
      ...doc,
      categories: [
        {
          name: "A",
          questions: [
            { kind: "mc", prompt: "Q?", options: ["Paris", "Rome"], answer: "Berlin" },
            { kind: "mc", prompt: "Q?", options: ["Paris", "paris "], answer: "Paris" },
            { kind: "number", prompt: "N?", answer: 5, min: 5, max: 10 },
          ],
        },
      ],
    }
    expect(issues(bad)).toEqual([
      { path: "/categories/0/questions/0/answer", message: "must match one of the options" },
      { path: "/categories/0/questions/1/options", message: "has the answer more than once" },
      { path: "/categories/0/questions/2", message: "needs min < answer < max" },
    ])
  })

  it("rejects a document that isn't one", () => {
    expect(issues(null).length).toBeGreaterThan(0)
    expect(issues({ ...doc, format: "kif-set@2" }).map((i) => i.path)).toEqual(["/format"])
  })

  it("publishes a closed JSON Schema with an object at the root", () => {
    const schema = setDocumentJsonSchema()
    expect(schema).toMatchObject({ type: "object", additionalProperties: false, required: expect.arrayContaining(["format", "title", "categories", "race"]) })
    expect(JSON.stringify(schema)).not.toContain('"additionalProperties":true')
  })
})
