import type { Formation, FormationId, RoleId, Slot } from '../model/types'

/**
 * Formation presets as 11 slots in the TEAM frame (attacking +x), metres.
 *
 * ASSUMPTION (D-012): these are a neutral reference shape with roughly
 * mid-block spacing (back line ≈ −31 m, midfield ≈ −16 to −24 m, front line
 * ≈ −3 to −8 m), not a kickoff line-up. The positioning pipeline (M3) shifts
 * and scales this shape, so the spacing between lines is what matters.
 * Coordinates were chosen by eye to look credible, not taken from data.
 *
 * Side convention: the team's right is −y, its left is +y.
 * Default roles for slots without an exact MVP role follow D-013.
 */

function slot(label: string, x: number, y: number, role: RoleId, number: number): Slot {
  return { label, position: { x, y }, role, number }
}

const GK = slot('GK', -49, 0, 'goalkeeper', 1)

/** Shared back four: full-backs slightly higher than the centre-backs. */
const BACK_FOUR: readonly Slot[] = [
  slot('RB', -30, -24, 'fullBack', 2),
  slot('RCB', -32, -8.5, 'centreBack', 4),
  slot('LCB', -32, 8.5, 'centreBack', 5),
  slot('LB', -30, 24, 'fullBack', 3),
]

/** Shared back three. */
const BACK_THREE: readonly Slot[] = [
  slot('RCB', -31, -14, 'centreBack', 4),
  slot('CB', -33, 0, 'centreBack', 5),
  slot('LCB', -31, 14, 'centreBack', 6),
]

function formation(id: FormationId, slots: readonly Slot[]): Formation {
  return Object.freeze({ id, name: id, slots: Object.freeze([...slots]) })
}

export const FORMATIONS: Readonly<Record<FormationId, Formation>> = Object.freeze({
  '4-3-3': formation('4-3-3', [
    GK,
    ...BACK_FOUR,
    slot('DM', -23, 0, 'pivot', 6),
    slot('RCM', -16, -11, 'boxToBox', 8),
    slot('LCM', -16, 11, 'advancedPlaymaker', 10),
    slot('RW', -5, -25, 'invertedWinger', 7),
    slot('ST', -3, 0, 'advancedForward', 9),
    slot('LW', -5, 25, 'invertedWinger', 11),
  ]),

  '4-2-3-1': formation('4-2-3-1', [
    GK,
    ...BACK_FOUR,
    slot('RDM', -22, -6.5, 'pivot', 6),
    slot('LDM', -22, 6.5, 'boxToBox', 8),
    slot('RAM', -9, -23, 'invertedWinger', 7),
    slot('CAM', -11, 0, 'advancedPlaymaker', 10),
    slot('LAM', -9, 23, 'invertedWinger', 11),
    slot('ST', -2, 0, 'advancedForward', 9),
  ]),

  '4-4-2': formation('4-4-2', [
    GK,
    ...BACK_FOUR,
    slot('RM', -17, -25, 'traditionalWinger', 7),
    slot('RCM', -19, -7.5, 'pivot', 6),
    slot('LCM', -19, 7.5, 'boxToBox', 8),
    slot('LM', -17, 25, 'traditionalWinger', 11),
    slot('RS', -4, -7, 'advancedForward', 9),
    slot('LS', -4, 7, 'advancedForward', 10),
  ]),

  '3-4-3': formation('3-4-3', [
    GK,
    ...BACK_THREE,
    slot('RWB', -20, -27, 'fullBack', 2),
    slot('RCM', -21, -7.5, 'pivot', 8),
    slot('LCM', -21, 7.5, 'boxToBox', 10),
    slot('LWB', -20, 27, 'fullBack', 3),
    slot('RW', -6, -20, 'invertedWinger', 7),
    slot('ST', -3, 0, 'advancedForward', 9),
    slot('LW', -6, 20, 'invertedWinger', 11),
  ]),

  '3-5-2': formation('3-5-2', [
    GK,
    ...BACK_THREE,
    slot('RWB', -18, -28, 'fullBack', 2),
    slot('DM', -24, 0, 'pivot', 8),
    slot('RCM', -16, -11, 'boxToBox', 7),
    slot('LCM', -16, 11, 'advancedPlaymaker', 10),
    slot('LWB', -18, 28, 'fullBack', 3),
    slot('RS', -4, -7, 'advancedForward', 9),
    slot('LS', -4, 7, 'advancedForward', 11),
  ]),

  '4-1-4-1': formation('4-1-4-1', [
    GK,
    ...BACK_FOUR,
    slot('DM', -24, 0, 'pivot', 6),
    slot('RM', -14, -25, 'traditionalWinger', 7),
    slot('RCM', -15, -9, 'boxToBox', 8),
    slot('LCM', -15, 9, 'advancedPlaymaker', 10),
    slot('LM', -14, 25, 'traditionalWinger', 11),
    slot('ST', -3, 0, 'advancedForward', 9),
  ]),
})

export const FORMATION_IDS: readonly FormationId[] = Object.freeze(
  Object.keys(FORMATIONS) as FormationId[],
)

export function getFormation(id: FormationId): Formation {
  return FORMATIONS[id]
}
