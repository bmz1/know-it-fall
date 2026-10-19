import { Schema } from "effect"

// Authored content. D1 stores `prompt` in a column and the rest of each kind's
// fields as the JSON payload; in memory a question is one flat struct.

/** Any question can carry a picture, shown on the TV and phones while it is open. */
const image = Schema.optional(Schema.String) // R2 key from `questionImageKey`

export const McQuestion = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal("mc"),
  prompt: Schema.String,
  image,
  options: Schema.Array(Schema.String).check(Schema.isMinLength(2), Schema.isMaxLength(4)),
  correct: Schema.Int,
})
export type McQuestion = typeof McQuestion.Type

export const TfQuestion = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal("tf"),
  prompt: Schema.String,
  image,
  correct: Schema.Boolean,
})
export type TfQuestion = typeof TfQuestion.Type

export const NumberQuestion = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal("number"),
  prompt: Schema.String,
  image,
  answer: Schema.Finite,
  min: Schema.Finite,
  max: Schema.Finite,
  unit: Schema.optional(Schema.String),
})
export type NumberQuestion = typeof NumberQuestion.Type

export const Question = Schema.Union([McQuestion, TfQuestion, NumberQuestion])
export type Question = typeof Question.Type
export type QuestionKind = Question["kind"]

export const Category = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  questions: Schema.Array(Question),
})
export type Category = typeof Category.Type

export const GameSet = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  categories: Schema.Array(Category),
  race: Schema.Array(McQuestion),
})
export type GameSet = typeof GameSet.Type

/** T/F is answered like a two-option MC: index 0 is "True", 1 is "False". */
export const TF_OPTIONS = ["True", "False"] as const

/** The options a phone shows for a choice question; empty for closest number. */
export const optionsOf = (q: Question): readonly string[] =>
  q.kind === "mc" ? q.options : q.kind === "tf" ? TF_OPTIONS : []

/** Index of the correct option for choice questions. */
export const correctIndexOf = (q: McQuestion | TfQuestion): number => (q.kind === "mc" ? q.correct : q.correct ? 0 : 1)

// Question images: JPEG or PNG, re-encoded and shrunk in the editor before upload.
export const MAX_QUESTION_IMAGE_BYTES = 1_000_000
export const MAX_QUESTION_IMAGE_SIDE = 1600

/** R2 key for a question image; served by the Worker at /api/images/<key>. */
export const questionImageKey = (setId: string, imageId: string) => `sets/${setId}/${imageId}`

/** Whether an image key belongs to this set, so a set can only show its own uploads. */
export const isSetImageKey = (setId: string, key: string) =>
  key.startsWith(`sets/${setId}/`) && /^[0-9a-f-]{36}$/.test(key.slice(`sets/${setId}/`.length))
