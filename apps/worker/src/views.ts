import {
  correctIndexOf,
  RACE_LENGTH,
  type RaceTrack,
  type CategoryInfo,
  optionsOf,
  type HostStage,
  type PlayerId,
  type PlayerStage,
  type PlayerSummary,
  type PublicQuestion,
  type RevealStep,
  type ServerMsg,
} from "@kif/protocol"
import { currentQuestion, deciding, EFFECT_MS, headStarts, ranking, REVEAL_STEPS } from "./game.js"
import { vipId } from "./lobby.js"
import type { Player, RoomState } from "./state.js"

// Pure functions of the room state. The correct answer never reaches a phone
// before the Reveal phase.

const stepIndex = (step: RevealStep) => REVEAL_STEPS.findIndex(([s]) => s === step)

/** Scores already include the open question's points; hide them until the "deltas" step. */
const shownScore = (state: RoomState, id: PlayerId): number => {
  const { game, phase } = state
  if (!game) return 0
  const score = game.scores[id] ?? 0
  if (phase._tag !== "Reveal" || stepIndex(phase.step) >= stepIndex("deltas")) return score
  return score - (game.results.find((r) => r.playerId === id)?.points ?? 0)
}

const summary = (state: RoomState, p: Player): PlayerSummary => ({
  id: p.id,
  name: p.name,
  avatarKey: p.avatarKey,
  connected: p.connected,
  ready: p.ready,
  vip: vipId(state) === p.id,
  score: shownScore(state, p.id),
})

const publicQuestion = (state: RoomState): PublicQuestion | undefined => {
  const { phase, game } = state
  const q = currentQuestion(state)
  if (!q || !game || !("q" in phase)) return undefined
  return {
    id: q.id,
    kind: q.kind,
    prompt: q.prompt,
    ...(q.image ? { image: q.image } : {}),
    options: [...optionsOf(q)],
    ...(q.kind === "number" ? { range: { min: q.min, max: q.max, ...(q.unit ? { unit: q.unit } : {}) } } : {}),
    category: game.category.name,
    index: phase.q,
    count: game.questions.length,
  }
}

const revealedAnswer = (state: RoomState) => {
  const q = currentQuestion(state)
  if (!q) return { correctIndex: -1 }
  return q.kind === "number" ? { correctIndex: -1, answer: q.answer } : { correctIndex: correctIndexOf(q) }
}

const categories = (state: RoomState, ids: readonly string[]): CategoryInfo[] =>
  ids.flatMap((cid) => {
    const c = state.game?.set.categories.find((c) => c.id === cid)
    return c ? [{ id: c.id, name: c.name }] : []
  })

const ballot = (state: RoomState) => {
  const { phase } = state
  if (phase._tag !== "Vote") return undefined
  return {
    _tag: "Vote" as const,
    round: phase.round,
    options: categories(state, phase.options),
    votes: (Object.entries(state.game?.votes ?? {}) as [PlayerId, string][]).map(([playerId, categoryId]) => ({
      categoryId,
      playerId,
    })),
    deadline: phase.deadline,
    ...(phase.winner !== null ? { winner: phase.winner } : {}),
    ...(phase.forcedBy !== null ? { forcedBy: phase.forcedBy } : {}),
  }
}

const track = (state: RoomState): RaceTrack | undefined => {
  const race = state.game?.race
  if (!race) return undefined
  return {
    length: RACE_LENGTH,
    runners: state.players.map((p) => ({
      playerId: p.id,
      position: race.positions[p.id] ?? 0,
      moved: race.moved[p.id] ?? 0,
    })),
  }
}

/** The track rides along on race phases only. */
const raceTrack = (state: RoomState) => {
  const t = "round" in state.phase && state.phase.round === "race" ? track(state) : undefined
  return t ? { track: t } : {}
}

const results = (state: RoomState) => {
  const winner = state.game?.race?.winner
  return { _tag: "Results" as const, ranking: ranking(state), ...(winner ? { raceWinner: winner } : {}) }
}

const roundEnd = (state: RoomState) => {
  const { phase, game } = state
  if (phase._tag !== "RoundEnd" || !game) return undefined
  const recap = {
    _tag: "RoundEnd" as const,
    round: phase.round,
    ready: phase.ready,
    gains: state.players.map((p) => ({
      playerId: p.id,
      points: (game.scores[p.id] ?? 0) - (game.roundStartScores[p.id] ?? 0),
    })),
    attacks: game.roundAttacks,
  }
  // After round 3 the race is not set up yet; show the head starts it will use.
  if (phase.round !== 3 || !game.set.race.length) return recap
  const starts = headStarts(state)
  const race: RaceTrack = {
    length: RACE_LENGTH,
    runners: state.players.map((p) => ({ playerId: p.id, position: starts[p.id] ?? 0, moved: 0 })),
  }
  return { ...recap, race }
}

const teaser = (state: RoomState) => {
  const { phase, game } = state
  const q = currentQuestion(state)
  if (!("q" in phase) || !game || !q) return undefined
  return { kind: q.kind, category: game.category.name, index: phase.q, count: game.questions.length }
}

const targeting = (state: RoomState) => {
  const { phase, game } = state
  const t = teaser(state)
  if (phase._tag !== "Targeting" || !game || !t) return undefined
  return {
    _tag: "Targeting" as const,
    teaser: t,
    deadline: phase.deadline,
    deciding: deciding(state),
    targeted: game.attacks.map((a) => a.target),
    ...raceTrack(state),
  }
}

/** The same for the TV and every phone: nothing about who hit whom is secret any more. */
const strike = (state: RoomState) => {
  const { phase, game } = state
  const t = teaser(state)
  if (phase._tag !== "Strike" || !game || !t) return undefined
  return { _tag: "Strike" as const, teaser: t, deadline: phase.deadline, attacks: game.attacks, ...raceTrack(state) }
}

const lobby = (state: RoomState, countdownDeadline: number | null) => ({
  _tag: "Lobby" as const,
  ...(countdownDeadline !== null ? { countdownDeadline } : {}),
  ...(state.pickedSet ? { set: { id: state.pickedSet.id, title: state.pickedSet.title } } : {}),
})

const hostStage = (state: RoomState): HostStage => {
  const { phase, game } = state
  const question = publicQuestion(state)
  switch (phase._tag) {
    case "Lobby":
      return lobby(state, phase.countdownDeadline)
    case "Vote":
      return ballot(state)!
    case "RoundEnd":
      return roundEnd(state)!
    case "Targeting":
      return targeting(state) ?? results(state)
    case "Strike":
      return strike(state) ?? results(state)
    case "Answering":
      if (!question || !game) break
      return {
        _tag: "Answering",
        question,
        deadline: phase.deadline,
        answered: Object.keys(game.answers) as PlayerId[],
        hits: game.attacks.map((a) => ({ target: a.target, effect: a.effect })),
        ...raceTrack(state),
      }
    case "Run": {
      const t = track(state)
      if (!question || !game || !t) break
      return {
        _tag: "Run",
        question,
        deadline: phase.deadline,
        correctIndex: revealedAnswer(state).correctIndex,
        attacks: game.attacks,
        results: game.results,
        track: t,
        ...(game.race?.winner ? { winner: game.race.winner } : {}),
      }
    }
    case "Reveal": {
      if (!question || !game) break
      const distribution = question.options.map(() => 0)
      for (const r of game.results) {
        if (r.value._tag === "Choice" && distribution[r.value.index] !== undefined) distribution[r.value.index]!++
      }
      return {
        _tag: "Reveal",
        question,
        step: phase.step,
        deadline: phase.deadline,
        attacks: game.attacks,
        distribution,
        ...revealedAnswer(state),
        results: game.results,
      }
    }
  }
  return results(state)
}

const playerStage = (state: RoomState, id: PlayerId): PlayerStage => {
  const { phase, game } = state
  const question = publicQuestion(state)
  const answer = game?.answers[id]?.value
  switch (phase._tag) {
    case "Lobby":
      return lobby(state, phase.countdownDeadline)
    case "Vote": {
      const b = ballot(state)
      if (b) return { ...b, canVeto: !!game && !game.vetoUsed.includes(id) }
      break
    }
    case "RoundEnd":
      return roundEnd(state)!
    case "Targeting":
      return targeting(state) ?? results(state)
    case "Strike":
      return strike(state) ?? results(state)
    case "Run": {
      if (!question || !game?.race) break
      const mine = game.results.find((r) => r.playerId === id)
      return {
        _tag: "Run",
        question,
        deadline: phase.deadline,
        correctIndex: revealedAnswer(state).correctIndex,
        ...(answer ? { answer } : {}),
        correct: mine?.correct ?? false,
        moved: game.race.moved[id] ?? 0,
        position: game.race.positions[id] ?? 0,
        length: RACE_LENGTH,
        ...(game.race.winner ? { winner: game.race.winner } : {}),
      }
    }
    case "Answering": {
      if (!question || !game) break
      const clearBy = phase.openedAt + EFFECT_MS
      return {
        _tag: "Answering",
        question,
        deadline: phase.deadline,
        ...(answer ? { answer } : {}),
        ...(!answer && game.picks[id] ? { pick: game.picks[id].value } : {}),
        hits: game.attacks.filter((a) => a.target === id).map((a) => ({ effect: a.effect, from: a.from, clearBy })),
      }
    }
    case "Reveal": {
      if (!question || !game) break
      const mine = game.results.find((r) => r.playerId === id)
      const revealed = stepIndex(phase.step) >= stepIndex("correct")
      return {
        _tag: "Reveal",
        question,
        step: phase.step,
        deadline: phase.deadline,
        ...(answer ? { answer } : {}),
        ...(revealed
          ? {
              result: {
                correct: mine?.correct ?? false,
                rank: mine?.rank ?? 0,
                points: mine?.points ?? 0,
                ...(mine?.distance !== undefined ? { distance: mine.distance } : {}),
                ...revealedAnswer(state),
              },
            }
          : {}),
      }
    }
  }
  return results(state)
}

export type HostView = Extract<ServerMsg, { _tag: "HostView" }>
export type PlayerView = Extract<ServerMsg, { _tag: "PlayerView" }>

export const hostView = (state: RoomState): HostView => ({
  _tag: "HostView",
  roomCode: state.code,
  players: state.players.map((p) => summary(state, p)),
  stage: hostStage(state),
})

export const playerView = (state: RoomState, id: PlayerId): PlayerView => {
  const me = state.players.find((p) => p.id === id)
  return {
    _tag: "PlayerView",
    roomCode: state.code,
    players: state.players.map((p) => summary(state, p)),
    ...(me ? { me: summary(state, me) } : {}),
    powerUps: state.game?.powerUps[id] ?? [],
    stage: playerStage(state, id),
  }
}
