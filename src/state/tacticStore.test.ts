import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_TEAMS, useTacticStore } from './tacticStore'
import { useUiStore } from './uiStore'

describe('tacticStore', () => {
  beforeEach(() => useTacticStore.setState({ teams: DEFAULT_TEAMS }))

  it('changes one team’s formation without touching the other', () => {
    useTacticStore.getState().setFormation('away', '3-5-2')
    const { teams } = useTacticStore.getState()
    expect(teams.away.formationId).toBe('3-5-2')
    expect(teams.home).toBe(DEFAULT_TEAMS.home)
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
})
