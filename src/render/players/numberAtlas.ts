import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from 'three'

/**
 * Shirt numbers 0–99 drawn once into a 10 × 10 canvas atlas (D-014). Tokens
 * pick their cell via a per-instance attribute, so all 22 numbers cost one
 * draw call and nothing is fetched from the network.
 *
 * Cell n sits at column n % 10, row ⌊n / 10⌋ counted from the TOP of the
 * canvas. With flipY (three's default) row r spans v ∈ [(9 − r)/10, (10 − r)/10].
 */
export const ATLAS_GRID = 10
const ATLAS_SIZE = 1024

export function createNumberAtlas(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = ATLAS_SIZE
  canvas.height = ATLAS_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('createNumberAtlas: 2D canvas context unavailable')

  const cell = ATLAS_SIZE / ATLAS_GRID
  ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let n = 0; n < ATLAS_GRID * ATLAS_GRID; n++) {
    const col = n % ATLAS_GRID
    const row = Math.floor(n / ATLAS_GRID)
    // Two-digit numbers get a slightly narrower font so they fit the puck.
    ctx.font = `700 ${n >= 10 ? 56 : 64}px system-ui, "Segoe UI", Roboto, sans-serif`
    ctx.fillText(String(n), (col + 0.5) * cell, (row + 0.54) * cell)
  }

  const tex = new CanvasTexture(canvas)
  tex.minFilter = LinearMipmapLinearFilter
  tex.magFilter = LinearFilter
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}
