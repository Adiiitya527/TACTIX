import { describe, expect, it } from 'vitest'
import {
  easeInOutCubic,
  editFraming,
  editPose,
  lerpPose,
  poseDistance,
  poseEuler,
  poseFromCamera,
  posePosition,
  tacticalPose,
} from './pose'

describe('camera pose', () => {
  const TACTICAL_POSE = tacticalPose(1600, 900)

  it('widens the tactical view on narrow viewports so the pitch length fits', () => {
    const narrow = tacticalPose(1000, 850)
    expect(narrow.viewHeight * (1000 / 850)).toBeGreaterThanOrEqual(105)
    expect(tacticalPose(2000, 800).viewHeight).toBe(66)
  })

  it('frames the whole pitch plus margin in the edit view', () => {
    const { zoom } = editFraming(1600, 900)
    expect(1600 / zoom).toBeGreaterThanOrEqual(117 - 1e-9)
    expect(900 / zoom).toBeGreaterThanOrEqual(80 - 1e-9)
  })

  it('places the top-down pose directly above the target', () => {
    const p = editPose(1600, 900)
    const [x, y, z] = posePosition(p)
    expect(x).toBeCloseTo(0, 9)
    expect(z).toBeCloseTo(0, 9)
    expect(y).toBeCloseTo(poseDistance(p), 9)
  })

  it('edit pose euler looks straight down with no yaw', () => {
    expect(poseEuler(editPose(800, 600))).toEqual({ x: -Math.PI / 2, y: 0, z: 0 })
  })

  it('puts the tactical camera behind the bottom touchline (scene +z) and above the pitch', () => {
    const [, y, z] = posePosition(TACTICAL_POSE)
    expect(y).toBeGreaterThan(0)
    expect(z).toBeGreaterThan(TACTICAL_POSE.targetZ)
  })

  it('round-trips pose → camera → pose', () => {
    const pos = posePosition(TACTICAL_POSE)
    const back = poseFromCamera(pos, [TACTICAL_POSE.targetX, 0, TACTICAL_POSE.targetZ], TACTICAL_POSE.fov)
    expect(back.phi).toBeCloseTo(TACTICAL_POSE.phi, 9)
    expect(back.azimuth).toBeCloseTo(TACTICAL_POSE.azimuth, 9)
    expect(back.viewHeight).toBeCloseTo(TACTICAL_POSE.viewHeight, 9)
  })

  it('interpolates azimuth along the shortest path', () => {
    const a = { ...TACTICAL_POSE, azimuth: 3 }
    const b = { ...TACTICAL_POSE, azimuth: -3 }
    const mid = lerpPose(a, b, 0.5).azimuth
    expect(Math.abs(Math.abs(mid) - Math.PI)).toBeLessThan(0.01)
  })

  it('lerpPose hits both end points', () => {
    const e = editPose(1000, 700)
    expect(lerpPose(e, TACTICAL_POSE, 0)).toEqual(e)
    const end = lerpPose(e, TACTICAL_POSE, 1)
    expect(end.fov).toBeCloseTo(TACTICAL_POSE.fov, 12)
    expect(end.phi).toBeCloseTo(TACTICAL_POSE.phi, 12)
  })

  it('eases from 0 to 1 monotonically', () => {
    expect(easeInOutCubic(0)).toBe(0)
    expect(easeInOutCubic(1)).toBe(1)
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 12)
    let prev = 0
    for (let t = 0; t <= 1; t += 0.05) {
      const v = easeInOutCubic(t)
      expect(v).toBeGreaterThanOrEqual(prev)
      prev = v
    }
  })
})
