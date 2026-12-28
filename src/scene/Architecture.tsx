import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { CEILING_Y as HEIGHT } from './state'

const DEPTH = 23
const HALF_WIDTH = 11.5
const SIGN_Z = 3.55
const SIGN_Y = 7.1

// Work in metres on the panel surface. Keep the light spill in the same map
// as the fabric so it follows the wall at grazing angles on smaller displays.
function surface(width: number, height: number, density: number,
  paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width * density
  canvas.height = height * density
  const ctx = canvas.getContext('2d')!
  ctx.scale(density, density)
  paint(ctx)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

function wash(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(w, h)
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  glow.addColorStop(0, colour)
  glow.addColorStop(1, 'transparent')
  ctx.fillStyle = glow
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

function panels(ctx: CanvasRenderingContext2D, height: number, span: number, tier: number) {
  ctx.fillStyle = '#0b0912'
  ctx.fillRect(0, 0, DEPTH, height)
  ctx.lineWidth = 0.017
  for (let y = 0, row = 0; y < height; y += tier, row++) {
    const offset = row % 2 ? span / 2 : 0
    for (let x = offset - span; x < DEPTH + span; x += span) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + span, y)
      ctx.lineTo(x + span / 2, y + tier)
      ctx.closePath()
      ctx.fillStyle = row % 2 ? '#100d17' : '#110c15'
      ctx.fill()
      ctx.strokeStyle = '#322933'
      ctx.stroke()
    }
  }
}

// The diffusers in the visitor photos have bevelled tips and a continuous
// pointed base. The front pair starts at the top of the screen.
function fixture(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(w, h)
  ctx.beginPath()
  ctx.moveTo(-0.5, 0)
  ctx.lineTo(-0.25, 0.105)
  ctx.lineTo(0, 0.61)
  ctx.lineTo(0.25, 0.105)
  ctx.lineTo(0.5, 0)
  ctx.lineTo(0, 1)
  ctx.closePath()
  const light = ctx.createLinearGradient(0, 0, 0, 1)
  light.addColorStop(0, '#e9d6ca')
  light.addColorStop(0.55, '#fff6e4')
  light.addColorStop(1, '#fffdf3')
  ctx.fillStyle = light
  ctx.shadowColor = '#ffd5ad66'
  ctx.shadowBlur = 65
  ctx.fill()
  ctx.shadowBlur = 9
  ctx.fill()
  ctx.restore()
}

function wall() {
  return surface(DEPTH, HEIGHT, 80, ctx => {
    panels(ctx, HEIGHT, 4.8, 5.5)
    wash(ctx, 0, HEIGHT - SIGN_Y, 9, 12, '#27235280')
    wash(ctx, SIGN_Z, HEIGHT - SIGN_Y, 3, 6, '#1314ce99')
    wash(ctx, SIGN_Z, HEIGHT - SIGN_Y, 1.45, 4.5, '#082fffaa')
    fixture(ctx, 1.5, 0, 2.2, 4.7)
    fixture(ctx, 7.2, 1.3, 4.8, 8.35)
    fixture(ctx, 17, 0.25, 2.6, 5.25)
  })
}

function ceiling() {
  return surface(DEPTH, DEPTH, 48, ctx => {
    panels(ctx, DEPTH, 7.66, 5.75)
    for (const x of [4, 11.5, 19]) {
      for (const y of [3, 9, 15, 21]) {
        ctx.fillStyle = '#06060b'
        ctx.fillRect(x - 1, y, 2, 0.25)
        ctx.strokeStyle = '#26222d'
        ctx.strokeRect(x - 1, y, 2, 0.25)
      }
    }
  })
}

function lettering() {
  return surface(8, 2, 128, ctx => {
    ctx.font = '900 1.95px "Arial Black", Arial, sans-serif'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.translate(4, 1.05)
    ctx.scale(7.4 / ctx.measureText('IMAX').width, 1)
    ctx.shadowColor = '#005aff'
    ctx.fillStyle = '#149dff'
    ctx.shadowBlur = 42
    ctx.fillText('IMAX', 0, 0)
    ctx.shadowBlur = 12
    ctx.fillText('IMAX', 0, 0)
  })
}

export function Architecture() {
  const maps = useMemo(() => ({ wall: wall(), ceiling: ceiling(), sign: lettering() }), [])
  useEffect(() => () => Object.values(maps).forEach(map => map.dispose()), [maps])
  return (
    <group name="architecture">
      {[-1, 1].map(side => (
        <group key={side}>
          {/* Mirror the panels only. The letters read upwards on both walls. */}
          <mesh position={[side * HALF_WIDTH, HEIGHT / 2, DEPTH / 2]}
            rotation-y={-side * Math.PI / 2} scale-x={side}>
            <planeGeometry args={[DEPTH, HEIGHT]} />
            <meshBasicMaterial map={maps.wall} />
          </mesh>
          <mesh position={[side * (HALF_WIDTH - 0.04), SIGN_Y, SIGN_Z]}
            rotation={[0, -side * Math.PI / 2, Math.PI / 2, 'YXZ']}>
            <planeGeometry args={[6.5, 1.625]} />
            <meshBasicMaterial map={maps.sign} transparent depthWrite={false} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, HEIGHT, DEPTH / 2]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[HALF_WIDTH * 2, DEPTH]} />
        <meshBasicMaterial map={maps.ceiling} />
      </mesh>
      <mesh position={[0, 7.4, 22.88]} rotation-y={Math.PI}>
        <planeGeometry args={[5, 1.25]} />
        <meshBasicMaterial map={maps.sign} transparent depthWrite={false} />
      </mesh>
    </group>
  )
}
