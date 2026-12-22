import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Instances, type Placement } from './Instances'

const ROOM_HALF_W = 13
const ROOM_D = 38
const CEILING_Y = 18.5
const WALL_SIDES = [-1, 1] as const

const BAY_COUNT = 7
const PILASTER_W = 0.56
const FIRST_PILASTER_Z = PILASTER_W / 2
const LAST_PILASTER_Z = ROOM_D - PILASTER_W / 2
const BAY_PITCH = (LAST_PILASTER_Z - FIRST_PILASTER_Z) / BAY_COUNT
const PILASTER_ZS = Array.from({ length: BAY_COUNT + 1 }, (_, i) => FIRST_PILASTER_Z + i * BAY_PITCH)
const SCONCE_INDICES = [1, 2, 3, 4, 5] as const

const BAFFLE_COUNT = 15
const BAFFLE_START_Z = 2
const BAFFLE_STEP_Z = 2.4

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, ctx: canvas.getContext('2d')! }
}

function makePanelTexture() {
  const { canvas, ctx } = makeCanvas(256, 512)
  ctx.fillStyle = '#26221f'
  ctx.fillRect(0, 0, 256, 512)

  // Subtle vertical acoustic wool weave
  for (let x = 0; x < 256; x += 2) {
    const shade = 34 + ((x * 17) % 9)
    ctx.fillStyle = `rgb(${shade + 3}, ${shade}, ${shade - 2})`
    ctx.fillRect(x, 0, 1, 512)
  }
  // Fine horizontal linen cross-grain
  for (let y = 0; y < 512; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,244,230,0.025)' : 'rgba(0,0,0,0.055)'
    ctx.fillRect(0, y, 256, 1)
  }
  // Gentle edge AO around each acoustic leaf
  const hGrad = ctx.createLinearGradient(0, 0, 256, 0)
  hGrad.addColorStop(0, 'rgba(0,0,0,0.42)')
  hGrad.addColorStop(0.08, 'rgba(0,0,0,0.08)')
  hGrad.addColorStop(0.5, 'rgba(255,238,215,0.03)')
  hGrad.addColorStop(0.92, 'rgba(0,0,0,0.1)')
  hGrad.addColorStop(1, 'rgba(0,0,0,0.45)')
  ctx.fillStyle = hGrad
  ctx.fillRect(0, 0, 256, 512)

  const vGrad = ctx.createLinearGradient(0, 0, 0, 512)
  vGrad.addColorStop(0, 'rgba(0,0,0,0.3)')
  vGrad.addColorStop(0.14, 'rgba(0,0,0,0)')
  vGrad.addColorStop(0.86, 'rgba(0,0,0,0)')
  vGrad.addColorStop(1, 'rgba(0,0,0,0.38)')
  ctx.fillStyle = vGrad
  ctx.fillRect(0, 0, 256, 512)

  // Three tailored horizontal cassette shadow seams
  for (const frac of [0.333, 0.666]) {
    const y = Math.round(512 * frac)
    ctx.fillStyle = 'rgba(0,0,0,0.52)'
    ctx.fillRect(0, y - 2, 256, 4)
    ctx.fillStyle = 'rgba(255,228,195,0.045)'
    ctx.fillRect(0, y + 2, 256, 1)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function makeFabricBumpTexture() {
  const { canvas, ctx } = makeCanvas(128, 128)
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, 128, 128)
  for (let x = 0; x < 128; x += 2) {
    const v = 112 + ((x * 29) % 34)
    ctx.fillStyle = `rgb(${v},${v},${v})`
    ctx.fillRect(x, 0, 1, 128)
  }
  for (let y = 0; y < 128; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.09)'
    ctx.fillRect(0, y, 128, 1)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 6)
  return tex
}

function makeCeilingTexture() {
  const { canvas, ctx } = makeCanvas(128, 128)
  ctx.fillStyle = '#151311'
  ctx.fillRect(0, 0, 128, 128)
  for (let y = 0; y < 128; y += 2) {
    const v = 18 + ((y * 13) % 7)
    ctx.fillStyle = `rgb(${v + 2},${v},${v - 1})`
    ctx.fillRect(0, y, 128, 2)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(6, 9)
  return tex
}

function makeWallWashTexture() {
  const { canvas, ctx } = makeCanvas(128, 256)
  ctx.clearRect(0, 0, 128, 256)

  // Sconce aperture sits around y=172 on the 9.1..16.7 wash plane.
  // Draw both plumes across the full canvas so neither clips a fillRect boundary.
  const up = ctx.createRadialGradient(64, 168, 4, 64, 118, 108)
  up.addColorStop(0, 'rgba(245,152,48,0.43)')
  up.addColorStop(0.28, 'rgba(218,118,32,0.22)')
  up.addColorStop(0.62, 'rgba(170,68,16,0.045)')
  up.addColorStop(1, 'rgba(120,40,8,0)')
  ctx.fillStyle = up
  ctx.fillRect(0, 0, 128, 256)

  // Softer, shorter downward wash that fades out well above the hero text zone
  const down = ctx.createRadialGradient(64, 174, 2, 64, 194, 50)
  down.addColorStop(0, 'rgba(235,136,40,0.16)')
  down.addColorStop(0.45, 'rgba(176,72,18,0.055)')
  down.addColorStop(1, 'rgba(120,40,8,0)')
  ctx.fillStyle = down
  ctx.fillRect(0, 0, 128, 256)

  // Feather all four quad edges smoothly so no rectangular outline ever reads
  ctx.globalCompositeOperation = 'destination-out'
  const hMask = ctx.createLinearGradient(0, 0, 128, 0)
  hMask.addColorStop(0, 'rgba(0,0,0,1)')
  hMask.addColorStop(0.18, 'rgba(0,0,0,0.3)')
  hMask.addColorStop(0.5, 'rgba(0,0,0,0)')
  hMask.addColorStop(0.82, 'rgba(0,0,0,0.3)')
  hMask.addColorStop(1, 'rgba(0,0,0,1)')
  ctx.fillStyle = hMask
  ctx.fillRect(0, 0, 128, 256)

  const vMask = ctx.createLinearGradient(0, 0, 0, 256)
  vMask.addColorStop(0, 'rgba(0,0,0,1)')
  vMask.addColorStop(0.1, 'rgba(0,0,0,0)')
  vMask.addColorStop(0.9, 'rgba(0,0,0,0)')
  vMask.addColorStop(1, 'rgba(0,0,0,1)')
  ctx.fillStyle = vMask
  ctx.fillRect(0, 0, 128, 256)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeCoveWashTexture() {
  const { canvas, ctx } = makeCanvas(4, 64)
  const g = ctx.createLinearGradient(0, 0, 0, 64)
  g.addColorStop(0, 'rgba(210,104,28,0.16)')
  g.addColorStop(0.32, 'rgba(165,68,16,0.065)')
  g.addColorStop(1, 'rgba(110,36,8,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 64)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function Architecture() {
  const textures = useMemo(
    () => ({
      panel: makePanelTexture(),
      bump: makeFabricBumpTexture(),
      ceiling: makeCeilingTexture(),
      wash: makeWallWashTexture(),
      cove: makeCoveWashTexture(),
    }),
    [],
  )

  useEffect(
    () => () => {
      Object.values(textures).forEach((t) => t.dispose())
    },
    [textures],
  )

  const layouts = useMemo(() => {
    const backing: Placement[] = [], structure: Placement[] = [], slats: Placement[] = []
    const panels: Placement[] = [], bronze: Placement[] = [], baffles: Placement[] = []
    const sconces: Placement[] = [], slits: Placement[] = [], washes: Placement[] = [], coves: Placement[] = []

    for (const side of WALL_SIDES) {
      const yaw = -side * Math.PI / 2
      const z = ROOM_D / 2
      backing.push({ x: side * 12.98, y: CEILING_Y / 2, z, yaw })
      structure.push(
        { x: side * 12.86, y: 0.3, z, scale: [0.24, 0.6, ROOM_D] },
        { x: side * 12.8, y: 17.52, z, scale: [0.36, 0.88, ROOM_D] },
        { x: side * 12.84, y: 17, z, scale: [0.28, 0.16, ROOM_D] },
      )
      bronze.push(
        { x: side * 12.72, y: 0.6, z, scale: [0.12, 0.04, ROOM_D] },
        { x: side * 12.82, y: 4.68, z, scale: [0.16, 0.055, ROOM_D] },
        { x: side * 12.64, y: 16.92, z, scale: [0.16, 0.048, ROOM_D] },
      )
      coves.push({ x: side * 12.66, y: 16.3, z, yaw })
      baffles.push({ x: side * 12.35, y: 18.25, z, scale: [0.26, 0.42, ROOM_D] })

      PILASTER_ZS.forEach((z, i) => {
        structure.push({ x: side * 12.78, y: 8.84, z, scale: [0.4, 16.48, PILASTER_W] })
        if (i > 0) bronze.push({ x: side * 12.6, y: 8.84, z: z - PILASTER_W / 2 - 0.016, scale: [0.08, 16.32, 0.032] })
      })
      for (const i of SCONCE_INDICES) {
        const z = PILASTER_ZS[i]
        sconces.push({ x: side * 12.54, y: 11.6, z })
        slits.push({ x: side * 12.493, y: 11.6, z })
        washes.push({ x: side * 12.57, y: 12.9, z, yaw })
      }

      // Slightly tilted acoustic panels catch the light at a grazing angle.
      for (let bay = 0; bay < BAY_COUNT; bay++) {
        const center = PILASTER_ZS[bay] + BAY_PITCH / 2
        for (const sign of [-1, 1]) {
          panels.push({ x: side * 12.82, y: 10.8, z: center + sign * 1.155, yaw: -side * 0.095 })
        }
        for (let i = 0; i < 14; i++) {
          slats.push({ x: side * 12.91, y: 2.6, z: center + (i / 13 - 0.5) * (BAY_PITCH - PILASTER_W - 0.24) })
        }
      }
    }

    for (let i = 0; i < BAFFLE_COUNT; i++) {
      const z = BAFFLE_START_Z + i * BAFFLE_STEP_Z
      baffles.push({ x: 0, y: 18.21, z, scale: [24.92, 0.5, 0.15] })
      bronze.push({ x: 0, y: 17.948, z, scale: [24.9, 0.024, 0.042] })
    }
    return { backing, structure, slats, panels, bronze, sconces, slits, washes, coves, baffles }
  }, [])

  return (
    <group name="architecture">
      <Instances items={layouts.backing}>
        <planeGeometry args={[ROOM_D, CEILING_Y]} />
        <meshStandardMaterial
          color="#171513"
          roughness={0.94}
          metalness={0.04}
          bumpMap={textures.bump}
          bumpScale={0.015}
        />
      </Instances>

      <Instances items={layouts.structure}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#191715" roughness={0.86} metalness={0.08} />
      </Instances>

      <Instances items={layouts.slats}>
        <boxGeometry args={[0.12, 3.84, 0.14]} />
        <meshStandardMaterial color="#211d1a" roughness={0.9} metalness={0.05} />
      </Instances>

      <Instances items={layouts.panels}>
        <boxGeometry args={[0.09, 11.88, 2.2]} />
        <meshStandardMaterial
          map={textures.panel}
          bumpMap={textures.bump}
          bumpScale={0.02}
          roughness={0.88}
          metalness={0.04}
        />
      </Instances>

      <Instances items={layouts.bronze}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#84613b"
          roughness={0.42}
          metalness={0.48}
          emissive="#2a190a"
          emissiveIntensity={0.24}
        />
      </Instances>

      <Instances items={layouts.sconces}>
        <boxGeometry args={[0.08, 1.04, 0.24]} />
        <meshStandardMaterial color="#2e251e" roughness={0.42} metalness={0.55} />
      </Instances>

      <Instances items={layouts.slits}>
        <boxGeometry args={[0.01, 0.62, 0.07]} />
        <meshBasicMaterial color="#f3a454" />
      </Instances>

      <Instances items={layouts.washes}>
        <planeGeometry args={[1.65, 7.6]} />
        <meshBasicMaterial
          map={textures.wash}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </Instances>

      <Instances items={layouts.coves}>
        <planeGeometry args={[ROOM_D, 1.48]} />
        <meshBasicMaterial
          map={textures.cove}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </Instances>

      <mesh position={[0, CEILING_Y - 0.02, ROOM_D / 2]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[ROOM_HALF_W * 2, ROOM_D]} />
        <meshStandardMaterial
          map={textures.ceiling}
          bumpMap={textures.bump}
          bumpScale={0.012}
          roughness={0.94}
          metalness={0.04}
        />
      </mesh>

      <Instances items={layouts.baffles}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1d1a18" roughness={0.91} metalness={0.05} />
      </Instances>
    </group>
  )
}
