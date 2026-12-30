import { seatLens } from './framing'
import { ease } from '../lib/desktop'
import { bendScreen, SEGMENTS } from './screenCurve'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { MASTER_RATIO } from '../lib/geometry'
import { seatEye, seatFov } from './rows'
import { CEILING_Y, LENS_Y, PRIYA_HEIGHT, SCREEN_W, cameraSeat, screenCentre, stage, subscribeStage } from './state'
import { Architecture } from './Architecture'
import { Seating } from './Seating'
import { LENS_Z, Projection, type ProjectionState } from './Projection'

const SCREEN_WHITE = new THREE.Color("#F3EEE4")
const ROOM_W = 23
const ROOM_D = 23
const smooth = (x: number) => x * x * (3 - 2 * x)

// Sample the decoded still once, including custom master photos. Preserve
// the hue of reflected light without letting the darkest exposures black it out.
function bounceColour(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 8
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0, 8, 8)
  const data = ctx.getImageData(0, 0, 8, 8).data
  const sum = new THREE.Color(0)
  const pixel = new THREE.Color()
  for (let i = 0; i < data.length; i += 4) {
    sum.add(pixel.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, THREE.SRGBColorSpace))
  }
  return sum.multiplyScalar(1 / Math.max(1, sum.r, sum.g, sum.b)).lerp(SCREEN_WHITE, 0.1)
}

function radialTexture(edge: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  grad.addColorStop(0, 'white')
  grad.addColorStop(1, edge)
  g.fillStyle = grad
  g.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}

function Theater({ src }: { src: string }) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  const setDpr = useThree((state) => state.setDpr)
  useEffect(() => subscribeStage(invalidate), [invalidate])
  useEffect(() => {
    // Limit supersampling to ~3 MP without downsampling below CSS resolution.
    const limit = size.width < 800 ? 1.25 : 1.5
    setDpr(Math.max(1, Math.min(window.devicePixelRatio, limit, Math.sqrt(3_000_000 / (size.width * size.height)))))
  }, [size.width, size.height, setDpr])
  const picture = useLoader(THREE.TextureLoader, src)
  picture.colorSpace = THREE.SRGBColorSpace
  const live = useRef({ first: true, replay: stage.replay, started: 0, opening: stage.opening, overview: 0, position: new THREE.Vector3() })
  const surface = useRef<THREE.Mesh>(null)
  const marker = useRef<THREE.Mesh>(null)
  const dot = useMemo(() => radialTexture('transparent'), [])
  const projection = useMemo<ProjectionState>(() => ({
    curve: 1, height: PRIYA_HEIGHT, widthLit: SCREEN_W, heightLit: PRIYA_HEIGHT,
    light: 0.9, dual: 0, colour: bounceColour(picture.image as HTMLImageElement), room: 1, overhead: 0,
  }), [picture])
  useEffect(() => {
    invalidate()
  }, [picture, invalidate])
  useEffect(() => () => dot.dispose(), [dot])

  const dustCount = size.width < 700 ? 220 : 520
  const dust = useMemo(() => {
    const pos = new Float32Array(dustCount * 3)
    for (let i = 0; i < dustCount; i++) {
      pos.set([(Math.random() - 0.5) * 22, 1 + Math.random() * (CEILING_Y - 1), 1 + Math.random() * (ROOM_D - 2)], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(dustCount * 3), 3))
    return g
  }, [dustCount])


  useFrame((state, delta) => {
    const L = live.current
    if (L.first) bendScreen(surface.current!, 1)
    const now = state.clock.elapsedTime
    if (L.first || L.replay !== stage.replay) {
      L.started = stage.desktop && window.scrollY < 5 ? now : -10
      L.replay = stage.replay
    }
    const reduced = stage.reduced
    const snap = reduced || L.first || L.opening !== stage.opening
    L.opening = stage.opening
    const dt = delta > 0.18 ? 1 / 60 : Math.min(delta, 0.05)
    let moving = false
    const damp = (from: number, to: number, speed: number) => {
      if (snap || Math.abs(to - from) < 0.0001) return to
      moving = true
      return THREE.MathUtils.damp(from, to, speed, dt)
    }
    const [x, y, z] = cameraSeat(stage)
    const aspect = size.width / size.height
    const travel = stage.desktop ? stage.travel : 0
    const approach = 1 - Math.abs(travel - 1)
    const glide = ease(approach / .69)
    const age = now - L.started
    const ignition = stage.desktop ? Math.max(ease(age / 1.8), ease(travel / .55)) : 1
    const aperture = Math.max(0.006, ease((ignition - 0.06) / 0.94))
    if (ignition < 1) moving = true
    projection.light = 0.9 * (0.04 + 0.96 * ease(ignition * 2.5))
    projection.heightLit = PRIYA_HEIGHT * aperture
    surface.current!.scale.y = aperture
    picture.repeat.y = MASTER_RATIO * projection.heightLit / SCREEN_W
    picture.offset.y = (1 - picture.repeat.y) / 2
    const material = surface.current!.material as THREE.MeshBasicMaterial
    material.color.setScalar(0.905 * ease(ignition * 1.6))
    L.position.set(damp(L.position.x, x, 8), damp(L.position.y, y, 8), damp(L.position.z, z, 8))
    camera.position.copy(L.position)
    const mix = THREE.MathUtils.lerp
    if (stage.desktop) {
      camera.position.set(
        mix(L.position.x, 0, glide) - 2.6 * (1 - ignition),
        mix(L.position.y, screenCentre, glide) + 3 * (1 - ignition) + 1.3 * Math.sin(Math.PI * glide),
        mix(L.position.z, 12, glide),
      )
    }
    if (stage.opening) camera.lookAt(0, screenCentre, 0)
    // Sweep above the seats and turn to face the audience from the screen.
    L.overview = damp(L.overview, stage.overview && !stage.opening ? 1 - glide : 0, 6)
    const turn = smooth(L.overview)
    const seating = stage.opening ? 0 : 1 - turn
    const lens = !stage.opening ? seatLens(camera, aspect) : null
    const intro = stage.desktop && stage.opening
    const baseFov = seatFov(aspect * (intro ? .68 : 1))
    // Match the HTML crop before dissolving. Keep the projection centred
    // on the image, including on short and ultrawide desktop windows.
    const align = ease(approach / .64)
    const frameFov = 360 / Math.PI * Math.atan(SCREEN_W / (2 * 11.7 * aspect * stage.frameWidth))
    camera.fov = mix(mix(baseFov, lens?.fov ?? baseFov, seating), frameFov, align)
    const shiftX = intro ? -.165 : 0
    const shiftY = (lens?.shiftY ?? 0) * seating + .09 * turn
    camera.setViewOffset(size.width, size.height,
      mix(shiftX, .5 - stage.frameCentre, align) * size.width,
      mix(shiftY, .5 - stage.frameY, align) * size.height, size.width, size.height)
    if (L.overview > 0) {
      camera.position.set(mix(camera.position.x, 0, turn),
        mix(camera.position.y, 10, turn) + 3 * Math.sin(Math.PI * turn), mix(camera.position.z, 0.25, turn))
      camera.rotation.reorder('YXZ')
      camera.rotation.set(mix(camera.rotation.x, -0.47, turn), mix(camera.rotation.y, -Math.PI, turn), 0, 'YXZ')
    }
    marker.current!.visible = L.overview > 0.9
    if (marker.current!.visible) {
      const [x, y, z] = seatEye(stage.row, stage.seat)
      marker.current!.position.set(x, y + 0.26, z)
    }
    // Dust: drifts upward; brighter near the beam axis.
    const pts = dust.attributes.position as THREE.BufferAttribute
    const col = dust.attributes.color as THREE.BufferAttribute
    const time = state.clock.elapsedTime
    for (let n = 0; n < dustCount; n++) {
      let y = pts.getY(n)
      if (!reduced) {
        y += dt * 0.18
        if (y > CEILING_Y) y = 1
        pts.setY(n, y)
        pts.setX(n, pts.getX(n) + Math.sin(time * 0.3 + n) * dt * 0.05)
      }
      // The dust shares the same expanding rectangular footprint as the lens.
      const t = 1 - pts.getZ(n) / LENS_Z
      const x = Math.abs(pts.getX(n)) - 0.95 * projection.dual * (1 - t)
      const dy = y - THREE.MathUtils.lerp(LENS_Y, screenCentre, t)
      const radius = Math.max(Math.abs(x) / projection.widthLit, Math.abs(dy) / projection.heightLit) * 2 / t
      const lit = (1 - THREE.MathUtils.smoothstep(radius, 0.25, 1)) * projection.light
      const tint = projection.colour
      col.setXYZ(n, tint.r * lit, tint.g * lit, tint.b * lit)
    }
    pts.needsUpdate = true
    col.needsUpdate = true

    // Animate the dust while the shot moves. Sleep when the last value settles.
    L.first = false
    if (moving) invalidate()
  }, -1)

  return (
    <>
      <color attach="background" args={['#000000']} />
      <fog attach="fog" args={['#000000', 60, 170]} />
      <Projection state={projection} />
      <group>
        <Architecture />
        <mesh position={[0, CEILING_Y / 2, ROOM_D + 0.1]} rotation-y={Math.PI}>
          <planeGeometry args={[ROOM_W, CEILING_Y]} />
          <meshStandardMaterial color="#19151c" />
        </mesh>
      </group>
      <Seating />

      <mesh ref={marker} rotation-x={Math.PI} visible={false}>
        <coneGeometry args={[0.24, 0.44, 12]} />
        <meshBasicMaterial color="#ffcb56" />
      </mesh>

      {/* Room */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, ROOM_D / 2]}>
        <planeGeometry args={[ROOM_W, ROOM_D + 2]} />
        <meshLambertMaterial color="#120e0b" />
      </mesh>
      <mesh position={[0, CEILING_Y / 2, -0.8]}>
        <planeGeometry args={[ROOM_W, CEILING_Y]} />
        <meshLambertMaterial color="#0b0807" />
      </mesh>

      <mesh position={[0, screenCentre, 0.02]} ref={surface}>
        <planeGeometry args={[SCREEN_W, PRIYA_HEIGHT, SEGMENTS]} />
        <meshBasicMaterial map={picture} color="#f4f4f4" />
      </mesh>
      <points geometry={dust}>
        <pointsMaterial map={dot} vertexColors size={0.095} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
      </points>
    </>
  )
}

export default function Stage({ src }: { src: string }) {
  return (
    <div className="stage" aria-hidden="true">
      <Canvas flat frameloop="demand" camera={{ fov: 60, near: 0.1, far: 200, position: [0, 10.5, 37] }} dpr={1} gl={{ antialias: true }}>
        <Suspense fallback={null}>
          <Theater src={src} />
        </Suspense>
      </Canvas>
    </div>
  )
}

