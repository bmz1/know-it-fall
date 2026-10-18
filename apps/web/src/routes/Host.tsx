import { ConnectionBanner } from "@/components/ConnectionBanner"
import { Countdown } from "@/components/Countdown"
import { HostAnswering } from "@/host/HostAnswering"
import { HostBallot } from "@/host/HostBallot"
import { HostLobby } from "@/host/HostLobby"
import { HostResults } from "@/host/HostResults"
import { HostReveal } from "@/host/HostReveal"
import { HostRoundEnd } from "@/host/HostRoundEnd"
import { HostRun } from "@/host/HostRun"
import { HostTargeting } from "@/host/HostTargeting"
import { useRoom } from "@/room"
import { Loader2 } from "lucide-react"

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
