import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gains, makeSpeakers, type Speaker } from '../lib/sound'
import { stage } from './state'

const MAX_SPEAKERS = 64
const TRAIL_COUNT = 14

// Auditorium cutaway geometry aligned with Architecture.tsx and Seating.tsx.
// Back-row seat crests top out around y = 8.32 m; keeping the acoustic cutaway
// at y = 9.6 m clears every riser and seat while staying well under the ceiling.
const ROOM_HALF_W = 12.1
const SCREEN_Z = 0.75
const REAR_Z = 36.0
const CUTAWAY_Y = 9.6
const ORB_Y = CUTAWAY_Y + 0.65
const PITCH_DOWN = 0.28

const LAMP = new THREE.Color('#FFA531')
const LAMP_HOT = new THREE.Color('#FFE4AD')
const IDLE_FACE = new THREE.Color('#2c241e')
const IDLE_RING = new THREE.Color('#5a4331')
const ORB_CORE = new THREE.Color('#F3EEE4')

type SpeakerPose = {
  x: number
  z: number
  yaw: number
}

function speakerPose(s: Speaker): SpeakerPose {
  if (s.y === 0) {
    return {
      x: (s.x - 0.5) * 2 * (ROOM_HALF_W - 1.25),
      z: SCREEN_Z,
      yaw: 0,
    }
  }
  if (s.group === 'left') {
    const t = THREE.MathUtils.clamp((s.y - 0.15) / 0.8, 0, 1)
    return {
      x: -ROOM_HALF_W,
      z: THREE.MathUtils.lerp(SCREEN_Z + 2.0, REAR_Z - 1.6, t),
      yaw: Math.PI / 2,
    }
  }
  if (s.group === 'right') {
    const t = THREE.MathUtils.clamp((s.y - 0.15) / 0.8, 0, 1)
    return {
      x: ROOM_HALF_W,
      z: THREE.MathUtils.lerp(SCREEN_Z + 2.0, REAR_Z - 1.6, t),
      yaw: -Math.PI / 2,
    }
  }
  return {
    x: (s.x - 0.5) * 2 * (ROOM_HALF_W - 0.8),
    z: REAR_Z,
    yaw: Math.PI,
  }
}

function orbWorld(x: number, y: number): [number, number] {
  return [
    (x - 0.5) * 2 * (ROOM_HALF_W - 0.85),
    THREE.MathUtils.lerp(SCREEN_Z + 0.9, REAR_Z - 0.9, y),
  ]
}

// Approximate seating riser height at a given z for the vertical plumb reticle.
function seatFloorY(z: number): number {
  return THREE.MathUtils.clamp((z - 9) / 2, 0, 13) * 0.55 + 0.95
}

function makeCabinetGeometry(): THREE.BufferGeometry {
  // Chamfered enclosure + rear mounting yoke + top acoustic spine (local +Z = front).
  const main = new THREE.BoxGeometry(0.76, 0.44, 0.46)
  main.translate(0, 0, -0.05)

  const baffleFrame = new THREE.BoxGeometry(0.82, 0.5, 0.08)
  baffleFrame.translate(0, 0, 0.19)

  const crown = new THREE.BoxGeometry(0.62, 0.06, 0.34)
  crown.translate(0, 0.25, -0.04)

  const yoke = new THREE.BoxGeometry(0.24, 0.14, 0.22)
  yoke.translate(0, 0.02, -0.34)

  return mergeGeometries([main, baffleFrame, crown, yoke])
}

function makeGlowStripGeometry(): THREE.BufferGeometry {
  // Luminous driver cone on front baffle + status crown bar on top so fixtures
  // read unmistakably from both the straight-overhead cutaway and oblique angles.
  const driver = new THREE.CylinderGeometry(0.17, 0.12, 0.05, 16)
  driver.rotateX(Math.PI / 2)
  driver.translate(0, 0, 0.24)

  const topBar = new THREE.BoxGeometry(0.54, 0.032, 0.14)
  topBar.translate(0, 0.295, 0.04)

  return mergeGeometries([driver, topBar])
}

function makeCollarGeometry(): THREE.BufferGeometry {
  // Crisp thin halo collar framing the top edge & horn surround.
  const frontTop = new THREE.BoxGeometry(0.78, 0.026, 0.048)
  frontTop.translate(0, 0.272, 0.215)

  const frontLip = new THREE.BoxGeometry(0.78, 0.026, 0.048)
  frontLip.translate(0, -0.242, 0.215)

  const sideL = new THREE.BoxGeometry(0.044, 0.52, 0.048)
  sideL.translate(-0.37, 0.015, 0.215)

  const sideR = new THREE.BoxGeometry(0.044, 0.52, 0.048)
  sideR.translate(0.37, 0.015, 0.215)

  return mergeGeometries([frontTop, frontLip, sideL, sideR])
}

function makeGlowTexture(): THREE.CanvasTexture {
  const size = 128
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(255, 250, 238, 1)')
  grad.addColorStop(0.22, 'rgba(255, 206, 128, 0.85)')
  grad.addColorStop(0.52, 'rgba(255, 148, 42, 0.28)')
  grad.addColorStop(1, 'rgba(255, 110, 16, 0)')
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeFanTexture(): THREE.CanvasTexture {
  const w = 128
  const h = 128
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!

  // PlaneGeometry rotated -90deg around X maps canvas y=0 (uv.y=1) to the speaker
  // baffle (-Z) and canvas y=h (uv.y=0) outward into the auditorium (+Z).
  const grad = g.createRadialGradient(w / 2, 0, 2, w / 2, 0, h)
  grad.addColorStop(0, 'rgba(255, 224, 162, 0.88)')
  grad.addColorStop(0.24, 'rgba(255, 165, 49, 0.44)')
  grad.addColorStop(0.66, 'rgba(240, 124, 24, 0.1)')
  grad.addColorStop(1, 'rgba(220, 96, 16, 0)')
  g.fillStyle = grad
  g.fillRect(0, 0, w, h)

  // Soft angular falloff mask widening away from the baffle without ctx.filter.
  const img = g.getImageData(0, 0, w, h)
  const d = img.data
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1)
    const halfWidth = 0.08 + 0.42 * v
    for (let x = 0; x < w; x++) {
      const u = Math.abs(x / (w - 1) - 0.5)
      const edge = 1 - THREE.MathUtils.smoothstep(u, halfWidth * 0.45, halfWidth)
      const tip = THREE.MathUtils.smoothstep(v, 0, 0.08)
      const i = (y * w + x) * 4 + 3
      d[i] = Math.round(d[i] * edge * tip)
    }
  }
  g.putImageData(img, 0, 0)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeBeamTexture(): THREE.CanvasTexture {
  const w = 64
  const h = 64
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!

  // Transverse soft glowing beam spine.
  const across = g.createLinearGradient(0, 0, w, 0)
  across.addColorStop(0, 'rgba(255, 165, 49, 0)')
  across.addColorStop(0.32, 'rgba(255, 180, 74, 0.32)')
  across.addColorStop(0.5, 'rgba(255, 244, 216, 0.95)')
  across.addColorStop(0.68, 'rgba(255, 180, 74, 0.32)')
  across.addColorStop(1, 'rgba(255, 165, 49, 0)')
  g.fillStyle = across
  g.fillRect(0, 0, w, h)

  // Slight fade at speaker & orb junctions so ends sit seamlessly.
  g.globalCompositeOperation = 'destination-in'
  const along = g.createLinearGradient(0, 0, 0, h)
  along.addColorStop(0, 'rgba(255,255,255,0.18)')
  along.addColorStop(0.14, 'rgba(255,255,255,1)')
  along.addColorStop(0.86, 'rgba(255,255,255,1)')
  along.addColorStop(1, 'rgba(255,255,255,0.28)')
  g.fillStyle = along
  g.fillRect(0, 0, w, h)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeRingTexture(): THREE.CanvasTexture {
  const size = 128
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const cx = size / 2

  const drawRing = (r: number, width: number, alpha: number) => {
    g.beginPath()
    g.arc(cx, cx, r, 0, Math.PI * 2)
    g.strokeStyle = `rgba(255, 232, 192, ${alpha})`
    g.lineWidth = width
    g.stroke()
  }

  g.filter = 'blur(2.5px)'
  drawRing(44, 6, 0.42)
  g.filter = 'none'
  drawRing(44, 2.2, 0.92)
  drawRing(56, 1.2, 0.34)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function SoundField({ projection }: { projection: { overhead: number } }) {
  const root = useRef<THREE.Group>(null)
  const cabinets = useRef<THREE.InstancedMesh>(null)
  const drivers = useRef<THREE.InstancedMesh>(null)
  const collars = useRef<THREE.InstancedMesh>(null)
  const halos = useRef<THREE.InstancedMesh>(null)
  const fans = useRef<THREE.InstancedMesh>(null)
  const beams = useRef<THREE.InstancedMesh>(null)
  const trail = useRef<THREE.InstancedMesh>(null)

  const orbGroup = useRef<THREE.Group>(null)
  const orbCore = useRef<THREE.Mesh>(null)
  const orbCorona = useRef<THREE.Mesh>(null)
  const orbRing = useRef<THREE.Mesh>(null)
  const plumb = useRef<THREE.Mesh>(null)
  const floorReticle = useRef<THREE.Mesh>(null)

  const assets = useMemo(() => {
    const fanGeo = new THREE.PlaneGeometry(4.0, 5.2)
    fanGeo.rotateX(-Math.PI / 2)
    fanGeo.translate(0, 0, 2.6)

    const beamGeo = new THREE.PlaneGeometry(1, 1)
    beamGeo.rotateX(-Math.PI / 2)
    beamGeo.translate(0, 0, 0.5)

    const railGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-ROOM_HALF_W, CUTAWAY_Y - 0.08, SCREEN_Z),
      new THREE.Vector3(ROOM_HALF_W, CUTAWAY_Y - 0.08, SCREEN_Z),
      new THREE.Vector3(ROOM_HALF_W, CUTAWAY_Y - 0.08, REAR_Z),
      new THREE.Vector3(-ROOM_HALF_W, CUTAWAY_Y - 0.08, REAR_Z),
    ])

    const cabinetMat = new THREE.MeshStandardMaterial({
      color: '#3a3029',
      emissive: '#1e1611',
      emissiveIntensity: 0.45,
      roughness: 0.48,
      metalness: 0.58,
    })
    const driverMat = new THREE.MeshBasicMaterial({ color: '#ffffff' })
    const collarMat = new THREE.MeshBasicMaterial({ color: '#ffffff' })
    const railMat = new THREE.LineBasicMaterial({ color: '#8c643f', transparent: true, opacity: 0.42 })

    const glowTex = makeGlowTexture()
    const fanTex = makeFanTexture()
    const beamTex = makeBeamTexture()
    const ringTex = makeRingTexture()

    const haloMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const fanMat = new THREE.MeshBasicMaterial({
      map: fanTex,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const trailMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const coreMat = new THREE.MeshBasicMaterial({ color: ORB_CORE, transparent: true, opacity: 1 })
    const coronaMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const ringMat = new THREE.MeshBasicMaterial({
      map: ringTex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const plumbMat = new THREE.MeshBasicMaterial({
      color: LAMP,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
    const floorMat = new THREE.MeshBasicMaterial({
      map: ringTex,
      color: LAMP,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    return {
      cabinetGeo: makeCabinetGeometry(),
      driverGeo: makeGlowStripGeometry(),
      collarGeo: makeCollarGeometry(),
      haloGeo: new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2),
      fanGeo,
      beamGeo,
      trailGeo: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      railGeo,
      coreGeo: new THREE.SphereGeometry(0.62, 24, 24),
      coronaGeo: new THREE.PlaneGeometry(4.2, 4.2),
      ringGeo: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      plumbGeo: new THREE.CylinderGeometry(0.032, 0.032, 1, 8),
      cabinetMat,
      driverMat,
      collarMat,
      railMat,
      glowTex,
      fanTex,
      beamTex,
      ringTex,
      haloMat,
      fanMat,
      beamMat,
      trailMat,
      coreMat,
      coronaMat,
      ringMat,
      plumbMat,
      floorMat,
    }
  }, [])

  useEffect(() => () => {
    Object.values(assets).forEach((asset) => asset.dispose())
  }, [assets])

  // Seed instanceColor buffers once before the first draw so shaders compile
  // with USE_INSTANCING_COLOR enabled and avoid a frame-1 flash.
  useLayoutEffect(() => {
    const c = new THREE.Color(0)
    const id = new THREE.Matrix4()
    const meshes = [drivers.current, collars.current, halos.current, fans.current, beams.current]
    for (const m of meshes) {
      if (!m) continue
      for (let i = 0; i < MAX_SPEAKERS; i++) {
        m.setMatrixAt(i, id)
        m.setColorAt(i, c)
      }
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
    if (trail.current) {
      const zero = new THREE.Matrix4().makeScale(0, 0, 0)
      for (let i = 0; i < TRAIL_COUNT; i++) {
        trail.current.setMatrixAt(i, zero)
        trail.current.setColorAt(i, c)
      }
      trail.current.instanceMatrix.needsUpdate = true
      if (trail.current.instanceColor) trail.current.instanceColor.needsUpdate = true
    }
  }, [])

  // Pre-allocated scratch state to keep useFrame allocation-free.
  const scratch = useMemo(() => ({
    dummy: new THREE.Object3D(),
    start: new THREE.Vector3(),
    end: new THREE.Vector3(),
    color: new THREE.Color(),
    speakers: [] as Speaker[],
    poses: [] as SpeakerPose[],
    lastCount: -1,
    lastKey: '',
    trailPts: [] as [number, number][],
    lastOrbX: Number.NaN,
    lastOrbY: Number.NaN,
    cabOpaque: true,
  }), [])

  useFrame(({ camera }) => {
    const group = root.current
    if (!group) return
    const o = THREE.MathUtils.clamp(projection.overhead, 0, 1)
    const visible = o > 0.01
    group.visible = visible
    if (!visible) return

    const fade = THREE.MathUtils.smoothstep(o, 0.02, 0.96)
    const { soundMode, speakerCount, orb, level } = stage

    // Update static cabinet placement when speakerCount changes.
    if (scratch.lastCount !== speakerCount) {
      scratch.speakers = makeSpeakers(speakerCount)
      scratch.poses = scratch.speakers.map(speakerPose)
      scratch.lastCount = speakerCount

      const count = scratch.speakers.length
      cabinets.current!.count = count
      drivers.current!.count = count
      collars.current!.count = count
      halos.current!.count = count
      fans.current!.count = count
      beams.current!.count = count

      const d = scratch.dummy
      d.rotation.order = 'YXZ'
      scratch.poses.forEach((p, i) => {
        d.position.set(p.x, CUTAWAY_Y, p.z)
        d.rotation.set(PITCH_DOWN, p.yaw, 0)
        d.scale.setScalar(1)
        d.updateMatrix()
        cabinets.current!.setMatrixAt(i, d.matrix)
        drivers.current!.setMatrixAt(i, d.matrix)
        collars.current!.setMatrixAt(i, d.matrix)
      })
      cabinets.current!.instanceMatrix.needsUpdate = true
      drivers.current!.instanceMatrix.needsUpdate = true
      collars.current!.instanceMatrix.needsUpdate = true
      cabinets.current!.computeBoundingSphere()
      drivers.current!.computeBoundingSphere()
      collars.current!.computeBoundingSphere()
      scratch.lastKey = ''
    }

    // Track a lightweight wake trail strictly from actual orb movement.
    const [ox, oz] = orbWorld(orb.x, orb.y)
    if (Number.isNaN(scratch.lastOrbX) || Math.hypot(orb.x - scratch.lastOrbX, orb.y - scratch.lastOrbY) > 0.008) {
      scratch.lastOrbX = orb.x
      scratch.lastOrbY = orb.y
      scratch.trailPts.push([ox, oz])
      if (scratch.trailPts.length > TRAIL_COUNT) scratch.trailPts.shift()
    }

    // Billboard the orb corona so it stays spherical from overhead and oblique angles.
    orbCorona.current!.quaternion.copy(camera.quaternion)

    // Skip per-instance matrix/color uploads when inputs are unchanged.
    const key = `${fade.toFixed(3)}|${soundMode}|${speakerCount}|${orb.x.toFixed(4)}|${orb.y.toFixed(4)}|${level.toFixed(3)}`
    if (scratch.lastKey === key) return
    scratch.lastKey = key

    // Toggle transparency on solid materials only at transition edges.
    const needTransparent = fade < 0.995
    if (scratch.cabOpaque === needTransparent) {
      scratch.cabOpaque = !needTransparent
      for (const m of [assets.cabinetMat, assets.driverMat, assets.collarMat]) {
        m.transparent = needTransparent
        m.needsUpdate = true
      }
    }
    assets.cabinetMat.opacity = fade
    assets.driverMat.opacity = fade
    assets.collarMat.opacity = fade
    assets.railMat.opacity = 0.42 * fade
    assets.coreMat.opacity = fade
    assets.coronaMat.opacity = (0.72 + 0.24 * level) * fade
    assets.ringMat.opacity = (soundMode === 'objects' ? 0.88 : 0.62) * fade
    assets.plumbMat.opacity = 0.28 * fade
    assets.floorMat.opacity = 0.44 * fade

    const pulse = 0.48 + 0.52 * level
    const g = gains(scratch.speakers, orb, soundMode)
    const d = scratch.dummy
    const c = scratch.color
    const count = scratch.speakers.length

    for (let i = 0; i < count; i++) {
      const p = scratch.poses[i]
      const gain = g[i]
      const active = gain > 0.005
      const energy = gain * pulse

      // Driver cone & top indicator strip.
      c.copy(IDLE_FACE).lerp(LAMP, Math.min(1, energy * 1.15))
      if (gain > 0.45) c.lerp(LAMP_HOT, (gain - 0.45) * 0.72 * pulse)
      drivers.current!.setColorAt(i, c)

      // Outer luminous bezel collar.
      c.copy(IDLE_RING).lerp(LAMP_HOT, Math.min(1, energy * 1.1))
      collars.current!.setColorAt(i, c)

      // Overhead radial speaker halo (additive).
      d.rotation.order = 'YXZ'
      if (active) {
        const hs = 0.65 + 1.05 * gain + 0.35 * energy
        d.position.set(p.x, CUTAWAY_Y + 0.34, p.z)
        d.rotation.set(0, 0, 0)
        d.scale.set(hs, 1, hs)
        d.updateMatrix()
        halos.current!.setMatrixAt(i, d.matrix)
        halos.current!.setColorAt(i, c.copy(LAMP).lerp(LAMP_HOT, gain * 0.55).multiplyScalar((0.26 + 0.64 * energy) * fade))
      } else {
        d.position.set(p.x, CUTAWAY_Y + 0.34, p.z)
        d.rotation.set(0, 0, 0)
        d.scale.setScalar(0)
        d.updateMatrix()
        halos.current!.setMatrixAt(i, d.matrix)
        halos.current!.setColorAt(i, c.setRGB(0, 0, 0))
      }

      // Directional acoustic throw fan anchored right at the baffle front.
      if (active) {
        const fs = 0.65 + 0.78 * gain + 0.25 * energy
        d.position.set(p.x + Math.sin(p.yaw) * 0.26, CUTAWAY_Y - 0.04, p.z + Math.cos(p.yaw) * 0.26)
        d.rotation.set(0.06, p.yaw, 0)
        d.scale.set(0.72 + 0.5 * gain, 1, fs)
        d.updateMatrix()
        fans.current!.setMatrixAt(i, d.matrix)
        fans.current!.setColorAt(i, c.copy(LAMP).multiplyScalar((0.18 + 0.52 * energy) * fade))
      } else {
        d.scale.setScalar(0)
        d.updateMatrix()
        fans.current!.setMatrixAt(i, d.matrix)
        fans.current!.setColorAt(i, c.setRGB(0, 0, 0))
      }

      // Tapered luminous link beam connecting active speaker to audio source.
      if (active) {
        scratch.start.set(p.x, CUTAWAY_Y + 0.08, p.z)
        scratch.end.set(ox, CUTAWAY_Y + 0.36, oz)
        const dist = scratch.start.distanceTo(scratch.end)
        const bw = (soundMode === 'channels' ? 0.52 : 0.42) * (0.45 + 0.65 * gain) * (0.7 + 0.3 * pulse)
        d.position.copy(scratch.start)
        d.lookAt(scratch.end)
        d.scale.set(bw, 1, Math.max(0.01, dist))
        d.updateMatrix()
        beams.current!.setMatrixAt(i, d.matrix)
        beams.current!.setColorAt(i, c.copy(LAMP).lerp(LAMP_HOT, gain * 0.45).multiplyScalar((0.28 + 0.72 * energy) * fade))
      } else {
        d.scale.setScalar(0)
        d.updateMatrix()
        beams.current!.setMatrixAt(i, d.matrix)
        beams.current!.setColorAt(i, c.setRGB(0, 0, 0))
      }
    }

    drivers.current!.instanceColor!.needsUpdate = true
    collars.current!.instanceColor!.needsUpdate = true
    halos.current!.instanceMatrix.needsUpdate = true
    halos.current!.instanceColor!.needsUpdate = true
    fans.current!.instanceMatrix.needsUpdate = true
    fans.current!.instanceColor!.needsUpdate = true
    beams.current!.instanceMatrix.needsUpdate = true
    beams.current!.instanceColor!.needsUpdate = true

    // Update motion wake trail.
    const trailLen = scratch.trailPts.length
    for (let i = 0; i < TRAIL_COUNT; i++) {
      if (i < trailLen - 1) {
        const [tx, tz] = scratch.trailPts[i]
        const age = (i + 1) / trailLen
        const ts = 0.55 + 1.1 * age
        d.position.set(tx, ORB_Y - 0.12, tz)
        d.rotation.set(0, 0, 0)
        d.scale.set(ts, 1, ts)
        d.updateMatrix()
        trail.current!.setMatrixAt(i, d.matrix)
        trail.current!.setColorAt(i, c.copy(ORB_CORE).multiplyScalar(age * age * 0.55 * fade))
      } else {
        d.scale.setScalar(0)
        d.updateMatrix()
        trail.current!.setMatrixAt(i, d.matrix)
        trail.current!.setColorAt(i, c.setRGB(0, 0, 0))
      }
    }
    trail.current!.instanceMatrix.needsUpdate = true
    trail.current!.instanceColor!.needsUpdate = true

    // Update glowing audio source assembly.
    orbGroup.current!.position.set(ox, ORB_Y, oz)
    const coreScale = 0.85 + 0.3 * level
    orbCore.current!.scale.setScalar(coreScale)
    orbCorona.current!.scale.setScalar(soundMode === 'objects' ? 0.9 + 0.45 * level : 1.15 + 0.5 * level)

    const ringScale = soundMode === 'objects' ? 3.2 + 0.9 * level : 5.0 + 1.2 * level
    orbRing.current!.position.set(ox, CUTAWAY_Y + 0.16, oz)
    orbRing.current!.scale.set(ringScale, 1, ringScale)

    const floorY = seatFloorY(oz)
    const drop = Math.max(0.1, ORB_Y - floorY)
    plumb.current!.position.set(ox, floorY + drop / 2, oz)
    plumb.current!.scale.set(1, drop, 1)

    floorReticle.current!.position.set(ox, floorY, oz)
    floorReticle.current!.scale.set(ringScale * 0.55, 1, ringScale * 0.55)
  }, 0)

  return (
    <group ref={root} name="sound-field" visible={false}>
      {/* Subtle bronze perimeter rail outlining the acoustic cutaway plane */}
      <lineLoop geometry={assets.railGeo} material={assets.railMat} />

      {/* Detailed instanced speaker fixtures */}
      <instancedMesh ref={cabinets} args={[assets.cabinetGeo, assets.cabinetMat, MAX_SPEAKERS]} />
      <instancedMesh ref={drivers} args={[assets.driverGeo, assets.driverMat, MAX_SPEAKERS]} />
      <instancedMesh ref={collars} args={[assets.collarGeo, assets.collarMat, MAX_SPEAKERS]} />

      {/* Luminous speaker halos, acoustic throw fans, and energy link beams */}
      <instancedMesh ref={fans} args={[assets.fanGeo, assets.fanMat, MAX_SPEAKERS]} frustumCulled={false} renderOrder={1} />
      <instancedMesh ref={beams} args={[assets.beamGeo, assets.beamMat, MAX_SPEAKERS]} frustumCulled={false} renderOrder={2} />
      <instancedMesh ref={halos} args={[assets.haloGeo, assets.haloMat, MAX_SPEAKERS]} frustumCulled={false} renderOrder={3} />

      {/* Orb wake trail */}
      <instancedMesh ref={trail} args={[assets.trailGeo, assets.trailMat, TRAIL_COUNT]} frustumCulled={false} renderOrder={2} />

      {/* Vertical plumb stem + floor projection reticle */}
      <mesh ref={plumb} geometry={assets.plumbGeo} material={assets.plumbMat} renderOrder={1} />
      <mesh ref={floorReticle} geometry={assets.ringGeo} material={assets.floorMat} renderOrder={1} />
      <mesh ref={orbRing} geometry={assets.ringGeo} material={assets.ringMat} renderOrder={3} />

      {/* Glowing travelling audio source */}
      <group ref={orbGroup}>
        <mesh ref={orbCore} geometry={assets.coreGeo} material={assets.coreMat} renderOrder={4} />
        <mesh ref={orbCorona} geometry={assets.coronaGeo} material={assets.coronaMat} renderOrder={5} />
      </group>
    </group>
  )
}
