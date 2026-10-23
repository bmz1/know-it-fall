import { Avatar } from "@/components/Avatar"
import { lobbyStatus } from "@/components/lobbyStatus"
import { PlayerTile } from "@/components/PlayerTile"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { SetPicker } from "@/play/SetPicker"
import type { PlayerView } from "@/room"
import { MIN_PLAYERS, type ClientMsg } from "@kif/protocol"
import { Check, Crown, Hourglass, PartyPopper } from "lucide-react"
import { useState } from "react"

/**
 * The phone's lobby, top to bottom: what we're all waiting for, the VIP's
 * question pick (first, since nothing starts without it), my ready toggle,
 * then everyone else.
 */
export const PlayLobby = ({
  code,
  token,
  view,
  send,
}: {
  code: string
  token: string
  view: PlayerView
  send: (msg: ClientMsg) => void
}) => {
  const me = view.me!
  const lobby = view.stage._tag === "Lobby" ? view.stage : undefined
  const set = lobby?.set
  const status = lobbyStatus(view.players, set?.title, me.id)
  const counting = lobby?.countdownDeadline !== undefined
  const connected = view.players.filter((p) => p.connected).length
  const others = view.players.filter((p) => p.id !== me.id)

  return (
    <div className="flex flex-col gap-5">
      <p
        key={status.text}
        role="status"
        className={cn(
          "animate-in fade-in flex items-center gap-2 text-lg font-bold text-balance",
          status.ready ? "text-emerald-400" : "text-amber-400",
        )}
      >
        {status.ready ? <PartyPopper className="size-5 shrink-0" /> : <Hourglass className="size-5 shrink-0" />}
        {status.text}
      </p>

      {me.vip ? (
        <VipQuestions code={code} token={token} picked={set} send={send} />
      ) : (
        <p className="text-muted-foreground">
          Questions:{" "}
          {set ? <span className="font-semibold text-foreground">{set.title}</span> : <span>not picked yet</span>}
        </p>
      )}

      <div className="flex items-center gap-4">
        <Avatar player={me} className="size-20 shrink-0" />
        <div className="min-w-0">
          <p className="truncate text-2xl font-black">{me.name}</p>
          {me.vip && (
            <p className="flex items-center gap-1 text-sm font-semibold text-amber-400">
              <Crown className="size-4" /> You're the VIP
            </p>
          )}
        </div>
      </div>

      <ReadyToggle ready={me.ready} onToggle={() => send({ _tag: "Ready", ready: !me.ready })} />

      {me.vip && set && connected >= MIN_PLAYERS && !counting && (
        <Button variant="outline" className="h-12" onClick={() => send({ _tag: "ForceStart" })}>
          Start now without waiting
        </Button>
      )}

      {others.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Also here · {others.length}
          </h2>
          <div className="grid grid-cols-3 gap-x-3 gap-y-5">
            {others.map((p) => (
              <PlayerTile key={p.id} player={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

/** Not ready: a big call to action. Ready: a calm confirmation that can be undone. */
const ReadyToggle = ({ ready, onToggle }: { ready: boolean; onToggle: () => void }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-pressed={ready}
    className={cn(
      "flex h-20 flex-col items-center justify-center rounded-2xl text-2xl font-black transition active:scale-[0.98]",
      ready
        ? "border-4 border-emerald-500 bg-emerald-500/10 text-emerald-400"
        : "bg-emerald-500 text-white shadow-lg shadow-emerald-500/20",
    )}
  >
    {ready ? (
      <>
        <span className="flex items-center gap-2">
          <Check className="size-7" strokeWidth={3} /> You're ready
        </span>
        <span className="text-sm font-semibold text-muted-foreground">Tap to undo</span>
      </>
    ) : (
      "I'm ready!"
    )}
  </button>
)

/** The VIP's first job: the full list until a set is picked, then one line with a way to change it. */
const VipQuestions = ({
  code,
  token,
  picked,
  send,
}: {
  code: string
  token: string
  picked: { id: string; title: string } | undefined
  send: (msg: ClientMsg) => void
}) => {
  const [changing, setChanging] = useState(false)
  if (picked && !changing) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3">
        <p className="min-w-0 truncate">
          <span className="text-muted-foreground">Questions: </span>
          <span className="font-bold">{picked.title}</span>
        </p>
        <Button variant="ghost" className="h-11 shrink-0" onClick={() => setChanging(true)}>
          Change
        </Button>
      </div>
    )
  }
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-amber-400/40 bg-card p-4">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-black">
          <Crown className="size-5 fill-amber-400 text-amber-500" /> Pick the questions
        </h2>
        <p className="text-sm text-muted-foreground">You're the VIP, so the game starts once you pick a set.</p>
      </div>
      <SetPicker
        code={code}
        token={token}
        picked={picked?.id}
        send={(msg) => {
          send(msg)
          setChanging(false)
        }}
      />
    </section>
  )
}
