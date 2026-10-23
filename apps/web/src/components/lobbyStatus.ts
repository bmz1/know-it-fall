import { MIN_PLAYERS, type PlayerId, type PlayerSummary } from "@kif/protocol"

/** "A", "A and B", "A, B and C", "A, B, C +2". */
const nameList = (names: readonly string[]) => {
  if (names.length <= 1) return names[0] ?? ""
  if (names.length > 3) return `${names.slice(0, 3).join(", ")} +${names.length - 3}`
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
}

/**
 * What the lobby is waiting for, in the order the server needs it: enough
 * connected players, a picked set, then everyone connected ready. The TV and
 * every phone show the same sentence; a phone passes its own id for "you".
 */
export const lobbyStatus = (
  players: readonly PlayerSummary[],
  setTitle: string | undefined,
  me?: PlayerId,
): { text: string; ready: boolean } => {
  const connected = players.filter((p) => p.connected)
  const missing = MIN_PLAYERS - connected.length
  if (missing > 0) return { text: `Waiting for ${missing} more player${missing === 1 ? "" : "s"} to join`, ready: false }
  const vip = players.find((p) => p.vip)
  if (!setTitle) {
    return {
      text: vip?.id === me ? "Pick the questions to get started" : `Waiting for ${vip?.name ?? "the VIP"} to pick the questions`,
      ready: false,
    }
  }
  const waiting = connected.filter((p) => !p.ready)
  if (waiting.length === 0) return { text: "Everyone's ready!", ready: true }
  // "you" first: it's the one thing this phone can fix.
  const names = [...waiting]
    .sort((a, b) => Number(b.id === me) - Number(a.id === me))
    .map((p) => (p.id === me ? "you" : p.name))
  return { text: `Waiting on ${nameList(names)}`, ready: false }
}
