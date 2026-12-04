import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { OrthographicCamera, PerspectiveCamera } from 'three'
import { useUiStore, type CameraMode } from '../../state/uiStore'
import {
  type CameraPose,
  easeInOutCubic,
  editFraming,
  editPose,
  lerpPose,
  poseDistance,
  poseEuler,
  poseFromCamera,
  posePosition,
  tacticalPose,
  TACTICAL_FOV,
} from './pose'

/** Transition length (s). */
const TRANSITION_SECONDS = 0.9

type OrbitControlsImpl = ComponentRef<typeof OrbitControls>

interface Transition {
  from: CameraPose
  dest: CameraMode
  t: number
}

function applyPose(cam: PerspectiveCamera, p: CameraPose, aspect: number): void {
  const [x, y, z] = posePosition(p)
  const e = poseEuler(p)
  cam.position.set(x, y, z)
  cam.rotation.set(e.x, e.y, e.z, 'YXZ')
  cam.fov = p.fov
  cam.aspect = aspect
  // Near/far scale with distance: at the narrow-FOV end the camera is ~700 m
  // away, and a fixed near plane would z-fight the 1.5 cm marking offset.
  const d = poseDistance(p)
  cam.near = Math.max(0.5, d * 0.2)
  cam.far = d * 4 + 500
  cam.updateProjectionMatrix()
}

/**
 * Owns both cameras (D-007).
 * - edit: orthographic, top-down, framed to the pitch, engine +y at screen-top.
 * - tactical: perspective, tilted, orbit/zoom/pan via OrbitControls.
 * Switching animates a perspective camera between the two poses with a dolly
 * zoom; the ortho camera takes over only once the view is near-orthographic.
 */
export function CameraRig() {
  const mode = useUiStore((s) => s.cameraMode)
  const set = useThree((s) => s.set)
  const size = useThree((s) => s.size)

  const ortho = useMemo(() => {
    const c = new OrthographicCamera(-1, 1, 1, -1, 1, 1000)
    c.position.set(0, 300, 0)
    // Looking straight down with screen-up = scene −z (engine +y), same as poseEuler at phi = 0.
    c.rotation.set(-Math.PI / 2, 0, 0, 'YXZ')
    // We manage projection ourselves; stop R3F resizing it.
    Object.assign(c, { manual: true })
    return c
  }, [])
  const persp = useMemo(() => {
    const c = new PerspectiveCamera(TACTICAL_FOV, 1, 1, 5000)
    Object.assign(c, { manual: true })
    return c
  }, [])

  const controlsRef = useRef<OrbitControlsImpl>(null)
  const transition = useRef<Transition | null>(null)
  const livePose = useRef<CameraPose | null>(null)
  // Always start from the edit camera; if the stored mode is 'tactical', the
  // effect below animates there like any other switch.
  const lastMode = useRef<CameraMode>('edit')
  const [orbitEnabled, setOrbitEnabled] = useState(false)

  // Deps are stable, so this runs once on mount.
  useEffect(() => {
    set({ camera: ortho })
  }, [ortho, set])

  // Start a transition whenever the mode changes. Comparing with lastMode keeps
  // this idempotent under StrictMode's double-invoked effects.
  useEffect(() => {
    if (mode === lastMode.current) return
    lastMode.current = mode

    const aspect = size.width / Math.max(1, size.height)
    let from: CameraPose
    if (transition.current && livePose.current) {
      from = livePose.current // reversing mid-flight: continue from where we are
    } else if (mode === 'tactical') {
      from = editPose(size.width, size.height)
    } else {
      const target = controlsRef.current?.target
      from = poseFromCamera(
        [persp.position.x, persp.position.y, persp.position.z],
        [target?.x ?? 0, 0, target?.z ?? 0],
        persp.fov,
      )
    }

    applyPose(persp, from, aspect)
    set({ camera: persp })
    setOrbitEnabled(false)
    transition.current = { from, dest: mode, t: 0 }
  }, [mode, persp, set, size.width, size.height])

  useFrame((_, delta) => {
    const aspect = size.width / Math.max(1, size.height)

    // Keep the ortho frustum fitted to the viewport (cheap; changes only on resize).
    const { zoom } = editFraming(size.width, size.height)
    if (ortho.zoom !== zoom || ortho.right !== size.width / 2 || ortho.top !== size.height / 2) {
      ortho.left = -size.width / 2
      ortho.right = size.width / 2
      ortho.top = size.height / 2
      ortho.bottom = -size.height / 2
      ortho.zoom = zoom
      ortho.updateProjectionMatrix()
    }
    if (persp.aspect !== aspect) {
      persp.aspect = aspect
      persp.updateProjectionMatrix()
    }

    const tr = transition.current
    if (!tr) return
    tr.t = Math.min(1, tr.t + delta / TRANSITION_SECONDS)
    const to = tr.dest === 'edit' ? editPose(size.width, size.height) : tacticalPose(size.width, size.height)
    const pose = lerpPose(tr.from, to, easeInOutCubic(tr.t))
    applyPose(persp, pose, aspect)
    livePose.current = pose

    if (tr.t >= 1) {
      transition.current = null
      livePose.current = null
      if (tr.dest === 'edit') {
        set({ camera: ortho })
      } else {
        controlsRef.current?.target.set(pose.targetX, 0, pose.targetZ)
        setOrbitEnabled(true)
      }
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      // Registers as state.controls so the ball drag can pause orbiting.
      makeDefault
      camera={persp}
      enabled={orbitEnabled}
      enableDamping
      dampingFactor={0.12}
      minDistance={20}
      maxDistance={220}
      minPolarAngle={0.12}
      maxPolarAngle={1.38}
    />
  )
}
