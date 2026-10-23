import { AvatarCanvas, type AvatarCanvasHandle } from "@/components/AvatarCanvas"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { MAX_AVATAR_BYTES, MAX_NAME_LENGTH, MAX_PLAYERS, type ClientMsg, type PlayerSummary } from "@kif/protocol"
import { ChevronLeft, Loader2 } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"

/**
 * Joining in two steps, name then face, so a taken name or a full room is
 * caught before anyone spends time on a selfie or a drawing. The server
 * checks both again on Join.
 */
export const PlayJoin = ({
  code,
  token,
  players,
  send,
}: {
  code: string
  token: string
  players: readonly PlayerSummary[]
  send: (msg: ClientMsg) => void
}) => {
  const [name, setName] = useState("")
  const [step, setStep] = useState<"name" | "face">("name")

  if (players.length >= MAX_PLAYERS) {
    return (
      <div className="mt-16 flex flex-col items-center gap-2 text-center">
        <p className="text-2xl font-black">This room is full</p>
        <p className="text-muted-foreground">
          {MAX_PLAYERS} players is the most a game can take. Watch this one on the TV and catch the next!
        </p>
      </div>
    )
  }

  return step === "name" ? (
    <NameStep name={name} setName={setName} players={players} onNext={() => setStep("face")} />
  ) : (
    <FaceStep code={code} token={token} name={name.trim()} send={send} onBack={() => setStep("name")} />
  )
}

const NameStep = ({
  name,
  setName,
  players,
  onNext,
}: {
  name: string
  setName: (name: string) => void
  players: readonly PlayerSummary[]
  onNext: () => void
}) => {
  const trimmed = name.trim()
  const taken = players.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (trimmed && !taken) onNext()
      }}
    >
      <h2 className="text-3xl font-black">What's your name?</h2>
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={MAX_NAME_LENGTH}
        placeholder="Your name"
        aria-label="Your name"
        aria-invalid={taken}
        aria-describedby="name-hint"
        autoComplete="off"
        autoFocus
        enterKeyHint="next"
        className="h-14 text-xl"
      />
      <p id="name-hint" role={taken ? "alert" : undefined} className="min-h-5 text-sm">
        {taken ? (
          <span className="text-destructive">{trimmed} is already here. Try another name.</span>
        ) : (
          <span className="text-muted-foreground">It shows on the TV. Up to {MAX_NAME_LENGTH} characters.</span>
        )}
      </p>
      <Button type="submit" className="h-14 text-lg font-bold" disabled={!trimmed || taken}>
        Next: your face
      </Button>
    </form>
  )
}

const FaceStep = ({
  code,
  token,
  name,
  send,
  onBack,
}: {
  code: string
  token: string
  name: string
  send: (msg: ClientMsg) => void
  onBack: () => void
}) => {
  const canvas = useRef<AvatarCanvasHandle>(null)
  const [hasImage, setHasImage] = useState(false)
  const [busy, setBusy] = useState(false)

  const join = async () => {
    const image = await canvas.current?.toImage()
    if (!image) return toast.error("Take a selfie or draw yourself first")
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
    <div className="flex flex-col gap-4">
      <button type="button" onClick={onBack} className="flex h-11 items-center gap-1 self-start text-muted-foreground">
        <ChevronLeft className="size-5" /> Change name
      </button>
      <div>
        <h2 className="text-3xl font-black">Now your face</h2>
        <p className="text-muted-foreground">Snap a selfie or draw one. It shows on the TV next to {name}.</p>
      </div>
      <AvatarCanvas ref={canvas} initial={name} onDrawn={() => setHasImage(true)} />
      <Button className="h-14 text-lg font-bold" disabled={busy || !hasImage} onClick={() => void join()}>
        {busy && <Loader2 className="animate-spin" />} Join as {name}
      </Button>
    </div>
  )
}
