import type { Mesh } from 'three'
import { SCREEN_W } from './state'

// Estimated from the front view. The reported width is treated as the chord.
// +Z faces the audience. Keep the centre fixed for seat and projector distances.
export const EDGE_ADVANCE = 0.95
export const SEGMENTS = 64
const radius = ((SCREEN_W / 2) ** 2 + EDGE_ADVANCE ** 2) / (2 * EDGE_ADVANCE)
export const screenDepth = (x: number) => radius - Math.sqrt(radius ** 2 - x ** 2)

export function bendScreen(mesh: Mesh, amount: number) {
  // Each layer owns its geometry. Sample in room coordinates so partial masks
  // and narrower images stay on the same cylinder as the screen and frame.
  const geometry = mesh.geometry
  const position = geometry.getAttribute('position')
  const offset = mesh.position.x
  const scale = mesh.scale.x
  const cache = geometry.userData
  if (cache.amount === amount && cache.offset === offset && cache.scale === scale) return
  cache.amount = amount
  cache.offset = offset
  cache.scale = scale
  const base = cache.base ??= Float32Array.from({ length: position.count }, (_, i) => position.getZ(i))
  for (let i = 0; i < position.count; i++) {
    const x = offset + scale * position.getX(i)
    position.setZ(i, base[i] + amount * screenDepth(x))
  }
  position.needsUpdate = true
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
}
