import { api } from "@/api"
import { useSession } from "@/auth"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ImportDialog } from "@/edit/ImportDialog"
import { ChevronRight, Loader2, Plus } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"

interface SetSummary {
  id: string
  title: string
  updatedAt: number
  playable: boolean
  categories: number
  questions: number
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** The signed-in author's question sets. */
export const Editor = () => {
  const { data: session, isPending } = useSession()
  const [sets, setSets] = useState<SetSummary[] | null>(null)

  useEffect(() => {
    if (isPending) return
    if (!session) {
      location.href = "/login?next=/edit"
      return
    }
    api<SetSummary[]>("/api/sets").then(setSets, (e: Error) => toast.error(e.message))
  }, [session, isPending])

  const create = async () => {
    try {
      const { id } = await api<{ id: string }>("/api/sets", {
        method: "POST",
        body: JSON.stringify({ title: "New set" }),
      })
      location.href = `/edit/${id}`
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col gap-6 px-4 py-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <a href="/" className="text-sm font-black text-muted-foreground">
            Know-It-Fall
          </a>
          <h1 className="text-3xl font-black">Your question sets</h1>
        </div>
        <div className="flex shrink-0 gap-2">
          <ImportDialog />
          <Button onClick={create}>
            <Plus /> New set
          </Button>
        </div>
      </header>
      {!sets ? (
        <Loader2 className="mx-auto mt-16 size-8 animate-spin text-muted-foreground" />
      ) : sets.length === 0 ? (
        <p className="mt-16 text-center text-muted-foreground">
          No sets yet. A playable set has 3+ categories of 6+ questions and 10 race questions.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {sets.map((s) => (
            <li key={s.id}>
              <a href={`/edit/${s.id}`} className="block">
                <Card className="transition hover:bg-accent">
                  <CardHeader className="flex flex-row items-center justify-between gap-4">
                    <div className="min-w-0">
                      <CardTitle className="truncate">{s.title}</CardTitle>
                      <CardDescription>
                        {plural(s.categories, "category", "categories")} · {plural(s.questions, "question", "questions")} · edited{" "}
                        {new Date(s.updatedAt).toLocaleDateString()}
                      </CardDescription>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        variant={s.playable ? "default" : "outline"}
                        className={s.playable ? "bg-emerald-600" : ""}
                      >
                        {s.playable ? "Playable" : "Draft"}
                      </Badge>
                      <ChevronRight className="size-5 text-muted-foreground" />
                    </div>
                  </CardHeader>
                </Card>
              </a>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
