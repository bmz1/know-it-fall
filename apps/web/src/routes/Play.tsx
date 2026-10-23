import { ConnectionBanner } from "@/components/ConnectionBanner"
import { Countdown } from "@/components/Countdown"
import { PlayAnswering } from "@/play/PlayAnswering"
import { PlayBallot } from "@/play/PlayBallot"
import { PlayJoin } from "@/play/PlayJoin"
import { PlayLobby } from "@/play/PlayLobby"
import { PlayResults } from "@/play/PlayResults"
import { PlayReveal } from "@/play/PlayReveal"
import { PlayRoundEnd } from "@/play/PlayRoundEnd"
import { PlayRun } from "@/play/PlayRun"
import { PlayStrike } from "@/play/PlayStrike"
import { PlayTargeting, PowerUpStash } from "@/play/PlayTargeting"
import { useRoom } from "@/room"
import { Loader2 } from "lucide-react"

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
      ) : view.stage._tag === "Strike" && view.me ? (
        <PlayStrike stage={view.stage} me={view.me} players={view.players} offset={offset} />
      ) : view.stage._tag === "Answering" && view.me ? (
        <PlayAnswering stage={view.stage} me={view.me} players={view.players} offset={offset} send={send} />
      ) : view.stage._tag === "Run" && view.me ? (
        <PlayRun stage={view.stage} me={view.me.id} players={view.players} />
      ) : view.stage._tag === "Reveal" ? (
        <PlayReveal stage={view.stage} />
      ) : view.stage._tag === "Results" ? (
        <PlayResults stage={view.stage} view={view} />
      ) : view.me ? (
        <PlayLobby code={code} token={me.token} view={view} send={send} />
      ) : (
        <PlayJoin code={code} token={me.token} players={view.players} send={send} />
      )}
      {view?.stage._tag === "Lobby" && <Countdown deadline={view.stage.countdownDeadline} offset={offset} />}
    </main>
  )
}
