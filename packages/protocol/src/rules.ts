import type { Category, GameSet, Question } from "./set.js"

// Playable-set rules from the plan, checked in the editor and again when a set is picked.

export const MIN_CATEGORIES = 3
export const RECOMMENDED_CATEGORIES = 6
export const MIN_CATEGORY_QUESTIONS = 6
export const MIN_RACE_QUESTIONS = 10

// Size caps keep a set well inside a Durable Object's storage value limit.
export const MAX_CATEGORIES = 20
export const MAX_CATEGORY_QUESTIONS = 40
export const MAX_RACE_QUESTIONS = 30
export const MAX_TITLE_LENGTH = 80
export const MAX_PROMPT_LENGTH = 300
export const MAX_OPTION_LENGTH = 100

export interface SetProblem {
  /** "error" blocks playing the set; "warning" doesn't. */
  severity: "error" | "warning"
  /** Where the problem is, e.g. "Space · question 3" or "Race pool". */
  where: string
  message: string
}

const questionProblems = (q: Question, where: string): SetProblem[] => {
  const problems: string[] = []
  if (!q.prompt.trim()) problems.push("needs a question")
  if (q.prompt.length > MAX_PROMPT_LENGTH) problems.push(`question is over ${MAX_PROMPT_LENGTH} characters`)
  if (q.kind === "mc") {
    if (q.options.length < 2 || q.options.length > 4) problems.push("needs 2–4 options")
    if (q.options.some((o) => !o.trim())) problems.push("has an empty option")
    if (q.options.some((o) => o.length > MAX_OPTION_LENGTH))
      problems.push(`has an option over ${MAX_OPTION_LENGTH} characters`)
    if (new Set(q.options.map((o) => o.trim().toLowerCase())).size !== q.options.length)
      problems.push("has duplicate options")
    if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct >= q.options.length)
      problems.push("needs a correct option")
  }
  if (q.kind === "number") {
    if (![q.answer, q.min, q.max].every(Number.isFinite)) problems.push("needs an answer, min and max")
    else if (![q.answer, q.min, q.max].every(Number.isInteger)) problems.push("needs whole numbers")
    else if (!(q.min < q.answer && q.answer < q.max)) problems.push("needs min < answer < max")
  }
  return problems.map((message) => ({ severity: "error", where, message }))
}

/** How problems name a category: its name, or its position while unnamed. */
export const categoryWhere = (c: Category, i: number) => c.name.trim() || `Category ${i + 1}`

/** Everything wrong with a set, most important first. */
export const setProblems = (set: GameSet): SetProblem[] => {
  const problems: SetProblem[] = []
  const error = (where: string, message: string) => problems.push({ severity: "error", where, message })

  if (!set.title.trim()) error("Set", "needs a title")
  if (set.title.length > MAX_TITLE_LENGTH) error("Set", `title is over ${MAX_TITLE_LENGTH} characters`)

  const full = set.categories.filter((c) => c.questions.length >= MIN_CATEGORY_QUESTIONS)
  if (full.length < MIN_CATEGORIES) {
    error(
      "Set",
      `needs at least ${MIN_CATEGORIES} categories with ${MIN_CATEGORY_QUESTIONS}+ questions each (has ${full.length})`,
    )
  } else if (full.length < RECOMMENDED_CATEGORIES) {
    problems.push({
      severity: "warning",
      where: "Set",
      message: `${RECOMMENDED_CATEGORIES}+ full categories give every round a 4-way vote (has ${full.length})`,
    })
  }
  if (set.categories.length > MAX_CATEGORIES) error("Set", `has more than ${MAX_CATEGORIES} categories`)

  if (set.race.length < MIN_RACE_QUESTIONS) {
    error("Race pool", `needs at least ${MIN_RACE_QUESTIONS} questions (has ${set.race.length})`)
  }
  if (set.race.length > MAX_RACE_QUESTIONS) error("Race pool", `has more than ${MAX_RACE_QUESTIONS} questions`)
  if (set.race.some((q) => (q as Question).kind !== "mc")) error("Race pool", "can only hold multiple choice")

  const names = set.categories.map((c) => c.name.trim().toLowerCase())
  set.categories.forEach((c, i) => {
    const where = categoryWhere(c, i)
    if (!c.name.trim()) error(where, "needs a name")
    else if (names.indexOf(c.name.trim().toLowerCase()) !== i) error(where, "has the same name as another category")
    if (c.questions.length > 0 && c.questions.length < MIN_CATEGORY_QUESTIONS) {
      problems.push({
        severity: "warning",
        where,
        message: `has ${c.questions.length} of ${MIN_CATEGORY_QUESTIONS} questions, so it won't be on the ballot`,
      })
    }
    if (c.questions.length > MAX_CATEGORY_QUESTIONS) error(where, `has more than ${MAX_CATEGORY_QUESTIONS} questions`)
    c.questions.forEach((q, j) => problems.push(...questionProblems(q, `${where} · question ${j + 1}`)))
  })
  set.race.forEach((q, j) => problems.push(...questionProblems(q, `Race pool · question ${j + 1}`)))

  return problems.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "error" ? -1 : 1))
}

export const isPlayable = (set: GameSet) => setProblems(set).every((p) => p.severity !== "error")
