import { lobbyStatus } from "@/components/lobbyStatus"
import { PlayerTile } from "@/components/PlayerTile"
import { cn } from "@/lib/utils"
import { MAX_PLAYERS, type PlayerSummary } from "@kif/protocol"
import QRCode from "qrcode"
import { useEffect, useState } from "react"

export const HostLobby = ({
  code,
  players,
  setTitle,
}: {
  code: string
  players: readonly PlayerSummary[]
  setTitle: string | undefined
}) => {
  const joinUrl = `${location.origin}/play/${code}`
  const [qr, setQr] = useState<string | null>(null)

  useEffect(() => {
    QRCode.toString(joinUrl, { type: "svg", margin: 1, errorCorrectionLevel: "M" }).then(setQr, console.error)
  }, [joinUrl])

  const status = lobbyStatus(players, setTitle)

  return (
    <main className="grid min-h-svh grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-12 p-12">
      <section className="flex flex-col items-center justify-center gap-6 text-center">
        <h1 className="text-5xl font-black tracking-tight">Know-It-Fall</h1>
        {qr && (
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-4 [&>svg]:h-auto [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: qr }}
          />
        )}
        <p className="text-2xl text-muted-foreground">
          Scan, or go to <span className="font-semibold text-foreground">{location.host}</span> and enter
        </p>
        <p className="text-[9vw] font-black leading-none tracking-[0.15em] text-amber-400">{code}</p>
      </section>

      <section className="flex flex-col gap-8">
        {/* The one sentence everyone in the room should be able to read from the sofa. */}
        <p
          key={status.text}
          role="status"
          className={cn(
            "animate-in fade-in text-5xl leading-tight font-black text-balance",
            status.ready ? "text-emerald-400" : "text-amber-400",
          )}
        >
          {status.text}
        </p>
        <p className="text-3xl">
          <span className="text-muted-foreground">Questions: </span>
          <span className={setTitle ? "font-bold" : "text-muted-foreground italic"}>
            {setTitle ?? "the VIP picks on their phone"}
          </span>
          <span className="text-muted-foreground">
            {" "}
            · {players.length}/{MAX_PLAYERS} players
          </span>
        </p>
        <div className="grid grid-cols-5 gap-x-6 gap-y-10">
          {players.map((p) => (
            <PlayerTile key={p.id} player={p} size="lg" />
          ))}
          {Array.from({ length: MAX_PLAYERS - players.length }, (_, i) => (
            <div
              key={i}
              className="aspect-square w-36 justify-self-center rounded-2xl border-4 border-dashed border-muted"
            />
          ))}
        </div>
      </section>
    </main>
  )
}
