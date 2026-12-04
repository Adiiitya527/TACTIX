/**
 * Camera pose maths for the edit ↔ tactical transition. Pure (no three.js) so
 * it can be unit-tested.
 *
 * A pose orbits a ground target: `phi` is the polar angle from straight down
 * (0 = top-down), `azimuth` rotates around the vertical axis (0 = camera on the
 * scene +z side, i.e. behind the bottom touchline, looking toward the top one).
 * `viewHeight` is the visible height in metres at the target, so the distance
 * follows from the field of view: d = viewHeight / (2·tan(fov/2)).
 *
 * The transition is a dolly zoom: the FOV narrows toward the top-down end while
 * the camera backs away to keep framing constant. At FOV ≈ 6° a perspective
 * view is visually very close to orthographic, so swapping to the ortho edit
 * camera at the end produces no visible jump.
 */
export interface CameraPose {
  readonly targetX: number
  readonly targetZ: number
  /** Polar angle from vertical, radians. */
  readonly phi: number
  readonly azimuth: number
  /** Vertical field of view, degrees. */
  readonly fov: number
  readonly viewHeight: number
}

/** FOV at the top-down end of the transition (near-orthographic). */
export const EDIT_FOV = 6

// ASSUMPTION: tactical camera defaults (tilt 52°, FOV 40°) were picked by eye
// to show the whole pitch from behind the bottom touchline. The view height is
// widened on narrow viewports so the full length (plus margin) stays in shot.
export const TACTICAL_TILT = (52 * Math.PI) / 180
export const TACTICAL_FOV = 40
const TACTICAL_MIN_VIEW_HEIGHT = 66
const TACTICAL_VIEW_WIDTH = 120

export function tacticalPose(viewportW: number, viewportH: number): CameraPose {
  const aspect = viewportW / Math.max(1, viewportH)
  return {
    targetX: 0,
    targetZ: 2,
    phi: TACTICAL_TILT,
    azimuth: 0,
    fov: TACTICAL_FOV,
    viewHeight: Math.max(TACTICAL_MIN_VIEW_HEIGHT, TACTICAL_VIEW_WIDTH / aspect),
  }
}

/** Margin around the pitch in the edit view (m): room for goals and labels. */
export const EDIT_MARGIN = 6

export function editFraming(viewportW: number, viewportH: number): { zoom: number; viewHeight: number } {
  const w = 105 + 2 * EDIT_MARGIN
  const h = 68 + 2 * EDIT_MARGIN
  const zoom = Math.max(1e-6, Math.min(viewportW / w, viewportH / h))
  return { zoom, viewHeight: viewportH / zoom }
}

export function editPose(viewportW: number, viewportH: number): CameraPose {
  return { targetX: 0, targetZ: 0, phi: 0, azimuth: 0, fov: EDIT_FOV, viewHeight: editFraming(viewportW, viewportH).viewHeight }
}

export function poseDistance(p: CameraPose): number {
  return p.viewHeight / (2 * Math.tan((p.fov * Math.PI) / 360))
}

export function posePosition(p: CameraPose): [number, number, number] {
  const d = poseDistance(p)
  const s = Math.sin(p.phi)
  return [p.targetX + d * s * Math.sin(p.azimuth), d * Math.cos(p.phi), p.targetZ + d * s * Math.cos(p.azimuth)]
}

/**
 * Euler angles (order 'YXZ') that orient a camera at this pose toward its
 * target with no roll. At phi = 0 this equals the edit camera's orientation:
 * looking straight down with screen-up = scene −z (engine +y).
 */
export function poseEuler(p: CameraPose): { x: number; y: number; z: number } {
  return { x: p.phi - Math.PI / 2, y: p.azimuth, z: 0 }
}

/** Recovers a pose from a camera position, its ground target and FOV. */
export function poseFromCamera(
  pos: readonly [number, number, number],
  target: readonly [number, number, number],
  fov: number,
): CameraPose {
  const dx = pos[0] - target[0]
  const dy = pos[1] - target[1]
  const dz = pos[2] - target[2]
  const d = Math.hypot(dx, dy, dz)
  const phi = Math.acos(Math.min(1, Math.max(-1, dy / d)))
  const azimuth = Math.atan2(dx, dz)
  return { targetX: target[0], targetZ: target[2], phi, azimuth, fov, viewHeight: 2 * d * Math.tan((fov * Math.PI) / 360) }
}

function shortestAngleDelta(from: number, to: number): number {
  const twoPi = 2 * Math.PI
  let d = (to - from) % twoPi
  if (d > Math.PI) d -= twoPi
  if (d < -Math.PI) d += twoPi
  return d
}

export function lerpPose(a: CameraPose, b: CameraPose, t: number): CameraPose {
  const l = (x: number, y: number): number => x + (y - x) * t
  return {
    targetX: l(a.targetX, b.targetX),
    targetZ: l(a.targetZ, b.targetZ),
    phi: l(a.phi, b.phi),
    azimuth: a.azimuth + shortestAngleDelta(a.azimuth, b.azimuth) * t,
    fov: l(a.fov, b.fov),
    viewHeight: l(a.viewHeight, b.viewHeight),
  }
}

export function easeInOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t))
  return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2
}
