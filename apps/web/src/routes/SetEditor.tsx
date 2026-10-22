import { api, newId } from "@/api"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { KIND_META, QuestionCard } from "@/edit/QuestionCard"
import { cn } from "@/lib/utils"
import {
  categoryWhere,
  MAX_TITLE_LENGTH,
  MIN_CATEGORY_QUESTIONS,
  MIN_RACE_QUESTIONS,
  setProblems,
  toDocument,
  type Category,
  type GameSet,
  type McQuestion,
  type Question,
  type QuestionKind,
} from "@kif/protocol"
import { ArrowLeft, CircleAlert, CircleCheck, Download, Loader2, Plus, Trash2, TriangleAlert } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

const blank = (kind: QuestionKind): Question => {
  const id = newId()
  if (kind === "mc") return { id, kind, prompt: "", options: ["", ""], correct: 0 }
  if (kind === "tf") return { id, kind, prompt: "", correct: true }
  return { id, kind, prompt: "", answer: 50, min: 0, max: 100 }
}

/** Saves the set as a set document, unsaved edits included; images stay behind. */
const exportSet = (set: GameSet) => {
  const blob = new Blob([JSON.stringify(toDocument(set), null, 2)], { type: "application/json" })
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = `${set.title.trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "set"}.json`
  link.click()
  URL.revokeObjectURL(link.href)
}

const move = <A,>(items: readonly A[], i: number, delta: -1 | 1): A[] => {
  const j = i + delta
  if (j < 0 || j >= items.length) return [...items]
  const out = [...items]
  ;[out[i], out[j]] = [out[j]!, out[i]!]
  return out
}

/** Problems keyed by where they are, e.g. "Space · question 3". */
const groupProblems = (set: GameSet) => {
  const all = setProblems(set)
  const byWhere = new Map<string, string[]>()
  for (const p of all) byWhere.set(p.where, [...(byWhere.get(p.where) ?? []), p.message])
  return { all, byWhere }
}

export const SetEditor = ({ id }: { id: string }) => {
  const [set, setSet] = useState<GameSet | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  // New questions open straight away; loaded ones start collapsed.
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  // Leaving on purpose (after deleting) skips the unsaved-changes prompt.
  const leaving = useRef(false)

  useEffect(() => {
    // A response for a superseded load must not overwrite edits made since.
    let current = true
    api<GameSet>(`/api/sets/${id}`).then(
      (loaded) => current && setSet(loaded),
      (e: Error) => current && toast.error(e.message),
    )
    return () => {
      current = false
    }
  }, [id])

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      if (!leaving.current) e.preventDefault()
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const problems = useMemo(() => (set ? groupProblems(set) : null), [set])

  if (!set || !problems) return <Loader2 className="mx-auto mt-32 size-8 animate-spin text-muted-foreground" />

  const update = (next: GameSet) => {
    setSet(next)
    setDirty(true)
  }
  const updateCategory = (i: number, c: Category) =>
    update({ ...set, categories: set.categories.map((x, j) => (j === i ? c : x)) })
  const addQuestion = (q: Question) => {
    setFresh(new Set(fresh).add(q.id))
    return q
  }

  const save = async () => {
    setSaving(true)
    try {
      await api(`/api/sets/${id}`, { method: "PUT", body: JSON.stringify(set) })
      setDirty(false)
      toast.success("Saved")
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    try {
      await api(`/api/sets/${id}`, { method: "DELETE" })
      leaving.current = true
      location.href = "/edit"
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const errors = problems.all.filter((p) => p.severity === "error")
  const warnings = problems.all.filter((p) => p.severity === "warning")
  const setLevel = problems.all.filter((p) => !p.where.includes(" · question "))

  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col gap-6 px-4 pt-6 pb-28">
      <header className="flex flex-col gap-3">
        <a href="/edit" className="flex items-center gap-1 text-sm text-muted-foreground">
          <ArrowLeft className="size-4" /> Your sets
        </a>
        <Input
          aria-label="Set title"
          value={set.title}
          maxLength={MAX_TITLE_LENGTH}
          onChange={(e) => update({ ...set, title: e.target.value })}
          className="h-14 text-2xl font-black"
        />
      </header>

      <Card className={cn(errors.length ? "border-destructive/60" : "border-emerald-600/60")}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {errors.length ? (
              <>
                <CircleAlert className="size-5 text-destructive" /> Not playable yet
              </>
            ) : (
              <>
                <CircleCheck className="size-5 text-emerald-500" /> Ready to play
              </>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 text-sm">
          <p className="text-muted-foreground">
            A game plays 3 rounds from categories with {MIN_CATEGORY_QUESTIONS}+ questions, then a race finale from{" "}
            {MIN_RACE_QUESTIONS}+ multiple-choice questions.
          </p>
          {setLevel.map((p) => (
            <p
              key={`${p.where}${p.message}`}
              className={p.severity === "error" ? "text-destructive" : "text-amber-500"}
            >
              {p.severity === "error" ? (
                <CircleAlert className="mr-1 inline size-4" />
              ) : (
                <TriangleAlert className="mr-1 inline size-4" />
              )}
              {p.where}: {p.message}
            </p>
          ))}
          {errors.length - setLevel.filter((p) => p.severity === "error").length > 0 && (
            <p className="text-destructive">
              {errors.length - setLevel.filter((p) => p.severity === "error").length} question problem(s), marked below.
            </p>
          )}
          {warnings.length === 0 && errors.length === 0 && <p className="text-emerald-500">No problems.</p>}
        </CardContent>
      </Card>

      {set.categories.map((c, i) => {
        const where = categoryWhere(c, i)
        return (
          <Card key={c.id}>
            <CardHeader className="flex flex-row items-center gap-3">
              <Input
                aria-label={`Category ${i + 1} name`}
                placeholder={`Category ${i + 1}`}
                value={c.name}
                onChange={(e) => updateCategory(i, { ...c, name: e.target.value })}
                className="font-bold"
              />
              <Badge
                variant="outline"
                className={cn(c.questions.length >= MIN_CATEGORY_QUESTIONS && "border-emerald-600 text-emerald-500")}
              >
                {c.questions.length}/{MIN_CATEGORY_QUESTIONS}
              </Badge>
              <ConfirmDelete
                what={`the category “${where}”`}
                skip={c.questions.length === 0}
                onConfirm={() => update({ ...set, categories: set.categories.filter((_, j) => j !== i) })}
              />
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {c.questions.map((q, j) => (
                <QuestionCard
                  key={q.id}
                  setId={id}
                  question={q}
                  index={j}
                  startOpen={fresh.has(q.id)}
                  problems={problems.byWhere.get(`${where} · question ${j + 1}`) ?? []}
                  onChange={(nq) =>
                    updateCategory(i, { ...c, questions: c.questions.map((x, k) => (k === j ? nq : x)) })
                  }
                  onRemove={() => updateCategory(i, { ...c, questions: c.questions.filter((_, k) => k !== j) })}
                  onMove={(d) => updateCategory(i, { ...c, questions: move(c.questions, j, d) })}
                />
              ))}
              <AddQuestion
                kinds={["mc", "tf", "number"]}
                onAdd={(kind) => updateCategory(i, { ...c, questions: [...c.questions, addQuestion(blank(kind))] })}
              />
            </CardContent>
          </Card>
        )
      })}

      <Button
        variant="outline"
        onClick={() => update({ ...set, categories: [...set.categories, { id: newId(), name: "", questions: [] }] })}
      >
        <Plus /> Add category
      </Button>

      <Card>
        <CardHeader className="flex flex-row items-center gap-3">
          <CardTitle className="flex-1">Race pool</CardTitle>
          <Badge
            variant="outline"
            className={cn(set.race.length >= MIN_RACE_QUESTIONS && "border-emerald-600 text-emerald-500")}
          >
            {set.race.length}/{MIN_RACE_QUESTIONS}
          </Badge>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">Multiple choice only. Played in this order in the finale.</p>
          {set.race.map((q, j) => (
            <QuestionCard
              key={q.id}
              setId={id}
              question={q}
              index={j}
              startOpen={fresh.has(q.id)}
              problems={problems.byWhere.get(`Race pool · question ${j + 1}`) ?? []}
              onChange={(nq) => update({ ...set, race: set.race.map((x, k) => (k === j ? (nq as McQuestion) : x)) })}
              onRemove={() => update({ ...set, race: set.race.filter((_, k) => k !== j) })}
              onMove={(d) => update({ ...set, race: move(set.race, j, d) })}
            />
          ))}
          <AddQuestion
            kinds={["mc"]}
            onAdd={() => update({ ...set, race: [...set.race, addQuestion(blank("mc")) as McQuestion] })}
          />
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-between gap-2">
        <Button type="button" variant="ghost" onClick={() => exportSet(set)}>
          <Download /> Export JSON
        </Button>
        <ConfirmDelete what="this whole set" label="Delete set" onConfirm={remove} />
      </div>

      <footer className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <span className="flex-1 text-sm text-muted-foreground">
            {dirty ? "Unsaved changes" : "All changes saved"}
          </span>
          <Button size="lg" disabled={!dirty || saving} onClick={save}>
            {saving && <Loader2 className="animate-spin" />} Save
          </Button>
        </div>
      </footer>
    </main>
  )
}

const AddQuestion = ({ kinds, onAdd }: { kinds: QuestionKind[]; onAdd: (kind: QuestionKind) => void }) => (
  <div className="flex flex-wrap gap-2">
    {kinds.map((kind) => {
      const { label, icon: Icon } = KIND_META[kind]
      return (
        <Button key={kind} type="button" size="sm" variant="secondary" onClick={() => onAdd(kind)}>
          <Plus /> <Icon /> {label}
        </Button>
      )
    })}
  </div>
)

const ConfirmDelete = ({
  what,
  label,
  skip = false,
  onConfirm,
}: {
  what: string
  label?: string
  skip?: boolean
  onConfirm: () => void
}) => {
  const trigger = (
    <Button
      type="button"
      variant="ghost"
      size={label ? "default" : "icon"}
      className="text-destructive"
      aria-label={`Delete ${what}`}
    >
      <Trash2 /> {label}
    </Button>
  )
  if (skip) return <span onClick={onConfirm}>{trigger}</span>
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {what}?</AlertDialogTitle>
          <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
