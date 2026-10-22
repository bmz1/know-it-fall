import { Schema, SchemaIssue } from "effect"
import {
  MAX_CATEGORIES,
  MAX_CATEGORY_QUESTIONS,
  MAX_OPTION_LENGTH,
  MAX_PROMPT_LENGTH,
  MAX_RACE_QUESTIONS,
  MAX_TITLE_LENGTH,
} from "./rules.js"
import type { Category, GameSet, McQuestion, Question } from "./set.js"

// The set document: how sets travel in and out through the API (import,
// export), e.g. JSON generated outside the app. Unlike GameSet it has no ids or images, and an MC answer is the
// option's text rather than its index, so a mixed-up answer is caught instead
// of silently pointing at the wrong option.

export const SET_FORMAT = "kif-set@1"

const text = (max: number, description: string) =>
  Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(max)).annotate({ description })

const prompt = text(MAX_PROMPT_LENGTH, "The question as players read it.")

const DocChoice = Schema.Struct({
  kind: Schema.Literal("mc"),
  prompt,
  options: Schema.Array(text(MAX_OPTION_LENGTH, "One answer option."))
    .check(Schema.isMinLength(2), Schema.isMaxLength(4))
    .annotate({ description: "2 to 4 distinct options. Order doesn't matter: they are shuffled on import." }),
  answer: text(MAX_OPTION_LENGTH, "The correct option, written exactly as it appears in `options`."),
}).annotate({ identifier: "ChoiceQuestion", description: "Multiple choice with exactly one correct option." })

const DocTrueFalse = Schema.Struct({
  kind: Schema.Literal("tf"),
  prompt,
  answer: Schema.Boolean.annotate({ description: "Whether the statement is true." }),
}).annotate({ identifier: "TrueFalseQuestion", description: "A statement that is either true or false." })

const DocNumber = Schema.Struct({
  kind: Schema.Literal("number"),
  prompt,
  answer: Schema.Int.annotate({ description: "The exact answer, a whole number." }),
  min: Schema.Int.annotate({ description: "Lowest guess allowed; below the answer." }),
  max: Schema.Int.annotate({ description: "Highest guess allowed; above the answer." }),
  unit: Schema.optionalKey(Schema.String.annotate({ description: 'Shown after the number, e.g. "m" or "years".' })),
}).annotate({
  identifier: "NumberQuestion",
  description: "Closest number: players guess a whole number in min–max; the closest guesses score.",
})

const DocQuestion = Schema.Union([DocChoice, DocTrueFalse, DocNumber]).annotate({
  expected: 'a question with kind "mc", "tf" or "number"',
})
type DocChoice = typeof DocChoice.Type
type DocQuestion = typeof DocQuestion.Type

const DocCategory = Schema.Struct({
  name: Schema.String.check(Schema.isMinLength(1)).annotate({ description: "Category name, unique in the set." }),
  questions: Schema.Array(DocQuestion)
    .check(Schema.isMaxLength(MAX_CATEGORY_QUESTIONS))
    .annotate({ description: "At least 6 for the category to be on the ballot; mix kinds freely." }),
}).annotate({ identifier: "Category" })

export const SetDocument = Schema.Struct({
  format: Schema.Literal(SET_FORMAT),
  title: text(MAX_TITLE_LENGTH, "The set's title."),
  categories: Schema.Array(DocCategory)
    .check(Schema.isMaxLength(MAX_CATEGORIES))
    .annotate({ description: "At least 3 categories to be playable, 6+ recommended." }),
  race: Schema.Array(DocChoice)
    .check(Schema.isMaxLength(MAX_RACE_QUESTIONS))
    .annotate({ description: "The race finale's pool: at least 10 multiple choice questions." }),
}).annotate({ identifier: "SetDocument", title: "Know-It-Fall question set" })
export type SetDocument = typeof SetDocument.Type

/** A problem with a document, at a JSON Pointer into it ("" is the whole document). */
export interface DocumentIssue {
  path: string
  message: string
}

const pointer = (path: readonly PropertyKey[]) =>
  path.map((key) => `/${String(key).replaceAll("~", "~0").replaceAll("/", "~1")}`).join("")

const decode = Schema.decodeUnknownSync(SetDocument)
const formatIssue = SchemaIssue.makeFormatterStandardSchemaV1()

const normalize = (s: string) => s.trim().toLowerCase()

/** What a well-formed document can still get wrong, beyond what the JSON Schema can say. */
const contentIssues = (doc: SetDocument): DocumentIssue[] => {
  const issues: DocumentIssue[] = []
  const check = (q: DocQuestion, path: string) => {
    if (q.kind === "mc") {
      const matches = q.options.filter((o) => normalize(o) === normalize(q.answer)).length
      if (matches === 0) issues.push({ path: `${path}/answer`, message: "must match one of the options" })
      if (matches > 1) issues.push({ path: `${path}/options`, message: "has the answer more than once" })
    }
    if (q.kind === "number" && !(q.min < q.answer && q.answer < q.max)) {
      issues.push({ path, message: "needs min < answer < max" })
    }
  }
  doc.categories.forEach((c, i) => c.questions.forEach((q, j) => check(q, `/categories/${i}/questions/${j}`)))
  doc.race.forEach((q, j) => check(q, `/race/${j}`))
  return issues
}

/**
 * Checks untrusted JSON. Structural issues (unknown fields included) come all
 * at once; answer and range checks run once the structure is right.
 */
export const parseSetDocument = (
  input: unknown,
): { ok: true; document: SetDocument } | { ok: false; issues: DocumentIssue[] } => {
  let document: SetDocument
  try {
    document = decode(input, { onExcessProperty: "error", errors: "all" })
  } catch (e) {
    if (!Schema.isSchemaError(e)) throw e
    const { issues } = formatIssue(e.issue)
    return {
      ok: false,
      issues: issues.map((i) => ({
        path: pointer((i.path ?? []).map((p) => (typeof p === "object" ? p.key : p))),
        message: i.message,
      })),
    }
  }
  const issues = contentIssues(document)
  return issues.length > 0 ? { ok: false, issues } : { ok: true, document }
}

const shuffled = <A>(items: readonly A[], random: () => number): A[] => {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/**
 * A checked document as a GameSet. With `random`, MC options are shuffled:
 * generated sets tend to put the correct answer in the same slot.
 */
export const fromDocument = (doc: SetDocument, id: string, random?: () => number): GameSet => {
  let n = 0
  const choice = (q: DocChoice): McQuestion => {
    const options = random ? shuffled(q.options, random) : [...q.options]
    const correct = options.findIndex((o) => normalize(o) === normalize(q.answer))
    return { id: `${id}-q${n++}`, kind: "mc", prompt: q.prompt, options, correct }
  }
  const question = (q: DocQuestion): Question =>
    q.kind === "mc"
      ? choice(q)
      : q.kind === "tf"
        ? { id: `${id}-q${n++}`, kind: "tf", prompt: q.prompt, correct: q.answer }
        : {
            id: `${id}-q${n++}`,
            kind: "number",
            prompt: q.prompt,
            answer: q.answer,
            min: q.min,
            max: q.max,
            ...(q.unit ? { unit: q.unit } : {}),
          }
  return {
    id,
    title: doc.title,
    categories: doc.categories.map((c, i): Category => ({
      id: `${id}-c${i}`,
      name: c.name,
      questions: c.questions.map(question),
    })),
    race: doc.race.map(choice),
  }
}

/** A set as a document, for export. Images stay behind: documents don't carry them. */
export const toDocument = (set: GameSet): SetDocument => {
  const question = (q: Question): DocQuestion =>
    q.kind === "mc"
      ? { kind: "mc", prompt: q.prompt, options: q.options, answer: q.options[q.correct] ?? "" }
      : q.kind === "tf"
        ? { kind: "tf", prompt: q.prompt, answer: q.correct }
        : { kind: "number", prompt: q.prompt, answer: q.answer, min: q.min, max: q.max, ...(q.unit ? { unit: q.unit } : {}) }
  return {
    format: SET_FORMAT,
    title: set.title,
    categories: set.categories.map((c) => ({ name: c.name, questions: c.questions.map(question) })),
    race: set.race.map((q) => question(q) as DocChoice),
  }
}

/** The document's JSON Schema (draft 2020-12), for whatever generates documents. */
export const setDocumentJsonSchema = (): Record<string, unknown> => {
  const { schema, definitions } = Schema.toJsonSchemaDocument(SetDocument, { onExcessProperty: "error" })
  // Inline the root: some structured-output APIs want an object at the top, not a $ref.
  const { SetDocument: root, ...defs } = definitions as Record<string, Record<string, unknown>>
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    ...(root ?? schema),
    ...(Object.keys(defs).length > 0 ? { $defs: defs } : {}),
  }
}
