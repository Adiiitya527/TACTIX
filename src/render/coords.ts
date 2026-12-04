import type { Vec2 } from '../engine'

export type ScenePoint = [x: number, y: number, z: number]

/**
 * The ONLY engine → scene mapping (ARCHITECTURE.md §3, CLAUDE.md invariant 5).
 *
 * Engine: metres on the ground plane, +x toward the away goal, +y toward the
 * top touchline. Scene (three.js): ground is XZ, +Y is up. Engine +y maps to
 * scene −z, so a top-down camera with up = (0, 0, −1) shows engine +y at the
 * top of the screen and engine +x to the right.
 */
export function toScene(v: Vec2, height = 0): ScenePoint {
  // `0 - v.y` rather than `-v.y` so y = 0 maps to +0, not −0.
  return [v.x, height, 0 - v.y]
}

/**
 * Engine heading (radians CCW from +x, seen from above) → rotation about the
 * scene's +Y axis. Rotating (1, 0, 0) about +Y by θ gives (cos θ, 0, −sin θ),
 * which is toScene(fromAngle(θ)), so the two angles are identical.
 */
export function headingToSceneYaw(heading: number): number {
  return heading
}

/**
 * Inverse of toScene for points on (or projected onto) the ground plane:
 * scene (x, ·, z) → engine (x, −z). Used for pointer picking.
 */
export function fromScene(x: number, z: number): Vec2 {
  return { x, y: 0 - z }
}
