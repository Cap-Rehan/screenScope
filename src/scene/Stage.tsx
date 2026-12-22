import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { fitFrame, MASTER_RATIO } from '../lib/geometry'
import { seatFov } from './rows'
import { SoundField } from './SoundField'
import { FOV, SCREEN_W, boothView, screenCentreY, screenHeight, shotFor, stage, subscribeStage, type Shot } from './state'
import { Architecture } from './Architecture'
import { Seating } from './Seating'
import { LENS_Y, LENS_Z, Projection, type ProjectionState } from './Projection'
import { useShots } from './useShots'

const SCREEN_WHITE = new THREE.Color('#F3EEE4')
const ROOM_W = 26
const ROOM_D = 38
const HOUSE = new THREE.Color('#ffd2a4')

const GUIDE_RATIOS = [1.9, 2.39]
const KINGFISHER_RATIO = 1600 / 1148
const smooth = (x: number) => x * x * (3 - 2 * x)

function lerpShot(a: Shot, b: Shot, k: number): Shot {
  const l = (x: number, y: number) => x + (y - x) * k
  return {
    pos: [l(a.pos[0], b.pos[0]), l(a.pos[1], b.pos[1]), l(a.pos[2], b.pos[2])],
    look: [l(a.look[0], b.look[0]), l(a.look[1], b.look[1]), l(a.look[2], b.look[2])],
    light: l(a.light, b.light),
    image: l(a.image, b.image),
    seats: l(a.seats, b.seats),
    speakers: l(a.speakers, b.speakers),
    seated: l(a.seated ?? 0, b.seated ?? 0),
    chart: l(a.chart ?? 0, b.chart ?? 0),
  }
}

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

// Fade all the parts of a static assembly together without traversing the
// geometry on every frame. Keep solid parts opaque outside transitions.
function fade(group: THREE.Group, amount: number) {
  const materials = group.userData.materials ??= new Map<THREE.Material, { opacity: number; transparent: boolean }>()
  if (!materials.size) {
    group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const m = child.material
        materials.set(m, { opacity: m.opacity, transparent: m.transparent })
      }
    })
  }
  group.visible = amount > 0.015
  if (!group.visible || group.userData.amount === amount) return
  group.userData.amount = amount
  for (const [material, base] of materials) {
    material.opacity = base.opacity * amount
    const transparent = base.transparent || amount < 0.995
    if (material.transparent !== transparent) {
      material.transparent = transparent
      material.needsUpdate = true // Three compiles opaque shaders with alpha fixed to one.
    }
  }
}

function Theater({ src }: { src: string }) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  const setDpr = useThree((state) => state.setDpr)
  const timeline = useShots()
  useEffect(() => subscribeStage(invalidate), [invalidate])
  useEffect(() => {
    // Limit supersampling to ~3 MP without downsampling below CSS resolution.
    const limit = size.width < 800 ? 1.25 : 1.5
    setDpr(Math.max(1, Math.min(window.devicePixelRatio, limit, Math.sqrt(3_000_000 / (size.width * size.height)))))
  }, [size.width, size.height, setDpr])
  const picture = useLoader(THREE.TextureLoader, src)
  picture.colorSpace = THREE.SRGBColorSpace
  // Up close (the pixels dive) show the photo's real pixels as hard squares, not a blur.
  picture.magFilter = THREE.NearestFilter

  // Damped values the scene actually renders.
  const live = useRef({
    first: true, seated: 0, booth: 0, position: new THREE.Vector3(), chart: 0, guides: 0, personScale: 1,
    ratio: stage.screenRatio, frame: stage.frameRatio, beams: stage.beams,
    shot: { light: 1, image: 0, seats: 1, speakers: 0 },
    look: new THREE.Vector3(0, 8.5, 0),
  })

  const refs = {
    surface: useRef<THREE.Mesh>(null),
    image: useRef<THREE.Mesh>(null),
    blank: useRef<THREE.Mesh>(null),
    chart: useRef<THREE.Mesh>(null),
    architecture: useRef<THREE.Group>(null),
    seats: useRef<THREE.Group>(null),
    person: useRef<THREE.Mesh>(null),
    guides: [useRef<THREE.LineLoop>(null), useRef<THREE.LineLoop>(null)],
  }

  // Mirror a half silhouette, feet at y=0 and crown at 1.8 m.
  const person = useMemo(() => {
    const half = [[0, 1.8], [.08, 1.77], [.1, 1.66], [.06, 1.55], [.21, 1.47], [.26, .85],
      [.21, .83], [.15, 1.21], [.17, .87], [.14, .07], [.2, 0], [.05, 0], [0, .76]]
    const outline = half.concat(half.slice(1, -1).reverse().map(([x, y]) => [-x, y]))
    return new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))
  }, [])
  const dot = useMemo(() => radialTexture('transparent'), [])
  const screenFalloff = useMemo(() => radialTexture('#e7dfd4'), [])
  const reflected = useMemo(() => bounceColour(picture.image as HTMLImageElement), [picture])
  const birdColour = useMemo(() => new THREE.Color(), [])
  const projection = useMemo<ProjectionState>(() => ({
    height: 0, widthLit: 0, heightLit: 0, dual: 0, light: 0,
    colour: new THREE.Color(), room: 0, overhead: 0,
  }), [])
  useEffect(() => () => {
    dot.dispose()
    screenFalloff.dispose()
  }, [dot, screenFalloff])

  // Reuse the lazy HTML comparison image. A later chapter must never suspend
  // the entire auditorium while its texture downloads.
  const chartTex = useMemo(() => new THREE.Texture(), [])
  useEffect(() => {
    const img = document.querySelector<HTMLImageElement>('[data-colour-texture]')
    if (!img) return
    const ready = () => {
      birdColour.copy(bounceColour(img))
      chartTex.image = img
      chartTex.colorSpace = THREE.SRGBColorSpace
      chartTex.needsUpdate = true
      invalidate()
    }
    if (img.naturalWidth) ready()
    else img.addEventListener('load', ready)
    return () => {
      img.removeEventListener('load', ready)
      chartTex.dispose()
    }
  }, [chartTex, birdColour, invalidate])
  const unitRect = useMemo(
    () => new THREE.BufferGeometry().setFromPoints([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, y]) => new THREE.Vector3(x, y, 0))),
    [],
  )
  const imageMat = useMemo(() => new THREE.MeshBasicMaterial({ map: picture, transparent: true }), [picture])

  const dustCount = size.width < 700 ? 220 : 520
  const dust = useMemo(() => {
    const pos = new Float32Array(dustCount * 3)
    for (let i = 0; i < dustCount; i++) {
      pos.set([(Math.random() - 0.5) * 22, 1 + Math.random() * 15, 1 + Math.random() * (ROOM_D - 2)], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(dustCount * 3), 3))
    return g
  }, [dustCount])


  useFrame((state, delta) => {
    const { t: progress, chapters, stacked, closing } = timeline.current
    if (!chapters.length) return
    const L = live.current
    const reduced = stage.reduced
    const aspect = size.width / size.height
    const dt = Math.min(delta, 0.1) // The first delta after idle includes time spent asleep.
    let moving = false
    const damp = (from: number, to: number, speed: number) => {
      if (reduced || L.first || speed === Infinity || Math.abs(to - from) < 0.0001) return to
      moving = true
      return THREE.MathUtils.damp(from, to, speed, dt)
    }

    const k = 5
    L.ratio = damp(L.ratio, stage.screenRatio, k)
    L.frame = damp(L.frame, stage.frameRatio, k)
    L.beams = damp(L.beams, stage.beams, k)

    const t = reduced ? Math.round(progress) : progress
    const i = Math.floor(t)
    const active = chapters[Math.round(t)].name
    const shot = (index: number) => shotFor(chapters[index].name, stage, { aspect, stacked, slot: chapters[index].slot, closing: reduced ? Math.round(closing) : smooth(closing) })
    const target = t === i ? shot(i) : lerpShot(shot(i), shot(i + 1), smooth(t - i))
    // GSAP already eases the opening. A second spring would keep the
    // camera drifting after the lamp and shutters have settled.
    const ck = active === 'hook' && t === 0 ? Infinity : 3.2
    // Widen the lens once on entering the seating demo. Keep it fixed
    // across rows and shift the horizon above the control strip.
    const seated = damp(L.seated, target.seated ?? 0, 6)
    if (seated || L.seated) {
      L.seated = seated
      camera.fov = THREE.MathUtils.lerp(FOV, seatFov(aspect), seated)
      if (seated) camera.setViewOffset(size.width, size.height, 0, size.height * 0.2 * seated, size.width, size.height)
      else camera.clearViewOffset()
    }
    const travel = target.seated === 1 ? 8 : ck
    L.position.set(damp(L.position.x, target.pos[0], travel), damp(L.position.y, target.pos[1], travel), damp(L.position.z, target.pos[2], travel))
    L.look.set(damp(L.look.x, target.look[0], travel), damp(L.look.y, target.look[1], travel), damp(L.look.z, target.look[2], travel))
    camera.position.copy(L.position)
    camera.lookAt(L.look)
    // Rotate about the vertical axis. Blending the forward and reverse
    // look targets directly would pass through the camera and flip the view.
    const imax = chapters[i].name === 'imax' ? 1 - smooth(t - i)
      : chapters[i + 1]?.name === 'imax' ? smooth(t - i) : 0
    L.booth = damp(L.booth, stage.booth ? imax : 0, 6)
    if (L.booth > 0) {
      const { pos } = boothView({ aspect, stacked, slot: chapters.find(ch => ch.name === 'imax')?.slot })
      const turn = smooth(L.booth)
      const mix = THREE.MathUtils.lerp
      camera.position.set(mix(L.position.x, pos[0], turn), mix(L.position.y, pos[1], turn), mix(L.position.z, pos[2], turn))
      camera.rotation.reorder('YXZ')
      camera.rotation.set(camera.rotation.x * (1 - turn), mix(camera.rotation.y, Math.PI, turn), 0, 'YXZ')
    }
    for (const key of ['light', 'image', 'seats', 'speakers'] as const) L.shot[key] = damp(L.shot[key], target[key], ck)
    L.chart = damp(L.chart, chartTex.image ? target.chart ?? 0 : 0, ck)

    const light = L.shot.light * stage.ignite
    const aperture = active === 'hook' && !reduced ? Math.max(0.001, stage.aperture) : 1
    const H = screenHeight(L.ratio)
    const cy = screenCentreY(L.ratio)

    // Screen surface (dark where nothing is projected) and the lit image inside it.
    refs.surface.current!.scale.set(SCREEN_W, H, 1)
    refs.surface.current!.position.y = cy
    const fit = fitFrame(L.frame, L.ratio)
    const iw = SCREEN_W * fit.w
    const ih = H * fit.h * aperture
    for (const m of [refs.image.current!, refs.blank.current!]) {
      m.scale.set(iw, ih, 1)
      m.position.y = cy
    }
    // A screen taller than the master (e.g. BFI) needs a horizontal crop.
    const rep = Math.min(1, MASTER_RATIO / L.frame)
    const width = Math.min(1, L.frame / MASTER_RATIO)
    picture.repeat.set(width, rep)
    picture.offset.set((1 - width) / 2, (1 - rep) / 2)
    imageMat.color.setScalar(light)
    imageMat.opacity = L.shot.image * (1 - L.chart)
    refs.image.current!.visible = imageMat.opacity > 0.001
    const chart = refs.chart.current!
    chart.visible = L.chart > 0.01
    // Fit the photo inside the screen without stretching it.
    const chartFit = fitFrame(KINGFISHER_RATIO, L.ratio)
    chart.scale.set(SCREEN_W * chartFit.w, H * chartFit.h, 1)
    chart.position.y = cy
    const chartMat = chart.material as THREE.MeshBasicMaterial
    chartMat.opacity = L.chart
    chartMat.color.setScalar(light)
    const blankMat = refs.blank.current!.material as THREE.MeshBasicMaterial
    blankMat.color.copy(SCREEN_WHITE).multiplyScalar(1.05 * light)
    blankMat.opacity = 1 - L.shot.image
    refs.blank.current!.visible = blankMat.opacity > 0.001

    // Frame lines: where 1.90 and 2.39 versions sit inside the 1.43 picture, cut from the centre.
    L.guides = damp(L.guides, stage.guides && active === 'frame' ? 1 : 0, k)
    GUIDE_RATIOS.forEach((r, n) => {
      const g = refs.guides[n].current!
      g.visible = L.guides > 0.01
      g.scale.set(iw, (ih * L.frame) / r, 1)
      g.position.y = cy
      ;(g.material as THREE.LineBasicMaterial).opacity = L.guides
    })

    projection.height = H
    projection.widthLit = THREE.MathUtils.lerp(iw, SCREEN_W * chartFit.w, L.chart)
    projection.heightLit = THREE.MathUtils.lerp(ih, H * chartFit.h, L.chart)
    projection.light = light
    projection.dual = L.beams - 1
    projection.colour.copy(HOUSE).lerp(reflected, L.shot.image).lerp(birdColour, L.chart)
    projection.room = Math.max(L.shot.seats, smooth(L.booth))
    projection.overhead = L.shot.speakers
    // The overhead camera can be 160 m above the room on narrow screens.
    // Move the fog with it so the acoustic plan stays legible.
    const fog = state.scene.fog as THREE.Fog
    fog.near = 60 + 125 * projection.overhead
    fog.far = fog.near + 110

    // The person keeps 1.8 m against the real width of the screen picked in the scale section.
    const metres = active === 'scale' ? stage.screenMetres : SCREEN_W
    L.personScale = damp(L.personScale, SCREEN_W / metres, k)
    refs.person.current!.scale.setScalar(L.personScale)
    refs.person.current!.visible = active === 'scale'

    // Clear the rake before the camera drops into the rows on the way to a flat demo.
    const room = THREE.MathUtils.smoothstep(projection.room, 0.35, 1)
    fade(refs.seats.current!, room)
    // Leave the roof open for the overhead sound plan.
    fade(refs.architecture.current!, room * (1 - L.shot.speakers))

    // Dust: drifts upward; brighter near the beam axis.
    const pts = dust.attributes.position as THREE.BufferAttribute
    const col = dust.attributes.color as THREE.BufferAttribute
    const time = state.clock.elapsedTime
    for (let n = 0; n < dustCount; n++) {
      let y = pts.getY(n)
      if (!reduced) {
        y += dt * 0.18
        if (y > 16) y = 1
        pts.setY(n, y)
        pts.setX(n, pts.getX(n) + Math.sin(time * 0.3 + n) * dt * 0.05)
      }
      // The dust shares the same expanding rectangular footprint as the lens.
      const t = 1 - pts.getZ(n) / LENS_Z
      const x = Math.abs(pts.getX(n)) - 0.95 * projection.dual * (1 - t)
      const dy = y - THREE.MathUtils.lerp(LENS_Y, cy, t)
      const radius = Math.max(Math.abs(x) / projection.widthLit, Math.abs(dy) / projection.heightLit) * 2 / t
      const lit = (1 - THREE.MathUtils.smoothstep(radius, 0.25, 1)) * light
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
      <group ref={refs.architecture}><Architecture /></group>
      <group ref={refs.seats}><Seating /></group>

      {/* Room */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, ROOM_D / 2]}>
        <planeGeometry args={[ROOM_W, ROOM_D + 2]} />
        <meshLambertMaterial color="#120e0b" />
      </mesh>
      <mesh position={[0, 9, -0.8]}>
        <planeGeometry args={[ROOM_W, 18]} />
        <meshLambertMaterial color="#0b0807" />
      </mesh>

      {/* Screen */}
      <mesh ref={refs.surface} position={[0, 10, 0]}>
        <planeGeometry />
        <meshBasicMaterial color="#0c0a0b" />
      </mesh>
      <mesh ref={refs.image} position={[0, 10, 0.02]} material={imageMat}>
        <planeGeometry />
      </mesh>
      <mesh ref={refs.chart} position={[0, 10, 0.045]} visible={false}>
        <planeGeometry />
        <meshBasicMaterial map={chartTex} transparent />
      </mesh>
      <mesh ref={refs.blank} position={[0, 10, 0.03]}>
        <planeGeometry />
        <meshBasicMaterial map={screenFalloff} transparent />
      </mesh>
      {GUIDE_RATIOS.map((r, n) => (
        <lineLoop key={r} ref={refs.guides[n]} geometry={unitRect} position-z={0.06}>
          <lineBasicMaterial color={n === 0 ? '#F3EEE4' : '#FFA531'} transparent />
        </lineLoop>
      ))}
      {/* A person, for scale */}
      <mesh ref={refs.person} position={[6, 0, 0.08]}>
        <shapeGeometry args={[person]} />
        <meshBasicMaterial color="#ffebca" />
      </mesh>

      <SoundField projection={projection} />

      <points geometry={dust}>
        <pointsMaterial map={dot} vertexColors size={0.095} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
      </points>
    </>
  )
}

export default function Stage({ src }: { src: string }) {
  return (
    <div className="stage" aria-hidden="true">
      <Canvas flat frameloop="demand" camera={{ fov: FOV, near: 0.1, far: 200, position: [0, 10.5, 37] }} dpr={1} gl={{ antialias: true }}>
        <Suspense fallback={null}>
          <Theater src={src} />
        </Suspense>
      </Canvas>
    </div>
  )
}

