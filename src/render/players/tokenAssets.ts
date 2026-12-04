import {
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  InstancedBufferAttribute,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  Shape,
  ShapeGeometry,
  ShaderMaterial,
  type CanvasTexture,
} from 'three'
import { ATLAS_GRID, createNumberAtlas } from './numberAtlas'

// ASSUMPTION: token sizes are for readability at full-pitch zoom, not to scale
// (a real player's footprint is ~0.5 m).
export const TOKEN = Object.freeze({
  puckRadius: 1.35,
  puckHeight: 0.3,
  groundGap: 0.02,
  numberSize: 2.3,
  shadowRadius: 1.75,
  wedgeInner: 1.45,
  wedgeTip: 2.2,
  wedgeHalfWidth: 0.6,
  ringInner: 1.95,
  ringOuter: 2.3,
})

/** Lays a flat shape built in engine-like (x, y) coords on the scene ground (XZ). */
export function layFlat<T extends PlaneGeometry | ShapeGeometry | CircleGeometry | RingGeometry>(g: T): T {
  // rotateX(−π/2) maps local (x, y, 0) → (x, 0, −y): exactly toScene's mapping.
  g.rotateX(-Math.PI / 2)
  return g
}

function makeWedgeGeometry(): ShapeGeometry {
  const s = new Shape()
  s.moveTo(TOKEN.wedgeInner, -TOKEN.wedgeHalfWidth)
  s.lineTo(TOKEN.wedgeTip, 0)
  s.lineTo(TOKEN.wedgeInner, TOKEN.wedgeHalfWidth)
  s.closePath()
  return layFlat(new ShapeGeometry(s))
}

function makeNumberMaterial(atlas: CanvasTexture): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uAtlas: { value: atlas } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aCell;
      attribute vec3 aInk;
      varying vec2 vUv;
      varying vec3 vInk;
      void main() {
        float grid = ${ATLAS_GRID.toFixed(1)};
        float col = mod(aCell, grid);
        float row = floor(aCell / grid);
        vUv = (uv + vec2(col, grid - 1.0 - row)) / grid;
        vInk = aInk;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      varying vec2 vUv;
      varying vec3 vInk;
      void main() {
        float a = texture2D(uAtlas, vUv).a;
        if (a < 0.04) discard;
        // aInk is already sRGB, and this material skips colour management on purpose.
        gl_FragColor = vec4(vInk, a);
      }
    `,
  })
}

export interface TokenAssets {
  readonly atlas: CanvasTexture
  readonly shadowGeometry: CircleGeometry
  readonly shadowMaterial: MeshBasicMaterial
  readonly puckGeometry: CylinderGeometry
  readonly puckMaterial: MeshStandardMaterial
  readonly wedgeGeometry: ShapeGeometry
  readonly wedgeMaterial: MeshBasicMaterial
  readonly numberGeometry: PlaneGeometry
  readonly numberMaterial: ShaderMaterial
}

export function createTokenAssets(count: number): TokenAssets {
  const atlas = createNumberAtlas()
  const numberGeometry = layFlat(new PlaneGeometry(TOKEN.numberSize, TOKEN.numberSize))
  numberGeometry.setAttribute('aCell', new InstancedBufferAttribute(new Float32Array(count), 1))
  numberGeometry.setAttribute('aInk', new InstancedBufferAttribute(new Float32Array(count * 3), 3))
  return {
    atlas,
    shadowGeometry: layFlat(new CircleGeometry(TOKEN.shadowRadius, 32)),
    shadowMaterial: new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.32, depthWrite: false }),
    puckGeometry: new CylinderGeometry(TOKEN.puckRadius, TOKEN.puckRadius, TOKEN.puckHeight, 40),
    puckMaterial: new MeshStandardMaterial({ roughness: 0.55, metalness: 0 }),
    wedgeGeometry: makeWedgeGeometry(),
    wedgeMaterial: new MeshBasicMaterial({ side: DoubleSide }),
    numberGeometry,
    numberMaterial: makeNumberMaterial(atlas),
  }
}

export function disposeTokenAssets(a: TokenAssets): void {
  for (const v of Object.values(a)) v.dispose()
}

export function srgbTriplet(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
