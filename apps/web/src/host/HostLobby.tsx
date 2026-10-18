import { PlayerTile } from "@/components/PlayerTile"
import { MAX_PLAYERS, MIN_PLAYERS, type PlayerSummary } from "@kif/protocol"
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

  const readyCount = players.filter((p) => p.ready && p.connected).length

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
        <div className="flex items-baseline justify-between">
          <h2 className="text-4xl font-bold">
            Players {players.length}/{MAX_PLAYERS}
          </h2>
          <p className="text-2xl text-muted-foreground">
            {players.length < MIN_PLAYERS
              ? `Waiting for at least ${MIN_PLAYERS} players`
              : !setTitle
                ? "Waiting for the VIP to pick a set"
                : `${readyCount} ready · everyone taps Ready to start`}
          </p>
        </div>
        <p className="text-3xl">
          <span className="text-muted-foreground">Question set: </span>
          <span className={setTitle ? "font-bold" : "text-muted-foreground italic"}>
            {setTitle ?? "the VIP picks on their phone"}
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
