import type { ContributionSource } from '../../engine'

/**
 * One colour per contribution source, shared by the pitch arrows and the
 * inspector list so the two read as one explanation. Chosen to stay clear of
 * the default kits (blue, amber) and of the press arrows (red, amber).
 */
export const WHY_COLORS: Readonly<Record<ContributionSource, string>> = {
  slot: '#e5e7eb',
  block: '#22d3ee',
  role: '#a78bfa',
  constraint: '#f472b6',
  behaviour: '#4ade80',
}

export const WHY_SOURCE_LABEL: Readonly<Record<ContributionSource, string>> = {
  slot: 'Base slot',
  block: 'Team shape',
  role: 'Role',
  constraint: 'Constraint',
  behaviour: 'Behaviour',
}
