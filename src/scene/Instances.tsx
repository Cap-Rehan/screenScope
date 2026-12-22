import { useLayoutEffect, useRef, type ReactNode } from 'react'
import * as THREE from 'three'

export type Placement = {
  x: number
  y: number
  z: number
  yaw?: number
  scale?: [number, number, number]
  tint?: number
}

// One draw call per repeated part. Matrices only change if a layout is replaced.
export function Instances({ items, children }: { items: Placement[]; children: ReactNode }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current!
    const transform = new THREE.Object3D()
    const colour = new THREE.Color()
    items.forEach(({ x, y, z, yaw = 0, scale = [1, 1, 1], tint }, i) => {
      transform.position.set(x, y, z)
      transform.rotation.y = yaw
      transform.scale.set(...scale)
      transform.updateMatrix()
      mesh.setMatrixAt(i, transform.matrix)
      if (tint !== undefined) mesh.setColorAt(i, colour.setScalar(tint))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]}>
      {children}
    </instancedMesh>
  )
}
