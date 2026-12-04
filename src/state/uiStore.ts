import { create } from 'zustand'

export type CameraMode = 'edit' | 'tactical'

interface UiState {
  readonly cameraMode: CameraMode
  setCameraMode: (mode: CameraMode) => void
  toggleCameraMode: () => void
}

/** UI state (ARCHITECTURE.md §5). Selection and overlay toggles arrive in M2/M3. */
export const useUiStore = create<UiState>()((set) => ({
  cameraMode: 'edit',
  setCameraMode: (cameraMode) => set({ cameraMode }),
  toggleCameraMode: () => set((s) => ({ cameraMode: s.cameraMode === 'edit' ? 'tactical' : 'edit' })),
}))
