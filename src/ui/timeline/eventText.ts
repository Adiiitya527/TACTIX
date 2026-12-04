import { PLAYERS_PER_TEAM, TRIGGER_LABEL, type Phase, type PressTrigger, type SimEvent, type TeamSide, type TeamTactic } from '../../engine'

export const PHASE_LABEL: Record<Phase, string> = {
  buildUp: 'Build-up',
  progression: 'Progression',
  finalThird: 'Final third',
  press: 'Press',
  midBlock: 'Mid-block',
  lowBlock: 'Low block',
  transitionDefence: 'Def. transition',
  transitionAttack: 'Att. transition',
}

type Teams = Readonly<Record<TeamSide, Pick<TeamTactic, 'name' | 'players'>>>

/** "Home #8" for a global player id. */
export function playerLabel(teams: Teams, id: number): string {
  const side: TeamSide = id < PLAYERS_PER_TEAM ? 'home' : 'away'
  const n = teams[side].players[id % PLAYERS_PER_TEAM]?.number
  return `${side === 'home' ? 'Home' : 'Away'} #${n ?? '?'}`
}

const short = (teams: Teams, id: number) => playerLabel(teams, id).replace(/^(Home|Away) /, '')

/** One line describing what just happened to the ball. */
export function describeEvent(e: SimEvent, teams: Teams): string {
  switch (e.kind) {
    case 'pass': {
      const choice = e.rank === 1 ? `best of ${e.optionCount}` : `option ${e.rank} of ${e.optionCount}`
      return `${playerLabel(teams, e.passerId)} → ${short(teams, e.receiverId)} · p ${e.p.toFixed(2)} (${choice})`
    }
    case 'received':
      return `${playerLabel(teams, e.playerId)} receives from ${short(teams, e.passerId)}`
    case 'intercepted':
      return `${playerLabel(teams, e.playerId)} intercepts ${playerLabel(teams, e.passerId)}'s pass`
    case 'loose':
      return `${playerLabel(teams, e.passerId)}'s pass runs loose`
    case 'recovered':
      return `${playerLabel(teams, e.playerId)} wins the loose ball`
    case 'outOfPlay':
      return `Out of play · ${e.restartFor === 'home' ? 'Home' : 'Away'} restart`
    case 'restart':
      return `${playerLabel(teams, e.playerId)} restarts play`
    case 'tackled':
      return `${playerLabel(teams, e.playerId)} wins the ball from ${playerLabel(teams, e.carrierId)}`
    case 'evaded':
      return `${playerLabel(teams, e.playerId)} rides the challenge of ${short(teams, e.presserId)}`
  }
}

/** "Away pressing: back pass · 3 pressers" for the status pill. */
export function describePress(press: { side: TeamSide; trigger: PressTrigger; pressers: number }): string {
  const team = press.side === 'home' ? 'Home' : 'Away'
  const verb = press.trigger === 'counterPress' ? 'counter-pressing' : `pressing: ${TRIGGER_LABEL[press.trigger]}`
  return `${team} ${verb} · ${press.pressers} presser${press.pressers === 1 ? '' : 's'}`
}

/** Sim clock as m:ss from a tick count. */
export function clockText(tick: number, tickHz: number): string {
  const total = Math.floor(tick / tickHz)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}
