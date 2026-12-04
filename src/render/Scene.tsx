import { Canvas } from '@react-three/fiber'
import { CameraRig } from './cameras/CameraRig'
import { Pitch } from './pitch/Pitch'
import { PlayerTokens } from './players/PlayerTokens'

/**
 * The 3D view. No post-processing and no shadow maps (ARCHITECTURE.md §6):
 * blob shadows only, so it stays fast on integrated GPUs.
 */
export function Scene() {
  return (
    <Canvas
      // `flat` disables tone mapping so kit and grass colours render as specified.
      flat
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ background: '#0a0d0c' }}
    >
      <hemisphereLight args={['#ffffff', '#3a4a3e', 1.6]} />
      <directionalLight position={[-30, 60, 40]} intensity={1.6} />
      <CameraRig />
      <Pitch />
      <PlayerTokens />
    </Canvas>
  )
}
