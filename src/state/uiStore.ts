import { create } from 'zustand'

export type CameraMode = 'edit' | 'tactical'

export type OverlayId = 'lines' | 'hull' | 'passes' | 'press'

interface UiState {
  readonly cameraMode: CameraMode
  /** Global player id 0–21 (home 0–10, away 11–21), or null. */
  readonly selectedPlayerId: number | null
  readonly overlays: Readonly<Record<OverlayId, boolean>>
  setCameraMode: (mode: CameraMode) => void
  toggleCameraMode: () => void
  selectPlayer: (id: number | null) => void
  toggleOverlay: (id: OverlayId) => void
}

/** UI state (ARCHITECTURE.md §5). */
export const useUiStore = create<UiState>()((set) => ({
  cameraMode: 'edit',
  selectedPlayerId: null,
  overlays: { lines: false, hull: false, passes: false, press: false },
  setCameraMode: (cameraMode) => set({ cameraMode }),
  toggleCameraMode: () => set((s) => ({ cameraMode: s.cameraMode === 'edit' ? 'tactical' : 'edit' })),
  selectPlayer: (selectedPlayerId) => set({ selectedPlayerId }),
  toggleOverlay: (id) => set((s) => ({ overlays: { ...s.overlays, [id]: !s.overlays[id] } })),
}))
