import { api } from "@/api"
import { cn } from "@/lib/utils"
import type { ClientMsg } from "@kif/protocol"
import { Check, Loader2 } from "lucide-react"
import { useEffect, useState } from "react"

interface SetChoice {
  id: string
  title: string
  playable: boolean
  sample?: boolean
}

/** The VIP picks one of the host's sets (or the built-in sample) for this game. */
export const SetPicker = ({
  code,
  token,
  picked,
  send,
}: {
  code: string
  token: string
  picked: string | undefined
  send: (msg: ClientMsg) => void
}) => {
  const [sets, setSets] = useState<SetChoice[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<SetChoice[]>(`/api/rooms/${code}/sets`, { headers: { Authorization: `Bearer ${token}` } }).then(
      setSets,
      (e: Error) => setError(e.message),
    )
  }, [code, token])

  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (!sets) return <Loader2 className="mx-auto size-6 animate-spin text-muted-foreground" />
  return (
    <div className="flex flex-col gap-2">
      {sets.map((s) => (
        <button
          key={s.id}
          type="button"
          disabled={!s.playable}
          onClick={() => send({ _tag: "PickSet", setId: s.id })}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl bg-muted px-4 py-3 text-left font-semibold transition active:scale-95",
            picked === s.id && "bg-amber-400 text-black",
            !s.playable && "opacity-50",
          )}
        >
          <span className="min-w-0 truncate">
            {s.title}
            {s.sample && <span className="ml-2 text-xs font-normal opacity-70">built in</span>}
            {!s.playable && <span className="ml-2 text-xs font-normal">not playable yet</span>}
          </span>
          {picked === s.id && <Check className="size-5 shrink-0" />}
        </button>
      ))}
    </div>
  )
}
