import {
  GameSet,
  isPlayable,
  McQuestion,
  NumberQuestion,
  setProblems,
  TfQuestion,
  type Category,
  type Question,
  type SetProblem,
} from "@kif/protocol"
import { Schema } from "effect"

// Sets in D1: one row per set, category and question; each question's
// kind-specific fields live in its JSON payload.

interface SetRow {
  id: string
  title: string
  updated_at: number
}
interface CategoryRow {
  id: string
  name: string
}
interface QuestionRow {
  category_id: string | null
  kind: string
  prompt: string
  payload: string
}

const decodeQuestion = Schema.decodeUnknownSync(Schema.Union([McQuestion, TfQuestion, NumberQuestion]))
export const decodeSet = Schema.decodeUnknownSync(GameSet)

const toQuestion = (row: QuestionRow, id: string): Question =>
  decodeQuestion({ ...JSON.parse(row.payload), id, kind: row.kind, prompt: row.prompt })

const payloadOf = (q: Question): string => {
  const { id: _id, kind: _kind, prompt: _prompt, ...rest } = q
  return JSON.stringify(rest)
}

export interface SetSummary {
  id: string
  title: string
  updatedAt: number
  playable: boolean
  categories: number
  questions: number
}

export const loadSet = async (db: D1Database, ownerId: string, setId: string): Promise<GameSet | null> => {
  const set = await db
    .prepare("SELECT id, title, updated_at FROM question_set WHERE id = ? AND owner_id = ?")
    .bind(setId, ownerId)
    .first<SetRow>()
  if (!set) return null
  const [categories, questions] = await db.batch([
    db.prepare("SELECT id, name FROM category WHERE set_id = ? ORDER BY position").bind(setId),
    db
      .prepare("SELECT category_id, kind, prompt, payload FROM question WHERE set_id = ? ORDER BY position")
      .bind(setId),
  ])
  const qs = (questions!.results as QuestionRow[]).map((row, i) => ({ row, id: `${setId}-q${i}` }))
  return {
    id: set.id,
    title: set.title,
    categories: (categories!.results as CategoryRow[]).map((c): Category => ({
      id: c.id,
      name: c.name,
      questions: qs.filter(({ row }) => row.category_id === c.id).map(({ row, id }) => toQuestion(row, id)),
    })),
    race: qs
      .filter(({ row }) => row.category_id === null)
      .map(({ row, id }) => toQuestion(row, id))
      .filter((q): q is McQuestion => q.kind === "mc"),
  }
}

export const listSets = async (db: D1Database, ownerId: string): Promise<SetSummary[]> => {
  const { results } = await db
    .prepare("SELECT id, title, updated_at FROM question_set WHERE owner_id = ? ORDER BY updated_at DESC")
    .bind(ownerId)
    .all<SetRow>()
  // Sets are small and few per author; loading them whole keeps "playable" honest.
  const sets = await Promise.all(results.map(async (row) => ({ row, set: await loadSet(db, ownerId, row.id) })))
  return sets.flatMap(({ row, set }) =>
    set
      ? [
          {
            id: set.id,
            title: set.title,
            updatedAt: row.updated_at,
            playable: isPlayable(set),
            categories: set.categories.length,
            questions: set.categories.reduce((n, c) => n + c.questions.length, 0) + set.race.length,
          },
        ]
      : [],
  )
}

export const createSet = async (db: D1Database, ownerId: string, title: string): Promise<string> => {
  const id = crypto.randomUUID()
  const now = Date.now()
  await db
    .prepare("INSERT INTO question_set (id, owner_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
    .bind(id, ownerId, title, now, now)
    .run()
  return id
}

/** Rows for a set's categories and questions, with fresh ids so a client can't reach rows outside its own set. */
const contentStatements = (db: D1Database, set: GameSet): D1PreparedStatement[] => {
  const statements: D1PreparedStatement[] = []
  const insertQuestion = db.prepare(
    "INSERT INTO question (id, set_id, category_id, pool, kind, prompt, payload, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  )
  let position = 0
  set.categories.forEach((c, i) => {
    const categoryId = crypto.randomUUID()
    statements.push(
      db
        .prepare("INSERT INTO category (id, set_id, name, position) VALUES (?, ?, ?, ?)")
        .bind(categoryId, set.id, c.name, i),
    )
    for (const q of c.questions) {
      statements.push(
        insertQuestion.bind(
          crypto.randomUUID(),
          set.id,
          categoryId,
          "main",
          q.kind,
          q.prompt,
          payloadOf(q),
          position++,
        ),
      )
    }
  })
  for (const q of set.race) {
    statements.push(
      insertQuestion.bind(crypto.randomUUID(), set.id, null, "race", q.kind, q.prompt, payloadOf(q), position++),
    )
  }
  return statements
}

/**
 * Replaces a set's contents in one batch (D1 runs a batch as a transaction).
 * Returns null if the set isn't the owner's.
 */
export const saveSet = async (db: D1Database, ownerId: string, set: GameSet): Promise<SetProblem[] | null> => {
  if (!(await ownsSet(db, ownerId, set.id))) return null
  await db.batch([
    db.prepare("UPDATE question_set SET title = ?, updated_at = ? WHERE id = ?").bind(set.title, Date.now(), set.id),
    db.prepare("DELETE FROM question WHERE set_id = ?").bind(set.id),
    db.prepare("DELETE FROM category WHERE set_id = ?").bind(set.id),
    ...contentStatements(db, set),
  ])
  return setProblems(set)
}

/** Creates a set with its contents in one batch, so a failed import leaves nothing behind. */
export const insertSet = async (db: D1Database, ownerId: string, set: GameSet): Promise<void> => {
  const now = Date.now()
  await db.batch([
    db
      .prepare("INSERT INTO question_set (id, owner_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
      .bind(set.id, ownerId, set.title, now, now),
    ...contentStatements(db, set),
  ])
}

export const ownsSet = async (db: D1Database, ownerId: string, setId: string): Promise<boolean> =>
  (await db.prepare("SELECT id FROM question_set WHERE id = ? AND owner_id = ?").bind(setId, ownerId).first()) !== null

export const deleteSet = async (db: D1Database, ownerId: string, setId: string): Promise<boolean> => {
  const result = await db.prepare("DELETE FROM question_set WHERE id = ? AND owner_id = ?").bind(setId, ownerId).run()
  return result.meta.changes > 0
}
