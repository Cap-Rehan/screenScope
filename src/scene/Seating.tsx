import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Instances, type Placement } from './Instances'

const ROWS = 14
const ROW_SPACING = 2
const ROW_Z0 = 9
const ROW_RISE = 0.55
const HALF_RISE = ROW_RISE / 2
const RISER_FRONT = 1
const RISER_HALF_W = 12.3
const RISER_SEGMENTS = 28

/** Concave arc wrapping gently toward the screen at z = 0. */
const CURVE_K = -0.012
const rowZ = (row: number, x: number) => ROW_Z0 + row * ROW_SPACING + CURVE_K * x * x
const rowY = (row: number) => row * ROW_RISE
const rowYaw = (x: number) => Math.atan(-2 * CURVE_K * x)

const SEAT_PITCH = 0.78
const ARM_HALF = SEAT_PITCH / 2
const CENTER_COUNT = 12
const SIDE_COUNT = 7
const SIDE_INNER_X = 6.71

/** Aisles centered around x = ±5.5 between block end panels. */
const AISLE_HALF_W = 0.82
const AISLE_CENTERS = [-5.5, 5.5] as const

const RECLINE = 0.23
const BACK_W = 0.58
const BACK_H = 0.8
const BACK_D = 0.13
const BACK_PIVOT_Y = 0.37
const BACK_PIVOT_Z = 0.17

function seededUnit(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return s - Math.floor(s)
}

function buildBlockXs(): number[][] {
  const center: number[] = []
  for (let i = 0; i < CENTER_COUNT; i++) {
    center.push((i - (CENTER_COUNT - 1) / 2) * SEAT_PITCH)
  }
  const right: number[] = []
  const left: number[] = []
  for (let i = 0; i < SIDE_COUNT; i++) {
    const x = SIDE_INNER_X + i * SEAT_PITCH
    right.push(x)
    left.push(-x)
  }
  return [left.reverse(), center, right]
}

export function seatingLayout() {
  const blocks = buildBlockXs()
  const seats: Placement[] = []
  const arms: Placement[] = []
  const endPanels: Placement[] = []
  const steps: Placement[] = []

  for (let row = 0; row < ROWS; row++) {
    const y = rowY(row)
    blocks.forEach((xs, bIdx) => {
      xs.forEach((x, sIdx) => {
        const idx = row * 40 + bIdx * 14 + sIdx
        seats.push({
          x,
          y,
          z: rowZ(row, x),
          yaw: rowYaw(x),
          tint: 0.91 + seededUnit(idx) * 0.16,
        })
      })

      for (let i = 0; i <= xs.length; i++) {
        const x = i === 0 ? xs[0] - ARM_HALF : xs[i - 1] + ARM_HALF
        arms.push({ x, y, z: rowZ(row, x), yaw: rowYaw(x) })
      }

      const startX = xs[0] - ARM_HALF
      const endX = xs[xs.length - 1] + ARM_HALF
      endPanels.push({ x: startX, y, z: rowZ(row, startX), yaw: rowYaw(startX) })
      endPanels.push({ x: endX, y, z: rowZ(row, endX), yaw: rowYaw(endX) })
    })

    for (const ax of AISLE_CENTERS) {
      const zLand = rowZ(row, ax) - RISER_FRONT
      const yaw = rowYaw(ax)
      steps.push({ x: ax, y, z: zLand, yaw })
      if (row < ROWS - 1) {
        steps.push({ x: ax, y: y + HALF_RISE, z: zLand + 1, yaw })
      }
    }
  }

  return { seats, arms, endPanels, steps }
}

// Bend the tread and its supporting face along exactly the same arc as
// the seats. The intermediate half-steps only span the two aisles.
function buildRisersGeometry() {
  const slabs: THREE.BoxGeometry[] = []
  function slab(row: number, x: number, width: number, segments: number, half: boolean) {
    const top = rowY(row) + (half ? HALF_RISE : 0)
    const base = half ? rowY(row) - 0.01 : -0.05
    const depth = half ? ROW_SPACING / 2 : ROW_SPACING
    const geometry = new THREE.BoxGeometry(width, top - base, depth, segments)
    geometry.translate(x, (top + base) / 2, half ? depth / 2 : 0)
    const { position, uv } = geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const px = position.getX(i)
      position.setZ(i, position.getZ(i) + rowZ(row, px))
      uv.setX(i, uv.getX(i) * width / 2)
    }
    geometry.computeVertexNormals()
    slabs.push(geometry)
  }
  for (let row = 0; row < ROWS; row++) {
    slab(row, 0, RISER_HALF_W * 2, RISER_SEGMENTS, false)
    if (row < ROWS - 1) {
      for (const x of AISLE_CENTERS) slab(row, x, AISLE_HALF_W * 2, 3, true)
    }
  }
  return mergeGeometries(slabs)
}

function buildPedestalGeometry(): THREE.BufferGeometry {
  const plinth = new THREE.BoxGeometry(0.46, 0.06, 0.34)
  plinth.translate(0, 0.01, 0.04)
  const column = new THREE.BoxGeometry(0.42, 0.3, 0.24)
  column.translate(0, 0.17, 0.08)
  return mergeGeometries([plinth, column])
}

function buildCushionGeometry(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.56, 0.13, 0.44, 3, 1, 2)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i)
    let y = p.getY(i)
    let z = p.getZ(i)
    const nx = x / 0.28
    const nz = z / 0.22
    const ny = y / 0.065

    // Slight taper toward rear & rounded pillow edges
    x *= 1 - 0.03 * Math.max(0, nz)
    const edgeDrop = 0.022 * nx * nx + 0.026 * nz * nz
    if (ny > 0) {
      y -= edgeDrop
      // Gentle seat waterfall roll along the front edge
      if (nz < -0.5) y -= 0.015
      // Subtle bolster dish in center
      y -= 0.008 * (1 - nx * nx) * (1 - Math.abs(nz - 0.1))
    } else {
      y += 0.01 * (nx * nx + nz * nz)
    }
    if (z < -0.15) z += 0.018 * nx * nx
    p.setXYZ(i, x, y + 0.385, z - 0.04)
  }
  g.computeVertexNormals()
  return g
}

function crownShapeY(nx: number, t: number): number {
  return 0.094 * nx * nx * t * t
}

export function buildBackGeometry(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(BACK_W, BACK_H, BACK_D, 4, 4, 1)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i)
    let y = p.getY(i)
    let z = p.getZ(i)
    const nx = x / (BACK_W / 2)
    const t = (y + BACK_H / 2) / BACK_H // 0 bottom .. 1 top

    // Graceful rounded headrest arch and gentle shoulder/base taper
    const widthScale = 1 - 0.06 * t * t * t - 0.05 * Math.pow(1 - t, 2)
    x *= widthScale
    y -= crownShapeY(nx, t)

    // Plush pillow bulge + ergonomic lumbar curve + tapered crest
    const bulge = 1 + 0.28 * (1 - nx * nx) * Math.sin(t * Math.PI)
    const crestPinch = 1 - 0.26 * Math.pow(t, 3)
    const lumbar = 0.022 * Math.sin(t * Math.PI) * -1
    z = z * bulge * crestPinch + lumbar

    // Slight wraparound side bolster facing the viewer/screen
    if (z < 0) z -= 0.018 * nx * nx * (0.4 + 0.6 * t)

    p.setXYZ(i, x, y + BACK_H / 2, z)
  }
  g.rotateX(RECLINE)
  g.translate(0, BACK_PIVOT_Y, BACK_PIVOT_Z)
  g.computeVertexNormals()
  return g
}

function buildWeltGeometry(): THREE.BufferGeometry {
  const halfW = BACK_W / 2
  const widthAt = (t: number) => halfW * (1 - 0.06 * t * t * t - 0.05 * Math.pow(1 - t, 2))
  const bulgeAt = (nx: number, t: number) => 1 + 0.28 * (1 - nx * nx) * Math.sin(t * Math.PI)
  const pinchAt = (t: number) => 1 - 0.26 * Math.pow(t, 3)
  const lumbarAt = (t: number) => -0.022 * Math.sin(t * Math.PI)

  const contour: [number, number][] = [
    [-1, 0.42],
    [-1, 0.66],
    [-1, 0.88],
    [-0.92, 1],
    [-0.58, 1],
    [0, 1],
    [0.58, 1],
    [0.92, 1],
    [1, 0.88],
    [1, 0.66],
    [1, 0.42],
  ]

  const pts = contour.map(([nx, t]) => {
    const x = nx * widthAt(t)
    const y = t * BACK_H - crownShapeY(nx, t)
    const z = lumbarAt(t) + 0.05 * bulgeAt(nx, t) * pinchAt(t)
    return new THREE.Vector3(x, y, z)
  })

  const curve = new THREE.CatmullRomCurve3(pts)
  const g = new THREE.TubeGeometry(curve, 10, 0.016, 4, false)
  g.rotateX(RECLINE)
  g.translate(0, BACK_PIVOT_Y, BACK_PIVOT_Z)
  return g
}

function buildArmrestGeometry(): THREE.BufferGeometry {
  const cap = new THREE.BoxGeometry(0.105, 0.055, 0.44, 1, 1, 2)
  const p = cap.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    let y = p.getY(i)
    const z = p.getZ(i)
    if (y > 0 && Math.abs(z) > 0.18) y -= 0.014
    p.setY(i, y + 0.61)
  }
  cap.translate(0, 0, -0.01)
  cap.computeVertexNormals()

  const stanchion = new THREE.BoxGeometry(0.068, 0.62, 0.24)
  stanchion.translate(0, 0.29, 0.06)
  return mergeGeometries([cap, stanchion])
}

function buildEndPanelGeometry(): THREE.BufferGeometry {
  const body = new THREE.BoxGeometry(0.055, 0.64, 0.46)
  body.translate(0, 0.3, 0.01)
  const trim = new THREE.BoxGeometry(0.066, 0.04, 0.48)
  trim.translate(0, 0.635, 0.01)
  return mergeGeometries([body, trim])
}

function makeFabricTexture(): THREE.CanvasTexture {
  const size = 128
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const g = c.getContext('2d')!

  // Plush burgundy vertical velvet gradient (darker base, richer warm shoulders)
  const grad = g.createLinearGradient(0, size, 0, 0)
  grad.addColorStop(0, '#190b0e')
  grad.addColorStop(0.35, '#300e12')
  grad.addColorStop(0.75, '#481917')
  grad.addColorStop(1, '#6a2620')
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)

  // Subtle vertical tailored channel stitching
  for (const xFrac of [0.28, 0.5, 0.72]) {
    const x = Math.round(xFrac * size)
    g.fillStyle = 'rgba(20, 4, 6, 0.28)'
    g.fillRect(x - 1, 14, 2, size - 24)
    g.fillStyle = 'rgba(180, 96, 84, 0.10)'
    g.fillRect(x + 1, 14, 1, size - 24)
  }

  // Fine woven velvet micro-grain
  for (let i = 0; i < 900; i++) {
    const x = (seededUnit(i * 3.1) * size) | 0
    const y = (seededUnit(i * 7.7 + 19) * size) | 0
    const bright = seededUnit(i * 11.3) > 0.5
    g.fillStyle = bright ? 'rgba(255, 200, 180, 0.045)' : 'rgba(16, 4, 4, 0.08)'
    g.fillRect(x, y, 2, 1)
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function makeCarpetTexture(): THREE.CanvasTexture {
  const size = 128
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const g = c.getContext('2d')!

  g.fillStyle = '#181114'
  g.fillRect(0, 0, size, size)

  // Subtle woven dark wool cinema carpet texture
  for (let y = 0; y < size; y += 2) {
    g.fillStyle = y % 4 === 0 ? 'rgba(255, 210, 175, 0.028)' : 'rgba(0, 0, 0, 0.14)'
    g.fillRect(0, y, size, 1)
  }
  for (let i = 0; i < 700; i++) {
    const x = (seededUnit(i * 5.3 + 4) * size) | 0
    const y = (seededUnit(i * 9.1 + 12) * size) | 0
    g.fillStyle = seededUnit(i * 2.9) > 0.45 ? 'rgba(110, 62, 52, 0.16)' : 'rgba(12, 8, 7, 0.22)'
    g.fillRect(x, y, 2, 2)
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.needsUpdate = true
  return tex
}

function makeStepGlowTexture(): THREE.CanvasTexture {
  const w = 128
  const h = 128
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!

  // Soft warm amber pool brightest at the bullnose edge, fading cleanly back across the tread.
  const vGrad = g.createLinearGradient(0, 0, 0, h)
  vGrad.addColorStop(0, 'rgba(255, 178, 72, 0.62)')
  vGrad.addColorStop(0.18, 'rgba(255, 152, 46, 0.38)')
  vGrad.addColorStop(0.55, 'rgba(220, 108, 28, 0.11)')
  vGrad.addColorStop(1, 'rgba(180, 74, 18, 0)')
  g.fillStyle = vGrad
  g.fillRect(0, 0, w, h)

  // Soft horizontal vignette so plane sides never show a hard seam
  g.globalCompositeOperation = 'destination-in'
  const hGrad = g.createLinearGradient(0, 0, w, 0)
  hGrad.addColorStop(0, 'rgba(0, 0, 0, 0)')
  hGrad.addColorStop(0.12, 'rgba(0, 0, 0, 1)')
  hGrad.addColorStop(0.88, 'rgba(0, 0, 0, 1)')
  hGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
  g.fillStyle = hGrad
  g.fillRect(0, 0, w, h)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

export function Seating() {
  const { seats, arms, endPanels, steps } = useMemo(seatingLayout, [])
  const assets = useMemo(() => ({
    fabric: makeFabricTexture(),
    carpet: makeCarpetTexture(),
    glow: makeStepGlowTexture(),
    risers: buildRisersGeometry(),
    pedestal: buildPedestalGeometry(),
    cushion: buildCushionGeometry(),
    back: buildBackGeometry(),
    welt: buildWeltGeometry(),
    arm: buildArmrestGeometry(),
    end: buildEndPanelGeometry(),
    nosing: new THREE.BoxGeometry(AISLE_HALF_W * 2 - 0.04, 0.022, 0.075).translate(0, 0.008, 0.036),
    strip: new THREE.BoxGeometry(AISLE_HALF_W * 1.62, 0.016, 0.042).translate(0, 0.017, 0.044),
    pool: new THREE.PlaneGeometry(AISLE_HALF_W * 1.92, 0.62).rotateX(-Math.PI / 2).translate(0, 0.013, 0.31),
  }), [])

  useEffect(() => () => {
    Object.values(assets).forEach((asset) => asset.dispose())
  }, [assets])

  const fabric = <meshStandardMaterial map={assets.fabric} emissive="white" emissiveMap={assets.fabric}
    emissiveIntensity={0.095} roughness={0.84} metalness={0.04} />
  const wood = <meshStandardMaterial color="#2e1a15" roughness={0.72} metalness={0.1} />
  return (
    <group name="seating">
      <mesh geometry={assets.risers}>
        <meshStandardMaterial map={assets.carpet} roughness={0.96} />
      </mesh>
      <Instances items={seats}>
        <primitive object={assets.pedestal} attach="geometry" />
        {wood}
      </Instances>
      <Instances items={seats}>
        <primitive object={assets.cushion} attach="geometry" />
        {fabric}
      </Instances>
      <Instances items={seats}>
        <primitive object={assets.back} attach="geometry" />
        {fabric}
      </Instances>
      <Instances items={seats}>
        <primitive object={assets.welt} attach="geometry" />
        <meshStandardMaterial color="#894738" emissive="#782f20" emissiveIntensity={0.16} roughness={0.45} metalness={0.14} />
      </Instances>
      <Instances items={arms}>
        <primitive object={assets.arm} attach="geometry" />
        {wood}
      </Instances>
      <Instances items={endPanels}>
        <primitive object={assets.end} attach="geometry" />
        <meshStandardMaterial color="#46261a" roughness={0.54} metalness={0.16} />
      </Instances>
      <Instances items={steps}>
        <primitive object={assets.nosing} attach="geometry" />
        <meshStandardMaterial color="#2d211b" roughness={0.42} metalness={0.55} />
      </Instances>
      <Instances items={steps}>
        <primitive object={assets.strip} attach="geometry" />
        <meshBasicMaterial color="#ff9e37" />
      </Instances>
      <Instances items={steps}>
        <primitive object={assets.pool} attach="geometry" />
        <meshBasicMaterial map={assets.glow} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
      </Instances>
    </group>
  )
}
