import { PlayerTile } from "@/components/PlayerTile"
import type { PlayerView } from "@/room"

export const PlayResults = ({ view }: { view: PlayerView }) => {
  const ranked = [...view.players].sort((a, b) => b.score - a.score)
  const place = ranked.findIndex((p) => p.id === view.me?.id) + 1
  return (
    <div className="mt-8 flex flex-col items-center gap-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Game over</p>
      {view.me && <PlayerTile player={view.me} size="lg" showReady={false} />}
      <p className="text-5xl font-black">{place === 1 ? "You win!" : `#${place}`}</p>
      <p className="text-2xl font-bold tabular-nums">{view.me?.score.toLocaleString()} points</p>
    </div>
  )
}
