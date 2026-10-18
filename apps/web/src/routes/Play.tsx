import { AvatarCanvas, type AvatarCanvasHandle } from "@/components/AvatarCanvas"
import { ConnectionBanner } from "@/components/ConnectionBanner"
import { Countdown } from "@/components/Countdown"
import { PlayerTile } from "@/components/PlayerTile"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { PlayAnswering } from "@/play/PlayAnswering"
import { PlayBallot } from "@/play/PlayBallot"
import { PlayResults } from "@/play/PlayResults"
import { PlayReveal } from "@/play/PlayReveal"
import { PlayRoundEnd } from "@/play/PlayRoundEnd"
import { PlayRun } from "@/play/PlayRun"
import { PlayTargeting, PowerUpStash } from "@/play/PlayTargeting"
import { SetPicker } from "@/play/SetPicker"
import { useRoom, type PlayerView } from "@/room"
import { MAX_AVATAR_BYTES, MAX_NAME_LENGTH, MIN_PLAYERS, type ClientMsg } from "@kif/protocol"
import { Loader2 } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"

export const Play = ({ code }: { code: string | undefined }) =>
  code ? <PlayScreen code={code} /> : <p className="p-4">Missing room code.</p>

const PlayScreen = ({ code }: { code: string }) => {
  const { status, view, me, offset, send } = useRoom(code, "player")

  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col gap-6 px-4 py-6">
      <ConnectionBanner status={status} />
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-black">Know-It-Fall</h1>
        <span className="flex items-center gap-2">
          {view && view.powerUps.length > 0 && <PowerUpStash powerUps={view.powerUps} />}
          <span className="font-mono text-sm tracking-widest text-muted-foreground">{code}</span>
        </span>
      </header>
      {!view || !me ? (
        <Loader2 className="mx-auto mt-24 size-10 animate-spin text-muted-foreground" aria-label="Connecting" />
      ) : view.stage._tag !== "Lobby" && !view.me ? (
        <p className="mt-24 text-center text-muted-foreground">This game has already started.</p>
      ) : view.stage._tag === "Vote" && view.me ? (
        <PlayBallot stage={view.stage} me={view.me.id} offset={offset} send={send} />
      ) : view.stage._tag === "RoundEnd" ? (
        <PlayRoundEnd stage={view.stage} view={view} send={send} />
      ) : view.stage._tag === "Targeting" ? (
        <PlayTargeting stage={view.stage} view={view} offset={offset} send={send} />
      ) : view.stage._tag === "Answering" && view.me ? (
        <PlayAnswering stage={view.stage} me={view.me} players={view.players} offset={offset} send={send} />
      ) : view.stage._tag === "Run" && view.me ? (
        <PlayRun stage={view.stage} me={view.me.id} players={view.players} />
      ) : view.stage._tag === "Reveal" ? (
        <PlayReveal stage={view.stage} />
      ) : view.stage._tag === "Results" ? (
        <PlayResults stage={view.stage} view={view} />
      ) : view.me ? (
        <Lobby code={code} token={me.token} view={view} send={send} />
      ) : (
        <JoinForm code={code} token={me.token} send={send} />
      )}
      {view?.stage._tag === "Lobby" && <Countdown deadline={view.stage.countdownDeadline} offset={offset} />}
    </main>
  )
}

const JoinForm = ({ code, token, send }: { code: string; token: string; send: (msg: ClientMsg) => void }) => {
  const canvas = useRef<AvatarCanvasHandle>(null)
  const [name, setName] = useState("")
  const [hasDrawing, setHasDrawing] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const image = await canvas.current?.toImage()
    if (!image) return toast.error("Draw yourself or take a selfie first")
    if (image.size > MAX_AVATAR_BYTES) return toast.error("That drawing is too detailed, try a simpler one")
    setBusy(true)
    try {
      const res = await fetch(`/api/rooms/${code}/avatar`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": image.type },
        body: image,
      })
      if (!res.ok) throw new Error(((await res.json()) as { error: string }).error)
      const { avatarKey } = (await res.json()) as { avatarKey: string }
      send({ _tag: "Join", name, avatarKey })
    } catch (e) {
      toast.error(`Could not upload your avatar: ${e instanceof Error ? e.message : e}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Join the game</CardTitle>
        <CardDescription>Pick a name, then draw yourself or snap a selfie.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={MAX_NAME_LENGTH}
            placeholder="Your name"
            aria-label="Your name"
            autoComplete="off"
            className="h-12 text-lg"
          />
          <AvatarCanvas ref={canvas} onDrawn={() => setHasDrawing(true)} />
          <Button type="submit" size="lg" disabled={busy || name.trim().length === 0 || !hasDrawing}>
            {busy && <Loader2 className="animate-spin" />} Join
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

const Lobby = ({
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
  const connected = view.players.filter((p) => p.connected).length
  const picked = view.stage._tag === "Lobby" ? view.stage.set?.id : undefined

  return (
    <div className="flex flex-col gap-6">
      <PlayerTile player={me} size="lg" />
      <Button
        size="lg"
        className="h-20 text-2xl"
        variant={me.ready ? "secondary" : "default"}
        onClick={() => send({ _tag: "Ready", ready: !me.ready })}
      >
        {me.ready ? "I'm not ready" : "Ready!"}
      </Button>
      {me.vip && (
        <Card>
          <CardHeader>
            <CardTitle>You're the VIP</CardTitle>
            <CardDescription>
              {!picked
                ? "Pick the question set first."
                : connected < MIN_PLAYERS
                  ? `You can start once ${MIN_PLAYERS} players are in.`
                  : "Start now without waiting for everyone to be ready."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <SetPicker code={code} token={token} picked={picked} send={send} />
            <Button
              variant="outline"
              className="w-full"
              disabled={
                !picked ||
                connected < MIN_PLAYERS ||
                (view.stage._tag === "Lobby" && view.stage.countdownDeadline !== undefined)
              }
              onClick={() => send({ _tag: "ForceStart" })}
            >
              Start the game
            </Button>
          </CardContent>
        </Card>
      )}
      <div className="grid grid-cols-4 gap-3">
        {view.players
          .filter((p) => p.id !== me.id)
          .map((p) => (
            <PlayerTile key={p.id} player={p} />
          ))}
      </div>
    </div>
  )
}
