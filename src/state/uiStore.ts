import { create } from 'zustand'

export type CameraMode = 'edit' | 'tactical'

interface UiState {
  readonly cameraMode: CameraMode
  /** Global player id 0–21 (home 0–10, away 11–21), or null. */
  readonly selectedPlayerId: number | null
  setCameraMode: (mode: CameraMode) => void
  toggleCameraMode: () => void
  selectPlayer: (id: number | null) => void
}

/** UI state (ARCHITECTURE.md §5). Overlay toggles arrive in M3. */
export const useUiStore = create<UiState>()((set) => ({
  cameraMode: 'edit',
  selectedPlayerId: null,
  setCameraMode: (cameraMode) => set({ cameraMode }),
  toggleCameraMode: () => set((s) => ({ cameraMode: s.cameraMode === 'edit' ? 'tactical' : 'edit' })),
  selectPlayer: (selectedPlayerId) => set({ selectedPlayerId }),
}))
