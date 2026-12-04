import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { MeshBasicMaterial, RingGeometry, type Mesh } from 'three'
import { useUiStore } from '../../state/uiStore'
import { toScene } from '../coords'
import { livePosition, type LiveTokens } from './liveTokens'
import { layFlat, TOKEN } from './tokenAssets'

interface SelectionRingProps {
  live: LiveTokens
}

/** Accent ring around the selected player; follows the token every frame (incl. while dragging). */
export function SelectionRing({ live }: SelectionRingProps) {
  const selectedId = useUiStore((s) => s.selectedPlayerId)
  const ref = useRef<Mesh>(null)
  const assets = useMemo(
    () => ({
      geometry: layFlat(new RingGeometry(TOKEN.ringInner, TOKEN.ringOuter, 48)),
      material: new MeshBasicMaterial({ color: '#7bd88f', transparent: true, opacity: 0.95, depthWrite: false }),
    }),
    [],
  )
  useEffect(
    () => () => {
      assets.geometry.dispose()
      assets.material.dispose()
    },
    [assets],
  )

  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const pos = selectedId === null ? undefined : livePosition(live, selectedId)
    mesh.visible = pos !== undefined
    if (pos) mesh.position.set(...toScene(pos, TOKEN.groundGap + 0.005))
  })

  return <mesh ref={ref} geometry={assets.geometry} material={assets.material} renderOrder={1} visible={false} />
}
