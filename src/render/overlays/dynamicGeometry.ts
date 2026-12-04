import { BufferAttribute, BufferGeometry } from 'three'

/** Fixed-capacity geometry: rewriting in place avoids leaking a GPU buffer per frame. */
export class DynamicGeometry {
  readonly geometry = new BufferGeometry()
  private readonly pos: BufferAttribute
  private readonly idx: BufferAttribute

  constructor(maxVertices: number, maxIndices: number) {
    this.pos = new BufferAttribute(new Float32Array(maxVertices * 3), 3)
    this.idx = new BufferAttribute(new Uint32Array(maxIndices), 1)
    this.geometry.setAttribute('position', this.pos)
    this.geometry.setIndex(this.idx)
    this.geometry.setDrawRange(0, 0)
  }

  write(positions: Float32Array, indices: Uint32Array): void {
    const posArr = this.pos.array as Float32Array
    const idxArr = this.idx.array as Uint32Array
    if (positions.length > posArr.length || indices.length > idxArr.length) throw new RangeError('overlay geometry over capacity')
    posArr.set(positions)
    idxArr.set(indices)
    this.pos.needsUpdate = true
    this.idx.needsUpdate = true
    this.geometry.setDrawRange(0, indices.length)
    this.geometry.computeBoundingSphere()
  }

  clear(): void {
    this.geometry.setDrawRange(0, 0)
  }
}
