import { Stats } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useUiStore } from '../state/uiStore'
import { Ball } from './ball/Ball'
import { CameraRig } from './cameras/CameraRig'
import { PassLanes } from './overlays/PassLanes'
import { PressArrows } from './overlays/PressArrows'
import { VoronoiOverlay } from './overlays/VoronoiOverlay'
import { WhyArrows } from './overlays/WhyArrows'
import { ShapeOverlays } from './overlays/ShapeOverlays'
import { Pitch } from './pitch/Pitch'
import { PlayerTokens } from './players/PlayerTokens'
import { SimDriver } from './sim/SimDriver'

/**
 * The 3D view. No post-processing and no shadow maps (ARCHITECTURE.md §6):
 * blob shadows only, so it stays fast on integrated GPUs.
 */
// Opt-in FPS / frame-time panel for checking the 60 fps budget on real hardware: add ?perf to the URL.
const SHOW_PERF = new URLSearchParams(window.location.search).has('perf')

export function Scene() {
  return (
    <Canvas
      // `flat` disables tone mapping so kit and grass colours render as specified.
      flat
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ background: '#0a0d0c' }}
      // A click on empty pitch clears the selection (R3F ignores clicks that moved > 2 px, e.g. orbits).
      onPointerMissed={() => useUiStore.getState().selectPlayer(null)}
    >
      <hemisphereLight args={['#ffffff', '#3a4a3e', 1.6]} />
      <directionalLight position={[-30, 60, 40]} intensity={1.6} />
      {/* SimDriver first: its useFrame writes the live positions the others read this frame. */}
      <SimDriver />
      <CameraRig />
      <Pitch />
      <VoronoiOverlay />
      <ShapeOverlays />
      <PassLanes />
      <PressArrows />
      <WhyArrows />
      <PlayerTokens />
      <Ball />
      {SHOW_PERF && <Stats showPanel={0} className="tactix-stats" />}
    </Canvas>
  )
}
