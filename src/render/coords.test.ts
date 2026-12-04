import { describe, expect, it } from 'vitest'
import { fromAngle } from '../engine'
import { fromScene, headingToSceneYaw, toScene } from './coords'

/** Rotates a scene vector about +Y by `yaw` (three.js convention, right-handed). */
function rotateY([x, y, z]: [number, number, number], yaw: number): [number, number, number] {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  return [x * c + z * s, y, -x * s + z * c]
}

describe('toScene', () => {
  it('maps engine (x, y) to scene (x, height, −y)', () => {
    expect(toScene({ x: 10, y: 20 })).toEqual([10, 0, -20])
    expect(toScene({ x: -52.5, y: -34 }, 0.5)).toEqual([-52.5, 0.5, 34])
  })

  it('maps the centre spot to the scene origin without −0', () => {
    const [x, y, z] = toScene({ x: 0, y: 0 })
    expect(Object.is(x, 0) && Object.is(y, 0) && Object.is(z, 0)).toBe(true)
  })

  it('puts the top touchline (engine +y) at scene −z, i.e. screen-up for the edit camera', () => {
    expect(toScene({ x: 0, y: 34 })[2]).toBeLessThan(0)
  })

  it('heading → yaw rotates the scene +x axis onto the mapped heading vector', () => {
    for (const h of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.7]) {
      const expected = toScene(fromAngle(h))
      const actual = rotateY([1, 0, 0], headingToSceneYaw(h))
      expect(actual[0]).toBeCloseTo(expected[0], 12)
      expect(actual[2]).toBeCloseTo(expected[2], 12)
    }
  })
})

describe('fromScene', () => {
  it('inverts toScene on the ground plane', () => {
    for (const v of [{ x: 10, y: 20 }, { x: -52.5, y: -34 }, { x: 0, y: 0 }]) {
      const [x, , z] = toScene(v, 1.7)
      expect(fromScene(x, z)).toEqual(v)
    }
  })
})
