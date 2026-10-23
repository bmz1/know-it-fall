import { ConnectionBanner } from "@/components/ConnectionBanner"
import { Countdown } from "@/components/Countdown"
import { HostAnswering } from "@/host/HostAnswering"
import { HostBallot } from "@/host/HostBallot"
import { HostLobby } from "@/host/HostLobby"
import { HostResults } from "@/host/HostResults"
import { HostReveal } from "@/host/HostReveal"
import { HostRoundEnd } from "@/host/HostRoundEnd"
import { HostRun } from "@/host/HostRun"
import { HostStrike } from "@/host/HostStrike"
import { HostTargeting } from "@/host/HostTargeting"
import { useSession } from "@/auth"
import { Button } from "@/components/ui/button"
import { useRoom } from "@/room"
import { Loader2 } from "lucide-react"
import { useEffect, useRef, useState } from "react"

/**
 * /host/new: opens a room as the signed-in host and moves on to it. Signing in
 * comes back here, so "Host a game" is one tap even when signed out.
 */
export const HostNew = () => {
  const { data: session, isPending } = useSession()
  const [failed, setFailed] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (isPending || started.current) return
    if (!session) return void location.replace("/login?next=/host/new")
    started.current = true
    fetch("/api/rooms", { method: "POST" })
      .then((res) => (res.ok ? (res.json() as Promise<{ code: string }>) : Promise.reject()))
      .then(({ code }) => location.replace(`/host/${code}`))
      .catch(() => setFailed(true))
  }, [session, isPending])

  if (!failed) return <Loader2 className="mx-auto mt-48 size-16 animate-spin text-muted-foreground" aria-label="Opening a room" />
  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col items-center justify-center gap-4 px-4 text-center">
      <p role="alert" className="text-lg font-semibold">Couldn't open a room.</p>
      <Button className="h-12 w-full text-base" onClick={() => location.reload()}>
        Try again
      </Button>
      <a href="/" className="text-sm text-muted-foreground underline">
        Back to home
      </a>
    </main>
  )
}

export const Host = ({ code }: { code: string | undefined }) =>
  code ? <HostScreen code={code} /> : <p className="p-4">Missing room code.</p>

const HostScreen = ({ code }: { code: string }) => {
  const { status, view, offset } = useRoom(code, "host")
  const stage = view?.stage
  const players = view?.players ?? []

  return (
    <>
      <ConnectionBanner status={status} />
      {!stage ? (
        <Loader2 className="mx-auto mt-48 size-16 animate-spin text-muted-foreground" aria-label="Connecting" />
      ) : stage._tag === "Lobby" ? (
        <>
          <HostLobby code={code} players={players} setTitle={stage.set?.title} />
          <Countdown deadline={stage.countdownDeadline} offset={offset} />
        </>
      ) : stage._tag === "Vote" ? (
        <HostBallot stage={stage} players={players} offset={offset} />
      ) : stage._tag === "RoundEnd" ? (
        <HostRoundEnd stage={stage} players={players} />
      ) : stage._tag === "Targeting" ? (
        <HostTargeting stage={stage} players={players} offset={offset} />
      ) : stage._tag === "Strike" ? (
        <HostStrike stage={stage} players={players} offset={offset} />
      ) : stage._tag === "Answering" ? (
        <HostAnswering stage={stage} players={players} offset={offset} />
      ) : stage._tag === "Reveal" ? (
        <HostReveal stage={stage} players={players} />
      ) : stage._tag === "Run" ? (
        <HostRun stage={stage} players={players} />
      ) : (
        <HostResults stage={stage} players={players} />
      )}
    </>
  )
}
