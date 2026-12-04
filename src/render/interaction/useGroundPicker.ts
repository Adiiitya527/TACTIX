import { useThree } from '@react-three/fiber'
import { useCallback, useMemo } from 'react'
import { Plane, Raycaster, Vector2, Vector3 } from 'three'
import type { Vec2 } from '../../engine'
import { fromScene } from '../coords'

export const GROUND = new Plane(new Vector3(0, 1, 0), 0)

/** Returns a function mapping a client-space pointer position to the ground point (engine coords). */
export function useGroundPicker(): (clientX: number, clientY: number) => Vec2 | null {
  const get = useThree((s) => s.get)
  const gl = useThree((s) => s.gl)
  const raycaster = useMemo(() => new Raycaster(), [])
  return useCallback(
    (clientX: number, clientY: number) => {
      const rect = gl.domElement.getBoundingClientRect()
      const ndc = new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
      raycaster.setFromCamera(ndc, get().camera)
      const hit = raycaster.ray.intersectPlane(GROUND, new Vector3())
      return hit ? fromScene(hit.x, hit.z) : null
    },
    [get, gl, raycaster],
  )
}
