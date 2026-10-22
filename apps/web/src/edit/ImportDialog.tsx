import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { setPrompt, type DocumentIssue, type SetProblem } from "@kif/protocol"
import { CircleAlert, CircleCheck, Loader2, Sparkles, TriangleAlert, Upload } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

type Report =
  | { _tag: "Invalid"; issues: DocumentIssue[] }
  | { _tag: "Checked"; playable: boolean; problems: SetProblem[] }

/** Paste a set document (see /api/schema/set.json), check it, and import it as a new set. */
export const ImportDialog = () => {
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState<Report | null>(null)

  const edit = (next: string) => {
    setText(next)
    setReport(null)
  }

  const send = async (dryRun: boolean) => {
    setBusy(true)
    try {
      const res = await fetch(`/api/sets/import${dryRun ? "?dryRun=true" : ""}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: text,
      })
      const body = await res.json().catch(() => null)
      if (res.status === 422 && body?.issues) return setReport({ _tag: "Invalid", issues: body.issues })
      if (!res.ok) throw new Error(body?.error ?? `Import failed (${res.status})`)
      if (dryRun) return setReport({ _tag: "Checked", playable: body.playable, problems: body.problems })
      location.href = `/edit/${body.id}`
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const issues = report?._tag === "Invalid" ? report.issues : []

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="secondary">
          <Upload /> Import
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Import a set</AlertDialogTitle>
          <AlertDialogDescription>
            Paste a set document as JSON. It's imported as a new set. To have an AI write one, copy the prompt, add your
            topic, and paste its answer here.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Button
          size="sm"
          variant="outline"
          className="self-start"
          onClick={() =>
            navigator.clipboard.writeText(setPrompt()).then(
              () => toast.success("Prompt copied. Add your topic!"),
              () => toast.error("Couldn't copy"),
            )
          }
        >
          <Sparkles /> Copy AI prompt
        </Button>
        <Textarea
          aria-label="Set document"
          placeholder='{ "format": "kif-set@1", "title": "…", "categories": […], "race": […] }'
          value={text}
          onChange={(e) => edit(e.target.value)}
          className="h-48 font-mono text-xs"
        />
        {report?._tag === "Invalid" && (
          <div className="flex flex-col gap-1 text-sm">
            <p className="flex items-center gap-1 font-semibold text-destructive">
              <CircleAlert className="size-4" /> {issues.length} problem(s), nothing imported
            </p>
            <ul className="max-h-40 overflow-y-auto font-mono text-xs">
              {issues.map((i) => (
                <li key={`${i.path}${i.message}`}>
                  <span className="text-muted-foreground">{i.path || "/"}</span> {i.message}
                </li>
              ))}
            </ul>
          </div>
        )}
        {report?._tag === "Checked" && (
          <div className="flex flex-col gap-1 text-sm">
            {report.playable ? (
              <p className="flex items-center gap-1 font-semibold text-emerald-500">
                <CircleCheck className="size-4" /> Looks good: ready to play
              </p>
            ) : (
              <p className="flex items-center gap-1 font-semibold text-amber-500">
                <TriangleAlert className="size-4" /> Imports as a draft: not playable yet
              </p>
            )}
            {report.problems.map((p) => (
              <p
                key={`${p.path}${p.message}`}
                className={p.severity === "error" ? "text-destructive" : "text-amber-500"}
              >
                {p.where}: {p.message}
              </p>
            ))}
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button variant="outline" disabled={!text.trim() || busy} onClick={() => send(true)}>
            Check
          </Button>
          <Button disabled={!text.trim() || busy} onClick={() => send(false)}>
            {busy && <Loader2 className="animate-spin" />} Import
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
