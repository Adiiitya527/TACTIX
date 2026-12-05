import { beforeEach, describe, expect, it } from 'vitest'
import { getFormation, matchingPreset } from '../engine'
import { DEFAULT_TEAMS, useTacticStore } from './tacticStore'
import { useUiStore } from './uiStore'

describe('tacticStore', () => {
  beforeEach(() => useTacticStore.setState({ teams: DEFAULT_TEAMS }))
  const store = () => useTacticStore.getState()

  it('changes one team’s formation without touching the other', () => {
    store().setFormation('away', '3-5-2')
    expect(store().teams.away.formationId).toBe('3-5-2')
    expect(store().teams.away.kit).toBe(DEFAULT_TEAMS.away.kit)
    expect(store().teams.home).toBe(DEFAULT_TEAMS.home)
  })

  it('sets team parameters (clamped) and applies named presets, keeping the kit', () => {
    store().setParams('home', { blockHeight: 0.9, directness: 2 })
    expect(store().teams.home.params).toMatchObject({ blockHeight: 0.9, directness: 1 })
    expect(store().teams.home.kit).toBe(DEFAULT_TEAMS.home.kit)
    store().applyTeamPreset('away', 'gegenpress')
    expect(matchingPreset(store().teams.away.params)).toBe('gegenpress')
    expect(store().teams.home.params.blockHeight).toBe(0.9)
  })

  it('stores, clears and resets slot overrides', () => {
    store().setSlotOverride('home', 2, { x: -40, y: -3 })
    store().setSlotOverride('home', 3, { x: -40, y: 3 })
    expect(store().teams.home.slotOverrides[2]).toEqual({ x: -40, y: -3 })
    store().setSlotOverride('home', 2, null)
    expect(store().teams.home.slotOverrides[2]).toBeNull()
    store().resetSlotOverrides('home')
    expect(store().teams.home.slotOverrides.every((o) => o === null)).toBe(true)
  })

  it('formation change resets roles and overrides but keeps the player’s name and number', () => {
    store().updatePlayer('home', 6, { name: 'Pedri-like', number: 16 })
    store().setSlotOverride('home', 6, { x: -12, y: -8 })
    store().setFormation('home', '4-2-3-1')
    const p = store().teams.home.players[6]
    expect(p?.name).toBe('Pedri-like')
    expect(p?.number).toBe(16)
    expect(p?.role).toBe(getFormation('4-2-3-1').slots[6]?.role)
    expect(store().teams.home.slotOverrides[6]).toBeNull()
  })

  it('does not change state when re-selecting the current formation', () => {
    const before = store().teams
    store().setFormation('home', before.home.formationId)
    expect(store().teams).toBe(before)
  })
})

describe('uiStore', () => {
  it('toggles the camera mode', () => {
    useUiStore.setState({ cameraMode: 'edit' })
    useUiStore.getState().toggleCameraMode()
    expect(useUiStore.getState().cameraMode).toBe('tactical')
    useUiStore.getState().toggleCameraMode()
    expect(useUiStore.getState().cameraMode).toBe('edit')
  })

  it('selects and clears a player', () => {
    useUiStore.getState().selectPlayer(13)
    expect(useUiStore.getState().selectedPlayerId).toBe(13)
    useUiStore.getState().selectPlayer(null)
    expect(useUiStore.getState().selectedPlayerId).toBeNull()
  })
})
